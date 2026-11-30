import type { SupabaseClient } from '@supabase/supabase-js';
import { AUTH_STORAGE_KEY, SUPABASE_KEY, SUPABASE_URL } from './config';

/**
 * The Supabase client, loaded on demand: guests who never sign in never download or start it.
 * Tests swap in a fake with `setClientForTests`.
 */
let client: Promise<SupabaseClient> | null = null;

export function getClient(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // the magic link lands with #access_token=… (implicit flow), so it also works when opened in another
        // browser on the same device; the 6-digit code is the main path (see DECISIONS.md)
        detectSessionInUrl: true,
        flowType: 'implicit',
        storageKey: AUTH_STORAGE_KEY,
      },
    }),
  );
  return client;
}

export function setClientForTests(c: unknown) {
  client = c ? Promise.resolve(c as SupabaseClient) : null;
}

/** Is there a stored session (or a magic-link landing) worth starting the client for? Cheap, no network. */
export function mayBeSignedIn(): boolean {
  try {
    if (/access_token=|error_description=/.test(window.location.hash)) return true;
    return !!localStorage.getItem(AUTH_STORAGE_KEY);
  } catch {
    return false;
  }
}

/** PostgREST / Postgres errors that mean "the tables (or the function) aren't there yet". */
export function isMissingSchema(err: { code?: string; status?: number; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return ['PGRST205', 'PGRST202', '42P01', '42883', 'PGRST200'].includes(err.code ?? '') || /does not exist|schema cache/i.test(err.message ?? '');
}
