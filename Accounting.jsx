import React, { useCallback, useEffect, useMemo, useState } from 'react';
import * as S from './store';
import { ACT, ACTS, actsOfItems, yearOf, counterKey, formatCode } from './numbering';
import { buildJournal, trialBalance, incomeStatement, balanceSheet, vatReport, ledger, chart, ACC, EXPENSE_ACCOUNTS, R2, checkManual, DEFAULT_START, VAT_CATS, MAP_LABELS, mapOf, sanitizeMap, renameInMap, sanitizeHistory, renameInHistory } from './accounting';

const money = (v) => (Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const today = () => new Date().toISOString().slice(0, 10);
const yearStart = () => today().slice(0, 4) + '-01-01';
const monthStart = () => today().slice(0, 7) + '-01';

const L = {
  ar: {
    views: { over: 'نظرة عامة', journal: 'القيود اليومية', coa: 'دليل الحسابات', led: 'دفتر الأستاذ', tb: 'ميزان المراجعة', is: 'قائمة الدخل', bs: 'الميزانية العمومية', vat: 'ضريبة القيمة المضافة', exp: 'المصروفات', set: 'إعدادات المحاسبة' },
    from: 'من', to: 'إلى', asof: 'بتاريخ', all: 'الكل', thisMonth: 'هذا الشهر', thisYear: 'هذا العام',
    sales: 'إيرادات المبيعات', expTotal: 'إجمالي المصروفات', profit: 'صافي الربح', arDue: 'المتبقي على العملاء', vatDue: 'ضريبة مستحقة', cashBank: 'النقدية والبنك',
    balanced: 'القيود متوازنة', notBalanced: 'القيود غير متوازنة', entries: 'عدد القيود', diff: 'الفرق',
    src: { invoice: 'فاتورة', credit: 'إشعار دائن', payment: 'تحصيل', expense: 'مصروف', manual: 'قيد يدوي' },
    date: 'التاريخ', no: 'رقم القيد', desc: 'البيان', debit: 'مدين', credit: 'دائن', bal: 'الرصيد', acct: 'الحساب', code: 'الكود', type: 'النوع', total: 'الإجمالي',
    types: { asset: 'أصول', liability: 'التزامات', equity: 'حقوق ملكية', revenue: 'إيرادات', expense: 'مصروفات' },
    addManual: 'قيد يدوي جديد', lines: 'بنود القيد', addLine: '+ بند', save: 'حفظ', cancel: 'إلغاء', del: 'حذف', edit: 'تعديل', confirmDel: 'تأكيد الحذف؟',
    manualNote: 'القيود اليدوية للأرصدة الافتتاحية والتسويات فقط. قيود الفواتير والمدفوعات والمصروفات تُنشأ تلقائيًا من سجلاتها ولا يمكن تعديلها من هنا.',
    autoNote: 'كل قيد هنا مُشتق من السجل الأصلي: فاتورة أو دفعة أو مصروف. عدّل السجل الأصلي ليعدّل القيد، وأي تعديل يظهر هنا فورًا.',
    unbalErr: 'القيد غير متوازن: المدين لا يساوي الدائن.', linesErr: 'القيد يحتاج بندين على الأقل.', acctErr: 'اختر حسابًا صحيحًا لكل بند.', dateErr: 'أدخل التاريخ.', signErr: 'لا يمكن وضع مبلغ في المدين والدائن معًا، ولا قيمًا سالبة.',
    opening: 'رصيد افتتاحي', closing: 'الرصيد الختامي',
    netRevenue: 'صافي الإيرادات', returns: 'مردودات ومسموحات', cogs: 'تكلفة البضاعة المباعة', gross: 'إجمالي الربح', otherExp: 'مصروفات التشغيل', netProfit: 'صافي الربح',
    assets: 'الأصول', liabs: 'الالتزامات', equity: 'حقوق الملكية', periodResult: 'نتيجة النشاط',
    totAssets: 'إجمالي الأصول', totLiabs: 'إجمالي الالتزامات', totEquity: 'إجمالي حقوق الملكية', totLiabEq: 'إجمالي الالتزامات وحقوق الملكية',
    balD: 'رصيد مدين', balC: 'رصيد دائن', movD: 'حركة مدين', movC: 'حركة دائن', tbNote: 'رصيد كل حساب في نهاية الفترة: المدين في عموده والدائن في عموده، ومجموعهما متساوٍ دائمًا.',
    outputVat: 'ضريبة المخرجات (مبيعات)', inputVat: 'ضريبة المدخلات (مشتريات)', netVat: 'الصافي المستحق للمصلحة', month: 'الشهر',
    vatNote: 'الضريبة تؤخذ من نسبة كل فاتورة كما هي مسجلة (14% أو 5% أو بدون)، ولا تُفترض من هنا. راجع محاسبك في تصنيف الأسمدة (ضريبة جدول 5%).',
    expNote: 'سجّل المصروفات هنا لتظهر في القيود وقائمة الدخل وضريبة المدخلات.',
    addExp: 'مصروف جديد', amount: 'المبلغ قبل الضريبة', vatPct: 'نسبة الضريبة %', method: 'الدفع', methods: { cash: 'نقدية', transfer: 'تحويل بنكي', cheque: 'شيك', payable: 'على الحساب (مستحق)' },
    expAcct: 'بند المصروف', notes: 'البيان',
    vatCatsTitle: 'نسب الضريبة لكل فئة', vatCatsNote: 'غيّر النسبة هنا فتظهر فورًا كأزرار في شاشة الفاتورة. تبقى النسبة المسجلة على كل فاتورة قابلة للتعديل يدويًا.',
    mapTitle: 'ربط الحسابات', mapNote: 'الحساب الذي يستخدمه كل ترحيل تلقائي. غيّره إذا كان محاسبك يستخدم أسماء أو أكوادًا أخرى.',
    addCat: '+ فئة', pct: 'النسبة %', saved: 'تم الحفظ.',
    acctBadCode: 'رمز الحساب يجب أن يتكون من ثلاثة إلى ستة أرقام.',
    acctTaken: 'هذا الرمز مستخدم بالفعل لحساب آخر. اختر رمزًا غيره.',
    acctKept: 'تم حفظ الحساب.', mapMissingCode: 'رمز غير موجود في دليل الحسابات', activity: 'النشاط', cancelledEntries: 'القيود الملغاة', showCancelled: 'إظهار الملغاة', hideCancelled: 'إخفاء الملغاة',
    mapFrozenNote: 'يُحفظ الربط السابق مع وقت تغييره، فلا تُعاد تصنيف قيود الفترات السابقة. التغيير يسري على القيود التي تُنشأ بعد حفظه فقط.',
    acctRenamed: (from, to, n) => `تم تغيير رمز الحساب من ${from} إلى ${to}، وتحديث ${n} مرجعًا يشير إليه (ربط الحسابات والقيود والمصروفات) حتى لا يختفي أي رصيد.`,
    mapBroken: (names) => `تنبيه: يشير ربط الحسابات إلى حساب غير موجود في دليل الحسابات (${names}). استُخدم الحساب الافتراضي لهذه البنود حتى لا يختفي أي رصيد من الميزانية العمومية. يرجى مراجعة «إعدادات المحاسبة» واختيار الحساب الصحيح.`,
    typeTitle: 'أنواع القيود', typeNote: 'القيود التلقائية: فاتورة، إشعار دائن، تحصيل، مصروف. أي نوع آخر (رد نقدي أو تسوية) يُسجَّل كقيد يدوي من شاشة القيود اليومية.', noExp: 'لا توجد مصروفات مسجلة.', noEntries: 'لا توجد قيود في هذه الفترة.', noRows: 'لا توجد حركة.',
    addAcct: 'حساب جديد', acctName: 'اسم الحساب', acctNameEn: 'الاسم بالإنجليزية', acctType: 'نوع الحساب', custom: 'مخصص',
    ok: 'سليم', startDate: 'بداية دفاتر المحاسبة', startNote: 'الافتراضي ١ نوفمبر ٢٠٢٦، بداية عمل الشركة: أي فاتورة أو دفعة أو مصروف قبل هذا التاريخ لا يُرحَّل، وتُسجَّل الأرصدة الافتتاحية بقيد يدوي. امسح التاريخ إذا أردت ترحيل كل شيء.',
    linesTitle: 'بنود القيد', expand: 'عرض البنود', collapse: 'إخفاء البنود',
    fail: 'تعذر تحميل بيانات المحاسبة. أعد المحاولة.', retry: 'إعادة المحاولة',
    goDocs: 'إلى الفواتير', goPay: 'إلى المدفوعات', vatExcluded: 'الضريبة غير مشمولة في الإيرادات: تُسجل كالتزام على العملاء.', eqOk: 'الأصول تساوي الالتزامات وحقوق الملكية',
  },
  en: {
    views: { over: 'Overview', journal: 'Journal', coa: 'Chart of accounts', led: 'General ledger', tb: 'Trial balance', is: 'Income statement', bs: 'Balance sheet', vat: 'VAT', exp: 'Expenses', set: 'Accounting settings' },
    from: 'From', to: 'To', asof: 'As of', all: 'All', thisMonth: 'This month', thisYear: 'This year',
    sales: 'Sales revenue', expTotal: 'Total expenses', profit: 'Net profit', arDue: 'Due from customers', vatDue: 'VAT due', cashBank: 'Cash and bank',
    balanced: 'Journal is balanced', notBalanced: 'Journal is out of balance', entries: 'Entries', diff: 'Difference',
    src: { invoice: 'Invoice', credit: 'Credit note', payment: 'Receipt', expense: 'Expense', manual: 'Manual' },
    date: 'Date', no: 'Entry', desc: 'Description', debit: 'Debit', credit: 'Credit', bal: 'Balance', acct: 'Account', code: 'Code', type: 'Type', total: 'Total',
    types: { asset: 'Assets', liability: 'Liabilities', equity: 'Equity', revenue: 'Revenue', expense: 'Expenses' },
    addManual: 'New manual entry', lines: 'Entry lines', addLine: '+ Line', save: 'Save', cancel: 'Cancel', del: 'Delete', edit: 'Edit', confirmDel: 'Delete this?',
    manualNote: 'Manual entries are for opening balances and adjustments only. Invoice, payment and expense entries come from their records and cannot be edited here.',
    autoNote: 'Every entry here is derived from its source record: an invoice, a receipt or an expense. Edit the source and the entry follows at once.',
    unbalErr: 'Entry is out of balance: debits do not equal credits.', linesErr: 'An entry needs at least two lines.', acctErr: 'Pick a valid account on every line.', dateErr: 'Enter the date.', signErr: 'A line cannot hold both a debit and a credit, and no negative amounts.',
    opening: 'Opening balance', closing: 'Closing balance',
    netRevenue: 'Net revenue', returns: 'Returns and allowances', cogs: 'Cost of goods sold', gross: 'Gross profit', otherExp: 'Operating expenses', netProfit: 'Net profit',
    assets: 'Assets', liabs: 'Liabilities', equity: 'Equity', periodResult: 'Result for the period',
    totAssets: 'Total assets', totLiabs: 'Total liabilities', totEquity: 'Total equity', totLiabEq: 'Total liabilities and equity',
    balD: 'Debit balance', balC: 'Credit balance', movD: 'Movement Dr', movC: 'Movement Cr', tbNote: 'Each account closing balance, debits in their column and credits in theirs; the two totals always agree.',
    outputVat: 'Output VAT (sales)', inputVat: 'Input VAT (purchases)', netVat: 'Net due to the tax authority', month: 'Month',
    vatNote: 'VAT comes from each invoice\'s own recorded rate (14%, 5% or none); nothing is assumed here. Check the fertilizer schedule-tax treatment with your accountant.',
    expNote: 'Record expenses here; they flow into the journal, the income statement and input VAT.',
    addExp: 'New expense', amount: 'Amount before VAT', vatPct: 'VAT %', method: 'Paid by', methods: { cash: 'Cash', transfer: 'Bank transfer', cheque: 'Cheque', payable: 'On account (payable)' },
    expAcct: 'Expense account', notes: 'Description',
    vatCatsTitle: 'VAT rate per category', vatCatsNote: 'Change a rate here and it appears at once as buttons on the invoice screen. The rate on each invoice stays editable by hand.',
    mapTitle: 'Account mapping', mapNote: 'Which account each automatic posting uses. Change it if your accountant uses different names or codes.',
    addCat: '+ Category', pct: 'Rate %', saved: 'Saved.',
    acctBadCode: 'The account code must be 3 to 6 digits.',
    acctTaken: 'This code is already used by another account. Choose a different one.',
    acctKept: 'Account saved.', mapMissingCode: 'code not in the chart of accounts', activity: 'Activity', cancelledEntries: 'Cancelled entries', showCancelled: 'Show cancelled', hideCancelled: 'Hide cancelled',
    mapFrozenNote: 'The previous mapping is kept with the moment it changed, so entries of earlier periods are never reclassified. A change applies only to entries created after it is saved.',
    acctRenamed: (from, to, n) => `Account code changed from ${from} to ${to}; ${n} reference(s) were updated with it (account mapping, journal entries, expenses) so no balance disappears.`,
    mapBroken: (names) => `Notice: the account mapping points at an account that is not in the chart of accounts (${names}). The default account is used for these items so no balance disappears from the balance sheet. Please review Accounting settings and choose the right account.`,
    typeTitle: 'Entry types', typeNote: 'Automatic entries: invoice, credit note, receipt, expense. Any other type (a cash refund or an adjustment) is recorded as a manual entry from the journal screen.', noExp: 'No expenses recorded.', noEntries: 'No entries in this period.', noRows: 'No movement.',
    addAcct: 'New account', acctName: 'Account name', acctNameEn: 'Name in English', acctType: 'Account type', custom: 'Custom',
    ok: 'Sound', startDate: 'Books start date', startNote: 'Defaults to 1 November 2026, when the company started working: anything dated earlier is left out of the books, and opening balances go in as a manual entry. Clear the date to post everything.',
    linesTitle: 'Entry lines', expand: 'Show lines', collapse: 'Hide lines',
    fail: 'Could not load the accounting data. Try again.', retry: 'Try again',
    goDocs: 'Go to invoices', goPay: 'Go to payments', vatExcluded: 'VAT is not revenue: it is recorded as a liability to the tax authority.', eqOk: 'Assets equal liabilities plus equity',
  },
};

function useColl(name) {
  const [st, setSt] = useState({ rows: [], ready: false, failed: false });
  const load = useCallback(() => S.list(name).then((r) => setSt({ rows: r, ready: true, failed: false })).catch(() => setSt((o) => ({ ...o, failed: true }))), [name]);
  useEffect(() => { load(); const un = S.subscribe(() => load()); return () => { un(); }; }, [load]);
  return { ...st, retry: load };
}

const Chip = ({ on, onClick, children }) => <button type="button" className={'chip' + (on ? ' on' : '')} onClick={onClick}>{children}</button>;

function Table({ head, rows, foot, ar, cls = [] }) {
  const c = (j) => (cls[j] ? ' ' + cls[j] : '');
  return <div className="acct-wrap"><table className="acct-tbl" dir={ar ? 'rtl' : 'ltr'}>
    <thead><tr>{head.map((h, i) => <th key={i} className={'h' + c(i)}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className={(j === 0 ? 'start' : 'num') + c(j)}>{v}</td>)}</tr>)}</tbody>
    {foot && <tfoot><tr>{foot.map((v, j) => <td key={j} className={(j === 0 ? 'start' : 'num') + c(j)}>{v}</td>)}</tr></tfoot>}
  </table></div>;
}

function Period({ x, from, to, setFrom, setTo }) {
  return <div>
    <div className="chips"><Chip on={from === monthStart() && to === today()} onClick={() => { setFrom(monthStart()); setTo(today()); }}>{x.thisMonth}</Chip>
      <Chip on={from === yearStart() && to === today()} onClick={() => { setFrom(yearStart()); setTo(today()); }}>{x.thisYear}</Chip>
      <Chip on={!from && !to} onClick={() => { setFrom(''); setTo(''); }}>{x.all}</Chip></div>
    <div className="form acct-pick">
      <label>{x.from}<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
      <label>{x.to}<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
    </div>
  </div>;
}

function ManualForm({ x, ar, coa, draft, onSave, onCancel }) {
  const [v, setV] = useState(draft);
  const [err, setErr] = useState('');
  const setLine = (i, k, val) => setV({ ...v, lines: v.lines.map((l, j) => (j === i ? { ...l, [k]: val } : l)) });
  const d = R2((v.lines || []).reduce((s, l) => s + Number(l.debit || 0), 0));
  const c = R2((v.lines || []).reduce((s, l) => s + Number(l.credit || 0), 0));
  const diff = R2(d - c);
  const submit = (e) => {
    e.preventDefault();
    const r = checkManual(v, coa);
    if (!r.ok) { setErr({ date: x.dateErr, lines: x.linesErr, account: x.acctErr, sign: x.signErr, unbalanced: x.unbalErr }[r.err] || x.unbalErr); return; }
    setErr('');
    onSave({ date: v.date, desc: String(v.desc || '').slice(0, 200), lines: r.lines, no: v.no || '' });
  };
  return <form className="form" onSubmit={submit}>
    <label>{x.date}<input type="date" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} required /></label>
    <label>{x.desc}<input value={v.desc || ''} onChange={(e) => setV({ ...v, desc: e.target.value })} maxLength="200" /></label>
    <fieldset><legend>{x.lines}</legend>
      <div className="line lhead"><span>{x.acct}</span><span>{x.debit}</span><span>{x.credit}</span><span /></div>
      {v.lines.map((l, i) => <div className="line" key={i}>
        <select value={l.account} onChange={(e) => setLine(i, 'account', e.target.value)}>{coa.map((a) => <option key={a.code} value={a.code}>{a.code} · {a[ar ? 'ar' : 'en']}</option>)}</select>
        <input type="number" step="any" min="0" value={l.debit} onChange={(e) => setLine(i, 'debit', e.target.value)} placeholder="0" />
        <input type="number" step="any" min="0" value={l.credit} onChange={(e) => setLine(i, 'credit', e.target.value)} placeholder="0" />
        {v.lines.length > 2 ? <button type="button" className="x" onClick={() => setV({ ...v, lines: v.lines.filter((_, j) => j !== i) })}>×</button> : <span />}
      </div>)}
      <button type="button" className="btn" onClick={() => setV({ ...v, lines: [...v.lines, { account: ACC.CASH, debit: '', credit: '' }] })}>{x.addLine}</button>
    </fieldset>
    <p className="sum">{x.debit}: <b>{money(d)}</b> · {x.credit}: <b>{money(c)}</b> · {x.diff}: <b className={Math.abs(diff) > 0.005 ? 'err' : ''}>{money(diff)}</b></p>
    {err && <p className="err">{err}</p>}
    <div className="btns"><button className="btn gold" type="submit">{x.save}</button><button type="button" className="btn" onClick={onCancel}>{x.cancel}</button></div>
  </form>;
}

export function Accounting({ t, go }) {
  const ar = t.a.qty !== 'Quantity';
  const x = L[ar ? 'ar' : 'en'];
  const docs = useColl('docs');
  const pays = useColl('payments');
  const exps = useColl('expenses');
  const jrn = useColl('journal');
  const accts = useColl('accounts');
  const sets = useColl('settings');
  const custs = useColl('customers');
  const [view, setView] = useState('over');
  const [from, setFrom] = useState(yearStart());
  const [to, setTo] = useState(today());
  const [acct, setAcct] = useState(ACC.AR);
  const [jfl, setJfl] = useState('all');
  const [editJ, setEditJ] = useState(null);
  const [editE, setEditE] = useState(null);
  const [editA, setEditA] = useState(null);
  const [openE, setOpenE] = useState('');
  const [startDraft, setStartDraft] = useState(null);
  const [startMsg, setStartMsg] = useState('');
  const [vatDraft, setVatDraft] = useState(null);
  const [mapDraft, setMapDraft] = useState(null);
  const [setMsg, setSetMsg] = useState('');
  const [showCancelled, setShowCancelled] = useState(false);
  const [acctMsg, setAcctMsg] = useState('');

  const ready = docs.ready && pays.ready && exps.ready && jrn.ready && accts.ready;
  const failed = docs.failed || pays.failed || exps.failed || jrn.failed || accts.failed;
  // No stored value means the company's own start date; an explicitly cleared value
  // means the owner wants every document posted.
  const setRow = sets.rows[0] || {};
  const accStart = Object.prototype.hasOwnProperty.call(setRow, 'accStart') ? String(setRow.accStart || '') : DEFAULT_START;
  const coa = useMemo(() => chart(accts.rows), [accts.rows]);
  // A mapping that points at an account the chart no longer has falls back to the
  // default for that item, and the screen says so, instead of losing the balance.
  // The captured mappings are sanitised the same way, since an old capture can point
  // at a code that has since gone.
  const codes = useMemo(() => coa.map((a) => a.code), [coa]);
  const mapSafe = useMemo(() => {
    const cur = sanitizeMap(setRow.accMap, codes);
    const hist = sanitizeHistory(setRow.accMapHistory, codes);
    return { map: cur.map, history: hist.history, missing: [...new Set([...cur.missing, ...hist.missing])] };
  }, [setRow.accMap, setRow.accMapHistory, codes]);
  const accMap = mapSafe.map;
  const mapHistory = mapSafe.history;
  const mapMissing = mapSafe.missing;
  const draftMissing = useMemo(() => sanitizeMap(mapDraft, coa.map((a) => a.code)).missing, [mapDraft, coa]);
  const entries = useMemo(() => buildJournal({ docs: docs.rows, payments: pays.rows, expenses: exps.rows, journal: jrn.rows, accStart, map: accMap, mapHistory }), [docs.rows, pays.rows, exps.rows, jrn.rows, accStart, accMap, mapHistory]);
  const tb = useMemo(() => trialBalance(entries, { from, to }, accts.rows), [entries, from, to, accts.rows]);
  const is = useMemo(() => incomeStatement(entries, { from, to }, accts.rows, accMap, mapHistory), [entries, from, to, accts.rows, accMap, mapHistory]);
  const bs = useMemo(() => balanceSheet(entries, { to }, accts.rows, accMap, mapHistory), [entries, to, accts.rows, accMap, mapHistory]);
  const vat = useMemo(() => vatReport(entries, { from, to }, accMap, mapHistory), [entries, from, to, accMap, mapHistory]);
  const nameOf = (code) => (coa.find((a) => a.code === code) || {})[ar ? 'ar' : 'en'] || code;
  const custName = (id) => (custs.rows.find((c) => c.id === id) || {}).name || '';
  const bal = (code) => { const r = tb.rows.find((a) => a.code === code); return r ? r.bal : 0; };

  // Changing an account's code must carry every reference with it: the account
  // mapping in the settings, and any expense or manual entry that names the old code.
  // Otherwise those balances would sit on a code the chart no longer has, and drop out
  // of the statements.
  const repoint = async (from, to) => {
    let n = 0;
    const s = sets.rows[0];
    if (s && s.accMap && Object.keys(s.accMap).some((k) => String(s.accMap[k]) === from)) {
      const patch = { accMap: renameInMap(s.accMap, from, to) };
      if (Array.isArray(s.accMapHistory)) patch.accMapHistory = renameInHistory(s.accMapHistory, from, to);
      await S.update('settings', s.id, patch);
      setMapDraft((d) => (d ? renameInMap(d, from, to) : d));
      n += 1;
    }
    for (const r of exps.rows) if (String(r.account) === from) { await S.update('expenses', r.id, { account: to }); n += 1; }
    for (const j of jrn.rows) {
      const lines = Array.isArray(j.lines) ? j.lines : [];
      if (lines.some((l) => String(l.account) === from)) {
        await S.update('journal', j.id, { lines: lines.map((l) => (String(l.account) === from ? { ...l, account: to } : l)) });
        n += 1;
      }
    }
    return n;
  };

  const saveAcct = async () => {
    const code = String(editA.code || '').trim();
    if (!/^[0-9]{3,6}$/.test(code)) { setAcctMsg(x.acctBadCode); return; }
    const oldCode = editA.id ? String((accts.rows.find((a) => a.id === editA.id) || {}).code || '') : '';
    if (coa.some((a) => a.code === code && a.code !== oldCode)) { setAcctMsg(x.acctTaken); return; }
    const v = { ...editA, code };
    delete v.id;
    if (editA.id) await S.update('accounts', editA.id, v); else await S.add('accounts', v);
    setEditA(null);
    if (oldCode && oldCode !== code) setAcctMsg(x.acctRenamed(oldCode, code, await repoint(oldCode, code)));
    else setAcctMsg(x.acctKept);
  };

  useEffect(() => {
    if (!sets.ready) return;
    const r = sets.rows[0] || {};
    setVatDraft(Array.isArray(r.vatCats) && r.vatCats.length ? r.vatCats.map((c) => ({ ...c })) : VAT_CATS.map((c) => ({ ...c })));
    setMapDraft(mapOf(r.accMap));
  }, [sets.ready, sets.rows]);

  if (!ready && !failed) return <p className="empty">…</p>;
  if (failed && !ready) return <div className="form"><p className="err">{x.fail}</p><div className="btns"><button className="btn gold" onClick={() => { docs.retry(); pays.retry(); exps.retry(); jrn.retry(); accts.retry(); }}>{x.retry}</button></div></div>;

  const nav = <div className="chips acct-nav">{Object.keys(x.views).map((k) => <Chip key={k} on={view === k} onClick={() => setView(k)}>{x.views[k]}</Chip>)}</div>;

  // ---------- overview ----------
  const over = () => <section>
    <div className="stats">
      <div className="stat"><span>{x.sales}</span><b>{money(is.revenue)}</b><span className="hint">{from} → {to}</span></div>
      <div className="stat"><span>{x.expTotal}</span><b>{money(R2(is.cogs + is.otherTotal))}</b><span className="hint">{x.otherExp}: {money(is.otherTotal)} · {x.cogs}: {money(is.cogs)}</span></div>
      <div className="stat"><span>{x.profit}</span><b className={is.net < 0 ? 'neg' : ''}>{money(is.net)}</b><span className="hint">{x.gross}: {money(is.gross)}</span></div>
      <div className="stat"><span>{x.arDue}</span><b>{money(bal(ACC.AR))}</b><span className="hint">{x.asof} {to}</span></div>
      <div className="stat"><span>{x.vatDue}</span><b>{money(vat.net)}</b><span className="hint">{x.outputVat} {money(vat.output)} · {x.inputVat} {money(vat.input)}</span></div>
      <div className="stat"><span>{x.cashBank}</span><b>{money(R2(bal(ACC.CASH) + bal(ACC.BANK) + bal(ACC.CHEQUE)))}</b><span className="hint">{x.asof} {to}</span></div>
    </div>
    <p className={'hint acct-ok' + (tb.balanced && bs.balanced ? '' : ' bad')}>
      {tb.balanced && bs.balanced ? '✓ ' + x.balanced : '✗ ' + x.notBalanced} · {x.entries}: {entries.length} · {x.diff}: {money(tb.difference)}
    </p>
    <div className="acct-foot">
      <p className="hint acct-note">{x.autoNote}</p>
      {go && <div className="chips acct-links"><Chip onClick={() => go('docs')}>{x.goDocs}</Chip><Chip onClick={() => go('payments')}>{x.goPay}</Chip></div>}
      <details className="acct-start">
        <summary>{x.startDate}: <b>{accStart || x.all}</b></summary>
        <div className="arow">
          <input type="date" value={startDraft === null ? accStart : startDraft} onChange={(e) => { setStartDraft(e.target.value); setStartMsg(''); }} />
          <button type="button" className="btn gold" onClick={async () => {
            const v = startDraft === null ? accStart : startDraft;
            if (sets.rows[0]) await S.update('settings', sets.rows[0].id, { accStart: v }); else await S.add('settings', { accStart: v });
            setStartDraft(null); setStartMsg(ar ? 'تم الحفظ.' : 'Saved.');
          }}>{x.save}</button>
          {startDraft !== null && <button type="button" className="btn" onClick={() => { setStartDraft(null); setStartMsg(''); }}>{x.cancel}</button>}
          {startMsg && <span className="hint">{startMsg}</span>}
        </div>
        <p className="hint">{x.startNote}</p>
      </details>
    </div>
  </section>;

  // ---------- journal ----------
  const journal = () => {
    const rows = entries.filter((e) => jfl === 'all' || e.source === jfl);
    return <section>
      <div className="toolbar"><button className="btn gold" onClick={() => setEditJ({ date: today(), desc: '', lines: [{ account: ACC.CASH, debit: '', credit: '' }, { account: ACC.CAPITAL, debit: '', credit: '' }] })}>+ {x.addManual}</button></div>
      {editJ && <ManualForm x={x} ar={ar} coa={coa} draft={editJ} onCancel={() => setEditJ(null)} onSave={async (v) => {
        const row = { ...v };
        if (!editJ.id) {
          const act = row.activity || 'T';
          const year = yearOf(row.date);
          const n = await S.allocCounter(counterKey('manual', act, year));
          row.number = formatCode('manual', act, year, n);
          row.activity = act;
        }
        delete row.id;
        if (editJ.id) await S.update('journal', editJ.id, row); else await S.add('journal', row);
        setEditJ(null);
      }} />}
      <div className="chips"><Chip on={jfl === 'all'} onClick={() => setJfl('all')}>{x.all}</Chip>{Object.keys(x.src).map((k) => <Chip key={k} on={jfl === k} onClick={() => setJfl(k)}>{x.src[k]}</Chip>)}</div>
      {jrn.rows.filter((r) => r.status === 'cancelled').length > 0 ? <div className="chips"><Chip on={showCancelled} onClick={() => setShowCancelled(!showCancelled)}>{showCancelled ? x.hideCancelled : x.showCancelled}</Chip></div> : null}
      {showCancelled ? <div className="list">{jrn.rows.filter((r) => r.status === 'cancelled').map((r) => <div className="item acct-entry" key={r.id}>
        <div className="cells"><span><b>{r.number || '—'}</b></span><span>{r.date}</span><span className="acct-desc">{r.desc || ''}</span><span className="chip2 c-unp">ملغي</span><span>{money(r.lines ? R2(r.lines.reduce((t2, l) => t2 + (Number(l.debit) || 0), 0)) : 0)}</span></div>
        <div className="acts"><button onClick={async () => { await S.update('journal', r.id, { status: '' }); }}>إرجاع</button></div>
      </div>)}</div> : null}
      {rows.length === 0 && <p className="empty">{x.noEntries}</p>}
      <div className="list">{rows.map((e) => <div className="item acct-entry" key={e.key}>
        <div className="cells">
          <span><b>{e.no || '—'}</b></span>
          <span>{e.date}</span>
          <span className="acct-desc">{e[ar ? 'ar' : 'en']}{e.customerId && custName(e.customerId) ? ' · ' + custName(e.customerId) : ''}</span>
          <span className="chip2">{x.src[e.source]}</span>
          <span>{money(e.debit)}</span>
        </div>
        <div className="acts">
          <button type="button" onClick={() => setOpenE(openE === e.key ? '' : e.key)}>{openE === e.key ? x.collapse : x.expand}</button>
          {e.manual ? <><button onClick={() => setEditJ({ ...e, desc: e.ar, lines: e.lines.map((l) => ({ account: l.account, debit: l.debit || '', credit: l.credit || '' })) })}>{x.edit}</button>
            <button onClick={async () => { const src = jrn.rows.find((r) => r.id === e.sourceId) || {}; const on = src.status !== 'cancelled'; if (!window.confirm(on ? 'إلغاء هذا القيد؟ يبقى رمزه محفوظًا ولا يُحتسب في الحسابات.' : 'إرجاع القيد ساريًا؟')) return; await S.update('journal', e.sourceId, { status: on ? 'cancelled' : '' }); }}>{e.status === 'cancelled' ? 'إرجاع' : 'إلغاء'}</button></> : null}
        </div>
        {openE === e.key && <Table ar={ar} head={[x.acct, x.debit, x.credit]}
          rows={e.lines.map((l) => [nameOf(l.account) + ' (' + l.account + ')', l.debit ? money(l.debit) : '—', l.credit ? money(l.credit) : '—'])}
          foot={[x.total, money(e.debit), money(e.credit)]} />}
      </div>)}</div>
      <p className="hint">{x.manualNote}</p>
    </section>;
  };

  // ---------- chart of accounts ----------
  const coaView = () => <section>
    <div className="toolbar"><button className="btn gold" onClick={() => setEditA({ type: 'expense', code: '' })}>+ {x.addAcct}</button></div>
    {acctMsg && <p className="hint">{acctMsg}</p>}
    {editA && <form className="form" onSubmit={async (e) => { e.preventDefault(); await saveAcct(); }}>
      <label>{x.code}<input value={editA.code} onChange={(e) => setEditA({ ...editA, code: e.target.value.replace(/\D/g, '').slice(0, 6) })} required /></label>
      <label>{x.acctName}<input value={editA.ar || ''} onChange={(e) => setEditA({ ...editA, ar: e.target.value })} required /></label>
      <label>{x.acctNameEn}<input value={editA.en || ''} onChange={(e) => setEditA({ ...editA, en: e.target.value })} /></label>
      <label>{x.acctType}<select value={editA.type} onChange={(e) => setEditA({ ...editA, type: e.target.value })}>{Object.keys(x.types).map((k) => <option key={k} value={k}>{x.types[k]}</option>)}</select></label>
      <div className="btns"><button className="btn gold" type="submit">{x.save}</button><button type="button" className="btn" onClick={() => setEditA(null)}>{x.cancel}</button></div>
    </form>}
    <Table ar={ar} head={[x.code, x.acct, x.type, x.debit, x.credit, x.bal, '']}
      rows={coa.map((a) => { const r = tb.rows.find((y) => y.code === a.code) || { debit: 0, credit: 0, bal: 0 }; return [a.code, a[ar ? 'ar' : 'en'] + (a.custom ? ' · ' + x.custom : ''), x.types[a.type], money(r.debit), money(r.credit), <span className={r.bal < 0 ? 'neg' : ''}>{money(r.bal)}</span>, a.custom ? <button type="button" className="lnk" onClick={() => { const raw = accts.rows.find((r) => String(r.code) === a.code) || {}; setEditA({ id: raw.id, code: a.code, ar: a.ar, en: a.en, type: a.type }); }}>{x.edit}</button> : null]; })} />
  </section>;

  // ---------- ledger ----------
  const led = () => {
    const g = ledger(entries, acct, { from, to });
    const rows = (from ? [[x.opening, '', '', '', '', money(g.opening)]] : []).concat(g.rows.map((r) => [r.date, r.no || '—', r[ar ? 'ar' : 'en'], r.debit ? money(r.debit) : '—', r.credit ? money(r.credit) : '—', money(r.balance)]));
    return <section>
      <div className="form acct-pick">
        <label>{x.acct}<select value={acct} onChange={(e) => setAcct(e.target.value)}>{coa.map((a) => <option key={a.code} value={a.code}>{a.code} · {a[ar ? 'ar' : 'en']}</option>)}</select></label>
        <label>{x.from}<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>{x.to}<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      {rows.length === 0 ? <p className="empty">{x.noRows}</p> : <Table ar={ar} cls={['', 'hide-sm', '', '', '', '']} head={[x.date, x.no, x.desc, x.debit, x.credit, x.bal]} rows={rows} foot={[x.closing, '', '', money(g.debit), money(g.credit), money(g.closing)]} />}
    </section>;
  };

  // ---------- trial balance ----------
  const tbView = () => <section>
    <Period x={x} from={from} to={to} setFrom={setFrom} setTo={setTo} />
    {tb.rows.length === 0 ? <p className="empty">{x.noRows}</p> : <Table ar={ar} cls={['hide-sm', '', 'mov', 'mov', '', '']} head={[x.code, x.acct, x.movD, x.movC, x.debit, x.credit]}
      rows={tb.rows.map((r) => [r.code, r[ar ? 'ar' : 'en'], money(r.debit), money(r.credit), r.bal > 0.005 ? money(r.bal) : '—', r.bal < -0.005 ? money(-r.bal) : '—'])}
      foot={[x.total, '', money(tb.totalDebit), money(tb.totalCredit), money(R2(tb.rows.reduce((s, r) => s + Math.max(0, r.bal), 0))), money(R2(tb.rows.reduce((s, r) => s + Math.max(0, -r.bal), 0)))]} />}
    <p className={'hint acct-ok' + (tb.balanced ? '' : ' bad')}>{tb.balanced ? '✓ ' + x.balanced : '✗ ' + x.notBalanced + ' — ' + x.diff + ': ' + money(tb.difference)}</p>
    <p className="hint">{x.tbNote}</p>
  </section>;

  // ---------- income statement ----------
  const isView = () => <section>
    <Period x={x} from={from} to={to} setFrom={setFrom} setTo={setTo} />
    <Table ar={ar} head={[x.desc, x.total]} rows={[
      [x.sales, money(is.sales)],
      [x.returns, '(' + money(is.returns) + ')'],
      [x.netRevenue, money(is.revenue)],
      [x.cogs, '(' + money(is.cogs) + ')'],
      [x.gross, money(is.gross)],
      ...is.others.map((r) => ['  ' + r[ar ? 'ar' : 'en'], '(' + money(r.amount) + ')']),
      [x.otherExp, '(' + money(is.otherTotal) + ')'],
    ]} foot={[x.netProfit, money(is.net)]} />
    <p className="hint">{x.vatExcluded}</p>
  </section>;

  // ---------- balance sheet ----------
  const bsView = () => <section>
    <div className="form acct-pick"><label>{x.asof}<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label></div>
    <h3>{x.assets}</h3>
    <Table ar={ar} head={[x.acct, x.total]} rows={bs.assets.map((r) => [r.code + ' · ' + r[ar ? 'ar' : 'en'], <span className={r.amount < 0 ? 'neg' : ''}>{money(r.amount)}</span>])} foot={[x.totAssets, money(bs.totalAssets)]} />
    <h3>{x.liabs}</h3>
    <Table ar={ar} head={[x.acct, x.total]} rows={bs.liabs.map((r) => [r.code + ' · ' + r[ar ? 'ar' : 'en'], <span className={r.amount < 0 ? 'neg' : ''}>{money(r.amount)}</span>])} foot={[x.totLiabs, money(bs.totalLiabs)]} />
    <h3>{x.equity}</h3>
    <Table ar={ar} head={[x.acct, x.total]} rows={[...bs.equity.map((r) => [r.code + ' · ' + r[ar ? 'ar' : 'en'], money(r.amount)]), [x.periodResult, money(bs.profit)]]} foot={[x.totEquity, money(bs.totalEquity)]} />
    <Table ar={ar} head={[x.desc, x.total]} rows={[[x.totAssets, money(bs.totalAssets)], [x.totLiabs, money(bs.totalLiabs)], [x.totEquity, money(bs.totalEquity)]]} foot={[x.totLiabEq, money(R2(bs.totalLiabs + bs.totalEquity))]} />
    <p className={'hint acct-ok' + (bs.balanced ? '' : ' bad')}>{bs.balanced ? '✓ ' + x.eqOk : '✗ ' + x.diff + ': ' + money(bs.diff)}</p>
  </section>;

  // ---------- VAT ----------
  const vatView = () => <section>
    <Period x={x} from={from} to={to} setFrom={setFrom} setTo={setTo} />
    {vat.rows.length === 0 ? <p className="empty">{x.noVat}</p> : <Table ar={ar} head={[x.month, x.outputVat, x.inputVat, x.netVat]}
      rows={vat.rows.map((r) => [r.month, money(r.output), money(r.input), money(r.net)])}
      foot={[x.total, money(vat.output), money(vat.input), money(vat.net)]} />}
    <p className="hint">{x.vatNote}</p>
  </section>;

  // ---------- settings ----------
  const setViewSettings = () => <section>
    <h3>{x.vatCatsTitle}</h3>
    <p className="hint">{x.vatCatsNote}</p>
    <Table ar={ar} head={[x.acctName, x.pct, '']}
      rows={(vatDraft || []).map((c, i) => [
        <input value={c.ar || ''} onChange={(e) => setVatDraft(vatDraft.map((y, j) => (j === i ? { ...y, ar: e.target.value } : y)))} />,
        <input type="number" step="any" value={c.pct ?? ''} onChange={(e) => setVatDraft(vatDraft.map((y, j) => (j === i ? { ...y, pct: e.target.value } : y)))} style={{ maxWidth: 90 }} />,
        <button type="button" className="lnk" onClick={() => setVatDraft(vatDraft.filter((_, j) => j !== i))}>{x.del}</button>,
      ])} />
    <div className="chips"><Chip onClick={() => setVatDraft([...(vatDraft || []), { ar: '', en: '', pct: 14 }])}>{x.addCat}</Chip></div>
    <h3>{x.mapTitle}</h3>
    <p className="hint">{x.mapNote}</p>
    <p className="hint">{x.mapFrozenNote}</p>
    {draftMissing.length > 0 && <p className="err">{x.mapBroken(draftMissing.map((k) => { const l = MAP_LABELS.find((m) => m[0] === k); return l ? (ar ? l[1] : l[2]) : k; }).join(ar ? '، ' : ', '))}</p>}
    <Table ar={ar} head={[x.acct, x.acct]}
      rows={MAP_LABELS.map(([k, a, e]) => [ar ? a : e, <select value={(mapDraft || {})[k] || ''} onChange={(ev) => setMapDraft({ ...(mapDraft || {}), [k]: ev.target.value })}>{(mapDraft || {})[k] && !coa.some((acc) => acc.code === mapDraft[k]) ? <option value={mapDraft[k]}>{mapDraft[k]} — {x.mapMissingCode}</option> : null}{coa.map((acc) => <option key={acc.code} value={acc.code}>{acc.code} · {acc[ar ? 'ar' : 'en']}</option>)}</select>])} />
    <h3>{x.typeTitle}</h3>
    <p className="hint">{x.typeNote}</p>
    <div className="btns"><button type="button" className="btn gold" onClick={async () => {
      const next = mapOf(mapDraft);
      const cur = mapOf(setRow.accMap);
      const changed = Object.keys(next).some((k) => String(next[k]) !== String(cur[k]));
      const v = {
        vatCats: (vatDraft || []).filter((c) => String(c.ar || '').trim()).map((c) => ({ ar: String(c.ar).trim().slice(0, 60), en: String(c.en || c.ar).trim().slice(0, 60), pct: Number(c.pct) || 0 })),
        accMap: next,
      };
      // A changed mapping is captured with the moment it took effect. Entries created
      // before that moment keep the accounts they were posted with.
      if (changed) {
        const hist = Array.isArray(setRow.accMapHistory) ? setRow.accMapHistory.slice() : [];
        if (!hist.length) hist.push({ at: Number(setRow.createdAt) || Date.now(), map: cur });
        hist.push({ at: Date.now(), map: next });
        v.accMapHistory = hist;
      }
      if (sets.rows[0]) await S.update('settings', sets.rows[0].id, v); else await S.add('settings', v);
      setSetMsg(x.saved);
    }}>{x.save}</button>{setMsg && <span className="hint">{setMsg}</span>}</div>
  </section>;

  // ---------- expenses ----------
  const expView = () => <section>
    <div className="toolbar"><button className="btn gold" onClick={() => setEditE({ date: today(), account: ACC.OTHER, vatPct: 14, method: 'cash', amount: '' })}>+ {x.addExp}</button></div>
    {editE && <form className="form" onSubmit={async (e) => {
      e.preventDefault();
      if (!(Number(editE.amount) > 0)) return;
      const v = { ...editE, amount: R2(editE.amount), vatPct: Number(editE.vatPct) || 0 };
      if (!editE.id) {
        const act = v.activity || 'T';
        const year = yearOf(v.date);
        const n = await S.allocCounter(counterKey('expense', act, year));
        v.number = formatCode('expense', act, year, n);
        v.activity = act;
      }
      delete v.id;
      if (editE.id) await S.update('expenses', editE.id, v); else await S.add('expenses', v);
      setEditE(null);
    }}>
      <label>{x.activity}<select value={editE.activity || 'T'} onChange={(e) => setEditE({ ...editE, activity: e.target.value })}>{ACTS.map((k) => <option key={k} value={k}>{ACT[k].ar}</option>)}</select></label>
      <label>{x.date}<input type="date" value={editE.date} onChange={(e) => setEditE({ ...editE, date: e.target.value })} required /></label>
      <label>{x.expAcct}<select value={editE.account} onChange={(e) => setEditE({ ...editE, account: e.target.value })}>{EXPENSE_ACCOUNTS.map((c) => <option key={c} value={c}>{c} · {nameOf(c)}</option>)}</select></label>
      <label>{x.notes}<input value={editE.desc || ''} onChange={(e) => setEditE({ ...editE, desc: e.target.value })} /></label>
      <label>{x.amount}<input type="number" step="any" value={editE.amount} onChange={(e) => setEditE({ ...editE, amount: e.target.value })} required /></label>
      <label>{x.vatPct}<input type="number" step="any" value={editE.vatPct} onChange={(e) => setEditE({ ...editE, vatPct: e.target.value })} /></label>
      <label>{x.method}<select value={editE.method} onChange={(e) => setEditE({ ...editE, method: e.target.value })}>{Object.keys(x.methods).map((k) => <option key={k} value={k}>{x.methods[k]}</option>)}</select></label>
      <p className="sum">{x.total}: <b>{money(R2(Number(editE.amount || 0) * (1 + (Number(editE.vatPct) || 0) / 100)))} {t.a.egp}</b></p>
      <div className="btns"><button className="btn gold" type="submit">{x.save}</button><button type="button" className="btn" onClick={() => setEditE(null)}>{x.cancel}</button></div>
    </form>}
    {exps.rows.length === 0 && !editE && <p className="empty">{x.noExp}</p>}
    <div className="list">{[...exps.rows].sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).map((r) => <div className="item" key={r.id}>
      <div className="cells"><span><b>{r.number || '—'}</b>{r.status === 'cancelled' ? <span className="chip2 c-unp"> ملغي</span> : null}</span><span>{r.date}</span><span>{nameOf(r.account)}</span><span>{r.desc || '—'}</span><span><b>{money(r.amount)}</b> · {x.vatPct.replace(' %', '')} {r.vatPct || 0}%</span><span>{x.methods[r.method] || ''}</span></div>
      <div className="acts"><button onClick={() => setEditE(r)}>{x.edit}</button><button onClick={async () => { const on = r.status !== 'cancelled'; if (!window.confirm(on ? 'إلغاء هذا المصروف؟ يبقى رمزه محفوظًا ولا يُحتسب في الحسابات.' : 'إرجاع المصروف ساريًا؟')) return; await S.update('expenses', r.id, { status: on ? 'cancelled' : '' }); }}>{r.status === 'cancelled' ? 'إرجاع' : 'إلغاء'}</button></div>
    </div>)}</div>
    <p className="hint">{x.expNote}</p>
  </section>;

  return <section className="acct">
    {nav}
    {mapMissing.length > 0 && view !== 'set' && <p className="err">{x.mapBroken(mapMissing.map((k) => { const l = MAP_LABELS.find((m) => m[0] === k); return l ? (ar ? l[1] : l[2]) : k; }).join(ar ? '، ' : ', '))}</p>}
    {view === 'over' && over()}
    {view === 'journal' && journal()}
    {view === 'coa' && coaView()}
    {view === 'led' && led()}
    {view === 'tb' && tbView()}
    {view === 'is' && isView()}
    {view === 'bs' && bsView()}
    {view === 'vat' && vatView()}
    {view === 'exp' && expView()}
    {view === 'set' && setViewSettings()}
  </section>;
    }
