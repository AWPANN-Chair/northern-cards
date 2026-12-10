// APWA Northern Branch - shared check-in for the cards app (Attendees tab).
// Paste this whole file into a new project at script.google.com (signed in as the chapter account),
// or into the Sheet's Extensions > Apps Script. Either works; it opens the Sheet by its ID.
// Setup: Project Settings > Script properties > add ATTENDEES_PASSPHRASE = the board passphrase.
// Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
// Only requests that prove they know the board passphrase are accepted.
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
  const p = PropertiesService.getScriptProperties().getProperty('ATTENDEES_PASSPHRASE');
  Logger.log(p ? 'Ready. The passphrase is set.' : 'Tabs created. Now add the ATTENDEES_PASSPHRASE script property.');
}
