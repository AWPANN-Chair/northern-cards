import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeSpreadsheet, makeServices, loadGs } from './fakes.mjs';

const SP = ['Received', 'Company', 'Contact', 'Email', 'Phone', 'Luncheon', 'Event ID', 'Status', 'Amount', 'Logo', 'Notes', 'Thanked'];
const sp = (company, ev, status) => { const r = SP.map(() => ''); r[1] = company; r[6] = ev; r[7] = status; return r; };
const EVENTS = [{ id: 'EVJ', name: 'January Luncheon', start: '2027-01-21T19:30:00Z', when: 'Thu, Jan 21 · 11:30 AM', where: '3800 S. Virginia St., Reno', url: 'https://apwa-northern-nevada.square.site/product/jan/1' }];
const DETAILS = [
  { id: 'EVJ', name: 'January Luncheon', date: '2027-01-21', topic: 'Water Scarcity', speaker: 'Doa Ross, PE' },
  { id: 'EVD', name: 'December Luncheon', date: '2026-12-17', topic: '', speaker: '' },
  { id: 'EVN', name: 'November Luncheon', date: '2026-11-19', topic: 'Crash Data', speaker: 'D. H.' },
];
const JOBS = [
  { id: 'j1', agency: 'Washoe County', title: 'Civil Engineer II', url: 'https://jobs.example/j1', location: 'Reno, NV', closes: 'Jan 5, 2027' },
  { id: 'j2', agency: 'City of Sparks', title: '<b>Inspector</b>', url: 'https://jobs.example/j2', location: 'Sparks, NV', closes: 'Closes in 2 weeks' },
];

function world({ members = [['Ann', 'ann@x.com'], ['Bo', 'BO@x.com'], ['Dup', 'ann@x.com'], ['Bad', 'nope'], ['', '']], note = 'Happy holidays!', jobs = JOBS, today = '2026-12-20', answer, props } = {}) {
  const ss = new FakeSpreadsheet({ Members: [['Name', 'E-mail Address'], ...members],
    Sponsors: [SP, sp('Ray Engineering', 'EVD', 'Paid'), sp('Wood Rodgers', 'EVD', 'Thanked'), sp('Maybe Inc', 'EVD', 'Inquiry'), sp('Old Co', 'EVN', 'Paid')] });
  const s = makeServices(ss, { answer, props });
  const fetched = [];
  const g = { ...s.g,
    UrlFetchApp: { fetch(url) { fetched.push(url); const body = /events\.json$/.test(url) ? EVENTS : /event-details\.json$/.test(url) ? DETAILS : /jobs\.json$/.test(url) ? jobs : null;
      return { getResponseCode: () => (body ? 200 : 404), getContentText: () => JSON.stringify(body) }; } },
    Session: { getScriptTimeZone: () => 'America/Los_Angeles', getEffectiveUser: () => ({ getEmail: () => 'apwannchair@gmail.com' }) } };
  const gs = loadGs(['newsletter.gs'], g);
  gs.nlToday_ = () => new Date(today + 'T20:00:00Z');
  gs.nlSetup();
  const tab = ss.getSheetByName('Newsletter');
  const set = (k, v) => { const r = tab.rows.find(r => r[0] === k); r[1] = v; };
  if (note) set("Chair's note", note);
  return { ss, gs, log: s.log, fetched, set, tab };
}

test('newsletter draft: to the chapter account, every member in Bcc once, nothing sent', () => {
  const w = world();
  w.gs.nlBuildDraft();
  assert.equal(w.log.sent.length, 0);
  assert.equal(w.log.drafts.length, 1);
  const d = w.log.drafts[0];
  assert.equal(d.to, 'apwannchair@gmail.com');
  assert.equal(d.o.bcc, 'ann@x.com,bo@x.com');
  assert.match(d.subject, /December 2026/);
});

test('newsletter content: chair note, next luncheon with register link, new jobs, last luncheon sponsors, leave link', () => {
  const w = world();
  w.gs.nlBuildDraft();
  const { body, o } = w.log.drafts[0];
  assert.match(body, /Happy holidays!/);
  assert.match(body, /January Luncheon[\s\S]*Thu, Jan 21[\s\S]*Water Scarcity[\s\S]*Doa Ross, PE[\s\S]*https:\/\/apwa-northern-nevada\.square\.site\/product\/jan\/1/);
  assert.match(body, /Civil Engineer II[\s\S]*Washoe County[\s\S]*Closes: Jan 5, 2027/);
  assert.match(body, /Inspector[\s\S]*Closes in 2 weeks/); assert.doesNotMatch(body, /Closes: Closes/);
  assert.match(body, /Thank you to our December Luncheon sponsors: Ray Engineering, Wood Rodgers/);
  assert.doesNotMatch(body, /Maybe Inc|Old Co/);
  assert.match(body, /https:\/\/awpann-chair\.github\.io\/northern-cards\/join\/\?leave/);
  assert.match(o.htmlBody, /<a href="https:\/\/apwa-northern-nevada\.square\.site\/product\/jan\/1"/);
  assert.match(o.htmlBody, /&lt;b&gt;Inspector&lt;\/b&gt;/, 'job titles are escaped');
  assert.doesNotMatch(o.htmlBody, /<b>Inspector/);
});

test('newsletter jobs: only postings not in the last newsletter; a rebuild within 14 days keeps the same jobs', () => {
  const w = world();
  w.gs.nlBuildDraft();
  assert.match(w.log.drafts[0].body, /Civil Engineer II/);
  w.gs.nlBuildDraft();
  assert.match(w.log.drafts[1].body, /Civil Engineer II/, 'rebuilt the same month: same jobs');
  w.gs.nlToday_ = () => new Date('2027-01-25T20:00:00Z');
  w.gs.nlBuildDraft();
  assert.doesNotMatch(w.log.drafts[2].body, /Civil Engineer II|Inspector/);
  assert.match(w.log.drafts[2].body, /No new postings since the last newsletter/);
});

test('newsletter: sections drop out cleanly when data is missing; empty note is fine', () => {
  const w = world({ note: '', jobs: null });
  w.gs.nlBuildDraft();
  const { body } = w.log.drafts[0];
  assert.doesNotMatch(body, /undefined|null|\{\{/);
  assert.doesNotMatch(body, /Job openings/);
});

test('newsletter: warns near the Gmail recipient limit, stops when there are no members, No cancels', () => {
  const many = Array.from({ length: 460 }, (_, i) => ['N' + i, 'p' + i + '@x.com']);
  const w = world({ members: many });
  w.gs.nlBuildDraft();
  assert.match(w.log.alerts.join('\n'), /460 members[\s\S]*500/);
  const x = world({ members: [] });
  x.gs.nlBuildDraft();
  assert.equal(x.log.drafts.length, 0);
  assert.match(x.log.alerts.at(-1), /No member email addresses/);
  const y = world({ answer: 'NO' });
  y.gs.nlBuildDraft();
  assert.equal(y.log.drafts.length, 0);
});
