import React, { useEffect, useState } from 'react';
import { T } from './i18n';
import { Public } from './Public';
const Admin = React.lazy(() => import('./Admin').then((m) => ({ default: m.Admin })));
const AuthPage = React.lazy(() => import('./Account').then((m) => ({ default: m.Auth })));
const AccountPage = React.lazy(() => import('./Account').then((m) => ({ default: m.Account })));
const CustomerForm = React.lazy(() => import('./CustomerForm').then((m) => ({ default: m.CustomerForm })));
import { Product } from './Product';
import { DEMO } from './store';
import { P } from './products';
import { loadContent } from './content';

const useHash = () => {
  const [h, setH] = useState(window.location.hash);
  useEffect(() => { const f = () => setH(window.location.hash); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return h;
};

export function App() {
  const [lang, setLang] = useState(localStorage.getItem('mel_lang') || 'ar');
  const [theme, setTheme] = useState(localStorage.getItem('mel_theme') || 'light');
  const hash = useHash();
  const [, bump] = useState(0);
  useEffect(() => { loadContent().then((ok) => ok && bump((n) => n + 1)); }, []);
  const t = T[lang];
  useEffect(() => {
    document.documentElement.dir = t.dir; document.documentElement.lang = lang;
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('mel_lang', lang); localStorage.setItem('mel_theme', theme);
  }, [lang, theme, t.dir]);
  useEffect(() => {
    if (pm) { const it = P[lang].items[+pm[1]]; if (it) document.title = it.n + ' | ' + t.name; }
    else if (!isAdmin && !fm) document.title = lang === 'ar' ? 'مليفيرا للكيماويات والمقاولات والتصدير' : 'Mellifera for Chemicals, Contracting and Export';
  });
  const ctrl = { lang, t, theme, toggleLang: () => setLang(lang === 'ar' ? 'en' : 'ar'), toggleTheme: () => setTheme(theme === 'light' ? 'dark' : 'light') };
  const isAdmin = hash.startsWith('#/admin');
  const fm = hash.match(/^#\/form\/([A-Za-z0-9_-]{6,40})(?:\/(ar|en))?/);
  const formLang = fm && fm[2];
  const pm = hash.match(/^#\/product\/(\d{1,2})/) || window.location.pathname.match(/\/product\/(\d{1,2})\/?$/);
  useEffect(() => { if (formLang && formLang !== lang) setLang(formLang); }, [formLang]);
  return <div className="app">
    {DEMO && <div className="demo">{t.demo}</div>}
    <React.Suspense fallback={<div style={{ padding: 40, textAlign: 'center' }}>…</div>}>
      {hash.startsWith('#/login') ? <AuthPage {...ctrl} /> : hash.startsWith('#/account') ? <AccountPage {...ctrl} /> : fm ? <CustomerForm id={fm[1]} {...ctrl} /> : pm ? <Product idx={+pm[1]} {...ctrl} /> : isAdmin ? <Admin {...ctrl} /> : <Public {...ctrl} />}
    </React.Suspense>
  </div>;
}
