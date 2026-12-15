// Permanent document codes.
//
// Every document gets a code that never changes and is never reused:
//   QT-C-2026-0001  quote · INV-C-2026-0001 invoice · CN-C-2026-0001 credit note
//   RCP-C-2026-0001 payment · EXP-C-2026-0001 expense · JV-C-2026-0001 manual entry
// Customers: CL-0001 · Suppliers: SP-0001
//
// The sequence comes from a stored counter per document type, activity and year -
// never from counting the documents themselves - so a cancelled document keeps its
// number and the next document still takes the next number. Nothing here talks to
// the database: the caller passes the counters and stores what comes back.
export const TYPES = { quote: 'QT', invoice: 'INV', credit: 'CN', payment: 'RCP', expense: 'EXP', manual: 'JV' };

// The activities a document can belong to. The letter is part of the code.
export const ACTS = ['C', 'F', 'T', 'X'];
export const ACT = {
  C: { ar: 'كيماويات', en: 'Chemicals' },
  F: { ar: 'أسمدة', en: 'Fertilizers' },
  T: { ar: 'تجارة ومقاولات', en: 'Trade and contracting' },
  X: { ar: 'تصدير', en: 'Export' },
};

// A first guess at the activity of a line, from the product's own name. It is only a
// default for the form: the document always carries the activity the owner picked.
const RULES = {
  F: [/سماد|أسمدة|نيترو|فوسفات|بوتاس|يوريا|urea|fertil/i],
  C: [/حمض|كبريتات|صودا|كلور|فلورو|سلفونيك|كيماو|منظف|مبيد|تطهير|مطهر|نحاس|حديدوز/i],
};

export function actOfName(name) {
  const s = String(name || '');
  if (RULES.F.some((r) => r.test(s))) return 'F';
  if (RULES.C.some((r) => r.test(s))) return 'C';
  return 'T';
}

// The activities the lines point at. One activity means the form can default to it;
// more than one means the owner has to choose before the document is saved.
export function actsOfItems(items) {
  const set = new Set((Array.isArray(items) ? items : []).map((i) => actOfName(i && i.name)));
  return [...set];
}

export const pad4 = (n) => String(Math.max(1, Number(n) || 1)).padStart(4, '0');
export const yearOf = (date) => String(date || '').slice(0, 4) || String(new Date().getFullYear());
export const counterKey = (type, act, year) => `${TYPES[type] || type}-${act}-${year}`;
export const formatCode = (type, act, year, n) => `${TYPES[type] || type}-${act}-${year}-${pad4(n)}`;

// Take the next number for one type/activity/year. Pure: it returns the code and the
// counters to store, so the caller can persist them in one write.
export function takeNumber(counters, type, act, year) {
  const key = counterKey(type, act, year);
  const n = (Number((counters || {})[key]) || 0) + 1;
  return { code: formatCode(type, act, year, n), key, n, counters: { ...(counters || {}), [key]: n } };
}

export const custCode = (n) => 'CL-' + pad4(n);
export const suppCode = (n) => 'SP-' + pad4(n);

// ---------- the reference chain ----------
// An invoice remembers the quote it came from; a credit note and a payment remember
// the invoice they belong to.
export const quoteOf = (doc) => (doc && doc.quoteId) || '';
export const invoiceOf = (doc) => (doc && doc.docId) || '';
export const documentsFrom = (docs, id) => (Array.isArray(docs) ? docs : []).filter((d) => d && (d.quoteId === id || d.docId === id));
export const paymentsOf = (pays, id) => (Array.isArray(pays) ? pays : []).filter((p) => p && (p.docId === id || (Array.isArray(p.alloc) && p.alloc.some((a) => a && a.docId === id))));

export function chainOf(id, docs, pays) {
  const out = documentsFrom(docs, id);
  return {
    invoices: out.filter((d) => d.type === 'invoice'),
    credits: out.filter((d) => d.type === 'credit'),
    payments: paymentsOf(pays, id),
  };
}

// A document keeps its code when it is cancelled: cancellation is a state, not a
// removal, so the numbering never shows a hole.
export const isCancelled = (d) => !!(d && d.status === 'cancelled');
