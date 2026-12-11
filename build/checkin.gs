// APWA Northern Branch - shared check-in for the cards app (Attendees tab).
// Paste this whole file into a new project at script.google.com (signed in as the chapter account),
// or into the Sheet's Extensions > Apps Script. Either works; it opens the Sheet by its ID.
// Setup: Project Settings > Script properties > add ATTENDEES_PASSPHRASE = the board passphrase.
// Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
// Only requests that prove they know the board passphrase are accepted, except the listserv sign-up
// (join page on the cards site), which anyone can use and which always confirms by email first.
// In Apps Script this lives in the APWA project at script.google.com, in the file named Code.gs.
// After pasting a newer copy of this file: Deploy > Manage deployments > pencil > Version: New version > Deploy.
// That keeps the same web app address, so checkin_url in officers.yml does not change.

const SHEET_ID = '1qJgdiyGR8y0LRa0UboV7UNMiLTg_xjlleGPmR8AGEtY';   // the chapter's check-in Google Sheet
const SHEET_CHECKINS = 'Check-ins';
const SHEET_ROSTER = 'Attendees';
const CK_HEAD = ['Event ID', 'Event', 'Attendee ID', 'Name', 'Checked in', 'By', 'At', 'Updated'];
const RO_HEAD = ['Reg #', 'Event', 'Date', 'Attendee', 'Additional attendees', 'Seats', 'Ticket', 'Dietary', 'Bought by', 'Email', 'Phone', 'Registered', 'Checked in', 'By', 'At', 'Attendee ID', 'Event ID'];

function hex_(bytes) { return bytes.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join(''); }
function keyOk_(k) {
  const p = PropertiesService.getScriptProperties().getProperty('ATTENDEES_PASSPHRASE') || '';
  if (!p || !k) return false;
  return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'apwa-checkin:' + p, Utilities.Charset.UTF_8)) === k;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sheet_(name, head) {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head); sh.setFrozenRows(1); sh.getRange(1, 1, 1, head.length).setFontWeight('bold'); return sh; }
  // Header row deleted or cleared: put it back (above the data if row 1 holds data), so nothing is skipped.
  const first = sh.getRange(1, 1, 1, head.length).getValues()[0];
  if (String(first[0]).trim() !== head[0]) {
    if (first.some(function (v) { return v !== '' && v != null; })) sh.insertRowBefore(1);
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < head.length) sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  return sh;
}

function doGet() { return out_({ ok: true, service: 'apwa-checkin' }); }

function doPost(e) {
  try { return handle_(e); } catch (err) { return out_({ ok: false, error: 'server: ' + (err && err.message || err) }); }
}

function handle_(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (_) { return out_({ ok: false, error: 'bad request' }); }
  if (LS_OPS[b.op]) return listserv_(b);   // public: listserv sign-up, confirmed by email
  if (!keyOk_(b.key)) return out_({ ok: false, error: 'key' });
  if (b.op === 'get') return out_({ ok: true, checks: read_(b.event), now: new Date().toISOString() });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (b.op === 'set') { (b.changes || []).forEach(set_); return out_({ ok: true, checks: read_(b.event), now: new Date().toISOString() }); }
    if (b.op === 'roster') { roster_(b.events || []); return out_({ ok: true }); }
  } finally { lock.releaseLock(); }
  return out_({ ok: false, error: 'op' });
}

function read_(eventId) {
  const v = sheet_(SHEET_CHECKINS, CK_HEAD).getDataRange().getValues();
  const out = {};
  for (let i = 1; i < v.length; i++) if (String(v[i][0]) === String(eventId))
    out[v[i][2]] = { in: v[i][4] === true, by: v[i][5], at: v[i][6] instanceof Date ? v[i][6].toISOString() : String(v[i][6] || '') };
  return out;
}

function set_(c) {
  if (!c || !c.event || !c.id) return;
  const sh = sheet_(SHEET_CHECKINS, CK_HEAD);
  const v = sh.getDataRange().getValues();
  const at = new Date(c.at || Date.now());
  // Unticking clears By and At; Updated keeps the time of the latest tap so the newest one wins.
  const row = [String(c.event), String(c.eventName || ''), String(c.id), String(c.name || ''), !!c.in, c.in ? String(c.by || '') : '', c.in ? at : '', at];
  for (let i = 1; i < v.length; i++) {
    if (String(v[i][0]) === String(c.event) && String(v[i][2]) === String(c.id)) {
      const last = v[i][7] instanceof Date ? v[i][7] : v[i][6];
      const prev = last instanceof Date ? last.getTime() : 0;
      if (at.getTime() < prev) return;   // an older tap arrived late; the newer one stands
      sh.getRange(i + 1, 1, 1, row.length).setValues([row]);
      markRoster_(c.event, c.id, row);
      return;
    }
  }
  sh.appendRow(row);
  markRoster_(c.event, c.id, row);
}

function markRoster_(eventId, id, row) {
  if (!row) return;
  const sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_ROSTER);
  if (!sh) return;
  const v = sh.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) if (String(v[i][15]) === String(id) && String(v[i][16]) === String(eventId)) {
    sh.getRange(i + 1, 13, 1, 3).setValues([[row[4] ? 'Yes' : '', row[4] ? row[5] : '', row[4] ? row[6] : '']]);
    return;
  }
}

function roster_(events) {
  const sh = sheet_(SHEET_ROSTER, RO_HEAD);
  const rows = [];
  events.forEach(function (ev) {
    const checks = read_(ev.id);
    // Reg # = order of registration for that event (1 = first to register), same as the app.
    (ev.rows || []).slice().sort(function (a, b) { return String(a.created || '').localeCompare(String(b.created || '')) || String(a.id).localeCompare(String(b.id)); })
    .forEach(function (r, i) {
      const c = checks[r.id] || {};
      rows.push([i + 1, ev.name, ev.when, r.name, r.extra, r.qty, r.type, r.dietary, r.buyer, r.email, r.phone, r.created ? new Date(r.created) : '',
        c.in ? 'Yes' : '', c.in ? c.by : '', c.in && c.at ? new Date(c.at) : '', r.id, ev.id]);
    });
  });
  // Rows of events no longer listed (past luncheons) are kept, so names and emails stay for PDH certificates.
  const all = rosterKeep_(sh.getDataRange().getValues(), events.map(function (ev) { return ev.id; }), RO_HEAD.length).concat(rows);
  sh.clearContents();
  sh.getRange(1, 1, 1, RO_HEAD.length).setValues([RO_HEAD]).setFontWeight('bold');
  if (all.length) sh.getRange(2, 1, all.length, RO_HEAD.length).setValues(all);
  sh.setFrozenRows(1);
}

// Existing Attendees rows whose event is not in this update (Event ID is the last column), padded to width.
// Works whether or not the header row is still there (a deleted header must not drop past events).
function rosterKeep_(old, ids, width) {
  if (!old.length) return [];
  const start = String(old[0][0]).trim() === 'Reg #' ? 1 : 0;
  const listed = {};
  ids.forEach(function (id) { listed[String(id)] = true; });
  return old.slice(start).filter(function (r) { const id = String(r[16] || ''); return id && !listed[id]; })
    .map(function (r) { const x = r.slice(0, width); while (x.length < width) x.push(''); return x; });
}

// ---- Listserv sign-up --------------------------------------------------------------------------
// The join page (cards site /join/) posts here. Nobody is added or removed until they click the link
// emailed to that address, so no one can sign up or remove someone else. Emails go out from the account
// that deployed this web app (APWANN.Chair@gmail.com).
// Listserv tab: one row per address. "Listserv (send)" tab: only subscribed people; download it as
// .csv or .xlsx (File > Download) and load it into List Sender.
// To bring in an existing list: paste emails in column A (names in B, organization in C) and leave
// Status blank; a blank Status counts as subscribed.
const SHEET_LISTSERV = 'Listserv';
const SHEET_LS_SEND = 'Listserv (send)';
const LS_HEAD = ['Email', 'Name', 'Organization', 'Status', 'Joined', 'Left', 'Source', 'Requested', 'Token'];
const LS_C = {}; LS_HEAD.forEach(function (h, i) { LS_C[h] = i; });
const LS_PAGE = 'https://awpann-chair.github.io/northern-cards/join/';
const LS_FROM = 'APWA Northern Nevada Branch';
const LS_LINK_DAYS = 7;       // a confirmation link works this long
const LS_RESEND_MIN = 10;     // at most one email per address in this many minutes
const LS_DAILY_MAX = 80;      // at most this many sign-up emails a day (Gmail allows 100 for scripts)
const LS_OPS = { 'ls-join': 1, 'ls-leave': 1, 'ls-confirm': 1, 'ls-bye': 1 };

function lsEmail_(s) {
  s = String(s || '').trim().toLowerCase();
  return s.length <= 254 && /^[^\s@<>(),;:"\[\]\\]+@[^\s@<>(),;:"\[\]\\]+\.[a-z]{2,}$/.test(s) ? s : '';
}
// Plain text, no control characters, and never a formula when written to the Sheet.
function lsClean_(s, n) {
  s = String(s || '').replace(/[\x00-\x1f\x7f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function lsStatus_(r) { return String(r[LS_C.Status] || '').trim() || (lsEmail_(r[LS_C.Email]) ? 'Subscribed' : ''); }
function lsRecent_(d, minutes) { return Object.prototype.toString.call(d) === '[object Date]' && Date.now() - d.getTime() < minutes * 60000; }
function lsToken_() { return Utilities.getUuid().replace(/-/g, '').toLowerCase(); }
function lsHtml_(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

function lsSheet_() {
  const sh = sheet_(SHEET_LISTSERV, LS_HEAD);
  const ss = SpreadsheetApp.openById(SHEET_ID);
  if (!ss.getSheetByName(SHEET_LS_SEND)) {
    const s = ss.insertSheet(SHEET_LS_SEND);
    s.getRange(1, 1, 1, 3).setValues([['Email', 'Name', 'Organization']]).setFontWeight('bold');
    s.setFrozenRows(1);
    s.getRange(2, 1).setFormula('=IFERROR(FILTER(Listserv!A2:C, Listserv!A2:A<>"", (Listserv!D2:D="Subscribed")+(Listserv!D2:D="")), "")');
  }
  return sh;
}
function lsFind_(v, key, col) {
  for (let i = 1; i < v.length; i++) {
    const x = col === LS_C.Email ? lsEmail_(v[i][col]) : String(v[i][col] || '');
    if (x && x === key) return i;
  }
  return -1;
}
function lsWrite_(sh, i, row) {
  const r = row.slice(0, LS_HEAD.length);
  while (r.length < LS_HEAD.length) r.push('');
  if (i > 0) sh.getRange(i + 1, 1, 1, LS_HEAD.length).setValues([r]); else sh.appendRow(r);
}
// Daily cap on sign-up emails, so a flood of requests cannot use up the account's Gmail quota.
function lsMailOk_() {
  const p = PropertiesService.getScriptProperties();
  const k = 'LS_MAILS_' + Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyy-MM-dd');
  const n = Number(p.getProperty(k) || 0);
  if (n >= LS_DAILY_MAX) return false;
  p.setProperty(k, String(n + 1));
  return true;
}
function lsMail_(to, subject, lines, link, button) {
  const text = lines.join('\n\n') + (link ? '\n\n' + button + ': ' + link : '') +
    '\n\nIf you did not ask for this, ignore this email; nothing changes.\n\nAPWA Northern Nevada Branch';
  const html = '<div style="font-family:Arial,sans-serif;font-size:15px;color:#14233F;max-width:520px">' +
    lines.map(function (l) { return '<p>' + lsHtml_(l) + '</p>'; }).join('') +
    (link ? '<p style="margin:24px 0"><a href="' + lsHtml_(link) + '" style="background:#1B3A6B;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">' + lsHtml_(button) + '</a></p>' +
      '<p style="font-size:12px;color:#5A6882">Or open this link: ' + lsHtml_(link) + '</p>' : '') +
    '<p style="font-size:12px;color:#5A6882">If you did not ask for this, ignore this email; nothing changes.</p><p>APWA Northern Nevada Branch</p></div>';
  MailApp.sendEmail({ to: to, name: LS_FROM, subject: subject, body: text, htmlBody: html });
}

function listserv_(b) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (b.op === 'ls-join') return out_(lsJoin_(b));
    if (b.op === 'ls-leave') return out_(lsLeave_(b));
    return out_(lsConfirm_(b.token, b.op === 'ls-bye'));
  } finally { lock.releaseLock(); }
}

function lsJoin_(b) {
  if (b.website) return { ok: true };                    // filled-in hidden field: a bot
  const email = lsEmail_(b.email);
  if (!email) return { ok: false, error: 'email' };
  const name = lsClean_(b.name, 100), org = lsClean_(b.org, 120);
  if (!name) return { ok: false, error: 'name' };
  const sh = lsSheet_(), v = sh.getDataRange().getValues(), i = lsFind_(v, email, LS_C.Email);
  const row = i > 0 ? v[i].slice() : [email, '', '', '', '', '', 'web', '', ''];
  if (i > 0 && lsRecent_(v[i][LS_C.Requested], LS_RESEND_MIN)) return { ok: true };   // an email went out minutes ago
  if (!lsMailOk_()) return { ok: false, error: 'busy' };
  row[LS_C.Requested] = new Date();
  if (i > 0 && lsStatus_(v[i]) === 'Subscribed') {
    lsWrite_(sh, i, row);
    lsMail_(email, 'You are already on the APWA Northern Nevada Branch listserv',
      ['Hello ' + name + ',', 'Someone (probably you) asked to join the APWA Northern Nevada Branch listserv with this address. You are already on it, so there is nothing to do.']);
    return { ok: true };
  }
  const token = lsToken_();
  row[LS_C.Name] = name;
  if (org) row[LS_C.Organization] = org;
  row[LS_C.Status] = 'Pending';
  row[LS_C.Token] = token;
  if (!row[LS_C.Source]) row[LS_C.Source] = 'web';
  lsWrite_(sh, i, row);
  lsMail_(email, 'Confirm: join the APWA Northern Nevada Branch listserv',
    ['Hello ' + name + ',', 'Please confirm that you want to receive APWA Northern Nevada Branch updates, announcements and events at this address. The link works for ' + LS_LINK_DAYS + ' days.'],
    LS_PAGE + '?confirm=' + token, 'Yes, add me to the listserv');
  return { ok: true };
}

function lsLeave_(b) {
  const email = lsEmail_(b.email);
  if (!email) return { ok: false, error: 'email' };
  const sh = lsSheet_(), v = sh.getDataRange().getValues(), i = lsFind_(v, email, LS_C.Email);
  // Same answer whether or not the address is on the list, so the page does not reveal who is.
  if (i < 1 || lsStatus_(v[i]) !== 'Subscribed' || lsRecent_(v[i][LS_C.Requested], LS_RESEND_MIN)) return { ok: true };
  if (!lsMailOk_()) return { ok: false, error: 'busy' };
  const row = v[i].slice(), token = lsToken_();
  row[LS_C.Requested] = new Date();
  row[LS_C.Token] = token;
  lsWrite_(sh, i, row);
  lsMail_(email, 'Confirm: leave the APWA Northern Nevada Branch listserv',
    ['Hello,', 'Please confirm that you want to stop receiving APWA Northern Nevada Branch listserv emails at this address. The link works for ' + LS_LINK_DAYS + ' days.'],
    LS_PAGE + '?bye=' + token, 'Yes, remove me');
  return { ok: true };
}

function lsConfirm_(token, leaving) {
  token = String(token || '').toLowerCase();
  if (!/^[a-f0-9]{32}$/.test(token)) return { ok: false, error: 'link' };
  const sh = lsSheet_(), v = sh.getDataRange().getValues(), i = lsFind_(v, token, LS_C.Token);
  if (i < 1) return { ok: false, error: 'link' };
  const row = v[i].slice(), req = row[LS_C.Requested];
  if (Object.prototype.toString.call(req) !== '[object Date]' || Date.now() - req.getTime() > LS_LINK_DAYS * 86400000) return { ok: false, error: 'expired' };
  const now = new Date();
  row[LS_C.Token] = '';
  if (leaving) {
    if (lsStatus_(row) !== 'Subscribed') return { ok: false, error: 'link' };
    row[LS_C.Status] = 'Left';
    row[LS_C.Left] = now;
  } else {
    if (lsStatus_(row) !== 'Pending') return { ok: false, error: 'link' };
    row[LS_C.Status] = 'Subscribed';
    row[LS_C.Joined] = now;
    row[LS_C.Left] = '';
  }
  lsWrite_(sh, i, row);
  return { ok: true, status: leaving ? 'left' : 'subscribed' };
}

// Run this once from the editor (select setup, click Run) to create the tabs and grant access.
function setup() {
  // Also tidies older rows: anyone not checked in gets By and At cleared.
  const ck = sheet_(SHEET_CHECKINS, CK_HEAD), v = ck.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) if (v[i][4] !== true && (v[i][5] || v[i][6])) {
    ck.getRange(i + 1, 6, 1, 3).setValues([['', '', v[i][7] || v[i][6] || '']]);
  }
  const ro = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_ROSTER);
  if (ro) {
    const w = ro.getDataRange().getValues();
    if (w.length && w[0][0] === 'Reg #') for (let i = 1; i < w.length; i++) if (w[i][12] !== 'Yes' && (w[i][13] || w[i][14])) ro.getRange(i + 1, 14, 1, 2).setValues([['', '']]);
  }
  sheet_(SHEET_ROSTER, RO_HEAD);
  lsSheet_();
  const p = PropertiesService.getScriptProperties().getProperty('ATTENDEES_PASSPHRASE');
  Logger.log(p ? 'Ready. The passphrase is set.' : 'Tabs created. Now add the ATTENDEES_PASSPHRASE script property.');
}
