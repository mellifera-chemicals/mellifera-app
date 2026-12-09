import React, { useState } from 'react';
import { Logo, Controls } from './Public';
import { P } from './products';
import * as S from './store';

const L = {
  ar: { title: 'استكمال بيانات العميل', intro: 'يرجى ملء البيانات التالية لنتمكن من خدمتك على نحو أفضل. وستراجعها الإدارة.', pref: 'وسيلة التواصل المفضلة', time: 'أفضل وقت للتواصل', email: 'البريد الإلكتروني', addr: 'العنوان', prods: 'المنتجات التي تهمك', notes: 'ملاحظات', send: 'إرسال', done: 'تم الإرسال، شكرا لك. سنتواصل معك قريبا.', wa: 'واتساب', ph: 'مكالمة هاتفية', em: 'بريد إلكتروني', err: 'حدث خطأ، يرجى المحاولة مرة أخرى', bad: 'هذا الرابط غير صالح أو لم يعد يعمل. يرجى التواصل معنا على واتساب لنرسل لك رابطا جديدا.' },
  en: { title: 'Complete your customer details', intro: 'Please fill in the details below so we can serve you better. Our team will review them.', pref: 'Preferred contact method', time: 'Best time to contact', email: 'Email', addr: 'Address', prods: 'Products you are interested in', notes: 'Notes', send: 'Submit', done: 'Submitted, thank you. We will contact you soon.', wa: 'WhatsApp', ph: 'Phone call', em: 'Email', err: 'Something went wrong, please try again', bad: 'This link is not valid or has stopped working. Please contact us on WhatsApp for a new link.' },
};

export function CustomerForm({ id, token, lang, t, theme, toggleLang, toggleTheme }) {
  const l = L[lang];
  const [v, setV] = useState({ name: '', pref: 'whatsapp', bestTime: '', email: '', address: '', notes: '' });
  const [sel, setSel] = useState([]);
  const [state, setState] = useState(token ? '' : 'bad');
  const names = P[lang].items.map((x) => x.n);
  const toggle = (n) => setSel(sel.includes(n) ? sel.filter((x) => x !== n) : [...sel, n]);
  const summary = () => (lang === 'ar'
    ? `تم ملء بيانات العميل: ${v.name}\nوسيلة التواصل: ${v.pref === 'whatsapp' ? 'واتساب' : v.pref === 'phone' ? 'مكالمة' : 'بريد إلكتروني'}\nأفضل وقت: ${v.bestTime || '-'}\nالمنتجات: ${sel.join('، ') || '-'}\nالعنوان: ${v.address || '-'}\nملاحظات: ${v.notes || '-'}`
    : `Customer details filled in: ${v.name}\nPreferred contact: ${v.pref}\nBest time: ${v.bestTime || '-'}\nProducts: ${sel.join(', ') || '-'}\nAddress: ${v.address || '-'}\nNotes: ${v.notes || '-'}`);
  const submit = async (e) => {
    e.preventDefault(); setState('');
    if (!token) { setState('bad'); return; }
    try {
      await S.add('applications', { customerId: id, formToken: token, status: 'pending', data: { ...v, interests: sel.join('، ') } });
      setState('done');
    } catch (err) {
      // A wrong or stale token is refused by the rules; say so instead of a generic error.
      setState(/permission|insufficient|not-found/i.test(String((err && err.code) || err)) ? 'bad' : 'err');
    }
  };
  return <div className="login">
    <div className="ctrl top"><Controls t={t} theme={theme} toggleLang={toggleLang} toggleTheme={toggleTheme} /></div>
    <form onSubmit={submit} className="panel wide">
      <Logo lang={lang} theme={theme} h={56} />
      <h2>{l.title}</h2>
      {state === 'bad' ? <><p className="lead">{l.bad}</p>
        <a className="btn gold" target="_blank" rel="noreferrer" href={'https://wa.me/201122058481?text=' + encodeURIComponent(lang === 'ar' ? 'السلام عليكم، أحتاج رابطا جديدا لاستكمال بياناتي لدى مليفيرا.' : 'Hello, I need a new link to complete my details with Mellifera.')}>{lang === 'ar' ? 'تواصل معنا على واتساب' : 'Contact us on WhatsApp'}</a></> : state === 'done' ? <><p className="lead">{l.done}</p>
        <a className="btn gold" target="_blank" rel="noreferrer" href={'https://wa.me/201122058481?text=' + encodeURIComponent(summary())}>{lang === 'ar' ? 'أرسل ملخص البيانات لمليفيرا على واتساب' : 'Send the summary to Mellifera on WhatsApp'}</a></> : <>
        <p className="hint">{l.intro}</p>
        <label>{lang === 'ar' ? 'الاسم' : 'Name'}<input required maxLength="100" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></label>
        <label>{l.pref}<select value={v.pref} onChange={(e) => setV({ ...v, pref: e.target.value })}>
          <option value="whatsapp">{l.wa}</option><option value="phone">{l.ph}</option><option value="email">{l.em}</option></select></label>
        <label>{l.time}<input maxLength="100" value={v.bestTime} onChange={(e) => setV({ ...v, bestTime: e.target.value })} /></label>
        <label>{l.email}<input type="email" maxLength="200" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></label>
        <label>{l.addr}<input maxLength="300" value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} /></label>
        <fieldset className="checks"><legend>{l.prods}</legend>
          {names.map((n) => <label className="chk" key={n}><input type="checkbox" checked={sel.includes(n)} onChange={() => toggle(n)} />{n}</label>)}
        </fieldset>
        <label>{l.notes}<textarea rows="3" maxLength="700" value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></label>
        {state === 'err' && <p className="err" ref={(el) => el && el.focus()} tabIndex="-1" role="alert">{l.err}</p>}
        <button className="btn gold" type="submit">{l.send}</button>
      </>}
    </form>
  </div>;
}
