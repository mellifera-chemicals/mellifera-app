import React, { useEffect, useState } from 'react';
import { T } from './i18n';
import { Public } from './Public';
// The admin, login, account and customer-form screens are separate files the browser
// downloads after the page opens (the admin one brings ~770 KB of JavaScript with it).
// While that happens the page showed a bare "…": no message, no timeout, no way back.
// On a slow or stalled mobile connection it stayed like that for good, which looks
// exactly like a broken empty page. From here on: a real loading screen, one automatic
// reload when a file fails to download (that also clears a stale cached page after an
// update), and a message with a retry button instead of a blank screen.
const RELOAD_KEY = 'mel_chunk_reload';
const reloadOnce = () => {
  try {
    if (sessionStorage.getItem(RELOAD_KEY)) return false;
    sessionStorage.setItem(RELOAD_KEY, '1');
  } catch { return false; }
  window.location.reload();
  return true;
};
const lazyRoute = (load) => React.lazy(() => load().then(
  (m) => { try { sessionStorage.removeItem(RELOAD_KEY); } catch { /* ignore */ } return m; },
  (err) => {
    if (reloadOnce()) return new Promise(() => {}); // the page is reloading
    throw err;
  },
));
const Admin = lazyRoute(() => import('./Admin').then((m) => ({ default: m.Admin })));
const AuthPage = lazyRoute(() => import('./Account').then((m) => ({ default: m.Auth })));
const AccountPage = lazyRoute(() => import('./Account').then((m) => ({ default: m.Account })));
const CustomerForm = lazyRoute(() => import('./CustomerForm').then((m) => ({ default: m.CustomerForm })));
import { Product } from './Product';
import { DEMO, onQuoteFail } from './store';
import { P } from './products';
import { SLUGS } from './slugs';
import { loadContent } from './content';

// Shown while a screen is still downloading. Says what is happening, and if it takes
// too long offers a retry instead of leaving an empty page.
function Loading({ lang }) {
  const ar = lang === 'ar';
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 15000); return () => clearTimeout(t); }, []);
  return <div className="loading" role="status" aria-live="polite">
    <div className="spinner" aria-hidden="true" />
    <p>{ar ? 'جاري التحميل…' : 'Loading…'}</p>
    {slow && <>
      <p className="hint">{ar ? 'التحميل بياخد وقت أطول من المعتاد. لو الشبكة بطيئة استنى شوية، أو أعد المحاولة.' : 'This is taking longer than usual. If the connection is slow, wait a moment or try again.'}</p>
      <button type="button" className="btn gold" onClick={() => { try { sessionStorage.removeItem(RELOAD_KEY); } catch { /* ignore */ } window.location.reload(); }}>{ar ? 'إعادة المحاولة' : 'Try again'}</button>
    </>}
  </div>;
}

// Catches a screen that fails to load or crashes, so the visitor gets a message and a
// button instead of a white page.
class RouteBoundary extends React.Component {
  constructor(p) { super(p); this.state = { err: false }; }
  static getDerivedStateFromError() { return { err: true }; }
  render() {
    if (!this.state.err) return this.props.children;
    const ar = this.props.lang === 'ar';
    return <div className="loading" role="alert">
      <p className="err">{ar ? 'تعذر تحميل الصفحة. غالبًا الاتصال بالإنترنت انقطع في النص.' : 'This page could not be loaded. The internet connection was probably interrupted.'}</p>
      <div className="btns">
        <button type="button" className="btn gold" onClick={() => { try { sessionStorage.removeItem(RELOAD_KEY); } catch { /* ignore */ } window.location.reload(); }}>{ar ? 'إعادة المحاولة' : 'Try again'}</button>
      </div>
    </div>;
  }
}

const useHash = () => {
  const [h, setH] = useState(window.location.hash);
  useEffect(() => { const f = () => setH(window.location.hash); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return h;
};

export function App() {
  const [lang, setLang] = useState(localStorage.getItem('mel_lang') || 'ar');
  const [theme, setTheme] = useState(localStorage.getItem('mel_theme') || 'light');
  const hash = useHash();
  const pathSlug = (window.location.pathname.match(/\/product\/([A-Za-z0-9-]+)\/?$/) || [])[1] || '';
  const hashIdx = (hash.match(/^#\/product\/(\d{1,2})/) || [])[1];
  const pathIdx = pathSlug ? (/^\d+$/.test(pathSlug) ? +pathSlug : SLUGS.indexOf(pathSlug.toLowerCase())) : -1;
  const pmIdx = hashIdx != null ? +hashIdx : (pathIdx >= 0 ? pathIdx : null);
  const [, bump] = useState(0);
  const [qf, setQf] = useState(false);
  useEffect(() => onQuoteFail(() => setQf(true)), []);
  useEffect(() => { loadContent().then((ok) => ok && bump((n) => n + 1)); }, []);
  const t = T[lang];
  useEffect(() => {
    document.documentElement.dir = t.dir; document.documentElement.lang = lang;
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('mel_lang', lang); localStorage.setItem('mel_theme', theme);
  }, [lang, theme, t.dir]);
  useEffect(() => {
    if (pmIdx != null) { const ar = P.ar.items[pmIdx]; const en = P.en.items[pmIdx]; if (ar) document.title = ar.n + ' | ' + en.n + ' | مليفيرا'; }
    else if (!isAdmin && !fm) document.title = 'مليفيرا للكيماويات والمقاولات والتصدير | Mellifera Chemicals, Contracting & Export';
  });
  useEffect(() => {
    if (pmIdx != null && pmIdx >= 0 && SLUGS[pmIdx] && pathSlug !== SLUGS[pmIdx] && !window.location.hash) {
      window.history.replaceState(null, '', '/mellifera-app/product/' + SLUGS[pmIdx] + '/');
    }
  }, [pmIdx]);
  const ctrl = { lang, t, theme, toggleLang: () => setLang(lang === 'ar' ? 'en' : 'ar'), toggleTheme: () => setTheme(theme === 'light' ? 'dark' : 'light') };
  const isAdmin = hash.startsWith('#/admin');
  const fm = hash.match(/^#\/form\/([A-Za-z0-9_-]{6,40})(?:\/([A-Za-z0-9_-]{16,80}))?(?:\/(ar|en))?/);
  const formLang = fm && fm[3];
  useEffect(() => { if (formLang && formLang !== lang) setLang(formLang); }, [formLang]);
  return <div className="app">
    {DEMO && <div className="demo">{t.demo}</div>}
    {qf && <div className="qtoast" role="status"><span>{lang === 'ar' ? 'تعذر الإرسال. يرجى المحاولة عبر واتساب.' : 'Could not send. Try WhatsApp.'}</span><button type="button" aria-label="close" onClick={() => setQf(false)}>×</button></div>}
    <RouteBoundary lang={lang}>
      <React.Suspense fallback={<Loading lang={lang} />}>
        {hash.startsWith('#/login') ? <AuthPage {...ctrl} /> : hash.startsWith('#/account') ? <AccountPage {...ctrl} /> : fm ? <CustomerForm id={fm[1]} token={fm[2] || ''} {...ctrl} /> : pmIdx != null ? <Product idx={pmIdx} {...ctrl} /> : isAdmin ? <Admin {...ctrl} /> : <Public {...ctrl} />}
      </React.Suspense>
    </RouteBoundary>
  </div>;
}
