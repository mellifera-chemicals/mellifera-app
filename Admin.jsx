import React, { useCallback, useEffect, useState } from 'react';
import { Logo, Controls } from './Public';
import * as S from './store';
import { T as TT } from './i18n';
import { ContentEditor } from './ContentEditor';
import { P } from './products';
import { Auth } from './Account';
import { DocSheet, makePdfFile, useFit } from './DocSheet';
import { StatementSheet } from './Statement';
import { Accounting } from './Accounting';
import { VAT_CATS } from './accounting';
import { isArchived, activeOnly, archivedOnly } from './customers';
import { ACT, ACTS, actsOfItems, yearOf, counterKey, formatCode, custCode, chainOf, isCancelled } from './numbering';

const waNum = (p) => { const d = String(p || '').replace(/\D/g, ''); if (!d) return ''; if (d.startsWith('20')) return d; if (d.startsWith('0')) return '2' + d; return d; };
const waLink = (p, text) => `https://wa.me/${waNum(p)}?text=${encodeURIComponent(text)}`;
// The form link carries the customer's own random token; the database rules accept a
// submission only when the token matches that customer.
const formUrl = (id, token, l) => `${window.location.origin}${window.location.pathname}#/form/${id}${token ? '/' + token : ''}${l ? '/' + l : ''}`;
const newToken = () => { const b = new Uint8Array(18); if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(b); else for (let i = 0; i < b.length; i++) b[i] = Math.floor(Math.random() * 256); return Array.from(b, (x) => ('0' + x.toString(16)).slice(-2)).join(''); };
// A record written by someone else may hold anything. Never hand a raw value to React.
const txt = (v) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v).slice(0, 200) : String(v));

class TabBoundary extends React.Component {
  constructor(p) { super(p); this.state = { err: false }; }
  static getDerivedStateFromError() { return { err: true }; }
  render() {
    if (!this.state.err) return this.props.children;
    const ar = this.props.ar;
    return <div className="form">
      <p className="err">{ar ? 'تعذر عرض هذا القسم لأن أحد السجلات غير مكتمل. البيانات محفوظة، ويمكنك حذف السجل الناقص أو إصلاحه.' : 'This section could not be shown because one record is incomplete. Nothing is lost; delete or fix the incomplete row.'}</p>
      <div className="btns"><button className="btn gold" onClick={() => this.setState({ err: false })}>{ar ? 'إعادة المحاولة' : 'Try again'}</button><button className="btn" onClick={() => window.location.reload()}>{ar ? 'إعادة تحميل اللوحة' : 'Reload the panel'}</button></div>
    </div>;
  }
}

const today = () => new Date().toISOString().slice(0, 10);
const num = (v) => Number(v) || 0;
const money = (v) => num(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function useRowsState(name) {
  const [st, setSt] = useState({ rows: [], ready: false, failed: false });
  const seq = React.useRef(0);
  // A failed read keeps whatever was loaded before and sets `failed`; it never replaces the list with an empty one.
  const load = useCallback(() => { const n = ++seq.current; return S.list(name).then((r) => { if (n === seq.current) setSt({ rows: r, ready: true, failed: false }); }).catch(() => { if (n === seq.current) setSt((o) => ({ ...o, failed: true })); }); }, [name]);
  useEffect(() => { load(); let tm; const un = S.subscribe(() => { load(); clearTimeout(tm); tm = setTimeout(load, 1500); }); return () => { clearTimeout(tm); un(); }; }, [load]);
  return { ...st, reload: load };
}
const useRows = (name) => useRowsState(name).rows;
const docTotals = (d) => {
  const sub = (d.items || []).reduce((s, i) => s + num(i.qty) * num(i.price), 0);
  const vat = sub * num(d.vat) / 100;
  return { sub, vat, total: sub + vat };
};

const docTypeLabel = (ty, ar) => ty === 'invoice' ? (ar ? 'فاتورة' : 'Invoice') : ty === 'credit' ? (ar ? 'إشعار دائن' : 'Credit note') : (ar ? 'عرض سعر' : 'Quote');

export function Admin(props) {
  const { t } = props;
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sync = () => setUser((prev) => { const n = S.account.isOwner() ? S.currentUser() : null; return prev === n ? prev : n; });
    let on = true;
    // The panel used to wait for the backend with no fallback: if that promise never
    // settled (blocked App Check, a permission error, a stalled network) a visitor who
    // was not signed in sat on a blank page showing "…" for good. Settle either way,
    // and settle on a timer too, so a stranger always reaches the sign-in form.
    const settle = () => { if (!on) return; sync(); setReady(true); };
    const tm = setTimeout(settle, 5000);
    S.ready().then(() => { clearTimeout(tm); settle(); }, () => { clearTimeout(tm); settle(); });
    // A sign-in from the /#/admin form does not change the hash, so re-check when the session changes.
    const un = S.subscribe(() => { if (on) sync(); });
    return () => { on = false; clearTimeout(tm); un(); };
  }, []);
  if (!ready) return <div className="loading" role="status" aria-live="polite"><div className="spinner" aria-hidden="true" /><p>{props.lang === 'ar' ? 'جاري التحميل…' : 'Loading…'}</p></div>;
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
  const isMail = (v) => /@/.test(String(v || ''));
  const phoneDigits = (v) => String(v || '').replace(/\D/g, '');
  return <section>
    {rows.length === 0 && <p className="empty">{ar ? 'لا توجد رسائل.' : 'No messages.'}</p>}
    <div className="list">{rows.map((m) => <div className="item" key={m.id}>
      <div className="cells"><span><b>{txt(m.name) || (ar ? 'زائر' : 'Visitor')}</b> {m.status === 'new' && <span className="badge">{ar ? 'جديد' : 'new'}</span>}</span><span>{txt(m.email)}</span><span>{m.createdAt ? new Date(m.createdAt).toLocaleString(ar ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</span></div>
      <p style={{ whiteSpace: 'pre-wrap', margin: '6px 0' }}>{txt(m.message)}</p>
      <div className="acts">
        {isMail(m.email) ? <a className="lnk" href={`mailto:${txt(m.email)}?subject=${encodeURIComponent(ar ? 'رد من مليفيرا' : 'Reply from Mellifera')}`}>{ar ? 'رد عبر البريد الإلكتروني' : 'Reply by email'}</a>
          : phoneDigits(m.email).length >= 8 ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(txt(m.email), ar ? 'السلام عليكم، بخصوص رسالتكم إلى مليفيرا' : 'Hello, about your message to Mellifera')}>{ar ? 'رد عبر واتساب' : 'Reply on WhatsApp'}</a> : null}
        {m.status === 'new' ? <button onClick={() => S.update('messages', m.id, { status: 'done' })}>{ar ? 'تم' : 'Done'}</button> : <button onClick={() => S.update('messages', m.id, { status: 'new' })}>{ar ? 'إعادة كجديد' : 'Mark new'}</button>}
        <button onClick={async () => { if (window.confirm(t.a.confirmDel)) await S.remove('messages', m.id); }}>{t.a.del}</button>
      </div>
    </div>)}</div>
  </section>;
}
function PendQ() { const r = useRows('quoteRequests'); const n = r.filter((x) => x.status === 'new').length; return n ? <span className="badge">{n}</span> : null; }
function Quotes({ t }) {
  const rows = useRows('quoteRequests');
  const ar = t.a.qty !== 'Quantity';
  const kinds = ar ? { product: 'زر المنتج', cart: 'قائمة الطلب', form: 'نموذج الطلب' } : { product: 'Product button', cart: 'Quote list', form: 'Request form' };
  return <section>
    {rows.length === 0 && <p className="empty">{ar ? 'لا توجد طلبات عروض أسعار بعد. تظهر هنا كل مرة يضغط فيها زائر على طلب عرض سعر، حتى لو لم يرسل الرسالة على واتساب.' : 'No quote requests yet. They appear here whenever a visitor presses a quote button, even if they never send the WhatsApp message.'}</p>}
    <div className="list">{rows.map((m) => <div className="item" key={m.id}>
      <div className="cells"><span><b>{(Array.isArray(m.products) ? m.products.map(txt) : []).join('، ') || (ar ? 'بدون منتج محدد' : 'No product')}</b> {m.status === 'new' && <span className="badge">{ar ? 'جديد' : 'new'}</span>}</span><span>{txt(kinds[m.kind] || m.kind)}</span>{m.name ? <span>{txt(m.name)}</span> : null}{m.phone ? <span dir="ltr">{txt(m.phone)}</span> : null}<span>{m.createdAt ? new Date(m.createdAt).toLocaleString(ar ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : ''}</span></div>
      {m.message ? <p style={{ whiteSpace: 'pre-wrap', margin: '6px 0' }}>{txt(m.message)}</p> : null}
      <div className="acts">
        {String(m.phone || '').replace(/\D/g, '').length >= 8 ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(m.phone, ar ? 'السلام عليكم، بخصوص طلب عرض السعر من موقع مليفيرا' : 'Hello, about your quote request on the Mellifera website')}>{ar ? 'رد عبر واتساب' : 'Reply on WhatsApp'}</a> : null}
        {m.status === 'new' ? <button onClick={() => S.update('quoteRequests', m.id, { status: 'done' })}>{ar ? 'تمت المعالجة' : 'Mark handled'}</button> : <button onClick={() => S.update('quoteRequests', m.id, { status: 'new' })}>{ar ? 'إعادة كجديد' : 'Mark new'}</button>}
        <button onClick={async () => { if (window.confirm(t.a.confirmDel)) await S.remove('quoteRequests', m.id); }}>{t.a.del}</button>
      </div>
    </div>)}</div>
  </section>;
}
function Pend() { const r = useRows('applications'); const n = r.filter((x) => x.status === 'pending').length; return n ? <span className="badge">{n}</span> : null; }
const PATHS = {"quotes": "<path d=\"M6 3h9l4 4v14H6z\"/><path d=\"M15 3v4h4\"/><path d=\"M9 12h7M9 16h7\"/>", "dash": "<path d=\"M3 11l9-8 9 8\"/><path d=\"M5 10v10h14V10\"/><path d=\"M10 20v-6h4v6\"/>", "customers": "<circle cx=\"9\" cy=\"8\" r=\"3.5\"/><path d=\"M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6\"/><path d=\"M16 4.6a3.5 3.5 0 010 6.8\"/><path d=\"M18 14.3c2.2.7 3.5 2.6 3.5 5.7\"/>", "docs": "<path d=\"M6 3h9l4 4v14H6z\"/><path d=\"M15 3v4h4\"/><path d=\"M9 12h7M9 16h7\"/>", "payments": "<rect x=\"2.5\" y=\"6\" width=\"19\" height=\"13\" rx=\"2\"/><path d=\"M2.5 10.5h19\"/><path d=\"M6 15h4\"/>", "inventory": "<path d=\"M21 8l-9-5-9 5 9 5z\"/><path d=\"M3 8v8l9 5 9-5V8\"/><path d=\"M12 13v8\"/>", "orders": "<path d=\"M2 6h11v10H2z\"/><path d=\"M13 9h4l4 3.5V16h-8\"/><circle cx=\"6.5\" cy=\"17.5\" r=\"1.8\"/><circle cx=\"17\" cy=\"17.5\" r=\"1.8\"/>", "apps": "<path d=\"M9 4h6v3H9z\"/><path d=\"M7 5.5H5v15h14v-15h-2\"/><path d=\"M9 13l2 2 4-4\"/>", "messages": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M3.5 6.5L12 13l8.5-6.5\"/>", "users": "<rect x=\"4.5\" y=\"10.5\" width=\"15\" height=\"10\" rx=\"2\"/><path d=\"M8 10.5V7.5a4 4 0 018 0v3\"/>", "activity": "<path d=\"M3 12h4l3-8 4 16 3-8h4\"/>", "changes": "<path d=\"M4 20l1-4L16.5 4.5a2 2 0 013 3L8 19z\"/><path d=\"M14.5 6.5l3 3\"/>", "content": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18\"/><path d=\"M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18\"/>", "alerts": "<path d=\"M6 16V11a6 6 0 0112 0v5l1.5 2h-15z\"/><path d=\"M10 21h4\"/>", "menu": "<path d=\"M4 7h16M4 12h16M4 17h16\"/>", "accounting": "<path d=\"M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3z\"/><path d=\"M5 17a3 3 0 013-3h10\"/><path d=\"M9 8h6\"/>"};
const Ico = ({ n }) => <svg className="ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PATHS[n] }} />;
const HELP = { customers: ['لا يوجد عملاء بعد. اضغط "+ إضافة" وسجّل أول عميل، ثم أرسل إليه رابط النموذج من زر ⋯.', 'No customers yet. Press "+ Add", then send the form link from the ⋯ menu.'],
  docs: ['لا توجد عروض أسعار أو فواتير. اضغط "+ إضافة"، واختر العميل وأدخل البنود، ويمكنك تحويل عرض السعر إلى فاتورة.', 'No quotes or invoices yet. Press "+ Add", pick a customer and add lines. A quote can become an invoice.'],
  payments: ['لا توجد دفعات. اضغط "+ إضافة"، واختر العميل والفاتورة، وأرفق الإيصال إن وُجد.', 'No payments yet. Press "+ Add", pick the customer and invoice, and attach the receipt if any.'],
  inventory: ['المخزون فارغ. اضغط "+ إضافة" وسجّل الصنف والكمية وحد التنبيه.', 'Inventory is empty. Press "+ Add" with the item, quantity and alert level.'],
  orders: ['لا توجد طلبات أو شحنات. اضغط "+ إضافة" واختر العميل والحالة.', 'No orders or shipments yet. Press "+ Add" and pick the customer and status.'],
  apps: ['لا توجد استمارات جديدة. تظهر هنا عندما يملأ العميل رابط النموذج.', 'No submissions yet. They appear here when a customer fills the form link.'],
  changes: ['لا توجد طلبات تعديل. تظهر عندما يعدّل العميل بياناته من حسابه، وتُطبَّق بعد موافقتك.', 'No edit requests. They appear when a customer edits their data and apply after you approve.'],
  users: ['لا توجد حسابات بعد. تظهر فور تسجيل أي شخص في الموقع.', 'No accounts yet. They appear when someone signs up.'],
  activity: ['السجل فارغ. يسجل عمليات الدخول والتعديلات والموافقات.', 'The log is empty. It records sign-ins, edits and approvals.'] };
const Empty = ({ k, ar }) => <p className="empty">{(HELP[k] || ['لا توجد بيانات حتى الآن.', 'Nothing here yet.'])[ar ? 0 : 1]}</p>;
const hit = (r, q) => !q || JSON.stringify({ ...r, file: 0 }).toLowerCase().includes(q.trim().toLowerCase());
const Srch = ({ q, set, ar }) => <input className="srch" type="search" value={q} onChange={(e) => set(e.target.value)} placeholder={ar ? 'بحث' : 'Search'} aria-label="search" />;
const More = ({ children }) => <details className="more"><summary aria-label="more">⋯</summary><div className="acts">{children}</div></details>;
const credit = (v, ar, egp) => (v < -0.005 ? <b className="cr">{ar ? 'رصيد العميل ' : 'Customer credit '}{money(-v)} {egp}</b> : <b>{ar ? 'المتبقي عليه ' : 'Remaining '}{money(v)} {egp}</b>);
const TL = (t, k) => t.a.tabs[k] || (k === 'alerts' ? (t.a.qty === 'Quantity' ? 'Alerts' : 'التنبيهات') : k);
const TABS = ['dash', 'customers', 'docs', 'payments', 'accounting', 'alerts', 'inventory', 'orders', 'apps', 'quotes', 'messages', 'users', 'activity', 'changes', 'content'];

async function syncEmails() {
  try {
    const [c, o, d] = await Promise.all([S.list('customers'), S.list('orders'), S.list('docs')]);
    const em = (id) => S.normEmail((c.find((x) => x.id === id) || {}).email);
    for (const [name, rows] of [['orders', o], ['docs', d]]) for (const r of rows) { const e = em(r.customerId); if ((r.customerEmail || '') !== e) await S.update(name, r.id, { customerEmail: e }); }
  } catch { /* ignore */ }
}
// One-time: every document that predates the numbering scheme gets a permanent code
// in the order it was created, so nothing is left uncoded. It only touches records
// that still have no code, so an interrupted run resumes on the next visit.
function CodeMigration() {
  const docs = useRowsState('docs'); const pays = useRowsState('payments'); const exps = useRowsState('expenses'); const jrn = useRowsState('journal'); const cust = useRowsState('customers');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!docs.ready || !pays.ready || !exps.ready || !jrn.ready || !cust.ready) return;
    let stop = false;
    (async () => {
      let count = 0;
      const groups = [['docs', docs.rows], ['payments', pays.rows], ['expenses', exps.rows], ['journal', jrn.rows]];
      for (const [coll, rows] of groups) {
        const missing = rows.filter((r) => r && !r.number).sort((a, b) => (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0) || String(a.date || '').localeCompare(String(b.date || '')));
        for (const r of missing) {
          if (stop) return;
          const type = coll === 'docs' ? (r.type || 'quote') : coll === 'payments' ? 'payment' : coll === 'expenses' ? 'expense' : 'manual';
          const act = r.activity || (coll === 'docs' ? (actsOfItems(r.items)[0] || 'T') : 'T');
          const year = yearOf(r.date);
          const n = await S.allocCounter(counterKey(type, act, year));
          await S.update(coll, r.id, { number: formatCode(type, act, year, n), activity: act });
          count += 1;
        }
      }
      // Customer codes move to the agreed CL- series. A document points at the
      // customer's id, never at its code, so correcting the code breaks no link.
      const taken = new Set(cust.rows.map((c) => String(c.no || '')));
      for (const c of cust.rows) {
        if (stop) return;
        const cur = String(c.no || '');
        if (/^CL-\d{4}$/.test(cur)) continue;
        const digits = (cur.match(/(\d+)/) || [])[1];
        let code = digits ? 'CL-' + String(digits).padStart(4, '0') : '';
        if (!code || taken.has(code)) code = custCode(await S.allocCounter('CL'));
        taken.add(code);
        await S.update('customers', c.id, { no: code });
        count += 1;
      }
      const maxCl = Math.max(0, ...[...taken].map((t2) => Number(String(t2).replace(/\D/g, '')) || 0));
      if (maxCl) await S.ensureCounter('CL', maxCl);
      if (!stop && count) setMsg(count);
    })();
    return () => { stop = true; };
  }, [docs.ready, pays.ready, exps.ready, jrn.ready, cust.ready]);
  if (!msg) return null;
  return <p className="hint">{'تم منح رمز دائم لـ' + msg + ' سجلًا لم يكن له رمز، بالترتيب الزمني لإنشائه.'}</p>;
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
      <button className="pill menu" onClick={() => flip(!open)} aria-label="menu"><Ico n="menu" /></button>
      <span className="who">{user}</span>
      <div className="ctrl">
        <Controls t={t} theme={theme} toggleLang={toggleLang} toggleTheme={toggleTheme} />
        <button className="pill" onClick={onOut}>{t.a.logout}</button>
      </div>
    </header>
    <div className={'shell ' + (open ? 'so' : 'sc')}>
    <CodeMigration />
    {open && <div className="sback" onClick={() => flip(false)} />}
    <nav className="side">{TABS.map((k) => <button key={k} title={TL(t, k)} className={tab === k ? 'on' : ''} onClick={() => pick(k)}><i><Ico n={k} /></i><span className="lb">{TL(t, k)}</span>{k === 'apps' && <Pend />}{k === 'quotes' && <PendQ />}{k === 'messages' && <PendMsg />}{k === 'changes' && <PendCh />}</button>)}</nav>
    <main className="content">
      <TabBoundary key={tab} ar={t.a.qty !== 'Quantity'}>
      {tab === 'dash' && <Dash t={t} go={pick} />}
      {tab === 'customers' && <Customers t={t} />}
      {tab === 'apps' && <Apps t={t} />}
      {tab === 'quotes' && <Quotes t={t} />}
      {tab === 'messages' && <Messages t={t} />}
      {tab === 'users' && <Users t={t} />}
      {tab === 'activity' && <Activity t={t} />}
      {tab === 'changes' && <Changes t={t} />}
      {tab === 'content' && <ContentEditor t={t} />}
      {tab === 'docs' && <Docs t={t} />}
      {tab === 'payments' && <Payments t={t} />}
      {tab === 'accounting' && <Accounting t={t} go={pick} />}
      {tab === 'alerts' && <Alerts t={t} />}
      {tab === 'inventory' && <Inventory t={t} />}
      {tab === 'orders' && <Orders t={t} />}
      </TabBoundary>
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
  const approve = async (r, c) => { const f = r.fields && typeof r.fields === 'object' ? r.fields : {}; if (r.kind === 'new' && !c) await S.add('customers', { ...f, email: r.email, no: nextNo(), formToken: newToken() }); else await S.update('customers', c.id, f); await S.update('changes', r.id, { status: 'approved', decidedAt: Date.now() }); };
  const reject = (r) => S.update('changes', r.id, { status: 'rejected', decidedAt: Date.now() });
  return <section>
    <p className="hint">{ar ? 'تعديلات العملاء على بياناتهم. تُطبَّق فقط بعد موافقتك عليها.' : 'Customer edits to their own details. Applied only when you approve.'}</p>
    {sorted.length === 0 && <Empty k="changes" ar={t.a.qty !== 'Quantity'} />}
    <div className="list">{sorted.map((r) => { const c = find(r); return <div className="item" key={r.id}>
      <div className="cells"><span><b>{r.email}</b> {r.status === 'pending' && <span className="badge">{ar ? 'جديد' : 'new'}</span>}</span><span>{fdt(r.createdAt, ar)}</span><span>{r.kind === 'new' ? (ar ? 'تسجيل عميل جديد' : 'New registration') : (ar ? 'تعديل' : 'Edit')} · {r.status === 'approved' ? (ar ? 'تمت الموافقة' : 'Approved') : r.status === 'rejected' ? (ar ? 'مرفوض' : 'Rejected') : ''}</span></div>
      <div style={{ width: '100%' }}>{Object.entries(r.fields && typeof r.fields === 'object' ? r.fields : {}).map(([k, v]) => <p key={k} style={{ margin: '4px 0' }}><b>{lab[k] || txt(k)}:</b> {r.kind === 'new' && !c ? <b>{txt(v)}</b> : <><s>{c ? (txt(c[k]) || '-') : '?'}</s> → <b>{txt(v)}</b></>}</p>)}
        {!c && r.kind !== 'new' && <p className="err">{ar ? 'لا يوجد عميل مسجل بهذا البريد الإلكتروني في قائمة العملاء.' : 'No customer on file with this email.'}</p>}</div>
      {r.status === 'pending' && <div className="acts">{(c || r.kind === 'new') && <button onClick={() => approve(r, c)}>{ar ? 'موافقة' : 'Approve'}</button>}<button onClick={() => reject(r)}>{ar ? 'رفض' : 'Reject'}</button></div>}
    </div>; })}</div>
  </section>;
}
function Users({ t }) {
  const rows = useRows('users');
  const ar = t.a.qty !== 'Quantity';
  const [msg, setMsg] = useState('');
  const sorted = [...rows].sort((p, q) => (q.lastLoginAt || 0) - (p.lastLoginAt || 0));
  const reset = async (e) => { try { await S.account.reset(e); setMsg((ar ? 'تم إرسال رابط تغيير كلمة المرور إلى ' : 'Password reset link sent to ') + e); S.logAct('reset_link', e); } catch { setMsg(ar ? 'حدث خطأ' : 'Error'); } };
  return <section>
    <p className="hint">{ar ? 'كلمات المرور لا يمكن لأحد الاطلاع عليها. إذا نسي العميل كلمة المرور، أرسل إليه رابط تغييرها على بريده الإلكتروني.' : 'Passwords are never visible to anyone. If a customer forgot theirs, send a reset link to their email.'}</p>
    {msg && <p className="hint"><b>{msg}</b></p>}
    {sorted.length === 0 && <Empty k="users" ar={t.a.qty !== 'Quantity'} />}
    <div className="list">{sorted.map((u) => <div className="item" key={u.id}>
      <div className="cells"><span><b>{txt(u.name) || '-'}</b> {/test|\+t\d/i.test(txt(u.name) + ' ' + txt(u.email)) && <span className="badge">{ar ? 'تجريبي' : 'test'}</span>}</span><span>{txt(u.email)}</span><span>{txt(u.provider)}</span><span>{ar ? 'آخر دخول: ' : 'Last: '}{fdt(u.lastLoginAt, ar)}</span></div>
      <div className="cells"><span>{ar ? 'تاريخ التسجيل: ' : 'Signed up: '}{u.createdAt ? fdt(u.createdAt, ar) : '-'}</span><span>{ar ? 'الجهاز: ' : 'Device: '}{txt(u.device) ? (ar ? ({ phone: 'هاتف محمول', tablet: 'جهاز لوحي', computer: 'كمبيوتر' }[u.device] || txt(u.device)) : txt(u.device)) : '-'}</span><span>{ar ? 'اللغة: ' : 'Language: '}{txt(u.lang) || '-'}</span><span>{ar ? 'التوقيت: ' : 'Timezone: '}{txt(u.tz) || '-'}</span></div>
      <div className="acts">{u.provider === 'email' && <button onClick={() => reset(txt(u.email))}>{ar ? 'إرسال رابط تغيير كلمة المرور' : 'Send password reset'}</button>}</div>
    </div>)}</div>
  </section>;
}
function Activity({ t }) {
  const rows = useRows('activity');
  const ar = t.a.qty !== 'Quantity';
  const [q, setQ] = useState('');
  const L = { login: ['دخول', 'Sign in'], signup: ['تسجيل حساب جديد', 'Sign up'], logout: ['خروج', 'Sign out'], view_account: ['فتح صفحة حسابه', 'Viewed account'], add: ['إضافة', 'Added'], update: ['تعديل', 'Updated'], delete: ['حذف', 'Deleted'], reset_link: ['إرسال رابط تغيير كلمة مرور', 'Sent reset link'] };
  const nm = (x) => (L[x] ? L[x][ar ? 0 : 1] : x);
  const f = [...rows].sort((p, r) => num(r.at) - num(p.at)).filter((r) => !q || String(r.email || '').includes(q.toLowerCase())).slice(0, 300);
  return <section>
    <div className="toolbar"><button className="btn gold" onClick={async () => { const out = { exportedAt: new Date().toISOString() }; for (const n of ['customers', 'docs', 'payments', 'orders', 'inventory', 'applications', 'quoteRequests', 'messages', 'changes', 'notices', 'users', 'settings', 'activity']) { try { out[n] = await S.list(n); } catch { out[n] = 'unavailable'; } } const u = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' })); const l = document.createElement('a'); l.href = u; l.download = 'mellifera-backup-' + today() + '.json'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }}>{ar ? 'نسخة احتياطية كاملة (JSON)' : 'Full backup (JSON)'}</button></div>
    <input placeholder={ar ? 'ابحث بالبريد الإلكتروني' : 'Filter by email'} dir="ltr" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
    {f.length === 0 && <Empty k="activity" ar={t.a.qty !== 'Quantity'} />}
    <div className="list">{f.map((r) => <div className="item" key={r.id}><div className="cells"><span>{fdt(r.at, ar)}</span><span>{txt(r.email)}</span><span><b>{txt(nm(r.type))}</b></span><span>{txt(r.info)}</span></div></div>)}</div>
  </section>;
}

function Dash({ t, go }) {
  const ar = t.a.qty !== 'Quantity';
  const dDocs = useRowsState('docs'); const dPays = useRowsState('payments'); const dCust = useRowsState('customers');
  const dInv = useRowsState('inventory'); const dOrd = useRowsState('orders'); const dQr = useRowsState('quoteRequests');
  const docs = dDocs.rows; const pays = dPays.rows; const cust = dCust.rows; const inv = dInv.rows; const orders = dOrd.rows;
  const ready = dDocs.ready && dPays.ready && dCust.ready && dInv.ready && dOrd.ready;
  const newReq = dQr.rows.filter((x) => x.status === 'new').length;
  const invoiced = docs.filter((d) => d.type === 'invoice').reduce((s, d) => s + docTotals(d).total, 0);
  const paid = pays.reduce((s, p) => s + num(p.amount), 0);
  // Money attached to an invoice and money that is not: the remaining figure is what is
  // still owed on invoices, and the unapplied part is shown next to it instead of being
  // quietly counted as if it had been applied.
  const allocated = docs.filter((d) => d.type === 'invoice').reduce((s, d) => s + paidOn(pays, d.id), 0);
  const unalloc = paid - allocated;
  const remInvoices = invoiced - allocated;
  const low = inv.filter((i) => num(i.qty) <= num(i.minQty)).length;
  const open = orders.filter((o) => o.status !== 'delivered').length;
  const states = [dDocs, dPays, dCust, dInv, dOrd, dQr];
  const failed = states.some((x) => x.failed);
  const v = (x) => (ready ? x : failed ? '—' : '…');
  const cards = [[t.a.tabs.quotes, dQr.ready ? newReq : failed ? '—' : '…', 'quotes'], [t.a.counts, v(cust.length), 'customers'], [t.a.invoiced, v(money(invoiced)), 'docs'], [t.a.paid, v(money(paid)), 'payments'], [t.a.due, v(money(remInvoices)), 'docs'],
    [ar ? 'دفعات غير موزعة على فواتير' : 'Payments not applied to invoices', v(money(unalloc)), 'payments'],
    [t.a.openOrders, v(open), 'orders'], [t.a.lowStock, v(low), 'inventory']];
  return <>
    {failed && <p className="err" role="alert">{ar ? 'حدث خطأ، يرجى المحاولة مرة أخرى' : 'Something went wrong, please try again'} <button type="button" className="btn" onClick={() => states.forEach((x) => x.failed && x.reload())}>{ar ? 'إعادة المحاولة' : 'Try again'}</button></p>}
    <div className="stats dashgrid">
      {cards.map(([k, x, to]) => <button type="button" className="stat link" key={k} onClick={() => go && go(to)}><span>{k}</span><b>{x}</b></button>)}
      {go && ['docs', 'payments', 'alerts', 'customers'].map((k) => <button key={k} type="button" className="stat link navcard" onClick={() => go(k)}><span>{t.a.tabs[k]}</span><b><Ico n={k} /><i className="chev" aria-hidden="true">›</i></b></button>)}
    </div>
  </>;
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

function Crud({ t, name, fields, cols, render, extra, prep, hay }) {
  const all = useRows(name); const [q, setQ] = useState('');
  const rows = all.filter((r) => hit(hay ? { ...r, _h: hay(r) } : r, q));
  const [edit, setEdit] = useState(null);
  const save = async (v) => { if (edit.id) await S.update(name, edit.id, v); else await S.add(name, prep ? prep(v, rows) : v); setEdit(null); };
  const del = async (id) => { if (window.confirm(t.a.confirmDel)) await S.remove(name, id); };
  return <section>
    <div className="toolbar"><button className="btn gold" onClick={() => setEdit(fields.some((f) => f[2] === 'date') ? { date: today() } : {})}>+ {t.a.add}</button><Srch q={q} set={setQ} ar={t.a.qty !== 'Quantity'} /></div>
    {edit && <Form t={t} fields={fields} init={edit} onSave={save} onCancel={() => setEdit(null)} />}
    {all.length === 0 && !edit && <Empty k={name} ar={t.a.qty !== 'Quantity'} />}
    <div className="list">{rows.map((r) => <div className="item" key={r.id}>
      <div className="cells">{cols.map((c) => <span key={c}>{render ? render(c, r) : r[c]}</span>)}{extra && extra(r)}</div>
      <More><button onClick={() => setEdit(r)}>{t.a.edit}</button><button onClick={() => del(r.id)}>{t.a.del}</button></More>
    </div>)}</div>
  </section>;
}

function Inventory({ t }) {
  return <Crud t={t} name="inventory"
    fields={[['name', t.a.item, 'text', true], ['unit', t.a.unit], ['qty', t.a.qty, 'number', true], ['minQty', t.a.minQty, 'number']]}
    cols={['name', 'qty']}
    render={(c, r) => c === 'qty' ? <>{r.qty} {r.unit} {num(r.qty) <= num(r.minQty) && <em className="low">{t.a.low}</em>}</> : r[c]} />;
}

const csvDown = (name, head, rows) => {
  const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const txt = '\uFEFF' + [head, ...rows].map((r) => r.map(q).join(',')).join('\r\n');
  const u = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = u; a.download = name + '-' + today() + '.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
};
// Customer balance: live invoices, less credit notes, less payments received.
const custBal = (cid, docs, pays) => docs.filter((d) => d.customerId === cid && (d.type === 'invoice' || d.type === 'credit') && d.status !== 'cancelled').reduce((s, d) => s + (d.type === 'credit' ? -docTotals(d).total : docTotals(d).total), 0) - pays.filter((p) => p.customerId === cid).reduce((s, p) => s + num(p.amount), 0);
const paidOn = (pays, docId, exceptId) => pays.reduce((s, p) => p.id === exceptId ? s : s + (p.alloc || []).filter((a) => a.docId === docId).reduce((x, a) => x + num(a.amount), 0), 0);
const fileToData = (f) => new Promise((res, rej) => {
  const rd = new FileReader();
  rd.onerror = () => rej(new Error('read'));
  rd.onload = () => {
    if (/^image\//.test(f.type)) {
      const im = new Image();
      im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res({ name: f.name.replace(/\.\w+$/, '') + '.jpg', type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.72) }); };
      im.onerror = () => rej(new Error('img'));
      im.src = rd.result;
    } else if (f.type === 'application/pdf') {
      if (rd.result.length > 800000) rej(new Error('big')); else res({ name: f.name, type: f.type, data: rd.result });
    } else rej(new Error('type'));
  };
  rd.readAsDataURL(f);
});
const openFile = async (f) => { const b = await (await fetch(f.data)).blob(); window.open(URL.createObjectURL(b), '_blank'); };
function PayForm({ t, init, cust, docs, pays, onSave, onCancel }) {
  const ar = t.a.qty !== 'Quantity';
  const [v, setV] = useState({ method: 'cash', ...init });
  const [al, setAl] = useState(() => { const o = {}; (init.alloc || []).forEach((a) => { o[a.docId] = a.amount; }); return o; });
  const [err, setErr] = useState('');
  const set = (k, x) => setV({ ...v, [k]: x });
  const invs = docs.filter((d) => d.type === 'invoice' && d.customerId === v.customerId && d.status !== 'cancelled');
  const rem = (d) => docTotals(d).total - paidOn(pays, d.id, init.id);
  const sum = Object.values(al).reduce((s, x) => s + num(x), 0);
  const left = num(v.amount) - sum;
  const auto = () => { let r = num(v.amount); const o = {}; [...invs].sort((p, q) => String(p.date).localeCompare(String(q.date))).forEach((d) => { const x = Math.max(0, Math.min(r, rem(d))); if (x > 0) { o[d.id] = Math.round(x * 100) / 100; r -= x; } }); setAl(o); };
  const pick = async (e) => { const f = e.target.files[0]; if (!f) return; setErr(''); try { set('file', await fileToData(f)); } catch (x) { setErr(x.message === 'big' ? (ar ? 'ملف PDF كبير (الحد الأقصى حوالي ٥٠٠ ك.ب). يرجى تصوير الإيصال كصورة.' : 'PDF too large (about 500 KB max). Use a photo of the receipt.') : (ar ? 'يمكن رفع صورة أو ملف PDF فقط.' : 'Upload a photo or PDF only.')); } };
  const submit = (e) => {
    e.preventDefault();
    if (left < -0.005) { setErr(ar ? 'مجموع التوزيع على الفواتير أكبر من مبلغ الدفعة.' : 'Allocated total is more than the payment amount.'); return; }
    if (invs.length && sum <= 0 && !window.confirm(ar ? 'لم تختر أي فاتورة. هل تريد حفظ الدفعة كرصيد مقدّم دون ربطها بفاتورة؟' : 'No invoice selected. Save as an advance payment?')) return;
    const alloc = Object.entries(al).filter(([, x]) => num(x) > 0).map(([docId, x]) => ({ docId, number: (docs.find((d) => d.id === docId) || {}).number || '', amount: num(x) }));
    onSave({ ...v, amount: num(v.amount), alloc });
  };
  return <form className="form" onSubmit={submit}>
    <label>{t.a.customer}<select value={v.customerId || ''} onChange={(e) => { setV({ ...v, customerId: e.target.value }); setAl({}); }} required><option value="" />{cust.filter((c) => !isArchived(c) || c.id === v.customerId).map((c) => <option key={c.id} value={c.id}>{c.name}{isArchived(c) ? ' — مؤرشف' : ''}</option>)}</select></label>
    <label>{t.a.amount}<input type="number" step="any" value={v.amount ?? ''} onChange={(e) => set('amount', e.target.value)} required /></label>
    <label>{t.a.date}<input type="date" value={v.date || ''} onChange={(e) => set('date', e.target.value)} required /></label>
    <label>{t.a.method}<select value={v.method || ''} onChange={(e) => set('method', e.target.value)}>{[['cash', t.a.cash], ['transfer', t.a.transfer], ['cheque', t.a.cheque]].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
    {v.customerId && <div className="alloc">
      <b>{ar ? 'لأي فاتورة هذه الدفعة؟' : 'Apply this payment to which invoice?'}</b>
      {invs.length === 0 && <p className="hint">{ar ? 'لا توجد فواتير لهذا العميل. ستُحفظ الدفعة كرصيد مقدّم.' : 'No invoices for this customer. It will be saved as an advance.'}</p>}
      {invs.map((d) => <div className="arow" key={d.id}><span><b>{d.number}</b> · {d.date}</span><span>{ar ? 'الإجمالي ' : 'Total '}{money(docTotals(d).total)}</span><span>{ar ? 'المتبقي ' : 'Remaining '}{money(rem(d))}</span>
        <input type="number" step="any" min="0" placeholder={ar ? 'المبلغ على هذه الفاتورة' : 'Amount on this invoice'} value={al[d.id] ?? ''} onChange={(e) => setAl({ ...al, [d.id]: e.target.value })} /></div>)}
      {invs.length > 0 && <div className="arow"><button type="button" className="btn" onClick={auto}>{ar ? 'توزيع تلقائي (الأقدم أولا)' : 'Auto-split (oldest first)'}</button><span>{ar ? 'موزّع ' : 'Allocated '}{money(sum)}</span><span style={left < -0.005 ? { color: '#b00' } : null}>{ar ? 'غير موزّع ' : 'Unallocated '}{money(left)}</span></div>}
    </div>}
    <label>{ar ? 'إيصال / مرجع التحويل (صورة أو PDF)' : 'Receipt / transfer reference (photo or PDF)'}<input type="file" accept="image/*,application/pdf" onChange={pick} /></label>
    {v.file && <p className="hint">{v.file.name} <button type="button" className="lnk" onClick={() => openFile(v.file)}>{ar ? 'عرض' : 'View'}</button> <button type="button" className="lnk" onClick={() => set('file', null)}>{ar ? 'إزالة' : 'Remove'}</button></p>}
    <label>{t.a.notes}<input value={v.notes || ''} onChange={(e) => set('notes', e.target.value)} /></label>
    {err && <p className="hint"><b>{err}</b></p>}
    <div className="btns"><button className="btn gold" type="submit">{t.a.save}</button><button type="button" className="btn" onClick={onCancel}>{t.a.cancel}</button></div>
  </form>;
}
function Payments({ t }) {
  const ar = t.a.qty !== 'Quantity';
  const cust = useRows('customers'); const docs = useRows('docs'); const pays = useRows('payments');
  const [edit, setEdit] = useState(null); const [q, setQ] = useState('');
  const nm = (id) => (cust.find((c) => c.id === id) || {}).name || '';
  const mlab = (m) => ({ cash: t.a.cash, transfer: t.a.transfer, cheque: t.a.cheque }[m] || '');
  // A receipt takes the next number of its own series, and remembers the invoice it
  // belongs to. It is never deleted: cancelling keeps the number and the record.
  const save = async (v) => {
    const row = { ...v }; const id = row.id;
    if (!id) {
      const first = (row.alloc || [])[0];
      const src = first ? docs.find((d) => d.id === first.docId) : null;
      const act = row.activity || (src && src.activity) || 'T';
      const year = yearOf(row.date);
      const n = await S.allocCounter(counterKey('payment', act, year));
      row.number = formatCode('payment', act, year, n);
      row.activity = act;
      if (!row.docId && first) row.docId = first.docId;
    }
    delete row.id;
    if (id) await S.update('payments', id, row); else await S.add('payments', row);
    setEdit(null);
  };
  const cancelPay = async (r) => { const on = r.status !== 'cancelled'; if (!window.confirm(on ? 'إلغاء هذه الدفعة؟ يبقى رقمها محفوظًا ولا تُحتسب في الحسابات.' : 'إرجاع الدفعة سارية؟')) return; await S.update('payments', r.id, { status: on ? 'cancelled' : '' }); };
  const sorted = pays.filter((r) => hit({ ...r, _n: nm(r.customerId) }, q)).sort((p, q) => String(q.date || '').localeCompare(String(p.date || '')) || (q.createdAt || 0) - (p.createdAt || 0));
  const bal = cust.map((c) => { const invs = docs.filter((d) => d.type === 'invoice' && d.customerId === c.id && d.status !== 'cancelled'); const tot = invs.reduce((s, d) => s + docTotals(d).total, 0) - docs.filter((d) => d.type === 'credit' && d.customerId === c.id).reduce((s, d) => s + docTotals(d).total, 0); const paid = pays.filter((p) => p.customerId === c.id).reduce((s, p) => s + num(p.amount), 0); return { c, invs, tot, paid }; }).filter((x) => x.invs.length || x.paid);
  return <section>
    <div className="toolbar"><button className="btn gold" onClick={() => setEdit({ date: today() })}>+ {t.a.add}</button><Srch q={q} set={setQ} ar={ar} /><button className="btn" onClick={() => csvDown('payments', ['Date', 'Customer', 'Method', 'Amount', 'Applied to'], pays.map((p) => [p.date, nm(p.customerId), p.method, num(p.amount).toFixed(2), (p.alloc || []).map((a) => a.number).join(' + ')]))}>{ar ? 'تصدير Excel' : 'Export CSV'}</button></div>
    {edit && <PayForm t={t} init={edit} cust={cust} docs={docs} pays={pays} onSave={save} onCancel={() => setEdit(null)} />}
    {bal.length > 0 && <div className="list">{bal.map(({ c, invs, tot, paid }) => <div className="item" key={c.id}>
      <div className="cells"><span><b>{c.name}</b></span><span>{ar ? 'الفواتير ' : 'Invoiced '}{money(tot)}</span><span>{ar ? 'المدفوع ' : 'Paid '}{money(paid)}</span><span>{credit(tot - paid, ar, t.a.egp)}</span></div>
      {invs.map((d) => { const p = paidOn(pays, d.id); const r = docTotals(d).total - p; return <div className="cells sub" key={d.id}><span>{d.number} · {d.date}</span><span>{ar ? 'إجمالي ' : 'Total '}{money(docTotals(d).total)}</span><span>{ar ? 'مدفوع ' : 'Paid '}{money(p)}</span><span>{ar ? 'متبقي ' : 'Remaining '}{money(r)}{r <= 0.005 ? ' ✓' : ''}</span></div>; })}
      {(() => { const un = pays.filter((x) => x.customerId === c.id).reduce((s, x) => s + num(x.amount) - (x.alloc || []).reduce((y, a) => y + num(a.amount), 0), 0); return un > 0.005 ? <div className="cells sub"><span className="hint">{ar ? 'دفعات غير موزعة على فواتير: ' : 'Not allocated to invoices: '}{money(un)}</span></div> : null; })()}
    </div>)}</div>}
    <h3>{ar ? 'سجل الدفعات' : 'Payments'}</h3>
    {pays.length === 0 && !edit && <Empty k="payments" ar={t.a.qty !== 'Quantity'} />}
    <div className="list">{sorted.map((r) => <div className="item" key={r.id}>
      <div className="cells"><span><b>{r.number || '—'}</b>{r.status === 'cancelled' ? <span className="chip2 c-unp"> ملغي</span> : null}</span><span>{nm(r.customerId)}</span><span><b>{money(r.amount)} {t.a.egp}</b></span><span>{r.date}</span><span>{mlab(r.method)}</span>
        {(r.alloc || []).length > 0 ? <span>{(r.alloc || []).map((a) => `${a.number || ''}: ${money(a.amount)}`).join(' · ')}</span> : <span className="hint">{ar ? 'غير مربوطة بفاتورة' : 'not linked to an invoice'}</span>}
        {r.notes && <span>{r.notes}</span>}
        {r.file && <button className="lnk" onClick={() => openFile(r.file)}>📎 {ar ? 'الإيصال' : 'Receipt'}</button>}</div>
      <More><button onClick={() => setEdit(r)}>{t.a.edit}</button><button onClick={() => cancelPay(r)}>{r.status === 'cancelled' ? 'إرجاع' : 'إلغاء'}</button></More>
    </div>)}</div>
  </section>;
}

const dayDiff = (due) => Math.round((Date.parse(due + 'T00:00:00Z') - Date.parse(today() + 'T00:00:00Z')) / 86400000);
function Alerts({ t }) {
  const ar = t.a.qty !== 'Quantity';
  const cust = useRows('customers'); const docs = useRows('docs'); const pays = useRows('payments'); const sets = useRows('settings');
  const grace = sets[0] && sets[0].grace !== undefined ? num(sets[0].grace) : 3;
  const [g, setG] = useState(null);
  const [draft, setDraft] = useState(null);
  const [msg, setMsg] = useState('');
  const saveGrace = async () => { const v = Math.max(0, Math.round(num(g))); if (sets[0]) await S.update('settings', sets[0].id, { grace: v }); else await S.add('settings', { grace: v }); setG(null); };
  const items = docs.filter((d) => d.type === 'invoice' && d.due && d.status !== 'cancelled').map((d) => ({ d, rem: docTotals(d).total - paidOn(pays, d.id), n: dayDiff(d.due) })).filter((x) => x.rem > 0.005);
  const cat = (x) => (x.n < -grace ? 'late' : x.n < 0 ? 'grace' : x.n === 0 ? 'today' : x.n <= 3 ? 'soon' : null);
  const L = { late: ar ? 'متأخرة' : 'Late', grace: ar ? 'فات موعدها وهي ضمن فترة السماح' : 'Past due, in grace', today: ar ? 'تستحق اليوم' : 'Due today', soon: ar ? 'تستحق خلال ١-٣ أيام' : 'Due in 1-3 days' };
  const order = ['late', 'grace', 'today', 'soon'];
  const rows = items.map((x) => ({ ...x, k: cat(x) })).filter((x) => x.k);
  const nodueRows = docs.filter((d) => d.type === 'invoice' && !d.due && d.status !== 'cancelled' && docTotals(d).total - paidOn(pays, d.id) > 0.005);
  const nodue = nodueRows.length;
  const setDue = async (d, v) => { if (!v) return; await S.update('docs', d.id, { due: v }); };
  const byC = {}; rows.forEach((x) => { (byC[x.d.customerId] = byC[x.d.customerId] || []).push(x); });
  const ids = Object.keys(byC).sort((p, q) => Math.min(...byC[p].map((x) => order.indexOf(x.k))) - Math.min(...byC[q].map((x) => order.indexOf(x.k))));
  const line = (x) => ar
    ? `فاتورة ${x.d.number} المتبقي ${money(x.rem)} جنيه، ${x.n < 0 ? `كان موعدها ${x.d.due} (متأخرة ${-x.n} يوم)` : x.n === 0 ? `موعدها اليوم (${x.d.due})` : `موعدها ${x.d.due}`}`
    : `Invoice ${x.d.number}, remaining ${money(x.rem)} EGP, ${x.n < 0 ? `was due ${x.d.due} (${-x.n} days late)` : x.n === 0 ? `due today (${x.d.due})` : `due ${x.d.due}`}`;
  const compose = (c, list) => {
    const late = list.some((x) => x.k === 'late' || x.k === 'grace');
    const body = list.map(line).join('\n');
    return ar
      ? `أهلاً ${c.name}،\n${late ? 'نفيدكم بأن الفواتير التالية متأخرة السداد:' : 'تذكير بمواعيد سداد الفواتير التالية:'}\n${body}\nيرجى السداد أو التواصل معنا عند وجود أي استفسار.\nشكراً لكم، مليفيرا للكيماويات والمقاولات والتصدير`
      : `Hello ${c.name},\n${late ? 'These invoices are overdue:' : 'A friendly reminder of these due dates:'}\n${body}\nPlease settle them or contact us if you have any question.\nThank you, Mellifera for Chemicals, Contracting and Export`;
  };
  const sendIn = async () => { const c = cust.find((x) => x.id === draft.id); await S.add('notices', { customerEmail: S.normEmail(c.email), customerId: c.id, text: draft.text, ids: draft.docs }); S.logAct('reminder_in_app', c.name); setMsg(ar ? 'تم إرسال الإشعار إلى حساب العميل.' : 'Notice sent to the customer account.'); setDraft(null); };
  return <section>
    <div className="toolbar"><span className="hint">{ar ? 'فترة السماح: ' : 'Grace: '}<b>{grace}</b> {ar ? 'يوم بعد تاريخ الاستحقاق قبل أن تُعدّ متأخرة' : 'days after the due date before it counts as late'}</span>
      {g === null ? <button className="btn" onClick={() => setG(String(grace))}>{ar ? 'تعديل فترة السماح' : 'Change'}</button> : <><input type="number" min="0" style={{ maxWidth: 90 }} value={g} onChange={(e) => setG(e.target.value)} /><button className="btn gold" onClick={saveGrace}>{t.a.save}</button><button className="btn" onClick={() => setG(null)}>{t.a.cancel}</button></>}</div>
    {nodue > 0 && <>
      <p className="hint">{ar ? `${nodue} فاتورة عليها مبلغ متبقٍ ولا تحمل تاريخ استحقاق، ولذلك لا تظهر في قائمة المتأخرات. حدد تاريخ كل واحدة منها هنا.` : `${nodue} unpaid invoice(s) have no due date, so they can never show as late. Set each date here.`}</p>
      <div className="list">{nodueRows.map((d) => { const c = cust.find((x) => x.id === d.customerId) || { name: '-' }; return <div className="item" key={d.id}>
        <div className="cells"><span><b>{d.number}</b></span><span>{c.name}</span><span>{ar ? 'متبقي ' : 'Remaining '}{money(docTotals(d).total - paidOn(pays, d.id))} {t.a.egp}</span><span className="hint">{ar ? 'بدون تاريخ استحقاق' : 'No due date'}</span></div>
        <div className="acts"><input type="date" aria-label={ar ? 'تاريخ الاستحقاق' : 'Due date'} onChange={(e) => setDue(d, e.target.value)} /></div>
      </div>; })}</div>
    </>}
    {msg && <p className="hint"><b>{msg}</b></p>}
    {ids.length === 0 && <p className="empty">{ar ? 'لا توجد فواتير مستحقة أو متأخرة حاليا.' : 'Nothing due or late right now.'}</p>}
    <div className="list">{ids.map((id) => { const c = cust.find((x) => x.id === id) || { name: '-' }; const list = byC[id].sort((p, q) => p.n - q.n); return <div className="item" key={id}>
      <div className="cells"><span><b>{c.name}</b></span><span>{ar ? 'إجمالي المتبقي ' : 'Remaining '}<b>{money(list.reduce((s, x) => s + x.rem, 0))} {t.a.egp}</b></span></div>
      {list.map((x) => <div className="cells sub" key={x.d.id}><span>{x.d.number}</span><span>{ar ? 'الاستحقاق ' : 'Due '}{x.d.due}</span><span>{ar ? 'متبقي ' : 'Remaining '}{money(x.rem)}</span><span><b style={x.k === 'late' ? { color: '#b00' } : null}>{L[x.k]}{x.n < 0 ? ` (${-x.n} ${ar ? 'يوم' : 'd'})` : ''}</b></span></div>)}
      <div className="acts"><button onClick={() => { setMsg(''); setDraft({ id, text: compose(c, list), docs: list.map((x) => x.d.id) }); }}>{ar ? 'جهّز تذكير' : 'Prepare reminder'}</button></div>
      {draft && draft.id === id && <div className="alloc">
        <b>{ar ? 'راجع النص وعدّله إن أردت، ثم اختر طريقة الإرسال. لا يُرسل أي شيء تلقائيا.' : 'Review and edit the text, then choose how to send. Nothing is sent automatically.'}</b>
        <textarea rows="7" value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
        <div className="acts">
          {c.phone ? <a className="lnk" target="_blank" rel="noreferrer" onClick={() => S.logAct('reminder_wa', c.name)} href={waLink(c.phone, draft.text)}>{ar ? 'أرسل عبر واتساب' : 'Send WhatsApp'}</a> : <span className="hint">{ar ? 'لا يوجد رقم هاتف للعميل' : 'No phone'}</span>}
          {c.email ? <a className="lnk" onClick={() => S.logAct('reminder_mail', c.name)} href={`mailto:${c.email}?subject=${encodeURIComponent(ar ? 'تذكير بسداد فاتورة - مليفيرا' : 'Invoice reminder - Mellifera')}&body=${encodeURIComponent(draft.text)}`}>{ar ? 'أرسل عبر البريد الإلكتروني' : 'Send email'}</a> : null}
          {c.email ? <button onClick={sendIn}>{ar ? 'إشعار في حساب العميل' : 'Notice in customer account'}</button> : null}
          <button onClick={() => setDraft(null)}>{t.a.cancel}</button>
        </div></div>}
    </div>; })}</div>
  </section>;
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
    const extra = r.status === 'notreceived' ? (ar ? ' يرجى التواصل معنا لمعرفة السبب.' : ' Please contact us to find out the reason.') : '';
    return <a className="lnk" target="_blank" rel="noreferrer" onClick={() => { S.update('orders', r.id, { sentStatus: r.status, sentAt: Date.now() }); }} href={waLink(c.phone, t.a.statusText(c.name, kl(r.kind), r.no || '', r.desc || '', st) + extra)}>{t.a.sendStatus}</a>;
  };
  return <Crud t={t} name="orders" prep={prep} hay={(r) => cmap(r.customerId).name || ''}
    fields={[['kind', ar ? 'النوع' : 'Type', 'select', true, kinds], ['customerId', t.a.customer, 'select', true, cust.map((c) => [c.id, c.name])], ['desc', t.a.desc, 'text', true], ['date', t.a.date, 'date'],
      ['status', t.a.status, 'select', true, Object.entries(t.a.st)]]}
    cols={['no', 'customerId', 'desc', 'status']}
    render={(c, r) => c === 'customerId' ? cmap(r.customerId).name : c === 'no' ? <b>{kl(r.kind)} {r.no}</b> : c === 'status'
      ? <><span className={'chip2 st-' + r.status}>{t.a.st[r.status] || r.status}</span> <select value={r.status} onChange={(e) => S.update('orders', r.id, { status: e.target.value })}>{Object.entries(t.a.st).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select> {upd(r)}</>
      : r[c]} />;
}

const UNITS = [['kg', 'كجم', 'kg'], ['ton', 'طن', 'ton'], ['sack', 'كيس', 'sack'], ['l', 'لتر', 'L'], ['m3', 'متر مكعب', 'm³'], ['jerry3', 'عبوة ٣ لتر', 'jerrycan 3 L'], ['jerry5', 'عبوة ٥ لتر', 'jerrycan 5 L'], ['jerry20', 'عبوة ٢٠ لتر', 'jerrycan 20 L'], ['jerry25', 'عبوة ٢٥ لتر', 'jerrycan 25 L'], ['bottle1', 'زجاجة ١ لتر', 'bottle 1 L']];
const unitLbl = (t, u) => { const r = UNITS.find((x) => x[0] === u); return r ? (t.a.qty === 'Quantity' ? r[2] : r[1]) : ''; };
const PRODUCT_NAMES = (en) => P[en ? 'en' : 'ar'].items.map((x) => x.n);

function Docs({ t }) {
  const docs = useRows('docs'); const cust = useRows('customers'); const pays = useRows('payments');
  const [edit, setEdit] = useState(null); const [q, setQ] = useState('');
  const [view, setView] = useState(null); const [fl, setFl] = useState('all');
  const sets = useRows('settings'); const [reg, setReg] = useState(null); const [regMsg, setRegMsg] = useState('');
  const nm = (id) => (cust.find((c) => c.id === id) || {}).name || '';
  const blank = () => ({ type: 'quote', date: today(), vat: 14, items: [{ name: '', qty: 1, unit: 'kg', price: 0 }] });
  // A new document takes the next number of its own series: type, activity and year.
  // The number comes from a stored counter, so a cancelled document keeps its number
  // and the next one still takes the next number.
  const save = async (d) => {
    const row = { ...d, customerEmail: S.normEmail((cust.find((c) => c.id === d.customerId) || {}).email) };
    if (!d.id) {
      const act = d.activity || actsOfItems(d.items)[0] || 'T';
      const year = yearOf(d.date);
      const n = await S.allocCounter(counterKey(d.type, act, year));
      row.activity = act;
      row.number = formatCode(d.type, act, year, n);
    }
    delete row.id; delete row.createdAt;
    if (d.id) await S.update('docs', d.id, row); else await S.add('docs', row);
    setEdit(null);
  };
  const toInvoice = (d) => {
    setEdit({ ...d, id: undefined, createdAt: undefined, type: 'invoice', number: '', quoteId: d.id, activity: d.activity || actsOfItems(d.items)[0] || 'T', date: today(), due: '', status: '' });
  };
  const arD = t.a.qty !== 'Quantity';
  // Nothing is deleted: a cancelled document keeps its code and is marked «ملغي».
  const cancelDoc = async (d) => { const on = d.status !== 'cancelled'; if (!window.confirm(arD ? (on ? 'إلغاء هذا المستند؟ يبقى رمزه محفوظًا ويظهر بحالة «ملغي»، ولا يُحتسب في الحسابات، وتبقى الدفعات المرتبطة به كدفعات مقدمة.' : 'إرجاع المستند ساريًا؟ سيُحتسب مرة أخرى.') : (on ? 'Cancel this document? It keeps its code, is marked cancelled, and does not count in the books; any payment on it stays as an advance.' : 'Restore this document? It will count again.'))) return; await S.update('docs', d.id, { status: on ? 'cancelled' : '' }); };
  const stOf = (d) => { if (d.type !== 'invoice') return 'quote'; const rm = docTotals(d).total - paidOn(pays, d.id); if (rm <= 0.005) return 'paid'; if (d.due && dayDiff(d.due) < 0) return 'late'; return paidOn(pays, d.id) > 0.005 ? 'part' : 'unpaid'; };
  const FL = [['all', arD ? 'الكل' : 'All'], ['unpaid', arD ? 'غير مدفوعة' : 'Unpaid'], ['part', arD ? 'مدفوعة جزئياً' : 'Part paid'], ['late', arD ? 'متأخرة' : 'Late'], ['paid', arD ? 'مدفوعة' : 'Paid']];
  const flOk = (d) => fl === 'all' || stOf(d) === fl;
  const shownDocs = docs.filter((d) => hit({ ...d, _n: nm(d.customerId) }, q) && flOk(d));
  const remSum = shownDocs.filter((d) => d.type === 'invoice' && d.status !== 'cancelled').reduce((s, d) => s + docTotals(d).total - paidOn(pays, d.id), 0);
  if (view) return <DocView t={t} d={view} customer={cust.find((c) => c.id === view.customerId)} onBack={() => setView(null)} />;
  return <section>
    <div className="toolbar"><button className="btn gold" onClick={() => setEdit(blank())}>+ {t.a.add}</button><Srch q={q} set={setQ} ar={t.a.qty !== 'Quantity'} /><button className="btn" onClick={() => csvDown('documents', ['Number', 'Type', 'Customer', 'Date', 'Due', 'Total', 'Paid', 'Remaining'], docs.map((d) => [d.number, d.type, nm(d.customerId), d.date, d.due || '', docTotals(d).total.toFixed(2), d.type === 'invoice' ? paidOn(pays, d.id).toFixed(2) : '', d.type === 'invoice' ? (docTotals(d).total - paidOn(pays, d.id)).toFixed(2) : '']))}>{arD ? 'تصدير Excel' : 'Export CSV'}</button></div>
    <details className="noprint reg"><summary>{arD ? 'بيانات المستندات (السجل التجاري والرقم الضريبي)' : 'Document details (register and tax number)'}</summary>
      <div className="arow"><label>{arD ? 'السجل التجاري' : 'Commercial register'}<input value={reg ? reg.crNo : (sets[0] || {}).crNo || ''} onChange={(e) => setReg({ crNo: e.target.value, taxNo: reg ? reg.taxNo : (sets[0] || {}).taxNo || '' })} /></label>
        <label>{arD ? 'الرقم الضريبي' : 'Tax number'}<input value={reg ? reg.taxNo : (sets[0] || {}).taxNo || ''} onChange={(e) => setReg({ taxNo: e.target.value, crNo: reg ? reg.crNo : (sets[0] || {}).crNo || '' })} /></label>
        <button type="button" className="btn gold" disabled={!reg} onClick={async () => { const v = { crNo: String(reg.crNo || '').trim(), taxNo: String(reg.taxNo || '').trim() }; if (sets[0]) await S.update('settings', sets[0].id, v); else await S.add('settings', v); setReg(null); setRegMsg(arD ? 'تم الحفظ.' : 'Saved.'); }}>{t.a.save}</button>{regMsg && <span className="hint">{regMsg}</span>}</div>
      <p className="hint">{arD ? 'تظهر هذه الأرقام في عروض الأسعار والفواتير فقط، وتُحفظ في قاعدة البيانات الخاصة ولا توجد في كود الموقع.' : 'Shown on quotes and invoices only. Stored in the private database, not in the site code.'}</p></details>
    <div className="chips noprint">{FL.map(([k, l]) => <button key={k} type="button" className={'chip' + (fl === k ? ' on' : '')} onClick={() => setFl(k)}>{l}</button>)}</div>
    <p className="hint">{arD ? 'عدد: ' : 'Count: '}{shownDocs.length} · {arD ? 'إجمالي المتبقي على الفواتير: ' : 'Total remaining on invoices: '}<b>{money(remSum)} {t.a.egp}</b></p>
    {edit && <DocForm t={t} init={edit} cust={cust} onSave={save} onCancel={() => setEdit(null)} />}
    {docs.length === 0 && !edit && <Empty k="docs" ar={t.a.qty !== 'Quantity'} />}
    <div className="list">{shownDocs.map((d) => { const ar = t.a.qty !== 'Quantity'; const pd = paidOn(pays, d.id); const rm = docTotals(d).total - pd; const lt = d.due && rm > 0.005 && dayDiff(d.due) < 0; const chip = d.status === 'cancelled' ? ['unp', ar ? 'ملغاة' : 'Cancelled'] : d.type === 'credit' ? ['cr', ar ? 'إشعار دائن' : 'Credit note'] : d.type !== 'invoice' ? ['q', ar ? 'عرض سعر' : 'Quote'] : rm <= 0.005 ? ['paid', ar ? 'مدفوعة' : 'Paid'] : lt ? ['late', ar ? 'متأخرة' : 'Late'] : pd > 0 ? ['part', ar ? 'مدفوعة جزئياً' : 'Partly paid'] : ['unp', ar ? 'غير مدفوعة' : 'Unpaid']; return <div className="item" key={d.id}>
      <div className="cells"><span><b>{d.number || '—'}</b> · {docTypeLabel(d.type, ar)}</span><span>{nm(d.customerId)}</span><span>{d.date}</span><span className={'chip2 c-' + chip[0]}>{chip[1]}</span>{d.type === 'invoice' && <span>{ar ? 'الاستحقاق ' : 'Due '}{d.due || '—'}</span>}<span>{money(docTotals(d).total)} {t.a.egp}</span>{d.type === 'invoice' && (d.status === 'cancelled' ? <span className="hint">{ar ? 'ملغاة: غير محتسبة في الحسابات' : 'Cancelled: not counted in the books'}</span> : <span className="hint">{t.a.qty === 'Quantity' ? 'Paid ' : 'مدفوع '}{money(paidOn(pays, d.id))} · {t.a.qty === 'Quantity' ? 'Remaining ' : 'متبقي '}{money(docTotals(d).total - paidOn(pays, d.id))}</span>)}</div>
      <More>
        <button onClick={() => setView(d)}>{t.a.print}</button>
        <SendBtns t={t} d={d} c={cust.find((c) => c.id === d.customerId)} />
        {lt && (cust.find((c) => c.id === d.customerId) || {}).phone ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(cust.find((c) => c.id === d.customerId).phone, ar ? `السلام عليكم ${nm(d.customerId)}، تذكير بخصوص الفاتورة ${d.number} بقيمة ${money(docTotals(d).total)} ج.م. المتبقي ${money(rm)} ج.م وكان موعد السداد ${d.due}. في حال تم السداد، يرجى إرسال الإيصال. شكرا، مليفيرا.` : `Hello ${nm(d.customerId)}, a friendly reminder about invoice ${d.number} (${money(docTotals(d).total)} EGP). Remaining ${money(rm)} EGP, due ${d.due}. If already paid, please send the receipt. Thank you, Mellifera.`)}>{ar ? 'تذكير بالسداد' : 'Payment reminder'}</a> : null}
        {d.type === 'quote' && <button onClick={() => toInvoice(d)}>{t.a.toInvoice}</button>}
        <button onClick={() => cancelDoc(d)}>{d.status === 'cancelled' ? (ar ? 'إرجاع المستند' : 'Restore') : (ar ? 'إلغاء المستند' : 'Cancel')}</button>
        <button onClick={() => setEdit(d)}>{t.a.edit}</button>
      </More>
    </div>; })}</div>
  </section>;
}

function DocForm({ t, init, cust, onSave, onCancel }) {
  const [d, setD] = useState(init);
  const [err, setErr] = useState('');
  // Tax categories come from the accounting settings, so a rate can be changed there
  // without touching the code. The rate field below stays editable for one-off cases.
  const sets = useRows('settings');
  const custDocs = useRows('docs');
  const ar = t.a.qty !== 'Quantity';
  const cats = (sets[0] && Array.isArray(sets[0].vatCats) && sets[0].vatCats.length) ? sets[0].vatCats : VAT_CATS;
  const set = (k, x) => setD({ ...d, [k]: x });
  const setItem = (i, k, x) => set('items', d.items.map((it, j) => (j === i ? { ...it, [k]: x } : it)));
  const tot = docTotals(d);
  // The activity decides the code series. It is suggested from the lines, and a
  // document that mixes activities is never given one silently: the owner chooses.
  const lineActs = actsOfItems(d.items);
  const act = d.activity || (lineActs.length === 1 ? lineActs[0] : '');
  const mixed = lineActs.length > 1 && !d.activity;
  const submit = (e) => { e.preventDefault(); if (!act) { setErr('البنود تشير إلى أكثر من نشاط. اختر النشاط قبل الحفظ.'); return; } setErr(''); onSave({ ...d, activity: act }); };
  return <form className="form" onSubmit={submit}>
    <label>النشاط<select value={act} onChange={(e) => setD({ ...d, activity: e.target.value })}><option value="" />{ACTS.map((k) => <option key={k} value={k}>{ACT[k].ar} ({k})</option>)}</select></label>
    {d.number ? <p className="hint">رمز المستند: <b>{d.number}</b></p> : null}
    {mixed && <p className="err">البنود تشير إلى أكثر من نشاط ({lineActs.map((k) => ACT[k].ar).join('، ')}). اختر النشاط قبل الحفظ.</p>}
    {err && <p className="err">{err}</p>}
    <label>{t.a.type}<select value={d.type} onChange={(e) => setD({ ...d, type: e.target.value })}><option value="quote">{t.a.quote}</option><option value="invoice">{t.a.invoice}</option><option value="credit">{t.a.qty === 'Quantity' ? 'Credit note' : 'إشعار دائن'}</option></select></label>
    <label>{t.a.customer}<select value={d.customerId || ''} onChange={(e) => set('customerId', e.target.value)} required><option value="" />{cust.filter((c) => !isArchived(c) || c.id === d.customerId).map((c) => <option key={c.id} value={c.id}>{c.name}{isArchived(c) ? ' — مؤرشف' : ''}</option>)}</select></label>
    {d.type === 'credit' && <label>الفاتورة المرجعية<select value={d.docId || ''} onChange={(e) => set('docId', e.target.value)}><option value="" />{custDocs.filter((x) => x.type === 'invoice' && (!d.customerId || x.customerId === d.customerId)).map((x) => <option key={x.id} value={x.id}>{x.number} · {x.date}</option>)}</select></label>}
    <label>{t.a.date}<input type="date" value={d.date} onChange={(e) => set('date', e.target.value)} required /></label>
    {d.type === 'invoice' && <label>{t.a.qty === 'Quantity' ? 'Due date' : 'تاريخ الاستحقاق'}<input type="date" required={!d.id} value={d.due || ''} onChange={(e) => set('due', e.target.value)} /></label>}
    {d.type === 'invoice' && <div className="chips noprint">{[[0, 'فوري', 'Immediate'], [7, 'أسبوع', '1 week'], [15, '15 يوم', '15 days'], [30, '30 يوم', '30 days']].map(([n, a, e]) => { const v = new Date(Date.parse(d.date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10); return <button key={n} type="button" className={'chip' + (d.due === v ? ' on' : '')} onClick={() => set('due', v)}>{t.a.qty === 'Quantity' ? e : a}</button>; })}</div>}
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
    <div className="chips noprint">{cats.map((c, i) => <button type="button" key={i} className={'chip' + (Number(d.vat) === Number(c.pct) ? ' on' : '')} onClick={() => set('vat', c.pct)}>{c[ar ? 'ar' : 'en']} · {c.pct}%</button>)}</div>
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
  const allDocs = useRows('docs'); const allPays = useRows('payments');
  // The document this one came from (a quote) or belongs to (an invoice), and
  // everything created from this one (payments and credit notes).
  const refDoc = d.quoteId ? allDocs.find((x) => x.id === d.quoteId) : d.docId ? allDocs.find((x) => x.id === d.docId) : null;
  const refNo = refDoc ? refDoc.number : '';
  const chain = chainOf(d.id, allDocs, allPays);
  const tot = money(docTotals(d).total);
  const fname = `Mellifera-${d.type === 'invoice' ? 'Invoice' : d.type === 'credit' ? 'CreditNote' : 'Quotation'}-${d.number}.pdf`;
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
    {(refNo || chain.payments.length || chain.credits.length || chain.invoices.length) ? <div className="form noprint" style={{ marginBottom: 12 }}>
      {refNo ? <p className="hint">مرجع: <b>{refNo}</b> · {d.type === 'credit' ? 'الفاتورة المرجعية' : d.type === 'invoice' ? 'عرض السعر المرجعي' : ''}</p> : null}
      {chain.invoices.length ? <p className="hint">فواتير صادرة عن هذا المستند: {chain.invoices.map((x) => x.number).join(' · ')}</p> : null}
      {chain.credits.length ? <p className="hint">إشعارات دائنة على هذا المستند: {chain.credits.map((x) => x.number + ' (' + x.date + ')').join(' · ')}</p> : null}
      {chain.payments.length ? <p className="hint">مدفوعات مرتبطة: {chain.payments.map((x) => (x.number || '—') + ' (' + x.date + ') ' + money(x.amount)).join(' · ')}</p> : null}
    </div> : null}
    <div className="toolbar noprint"><button className="btn" onClick={onBack}>←</button>
      <span className="seg"><button type="button" className={'chip' + (dl === 'ar' ? ' on' : '')} onClick={() => setDl('ar')}>عربي</button><button type="button" className={'chip' + (dl === 'en' ? ' on' : '')} onClick={() => setDl('en')}>English</button></span>
      <button className="btn gold" disabled={busy} onClick={share}>{busy ? '…' : t.a.sharePdf}</button>
      <button className="btn" onClick={() => window.print()}>{t.a.print}</button>
      <SendBtns t={t} d={d} c={customer} /></div>
    {msg && <p className="hint noprint">{msg}</p>}
    <div className="a4box" style={{ height: 1123 * fit, width: 794 * fit }}>
      <div className="a4fit" style={{ transform: `scale(${fit})` }}><DocSheet en={en} d={d} customer={customer} unitLbl={unitLbl} t={t} refNo={refNo} /></div>
    </div>
    <div className="a4cap" aria-hidden="true"><DocSheet ref={capRef} en={en} d={d} customer={customer} unitLbl={unitLbl} t={t} refNo={refNo} /></div>
  </section>;
}

function SendBtns({ t, d, c }) {
  if (!c) return null;
  const tot = money(docTotals(d).total);
  const lines = (d.items || []).map((i) => `- ${i.name}: ${i.qty} ${unitLbl(t, i.unit)} × ${money(i.price)} = ${money(num(i.qty) * num(i.price))} ${t.a.egp}`).join('\n');
  const text = t.a.docText(c.name, d, tot, t.a.egp) + '\n' + lines;
  return <>
    {c.phone ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(c.phone, text)}>{t.a.sendWa}</a> : null}
    {c.email ? <a className="lnk" href={`mailto:${c.email}?subject=${encodeURIComponent(`${docTypeLabel(d.type, t.a.qty !== 'Quantity')} ${d.number}`)}&body=${encodeURIComponent(text)}`}>{t.a.sendMail}</a> : null}
  </>;
}


function StatementView({ t, c, invs, pays, onBack }) {
  const ar0 = t.a.qty !== 'Quantity';
  const [dl, setDl] = useState(ar0 ? 'ar' : 'en'); const en = dl === 'en';
  const capRef = React.useRef(null); const fit = useFit(); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const inR = (d) => (!from || String(d || '') >= from) && (!to || String(d || '') <= to);
  const ml = (m) => ({ cash: en ? 'Cash' : 'نقدي', transfer: en ? 'Transfer' : 'تحويل', cheque: en ? 'Cheque' : 'شيك' }[m] || '');
  const allInv = invs;
  const iv = [...invs].filter((d) => inR(d.date)).sort((p, q) => String(p.date || '').localeCompare(String(q.date || ''))).map((d) => { const total = docTotals(d).total; const paid = paidOn(pays, d.id); return { number: d.number, date: d.date, due: d.due, total, paid, rem: total - paid }; });
  const pr = [...pays].filter((p) => inR(p.date)).sort((p, q) => String(p.date || '').localeCompare(String(q.date || ''))).map((p) => ({ date: p.date, method: ml(p.method), amount: p.amount, links: (p.alloc || []).map((a) => a.number).filter(Boolean).join(' + ') }));
  const prevBal = from ? allInv.filter((d) => String(d.date || '') < from).reduce((s, d) => s + docTotals(d).total, 0) - pays.filter((p) => String(p.date || '') < from).reduce((s, p) => s + num(p.amount), 0) : 0;
  const invoiced = iv.reduce((s, d) => s + d.total, 0) + Math.max(0, prevBal); const paidAll = pr.reduce((s, p) => s + num(p.amount), 0) + Math.max(0, -prevBal);
  const unalloc = pays.filter((p) => inR(p.date)).reduce((s, p) => s + num(p.amount) - (p.alloc || []).reduce((y, a) => y + num(a.amount), 0), 0);
  const totals = { invoiced, paid: paidAll, unalloc, prev: prevBal, from, to };
  const asof = today();
  const bal = invoiced - paidAll;
  const fname = `Mellifera-Statement-${(c.name || 'customer').replace(/\s+/g, '-')}-${asof}.pdf`;
  const text = en ? `Hello ${c.name}, attached is your account statement from Mellifera as of ${asof}. Total invoiced ${money(invoiced)}, paid ${money(paidAll)}, ${bal < -0.005 ? 'credit' : 'balance due'} ${money(Math.abs(bal))} EGP.` : `أهلاً ${c.name}، مرفق كشف حسابكم من مليفيرا بتاريخ ${asof}. إجمالي الفواتير ${money(invoiced)}، المدفوع ${money(paidAll)}، ${bal < -0.005 ? 'رصيدكم' : 'المتبقي'} ${money(Math.abs(bal))} ج.م.`;
  const share = async () => {
    setBusy(true); setMsg('');
    try {
      const file = await makePdfFile(capRef.current, fname);
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: fname, text }); setMsg(t.a.pdfShared); } catch (e) { if (e && e.name !== 'AbortError') throw e; }
      } else {
        const u = URL.createObjectURL(file); const a = document.createElement('a'); a.href = u; a.download = fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
        setMsg(t.a.pdfSaved);
      }
    } catch (e) { setMsg(t.a.pdfFail); }
    setBusy(false);
  };
  const sheet = (ref) => <StatementSheet ref={ref} en={en} c={c} invs={iv} pays={pr} totals={totals} asof={asof} />;
  return <section className="docview">
    <div className="toolbar noprint"><button className="btn" onClick={onBack}>←</button>
      <span className="seg"><button type="button" className={'chip' + (dl === 'ar' ? ' on' : '')} onClick={() => setDl('ar')}>عربي</button><button type="button" className={'chip' + (dl === 'en' ? ' on' : '')} onClick={() => setDl('en')}>English</button></span>
      <button className="btn gold" disabled={busy} onClick={share}>{busy ? '…' : t.a.sharePdf}</button>
      <button className="btn" onClick={() => window.print()}>{t.a.print}</button>
      <label className="noprint dr">{en ? 'From' : 'من'} <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label className="noprint dr">{en ? 'To' : 'إلى'} <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      {c.phone ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(c.phone, text)}>{t.a.sendWa}</a> : null}
      {c.email ? <a className="lnk" href={`mailto:${c.email}?subject=${encodeURIComponent(en ? 'Account statement' : 'كشف حساب')}&body=${encodeURIComponent(text)}`}>{t.a.sendMail}</a> : null}</div>
    {msg && <p className="hint noprint">{msg}</p>}
    <div className="a4box" style={{ height: 1123 * fit, width: 794 * fit }}><div className="a4fit" style={{ transform: `scale(${fit})` }}>{sheet(null)}</div></div>
    <div className="a4cap" aria-hidden="true">{sheet(capRef)}</div>
  </section>;
}

function BalanceSummary({ t, custs, docs, pays, onBack }) {
  const ar = t.a.qty !== 'Quantity';
  const rows = custs.map((c) => { const inv = docs.filter((d) => d.type === 'invoice' && d.customerId === c.id).reduce((s, d) => s + docTotals(d).total, 0); const paid = pays.filter((p) => p.customerId === c.id).reduce((s, p) => s + num(p.amount), 0); return { c, inv, paid, bal: inv - paid }; });
  const T = rows.reduce((a, r) => ({ inv: a.inv + r.inv, paid: a.paid + r.paid, bal: a.bal + r.bal }), { inv: 0, paid: 0, bal: 0 });
  return <section className="docview">
    <div className="toolbar noprint"><button className="btn" onClick={onBack}>←</button><button className="btn" onClick={() => window.print()}>{t.a.print}</button></div>
    <h3>{ar ? 'ملخص أرصدة العملاء' : 'Customer balances summary'} · {today()}</h3>
    <div className="list">{rows.map(({ c, inv, paid, bal }) => <div className="item" key={c.id}><div className="cells"><span><b>{c.name}</b></span><span>{ar ? 'الفواتير ' : 'Invoiced '}{money(inv)}</span><span>{ar ? 'المدفوع ' : 'Paid '}{money(paid)}</span>{credit(bal, ar, t.a.egp)}</div></div>)}</div>
    <div className="item"><div className="cells"><span><b>{ar ? 'الإجمالي' : 'Total'}</b></span><span>{money(T.inv)}</span><span>{money(T.paid)}</span>{credit(T.bal, ar, t.a.egp)}</div></div>
  </section>;
}

const RF = ['name', 'pref', 'bestTime', 'email', 'address', 'interests', 'notes'];
function Review({ t, app, customer, onDone, onClose, pendingCount }) {
  const cust = customer || {};
  const lbl = { name: t.a.name, pref: t.a.pref, bestTime: t.a.bestTime, email: t.a.email2, address: t.a.address, interests: t.a.interests, notes: t.a.notes };
  const show = (k, v) => txt(k === 'pref' ? ((PREF(t).find((o) => o[0] === v) || [])[1] || v || '') : (v || ''));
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

function CustProfile({ t, c, onBack, onEdit, onArchive, onRestore }) {
  const ar = t.a.qty !== 'Quantity';
  const [stmt, setStmt] = useState(false);
  const docs = useRows('docs').filter((d) => d.customerId === c.id); const pays = useRows('payments'); const orders = useRows('orders').filter((o) => o.customerId === c.id);
  const apps = useRows('applications').filter((a) => a.customerId === c.id); const em = S.normEmail(c.email);
  const chs = useRows('changes').filter((x) => em && x.email === em); const msgs = useRows('messages').filter((m) => em && S.normEmail(m.email) === em);
  const sets = useRows('settings'); const grace = sets[0] && sets[0].grace !== undefined ? num(sets[0].grace) : 3;
  const mine = pays.filter((p) => p.customerId === c.id).sort((p, q) => String(q.date || '').localeCompare(String(p.date || '')));
  const invs = docs.filter((d) => d.type === 'invoice');
  const tot = invs.reduce((s, d) => s + docTotals(d).total, 0); const paid = mine.reduce((s, p) => s + num(p.amount), 0);
  const late = invs.filter((d) => d.due && docTotals(d).total - paidOn(pays, d.id) > 0.005 && dayDiff(d.due) < -grace);
  const mlab = (m) => ({ cash: t.a.cash, transfer: t.a.transfer, cheque: t.a.cheque }[m] || '');
  const un = mine.reduce((s, x) => s + num(x.amount) - (x.alloc || []).reduce((y, a) => y + num(a.amount), 0), 0);
  const sorted = [...docs].sort((p, q) => String(q.date || '').localeCompare(String(p.date || '')));
  const stl = (s) => ({ pending: ar ? 'قيد المراجعة' : 'Pending', approved: ar ? 'تمت الموافقة' : 'Approved', rejected: ar ? 'مرفوض' : 'Rejected' }[s] || s || '');
  if (stmt) return <StatementView t={t} c={c} invs={invs} pays={mine} onBack={() => setStmt(false)} />;
  return <section>
    <div className="toolbar"><button className="btn" onClick={onBack}>{ar ? '→ كل العملاء' : '← All customers'}</button><button className="btn gold" onClick={() => setStmt(true)}>{ar ? 'كشف حساب' : 'Account statement'}</button><button className="btn" onClick={onEdit}>{t.a.edit}</button>{isArchived(c) ? <button className="btn" onClick={onRestore}>{ar ? 'إعادة تنشيط' : 'Reactivate'}</button> : <button className="btn" onClick={onArchive}>{ar ? 'أرشفة' : 'Archive'}</button>}</div>
    {isArchived(c) && <p className="hint">{ar ? 'هذا العميل مؤرشف. ملفه ومستنداته ومدفوعاته محفوظة بالكامل، ويمكن إعادة تنشيطه في أي وقت.' : 'This customer is archived. The file, its documents and its payments are all kept, and it can be reactivated at any time.'}</p>}
    <div className="form">
      <h3 style={{ margin: 0 }}>{c.name} <span className="hint">{c.no}</span></h3>
      <div className="cells"><span>{t.a.phone}: {c.phone || '-'}</span><span>{t.a.email2}: {c.email || '-'}</span><span>{t.a.address}: {c.address || '-'}</span></div>
      {(c.pref || c.bestTime || c.interests || c.notes) && <div className="cells">{c.pref && <span>{t.a.pref}: {c.pref}</span>}{c.bestTime && <span>{t.a.bestTime}: {c.bestTime}</span>}{c.interests && <span>{t.a.interests}: {c.interests}</span>}{c.notes && <span>{t.a.notes}: {c.notes}</span>}</div>}
      <div className="cells">{c.phone && <a className="lnk" target="_blank" rel="noreferrer" href={waLink(c.phone, '')}>WhatsApp</a>}{c.email && <a className="lnk" href={`mailto:${c.email}`}>{ar ? 'بريد إلكتروني' : 'Email'}</a>}</div>
    </div>
    <div className="stats">{[[ar ? 'إجمالي الفواتير' : 'Invoiced', money(tot)], [ar ? 'إجمالي المدفوع' : 'Paid', money(paid)], [tot - paid < -0.005 ? (ar ? 'رصيد العميل' : 'Customer credit') : (ar ? 'المتبقي' : 'Remaining'), money(Math.abs(tot - paid))], [ar ? 'فواتير متأخرة' : 'Late invoices', late.length]].map(([k, v]) => <div className="stat" key={k}><span>{k}</span><b>{v}</b></div>)}</div>
    {late.length > 0 && <><h3>{ar ? 'فواتير متأخرة' : 'Late invoices'}</h3><div className="list">{late.map((d) => <div className="item" key={d.id}><div className="cells"><span><b>{d.number}</b></span><span>{ar ? 'الاستحقاق ' : 'Due '}{d.due}</span><span style={{ color: '#b00' }}>{ar ? 'متأخرة ' : 'Late '}{-dayDiff(d.due)} {ar ? 'يوم' : 'd'}</span><span>{ar ? 'متبقي ' : 'Remaining '}{money(docTotals(d).total - paidOn(pays, d.id))}</span></div></div>)}</div></>}
    <h3>{ar ? 'عروض الأسعار والفواتير' : 'Quotes and invoices'}</h3>
    {sorted.length === 0 && <p className="empty">{t.a.none}</p>}
    <div className="list">{sorted.map((d) => { const p = paidOn(pays, d.id); return <div className="item" key={d.id}>
      <div className="cells"><span><b>{d.number}</b> · {docTypeLabel(d.type, ar)}</span><span>{d.date}</span>{d.due && <span>{ar ? 'الاستحقاق ' : 'Due '}{d.due}</span>}<span>{money(docTotals(d).total)} {t.a.egp}</span>{d.type === 'invoice' && <span className="hint">{ar ? 'مدفوع ' : 'Paid '}{money(p)} · {ar ? 'متبقي ' : 'Remaining '}{money(docTotals(d).total - p)}</span>}</div>
      {(d.items || []).map((i, k) => <div className="cells sub" key={k}><span>{i.name}</span><span>{i.qty} {unitLbl(t, i.unit)}</span><span>× {money(i.price)}</span><span>{money(num(i.qty) * num(i.price))}</span></div>)}
    </div>; })}</div>
    <h3>{ar ? 'الطلبات والشحنات' : 'Orders and shipments'}</h3>
    {orders.length === 0 && <p className="empty">{t.a.none}</p>}
    <div className="list">{[...orders].sort((p, q) => String(q.date || '').localeCompare(String(p.date || ''))).map((o) => <div className="item" key={o.id}><div className="cells"><span><b>{o.no}</b></span><span>{o.date}</span><span>{o.desc}</span><span>{t.a.st[o.status] || o.status}</span></div></div>)}</div>
    <h3>{ar ? 'الدفعات' : 'Payments'}</h3>
    {mine.length === 0 && <p className="empty">{t.a.none}</p>}
    <div className="list">{mine.map((p) => <div className="item" key={p.id}><div className="cells"><span>{p.date}</span><span><b>{money(p.amount)} {t.a.egp}</b></span><span>{mlab(p.method)}</span>
      {(p.alloc || []).length > 0 ? <span>{p.alloc.map((a) => `${a.number || ''}: ${money(a.amount)}`).join(' · ')}</span> : <span className="hint">{ar ? 'غير مربوطة بفاتورة' : 'not linked to an invoice'}</span>}
      {p.notes && <span>{p.notes}</span>}{p.file && <button className="lnk" onClick={() => openFile(p.file)}>📎 {ar ? 'الإيصال' : 'Receipt'}</button>}</div></div>)}
      {un > 0.005 && <p className="hint">{ar ? 'دفعات غير موزعة على فواتير: ' : 'Not allocated to invoices: '}{money(un)}</p>}</div>
    <h3>{ar ? 'طلبات العميل وبياناته' : 'Customer requests and data'}</h3>
    {apps.length + chs.length + msgs.length === 0 && <p className="empty">{t.a.none}</p>}
    <div className="list">
      {apps.map((a) => <div className="item" key={a.id}><div className="cells"><span>{fdt(a.createdAt, ar)}</span><span><b>{ar ? 'استمارة بيانات' : 'Details form'}</b> · {stl(a.status)}</span>{a.data && a.data.interests && <span>{t.a.interests}: {a.data.interests}</span>}{a.data && a.data.notes && <span>{t.a.notes}: {a.data.notes}</span>}</div></div>)}
      {chs.map((r) => <div className="item" key={r.id}><div className="cells"><span>{fdt(r.createdAt, ar)}</span><span><b>{r.kind === 'new' ? (ar ? 'تسجيل عميل جديد' : 'New registration') : (ar ? 'طلب تعديل بيانات' : 'Edit request')}</b> · {stl(r.status)}</span><span>{Object.values(r.fields || {}).join(' · ')}</span></div></div>)}
      {msgs.map((m) => <div className="item" key={m.id}><div className="cells"><span>{fdt(m.createdAt, ar)}</span><span><b>{ar ? 'رسالة' : 'Message'}</b></span><span>{m.message}</span></div></div>)}
    </div>
  </section>;
}

function Customers({ t }) {
  const rows = useRows('customers'); const apps = useRows('applications'); const cdocs = useRows('docs'); const cpays = useRows('payments');
  const [sum, setSum] = useState(false);
  const [edit, setEdit] = useState(null); const [added, setAdded] = useState(null); const [rev, setRev] = useState(null); const [prof, setProf] = useState(null); const [q, setQ] = useState('');
  const [tab, setTab] = useState('active');
  // Give every existing customer a form token once, so their links carry it.
  useEffect(() => { rows.filter((r) => !r.formToken).slice(0, 4).forEach((r) => { S.update('customers', r.id, { formToken: newToken() }).catch(() => {}); }); }, [rows]);
  const pend = (id) => apps.filter((x) => x.customerId === id && x.status === 'pending').sort((p, q) => String(p.createdAt || '').localeCompare(String(q.createdAt || '')));
  const fields = [['name', t.a.name, 'text', true], ['phone', t.a.phone], ['email', t.a.email2, 'email'], ['address', t.a.address], ['notes', t.a.notes]];
  const nextNo = async () => custCode(await S.allocCounter('CL'));
  const save = async (v) => {
    if (edit.id) { await S.update('customers', edit.id, v); setAdded(null); }
    else { const r = await S.add('customers', { ...v, no: await nextNo(), formToken: newToken() }); setAdded(r); }
    setEdit(null);
  };
  // A customer is never deleted: the record is archived, and every document keeps
  // pointing at it.
  const doArchive = async (id) => { if (window.confirm(arc ? 'أرشفة هذا العميل؟ يبقى ملفه وكل مستنداته ومدفوعاته محفوظة، ويمكن إعادة تنشيطه في أي وقت.' : 'Archive this customer? The file, its documents and its payments are all kept, and it can be reactivated at any time.')) await S.update('customers', id, { archived: true, archivedAt: Date.now() }); };
  const doRestore = async (id) => { await S.update('customers', id, { archived: false, archivedAt: null }); };
  const Send = ({ c }) => <>
    {c.phone ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(c.phone, t.a.welcomeText(c.name, c.no || ''))}>{t.a.welcome}</a> : null}
    {c.phone ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(c.phone, TT.ar.a.formText(c.name, formUrl(c.id, c.formToken, 'ar')))}>رابط النموذج (عربي)</a> : null}{c.phone ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(c.phone, t.a.formText(c.name, formUrl(c.id, c.formToken)))}>{t.a.formLink}</a> : null}
    {c.phone ? <a className="lnk" target="_blank" rel="noreferrer" href={waLink(c.phone, TT.en.a.formText(c.name, formUrl(c.id, c.formToken, 'en')))}>Form link (EN)</a> : null}
  </>;
  const arc = t.a.qty !== 'Quantity';
  const pc = prof && rows.find((r) => r.id === prof);
  if (sum) return <BalanceSummary t={t} custs={rows} docs={cdocs} pays={cpays} onBack={() => setSum(false)} />;
  if (pc && !edit) return <CustProfile t={t} c={pc} onBack={() => setProf(null)} onEdit={() => setEdit(pc)} onArchive={async () => { await doArchive(pc.id); }} onRestore={async () => { await doRestore(pc.id); }} />;
  const list = tab === 'active' ? activeOnly(rows) : tab === 'archived' ? archivedOnly(rows) : rows;
  return <section>
    <div className="toolbar"><button className="btn gold" onClick={() => setEdit({})}>+ {t.a.add}</button><Srch q={q} set={setQ} ar={t.a.qty !== 'Quantity'} /><span className="chips noprint">{[['active', arc ? 'النشطون' : 'Active'], ['archived', arc ? 'المؤرشفون' : 'Archived'], ['all', arc ? 'الكل' : 'All']].map(([k, lab]) => <button key={k} type="button" className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{lab}</button>)}</span><button className="btn" onClick={() => setSum(true)}>{arc ? 'ملخص الأرصدة' : 'Balances'}</button><button className="btn" onClick={() => csvDown('customers', ['No', 'Name', 'Phone', 'Email', 'Address', 'Balance'], rows.map((r) => [r.no, r.name, r.phone, r.email, r.address, custBal(r.id, cdocs, cpays).toFixed(2)]))}>{arc ? 'تصدير Excel' : 'Export CSV'}</button></div>
    {edit && <Form t={t} fields={fields} init={edit} onSave={save} onCancel={() => setEdit(null)} />}
    {added && <div className="form"><p><b>{t.a.newCust}</b> {added.name} ({added.no})</p>
      {added.phone ? <div className="btns"><Send c={added} /></div> : <p className="hint">{t.a.noPhone}</p>}
      <button className="btn" onClick={() => setAdded(null)}>×</button></div>}
    {rev && pend(rev)[0] && <Review key={pend(rev)[0].id} t={t} app={pend(rev)[0]} customer={rows.find((c) => c.id === rev)} pendingCount={pend(rev).length} onDone={() => {}} onClose={() => setRev(null)} />}
    {rows.length === 0 && !edit && <Empty k="customers" ar={t.a.qty !== 'Quantity'} />}
    <div className="list">{list.filter((r) => hit(r, q)).map((r) => <div className="item" key={r.id}>
      <div className="cells"><span><b>{r.no}</b></span><span><button className="lnk" onClick={() => setProf(r.id)}>{r.name}</button>{isArchived(r) && <span className="chip2 c-unp"> {arc ? 'مؤرشف' : 'Archived'}</span>}</span><span>{r.phone}</span><span>{r.email}</span>{(() => { const b = custBal(r.id, cdocs, cpays); return b < -0.005 ? <b className="cr">{arc ? 'رصيد العميل ' : 'Customer credit '}{money(-b)}</b> : <span>{arc ? 'المتبقي عليه ' : 'Remaining '}<b>{money(b)}</b></span>; })()}
        {pend(r.id).length > 0 && <button className="pendbtn" onClick={() => setRev(r.id)}>{t.a.pending} ({pend(r.id).length})</button>}</div>
      <div className="acts"><button onClick={() => setProf(r.id)}>{t.a.qty === 'Quantity' ? 'Profile' : 'ملف العميل'}</button><More><Send c={r} /><button onClick={() => setEdit(r)}>{t.a.edit}</button>{isArchived(r) ? <button onClick={() => doRestore(r.id)}>{arc ? 'إعادة تنشيط' : 'Reactivate'}</button> : <button onClick={() => doArchive(r.id)}>{arc ? 'أرشفة' : 'Archive'}</button>}</More></div>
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
    const patch = {}; ['pref', 'bestTime', 'email', 'address', 'interests', 'notes'].forEach((k) => { if (data[k]) patch[k] = String(data[k]).slice(0, 400); });
    await S.update('customers', a.customerId, patch);
    await S.update('applications', a.id, { status: 'approved', data });
    setEdit(null);
  };
  const reject = (a) => S.update('applications', a.id, { status: 'rejected' });
  const del = async (id) => { if (window.confirm(t.a.confirmDel)) await S.remove('applications', id); };
  return <section>
    {apps.length === 0 && <Empty k="apps" ar={t.a.qty !== 'Quantity'} />}
    {edit && <Form t={t} fields={fields} init={edit.data || {}} onSave={(v) => approve(edit, v)} onCancel={() => setEdit(null)} />}
    {rev && apps.find((x) => x.id === rev) && <Review key={rev} t={t} app={apps.find((x) => x.id === rev)} customer={cust.find((c) => c.id === apps.find((x) => x.id === rev).customerId)} pendingCount={1} onDone={() => setRev(null)} onClose={() => setRev(null)} />}
    <div className="list">{apps.map((a) => <div className="item" key={a.id}>
      <div className="cells"><span><b>{txt(nm(a.customerId))}</b></span><span>{t.a.pref}: {txt((PREF(t).find((o) => (o[0] ?? o.v ?? o.value) === (a.data || {}).pref) || [])[1] || (a.data || {}).pref)}</span><span>{t.a.interests}: {txt((a.data || {}).interests)}</span><span>{t.a.bestTime}: {txt((a.data || {}).bestTime)}</span><span>{txt(t.a[a.status] || a.status)}</span></div>
      <div className="acts">
        {a.status === 'pending' && <><button onClick={() => setRev(a.id)}>{t.a.review}</button><button onClick={() => setEdit(a)}>{t.a.edit}</button><button onClick={() => reject(a)}>{t.a.reject}</button></>}
        <button onClick={() => del(a.id)}>{t.a.del}</button>
      </div>
    </div>)}</div>
  </section>;
      }
