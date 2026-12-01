import { firebaseConfig, ownerEmail } from './firebase-config';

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
};

// ---------- Firebase backend (loaded only when configured) ----------
let fb = null;
async function loadFb() {
  if (fb) return fb;
  const { initializeApp } = await import('firebase/app');
  const A = await import('firebase/auth');
  const F = await import('firebase/firestore');
  const app = initializeApp(firebaseConfig);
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
    const snap = await F.getDocs(F.query(F.collection(db, c), F.orderBy('createdAt', 'desc')));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  async add(c, row) {
    const { F, db } = await loadFb();
    const r = { ...row, createdAt: Date.now() };
    const ref = await F.addDoc(F.collection(db, c), r);
    return { id: ref.id, ...r };
  },
  async update(c, id, patch) { const { F, db } = await loadFb(); await F.updateDoc(F.doc(db, c, id), patch); },
  async remove(c, id) { const { F, db } = await loadFb(); await F.deleteDoc(F.doc(db, c, id)); },
  async set(c, id, data) { const { F, db } = await loadFb(); await F.setDoc(F.doc(db, c, id), data); },
};

const be = DEMO ? demo : cloud;
export const ready = () => (be.whenReady ? be.whenReady() : Promise.resolve());
export const currentUser = () => be.user();
export const login = (e, p) => be.login(e, p);
export const logout = () => be.logout();
export const list = (c) => be.list(c);
export const add = async (c, r) => { const x = await be.add(c, r); notify(); return x; };
export const update = async (c, id, p) => { await be.update(c, id, p); notify(); };
export const remove = async (c, id) => { await be.remove(c, id); notify(); };
export const setDocument = (c, id, d) => be.set(c, id, d);
