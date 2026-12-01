import React, { useEffect, useState } from 'react';
import { T } from './i18n';
import { Public } from './Public';
import { Admin } from './Admin';
import { CustomerForm } from './CustomerForm';
import { Product } from './Product';
import { DEMO } from './store';

const useHash = () => {
  const [h, setH] = useState(window.location.hash);
  useEffect(() => { const f = () => setH(window.location.hash); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return h;
};

export function App() {
  const [lang, setLang] = useState(localStorage.getItem('mel_lang') || 'ar');
  const [theme, setTheme] = useState(localStorage.getItem('mel_theme') || 'light');
  const hash = useHash();
  const t = T[lang];
  useEffect(() => {
    document.documentElement.dir = t.dir; document.documentElement.lang = lang;
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('mel_lang', lang); localStorage.setItem('mel_theme', theme);
  }, [lang, theme, t.dir]);
  const ctrl = { lang, t, theme, toggleLang: () => setLang(lang === 'ar' ? 'en' : 'ar'), toggleTheme: () => setTheme(theme === 'light' ? 'dark' : 'light') };
  const isAdmin = hash.startsWith('#/admin');
  const fm = hash.match(/^#\/form\/([A-Za-z0-9_-]{6,40})/);
  const pm = hash.match(/^#\/product\/(\d{1,2})/);
  return <div className="app">
    {DEMO && <div className="demo">{t.demo}</div>}
    {fm ? <CustomerForm id={fm[1]} {...ctrl} /> : pm ? <Product idx={+pm[1]} {...ctrl} /> : isAdmin ? <Admin {...ctrl} /> : <Public {...ctrl} />}
  </div>;
}
