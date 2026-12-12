import test from 'node:test';
import assert from 'node:assert/strict';
import { CHECKS, ROSTER, load } from './fixtures.mjs';

test('events list: only events with someone checked in, newest first, date from check-in times', () => {
  const { gs } = load({});
  const ev = gs.certEventsFromChecks_(CHECKS);
  assert.deepEqual(Array.from(ev, e => [e.id, e.name, e.count, e.date]), [
    ['EV2', 'December Luncheon', 3, '2026-12-17'],
    ['EV1', 'November Luncheon', 1, '2026-11-19'],
  ]);
});

test('rows: only people ticked as checked in on the Sheet, with emails from the Attendees tab', () => {
  const { gs } = load({});
  const rows = gs.certBuildRows_('EV2', CHECKS, ROSTER);
  const names = Array.from(rows, r => r.name);
  assert.ok(!names.includes('Cy Unticked'), 'unticked person excluded');
  assert.ok(!names.includes('Nora'), 'other event excluded');
  const by = Object.fromEntries(rows.map(r => [r.name, r]));
  assert.equal(by['Ann Lee'].email, 'ann@city.gov');
  assert.equal(by['Ann Lee'].note, '');
  assert.equal(by['Bo Diaz'].email, 'bo@firm.com', '(no name) falls back to the buyer / check-in name');
  assert.equal(by['Dee Nomail'].email, '');
  assert.match(by['Dee Nomail'].note, /not on the Attendees tab/i);
  assert.equal(by['Pat Ray'].email, 'ann@city.gov');
  assert.match(by['Pat Ray'].note, /additional attendee.*Ann Lee/i);
  assert.equal(by['Sam Cho'].attendeeId, 'a1+2');
  assert.deepEqual(names, ['Ann Lee', 'Pat Ray', 'Sam Cho', 'Bo Diaz', 'Dee Nomail']);
});

test('rows: missing Attendees tab still gives checked-in names', () => {
  const { gs } = load({});
  const rows = gs.certBuildRows_('EV2', CHECKS, [['']]);
  assert.deepEqual(Array.from(rows, r => r.name), ['Ann Lee', 'Bo Diaz', 'Dee Nomail']);
});

test('helpers', () => {
  const { gs } = load({});
  assert.equal(gs.certFmtPdh_(1), '1.0');
  assert.equal(gs.certFmtPdh_('1.5'), '1.5');
  assert.equal(gs.certFmtPdh_(1.25), '1.25');
  assert.equal(gs.certFmtPdh_(''), '');
  assert.equal(gs.certFmtPdh_('abc'), '');
  assert.deepEqual([...gs.certSplitNames_('Pat Ray, Sam Cho; Lu & Mo and Ty')], ['Pat Ray', 'Sam Cho', 'Lu', 'Mo', 'Ty']);
  assert.deepEqual([...gs.certSplitNames_('N/A')], []);
  assert.deepEqual([...gs.certSplitNames_(' none ')], []);
  assert.deepEqual([...gs.certSplitNames_('2')], []);
  assert.deepEqual([...gs.certSplitNames_('')], []);
  const d = new Date('2026-12-17T20:00:00Z');
  assert.equal(gs.certNextId_(d, []), 'NN-20261217-001');
  assert.equal(gs.certNextId_(d, ['NN-20261217-001', 'NN-20261217-007', 'NN-20261119-009', '']), 'NN-20261217-008');
  assert.equal(gs.certFill_('Hi {{FIRST}}, {{PDH}} PDH {{UNKNOWN}}', { FIRST: 'Ann', PDH: '1.0' }), 'Hi Ann, 1.0 PDH {{UNKNOWN}}');
  assert.equal(gs.certFill_('{{NAME}}', { NAME: 'A $1 & B' }), 'A $1 & B');
  assert.ok(gs.certEmailOk_('a.b@city.gov'));
  assert.ok(!gs.certEmailOk_('ann at city'));
  assert.ok(!gs.certEmailOk_(''));
});

test('a date typed as text (2026-12-17) stays that day, not the day before in Pacific time', () => {
  const { gs } = load({});
  assert.equal(gs.certDay_('2026-12-17'), '2026-12-17');
  assert.equal(gs.certDay_('2026-12-17', 'yyyyMMdd'), '20261217');
  assert.equal(gs.certNextId_('2026-12-17', []), 'NN-20261217-001');
});

test('replaceText is used only for text with no $ or backslash', () => {
  const { gs } = load({});
  const calls = [];
  const sec = { replaceText: () => calls.push('replaceText'), findText: () => { calls.push('findText'); return null; } };
  gs.certReplace_(sec, 'x', 'plain'); gs.certReplace_(sec, 'x', 'C:\\path'); gs.certReplace_(sec, 'x', '$5M');
  assert.deepEqual(calls, ['replaceText', 'findText', 'findText']);
});
