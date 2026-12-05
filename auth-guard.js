// Client-side guard for the sign-in, sign-up and password-reset forms.
//
// Two jobs:
//  1. keep every answer identical, so a stranger cannot learn whether an email
//     has an account here (Firebase itself answers "user not found" and
//     "email already in use", and the old code passed those answers on screen);
//  2. slow repeated attempts from one browser, so the forms cannot be hammered.
//
// It runs in the browser only: clearing site data resets the counters, and a
// direct call to the Firebase API skips it entirely. The real server-side
// limits are the ones in Firebase Authentication.

const KEY = 'mel_guard';
const KEEP = 24 * 60 * 60 * 1000;
const mem = {};

function readAll() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return { ...mem }; }
}
function writeAll(o) {
  try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { Object.assign(mem, o); }
}

export const LIMITS = {
  reset: { max: 3, windowMs: 15 * 60e3, cooldownMs: 60e3 },    // one email
  resetAll: { max: 10, windowMs: 15 * 60e3, cooldownMs: 0 },   // whole browser
  signup: { max: 5, windowMs: 60 * 60e3, cooldownMs: 0 },
  signin: { max: 8, windowMs: 15 * 60e3, cooldownMs: 0 },      // one email
};

// How long this bucket would still have to wait, in seconds (0 = allowed).
export function waitFor(bucket, limit, now = Date.now()) {
  const hits = (readAll()[bucket] || []).filter((t) => now - t < limit.windowMs);
  let wait = 0;
  const last = hits.length ? hits[hits.length - 1] : 0;
  if (limit.cooldownMs && last && now - last < limit.cooldownMs) wait = Math.ceil((limit.cooldownMs - (now - last)) / 1000);
  if (hits.length >= limit.max) wait = Math.max(wait, Math.ceil((limit.windowMs - (now - hits[0])) / 1000));
  return wait;
}

// Counts one attempt against every bucket, or refuses and says how long to wait.
export function take(pairs, now = Date.now()) {
  let wait = 0;
  for (const [bucket, limit] of pairs) wait = Math.max(wait, waitFor(bucket, limit, now));
  if (wait > 0) return { ok: false, retryAfter: wait };
  const all = readAll();
  for (const [bucket] of pairs) {
    const hits = (all[bucket] || []).filter((t) => now - t < KEEP);
    hits.push(now);
    all[bucket] = hits;
  }
  for (const k of Object.keys(all)) {
    const kept = (all[k] || []).filter((t) => now - t < KEEP);
    if (kept.length) all[k] = kept; else delete all[k];
  }
  writeAll(all);
  return { ok: true, retryAfter: 0 };
}

// Firebase codes we must never show as different outcomes.
export const noAccount = (code) => /user-not-found|USER_NOT_FOUND/.test(String(code || ''));
export const emailTaken = (code) => /email-already-in-use|EMAIL_EXISTS/.test(String(code || ''));

// Which message a failure deserves: 'weak' | 'slow' | 'bad' | 'silent' | 'err'.
export function messageKey(code) {
  const c = String(code || '');
  if (/weak-password|WEAK_PASSWORD/.test(c)) return 'weak';
  if (/too-many|TOO_MANY|throttled/i.test(c)) return 'slow';
  if (/invalid-credential|wrong-password|invalid-email|user-not-found|user-disabled/i.test(c)) return 'bad';
  if (/popup-closed|cancelled|canceled|popup-blocked/i.test(c)) return 'silent';
  return 'err';
}
