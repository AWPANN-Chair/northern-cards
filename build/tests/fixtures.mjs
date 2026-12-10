// Shared Sheet data for the certificate tests.
import { FakeSpreadsheet, makeServices, loadGs } from './fakes.mjs';

export const CK_HEAD = ['Event ID', 'Event', 'Attendee ID', 'Name', 'Checked in', 'By', 'At', 'Updated'];
export const RO_HEAD = ['Reg #', 'Event', 'Date', 'Attendee', 'Additional attendees', 'Seats', 'Ticket', 'Dietary', 'Bought by', 'Email', 'Phone', 'Registered', 'Checked in', 'By', 'At', 'Attendee ID', 'Event ID'];
const at = s => new Date(s);
export const CHECKS = [CK_HEAD,
  ['EV1', 'November Luncheon', 'n1', 'Nora', true, 'Randy', at('2026-11-19T19:35:00Z'), at('2026-11-19T19:35:00Z')],
  ['EV2', 'December Luncheon', 'a1', 'Ann Lee', true, 'Randy', at('2026-12-17T19:31:00Z'), at('2026-12-17T19:31:00Z')],
  ['EV2', 'December Luncheon', 'a2', 'Bo Diaz', true, 'Kelly', at('2026-12-17T19:50:00Z'), at('2026-12-17T19:50:00Z')],
  ['EV2', 'December Luncheon', 'a3', 'Cy Unticked', false, '', '', at('2026-12-17T19:52:00Z')],
  ['EV2', 'December Luncheon', 'a4', 'Dee Nomail', true, 'Kelly', at('2026-12-17T19:55:00Z'), at('2026-12-17T19:55:00Z')],
  ['EV3', 'January Luncheon', 'j1', 'Jo', false, '', '', at('2027-01-21T19:30:00Z')],
];
const ro = (id, name, extra, buyer, email, ev = 'EV2') => [1, 'December Luncheon', 'Thu, Dec 17', name, extra, 1, 'Member', '', buyer, email, '', '', '', '', '', id, ev];
export const ROSTER = [RO_HEAD,
  ro('a1', 'Ann Lee', 'Pat Ray, Sam Cho', '', 'ann@city.gov'),
  ro('a2', '(no name)', '', 'Bo Diaz', 'bo@firm.com'),
  ro('a3', 'Cy Unticked', '', '', 'cy@x.com'),
];
export function load(tabs, opts) {
  const ss = new FakeSpreadsheet(tabs);
  const s = makeServices(ss, opts);
  return { ss, ...s, gs: loadGs(['certificates.gs'], s.g) };
}
