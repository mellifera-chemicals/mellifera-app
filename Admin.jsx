import React, { useCallback, useEffect, useState } from 'react';
import { Logo, Controls } from './Public';
import * as S from './store';

const today = () => new Date().toISOString().slice(0, 10);
const num = (v) => Number(v) || 0;
const money = (v) => num(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function useRows(name) {
  const [rows, setRows] = useState([]);
  const load = useCallback(() => S.list(name).then(setRows), [name]);
  useEffect(() => { load(); return S.subscribe(load); }, [load]);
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
  useEffect(() => { S.ready().then(() => { setUser(S.currentUser()); setReady(true); }); }, []);
  if (!ready) return <div className="center">…</div>;
  if (!user) return <Login {...props} onIn={(e) => setUser(e)} />;
  return <Panel {...props} user={user} onOut={() => S.logout().then(() => setUser(null))} />;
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

const TABS = ['dash', 'customers', 'docs', 'payments', 'inventory', 'orders'];

function Panel({ t, lang, theme, toggleLang, toggleTheme, user, onOut }) {
  const [tab, setTab] = useState('dash');
  return <div className="admin">
    <header className="bar">
      <Logo lang={lang} theme={theme} h={38} />
      <span className="who">{user}</span>
      <div className="ctrl">
        <Controls t={t} theme={theme} toggleLang={toggleLang} toggleTheme={toggleTheme} />
        <button className="pill" onClick={onOut}>{t.a.logout}</button>
      </div>
    </header>
    <nav className="tabs">{TABS.map((k) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t.a.tabs[k]}</button>)}</nav>
    <main className="content">
      {tab === 'dash' && <Dash t={t} />}
      {tab === 'customers' && <Crud t={t} name="customers" fields={[['name', t.a.name, 'text', true], ['phone', t.a.phone], ['address', t.a.address], ['notes', t.a.notes]]} cols={['name', 'phone', 'address']} />}
      {tab === 'docs' && <Docs t={t} />}
      {tab === 'payments' && <Payments t={t} />}
      {tab === 'inventory' && <Inventory t={t} />}
      {tab === 'orders' && <Orders t={t} />}
    </main>
  </div>;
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

function Crud({ t, name, fields, cols, render, extra }) {
  const rows = useRows(name);
  const [edit, setEdit] = useState(null);
  const save = async (v) => { if (edit.id) await S.update(name, edit.id, v); else await S.add(name, v); setEdit(null); };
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
  const nm = (id) => (cust.find((c) => c.id === id) || {}).name || '';
  return <Crud t={t} name="orders"
    fields={[['customerId', t.a.customer, 'select', true, cust.map((c) => [c.id, c.name])], ['desc', t.a.desc, 'text', true], ['date', t.a.date, 'date'],
      ['status', t.a.status, 'select', true, Object.entries(t.a.st)]]}
    cols={['customerId', 'desc', 'status']}
    render={(c, r) => c === 'customerId' ? nm(r.customerId) : c === 'status' ? t.a.st[r.status] || r.status : r[c]} />;
}

function Docs({ t }) {
  const docs = useRows('docs'); const cust = useRows('customers');
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState(null);
  const nm = (id) => (cust.find((c) => c.id === id) || {}).name || '';
  const nextNo = (type) => (type === 'invoice' ? 'INV-' : 'Q-') + String(docs.filter((d) => d.type === type).length + 1).padStart(4, '0');
  const blank = () => ({ type: 'quote', date: today(), vat: 14, items: [{ name: '', qty: 1, price: 0 }] });
  const save = async (d) => {
    const row = { ...d, number: d.number || nextNo(d.type) };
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
      {d.items.map((it, i) => <div className="line" key={i}>
        <input placeholder={t.a.item} value={it.name} onChange={(e) => setItem(i, 'name', e.target.value)} required />
        <input type="number" step="any" placeholder={t.a.qty} value={it.qty} onChange={(e) => setItem(i, 'qty', e.target.value)} />
        <input type="number" step="any" placeholder={t.a.price} value={it.price} onChange={(e) => setItem(i, 'price', e.target.value)} />
        {d.items.length > 1 && <button type="button" className="x" onClick={() => set('items', d.items.filter((_, j) => j !== i))}>×</button>}
      </div>)}
      <button type="button" className="btn" onClick={() => set('items', [...d.items, { name: '', qty: 1, price: 0 }])}>+ {t.a.addLine}</button>
    </fieldset>
    <label>{t.a.vat}<input type="number" step="any" value={d.vat} onChange={(e) => set('vat', e.target.value)} /></label>
    <p className="hint">{t.a.vatNote}</p>
    <p className="sum">{t.a.subtotal}: {money(tot.sub)} · {t.a.total}: <b>{money(tot.total)} {t.a.egp}</b></p>
    <div className="btns"><button className="btn gold" type="submit">{t.a.save}</button><button type="button" className="btn" onClick={onCancel}>{t.a.cancel}</button></div>
  </form>;
}

function DocView({ t, d, customer, onBack }) {
  const tot = docTotals(d);
  return <section className="docview">
    <div className="toolbar noprint"><button className="btn" onClick={onBack}>←</button><button className="btn gold" onClick={() => window.print()}>{t.a.print}</button></div>
    <div className="sheet">
      <div className="sheet-head"><h2>{t.name}</h2><p>{t.rows[0][1]} · {t.rows[1][1]}</p></div>
      <h3>{t.a[d.type]} {d.number}</h3>
      <p>{t.a.date}: {d.date}<br />{t.a.customer}: {customer ? customer.name : ''}</p>
      <table><thead><tr><th>{t.a.item}</th><th>{t.a.qty}</th><th>{t.a.price}</th><th>{t.a.total}</th></tr></thead>
        <tbody>{d.items.map((i, k) => <tr key={k}><td>{i.name}</td><td>{i.qty}</td><td>{money(i.price)}</td><td>{money(num(i.qty) * num(i.price))}</td></tr>)}</tbody></table>
      <p className="sum">{t.a.subtotal}: {money(tot.sub)}<br />{t.a.vat.replace(' %', '')} {d.vat}%: {money(tot.vat)}<br /><b>{t.a.total}: {money(tot.total)} {t.a.egp}</b></p>
    </div>
  </section>;
}
