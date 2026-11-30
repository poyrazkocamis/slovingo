/**
 * Supabase project for accounts, the cloud save and the league.
 * The publishable key is public by design (row level security protects the data, see supabase/schema.sql),
 * so it is fine in the bundle. Override both with VITE_SUPABASE_URL / VITE_SUPABASE_KEY in `.env.local`.
 * Never put the service_role key anywhere in this app.
 */
export const SUPABASE_URL: string = import.meta.env?.VITE_SUPABASE_URL || 'https://kojiphpfegjwdfgglnsl.supabase.co';
export const SUPABASE_KEY: string = import.meta.env?.VITE_SUPABASE_KEY || 'sb_publishable_EIP4DJMWGqmbfuQP21-cTg_znnEABQw';
/** localStorage key supabase-js keeps the session under. */
export const AUTH_STORAGE_KEY = 'slovingo-auth';
/** Digits in the emailed sign-in code (Supabase → Auth → Providers → Email → "Email OTP Length"). */
export const OTP_LENGTH = 6;
