import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './fixtures.mjs';

const SP = ['Received', 'Company', 'Contact', 'Email', 'Phone', 'Luncheon', 'Event ID', 'Status', 'Amount', 'Logo', 'Notes', 'Thanked'];
const C = Object.fromEntries(SP.map((h, i) => [h, i]));
const row = (company, contact, email, status, lunch = 'December 2026 Luncheon') => { const r = SP.map(() => ''); Object.assign(r, { [C.Company]: company, [C.Contact]: contact, [C.Email]: email, [C.Status]: status, [C.Luncheon]: lunch }); return r; };

test('sponsor thank-you drafts: one per Paid sponsor with an email, then marked Thanked', () => {
  const w = load({ Sponsors: [SP, row('Ray Engineering', 'Pat Ray', 'pat@ray.com', 'Paid'), row('Maybe Inc', 'Al', 'al@x.com', 'Confirmed'),
    row('Done Co', 'Di', 'di@x.com', 'Thanked'), row('No Mail LLC', 'Ned', '', 'Paid'), row("'=Odd Co", 'Bo Lee', 'bo@odd.com', 'Paid', '')] });
  w.gs.spThankDrafts();
  assert.equal(w.log.drafts.length, 2);
  const [d1, d2] = w.log.drafts;
  assert.equal(d1.to, 'pat@ray.com');
  assert.match(d1.subject, /Thank you/);
  assert.match(d1.body, /^Hi Pat,/);
  assert.match(d1.body, /Ray Engineering[\s\S]*December 2026 Luncheon/);
  assert.match(d1.body, /Randall Rice, PE/);
  assert.match(d2.body, /=Odd Co/); assert.doesNotMatch(d2.body, /'=Odd/);
  assert.doesNotMatch(d2.body, /\{\{/, 'no placeholders left when the luncheon is blank');
  const v = w.ss.getSheetByName('Sponsors').rows;
  assert.equal(v[1][C.Status], 'Thanked');
  assert.equal(Object.prototype.toString.call(v[1][C.Thanked]), '[object Date]');
  assert.equal(v[2][C.Status], 'Confirmed');
  assert.equal(v[4][C.Status], 'Paid', 'no email: left for the chair');
  assert.match(w.log.alerts.at(-1), /2 thank-you draft[\s\S]*No Mail LLC/);
  w.gs.spThankDrafts();
  assert.equal(w.log.drafts.length, 2, 'running again makes nothing new');
});

test('sponsor thank-you: a clear message when there is no Sponsors tab or nothing Paid; No cancels', () => {
  const w = load({});
  w.gs.spThankDrafts();
  assert.match(w.log.alerts.at(-1), /Sponsors tab/);
  const x = load({ Sponsors: [SP, row('Maybe Inc', 'Al', 'al@x.com', 'Confirmed')] });
  x.gs.spThankDrafts();
  assert.match(x.log.alerts.at(-1), /No sponsors marked Paid/);
  const y = load({ Sponsors: [SP, row('Ray Engineering', 'Pat Ray', 'pat@ray.com', 'Paid')] }, { answer: 'NO' });
  y.gs.spThankDrafts();
  assert.equal(y.log.drafts.length, 0);
  assert.equal(y.ss.getSheetByName('Sponsors').rows[1][C.Status], 'Paid');
});
