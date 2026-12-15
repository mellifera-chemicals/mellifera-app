// Customer records are never deleted.
//
// A customer who leaves, is deactivated, or closes their own account becomes
// archived: the record stays in the database, stays openable in the admin, and every
// document, payment and journal line keeps pointing at it. Archiving only changes the
// record's own flag, never the records around it.
export const isArchived = (c) => !!(c && c.archived);

export const activeOnly = (list) => (Array.isArray(list) ? list : []).filter((c) => !isArchived(c));

export const archivedOnly = (list) => (Array.isArray(list) ? list : []).filter(isArchived);

export function archive(c, when) {
  return { ...(c || {}), archived: true, archivedAt: Number(when) || Date.now() };
}

export function restore(c) {
  const next = { ...(c || {}), archived: false };
  delete next.archivedAt;
  return next;
}

// What an archived customer's file is built from: the documents, payments and
// journal lines still carry the customer id, so nothing has to be rebuilt.
export const customerDocs = (docs, id) => (Array.isArray(docs) ? docs : []).filter((d) => d && d.customerId === id);

export const customerPayments = (pays, id) => (Array.isArray(pays) ? pays : []).filter((p) => p && p.customerId === id);
