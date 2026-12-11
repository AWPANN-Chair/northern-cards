import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeSpreadsheet, makeServices, loadGs } from './fakes.mjs';

const HEAD = ['Email', 'Name', 'Organization', 'Status', 'Joined', 'Left', 'Source', 'Requested', 'Token'];
const C = Object.fromEntries(HEAD.map((h, i) => [h, i]));
function world(tabs = {}, opts = {}) {
  const ss = new FakeSpreadsheet(tabs);
  const s = makeServices(ss, opts);
  const gs = loadGs(['checkin.gs'], s.g);
  const post = b => JSON.parse(gs.doPost({ postData: { contents: JSON.stringify(b) } }).s);
  const rows = () => ss.getSheetByName('Listserv').rows;
  const tokenIn = m => (m.body.match(/[?&](?:confirm|bye)=([a-f0-9]{32})/) || [])[1];
  return { ss, gs, log: s.log, opts, post, rows, tokenIn };
}
const ago = min => new Date(Date.now() - min * 60000);

test('join: pending row + confirmation email; confirming the link subscribes', () => {
  const w = world();
  assert.deepEqual(w.post({ op: 'ls-join', name: 'Ann Lee', email: ' Ann@Example.COM ', org: 'City of Reno' }), { ok: true });
  assert.deepEqual(w.rows()[0], HEAD);
  const r = w.rows()[1];
  assert.equal(r[C.Email], 'ann@example.com');
  assert.equal(r[C.Name], 'Ann Lee'); assert.equal(r[C.Organization], 'City of Reno');
  assert.equal(r[C.Status], 'Pending'); assert.equal(r[C.Source], 'web');
  assert.equal(w.log.sent.length, 1);
  const m = w.log.sent[0];
  assert.equal(m.to, 'ann@example.com');
  assert.match(m.subject, /Confirm: join/);
  const t = w.tokenIn(m);
  assert.ok(t, 'link with token');
  assert.match(m.body, /https:\/\/awpann-chair\.github\.io\/northern-cards\/join\/\?confirm=/);
  assert.match(m.htmlBody, /Yes, add me to the listserv/);
  assert.deepEqual(w.post({ op: 'ls-confirm', token: t }), { ok: true, status: 'subscribed' });
  const s = w.rows()[1];
  assert.equal(s[C.Status], 'Subscribed'); assert.equal(s[C.Token], '');
  assert.equal(Object.prototype.toString.call(s[C.Joined]), '[object Date]');
  assert.deepEqual(w.post({ op: 'ls-confirm', token: t }), { ok: false, error: 'link' }, 'a link works once');
});

test('the send tab lists only subscribed people (blank status counts, for an imported list)', () => {
  const w = world();
  w.post({ op: 'ls-join', name: 'Ann', email: 'ann@x.com' });
  const send = w.ss.getSheetByName('Listserv (send)').rows;
  assert.deepEqual(send[0], ['Email', 'Name', 'Organization']);
  assert.match(send[1][0], /^=IFERROR\(FILTER\(Listserv!A2:C, .*Listserv!D2:D="Subscribed"\)\+\(Listserv!D2:D=""\)/);
});

test('join needs a real email and a name; the hidden bot field drops the request quietly', () => {
  const w = world();
  assert.deepEqual(w.post({ op: 'ls-join', name: 'X', email: 'not-an-email' }), { ok: false, error: 'email' });
  assert.deepEqual(w.post({ op: 'ls-join', name: 'X', email: 'a@b.com, c@d.com' }), { ok: false, error: 'email' });
  assert.deepEqual(w.post({ op: 'ls-join', name: '  ', email: 'a@b.com' }), { ok: false, error: 'name' });
  assert.deepEqual(w.post({ op: 'ls-join', name: 'Bot', email: 'a@b.com', website: 'http://spam' }), { ok: true });
  assert.equal(w.log.sent.length, 0);
  assert.equal((w.ss.getSheetByName('Listserv') || { rows: [] }).rows.length <= 1, true);
});

test('names cannot become formulas or carry markup', () => {
  const w = world();
  w.post({ op: 'ls-join', name: '=HYPERLINK("http://x","y")', email: 'f@x.com', org: '<b>Org</b>' });
  const r = w.rows()[1];
  assert.equal(r[C.Name][0], "'");
  assert.doesNotMatch(r[C.Organization], /[<>]/);
  assert.doesNotMatch(w.log.sent[0].htmlBody, /<b>Org|HYPERLINK\("http/);
});

test('no repeat emails within 10 minutes; a later request sends a fresh link', () => {
  const w = world();
  w.post({ op: 'ls-join', name: 'Ann', email: 'ann@x.com' });
  w.post({ op: 'ls-join', name: 'Ann', email: 'ann@x.com' });
  assert.equal(w.log.sent.length, 1);
  w.rows()[1][C.Requested] = ago(11);
  const old = w.tokenIn(w.log.sent[0]);
  w.post({ op: 'ls-join', name: 'Ann', email: 'ann@x.com' });
  assert.equal(w.log.sent.length, 2);
  assert.notEqual(w.tokenIn(w.log.sent[1]), old);
  assert.deepEqual(w.post({ op: 'ls-confirm', token: old }), { ok: false, error: 'link' }, 'older link replaced');
});

test('daily cap on sign-up emails', () => {
  const w = world();
  for (let i = 0; i < 85; i++) w.post({ op: 'ls-join', name: 'N' + i, email: 'p' + i + '@x.com' });
  assert.equal(w.log.sent.length, 80);
  assert.deepEqual(w.post({ op: 'ls-join', name: 'Late', email: 'late@x.com' }), { ok: false, error: 'busy' });
});

test('links expire after 7 days', () => {
  const w = world();
  w.post({ op: 'ls-join', name: 'Ann', email: 'ann@x.com' });
  w.rows()[1][C.Requested] = ago(8 * 24 * 60);
  assert.deepEqual(w.post({ op: 'ls-confirm', token: w.tokenIn(w.log.sent[0]) }), { ok: false, error: 'expired' });
  assert.equal(w.rows()[1][C.Status], 'Pending');
});

test('already subscribed (including an imported row with blank status): page says so, nothing added or emailed', () => {
  const w = world({ Listserv: [HEAD, ['Bo@X.com', 'Bo', '', '', '', '', '', '', '']] });
  assert.deepEqual(w.post({ op: 'ls-join', name: 'Bo', email: 'bo@x.com' }), { ok: true, already: true });
  assert.deepEqual(w.post({ op: 'ls-join', name: 'Bo', email: 'BO@x.com' }), { ok: true, already: true }, 'every time, not only once');
  assert.equal(w.log.sent.length, 0);
  assert.equal(w.rows()[1][C.Status], '');
  assert.equal(w.rows().length, 2, 'no duplicate row');
});

test('leave: emailed link; confirming marks Left; rejoining later works', () => {
  const w = world({ Listserv: [HEAD, ['bo@x.com', 'Bo', 'NDOT', 'Subscribed', new Date('2026-01-01'), '', 'imported', '', '']] });
  assert.deepEqual(w.post({ op: 'ls-leave', email: 'BO@x.com' }), { ok: true });
  const m = w.log.sent[0];
  assert.match(m.subject, /leave/);
  assert.match(m.body, /\?bye=/);
  assert.equal(w.rows()[1][C.Status], 'Subscribed', 'nothing changes until the link is clicked');
  assert.deepEqual(w.post({ op: 'ls-confirm', token: w.tokenIn(m) }), { ok: false, error: 'link' }, 'a leave link cannot be used to join');
  assert.deepEqual(w.post({ op: 'ls-bye', token: w.tokenIn(m) }), { ok: true, status: 'left' });
  assert.equal(w.rows()[1][C.Status], 'Left');
  w.rows()[1][C.Requested] = ago(11);
  w.post({ op: 'ls-join', name: 'Bo', email: 'bo@x.com' });
  w.post({ op: 'ls-confirm', token: w.tokenIn(w.log.sent[1]) });
  assert.equal(w.rows()[1][C.Status], 'Subscribed');
  assert.equal(w.rows()[1][C.Left], '');
  assert.equal(w.rows()[1][C.Organization], 'NDOT', 'kept when not given');
});

test('leave gives the same answer for unknown addresses and sends nothing', () => {
  const w = world();
  assert.deepEqual(w.post({ op: 'ls-leave', email: 'nobody@x.com' }), { ok: true });
  assert.equal(w.log.sent.length, 0);
  assert.deepEqual(w.post({ op: 'ls-leave', email: 'bad' }), { ok: false, error: 'email' });
});

test('bad tokens are refused; check-in operations still need the passphrase', () => {
  const w = world();
  assert.deepEqual(w.post({ op: 'ls-confirm', token: '../../x' }), { ok: false, error: 'link' });
  assert.deepEqual(w.post({ op: 'ls-bye', token: 'a'.repeat(32) }), { ok: false, error: 'link' });
  assert.deepEqual(w.post({ op: 'get', event: 'EV1' }), { ok: false, error: 'key' });
  assert.deepEqual(w.post({ op: 'roster', events: [] }), { ok: false, error: 'key' });
});
