import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeSpreadsheet, makeServices, loadGs } from './fakes.mjs';

const RO_HEAD = ['Reg #', 'Event', 'Date', 'Attendee', 'Additional attendees', 'Seats', 'Ticket', 'Dietary', 'Bought by', 'Email', 'Phone', 'Registered', 'Checked in', 'By', 'At', 'Attendee ID', 'Event ID'];
const setup = tabs => { const ss = new FakeSpreadsheet(tabs); const { g } = makeServices(ss); return { ss, gs: loadGs(['checkin.gs'], g) }; };
const reg = (id, name, email) => ({ id, name, extra: '', qty: 1, type: 'Member', dietary: '', buyer: '', email, phone: '', created: '2026-12-01T10:00:00Z' });

test('roster_ writes the upcoming events with their check-ins', () => {
  const { ss, gs } = setup({ 'Check-ins': [['Event ID', 'Event', 'Attendee ID', 'Name', 'Checked in', 'By', 'At', 'Updated'], ['EV2', 'Jan', 'a1', 'Ann', true, 'Randy', new Date('2027-01-21T19:40:00Z'), new Date()]] });
  gs.roster_([{ id: 'EV2', name: 'Jan', when: 'Thu, Jan 21', rows: [reg('a1', 'Ann', 'ann@x.com'), reg('a2', 'Bo', 'bo@x.com')] }]);
  const v = ss.getSheetByName('Attendees').rows;
  assert.deepEqual(v[0], RO_HEAD);
  assert.equal(v.length, 3);
  assert.equal(v[1][3], 'Ann'); assert.equal(v[1][12], 'Yes'); assert.equal(v[1][9], 'ann@x.com');
  assert.equal(v[2][12], '');
});

test('roster_ keeps rows of past events that are no longer listed', () => {
  const past = [1, 'Dec', 'Thu, Dec 17', 'Pat', '', 1, 'Member', '', '', 'pat@x.com', '', new Date('2026-12-01'), 'Yes', 'Randy', new Date('2026-12-17T19:45:00Z'), 'p1', 'EV1'];
  const oldUpcoming = [1, 'Jan', 'Thu, Jan 21', 'Old', '', 1, 'Member', '', '', 'old@x.com', '', '', '', '', '', 'o1', 'EV2'];
  const { ss, gs } = setup({ Attendees: [RO_HEAD, past, oldUpcoming], 'Check-ins': [['Event ID', 'Event', 'Attendee ID', 'Name', 'Checked in', 'By', 'At', 'Updated']] });
  gs.roster_([{ id: 'EV2', name: 'Jan', when: 'Thu, Jan 21', rows: [reg('a1', 'Ann', 'ann@x.com')] }]);
  const v = ss.getSheetByName('Attendees').rows;
  assert.deepEqual(v[0], RO_HEAD);
  assert.deepEqual(v.map(r => r[3]), ['Attendee', 'Pat', 'Ann'], 'past event kept, upcoming event replaced');
  assert.equal(v[1][9], 'pat@x.com');
  assert.equal(v[1][12], 'Yes');
});

test('roster_ keeps past events even when the Attendees header row was deleted', () => {
  const past = [1, 'Dec', 'Thu, Dec 17', 'Pat', '', 1, 'Member', '', '', 'pat@x.com', '', '', 'Yes', 'Randy', '', 'p1', 'EV1'];
  const { ss, gs } = setup({ Attendees: [past], 'Check-ins': [['Event ID', 'Event', 'Attendee ID', 'Name', 'Checked in', 'By', 'At', 'Updated']] });
  gs.roster_([{ id: 'EV2', name: 'Jan', when: 'Thu, Jan 21', rows: [reg('a1', 'Ann', 'ann@x.com')] }]);
  const v = ss.getSheetByName('Attendees').rows;
  assert.deepEqual(v[0], RO_HEAD);
  assert.deepEqual(v.map(r => r[3]), ['Attendee', 'Pat', 'Ann']);
});

test('Check-ins header row put back above the data when deleted; first check-in still counted', () => {
  const row = ['EV2', 'Jan', 'a1', 'Ann', true, 'Randy', new Date('2027-01-21T19:40:00Z'), new Date('2027-01-21T19:40:00Z')];
  const { ss, gs } = setup({ 'Check-ins': [row] });
  const got = gs.read_('EV2');
  assert.equal(got.a1.in, true);
  assert.deepEqual(ss.getSheetByName('Check-ins').rows[0], ['Event ID', 'Event', 'Attendee ID', 'Name', 'Checked in', 'By', 'At', 'Updated']);
});

test('Square text cannot become a formula on Attendees or Check-ins (new rows and kept rows)', () => {
  const kept = [1, 'Dec', 'Thu, Dec 17', '=HYPERLINK("x")', '', 1, 'Member', '', '', 'pat@x.com', '+17755550100', '', '', '', '', 'p1', 'EV1'];   // as Sheets returns a quoted cell
  const { ss, gs } = setup({ Attendees: [RO_HEAD, kept], 'Check-ins': [['Event ID', 'Event', 'Attendee ID', 'Name', 'Checked in', 'By', 'At', 'Updated']] });
  gs.roster_([{ id: 'EV2', name: '@Jan', when: 'Thu, Jan 21', rows: [Object.assign(reg('a1', '=1+1', 'ann@x.com'), { extra: '-Bo', dietary: '+gf', buyer: '@me', phone: '+1 (775) 555-1234' })] }]);
  const v = ss.getSheetByName('Attendees').rows;
  assert.equal(v[1][3], '\'=HYPERLINK("x")'); assert.equal(v[1][10], "'+17755550100");
  assert.deepEqual([v[2][1], v[2][3], v[2][4], v[2][7], v[2][8], v[2][10]], ["'@Jan", "'=1+1", "'-Bo", "'+gf", "'@me", "'+1 (775) 555-1234"]);
  assert.equal(v[2][5], 1, 'numbers untouched');
  gs.set_({ event: 'EV2', eventName: '=E', id: 'a1', name: '=N', in: true, by: '+B', at: new Date().toISOString() });
  const c = ss.getSheetByName('Check-ins').rows[1];
  assert.deepEqual([c[1], c[3], c[5]], ["'=E", "'=N", "'+B"]);
});

test('roster_ with no events listed keeps everything already there', () => {
  const past = [1, 'Dec', 'Thu, Dec 17', 'Pat', '', 1, 'Member', '', '', 'pat@x.com', '', '', 'Yes', 'Randy', '', 'p1', 'EV1'];
  const { ss, gs } = setup({ Attendees: [RO_HEAD, past], 'Check-ins': [['Event ID', 'Event', 'Attendee ID', 'Name', 'Checked in', 'By', 'At', 'Updated']] });
  gs.roster_([]);
  assert.deepEqual(ss.getSheetByName('Attendees').rows.map(r => r[3]), ['Attendee', 'Pat']);
});
