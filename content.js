import { firebaseConfig } from './firebase-config';
import { appCheckToken } from './appcheck';
import { P } from './products';
import { S } from './site';

// Admin-editable site content, stored in Firestore doc site/content (public read, owner write).
let C = {};
try { C = JSON.parse(localStorage.getItem('mel_content') || '{}'); } catch { C = {}; }
export const getC = () => C;
export const setC = (c) => { C = c; try { localStorage.setItem('mel_content', JSON.stringify(c)); } catch { /* ignore */ } };
export async function loadContent() {
  if (!firebaseConfig) return false;
  try {
    const tok = await appCheckToken();
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/site/content?key=${firebaseConfig.apiKey}`, tok ? { headers: { 'X-Firebase-AppCheck': tok } } : undefined);
    if (!r.ok) return false;
    const j = await r.json();
    const s = j.fields && j.fields.json && j.fields.json.stringValue;
    if (s) { C = JSON.parse(s); try { localStorage.setItem('mel_content', s); } catch { /* ignore */ } }
    return true;
  } catch { return false; }
}
export const defPrice = (lang) => (lang === 'ar' ? 'حسب سعر السوق' : 'according to the market at the time of order');
export const photoOf = (i) => (C.products && C.products[i] && C.products[i].photo) || null;
export const prodItems = (lang) => P[lang].items.map((x, i) => {
  const o = (C.products && C.products[i]) || {};
  const ov = o[lang] || {};
  const m = { ...x };
  ['n', 'd', 'u', 'p', 's'].forEach((k) => { if (ov[k]) m[k] = ov[k]; });
  return { ...m, price: ov.price || defPrice(lang), hidden: !!o.hidden };
});
export const siteText = (lang) => {
  const o = (C.texts && C.texts[lang]) || {};
  const s = S[lang];
  const Y = new Date().getFullYear() - 1998;
  const fy = (x) => String(x).replace(/\{Y\}/g, lang === 'ar' ? Y.toLocaleString('ar-EG') : String(Y));
  return { ...s, stats: s.stats.map(([a, b]) => [fy(a), fy(b)]), intro: fy(o.intro || s.intro), about: [fy(o.about1 || s.about[0]), fy(o.about2 || s.about[1])], terms: o.terms ? o.terms.split('\n').map((x) => x.trim()).filter(Boolean) : null };
};
export const links = () => {
  const l = C.links || {};
  return { instagram: l.instagram || 'https://www.instagram.com/melliferachemicals/', facebook: l.facebook || '', email: l.email || 'melliferachemicals@gmail.com' };
};
