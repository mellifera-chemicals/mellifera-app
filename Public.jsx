import React from 'react';
import logoLight from './logo_ar.png';
import logoLightEn from './logo_en.png';
import logoDark from './logo_ar_dark.png';
import logoDarkEn from './logo_en_dark.png';

export const Logo = ({ lang, theme, h = 46 }) => {
  const src = theme === 'dark' ? (lang === 'ar' ? logoDark : logoDarkEn) : (lang === 'ar' ? logoLight : logoLightEn);
  return <img className="logo" src={src} alt="Mellifera" style={{ height: h }} />;
};

export function Controls({ t, theme, toggleLang, toggleTheme }) {
  return <>
    <button className="pill" onClick={toggleLang}>{t.toggle}</button>
    <button className="pill" onClick={toggleTheme} aria-label="theme">{theme === 'dark' ? '☀' : '☾'}</button>
  </>;
}

export function Public({ lang, t, theme, toggleLang, toggleTheme }) {
  const phone = t.rows[1][1];
  return <div className="site">
    <header className="bar">
      <Logo lang={lang} theme={theme} />
      <nav>
        <a href="#about">{t.nav.about}</a><a href="#fields">{t.nav.fields}</a><a href="#contact">{t.nav.contact}</a>
      </nav>
      <div className="ctrl"><Controls t={t} theme={theme} toggleLang={toggleLang} toggleTheme={toggleTheme} /></div>
    </header>
    <section className="hero" id="about">
      <div className="hex" aria-hidden="true" />
      <h1>{t.name}</h1>
      <p className="tag">{t.tag}</p>
      <p className="intro">{t.intro}</p>
      <div className="actions">
        <a className="btn gold" href={`tel:${phone}`}>{t.call}</a>
        <a className="btn" href="https://wa.me/201122058481" target="_blank" rel="noreferrer">{t.wa}</a>
      </div>
    </section>
    <section className="block" id="fields">
      <h2>{t.fieldsTitle}</h2>
      <div className="cards">
        {t.fields.map((f) => <div className="card" key={f.t}><span className="num">{f.n}</span><h3>{f.t}</h3><p>{f.d}</p></div>)}
      </div>
    </section>
    <section className="block" id="contact">
      <h2>{t.contactTitle}</h2>
      <div className="rows">{t.rows.map(([k, v]) => <div className="row" key={k}><b>{k}</b><span>{v}</span></div>)}</div>
    </section>
    <footer className="foot">
      <span>© {new Date().getFullYear()} {t.name}. {t.foot}.</span>
      <a href="#/admin">{t.nav.admin}</a>
    </footer>
  </div>;
}
