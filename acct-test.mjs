// Scenario tests for accounting.js — run with: node acct-test.mjs
import { buildJournal, trialBalance, incomeStatement, balanceSheet, vatReport, ledger, ACC, R2, checkManual, chart, COA, DEFAULT_MAP, sanitizeMap, renameInMap } from './accounting.js';
import { writeFileSync } from 'node:fs';

const ok = (a, b) => Math.abs(R2(a) - R2(b)) < 0.005;
const f = (v) => R2(v).toFixed(2);
let pass = 0, fail = 0;
const results = [];
const cust = { id: 'c1', name: 'شركة النيل' };

function run(name, records, expect) {
  const entries = buildJournal(records);
  const tb = trialBalance(entries);
  const is = incomeStatement(entries);
  const bs = balanceSheet(entries, { to: '2026-12-31' });
  const vat = vatReport(entries);
  const m = new Map();
  for (const e of entries) for (const l of e.lines) { const r = m.get(l.account) || 0; m.set(l.account, R2(r + l.debit - l.credit)); }
  const bal = (c) => m.get(c) || 0;
  const checks = [];
  const chk = (label, got, want) => { const good = ok(got, want); checks.push({ label, got: R2(got), want: R2(want), good }); };
  if (expect.ar !== undefined) chk('رصيد العملاء', bal(ACC.AR), expect.ar);
  if (expect.cash !== undefined) chk('الصندوق', bal(ACC.CASH), expect.cash);
  if (expect.bank !== undefined) chk('البنك', bal(ACC.BANK), expect.bank);
  if (expect.revenue !== undefined) chk('صافي الإيرادات', is.revenue, expect.revenue);
  if (expect.profit !== undefined) chk('صافي الربح', is.net, expect.profit);
  if (expect.vatOut !== undefined) chk('ض.ق.م مستحقة', vat.output, expect.vatOut);
  if (expect.vatIn !== undefined) chk('ض.ق.م مشتريات', vat.input, expect.vatIn);
  if (expect.adv !== undefined) chk('دفعات مقدمة', -bal(ACC.ADV), expect.adv);
  chk('ميزان المراجعة متوازن', tb.balanced ? 1 : 0, 1);
  chk('الميزانية متوازنة', bs.balanced ? 1 : 0, 1);
  chk('كل قيد متوازن', entries.every((e) => e.ok) ? 1 : 0, 1);
  if (expect.total !== undefined) chk('إجمالي المدين', tb.totalDebit, expect.total);
  const good = checks.every((c) => c.good);
  if (good) pass++; else fail++;
  results.push({ name, entries, checks, good, tb, is, bs, vat, bal });
  return { entries, tb, is, bs, vat, bal };
}

const inv = (o) => ({ id: 'd' + Math.random().toString(36).slice(2, 7), type: 'invoice', date: '2026-12-01', vat: 14, customerId: 'c1', number: 'INV-0001', ...o });
const pay = (o) => ({ id: 'p' + Math.random().toString(36).slice(2, 7), date: '2026-12-05', method: 'cash', customerId: 'c1', ...o });

// 1 فاتورة بضريبة
run('فاتورة بضريبة 14%', { docs: [inv({ id: 'i1', number: 'INV-0001', items: [{ name: 'كبريتات نحاس', qty: 10, price: 1000 }] })] },
  { ar: 11400, revenue: 10000, profit: 10000, vatOut: 1400, total: 11400 });

// 2 فاتورة بدون ضريبة
run('فاتورة بدون ضريبة', { docs: [inv({ id: 'i2', number: 'INV-0001', vat: 0, items: [{ name: 'ملح صناعي', qty: 5, price: 1000 }] })] },
  { ar: 5000, revenue: 5000, profit: 5000, vatOut: 0, total: 5000 });

// 3 دفعة جزئية
run('فاتورة 11,400 ودفعة جزئية 4,000', {
  docs: [inv({ id: 'i3', number: 'INV-0001', items: [{ name: 'كبريتات نحاس', qty: 10, price: 1000 }] })],
  payments: [pay({ id: 'p3', amount: 4000, alloc: [{ docId: 'i3', number: 'INV-0001', amount: 4000 }] })],
}, { ar: 7400, cash: 4000, revenue: 10000, profit: 10000, vatOut: 1400 });

// 4 دفعة كاملة
run('فاتورة 11,400 ودفعة كاملة', {
  docs: [inv({ id: 'i4', number: 'INV-0001', items: [{ name: 'كبريتات نحاس', qty: 10, price: 1000 }] })],
  payments: [pay({ id: 'p4', amount: 11400, alloc: [{ docId: 'i4', number: 'INV-0001', amount: 11400 }] })],
}, { ar: 0, cash: 11400, revenue: 10000, profit: 10000, vatOut: 1400 });

// 5 مرتجع (إشعار دائن) على فاتورة مسددة
run('مرتجع 2,000 + ضريبة على فاتورة 11,400', {
  docs: [inv({ id: 'i5', number: 'INV-0001', items: [{ name: 'كبريتات نحاس', qty: 10, price: 1000 }] }),
    { id: 'cn1', type: 'credit', date: '2026-12-08', vat: 14, customerId: 'c1', number: 'CN-0001', items: [{ name: 'مرتجع كبريتات نحاس', qty: 2, price: 1000 }] }],
}, { ar: 9120, revenue: 8000, profit: 8000, vatOut: 1120 });

// 5b إلغاء فاتورة بعد التحصيل
run('إلغاء فاتورة بعد تحصيلها', {
  docs: [inv({ id: 'i6', number: 'INV-0001', status: 'cancelled', items: [{ name: 'كبريتات نحاس', qty: 10, price: 1000 }] })],
  payments: [pay({ id: 'p6', amount: 11400, alloc: [{ docId: 'i6', number: 'INV-0001', amount: 11400 }] })],
}, { ar: 0, cash: 11400, revenue: 0, profit: 0, vatOut: 0, adv: 11400 });

// 6 عميل يدفع على مرتين
run('عميل يدفع على مرتين (5,000 + 6,400)', {
  docs: [inv({ id: 'i7', number: 'INV-0001', items: [{ name: 'كبريتات نحاس', qty: 10, price: 1000 }] })],
  payments: [pay({ id: 'p7a', date: '2026-12-05', amount: 5000, alloc: [{ docId: 'i7', number: 'INV-0001', amount: 5000 }] }),
    pay({ id: 'p7b', date: '2026-12-20', method: 'bank', amount: 6400, alloc: [{ docId: 'i7', number: 'INV-0001', amount: 6400 }] })],
}, { ar: 0, cash: 5000, bank: 6400, revenue: 10000, profit: 10000, vatOut: 1400 });

// 7 مصروف بضريبة
run('مصروف إيجار 3,000 + ضريبة 14% نقدًا', {
  expenses: [{ id: 'e1', date: '2026-12-03', account: '5104', desc: 'إيجار المكتب', amount: 3000, vatPct: 14, method: 'cash' }],
}, { cash: -3420, profit: -3000, vatIn: 420, vatOut: 0 });

// 8 فاتورة مختلطة: عميل يدفع أكثر من الفاتورة (دفعة مقدمة)
run('دفعة 5,000 على فاتورة 3,420 (زيادة دفعة مقدمة)', {
  docs: [inv({ id: 'i9', number: 'INV-0001', items: [{ name: 'صودا كاوية', qty: 3, price: 1000 }] })],
  payments: [pay({ id: 'p9', amount: 5000, alloc: [{ docId: 'i9', number: 'INV-0001', amount: 3420 }] })],
}, { ar: 0, cash: 5000, adv: 1580, revenue: 3000, profit: 3000 });

// 9 فاتورة بقيمة 0 أو بند ناقص — لا تُرحّل ولا تكسر الميزان
run('فاتورة بلا بنود (0 ج.م)', { docs: [inv({ id: 'i10', number: 'INV-0001', items: [] })] }, { ar: 0, revenue: 0, profit: 0 });

// 10 قيد يدوي: رأس مال افتتاحي
run('قيد افتتاحي: رأس مال 50,000 نقدية', {
  journal: [{ id: 'j1', date: '2026-12-01', desc: 'رأس المال الافتتاحي', lines: [{ account: ACC.CASH, debit: 50000 }, { account: ACC.CAPITAL, credit: 50000 }] }],
}, { cash: 50000, profit: 0 });

// 11 فاتورة بضريبة 5% (سماد)
run('فاتورة سماد بضريبة 5%', { docs: [inv({ id: 'i11', number: 'INV-0001', vat: 5, items: [{ name: 'سماد', qty: 100, price: 100 }] })] },
  { ar: 10500, revenue: 10000, vatOut: 500, profit: 10000 });

// 12 سيناريو مركب: كل شيء معًا
const full = run('السيناريو الكامل (فاتورتان + مرتجع + دفعتان + مصروف)', {
  docs: [inv({ id: 'f1', number: 'INV-0001', date: '2026-12-02', items: [{ name: 'كبريتات نحاس', qty: 10, price: 1000 }] }),
    inv({ id: 'f2', number: 'INV-0002', date: '2026-12-10', vat: 5, items: [{ name: 'سماد', qty: 100, price: 100 }] }),
    { id: 'fc1', type: 'credit', date: '2026-12-12', vat: 14, customerId: 'c1', number: 'CN-0001', items: [{ name: 'مرتجع', qty: 1, price: 1000 }] }],
  payments: [pay({ id: 'fp1', date: '2026-12-06', amount: 6000, alloc: [{ docId: 'f1', number: 'INV-0001', amount: 6000 }] }),
    pay({ id: 'fp2', date: '2026-12-20', method: 'transfer', amount: 4000, alloc: [{ docId: 'f1', number: 'INV-0001', amount: 4000 }, { docId: 'f2', number: 'INV-0002', amount: 0 }] })],
  expenses: [{ id: 'fe1', date: '2026-12-15', account: '5102', desc: 'نقل', amount: 1000, vatPct: 14, method: 'cash' }],
}, { ar: 10760, cash: 4860, bank: 4000, revenue: 19000, profit: 18000 });

// 14 بداية الدفاتر: ١ نوفمبر ٢٠٢٦
run('بداية الدفاتر ١ نوفمبر: فاتورة أكتوبر مستبعدة', {
  accStart: '2026-11-01',
  docs: [inv({ id: 's1', number: 'INV-0000', date: '2026-10-15', items: [{ name: 'شحنة أكتوبر', qty: 10, price: 1000 }] }),
    inv({ id: 's2', number: 'INV-0001', date: '2026-11-02', items: [{ name: 'شحنة نوفمبر', qty: 5, price: 1000 }] })],
  payments: [pay({ id: 'sp1', date: '2026-10-20', amount: 5000, alloc: [{ docId: 's1', number: 'INV-0000', amount: 5000 }] })],
}, { ar: 5700, cash: 0, revenue: 5000, profit: 5000, vatOut: 700 });

// 15 ربط الحسابات يشير إلى حساب غير موجود: يرجع إلى الافتراضي ولا يختفي أي رصيد
{
  const custom = [{ code: '4110', ar: 'إيرادات إضافية', en: 'Extra revenue', type: 'revenue' }];
  const bad = { ...DEFAULT_MAP, sales: '9999' };
  const safe = sanitizeMap(bad, chart(custom).map((a) => a.code));
  const records = { docs: [inv({ id: 'g1', number: 'INV-0001', items: [{ name: 'كبريتات نحاس', qty: 10, price: 1000 }] })] };
  const entries = buildJournal({ ...records, map: safe.map });
  const tb = trialBalance(entries, {}, custom);
  const is = incomeStatement(entries, {}, custom, safe.map);
  const bs = balanceSheet(entries, { to: '2026-12-31' }, custom, safe.map);
  const checks = [];
  const chk = (label, got, want) => { const good = ok(got, want); checks.push({ label, got: R2(got), want: R2(want), good }); };
  chk('عدد البنود المرتدة إلى الافتراضي', safe.missing.length, 1);
  chk('حساب المبيعات الافتراضي مستخدم', safe.map.sales === DEFAULT_MAP.sales ? 1 : 0, 1);
  chk('إجمالي الأصول لم ينقص', bs.totalAssets, 11400);
  chk('صافي الإيرادات لم ينقص', is.revenue, 10000);
  chk('الميزانية متوازنة', bs.balanced ? 1 : 0, 1);
  const good = checks.every((c) => c.good);
  if (good) pass++; else fail++;
  results.push({ name: 'ربط إلى حساب غير موجود: يرجع للافتراضي ولا يختفي رصيد', entries, checks, good, tb, is, bs, vat: vatReport(entries, {}, safe.map), bal: () => 0 });
}

// 16 تغيير رمز حساب مخصص: الربط يتبعه ولا يختفي الرصيد
{
  const c1 = [{ code: '4110', ar: 'إيرادات إضافية', en: 'Extra revenue', type: 'revenue' }];
  const c2 = [{ code: '4115', ar: 'إيرادات إضافية', en: 'Extra revenue', type: 'revenue' }];
  const before = { ...DEFAULT_MAP, sales: '4110' };
  const records = { docs: [inv({ id: 'g2', number: 'INV-0001', items: [{ name: 'كبريتات نحاس', qty: 10, price: 1000 }] })] };
  const e1 = buildJournal({ ...records, map: before });
  const bs1 = balanceSheet(e1, { to: '2026-12-31' }, c1, before);
  const after = renameInMap(before, '4110', '4115');
  const e2 = buildJournal({ ...records, map: after });
  const bs2 = balanceSheet(e2, { to: '2026-12-31' }, c2, after);
  const safe2 = sanitizeMap(after, chart(c2).map((a) => a.code));
  const tb = trialBalance(e2, {}, c2);
  const is = incomeStatement(e2, {}, c2, after);
  const checks = [];
  const chk = (label, got, want) => { const good = ok(got, want); checks.push({ label, got: R2(got), want: R2(want), good }); };
  chk('الربط تبع الرمز الجديد', after.sales === '4115' ? 1 : 0, 1);
  chk('عدد المراجع المفقودة بعد التغيير', safe2.missing.length, 0);
  chk('إجمالي الأصول قبل تغيير الرمز', bs1.totalAssets, 11400);
  chk('إجمالي الأصول بعد تغيير الرمز', bs2.totalAssets, 11400);
  chk('صافي الإيرادات بعد تغيير الرمز', is.revenue, 10000);
  const good = checks.every((c) => c.good);
  if (good) pass++; else fail++;
  results.push({ name: 'تغيير رمز حساب مخصص: الربط يتبعه ولا يختفي رصيد', entries: e2, checks, good, tb, is, bs: bs2, vat: vatReport(e2, {}, after), bal: () => 0 });
}

// ---------- print ----------
const fmtLines = (e) => e.lines.map((l) => `${l.debit ? 'مدين ' + l.account + ' ' + f(l.debit) : 'دائن ' + l.account + ' ' + f(l.credit)}`).join(' / ');
for (const r of results) {
  console.log('\n### ' + r.name + (r.good ? '  ✅' : '  ❌'));
  for (const e of r.entries) console.log(`  قيد ${e.no || ''} ${e.date} [${e.source}] ${e.ar}: ${fmtLines(e)}  (مدين ${f(e.debit)} = دائن ${f(e.credit)})`);
  for (const c of r.checks) console.log(`   ${c.good ? '✔' : '✘'} ${c.label}: ${f(c.got)} (متوقع ${f(c.want)})`);
  console.log(`   ميزان المراجعة: مدين ${f(r.tb.totalDebit)} / دائن ${f(r.tb.totalCredit)} · قائمة الدخل: صافي ${f(r.is.net)} · الميزانية: أصول ${f(r.bs.totalAssets)} = التزامات ${f(r.bs.totalLiabs)} + حقوق ${f(r.bs.totalEquity)} · فرق ${f(r.bs.diff)}`);
}
console.log(`\n==== ${pass} نجحت / ${fail} فشلت من ${results.length} سيناريو ====`);

// ledger + manual validation smoke tests
const L = ledger(full.entries, ACC.AR);
console.log('دفتر أستاذ العملاء: افتتاحي', f(L.opening), 'حركة مدين', f(L.debit), 'دائن', f(L.credit), 'ختامي', f(L.closing));
console.log('قيد غير متوازن مرفوض:', checkManual({ date: '2026-12-01', lines: [{ account: ACC.CASH, debit: 100 }, { account: ACC.CAPITAL, credit: 90 }] }, chart()).ok === false);
console.log('قيد متوازن مقبول:', checkManual({ date: '2026-12-01', lines: [{ account: ACC.CASH, debit: 100 }, { account: ACC.CAPITAL, credit: 100 }] }, chart()).ok === true);
writeFileSync('/tmp/acct-results.json', JSON.stringify({
  pass, fail,
  rows: results.map((r) => ({
    name: r.name, good: r.good,
    entries: r.entries.map((e) => ({ no: e.no, date: e.date, source: e.source, ar: e.ar, debit: e.debit, credit: e.credit, lines: e.lines.map((l) => ({ account: l.account, name: (COA.find((a) => a.code === l.account) || {}).ar || l.account, debit: l.debit, credit: l.credit })) })),
    checks: r.checks,
    tb: { debit: r.tb.totalDebit, credit: r.tb.totalCredit, balanced: r.tb.balanced },
    is: { revenue: r.is.revenue, net: r.is.net },
    bs: { assets: r.bs.totalAssets, liabs: r.bs.totalLiabs, equity: r.bs.totalEquity, balanced: r.bs.balanced },
  })),
}));
process.exit(fail ? 1 : 0);
