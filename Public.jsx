import React from 'react';
import { S } from './site';
import { ProdArt } from './art';
import { P } from './products';
import { prodItems, siteText, links, defPrice } from './content';
import * as ST from './store';
import { HERO } from './photos';
import { SLUGS } from './slugs';
import logoLight from './logo_ar.png';
import logoLightEn from './logo_en.png';
import logoDark from './logo_ar_dark.png';
import logoDarkEn from './logo_en_dark.png';

export const Logo = ({ lang, theme, h = 46, onClick }) => {
  const src = theme === 'dark' ? (lang === 'ar' ? logoDark : logoDarkEn) : (lang === 'ar' ? logoLight : logoLightEn);
  const onProd = /\/product\//.test(window.location.pathname);
  const go = onClick || (onProd ? undefined : (e) => { e.preventDefault(); window.location.hash = '#/'; window.scrollTo({ top: 0, behavior: 'smooth' }); });
  return <a href={onProd ? '/mellifera-app/' : '#/'} onClick={go} style={{ display: 'inline-flex', cursor: 'pointer' }} aria-label="Mellifera"><img className="logo" src={src} alt={lang === 'ar' ? 'مليفيرا للكيماويات والمقاولات والتصدير' : 'Mellifera for Chemicals, Contracting and Export'} style={{ height: h }} /></a>;
};

const IC = {
  fb: '<path d="M14 8h3V4h-3a4 4 0 00-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z"/>',
  ig: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="0.8"/>',
  em: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5L12 13l8.5-6.5"/>',
  wa: '<path d="M4 20l1.2-4.1A8 8 0 1112 20a8 8 0 01-3.9-1z"/><path d="M9 9c0 3 3 6 6 6l1-1.6-2-1-1 .8c-1-.4-2-1.4-2.4-2.4l.8-1-1-2z"/>',
};
const Ic = ({ n, s = 22 }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: IC[n] }} />;
export function Controls({ t, theme, toggleLang, toggleTheme }) {
  return <>
    <button className="pill" onClick={toggleLang}>{t.toggle}</button>
    <button className="pill" onClick={toggleTheme} aria-label="theme">{theme === 'dark' ? '☀' : '☾'}</button>
  </>;
}

export function SiteBar({ lang, t, theme, toggleLang, toggleTheme, onHome }) {
  const [menu, setMenu] = React.useState(false);
  React.useEffect(() => {
    if (!menu) return undefined;
    const esc = (e) => { if (e.key === 'Escape') setMenu(false); };
    const out = (e) => { if (!e.target.closest || !e.target.closest('.bar')) setMenu(false); };
    const wide = () => { if (window.innerWidth > 640) setMenu(false); };
    document.addEventListener('keydown', esc); document.addEventListener('click', out); window.addEventListener('resize', wide);
    return () => { document.removeEventListener('keydown', esc); document.removeEventListener('click', out); window.removeEventListener('resize', wide); };
  }, [menu]);
  const s = siteText(lang);
  const pr = P[lang];
  const to = (id) => (onHome ? '#' + id : '/mellifera-app/#' + id);
  return <header className="bar">
    <button type="button" className="menu-btn" aria-label={lang === 'ar' ? 'القائمة' : 'Menu'} aria-expanded={menu} aria-controls="mnav" onClick={() => setMenu((m) => !m)}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">{menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
    </button>
    <Logo lang={lang} theme={theme} />
    <nav id="mnav" className={menu ? 'open' : ''} onClick={(e) => { if (e.target.closest('a')) setMenu(false); }}>
      <a href={to('about')}>{s.nav.about}</a><a href={to('fields')}>{s.nav.fields}</a><a href={to('products')}>{pr.title}</a><a href={to('how')}>{s.nav.how}</a><a href={to('contact')}>{s.nav.contact}</a><a href={onHome ? '#/login' : '/mellifera-app/#/login'}>{lang === 'ar' ? 'تسجيل الدخول' : 'Sign in'}</a>
    </nav>
    <div className="ctrl"><Controls t={t} theme={theme} toggleLang={toggleLang} toggleTheme={toggleTheme} /></div>
  </header>;
}

export function SiteFoot({ lang, t }) {
  const [mail, setMail] = React.useState(false);
  const [mf, setMf] = React.useState({ name: '', email: '', message: '', hp: '' });
  const [ms, setMs] = React.useState('');
  const sendMail = async (e) => {
    e.preventDefault(); if (mf.hp) return; setMs('busy');
    try { await ST.add('messages', { name: mf.name.slice(0, 100), email: mf.email.slice(0, 200), message: mf.message.slice(0, 1900), status: 'new' }); setMs('ok'); setMf({ name: '', email: '', message: '', hp: '' }); }
    catch { setMs('err'); }
  };
  return <>
    {mail && <div className="modal" onClick={(e) => { if (e.target === e.currentTarget) setMail(false); }}>
      <form className="mbox" onSubmit={sendMail}>
        <button type="button" className="mx" aria-label="close" onClick={() => setMail(false)}>×</button>
        <h3>{lang === 'ar' ? 'أرسل إلينا رسالة' : 'Send us a message'}</h3>
        {ms === 'ok' ? <p className="lead" role="status">{lang === 'ar' ? 'وصلتنا رسالتك. سنرد عليك قريبا.' : 'We received your message. We will reply soon.'}</p> : <>
          <label>{lang === 'ar' ? 'الاسم (اختياري)' : 'Name (optional)'}<input value={mf.name} maxLength="100" onChange={(e) => setMf({ ...mf, name: e.target.value })} /></label>
          <label>{lang === 'ar' ? 'بريدك الإلكتروني أو رقم هاتفك' : 'Your email or phone'}<input required maxLength="200" value={mf.email} onChange={(e) => setMf({ ...mf, email: e.target.value })} /></label>
          <label>{lang === 'ar' ? 'رسالتك' : 'Your message'}<textarea required rows="4" maxLength="1900" value={mf.message} onChange={(e) => setMf({ ...mf, message: e.target.value })} /></label>
          <input className="hp" tabIndex="-1" autoComplete="off" aria-hidden="true" value={mf.hp} onChange={(e) => setMf({ ...mf, hp: e.target.value })} />
          {ms === 'err' && <p className="err" ref={(el) => el && el.focus()} tabIndex="-1" role="alert">{lang === 'ar' ? 'تعذر الإرسال. يرجى المحاولة عبر واتساب.' : 'Could not send. Try WhatsApp.'}</p>}
          <button className="btn gold" type="submit" disabled={ms === 'busy'}>{ms === 'busy' ? '…' : (lang === 'ar' ? 'إرسال' : 'Send')}</button>
        </>}
      </form>
    </div>}
    <footer className="foot">
      <span>© {new Date().getFullYear()} {t.name}. {t.foot}.</span>
      <span className="soc">
        {links().facebook && <a href={links().facebook} target="_blank" rel="noreferrer" aria-label="Facebook"><Ic n="fb" /></a>}
        <a href={links().instagram} target="_blank" rel="noreferrer" aria-label="Instagram"><Ic n="ig" /></a>
        <a href={'mailto:' + links().email} aria-label="Email" onClick={(e) => { e.preventDefault(); setMs(''); setMail(true); }}><Ic n="em" /></a>
        <a href="https://wa.me/201122058481" target="_blank" rel="noreferrer" aria-label="WhatsApp"><Ic n="wa" /></a>
      </span>
    </footer>
  </>;
}

export function Public({ lang, t, theme, toggleLang, toggleTheme }) {
  const phone = t.rows[1][1];
  const s = siteText(lang);
  const items = prodItems(lang);
  const pr = P[lang];
  const [f, setF] = React.useState({ n: '', p: '', m: '', hp: '' });
  const [q, setQ] = React.useState('');
  const [cart, setCart] = React.useState({});
  const [cartOpen, setCartOpen] = React.useState(false);
  const ar0 = lang === 'ar';
  const cartNames = Object.keys(cart);
  const toggleCart = (n) => setCart((c) => { const o = { ...c }; if (o[n]) delete o[n]; else o[n] = ''; return o; });
  const cartText = (ar0 ? 'السلام عليكم، أرغب في الحصول على عرض سعر للمنتجات الآتية:\n' : 'Hello, I would like a quote for these products:\n') + cartNames.map((n, i) => (i + 1) + '. ' + n + (cart[n] ? ' - ' + (ar0 ? 'الكمية: ' : 'Qty: ') + cart[n] : '')).join('\n');
  const [fs, setFs] = React.useState('');
  const [cat, setCat] = React.useState(0);
  const cats = lang === 'ar' ? ['الكل', 'أملاح', 'أحماض', 'خامات', 'أسمدة'] : ['All', 'Salts', 'Acids', 'Raw materials', 'Fertilizers'];
  const catOf = (i) => (i < 3 ? 1 : i < 8 ? 2 : i < 11 ? 3 : 4);
  const ql = q.trim().toLowerCase();
  const shown = items.map((x, ix) => [x, ix]).filter(([x, ix]) => !x.hidden && (!cat || catOf(ix) === cat) && (!ql || (x.n + ' ' + (x.f || '') + ' ' + P.ar.items[ix].n + ' ' + P.en.items[ix].n).toLowerCase().includes(ql)));
  const go = async (e) => {
    e.preventDefault();
    if (f.hp) return;
    if (fs === 'busy') return;
    setFs('busy');
    const url = 'https://wa.me/201122058481?text=' + encodeURIComponent(s.waText(f.n, f.p, f.m));
    // Opened here, inside the click, so the browser does not block it; the address is set
    // after the save so the visitor only leaves for WhatsApp once the request is stored.
    const win = window.open('', '_blank');
    const ok = await ST.quoteReq({ kind: 'form', name: f.n, phone: f.p, message: f.m, lang });
    setFs(ok ? 'ok' : 'err');
    if (ok) setF({ n: '', p: '', m: '', hp: '' });
    if (win) win.location.href = url; else window.location.href = url;
  };
  const retry = async () => {
    setFs('busy');
    const ok = await ST.quoteReq({ kind: 'form', name: f.n, phone: f.p, message: f.m, lang });
    setFs(ok ? 'ok' : 'err');
    if (ok) setF({ n: '', p: '', m: '', hp: '' });
  };
  return <div className="site">
    <SiteBar lang={lang} t={t} theme={theme} toggleLang={toggleLang} toggleTheme={toggleTheme} onHome />
    <section className="hero has-bg" style={{ '--hero-img': `url(${HERO})` }}>
      <h1>{t.name}</h1>
      <p className="tag">{t.tag}</p>
      <p className="intro">{s.intro}</p>
      <div className="actions">
        <a className="btn gold" href={`tel:${phone}`}>{t.call}</a>
        <a className="btn" href="#contact">{t.cta}</a>
      </div>
    </section>
    <section className="stats-strip">
      {s.stats.map(([n, d]) => <div key={d}><b>{n}</b><span>{d}</span></div>)}
    </section>
    <section className="block" id="about">
      <h2>{s.aboutTitle}</h2>
      {s.about.map((x) => <p className="lead" key={x}>{x}</p>)}
      <div className="cards">
        {s.values.map(([a, b]) => <div className="card" key={a}><h3>{a}</h3><p>{b}</p></div>)}
      </div>
    </section>
    <section className="block" id="fields">
      <h2>{t.fieldsTitle}</h2>
      <div className="cards">
        {t.fields.map((x) => <div className="card" key={x.t}><span className="num">{x.n}</span><h3>{x.t}</h3><p>{x.d}</p></div>)}
      </div>
    </section>
    <section className="block" id="products">
      <h2>{pr.title}</h2>
      <p className="lead">{pr.sub}</p>
      <div className="shop">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={lang === 'ar' ? 'ابحث عن منتج' : 'Search products'} aria-label="search" />
        {cats.map((c, i) => <button key={c} type="button" className={'chip' + (cat === i ? ' on' : '')} onClick={() => setCat(i)}>{c}</button>)}
      </div>
      {!shown.length && <p className="nores">{lang === 'ar' ? 'لا يوجد منتج بهذا الاسم. أرسل إلينا طلبك وسنرد عليك.' : 'No match. Send us your request and we will reply.'}</p>}
      <p className="pnote">{lang === 'ar' ? 'الأسعار حسب سعر السوق وقت الطلب. اطلب عرض سعر وسنرد عليك.' : 'Prices follow the market at the time of order. Request a quote and we will reply.'}</p>
      <div className="prods">
        {shown.map(([x, ix]) => <article className="prod mini" key={x.n}>
          <ProdArt i={ix} size={96} alt={x.n} />
          <h3>{x.n}</h3>
          <p className="pd">{x.d}</p>
          {x.price !== defPrice(lang) && <p className="price">{(lang === 'ar' ? 'السعر: ' : 'Price: ') + x.price}</p>}
          <a className="btn gold" href={'https://wa.me/201122058481?text=' + encodeURIComponent((lang === 'ar' ? 'السلام عليكم، أرغب في الحصول على عرض سعر لـ ' : 'Hello, I would like a quote for ') + x.n)} target="_blank" rel="noreferrer" onClick={() => ST.quoteReq({ kind: 'product', products: [x.n], lang })}>{lang === 'ar' ? 'اطلب عرض سعر' : 'Request a quote'}</a>
          <button type="button" className={'btn addq' + (cart[x.n] !== undefined ? ' on' : '')} onClick={() => toggleCart(x.n)}>{cart[x.n] !== undefined ? (lang === 'ar' ? '✓ في قائمة الطلب' : '✓ In quote list') : (lang === 'ar' ? '+ أضف إلى قائمة الطلب' : '+ Add to quote list')}</button>
          <a className="btn" href={'/mellifera-app/product/' + SLUGS[ix] + '/'}>{lang === 'ar' ? 'اعرف المزيد' : 'Learn more'}</a>
        </article>)}
      </div>
      <ul className="terms">{(s.terms || (lang === 'ar' ? ['الأسعار تتغير حسب سعر السوق.', 'نوفر كل الكميات، من كيلو واحد إلى مئات الأطنان.', 'نوصل لأي مكان داخل مصر وخارجها.', 'نرد على طلبات الأسعار خلال أقل من يومي عمل.'] : ['Prices vary with the market price.', 'We can supply any quantity, from one kilo to hundreds of tons.', 'We deliver anywhere inside or outside Egypt.', 'We answer quote requests in under two working days.'])).filter((x) => !/سعر السوق|Prices vary|market/i.test(x)).map((x) => <li key={x}>{x}</li>)}</ul>
    </section>
    <section className="block" id="how">
      <h2>{s.howTitle}</h2>
      <div className="cards">
        {s.how.map(([n, a, b]) => <div className="card" key={a}><span className="num">{n}</span><h3>{a}</h3><p>{b}</p></div>)}
      </div>
    </section>
    <section className="block" id="contact">
      <h2>{t.contactTitle}</h2>
      <div className="rows">{t.rows.map(([k, v]) => <div className="row" key={k}><b>{k}</b><span>{v}</span></div>)}
        <div className="row"><b>{lang === 'ar' ? 'الدعم' : 'Support'}</b><span>{lang === 'ar' ? 'الدعم الفني متاح طوال اليوم' : 'Technical support available all day'}</span></div>
        <div className="row"><b>{lang === 'ar' ? 'الخريطة' : 'Map'}</b><a className="lnk" target="_blank" rel="noreferrer" href="https://www.google.com/maps/search/?api=1&query=12+Laila+Al-Arawady+Qalyubia+Egypt">{lang === 'ar' ? 'افتح العنوان على الخريطة' : 'Open the address on the map'}</a></div></div>
      <form className="form req" onSubmit={go}>
        <h3>{s.formTitle}</h3>
        <input className="hp" tabIndex="-1" autoComplete="off" aria-hidden="true" value={f.hp} onChange={(e) => setF({ ...f, hp: e.target.value })} />
        <label>{s.fName}<input required maxLength="100" autoComplete="name" value={f.n} onChange={(e) => setF({ ...f, n: e.target.value })} /></label>
        <label>{s.fPhone}<input required type="tel" inputMode="tel" dir="ltr" maxLength="40" autoComplete="tel" value={f.p} onChange={(e) => setF({ ...f, p: e.target.value })} /></label>
        <label>{s.fMsg}<textarea required rows="4" maxLength="1900" value={f.m} onChange={(e) => setF({ ...f, m: e.target.value })} /></label>
        <div className="btns"><button className="btn gold" type="submit" disabled={fs === 'busy'}>{fs === 'busy' ? '…' : s.send}</button>
          <a className="btn" href={`tel:${phone}`}>{t.call}</a></div>
        {fs === 'ok' && <p className="ok" role="status">{lang === 'ar' ? 'وصلتنا رسالتك. سنرد عليك قريبا.' : 'We received your message. We will reply soon.'}</p>}
        {fs === 'err' && <p className="err" ref={(el) => el && el.focus()} tabIndex="-1" role="alert">{lang === 'ar' ? 'تعذر الإرسال. يرجى المحاولة عبر واتساب.' : 'Could not send. Try WhatsApp.'} <button type="button" className="btn" onClick={retry}>{lang === 'ar' ? 'إعادة المحاولة' : 'Try again'}</button></p>}
      </form>
    </section>
    {cartNames.length > 0 && <div className="qcart">
      {cartOpen && <div className="qpanel">
        <b>{ar0 ? 'قائمة طلب عرض السعر' : 'Quote request list'}</b>
        {cartNames.map((n) => <div className="qrow" key={n}><span>{n}</span>
          <input value={cart[n]} placeholder={ar0 ? 'الكمية (اختياري)' : 'Quantity (optional)'} onChange={(e) => setCart({ ...cart, [n]: e.target.value })} />
          <button type="button" className="qx" aria-label="remove" onClick={() => toggleCart(n)}>×</button></div>)}
        <a className="btn gold" target="_blank" rel="noreferrer" onClick={() => ST.quoteReq({ kind: 'cart', products: cartNames.map((n) => n + (cart[n] ? ' - ' + cart[n] : '')), message: cartText, lang })} href={'https://wa.me/201122058481?text=' + encodeURIComponent(cartText)}>{ar0 ? 'أرسل الطلب عبر واتساب' : 'Send on WhatsApp'}</a>
      </div>}
      <button type="button" className="btn gold qtoggle" onClick={() => setCartOpen(!cartOpen)}>{ar0 ? 'قائمة الطلب (' + cartNames.length + ')' : 'Quote list (' + cartNames.length + ')'}</button>
    </div>}
    <a className="wabtn" aria-label="WhatsApp" href={'https://wa.me/201122058481?text=' + encodeURIComponent(lang === 'ar' ? 'السلام عليكم، أرغب في الاستفسار عن منتجاتكم' : 'Hello, I would like to ask about your products')} target="_blank" rel="noreferrer"><Ic n="wa" s={26} /></a>
    <SiteFoot lang={lang} t={t} />
  </div>;
}
