import React, { useCallback, useEffect, useState } from 'react';
import { Logo, Controls } from './Public';
import * as S from './store';
import { facebookLogin } from './firebase-config';
import { T as TT } from './i18n';
import { messageKey } from './auth-guard';

const L = {
  ar: { login: 'تسجيل الدخول', signup: 'إنشاء حساب', name: 'الاسم', email: 'البريد الإلكتروني', pass: 'كلمة المرور', google: 'الدخول بحساب جوجل', fb: 'الدخول بحساب فيسبوك', or: 'أو', forgot: 'نسيت كلمة المرور؟', sent: 'إن كان هذا البريد مسجلا لدينا، فقد أرسلنا إليه رابط تغيير كلمة المرور. راجع بريدك.', signupSent: 'تم استلام طلبك. إن كان هذا البريد جديدا، فقد أنشأنا الحساب وأرسلنا رابط تفعيل إليه. سجّل الدخول بكلمة المرور التي اخترتها.', verSent: 'أرسلنا رابط تفعيل على بريدك. فعّل الحساب لتتمكن من الاطلاع على طلباتك.',
    bad: 'البريد أو كلمة المرور غير صحيحة', remember: 'تذكرني على المتصفح', weak: 'يجب ألا تقل كلمة المرور عن ٦ أحرف', err: 'حدث خطأ، يرجى المحاولة مرة أخرى', slow: 'محاولات كثيرة في وقت قصير. حاول مرة أخرى بعد', sec: 'ثانية.', have: 'لدي حساب', newacc: 'حساب جديد', back: 'الرئيسية',
    edit: 'تعديل بياناتي', editHint: 'يراجع فريق مليفيرا أي تعديل قبل تطبيقه.', fname: 'الاسم', fphone: 'رقم الهاتف', faddr: 'العنوان', sendEdit: 'إرسال التعديل للمراجعة', editSent: 'تم إرسال التعديل للمراجعة.', myReq: 'طلبات التعديل', pending: 'قيد المراجعة', approved: 'تمت الموافقة', rejected: 'مرفوض',
    reg: 'أكمل بياناتك', regHint: 'اكتب بياناتك لتسجيلها لدينا. تراجعها الإدارة، وبعد ذلك تظهر طلباتك وعروضك هنا.', fint: 'المنتجات التي تهمك', fnotes: 'ملاحظات', regSent: 'تم إرسال بياناتك للمراجعة، شكرا لك.', sendReg: 'إرسال بياناتي',
    my: 'حسابي', hello: 'أهلا', out: 'خروج', orders: 'طلباتي', docs: 'عروض الأسعار والفواتير', none: 'لا توجد بيانات حتى الآن.', notver: 'لم يتم تفعيل بريدك بعد. افتح الرابط الذي وصلك على بريدك الإلكتروني، ثم اضغط تحديث.', resend: 'إعادة إرسال رابط التفعيل', refresh: 'تحديث', date: 'التاريخ', total: 'الإجمالي', egp: 'جنيه', quote: 'عرض سعر', invoice: 'فاتورة', shipment: 'شحنة', order: 'طلب', wait: 'إذا لم تظهر طلباتك، تأكد أن بريدك هو نفس البريد المسجل لدينا، أو تواصل معنا.', admin: 'الإدارة' },
  en: { login: 'Sign in', signup: 'Create account', name: 'Name', email: 'Email', pass: 'Password', google: 'Continue with Google', fb: 'Continue with Facebook', or: 'or', forgot: 'Forgot password?', sent: 'If this email has an account here, we sent it a password reset link. Check your inbox.', signupSent: 'Request received. If this email is new here, your account was created and a verification link was sent to it. Sign in with the password you chose.', verSent: 'We sent a verification link to your email. Verify it to see your orders.',
    bad: 'Wrong email or password', remember: 'Remember me on this browser', weak: 'Password must be at least 6 characters', err: 'Something went wrong, please try again', slow: 'Too many attempts. Try again in', sec: 'seconds.', have: 'I have an account', newacc: 'New account', back: 'Home',
    edit: 'Edit my details', editHint: 'Any change is reviewed by the Mellifera team before it is applied.', fname: 'Name', fphone: 'Phone', faddr: 'Address', sendEdit: 'Send change for review', editSent: 'Your change was sent for review.', myReq: 'My change requests', pending: 'Pending review', approved: 'Approved', rejected: 'Rejected',
    reg: 'Complete your file', regHint: 'Enter your details to register them with us. Our team reviews them, then your orders and quotes show here.', fint: 'Products you are interested in', fnotes: 'Notes', regSent: 'Your details were sent for review, thank you.', sendReg: 'Send my details',
    my: 'My account', hello: 'Hello', out: 'Sign out', orders: 'My orders', docs: 'Quotes and invoices', none: 'Nothing here yet.', notver: 'Your email is not verified yet. Open the link we emailed you, then press Refresh.', resend: 'Resend verification link', refresh: 'Refresh', date: 'Date', total: 'Total', egp: 'EGP', quote: 'Quotation', invoice: 'Invoice', shipment: 'Shipment', order: 'Order', wait: 'If your orders are missing, make sure this email is the one we have on file, or contact us.', admin: 'Admin' },
};
const n = (v) => Number(v) || 0;
const total = (d) => { const sub = (d.items || []).reduce((s, i) => s + n(i.qty) * n(i.price), 0); return sub + sub * n(d.vat) / 100; };
const money = (v) => n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function useAccount() {
  const [u, setU] = useState(undefined);
  const load = useCallback(() => setU(S.account.user()), []);
  useEffect(() => { S.account.whenReady().then(load); const un = S.subscribe(load); return un; }, [load]);
  return u;
}

export function Auth({ lang, t, theme, toggleLang, toggleTheme }) {
  const l = L[lang];
  const [mode, setMode] = useState('in');
  const [v, setV] = useState({ name: '', email: '', pass: '', hp: '' });
  const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [busy, setBusy] = useState(false);
  // Off by default: the session ends when the browser closes. Ticking it keeps the session on this browser.
  const [remember, setRemember] = useState(false);
  const done = () => { window.location.hash = S.account.isOwner() ? '#/admin' : '#/account'; };
  const code = (e) => String((e && e.code) || '');
  const secs = (e) => Math.max(1, Math.round(Number(e && e.retryAfter) || 0));
  const msg = (e) => { const k = messageKey(code(e)); return k === 'slow' ? `${l.slow} ${secs(e)} ${l.sec}` : k === 'weak' ? l.weak : k === 'bad' ? l.bad : k === 'silent' ? '' : l.err; };
  const run = async (f) => { setErr(''); setInfo(''); setBusy(true); try { await f(); done(); } catch (e) { setErr(msg(e)); } setBusy(false); };
  const submit = (e) => { e.preventDefault(); if (v.hp) return; if (mode === 'up') return signUp(); run(() => S.account.signIn(v.email.trim(), v.pass, remember)); };
  // A fresh sign-up and an email that is already registered give the same answer:
  // the same note, the same switch to the sign-in form, no signed-in session.
  const signUp = async () => { setErr(''); setInfo(''); setBusy(true); try { await S.account.signUp(v.email.trim(), v.pass, v.name.trim()); setV({ ...v, pass: '' }); setMode('in'); setInfo(l.signupSent); } catch (e) { setErr(msg(e)); } setBusy(false); };
  // Same answer whether the email has an account or not, so this cannot be used to probe.
  const forgot = async () => { setErr(''); setInfo(''); if (!v.email.trim()) { setErr(l.email + '؟'); return; } setBusy(true); try { await S.account.reset(v.email.trim()); setInfo(l.sent); } catch (e) { setErr(messageKey(code(e)) === 'slow' ? msg(e) : l.err); } setBusy(false); };
  return <div className="login">
    <div className="ctrl top"><Controls t={t} theme={theme} toggleLang={toggleLang} toggleTheme={toggleTheme} /></div>
    <form onSubmit={submit} className="panel">
      <Logo lang={lang} theme={theme} h={56} />
      <h2>{mode === 'in' ? l.login : l.signup}</h2>
      <button type="button" className="btn" disabled={busy} onClick={() => run(() => S.account.google(remember))}>{l.google}</button>
      {facebookLogin && <button type="button" className="btn" disabled={busy} onClick={() => run(() => S.account.facebook(remember))}>{l.fb}</button>}
      <p className="hint" style={{ textAlign: 'center', margin: 0 }}>{l.or}</p>
      <input className="hp" tabIndex="-1" autoComplete="off" aria-hidden="true" value={v.hp} onChange={(e) => setV({ ...v, hp: e.target.value })} />
      {mode === 'up' && <label>{l.name}<input value={v.name} maxLength="100" onChange={(e) => setV({ ...v, name: e.target.value })} /></label>}
      <label>{l.email}<input type="email" required maxLength="200" aria-invalid={err ? true : undefined} dir="ltr" autoComplete="username" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></label>
      <label>{l.pass}<input type="password" required maxLength="200" aria-invalid={err ? true : undefined} dir="ltr" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={v.pass} onChange={(e) => setV({ ...v, pass: e.target.value })} /></label>
      {mode === 'in' && <label className="check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /><span>{l.remember}</span></label>}
      {err && <p className="err" ref={(el) => el && el.focus()} tabIndex="-1" role="alert">{err}</p>}{info && <p className="hint" role="status">{info}</p>}
      <button className="btn gold" type="submit" disabled={busy}>{mode === 'in' ? l.login : l.signup}</button>
      {mode === 'in' && <button type="button" className="back" disabled={busy} style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={forgot}>{l.forgot}</button>}
      <button type="button" className="back" style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr(''); setInfo(''); }}>{mode === 'in' ? l.newacc : l.have}</button>
      <a href="#/" className="back">← {t.name}</a>
    </form>
  </div>;
}

export function Account(props) {
  const { lang, t, theme, toggleLang, toggleTheme } = props;
  const l = L[lang];
  const u = useAccount();
  const [ch, setCh] = useState(null); const [rg, setRg] = useState({ name: '', phone: '', address: '', interests: '', notes: '' }); const [ev, setEv] = useState({ name: '', phone: '', address: '' }); const [orders, setOrders] = useState(null); const [docs, setDocs] = useState(null); const [note, setNote] = useState(''); const [nt, setNt] = useState([]);
  useEffect(() => {
    if (u === undefined) return;
    if (!u) { window.location.hash = '#/login'; return; }
    if (S.account.isOwner()) { window.location.hash = '#/admin'; return; }
    S.account.refreshToken().catch(() => {}).then(() => {
    S.listWhere('changes', 'uid', u.uid).then(setCh).catch(() => setCh([]));
    if (!u.verified) return;
    Promise.all([
      S.listWhere('orders', 'customerEmail', u.email).catch(() => []),
      S.listWhere('docs', 'customerEmail', u.email).catch(() => []),
      S.listWhere('notices', 'customerEmail', u.email).catch(() => []),
    ]).then(([o, d, n]) => { setOrders(o); setDocs(d); setNt(n); S.logAct('view_account', 'orders:' + o.length + ' docs:' + d.length); });
    });
  }, [u && u.email, u && u.verified]);
  if (!u) return <div className="center">…</div>;
  const st = (TT[lang].a.st || {});
  const fmt = (x) => (x ? new Date(x).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB') : '');
  return <div className="admin">
    <header className="bar">
      <Logo lang={lang} theme={theme} h={38} onClick={(e) => { e.preventDefault(); window.location.hash = '#/'; }} />
      <span className="who">{u.name || u.email}</span>
      <div className="ctrl"><Controls t={t} theme={theme} toggleLang={toggleLang} toggleTheme={toggleTheme} /><button className="pill" onClick={() => S.account.out().then(() => { window.location.hash = '#/'; })}>{l.out}</button></div>
    </header>
    <main className="content">
      <h2>{l.my}</h2>
      <p className="hint">{l.hello} {u.name || ''} · {u.email}</p>
      {!u.verified && <div className="form"><p>{l.notver}</p>
        <div className="btns"><button className="btn gold" onClick={() => S.account.refresh()}>{l.refresh}</button><button className="btn" onClick={() => S.account.resendVerify().then(() => setNote(l.verSent))}>{l.resend}</button></div>{note && <p className="hint">{note}</p>}</div>}
      {u.verified && ch && !ch.some((c) => c.kind === 'new') && <form className="form" onSubmit={async (e) => { e.preventDefault(); if (!rg.name.trim()) return; const notes = [rg.interests && (l.fint + ': ' + rg.interests), rg.notes].filter(Boolean).join(' | ').slice(0, 400); const f = { name: rg.name.trim().slice(0, 100) }; if (rg.phone.trim()) f.phone = rg.phone.trim().slice(0, 30); if (rg.address.trim()) f.address = rg.address.trim().slice(0, 200); if (notes) f.notes = notes; await S.add('changes', { uid: u.uid, email: u.email, kind: 'new', fields: f, status: 'pending' }); setNote(l.regSent); S.listWhere('changes', 'uid', u.uid).then(setCh); }}>
        <h3>{l.reg}</h3><p className="hint">{l.regHint}</p>
        <label>{l.fname}<input required value={rg.name} maxLength="100" onChange={(e) => setRg({ ...rg, name: e.target.value })} /></label>
        <label>{l.fphone}<input dir="ltr" value={rg.phone} maxLength="30" onChange={(e) => setRg({ ...rg, phone: e.target.value })} /></label>
        <label>{l.faddr}<input value={rg.address} maxLength="200" onChange={(e) => setRg({ ...rg, address: e.target.value })} /></label>
        <label>{l.fint}<input value={rg.interests} maxLength="150" onChange={(e) => setRg({ ...rg, interests: e.target.value })} /></label>
        <label>{l.fnotes}<input value={rg.notes} maxLength="150" onChange={(e) => setRg({ ...rg, notes: e.target.value })} /></label>
        <button className="btn gold" type="submit">{l.sendReg}</button>{note && <p className="hint">{note}</p>}
      </form>}
      {u.verified && <>
        {nt.length > 0 && <><h3>{lang === 'en' ? 'Notices' : 'تنبيهات'}</h3><div className="list">{[...nt].sort((p, q) => (q.createdAt || 0) - (p.createdAt || 0)).map((n) => <div className="item" key={n.id}><p style={{ whiteSpace: 'pre-line', margin: 0 }}>{n.text}</p><span className="hint">{new Date(n.createdAt).toLocaleDateString('en-GB')}</span></div>)}</div></>}
        <h3>{l.orders}</h3>
        {orders && orders.length === 0 && <p className="empty">{l.none}</p>}
        <div className="list">{(orders || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).map((o) => <div className="item" key={o.id}>
          <div className="cells"><span><b>{l[o.kind || 'order']} {o.no}</b></span><span>{o.desc}</span><span>{o.date}</span><span>{st[o.status] || o.status}</span></div></div>)}</div>
        <h3>{l.docs}</h3>
        {docs && docs.length === 0 && <p className="empty">{l.none}</p>}
        <div className="list">{(docs || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).map((d) => <div className="item" key={d.id}>
          <div className="cells"><span><b>{d.number}</b> · {l[d.type] || d.type}</span><span>{d.date}</span><span>{money(total(d))} {l.egp}</span></div>
          <div style={{ width: '100%', fontSize: '.9rem', color: 'var(--mut)' }}>{(d.items || []).map((i) => `${i.name} × ${i.qty}`).join('، ')}</div></div>)}</div>
        <p className="hint">{l.wait}</p>
        {ch && ch.some((c) => c.kind === 'new') && <><h3>{l.edit}</h3>
        <form className="form" onSubmit={async (e) => { e.preventDefault(); const f = {}; if (ev.name.trim()) f.name = ev.name.trim().slice(0, 100); if (ev.phone.trim()) f.phone = ev.phone.trim().slice(0, 30); if (ev.address.trim()) f.address = ev.address.trim().slice(0, 200); if (!Object.keys(f).length) return; await S.add('changes', { uid: u.uid, email: u.email, kind: 'edit', fields: f, status: 'pending' }); setEv({ name: '', phone: '', address: '' }); setNote(l.editSent); S.listWhere('changes', 'uid', u.uid).then(setCh); }}>
          <p className="hint">{l.editHint}</p>
          <label>{l.fname}<input value={ev.name} maxLength="100" onChange={(e) => setEv({ ...ev, name: e.target.value })} /></label>
          <label>{l.fphone}<input dir="ltr" value={ev.phone} maxLength="30" onChange={(e) => setEv({ ...ev, phone: e.target.value })} /></label>
          <label>{l.faddr}<input value={ev.address} maxLength="200" onChange={(e) => setEv({ ...ev, address: e.target.value })} /></label>
          <button className="btn gold" type="submit">{l.sendEdit}</button>{note && <p className="hint">{note}</p>}
        </form></>}
        {ch && ch.length > 0 && <><h3>{l.myReq}</h3><div className="list">{[...ch].sort((p, q) => (q.createdAt || 0) - (p.createdAt || 0)).map((c) => <div className="item" key={c.id}><div className="cells"><span>{Object.values(c.fields || {}).join(' · ')}</span><span>{fmt(c.createdAt)}</span><span><b>{l[c.status] || c.status}</b></span></div></div>)}</div></>}
      </>}
    </main>
  </div>;
}
