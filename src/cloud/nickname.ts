/**
 * League nicknames: 3–20 characters, Latin letters, digits and _ . - , starting with a letter or digit.
 * Unique ignoring case (enforced in the database by a unique index on lower(nickname)). The same shape is
 * checked by the `nickname_shape` constraint in supabase/schema.sql: keep the two in step.
 */
export const NICK_MIN = 3;
export const NICK_MAX = 20;
const SHAPE = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
/** Names that would look official on the board. */
const RESERVED = ['admin', 'administrator', 'slovingo', 'zlatko', 'zlatorog', 'moderator', 'support', 'system', 'official'];

export type NickCheck = { ok: true; value: string } | { ok: false; reason: string };

export function validateNickname(raw: string): NickCheck {
  const value = raw.trim();
  if (value.length < NICK_MIN) return { ok: false, reason: `At least ${NICK_MIN} characters, please.` };
  if (value.length > NICK_MAX) return { ok: false, reason: `${NICK_MAX} characters at most.` };
  if (/\s/.test(value)) return { ok: false, reason: 'No spaces. Try an underscore: like_this.' };
  if (!/^[A-Za-z0-9]/.test(value)) return { ok: false, reason: 'Start with a letter or a number.' };
  if (!SHAPE.test(value)) return { ok: false, reason: 'Use letters A–Z, numbers, and _ . - only.' };
  if (RESERVED.includes(value.toLowerCase())) return { ok: false, reason: 'That name is reserved. Pick another one.' };
  return { ok: true, value };
}

/** A starting suggestion from the learner's first name (may still be taken). */
export function suggestNickname(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 14);
  return base.length >= NICK_MIN ? base : '';
}
