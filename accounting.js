// Double-entry accounting engine for the Mellifera admin panel.
//
// Nothing here talks to the database or to React: it takes the records the panel
// already holds (invoices/quotes, payments, expenses, manual journal entries) and
// derives one journal from them, then the ledger, trial balance, income statement,
// balance sheet and VAT report. Because the journal is derived from the invoices and
// payments themselves, the books can never drift away from them.
//
// Rules that the whole module follows:
// - Every amount is rounded to piastres (2 decimals) before it enters a line, and each
//   entry's debits equal its credits by construction.
// - A quote posts nothing. A cancelled invoice posts nothing, and money already
//   received against it stays on the books as an advance from the customer.
// - VAT is taken from the invoice's own rate field, never assumed: a fertilizer
//   invoice at 5% and a chemical invoice at 14% both post their real rate.
// - Manual entries (opening balances, adjustments) are the only editable ones.

export const R2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const N = (v) => Number(v) || 0;

// ---------- chart of accounts ----------
export const ACC = {
  CASH: '1101', BANK: '1102', CHEQUE: '1103', AR: '1201', IN_VAT: '1301', INV: '1401',
  AP: '2101', OUT_VAT: '2201', ADV: '2301', ACCRUED: '2401',
  CAPITAL: '3101', RETAINED: '3201',
  SALES: '4101', RETURNS: '4102',
  COGS: '5101', FREIGHT: '5102', SALARIES: '5103', RENT: '5104', UTIL: '5105',
  ADMIN: '5106', MKT: '5107', BANKCH: '5108', OTHER: '5109',
};

export const COA = [
  { code: '1101', ar: 'الصندوق', en: 'Cash on hand', type: 'asset' },
  { code: '1102', ar: 'البنك', en: 'Bank', type: 'asset' },
  { code: '1103', ar: 'شيكات تحت التحصيل', en: 'Cheques under collection', type: 'asset' },
  { code: '1201', ar: 'العملاء (مدينون)', en: 'Customers (receivable)', type: 'asset' },
  { code: '1301', ar: 'ضريبة القيمة المضافة - مشتريات', en: 'Input VAT', type: 'asset' },
  { code: '1401', ar: 'المخزون', en: 'Inventory', type: 'asset' },
  { code: '2101', ar: 'الموردون (دائنون)', en: 'Suppliers (payable)', type: 'liability' },
  { code: '2201', ar: 'ضريبة القيمة المضافة المستحقة', en: 'VAT payable', type: 'liability' },
  { code: '2301', ar: 'دفعات مقدمة من العملاء', en: 'Advances from customers', type: 'liability' },
  { code: '2401', ar: 'مصروفات مستحقة', en: 'Accrued expenses', type: 'liability' },
  { code: '3101', ar: 'رأس المال', en: 'Capital', type: 'equity' },
  { code: '3201', ar: 'أرباح محتجزة / جاري المالك', en: 'Retained earnings / owner', type: 'equity' },
  { code: '4101', ar: 'إيرادات المبيعات', en: 'Sales revenue', type: 'revenue' },
  { code: '4102', ar: 'مردودات ومسموحات المبيعات', en: 'Sales returns and allowances', type: 'revenue' },
  { code: '5101', ar: 'تكلفة البضاعة المباعة', en: 'Cost of goods sold', type: 'expense' },
  { code: '5102', ar: 'مصروفات النقل والشحن', en: 'Freight and delivery', type: 'expense' },
  { code: '5103', ar: 'رواتب وأجور', en: 'Salaries and wages', type: 'expense' },
  { code: '5104', ar: 'إيجارات', en: 'Rent', type: 'expense' },
  { code: '5105', ar: 'كهرباء ومياه ومرافق', en: 'Utilities', type: 'expense' },
  { code: '5106', ar: 'مصروفات إدارية وعمومية', en: 'Administrative and general', type: 'expense' },
  { code: '5107', ar: 'مصروفات تسويق وإعلان', en: 'Marketing and advertising', type: 'expense' },
  { code: '5108', ar: 'مصروفات بنكية', en: 'Bank charges', type: 'expense' },
  { code: '5109', ar: 'مصروفات متنوعة', en: 'Other expenses', type: 'expense' },
];

// Accounts the user adds himself are stored in the database and merged in here.
export function chart(custom = []) {
  const seen = new Set(COA.map((a) => a.code));
  const extra = (Array.isArray(custom) ? custom : [])
    .filter((a) => a && /^[0-9]{3,6}$/.test(String(a.code || '')) && !seen.has(String(a.code)))
    .map((a) => ({ code: String(a.code), ar: String(a.ar || a.code).slice(0, 80), en: String(a.en || a.ar || a.code).slice(0, 80), type: ['asset', 'liability', 'equity', 'revenue', 'expense'].includes(a.type) ? a.type : 'expense', custom: true }));
  return [...COA, ...extra];
}

export const EXPENSE_ACCOUNTS = ['5101', '5102', '5103', '5104', '5105', '5106', '5107', '5108', '5109'];

// ---------- helpers ----------
const docTotals = (d) => {
  const sub = R2((d.items || []).reduce((s, i) => s + N(i.qty) * N(i.price), 0));
  const vat = R2((sub * N(d.vat)) / 100);
  return { sub, vat, total: R2(sub + vat) };
};
export const totalsOf = docTotals;

// The app records a payment's method as cash, transfer or cheque.
const payAcct = (m) => (m === 'transfer' || m === 'bank' ? ACC.BANK : m === 'cheque' ? ACC.CHEQUE : ACC.CASH);
const isLiveInvoice = (d) => d && d.type === 'invoice' && d.status !== 'cancelled';

// One journal entry: debits and credits must add to the same figure.
const entry = (e) => {
  const lines = e.lines.filter((l) => R2(l.debit) || R2(l.credit));
  const debit = R2(lines.reduce((s, l) => s + R2(l.debit), 0));
  const credit = R2(lines.reduce((s, l) => s + R2(l.credit), 0));
  return { ...e, lines, debit, credit, ok: Math.abs(debit - credit) < 0.005 };
};

// ---------- the journal, derived from the records ----------
export function buildJournal({ docs = [], payments = [], expenses = [], journal = [], accStart = '' } = {}) {
  const out = [];
  const live = docs.filter(isLiveInvoice);
  const liveIds = new Set(live.map((d) => d.id));
  const after = (date) => !accStart || String(date || '') >= accStart;

  for (const d of docs) {
    const ty = d.type;
    if (ty !== 'invoice' && ty !== 'credit') continue;
    if (d.status === 'cancelled') continue;
    if (!after(d.date)) continue;
    const t = docTotals(d);
    if (t.total <= 0) continue;
    const lines = ty === 'invoice'
      ? [{ account: ACC.AR, debit: t.total, credit: 0 }, { account: ACC.SALES, debit: 0, credit: t.sub }, { account: ACC.OUT_VAT, debit: 0, credit: t.vat }]
      : [{ account: ACC.RETURNS, debit: t.sub, credit: 0 }, { account: ACC.OUT_VAT, debit: t.vat, credit: 0 }, { account: ACC.AR, debit: 0, credit: t.total }];
    out.push(entry({ key: ty + ':' + d.id, source: ty, sourceId: d.id, no: d.number || '', date: d.date || '', customerId: d.customerId,
      ar: ty === 'invoice' ? 'فاتورة مبيعات' : 'إشعار دائن (مرتجع)', en: ty === 'invoice' ? 'Sales invoice' : 'Credit note', lines }));
  }

  for (const p of payments) {
    if (!after(p.date)) continue;
    const amount = R2(p.amount);
    if (amount <= 0) continue;
    const alloc = R2((p.alloc || []).filter((a) => liveIds.has(a.docId)).reduce((s, a) => s + N(a.amount), 0));
    const applied = Math.min(amount, alloc);
    const advance = R2(amount - applied);
    out.push(entry({ key: 'payment:' + p.id, source: 'payment', sourceId: p.id, no: '', date: p.date || '', customerId: p.customerId,
      ar: 'تحصيل من عميل', en: 'Customer receipt',
      lines: [{ account: payAcct(p.method), debit: amount, credit: 0 }, { account: ACC.AR, debit: 0, credit: applied }, { account: ACC.ADV, debit: 0, credit: advance }] }));
  }

  for (const e of expenses) {
    if (!after(e.date)) continue;
    const net = R2(e.amount);
    if (net <= 0) continue;
    const vat = R2((net * N(e.vatPct)) / 100);
    const total = R2(net + vat);
    const acc = EXPENSE_ACCOUNTS.includes(e.account) ? e.account : ACC.OTHER;
    out.push(entry({ key: 'expense:' + e.id, source: 'expense', sourceId: e.id, no: '', date: e.date || '',
      ar: 'مصروف' + (e.desc ? ': ' + String(e.desc).slice(0, 60) : ''), en: 'Expense' + (e.desc ? ': ' + String(e.desc).slice(0, 60) : ''),
      lines: [{ account: acc, debit: net, credit: 0 }, { account: ACC.IN_VAT, debit: vat, credit: 0 },
        e.method === 'payable' ? { account: ACC.AP, debit: 0, credit: total } : { account: payAcct(e.method), debit: 0, credit: total }] }));
  }

  const manual = [...journal].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || N(a.createdAt) - N(b.createdAt));
  manual.forEach((m, i) => {
    const lines = (Array.isArray(m.lines) ? m.lines : []).map((l) => ({ account: String(l.account || ''), debit: R2(l.debit), credit: R2(l.credit) }));
    out.push(entry({ key: 'manual:' + m.id, source: 'manual', sourceId: m.id, no: m.no || 'JV-' + String(i + 1).padStart(4, '0'), date: m.date || '',
      ar: String(m.desc || 'قيد يدوي').slice(0, 120), en: String(m.descEn || m.desc || 'Manual entry').slice(0, 120), lines, manual: true }));
  });

  const rank = { invoice: 0, credit: 1, payment: 2, expense: 3, manual: 4 };
  return out.sort((a, b) => String(a.date).localeCompare(String(b.date)) || rank[a.source] - rank[b.source] || String(a.key).localeCompare(String(b.key)));
}

// ---------- balances ----------
// Signed balance in the account's own normal direction is not assumed here: `bal` is
// debit minus credit, the same sign the trial balance shows.
export function balances(entries, { from = '', to = '' } = {}) {
  const m = new Map();
  for (const e of entries) {
    if (from && String(e.date) < from) continue;
    if (to && String(e.date) > to) continue;
    for (const l of e.lines) {
      const r = m.get(l.account) || { code: l.account, debit: 0, credit: 0 };
      r.debit += R2(l.debit); r.credit += R2(l.credit);
      m.set(l.account, r);
    }
  }
  for (const r of m.values()) { r.debit = R2(r.debit); r.credit = R2(r.credit); r.bal = R2(r.debit - r.credit); }
  return m;
}

export function trialBalance(entries, opts = {}, custom = []) {
  const m = balances(entries, opts);
  const accts = chart(custom);
  const rows = accts.filter((a) => m.has(a.code)).map((a) => {
    const r = m.get(a.code);
    return { code: a.code, ar: a.ar, en: a.en, type: a.type, debit: r.debit, credit: r.credit, bal: r.bal };
  });
  // An account used in a manual entry but missing from the chart still appears.
  for (const r of m.values()) if (!rows.some((x) => x.code === r.code)) rows.push({ code: r.code, ar: r.code, en: r.code, type: 'expense', debit: r.debit, credit: r.credit, bal: r.bal });
  rows.sort((a, b) => a.code.localeCompare(b.code));
  const totalDebit = R2(rows.reduce((s, r) => s + r.debit, 0));
  const totalCredit = R2(rows.reduce((s, r) => s + r.credit, 0));
  return { rows, totalDebit, totalCredit, balanced: Math.abs(totalDebit - totalCredit) < 0.005, difference: R2(totalDebit - totalCredit) };
}

export function ledger(entries, code, opts = {}) {
  const rows = [];
  let run = 0;
  for (const e of entries) {
    if (opts.from && String(e.date) < opts.from) {
      // movement before the period start becomes the opening balance
      for (const l of e.lines) if (l.account === code) run = R2(run + R2(l.debit) - R2(l.credit));
      continue;
    }
    if (opts.to && String(e.date) > opts.to) continue;
    const mine = e.lines.filter((l) => l.account === code);
    if (!mine.length) continue;
    const debit = R2(mine.reduce((s, l) => s + R2(l.debit), 0));
    const credit = R2(mine.reduce((s, l) => s + R2(l.credit), 0));
    run = R2(run + debit - credit);
    rows.push({ date: e.date, no: e.no, ar: e.ar, en: e.en, source: e.source, debit, credit, balance: run });
  }
  const opening = opts.from ? R2(rows.length ? rows[0].balance - rows[0].debit + rows[0].credit : run) : 0;
  return { rows, opening, closing: run, debit: R2(rows.reduce((s, r) => s + r.debit, 0)), credit: R2(rows.reduce((s, r) => s + r.credit, 0)) };
}

export function incomeStatement(entries, opts = {}, custom = []) {
  const m = balances(entries, opts);
  const accts = chart(custom);
  const of = (code) => { const r = m.get(code); return r ? r.bal : 0; };
  const sales = R2(-of(ACC.SALES));            // credit balance → positive revenue
  const returns = R2(of(ACC.RETURNS));         // debit balance → positive number to deduct
  const revenue = R2(sales - returns);
  const cogs = R2(of(ACC.COGS));
  const gross = R2(revenue - cogs);
  const otherCodes = accts.filter((a) => a.type === 'expense' && a.code !== ACC.COGS).map((a) => a.code);
  const others = otherCodes.map((c) => ({ code: c, ar: (accts.find((a) => a.code === c) || {}).ar || c, en: (accts.find((a) => a.code === c) || {}).en || c, amount: R2(of(c)) })).filter((r) => r.amount !== 0);
  const otherTotal = R2(others.reduce((s, r) => s + r.amount, 0));
  const net = R2(gross - otherTotal);
  return { sales, returns, revenue, cogs, gross, others, otherTotal, net };
}

export function balanceSheet(entries, { to = '' } = {}, custom = []) {
  const m = balances(entries, to ? { to } : {});
  const accts = chart(custom);
  const of = (code) => { const r = m.get(code); return r ? r.bal : 0; };
  const assets = accts.filter((a) => a.type === 'asset').map((a) => ({ code: a.code, ar: a.ar, en: a.en, amount: R2(of(a.code)) })).filter((r) => r.amount !== 0);
  // A negative balance is kept where it is and shown with its real sign, so an
  // overdrawn cash box or a customer credited beyond his invoices stays visible
  // instead of being quietly reclassified.
  const liabs = accts.filter((a) => a.type === 'liability').map((a) => ({ code: a.code, ar: a.ar, en: a.en, amount: R2(-of(a.code)) })).filter((r) => r.amount !== 0);
  const equityAcc = accts.filter((a) => a.type === 'equity').map((a) => ({ code: a.code, ar: a.ar, en: a.en, amount: R2(-of(a.code)) })).filter((r) => r.amount !== 0);
  const pl = incomeStatement(entries, to ? { to } : {}, custom);
  const totalAssets = R2(assets.reduce((s, r) => s + r.amount, 0));
  const totalLiabs = R2(liabs.reduce((s, r) => s + r.amount, 0));
  const capital = R2(equityAcc.reduce((s, r) => s + r.amount, 0));
  const totalEquity = R2(capital + pl.net);
  const diff = R2(totalAssets - totalLiabs - totalEquity);
  return { assets, liabs, equity: equityAcc, profit: pl.net, totalAssets, totalLiabs, totalEquity, diff, balanced: Math.abs(diff) < 0.005 };
}

// ---------- VAT ----------
export function vatReport(entries, opts = {}) {
  const inRange = (e) => (!opts.from || String(e.date) >= opts.from) && (!opts.to || String(e.date) <= opts.to);
  const rows = [];
  const month = (d) => String(d || '').slice(0, 7);
  const map = new Map();
  for (const e of entries) {
    if (!inRange(e)) continue;
    const k = month(e.date) || '—';
    const r = map.get(k) || { month: k, output: 0, input: 0 };
    for (const l of e.lines) {
      if (l.account === ACC.OUT_VAT) r.output += R2(l.credit) - R2(l.debit);
      if (l.account === ACC.IN_VAT) r.input += R2(l.debit) - R2(l.credit);
    }
    map.set(k, r);
  }
  for (const r of map.values()) {
    r.output = R2(r.output); r.input = R2(r.input); r.net = R2(r.output - r.input);
    if (r.output || r.input) rows.push(r);
  }
  rows.sort((a, b) => String(a.month).localeCompare(String(b.month)));
  const output = R2(rows.reduce((s, r) => s + r.output, 0));
  const input = R2(rows.reduce((s, r) => s + r.input, 0));
  return { rows, output, input, net: R2(output - input) };
}

// ---------- validation for a manual entry ----------
export function checkManual(draft, accts) {
  const lines = (draft.lines || []).filter((l) => R2(l.debit) || R2(l.credit));
  if (!draft.date) return { ok: false, err: 'date' };
  if (lines.length < 2) return { ok: false, err: 'lines' };
  const bad = lines.find((l) => !accts.some((a) => a.code === String(l.account)));
  if (bad) return { ok: false, err: 'account' };
  if (lines.some((l) => R2(l.debit) < 0 || R2(l.credit) < 0 || (R2(l.debit) && R2(l.credit)))) return { ok: false, err: 'sign' };
  const d = R2(lines.reduce((s, l) => s + R2(l.debit), 0));
  const c = R2(lines.reduce((s, l) => s + R2(l.credit), 0));
  if (Math.abs(d - c) > 0.005) return { ok: false, err: 'unbalanced', debit: d, credit: c };
  // Store numbers, not the strings the inputs hold.
  return { ok: true, lines: lines.map((l) => ({ account: String(l.account), debit: R2(l.debit), credit: R2(l.credit) })) };
}
