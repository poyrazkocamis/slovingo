-- Slovingo: accounts, cloud save and the weekly league.
-- Paste the whole file into Supabase → SQL Editor → Run. It is idempotent: running it again is safe.
--
-- Tables
--   profiles   one row per user: the public nickname (unique, case-insensitive). No email here, ever.
--   progress   one row per user: the whole game save as JSON. Only its owner can read or write it.
--   weekly_xp  one row per user per ISO week ('2026-W49'): XP earned that week, readable by everyone (the league).
-- Everything cascades from auth.users, so deleting the auth user removes every trace.

-- ───────────── profiles ─────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null,
  created_at timestamptz not null default now(),
  constraint nickname_shape check (nickname ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{2,19}$')
);
create unique index if not exists profiles_nickname_lower_key on public.profiles (lower(nickname));

-- ───────────── progress (cloud save) ─────────────
create table if not exists public.progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  version int not null default 1,
  updated_at timestamptz not null default now(),
  constraint progress_size check (octet_length(data::text) < 2000000)
);

-- ───────────── weekly_xp (league) ─────────────
create table if not exists public.weekly_xp (
  user_id uuid not null references public.profiles (id) on delete cascade,
  week text not null,
  xp int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, week),
  constraint week_shape check (week ~ '^[0-9]{4}-W[0-9]{2}$'),
  constraint xp_range check (xp >= 0 and xp <= 100000)
);
create index if not exists weekly_xp_week_xp_idx on public.weekly_xp (week, xp desc);

-- ───────────── row level security ─────────────
alter table public.profiles enable row level security;
alter table public.progress enable row level security;
alter table public.weekly_xp enable row level security;

-- profiles: everyone may read nicknames; you write only your own row
drop policy if exists "profiles are public" on public.profiles;
create policy "profiles are public" on public.profiles for select to anon, authenticated using (true);
drop policy if exists "insert own profile" on public.profiles;
create policy "insert own profile" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
drop policy if exists "delete own profile" on public.profiles;
create policy "delete own profile" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

-- progress: private to its owner, no public read
drop policy if exists "read own progress" on public.progress;
create policy "read own progress" on public.progress for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "insert own progress" on public.progress;
create policy "insert own progress" on public.progress for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "update own progress" on public.progress;
create policy "update own progress" on public.progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "delete own progress" on public.progress;
create policy "delete own progress" on public.progress for delete to authenticated using ((select auth.uid()) = user_id);

-- weekly_xp: everyone may read the league; you write only your own rows
drop policy if exists "league is public" on public.weekly_xp;
create policy "league is public" on public.weekly_xp for select to anon, authenticated using (true);
drop policy if exists "insert own xp" on public.weekly_xp;
create policy "insert own xp" on public.weekly_xp for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "update own xp" on public.weekly_xp;
create policy "update own xp" on public.weekly_xp for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "delete own xp" on public.weekly_xp;
create policy "delete own xp" on public.weekly_xp for delete to authenticated using ((select auth.uid()) = user_id);

-- ───────────── grants (explicit, in case the project's defaults are stricter) ─────────────
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.weekly_xp to anon, authenticated;
grant insert, update, delete on public.profiles, public.weekly_xp to authenticated;
revoke all on public.progress from anon;
grant select, insert, update, delete on public.progress to authenticated;

-- ───────────── delete my account ─────────────
-- Called by a signed-in user from Profile. Runs as the table owner (SECURITY DEFINER) so it may remove the
-- auth user; it only ever touches the caller's own id (auth.uid()).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  delete from public.weekly_xp where user_id = me;
  delete from public.progress where user_id = me;
  delete from public.profiles where id = me;
  delete from auth.users where id = me;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
