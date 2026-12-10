// Where a Square Online registration keeps an email address, best first:
//   1. an "Email" question on the event form (the attendee's own address)
//   2. the order's fulfillment recipient
//   3. the Square customer linked to the order
//   4. the buyer email on the order's payment (Square Online checkouts often keep it only there)
// fields: [label, value] pairs from the line item. Returns { email, from } so the build log can count
// where addresses came from without printing them.
const ok = s => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(s || '').trim());

export function pickEmail(fields, recipient = {}, customer = {}, payment = {}) {
  const f = (fields || []).find(([l, v]) => /e-?mail/i.test(l) && ok(v));
  if (f) return { email: f[1].trim(), from: 'form' };
  if (ok(recipient.email_address)) return { email: recipient.email_address.trim(), from: 'recipient' };
  if (ok(customer.email_address)) return { email: customer.email_address.trim(), from: 'customer' };
  if (ok(payment.buyer_email_address)) return { email: payment.buyer_email_address.trim(), from: 'payment' };
  return { email: '', from: 'none' };
}
