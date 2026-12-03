import React, { useCallback, useEffect, useState } from 'react';
import { Logo, Controls } from './Public';
import * as S from './store';
import { T as TT } from './i18n';
import { ContentEditor } from './ContentEditor';
import { P } from './products';
import { Auth } from './Account';
import { DocSheet, makePdfFile, useFit } from './DocSheet';

const waNum = (p) => { const d = String(p || '').replace(/\D/g, ''); if (!d) return ''; if (d.startsWith('20')) return d; if (d.startsWith('0')) return '2' + d; return d; };
const waLink = (p, text) => `https://wa.me/${waNum(p)}?text=${encodeURIComponent(text)}`;
const formUrl = (id, l) => `${window.location.origin}${window.location.pathname}#/form/${id}${l ? '/' + l : ''}`;

const today = () => new Date().toISOString().slice(0, 10);
const num = (v) => Number(v) || 0;
const money = (v) => num(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function useRows(name) {
  const [rows, setRows] = useState([]);
  const seq = React.useRef(0);
  const load = useCallback(() => { const n = ++seq.current; return S.list(name).then((r) => { if (n === seq.current) setRows(r); }); }, [name]);
  useEffect(() => { load(); let tm; const un = S.subscribe(() => { load(); clearTimeout(tm); tm = setTimeout(load, 1500); }); return () => { clearTimeout(tm); un(); }; }, [load]);
  return rows;
}
const docTotals = (d) => {
  const sub = (d.items || []).reduce((s, i) => s + num(i.qty) * num(i.price), 0);
  const vat = sub * num(d.vat) / 100;
  return { sub, vat, total: sub + vat };
};

export function Admin(props) {
  const { t } = props;
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { S.ready().then(() => { setUser(S.account.isOwner() ? S.currentUser() : null); setReady(true); }); }, []);
  if (!ready) return <div className="center">…</div>;
  if (!user) return <Auth {...props} />;
  return <Panel {...props} user={user} onOut={() => S.account.out().then(() => setUser(null))} />;
}

function Login({ t, lang, theme, toggleLang, toggleTheme, onIn }) {
  const [email, setEmail] = useState(''); const [pass, setPass] = useState(''); const [err, setErr] = useState('');
  const go = async (e) => {
    e.preventDefault(); setErr('');
    try { await S.login(email.trim(), pass); onIn(email.trim()); } catch { setErr(t.a.bad); }
  };
  return <div className="login">
    <div className="ctrl top"><Controls t={t} theme={theme} toggleLang={toggleLang} toggleTheme={toggleTheme} /></div>
    <form onSubmit={go} className="panel">
      <Logo lang={lang} theme={theme} h={56} />
      <h2>{t.a.title}</h2>
      <label>{t.a.email}<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" /></label>
      <label>{t.a.pass}<input type="password" value={pass} onChange={(e) => setPass(e.target.value)} required autoComplete="current-password" /></label>
      {err && <p className="err">{err}</p>}
      <button className="btn gold" type="submit">{t.a.login}</button>
      {S.DEMO && <p className="hint">{t.a.demoHint}</p>}
      <a href="#/" className="back">← {t.name}</a>
    </form>
  </div>;
}

function PendMsg() { const r = useRows('messages'); const n = r.filter((x) => x.status === 'new').length; return n ? <span className="badge">{n}</span> : null; }
function Messages({ t }) {
  const rows = useRows('messages');
  const ar = t.a.qty !== 'Quantity';
  const isMail = (v) => /@/.test(v || '');
  const phoneDigits = (v) => String(v || '').replace(/\D/g, '');
  return <section>
    {rows.length === 0 && <p className="empty">{ar ? 'لا توجد رسائل.' : 'No messages.'}</p>}
    <div className="list">{rows.map((m) => <div className="item" key={m.id}>
      <div className="cells"><span><b>{m.name || (ar ? 'زائر' : 'Visitor')}</b> {m.status === 'new' && <span className="badge">{ar ? 'جديد' : 'new'}</span>}</span><span>{m.email}</span><span>{m.createdAt ? new Date(m.createdAt).toLocaleString(ar ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</span></div>
      <p style={{ whiteSpace: 'pre-wrap', margin: '6px 0' }}>{m.message}</p>
      <div className="acts">
        {isMail(m.email) ? <a className="lnk" href={`mailto:${m.email}?subject=${encodeURIComponent(ar ? 'رد من مليفيرا' : 'Reply from Mellifera')}`}>{ar ? 'رد بالإيميل' : 'Reply by email'}</a>
          : phoneDigits(m.email).length >= 8 ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(m.email, ar ? 'أهلا، بخصوص رسالتك لمليفيرا' : 'Hello, about your message to Mellifera')}>{ar ? 'رد على واتساب' : 'Reply on WhatsApp'}</a> : null}
        {m.status === 'new' ? <button onClick={() => S.update('messages', m.id, { status: 'done' })}>{ar ? 'تم' : 'Done'}</button> : <button onClick={() => S.update('messages', m.id, { status: 'new' })}>{ar ? 'إرجاع كجديد' : 'Mark new'}</button>}
        <button onClick={async () => { if (window.confirm(t.a.confirmDel)) await S.remove('messages', m.id); }}>{t.a.del}</button>
      </div>
    </div>)}</div>
  </section>;
}
function Pend() { const r = useRows('applications'); const n = r.filter((x) => x.status === 'pending').length; return n ? <span className="badge">{n}</span> : null; }
const PATHS = {"dash": "<path d=\"M3 11l9-8 9 8\"/><path d=\"M5 10v10h14V10\"/><path d=\"M10 20v-6h4v6\"/>", "customers": "<circle cx=\"9\" cy=\"8\" r=\"3.5\"/><path d=\"M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6\"/><path d=\"M16 4.6a3.5 3.5 0 010 6.8\"/><path d=\"M18 14.3c2.2.7 3.5 2.6 3.5 5.7\"/>", "docs": "<path d=\"M6 3h9l4 4v14H6z\"/><path d=\"M15 3v4h4\"/><path d=\"M9 12h7M9 16h7\"/>", "payments": "<rect x=\"2.5\" y=\"6\" width=\"19\" height=\"13\" rx=\"2\"/><path d=\"M2.5 10.5h19\"/><path d=\"M6 15h4\"/>", "inventory": "<path d=\"M21 8l-9-5-9 5 9 5z\"/><path d=\"M3 8v8l9 5 9-5V8\"/><path d=\"M12 13v8\"/>", "orders": "<path d=\"M2 6h11v10H2z\"/><path d=\"M13 9h4l4 3.5V16h-8\"/><circle cx=\"6.5\" cy=\"17.5\" r=\"1.8\"/><circle cx=\"17\" cy=\"17.5\" r=\"1.8\"/>", "apps": "<path d=\"M9 4h6v3H9z\"/><path d=\"M7 5.5H5v15h14v-15h-2\"/><path d=\"M9 13l2 2 4-4\"/>", "messages": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M3.5 6.5L12 13l8.5-6.5\"/>", "users": "<rect x=\"4.5\" y=\"10.5\" width=\"15\" height=\"10\" rx=\"2\"/><path d=\"M8 10.5V7.5a4 4 0 018 0v3\"/>", "activity": "<path d=\"M3 12h4l3-8 4 16 3-8h4\"/>", "changes": "<path d=\"M4 20l1-4L16.5 4.5a2 2 0 013 3L8 19z\"/><path d=\"M14.5 6.5l3 3\"/>", "content": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18\"/><path d=\"M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18\"/>", "menu": "<path d=\"M4 7h16M4 12h16M4 17h16\"/>"};
const Ico = ({ n }) => <svg className="ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PATHS[n] }} />;
const TABS = ['dash', 'customers', 'docs', 'payments', 'inventory', 'orders', 'apps', 'messages', 'users', 'activity', 'changes', 'content'];

async function syncEmails() {
  try {
    const [c, o, d] = await Promise.all([S.list('customers'), S.list('orders'), S.list('docs')]);
    const em = (id) => S.normEmail((c.find((x) => x.id === id) || {}).email);
    for (const [name, rows] of [['orders', o], ['docs', d]]) for (const r of rows) { const e = em(r.customerId); if ((r.customerEmail || '') !== e) await S.update(name, r.id, { customerEmail: e }); }
  } catch { /* ignore */ }
}
function Panel({ t, lang, theme, toggleLang, toggleTheme, user, onOut }) {
  const [tab, setTab] = useState('dash');
  const [open, setOpen] = useState(() => { const v = localStorage.getItem('mel_side'); return v === null ? window.innerWidth > 800 : v === '1'; });
  const flip = (v) => { setOpen(v); localStorage.setItem('mel_side', v ? '1' : '0'); };
  const pick = (k) => { setTab(k); if (window.innerWidth <= 800) flip(false); window.scrollTo({ top: 0 }); };
  useEffect(() => { syncEmails(); }, []);
  return <div className="admin">
    <header className="bar">
      <Logo lang={lang} theme={theme} h={38} onClick={(e) => { e.preventDefault(); setTab('dash'); window.scrollTo({ top: 0 }); }} />
      <button className="pill" onClick={() => flip(!open)} aria-label="menu"><Ico n="menu" /></button>
      <span className="who">{user}</span>
      <div className="ctrl">
        <Controls t={t} theme={theme} toggleLang={toggleLang} toggleTheme={toggleTheme} />
        <button className="pill" onClick={onOut}>{t.a.logout}</button>
      </div>
    </header>
    <div className={'shell ' + (open ? 'so' : 'sc')}>
    {open && <div className="sback" onClick={() => flip(false)} />}
    <nav className="side">{TABS.map((k) => <button key={k} title={t.a.tabs[k]} className={tab === k ? 'on' : ''} onClick={() => pick(k)}><i><Ico n={k} /></i><span className="lb">{t.a.tabs[k]}</span>{k === 'apps' && <Pend />}{k === 'messages' && <PendMsg />}{k === 'changes' && <PendCh />}</button>)}</nav>
    <main className="content">
      {tab === 'dash' && <Dash t={t} />}
      {tab === 'customers' && <Customers t={t} />}
      {tab === 'apps' && <Apps t={t} />}
      {tab === 'messages' && <Messages t={t} />}
      {tab === 'users' && <Users t={t} />}
      {tab === 'activity' && <Activity t={t} />}
      {tab === 'changes' && <Changes t={t} />}
      {tab === 'content' && <ContentEditor t={t} />}
      {tab === 'docs' && <Docs t={t} />}
      {tab === 'payments' && <Payments t={t} />}
      {tab === 'inventory' && <Inventory t={t} />}
      {tab === 'orders' && <Orders t={t} />}
    </main>
    </div>
  </div>;
}

const fdt = (x, ar) => (x ? new Date(x).toLocaleString(ar ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
function PendCh() { const r = useRows('changes'); const n = r.filter((x) => x.status === 'pending').length; return n ? <span className="badge">{n}</span> : null; }
function Changes({ t }) {
  const rows = useRows('changes'); const cust = useRows('customers');
  const ar = t.a.qty !== 'Quantity';
  const lab = { name: ar ? 'الاسم' : 'Name', phone: ar ? 'الهاتف' : 'Phone', address: ar ? 'العنوان' : 'Address' };
  const sorted = [...rows].sort((p, q) => (q.createdAt || 0) - (p.createdAt || 0));
  const find = (r) => cust.find((c) => S.normEmail(c.email) === r.email);
  const nextNo = () => 'C-' + String(cust.reduce((m, x) => Math.max(m, parseInt(String(x.no || '').replace(/\D/g, ''), 10) || 0), 0) + 1).padStart(4, '0');
  const approve = async (r, c) => { if (r.kind === 'new' && !c) await S.add('customers', { ...r.fields, email: r.email, no: nextNo() }); else await S.update('customers', c.id, r.fields); await S.update('changes', r.id, { status: 'approved', decidedAt: Date.now() }); };
  const reject = (r) => S.update('changes', r.id, { status: 'rejected', decidedAt: Date.now() });
  return <section>
    <p className="hint">{ar ? 'تعديلات العملاء على بياناتهم. بتتطبق بس لما توافق عليها.' : 'Customer edits to their own details. Applied only when you approve.'}</p>
    {sorted.length === 0 && <p className="empty">{t.a.none}</p>}
    <div className="list">{sorted.map((r) => { const c = find(r); return <div className="item" key={r.id}>
      <div className="cells"><span><b>{r.email}</b> {r.status === 'pending' && <span className="badge">{ar ? 'جديد' : 'new'}</span>}</span><span>{fdt(r.createdAt, ar)}</span><span>{r.kind === 'new' ? (ar ? 'تسجيل عميل جديد' : 'New registration') : (ar ? 'تعديل' : 'Edit')} · {r.status === 'approved' ? (ar ? 'تمت الموافقة' : 'Approved') : r.status === 'rejected' ? (ar ? 'مرفوض' : 'Rejected') : ''}</span></div>
      <div style={{ width: '100%' }}>{Object.entries(r.fields || {}).map(([k, v]) => <p key={k} style={{ margin: '4px 0' }}><b>{lab[k] || k}:</b> {r.kind === 'new' && !c ? <b>{v}</b> : <><s>{c ? (c[k] || '-') : '?'}</s> → <b>{v}</b></>}</p>)}
        {!c && r.kind !== 'new' && <p className="err">{ar ? 'مفيش عميل مسجل بالإيميل ده في قائمة العملاء.' : 'No customer on file with this email.'}</p>}</div>
      {r.status === 'pending' && <div className="acts">{(c || r.kind === 'new') && <button onClick={() => approve(r, c)}>{ar ? 'موافقة' : 'Approve'}</button>}<button onClick={() => reject(r)}>{ar ? 'رفض' : 'Reject'}</button></div>}
    </div>; })}</div>
  </section>;
}
function Users({ t }) {
  const rows = useRows('users');
  const ar = t.a.qty !== 'Quantity';
  const [msg, setMsg] = useState('');
  const sorted = [...rows].sort((p, q) => (q.lastLoginAt || 0) - (p.lastLoginAt || 0));
  const reset = async (e) => { try { await S.account.reset(e); setMsg((ar ? 'تم إرسال رابط تغيير كلمة المرور إلى ' : 'Password reset link sent to ') + e); S.logAct('reset_link', e); } catch { setMsg(ar ? 'حصل خطأ' : 'Error'); } };
  return <section>
    <p className="hint">{ar ? 'كلمات المرور مش بتتشاف لأي حد. لو عميل نسي كلمته، ابعتله رابط تغيير على إيميله.' : 'Passwords are never visible to anyone. If a customer forgot theirs, send a reset link to their email.'}</p>
    {msg && <p className="hint"><b>{msg}</b></p>}
    {sorted.length === 0 && <p className="empty">{t.a.none}</p>}
    <div className="list">{sorted.map((u) => <div className="item" key={u.id}>
      <div className="cells"><span><b>{u.name || '-'}</b></span><span>{u.email}</span><span>{u.provider}</span><span>{ar ? 'آخر دخول: ' : 'Last: '}{fdt(u.lastLoginAt, ar)}</span></div>
      <div className="cells"><span>{ar ? 'تاريخ التسجيل: ' : 'Signed up: '}{u.createdAt ? fdt(u.createdAt, ar) : '-'}</span><span>{ar ? 'الجهاز: ' : 'Device: '}{u.device ? (ar ? ({ phone: 'موبايل', tablet: 'تابلت', computer: 'كمبيوتر' }[u.device] || u.device) : u.device) : '-'}</span><span>{ar ? 'اللغة: ' : 'Language: '}{u.lang || '-'}</span><span>{ar ? 'التوقيت: ' : 'Timezone: '}{u.tz || '-'}</span></div>
      <div className="acts">{u.provider === 'email' && <button onClick={() => reset(u.email)}>{ar ? 'إرسال رابط تغيير كلمة المرور' : 'Send password reset'}</button>}</div>
    </div>)}</div>
  </section>;
}
function Activity({ t }) {
  const rows = useRows('activity');
  const ar = t.a.qty !== 'Quantity';
  const [q, setQ] = useState('');
  const L = { login: ['دخول', 'Sign in'], signup: ['تسجيل حساب جديد', 'Sign up'], logout: ['خروج', 'Sign out'], view_account: ['فتح صفحة حسابه', 'Viewed account'], add: ['إضافة', 'Added'], update: ['تعديل', 'Updated'], delete: ['حذف', 'Deleted'], reset_link: ['إرسال رابط تغيير كلمة مرور', 'Sent reset link'] };
  const nm = (x) => (L[x] ? L[x][ar ? 0 : 1] : x);
  const f = [...rows].sort((p, r) => (r.at || 0) - (p.at || 0)).filter((r) => !q || (r.email || '').includes(q.toLowerCase())).slice(0, 300);
  return <section>
    <input placeholder={ar ? 'ابحث بالإيميل' : 'Filter by email'} dir="ltr" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
    {f.length === 0 && <p className="empty">{t.a.none}</p>}
    <div className="list">{f.map((r) => <div className="item" key={r.id}><div className="cells"><span>{fdt(r.at, ar)}</span><span>{r.email}</span><span><b>{nm(r.type)}</b></span><span>{r.info}</span></div></div>)}</div>
  </section>;
}

function Dash({ t }) {
  const docs = useRows('docs'); const pays = useRows('payments'); const cust = useRows('customers');
  const inv = useRows('inventory'); const orders = useRows('orders');
  const invoiced = docs.filter((d) => d.type === 'invoice').reduce((s, d) => s + docTotals(d).total, 0);
  const paid = pays.reduce((s, p) => s + num(p.amount), 0);
  const low = inv.filter((i) => num(i.qty) <= num(i.minQty)).length;
  const open = orders.filter((o) => o.status !== 'delivered').length;
  const cards = [[t.a.counts, cust.length], [t.a.invoiced, money(invoiced)], [t.a.paid, money(paid)], [t.a.due, money(invoiced - paid)], [t.a.openOrders, open], [t.a.lowStock, low]];
  return <div className="stats">{cards.map(([k, v]) => <div className="stat" key={k}><span>{k}</span><b>{v}</b></div>)}</div>;
}

function Form({ t, fields, init, onSave, onCancel }) {
  const [v, setV] = useState(init || {});
  const set = (k, x) => setV({ ...v, [k]: x });
  return <form className="form" onSubmit={(e) => { e.preventDefault(); onSave(v); }}>
    {fields.map(([k, label, type = 'text', req, opts]) => <label key={k}>{label}
      {type === 'select' ? <select value={v[k] || ''} onChange={(e) => set(k, e.target.value)} required={req}>
        <option value="" />{opts.map(([val, lab]) => <option key={val} value={val}>{lab}</option>)}</select>
        : <input type={type} value={v[k] ?? ''} onChange={(e) => set(k, e.target.value)} required={req} step={type === 'number' ? 'any' : undefined} />}
    </label>)}
    <div className="btns"><button className="btn gold" type="submit">{t.a.save}</button><button type="button" className="btn" onClick={onCancel}>{t.a.cancel}</button></div>
  </form>;
}

function Crud({ t, name, fields, cols, render, extra, prep }) {
  const rows = useRows(name);
  const [edit, setEdit] = useState(null);
  const save = async (v) => { if (edit.id) await S.update(name, edit.id, v); else await S.add(name, prep ? prep(v, rows) : v); setEdit(null); };
  const del = async (id) => { if (window.confirm(t.a.confirmDel)) await S.remove(name, id); };
  return <section>
    <div className="toolbar"><button className="btn gold" onClick={() => setEdit(fields.some((f) => f[2] === 'date') ? { date: today() } : {})}>+ {t.a.add}</button></div>
    {edit && <Form t={t} fields={fields} init={edit} onSave={save} onCancel={() => setEdit(null)} />}
    {rows.length === 0 && !edit && <p className="empty">{t.a.none}</p>}
    <div className="list">{rows.map((r) => <div className="item" key={r.id}>
      <div className="cells">{cols.map((c) => <span key={c}>{render ? render(c, r) : r[c]}</span>)}{extra && extra(r)}</div>
      <div className="acts"><button onClick={() => setEdit(r)}>{t.a.edit}</button><button onClick={() => del(r.id)}>{t.a.del}</button></div>
    </div>)}</div>
  </section>;
}

function Inventory({ t }) {
  return <Crud t={t} name="inventory"
    fields={[['name', t.a.item, 'text', true], ['unit', t.a.unit], ['qty', t.a.qty, 'number', true], ['minQty', t.a.minQty, 'number']]}
    cols={['name', 'qty']}
    render={(c, r) => c === 'qty' ? <>{r.qty} {r.unit} {num(r.qty) <= num(r.minQty) && <em className="low">{t.a.low}</em>}</> : r[c]} />;
}

function Payments({ t }) {
  const cust = useRows('customers');
  const nm = (id) => (cust.find((c) => c.id === id) || {}).name || '';
  return <Crud t={t} name="payments"
    fields={[['customerId', t.a.customer, 'select', true, cust.map((c) => [c.id, c.name])], ['amount', t.a.amount, 'number', true], ['date', t.a.date, 'date', true],
      ['method', t.a.method, 'select', false, [['cash', t.a.cash], ['transfer', t.a.transfer], ['cheque', t.a.cheque]]], ['notes', t.a.notes]]}
    cols={['customerId', 'amount', 'date']}
    render={(c, r) => c === 'customerId' ? nm(r.customerId) : c === 'amount' ? `${money(r.amount)} ${t.a.egp}` : r[c]} />;
}

function Orders({ t }) {
  const cust = useRows('customers');
  const cmap = (id) => cust.find((c) => c.id === id) || {};
  const ar = t.a.qty !== 'Quantity';
  const kinds = [['order', ar ? 'طلب' : 'Order'], ['shipment', ar ? 'شحنة' : 'Shipment']];
  const kl = (k) => (kinds.find((x) => x[0] === k) || kinds[0])[1];
  const prep = (v, rows) => { const k = v.kind || 'order'; const p = k === 'shipment' ? 'S-' : 'O-'; const n = rows.filter((r) => (r.kind || 'order') === k).length + 1; return { ...v, kind: k, no: p + String(n).padStart(4, '0'), customerEmail: S.normEmail(cmap(v.customerId).email) }; };
  const upd = (r) => {
    const c = cmap(r.customerId); const st = t.a.st[r.status] || r.status;
    if (!c.phone) return null;
    if (r.sentStatus === r.status && r.sentAt) return <span className="hint">{ar ? 'تم الإرسال في ' : 'Sent on '}{new Date(r.sentAt).toLocaleString(ar ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>;
    const extra = r.status === 'notreceived' ? (ar ? ' برجاء التواصل معنا لمعرفة السبب.' : ' Please contact us to find out the reason.') : '';
    return <a className="lnk" target="_blank" rel="noreferrer" onClick={() => { S.update('orders', r.id, { sentStatus: r.status, sentAt: Date.now() }); }} href={waLink(c.phone, t.a.statusText(c.name, kl(r.kind), r.no || '', r.desc || '', st) + extra)}>{t.a.sendStatus}</a>;
  };
  return <Crud t={t} name="orders" prep={prep}
    fields={[['kind', ar ? 'النوع' : 'Type', 'select', true, kinds], ['customerId', t.a.customer, 'select', true, cust.map((c) => [c.id, c.name])], ['desc', t.a.desc, 'text', true], ['date', t.a.date, 'date'],
      ['status', t.a.status, 'select', true, Object.entries(t.a.st)]]}
    cols={['no', 'customerId', 'desc', 'status']}
    render={(c, r) => c === 'customerId' ? cmap(r.customerId).name : c === 'no' ? <b>{kl(r.kind)} {r.no}</b> : c === 'status'
      ? <><select value={r.status} onChange={(e) => S.update('orders', r.id, { status: e.target.value })}>{Object.entries(t.a.st).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select> {upd(r)}</>
      : r[c]} />;
}

const UNITS = [['kg', 'كجم', 'kg'], ['ton', 'طن', 'ton'], ['sack', 'شكارة', 'sack'], ['l', 'لتر', 'L'], ['m3', 'متر مكعب', 'm³'], ['jerry3', 'جركن ٣ لتر', 'jerrycan 3 L'], ['jerry5', 'جركن ٥ لتر', 'jerrycan 5 L'], ['jerry20', 'جركن ٢٠ لتر', 'jerrycan 20 L'], ['jerry25', 'جركن ٢٥ لتر', 'jerrycan 25 L'], ['bottle1', 'زجاجة ١ لتر', 'bottle 1 L']];
const unitLbl = (t, u) => { const r = UNITS.find((x) => x[0] === u); return r ? (t.a.qty === 'Quantity' ? r[2] : r[1]) : ''; };
const PRODUCT_NAMES = (en) => P[en ? 'en' : 'ar'].items.map((x) => x.n);

function Docs({ t }) {
  const docs = useRows('docs'); const cust = useRows('customers');
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState(null);
  const nm = (id) => (cust.find((c) => c.id === id) || {}).name || '';
  const nextNo = (type) => (type === 'invoice' ? 'INV-' : 'Q-') + String(docs.filter((d) => d.type === type).length + 1).padStart(4, '0');
  const blank = () => ({ type: 'quote', date: today(), vat: 14, items: [{ name: '', qty: 1, unit: 'kg', price: 0 }] });
  const save = async (d) => {
    const row = { ...d, number: d.number || nextNo(d.type), customerEmail: S.normEmail((cust.find((c) => c.id === d.customerId) || {}).email) };
    delete row.id; delete row.createdAt;
    if (d.id) await S.update('docs', d.id, row); else await S.add('docs', row);
    setEdit(null);
  };
  const toInvoice = async (d) => {
    const row = { ...d, type: 'invoice', number: nextNo('invoice'), date: today() }; delete row.id; delete row.createdAt;
    await S.add('docs', row);
  };
  const del = async (id) => { if (window.confirm(t.a.confirmDel)) await S.remove('docs', id); };
  if (view) return <DocView t={t} d={view} customer={cust.find((c) => c.id === view.customerId)} onBack={() => setView(null)} />;
  return <section>
    <div className="toolbar"><button className="btn gold" onClick={() => setEdit(blank())}>+ {t.a.add}</button></div>
    {edit && <DocForm t={t} init={edit} cust={cust} onSave={save} onCancel={() => setEdit(null)} />}
    {docs.length === 0 && !edit && <p className="empty">{t.a.none}</p>}
    <div className="list">{docs.map((d) => <div className="item" key={d.id}>
      <div className="cells"><span><b>{d.number}</b> · {t.a[d.type]}</span><span>{nm(d.customerId)}</span><span>{d.date}</span><span>{money(docTotals(d).total)} {t.a.egp}</span></div>
      <div className="acts">
        <button onClick={() => setView(d)}>{t.a.print}</button>
        <SendBtns t={t} d={d} c={cust.find((c) => c.id === d.customerId)} />
        {d.type === 'quote' && <button onClick={() => toInvoice(d)}>{t.a.toInvoice}</button>}
        <button onClick={() => setEdit(d)}>{t.a.edit}</button><button onClick={() => del(d.id)}>{t.a.del}</button>
      </div>
    </div>)}</div>
  </section>;
}

function DocForm({ t, init, cust, onSave, onCancel }) {
  const [d, setD] = useState(init);
  const set = (k, x) => setD({ ...d, [k]: x });
  const setItem = (i, k, x) => set('items', d.items.map((it, j) => (j === i ? { ...it, [k]: x } : it)));
  const tot = docTotals(d);
  return <form className="form" onSubmit={(e) => { e.preventDefault(); onSave(d); }}>
    <label>{t.a.type}<select value={d.type} onChange={(e) => set('type', e.target.value)}><option value="quote">{t.a.quote}</option><option value="invoice">{t.a.invoice}</option></select></label>
    <label>{t.a.customer}<select value={d.customerId || ''} onChange={(e) => set('customerId', e.target.value)} required><option value="" />{cust.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <label>{t.a.date}<input type="date" value={d.date} onChange={(e) => set('date', e.target.value)} required /></label>
    <fieldset><legend>{t.a.lines}</legend>
      <datalist id="prodlist">{PRODUCT_NAMES(t.a.qty === 'Quantity').map((n) => <option key={n} value={n} />)}</datalist>
      <div className="line lhead"><span>{t.a.material}</span><span>{t.a.qty}</span><span>{t.a.unitQ}</span><span>{t.a.price}</span><span>{t.a.total}</span><span /></div>
      {d.items.map((it, i) => <div className="line" key={i}>
        <input list="prodlist" placeholder={t.a.material} value={it.name} onChange={(e) => setItem(i, 'name', e.target.value)} required />
        <input type="number" step="any" placeholder={t.a.qty} value={it.qty} onChange={(e) => setItem(i, 'qty', e.target.value)} />
        <select value={it.unit || 'kg'} onChange={(e) => setItem(i, 'unit', e.target.value)}>{UNITS.map((u) => <option key={u[0]} value={u[0]}>{unitLbl(t, u[0])}</option>)}</select>
        <input type="number" step="any" placeholder={t.a.price} value={it.price} onChange={(e) => setItem(i, 'price', e.target.value)} />
        <span className="lt">{money(num(it.qty) * num(it.price))}</span>
        {d.items.length > 1 ? <button type="button" className="x" onClick={() => set('items', d.items.filter((_, j) => j !== i))}>×</button> : <span />}
      </div>)}
      <button type="button" className="btn" onClick={() => set('items', [...d.items, { name: '', qty: 1, unit: 'kg', price: 0 }])}>+ {t.a.addLine}</button>
    </fieldset>
    <label>{t.a.vat}<input type="number" step="any" value={d.vat} onChange={(e) => set('vat', e.target.value)} /></label>
    <p className="hint">{t.a.vatNote}</p>
    <p className="sum">{t.a.subtotal}: {money(tot.sub)} · {t.a.total}: <b>{money(tot.total)} {t.a.egp}</b></p>
    <div className="btns"><button className="btn gold" type="submit">{t.a.save}</button><button type="button" className="btn" onClick={onCancel}>{t.a.cancel}</button></div>
  </form>;
}

function DocView({ t: t0, d, customer, onBack }) {
  const [dl, setDl] = useState(t0.a.qty === 'Quantity' ? 'en' : 'ar');
  const t = TT[dl];
  const en = dl === 'en';
  const capRef = React.useRef(null);
  const fit = useFit();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const tot = money(docTotals(d).total);
  const fname = `Mellifera-${d.type === 'invoice' ? 'Invoice' : 'Quotation'}-${d.number}.pdf`;
  const text = customer ? t.a.docText(customer.name, d, tot, t.a.egp) : '';
  const share = async () => {
    setBusy(true); setMsg('');
    try {
      const file = await makePdfFile(capRef.current, fname);
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: fname, text }); setMsg(t.a.pdfShared); }
        catch (e) { if (e && e.name !== 'AbortError') throw e; }
      } else {
        const u = URL.createObjectURL(file); const a = document.createElement('a'); a.href = u; a.download = fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
        setMsg(t.a.pdfSaved);
      }
    } catch (e) { setMsg(t.a.pdfFail); }
    setBusy(false);
  };
  return <section className="docview">
    <div className="toolbar noprint"><button className="btn" onClick={onBack}>←</button>
      <span className="seg"><button type="button" className={'chip' + (dl === 'ar' ? ' on' : '')} onClick={() => setDl('ar')}>عربي</button><button type="button" className={'chip' + (dl === 'en' ? ' on' : '')} onClick={() => setDl('en')}>English</button></span>
      <button className="btn gold" disabled={busy} onClick={share}>{busy ? '…' : t.a.sharePdf}</button>
      <button className="btn" onClick={() => window.print()}>{t.a.print}</button>
      <SendBtns t={t} d={d} c={customer} /></div>
    {msg && <p className="hint noprint">{msg}</p>}
    <div className="a4box" style={{ height: 1123 * fit, width: 794 * fit }}>
      <div className="a4fit" style={{ transform: `scale(${fit})` }}><DocSheet en={en} d={d} customer={customer} unitLbl={unitLbl} t={t} /></div>
    </div>
    <div className="a4cap" aria-hidden="true"><DocSheet ref={capRef} en={en} d={d} customer={customer} unitLbl={unitLbl} t={t} /></div>
  </section>;
}

function SendBtns({ t, d, c }) {
  if (!c) return null;
  const tot = money(docTotals(d).total);
  const lines = (d.items || []).map((i) => `- ${i.name}: ${i.qty} ${unitLbl(t, i.unit)} × ${money(i.price)} = ${money(num(i.qty) * num(i.price))} ${t.a.egp}`).join('\n');
  const text = t.a.docText(c.name, d, tot, t.a.egp) + '\n' + lines;
  return <>
    {c.phone ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(c.phone, text)}>{t.a.sendWa}</a> : null}
    {c.email ? <a className="lnk" href={`mailto:${c.email}?subject=${encodeURIComponent(`${t.a[d.type]} ${d.number}`)}&body=${encodeURIComponent(text)}`}>{t.a.sendMail}</a> : null}
  </>;
}


const RF = ['name', 'pref', 'bestTime', 'email', 'address', 'interests', 'notes'];
function Review({ t, app, customer, onDone, onClose, pendingCount }) {
  const cust = customer || {};
  const lbl = { name: t.a.name, pref: t.a.pref, bestTime: t.a.bestTime, email: t.a.email2, address: t.a.address, interests: t.a.interests, notes: t.a.notes };
  const show = (k, v) => (k === 'pref' ? ((PREF(t).find((o) => o[0] === v) || [])[1] || v || '') : (v || ''));
  const d = app.data || {};
  const rows = RF.filter((k) => d[k]).map((k) => ({ k, cur: cust[k] || '', nw: d[k], diff: !!cust[k] && String(cust[k]) !== String(d[k]) }));
  const saved = cust.choices || {};
  const [pick, setPick] = useState(() => Object.fromEntries(rows.filter((r) => r.diff).map((r) => [r.k, saved[r.k] || 'new'])));
  const approve = async () => {
    const patch = {}; const choices = { ...saved };
    rows.forEach((r) => { if (!r.diff) patch[r.k] = r.nw; else { choices[r.k] = pick[r.k]; if (pick[r.k] === 'new') patch[r.k] = r.nw; } });
    await S.update('customers', app.customerId, { ...patch, choices });
    await S.update('applications', app.id, { status: 'approved' });
    onDone();
  };
  const reject = async () => { await S.update('applications', app.id, { status: 'rejected' }); onDone(); };
  return <div className="form review">
    <h3>{t.a.review}: {cust.name || '?'} {pendingCount > 1 ? `(${pendingCount})` : ''}</h3>
    {rows.map((r) => <div className="rv" key={r.k}>
      <b>{lbl[r.k]}</b>
      {r.diff ? <div className="rvc">
        <label><input type="radio" name={'rv' + r.k} checked={pick[r.k] === 'old'} onChange={() => setPick({ ...pick, [r.k]: 'old' })} /> {t.a.curVal}: {show(r.k, r.cur)}</label>
        <label><input type="radio" name={'rv' + r.k} checked={pick[r.k] === 'new'} onChange={() => setPick({ ...pick, [r.k]: 'new' })} /> {t.a.newVal}: {show(r.k, r.nw)}</label>
      </div> : <span>{show(r.k, r.nw)}{cust[r.k] ? ` · ${t.a.noChange}` : ''}</span>}
    </div>)}
    <div className="btns"><button className="btn gold" onClick={approve}>{t.a.approve}</button><button className="btn" onClick={reject}>{t.a.reject}</button><button className="btn" onClick={onClose}>{t.a.cancel}</button></div>
  </div>;
}

function Customers({ t }) {
  const rows = useRows('customers'); const apps = useRows('applications');
  const [edit, setEdit] = useState(null); const [added, setAdded] = useState(null); const [rev, setRev] = useState(null);
  const pend = (id) => apps.filter((x) => x.customerId === id && x.status === 'pending').sort((p, q) => String(p.createdAt || '').localeCompare(String(q.createdAt || '')));
  const fields = [['name', t.a.name, 'text', true], ['phone', t.a.phone], ['email', t.a.email2, 'email'], ['address', t.a.address], ['notes', t.a.notes]];
  const nextNo = () => 'C-' + String(rows.reduce((m, r) => Math.max(m, parseInt(String(r.no || '').replace(/\D/g, ''), 10) || 0), 0) + 1).padStart(4, '0');
  const save = async (v) => {
    if (edit.id) { await S.update('customers', edit.id, v); setAdded(null); }
    else { const r = await S.add('customers', { ...v, no: nextNo() }); setAdded(r); }
    setEdit(null);
  };
  const del = async (id) => { if (window.confirm(t.a.confirmDel)) await S.remove('customers', id); };
  const Send = ({ c }) => <>
    {c.phone ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(c.phone, t.a.welcomeText(c.name, c.no || ''))}>{t.a.welcome}</a> : null}
    {c.phone ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(c.phone, TT.ar.a.formText(c.name, formUrl(c.id, 'ar')))}>رابط الفورم (عربي)</a> : null}{c.phone ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(c.phone, t.a.formText(c.name, formUrl(c.id)))}>{t.a.formLink}</a> : null}
    {c.phone ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(c.phone, TT.en.a.formText(c.name, formUrl(c.id, 'en')))}>Form link (EN)</a> : null}
  </>;
  return <section>
    <div className="toolbar"><button className="btn gold" onClick={() => setEdit({})}>+ {t.a.add}</button></div>
    {edit && <Form t={t} fields={fields} init={edit} onSave={save} onCancel={() => setEdit(null)} />}
    {added && <div className="form"><p><b>{t.a.newCust}</b> {added.name} ({added.no})</p>
      {added.phone ? <div className="btns"><Send c={added} /></div> : <p className="hint">{t.a.noPhone}</p>}
      <button className="btn" onClick={() => setAdded(null)}>×</button></div>}
    {rev && pend(rev)[0] && <Review key={pend(rev)[0].id} t={t} app={pend(rev)[0]} customer={rows.find((c) => c.id === rev)} pendingCount={pend(rev).length} onDone={() => {}} onClose={() => setRev(null)} />}
    {rows.length === 0 && !edit && <p className="empty">{t.a.none}</p>}
    <div className="list">{rows.map((r) => <div className="item" key={r.id}>
      <div className="cells"><span><b>{r.no}</b></span><span>{r.name}</span><span>{r.phone}</span><span>{r.email}</span>
        {pend(r.id).length > 0 && <button className="pendbtn" onClick={() => setRev(r.id)}>{t.a.pending} ({pend(r.id).length})</button>}</div>
      <div className="acts"><Send c={r} /><button onClick={() => setEdit(r)}>{t.a.edit}</button><button onClick={() => del(r.id)}>{t.a.del}</button></div>
    </div>)}</div>
  </section>;
}

const PREF = (t) => [['whatsapp', 'WhatsApp'], ['phone', t.a.phone], ['email', t.a.email2]];

function Apps({ t }) {
  const apps = useRows('applications'); const cust = useRows('customers');
  const [edit, setEdit] = useState(null); const [rev, setRev] = useState(null);
  const nm = (id) => (cust.find((c) => c.id === id) || {}).name || '?';
  const fields = [['pref', t.a.pref, 'select', false, PREF(t)], ['bestTime', t.a.bestTime], ['email', t.a.email2, 'email'], ['address', t.a.address], ['interests', t.a.interests], ['notes', t.a.notes]];
  const approve = async (a, data) => {
    const patch = {}; ['pref', 'bestTime', 'email', 'address', 'interests', 'notes'].forEach((k) => { if (data[k]) patch[k] = data[k]; });
    await S.update('customers', a.customerId, patch);
    await S.update('applications', a.id, { status: 'approved', data });
    setEdit(null);
  };
  const reject = (a) => S.update('applications', a.id, { status: 'rejected' });
  const del = async (id) => { if (window.confirm(t.a.confirmDel)) await S.remove('applications', id); };
  return <section>
    {apps.length === 0 && <p className="empty">{t.a.none}</p>}
    {edit && <Form t={t} fields={fields} init={edit.data} onSave={(v) => approve(edit, v)} onCancel={() => setEdit(null)} />}
    {rev && apps.find((x) => x.id === rev) && <Review key={rev} t={t} app={apps.find((x) => x.id === rev)} customer={cust.find((c) => c.id === apps.find((x) => x.id === rev).customerId)} pendingCount={1} onDone={() => setRev(null)} onClose={() => setRev(null)} />}
    <div className="list">{apps.map((a) => <div className="item" key={a.id}>
      <div className="cells"><span><b>{nm(a.customerId)}</b></span><span>{t.a.pref}: {(PREF(t).find((o) => (o[0] ?? o.v ?? o.value) === a.data.pref) || [])[1] || a.data.pref}</span><span>{t.a.interests}: {a.data.interests}</span><span>{t.a.bestTime}: {a.data.bestTime}</span><span>{t.a[a.status]}</span></div>
      <div className="acts">
        {a.status === 'pending' && <><button onClick={() => setRev(a.id)}>{t.a.review}</button><button onClick={() => setEdit(a)}>{t.a.edit}</button><button onClick={() => reject(a)}>{t.a.reject}</button></>}
        <button onClick={() => del(a.id)}>{t.a.del}</button>
      </div>
    </div>)}</div>
  </section>;
}
