import { firebaseConfig, ownerEmail } from './firebase-config';
import { fbApp, appCheckToken } from './appcheck';
import { take, LIMITS, noAccount, emailTaken } from './auth-guard';

export const DEMO = !firebaseConfig;
const listeners = new Set();
const notify = () => listeners.forEach((f) => f());
export const subscribe = (f) => { listeners.add(f); return () => listeners.delete(f); };

// ---------- demo backend (localStorage) ----------
const K = (c) => 'mel_' + c;
const readLocal = (c) => { try { return JSON.parse(localStorage.getItem(K(c)) || '[]'); } catch { return []; } };
const writeLocal = (c, rows) => localStorage.setItem(K(c), JSON.stringify(rows));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

const demo = {
  async login(email, pass) { if (pass !== 'demo') throw new Error('bad'); sessionStorage.setItem('mel_auth', email); },
  async logout() { sessionStorage.removeItem('mel_auth'); },
  user() { return sessionStorage.getItem('mel_auth'); },
  async list(c) { return readLocal(c); },
  async add(c, row) { const r = { ...row, id: uid(), createdAt: Date.now() }; writeLocal(c, [r, ...readLocal(c)]); return r; },
  async update(c, id, patch) { writeLocal(c, readLocal(c).map((r) => (r.id === id ? { ...r, ...patch } : r))); },
  async remove(c, id) { writeLocal(c, readLocal(c).filter((r) => r.id !== id)); },
  async set(c, id, data) { localStorage.setItem(K(c + '_' + id), JSON.stringify(data)); },
  // Document numbers: one stored counter per document type, activity and year.
  async alloc(key) { const rows = readLocal('counters'); const row = rows.find((r) => r.id === key); const n = (Number(row && row.n) || 0) + 1; writeLocal('counters', row ? rows.map((r) => (r.id === key ? { ...r, n } : r)) : [...rows, { id: key, n }]); return n; },
  async ensure(key, n) { const rows = readLocal('counters'); const row = rows.find((r) => r.id === key); const v = Math.max(Number(row && row.n) || 0, Number(n) || 0); writeLocal('counters', row ? rows.map((r) => (r.id === key ? { ...r, n: v } : r)) : [...rows, { id: key, n: v }]); return v; },
};

// ---------- Firebase backend (loaded only when configured) ----------
let fb = null;
async function loadFb() {
  if (fb) return fb;
  const A = await import('firebase/auth');
  const F = await import('firebase/firestore');
  const app = await fbApp();
  // App Check must be live before the first Firestore call, or every request is refused.
  await appCheckToken();
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  fb = { A, F, auth, db };
  return fb;
}
const cloud = {
  async login(email, pass) {
    const { A, auth } = await loadFb();
    const cred = await A.signInWithEmailAndPassword(auth, email, pass);
    if (cred.user.email !== ownerEmail) { await A.signOut(auth); throw new Error('not owner'); }
  },
  async logout() { const { A, auth } = await loadFb(); await A.signOut(auth); },
  user() { return fb && fb.auth.currentUser ? fb.auth.currentUser.email : null; },
  async whenReady() {
    const { A, auth } = await loadFb();
    return new Promise((res) => { const u = A.onAuthStateChanged(auth, () => { u(); res(); }); });
  },
  async list(c) {
    const { F, db } = await loadFb();
    const snap = await F.getDocs(F.query(F.collection(db, c), F.orderBy(c === 'activity' ? 'at' : 'createdAt', 'desc')));
    return snap.docs.map((d) => ({ id: d.id, ...flat(d.data()) }));
  },
  async add(c, row) {
    const { F, db } = await loadFb();
    const r = { ...row, createdAt: Date.now() };
    const ref = await F.addDoc(F.collection(db, c), r);
    return { id: ref.id, ...r };
  },
  async update(c, id, patch) { const { F, db } = await loadFb(); await F.updateDoc(F.doc(db, c, id), patch); },
  async remove(c, id) { const { F, db } = await loadFb(); await F.deleteDoc(F.doc(db, c, id)); },
  async listWhere(c, field, value) {
    const { F, db } = await loadFb();
    const snap = await F.getDocs(F.query(F.collection(db, c), F.where(field, '==', value)));
    return snap.docs.map((d) => ({ id: d.id, ...flat(d.data()) }));
  },
  async set(c, id, data) { const { F, db } = await loadFb(); await F.setDoc(F.doc(db, c, id), data); },
  // The counter is incremented inside a transaction, so a number is handed out once
  // even if two documents are saved at the same moment.
  async alloc(key) {
    const { F, db } = await loadFb();
    return F.runTransaction(db, async (tx) => {
      const ref = F.doc(db, 'counters', key);
      const snap = await tx.get(ref);
      const n = (Number(snap.exists() ? (snap.data() || {}).n : 0) || 0) + 1;
      tx.set(ref, { n }, { merge: true });
      return n;
    });
  },
  async ensure(key, n) {
    const { F, db } = await loadFb();
    return F.runTransaction(db, async (tx) => {
      const ref = F.doc(db, 'counters', key);
      const snap = await tx.get(ref);
      const cur = Number(snap.exists() ? (snap.data() || {}).n : 0) || 0;
      const v = Math.max(cur, Number(n) || 0);
      tx.set(ref, { n: v }, { merge: true });
      return v;
    });
  },
};

const be = DEMO ? demo : cloud;
// Firestore returns server timestamps as Timestamp objects; the screens expect numbers.
const flat = (row) => {
  const o = {};
  for (const k of Object.keys(row)) { const v = row[k]; o[k] = v && typeof v.toMillis === 'function' ? v.toMillis() : v; }
  return o;
};
const norm = (e) => String(e || '').trim().toLowerCase();
export const normEmail = norm;
const SILENT = ['activity', 'users'];
const WHO = () => (fb && fb.auth.currentUser ? fb.auth.currentUser : null);

// ---------- sign-in persistence ----------
// Default: the session lives in this tab only, so closing the browser signs the user out.
// "فاكرنى" (remember me) switches to the browser-local session, which survives closing it.
const REMEMBER = 'mel_remember';
const remembered = () => { try { return localStorage.getItem(REMEMBER) === '1'; } catch { return false; } };
async function usePersistence(remember) {
  const { A, auth } = await loadFb();
  await A.setPersistence(auth, remember ? A.browserLocalPersistence : A.browserSessionPersistence);
  try { if (remember) localStorage.setItem(REMEMBER, '1'); else localStorage.removeItem(REMEMBER); } catch { /* storage blocked: session persistence still applies */ }
}
// Sessions saved before this change were browser-local with no flag. Sign them out once,
// so the new default (sign in again after closing the browser) actually takes effect.
async function dropLegacySession() {
  if (!fb || !fb.auth.currentUser || remembered()) return;
  let inLocal = false, inSession = false;
  try { inLocal = Object.keys(localStorage).some((k) => k.indexOf('firebase:authUser') === 0); } catch { /* ignore */ }
  try { inSession = Object.keys(sessionStorage).some((k) => k.indexOf('firebase:authUser') === 0); } catch { /* ignore */ }
  if (inLocal && !inSession) { try { await fb.A.signOut(fb.auth); } catch { /* ignore */ } notify(); }
}
export async function logAct(type, info) {
  if (DEMO) return;
  try {
    const { F, db } = await loadFb(); const u = WHO(); if (!u) return;
    await F.addDoc(F.collection(db, 'activity'), { uid: u.uid, email: norm(u.email), type: String(type).slice(0, 40), info: String(info || '').slice(0, 200), at: F.serverTimestamp() });
  } catch { /* logging must never block the user */ }
}
// ---------- accounts (Firebase Authentication) ----------
const provName = (u) => { const p = (u.providerData && u.providerData[0] && u.providerData[0].providerId) || 'password'; return p === 'google.com' ? 'google' : p === 'facebook.com' ? 'facebook' : 'email'; };
async function afterSignIn(u, isNew) {
  try {
    const { F, db } = await loadFb();
    const ref = F.doc(db, 'users', u.uid);
    const snap = await F.getDoc(ref);
    const base = { email: norm(u.email), name: String(u.displayName || '').slice(0, 100), provider: provName(u), lastLoginAt: Date.now(), device: /iPad|Tablet/i.test(navigator.userAgent) ? 'tablet' : /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'phone' : 'computer', lang: String(navigator.language || '').slice(0, 20), tz: String(Intl.DateTimeFormat().resolvedOptions().timeZone || '').slice(0, 40) };
    if (snap.exists()) await F.updateDoc(ref, base); else await F.setDoc(ref, { ...base, createdAt: Date.now() });
    await logAct(isNew ? 'signup' : 'login', provName(u));
  } catch { /* ignore */ }
}
// Counts the attempt or throws a "slow down" error the form can show.
const guard = (pairs) => {
  const r = take(pairs);
  if (r.ok) return;
  const e = new Error('too-many-requests');
  e.code = 'app/too-many-requests';
  e.retryAfter = r.retryAfter;
  throw e;
};

// Demo mode has no Firebase behind it, so the documented demo password ("demo",
// any email) signs into the browser-only data instead of calling Firebase Auth.
const demoAccount = {
  async whenReady() {},
  user() { const e = sessionStorage.getItem('mel_auth'); return e ? { uid: 'demo', email: norm(e), name: 'Demo', verified: true, provider: 'password' } : null; },
  isOwner() { return !!sessionStorage.getItem('mel_auth'); },
  async signIn(email, pass) { if (String(pass) !== 'demo') { const e = new Error('bad'); e.code = 'auth/wrong-password'; throw e; } sessionStorage.setItem('mel_auth', norm(email)); notify(); },
  async signUp() { const e = new Error('demo'); e.code = 'app/demo'; throw e; },
  async google() { const e = new Error('demo'); e.code = 'app/demo'; throw e; },
  async facebook() { const e = new Error('demo'); e.code = 'app/demo'; throw e; },
  async reset() {},
  async resendVerify() {},
  async refreshToken() {},
  async refresh() { notify(); },
  async out() { sessionStorage.removeItem('mel_auth'); notify(); },
};

const cloudAccount = {
  async whenReady() { await ready(); await dropLegacySession(); },
  user() { const u = WHO(); return u ? { uid: u.uid, email: norm(u.email), name: u.displayName || '', verified: !!u.emailVerified, provider: provName(u) } : null; },
  isOwner() { const u = WHO(); return !!u && norm(u.email) === norm(ownerEmail); },
  async signIn(email, pass, remember) {
    const e = norm(email);
    guard([['signin:' + e, LIMITS.signin]]);
    await usePersistence(!!remember);
    const { A, auth } = await loadFb(); const c = await A.signInWithEmailAndPassword(auth, e, pass); await afterSignIn(c.user, false); notify(); return c.user;
  },
  // Returns { existing } and never says which case it was: an email that is
  // already registered is reported exactly like a fresh sign-up, and the browser
  // is left signed out either way, so the two outcomes look the same.
  async signUp(email, pass, name) {
    const e = norm(email);
    guard([['signup:*', LIMITS.signup]]);
    const { A, auth } = await loadFb();
    let c;
    try { c = await A.createUserWithEmailAndPassword(auth, e, pass); }
    catch (err) { if (emailTaken(err && err.code)) return { existing: true }; throw err; }
    if (name) { try { await A.updateProfile(c.user, { displayName: name }); } catch { /* ignore */ } }
    try { await A.sendEmailVerification(c.user); } catch { /* ignore */ }
    await afterSignIn(c.user, true);
    try { await A.signOut(auth); } catch { /* ignore */ }
    notify(); return { existing: false };
  },
  async google(remember) { await usePersistence(!!remember); const { A, auth } = await loadFb(); const c = await A.signInWithPopup(auth, new A.GoogleAuthProvider()); await afterSignIn(c.user, !!(c.user.metadata && c.user.metadata.creationTime === c.user.metadata.lastSignInTime)); notify(); return c.user; },
  async facebook(remember) { await usePersistence(!!remember); const { A, auth } = await loadFb(); const c = await A.signInWithPopup(auth, new A.FacebookAuthProvider()); await afterSignIn(c.user, !!(c.user.metadata && c.user.metadata.creationTime === c.user.metadata.lastSignInTime)); notify(); return c.user; },
  // Swallows "no account with this email" so the form cannot be used to check
  // which emails are registered.
  async reset(email) {
    const e = norm(email);
    guard([['reset:' + e, LIMITS.reset], ['reset:*', LIMITS.resetAll]]);
    const { A, auth } = await loadFb();
    try { await A.sendPasswordResetEmail(auth, e); }
    catch (err) { if (!noAccount(err && err.code)) throw err; }
  },
  async resendVerify() { const { A, auth } = await loadFb(); if (auth.currentUser) await A.sendEmailVerification(auth.currentUser); },
  async refreshToken() { const { auth } = await loadFb(); if (auth.currentUser) await auth.currentUser.getIdToken(true); },
  async refresh() { const { auth } = await loadFb(); if (auth.currentUser) { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); } notify(); },
  async out() { await logAct('logout', ''); const { A, auth } = await loadFb(); try { localStorage.removeItem(REMEMBER); } catch { /* ignore */ } await A.signOut(auth); notify(); },
};
export const account = DEMO ? demoAccount : cloudAccount;
export const listWhere = (c, f, v) => (be.listWhere ? be.listWhere(c, f, v) : Promise.resolve([]));
export const ready = () => (be.whenReady ? be.whenReady() : Promise.resolve());
export const currentUser = () => be.user();
export const login = (e, p) => be.login(e, p);
export const logout = () => be.logout();
export const list = (c) => be.list(c);
export const add = async (c, r) => { const x = await be.add(c, r); notify(); if (!SILENT.includes(c)) logAct('add', c); return x; };
// Hands out the next number for one counter and returns it. Never derived from a
// count of documents, so a cancelled document keeps its number and the sequence has
// no holes.
export const allocCounter = async (key) => be.alloc(String(key));
export const ensureCounter = async (key, n) => be.ensure(String(key), n);
export const update = async (c, id, p) => { await be.update(c, id, p); notify(); if (!SILENT.includes(c)) logAct('update', c + (p && p.status ? ' → ' + p.status : '')); };
export const remove = async (c, id) => { await be.remove(c, id); notify(); if (!SILENT.includes(c)) logAct('delete', c); };
// Records a quote request. Never throws: it resolves true when the row is stored and
// false when it is not, so the form can tell the visitor instead of losing the request.
// keepalive lets the request finish even if the browser switches to the WhatsApp app.
const quoteFailListeners = new Set();
export const onQuoteFail = (f) => { quoteFailListeners.add(f); return () => quoteFailListeners.delete(f); };
const notifyQuoteFail = (rec) => { quoteFailListeners.forEach((f) => { try { f(rec); } catch { /* ignore */ } }); };
export function quoteReq(rec) {
  try {
    const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
    const prods = (Array.isArray(rec.products) ? rec.products : []).slice(0, 30).map((x) => clip(x, 120));
    const row = { kind: clip(rec.kind, 20), products: prods, name: clip(rec.name, 100), phone: clip(rec.phone, 40), message: clip(rec.message, 1900), lang: clip(rec.lang, 4), status: 'new', createdAt: Date.now() };
    if (DEMO) { return demo.add('quoteRequests', row).then(() => true).catch(() => false); }
    // Sent as a plain request with an App Check token so it stays fire-and-forget (it must
    // never delay the WhatsApp tab) and the public pages never download the Firestore SDK.
    const str = (v) => ({ stringValue: v });
    const fields = { kind: str(row.kind), products: { arrayValue: { values: prods.map(str) } }, name: str(row.name), phone: str(row.phone), message: str(row.message), lang: str(row.lang), status: str('new'), createdAt: { integerValue: String(row.createdAt) } };
    const url = 'https://firestore.googleapis.com/v1/projects/' + firebaseConfig.projectId + '/databases/(default)/documents/quoteRequests?key=' + firebaseConfig.apiKey;
    return appCheckToken()
      .then((tok) => fetch(url, { method: 'POST', keepalive: true, headers: tok ? { 'Content-Type': 'application/json', 'X-Firebase-AppCheck': tok } : { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) }))
      .then((r) => !!(r && r.ok))
      .catch(() => { notifyQuoteFail(rec); return false; });
  } catch { return Promise.resolve(false); }
}
export const setDocument = (c, id, d) => be.set(c, id, d);
export async function getDocData(c, id) {
  const { F, db } = await loadFb();
  const snap = await F.getDoc(F.doc(db, c, id));
  return snap.exists() ? flat(snap.data()) : null;
}
