/**
 * Sidesuites team backend (Google Apps Script web app).
 *
 * Deployed ONCE from the contact@sidesuites.com Google account (see README.md in this folder). It:
 *   - books 30-minute consultation calls straight into that account's Google Calendar (with a Meet link and an
 *     invitation to the customer), offering only the open slots in the booking window below;
 *   - keeps every waitlist sign-up (home page form and Check My Lot) in a Google Sheet;
 *   - keeps every address looked up on Check My Lot, with its likelihood rating, in the same Sheet;
 *   - checks the team login and serves those lists to /team-login/;
 *   - runs the iguana games' accounts, score checks and leaderboard (Game.gs, with the rules in GameCore.gs and CatchCore.gs).
 *
 * The team password is NOT in this file. It lives in Project Settings > Script properties (TEAM_EMAIL, TEAM_PASSWORD),
 * which only the account owner can see. This repository may be public, so never paste the password here.
 */

// ---------------------------------------------------------------- booking rules (edit here)
const TZ = 'America/New_York';
const SLOT_MIN = 30;                 // each consultation is 30 minutes
const DAYS_AHEAD = 31;               // "the next month": slots from tomorrow through 31 days out
const MIN_NOTICE_HOURS = 12;         // nobody can book a slot starting sooner than this
// Weekly hours, by weekday (0 = Sunday ... 6 = Saturday), local time in TZ. Each [start, end] is "HH:MM".
const HOURS = {
  1: [['09:00', '12:00']],           // Monday 9am - 12pm
  3: [['12:00', '16:00']],           // Wednesday 12pm - 4pm
};
const EVENT_TITLE = 'Sidesuites consultation';

// ---------------------------------------------------------------- sheet
const SHEETS = {
  Waitlist: ['Received', 'Name', 'Email', 'Phone', 'Address', 'City', 'ZIP', 'Folio', 'Use', 'Payment', 'Reserve', 'Lot check', 'Request', 'Best time', 'Language', 'Source'],
  Lookups: ['Received', 'Address', 'City', 'ZIP', 'Folio', 'County', 'Jurisdiction', 'Likelihood', 'Detail', 'Source'],
  Bookings: ['Received', 'Start', 'End', 'Name', 'Email', 'Phone', 'Address', 'Notes', 'Event ID', 'Source'],
  // Sidenet members (/sidenet/ renters, /sidenet/owner/ owners). Member numbers count up from 1 across both roles.
  // Renters: ZIP and Area = their top pick; Areas = every pick in order; Budget = 30% of pay a month;
  // AMI % = yearly household pay as a % of HUD's area median for the household size (team only, never shown to renters).
  SideNet: ['Received', 'Member', 'Role', 'Name', 'Email', 'Phone', 'ZIP', 'Area', 'Address', 'Budget', 'When', 'Household', 'Pets', 'Owns', 'Stage', 'Model', 'Invited by', 'Updates', 'Page',
    'Areas', 'Area ZIPs', 'Income', 'Pay entered', 'AMI %', 'AMI band', 'Car', 'Updated'],
  // The iguana game (Game.gs). Players: one row each, with their best counted round. Rounds: personal bests and rounds
  // held for review, with the seed and tap log so the team can replay them.
  'Iguana players': ['Joined', 'Player', 'Email', 'Name', 'Handle', 'Phone', 'ZIP', 'Homeowner', 'Updates', 'Agreed', 'Status',
    'Rounds', 'Best', 'Best swings', 'Best at', 'Best round', 'Updated',
    'Address', 'Lot check', 'Folio', 'Week', 'Week best', 'Week swings', 'Week at', 'Day', 'Day score', 'Day swings', 'Day at',
    'Role', 'Area', 'In service area', 'Entered', 'Member', 'Move', 'Supports ADUs'],
  'Iguana rounds': ['Received', 'Round', 'Player', 'Email', 'Score', 'Catches', 'Golds', 'Neighbors', 'Tails', 'Swings', 'Misses',
    'Status', 'Flags', 'Seed', 'Started', 'Seconds', 'Browser score', 'Taps', 'Game', 'Mode', 'Week'],
  // The prize drawings (Game.gs, game_draw). One row per drawing, and one row per name drawn, in order: the first is the
  // winner, the rest are alternates if the winner doesn't qualify or doesn't answer. The team fills in Outcome.
  'Iguana drawings': ['Received', 'Drawing', 'Pool', 'Prize', 'Entrants', 'Entrants hash', 'Seed', 'Picked', 'By'],
  'Iguana drawn': ['Received', 'Drawing', 'Pool', 'Order', 'Player', 'Name', 'Email', 'Phone', 'Address', 'ZIP', 'Area', 'Lot check', 'Entered', 'Outcome'],
};
// The Sheet is opened once per request. The tab and header check runs on setup and then at most every 6 hours,
// so a busy sign-up day doesn't spend its time re-reading headers.
const SCHEMA = 'schema-7';   // bump when SHEETS changes (Game.gs adds the iguana game tabs)
let BOOK_ = null;
function ss_(force) {
  if (BOOK_ && !force) return BOOK_;
  const props = PropertiesService.getScriptProperties(), cache = CacheService.getScriptCache();
  let id = props.getProperty('SHEET_ID'), book = id ? SpreadsheetApp.openById(id) : null;
  if (!book) { book = SpreadsheetApp.create('Sidesuites team data'); props.setProperty('SHEET_ID', book.getId()); force = true; }
  BOOK_ = book;
  if (!force && cache.get(SCHEMA)) return book;
  Object.keys(SHEETS).forEach(name => {
    let sh = book.getSheetByName(name);
    if (!sh) { sh = book.insertSheet(name); sh.appendRow(SHEETS[name]); sh.setFrozenRows(1); sh.getRange(1, 1, 1, SHEETS[name].length).setFontWeight('bold'); return; }
    // columns added in a later version go on the end of the existing header row
    const head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0], missing = SHEETS[name].filter(c => head.indexOf(c) < 0);
    if (missing.length) sh.getRange(1, head.length + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
  });
  const blank = book.getSheetByName('Sheet1'); if (blank && book.getSheets().length > 1) book.deleteSheet(blank);
  cache.put(SCHEMA, '1', 21600);
  return book;
}
function head_(sh) { return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0]; }
function append_(name, obj) {
  const sh = ss_().getSheetByName(name);
  // by the sheet's own header row, so columns added later line up; a leading = + - @ would make the cell a formula
  sh.appendRow(head_(sh).map(c => c === 'Received' ? new Date() : clean_(obj[c])));
}
function clean_(v) { v = v == null ? '' : String(v).slice(0, 2000); return /^[=+\-@]/.test(v) ? "'" + v : v; }
// Just these columns of a tab, as objects: much less to read than every column once the tab is large.
function cols_(name, want) {
  const sh = ss_().getSheetByName(name), head = head_(sh), n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const got = want.map(h => { const c = head.indexOf(h); return c < 0 ? null : sh.getRange(2, c + 1, n, 1).getValues(); }), out = [];
  for (let i = 0; i < n; i++) { const o = {}; want.forEach((h, k) => { const x = got[k] ? got[k][i][0] : ''; o[h] = x instanceof Date ? x.toISOString() : x; }); out.push(o); }
  return out;
}
// One email address's rows, found with the Sheet's own search (fast at any size), oldest first: [{ row, v, r }]
function emailRows_(sh, head, email) {
  const col = head.indexOf('Email') + 1, last = sh.getLastRow();
  if (col < 1 || last < 2 || !email) return [];
  return sh.getRange(2, col, last - 1, 1).createTextFinder(email).matchCase(false).matchEntireCell(true).findAll()
    .map(c => c.getRow()).sort((a, b) => a - b)
    .map(row => { const v = sh.getRange(row, 1, 1, head.length).getValues()[0], r = {};
      head.forEach((h, j) => { r[h] = v[j] instanceof Date ? v[j].toISOString() : v[j]; }); return { row: row, v: v, r: r }; });
}
// Member numbers count up across renters and owners. The last one is kept in Script properties (LAST_MEMBER),
// so a sign-up never has to read the whole tab. Don't edit it by hand.
function nextMember_(sh, head) {
  const props = PropertiesService.getScriptProperties(), saved = props.getProperty('LAST_MEMBER');
  let n = saved !== null && saved !== '' ? Number(saved) : NaN;
  if (!(n >= 0)) {   // first time: the highest number already in the tab
    const col = head.indexOf('Member') + 1, last = sh.getLastRow();
    n = col < 1 || last < 2 ? 0 : sh.getRange(2, col, last - 1, 1).getValues().reduce((m, r) => Math.max(m, Number(r[0]) || 0), 0);
  }
  n++; props.setProperty('LAST_MEMBER', String(n));
  return n;
}
function rows_(name) {
  const sh = ss_().getSheetByName(name), vals = sh.getDataRange().getValues(), head = vals.shift();
  return vals.map(r => { const o = {}; head.forEach((h, i) => { o[h] = r[i] instanceof Date ? r[i].toISOString() : r[i]; }); return o; });
}

// ---------------------------------------------------------------- web app entry points
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action === 'slots') return json_(slots_());
  return json_({ ok: true, service: 'sidesuites-team' });
}
function doPost(e) {
  let b = {};
  try { b = JSON.parse((e.postData && e.postData.contents) || '{}'); } catch (err) { return json_({ ok: false, error: 'bad json' }); }
  try {
    if (String(b.action || '').indexOf('game_') === 0) { const g = gameAction_(b); if (g) return json_(g); }   // the iguana game: Game.gs
    switch (b.action) {
      case 'waitlist': if (b.botcheck) return json_({ ok: true }); append_('Waitlist', b.data || {}); return json_({ ok: true });
      case 'sidenet_join': if (b.botcheck) return json_({ ok: true }); return json_(sidenetJoin_(b.data || {}));
      case 'sidenet_waiting': return json_({ ok: true, waiting: sidenetWaiting_(b.zip) });
      case 'sidenet_demand': return json_(sidenetDemand_(b.zip, b.miles));
      case 'sidenet_update': return json_(sidenetUpdate_(b.token, b.data || {}));
      case 'sidenet_delete': return json_(sidenetDelete_(b.token));
      case 'sidenet_code': return json_(sidenetCode_(b.email));
      case 'sidenet_login': return json_(sidenetLogin_(b.email, b.code));
      case 'lookup': append_('Lookups', b.data || {}); return json_({ ok: true });
      case 'slots': return json_(slots_());
      case 'book': return json_(book_(b.data || {}));
      case 'login': return json_(login_(b.email, b.password));
      case 'data': return json_(data_(b.token));
      default: return json_({ ok: false, error: 'unknown action' });
    }
  } catch (err) { return json_({ ok: false, error: String(err && err.message || err) }); }
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// ---------------------------------------------------------------- booking
function cal_() { return CalendarApp.getDefaultCalendar(); }
// Every slot in the window, as [start, end] Dates.
function allSlots_() {
  const out = [], now = new Date(), earliest = new Date(now.getTime() + MIN_NOTICE_HOURS * 3600e3);
  for (let d = 1; d <= DAYS_AHEAD; d++) {
    const day = new Date(now.getTime() + d * 86400e3), ymd = Utilities.formatDate(day, TZ, 'yyyy-MM-dd');
    const dow = Number(Utilities.formatDate(day, TZ, 'u')) % 7; // 'u': 1 = Monday ... 7 = Sunday
    (HOURS[dow] || []).forEach(([a, b]) => {
      let t = at_(ymd, a); const end = at_(ymd, b);
      while (t.getTime() + SLOT_MIN * 60e3 <= end.getTime()) {
        const e = new Date(t.getTime() + SLOT_MIN * 60e3);
        if (t >= earliest) out.push([t, e]);
        t = e;
      }
    });
  }
  return out;
}
// A local wall-clock time in TZ as a Date (handles daylight saving through the zone's offset that day).
function at_(ymd, hm) {
  const guess = new Date(ymd + 'T' + hm + ':00Z');
  const off = Utilities.formatDate(guess, TZ, 'XXX'); // e.g. -05:00
  return new Date(ymd + 'T' + hm + ':00' + off);
}
function busy_(from, to) { return cal_().getEvents(from, to).filter(ev => ev.getMyStatus() !== CalendarApp.GuestStatus.NO && !ev.isAllDayEvent()).map(ev => [ev.getStartTime(), ev.getEndTime()]); }
function slots_() {
  const all = allSlots_(); if (!all.length) return { ok: true, tz: TZ, slots: [] };
  const busy = busy_(all[0][0], all[all.length - 1][1]);
  const free = all.filter(([s, e]) => !busy.some(([bs, be]) => s < be && e > bs));
  return { ok: true, tz: TZ, minutes: SLOT_MIN, slots: free.map(([s]) => s.toISOString()) };
}
function book_(d) {
  const name = String(d.name || '').trim(), email = String(d.email || '').trim();
  if (d.botcheck) return { ok: true };
  if (!name) return { ok: false, error: 'Please add your name.' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'Please add a valid email.' };
  const start = new Date(d.start);
  const slot = allSlots_().find(([s]) => s.getTime() === start.getTime());
  if (!slot) return { ok: false, error: 'That time is not available. Please pick another.' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (busy_(slot[0], slot[1]).some(([bs, be]) => slot[0] < be && slot[1] > bs)) return { ok: false, taken: true, error: 'Someone just booked that time. Please pick another.' };
    const desc = ['30-minute Sidesuites consultation', '', 'Name: ' + name, 'Email: ' + email, d.phone ? 'Phone: ' + d.phone : '', d.address ? 'Property: ' + d.address : '', d.notes ? 'Notes: ' + d.notes : '', '', 'Booked on sidesuites.com'].filter((x, i, a) => x || a[i - 1]).join('\n');
    let eventId = '', meet = '';
    try { // a Google Meet link needs the Calendar advanced service (enabled in appsscript.json)
      const ev = Calendar.Events.insert({
        summary: EVENT_TITLE + ' · ' + name, description: desc,
        start: { dateTime: slot[0].toISOString(), timeZone: TZ }, end: { dateTime: slot[1].toISOString(), timeZone: TZ },
        attendees: [{ email: email, displayName: name }],
        conferenceData: { createRequest: { requestId: Utilities.getUuid(), conferenceSolutionKey: { type: 'hangoutsMeet' } } },
        reminders: { useDefault: true },
      }, 'primary', { conferenceDataVersion: 1, sendUpdates: 'all' });
      eventId = ev.id; meet = ev.hangoutLink || '';
    } catch (err) {
      const ev = cal_().createEvent(EVENT_TITLE + ' · ' + name, slot[0], slot[1], { description: desc, guests: email, sendInvites: true });
      eventId = ev.getId();
    }
    append_('Bookings', { Start: slot[0].toISOString(), End: slot[1].toISOString(), Name: name, Email: email, Phone: d.phone, Address: d.address, Notes: d.notes, 'Event ID': eventId, Source: d.source || 'book' });
    return { ok: true, start: slot[0].toISOString(), end: slot[1].toISOString(), meet: meet };
  } finally { lock.releaseLock(); }
}

// ---------------------------------------------------------------- team login
function secret_() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty('TOKEN_SECRET'); if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('TOKEN_SECRET', s); }
  return s;
}
function sign_(payload) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payload, secret_())); }
function login_(email, password) {
  const props = PropertiesService.getScriptProperties();
  const E = String(props.getProperty('TEAM_EMAIL') || '').trim().toLowerCase(), P = String(props.getProperty('TEAM_PASSWORD') || '');
  if (!E || !P) return { ok: false, error: 'Team login is not set up yet (add TEAM_EMAIL and TEAM_PASSWORD in Script properties).' };
  Utilities.sleep(400); // slows down guessing
  const okE = String(email || '').trim().toLowerCase() === E, okP = sign_(String(password || '')) === sign_(P);
  if (!okE || !okP) return { ok: false, error: 'Wrong email or password.' };
  const exp = Date.now() + 12 * 3600e3, payload = E + '|' + exp;
  return { ok: true, token: Utilities.base64EncodeWebSafe(payload) + '.' + sign_(payload), expires: exp };
}
function check_(token) {
  const [p, sig] = String(token || '').split('.'); if (!p || !sig) return false;
  const payload = Utilities.newBlob(Utilities.base64DecodeWebSafe(p)).getDataAsString();
  if (sign_(payload) !== sig) return false;
  return Number(payload.split('|')[1]) > Date.now();
}
function data_(token) {
  if (!check_(token)) return { ok: false, auth: false, error: 'Please log in again.' };
  return { ok: true, sheet: ss_().getUrl(), waitlist: rows_('Waitlist'), lookups: rows_('Lookups'), bookings: rows_('Bookings'), sidenet: rows_('SideNet') };
}

// ---------------------------------------------------------------- SideNet
// One row per sign-up. The same email signing up again keeps its first member number.
// A new renter gets a token (signed, nothing stored) that lets that browser save its answers later (sidenet_update).
// The same email joining again from another device gets a new row, never a token: it logs in with an emailed code.
function sidenetRow_(d) {   // the renter page's fields -> SideNet columns (only the ones it sent)
  const o = {}, set = (k, v) => { if (v !== undefined && v !== null && v !== '') o[k] = v; };
  const zips = d.zips || (Array.isArray(d.areaZips) ? d.areaZips.join(',') : '');
  set('Name', d.name); set('Phone', d.phone); set('Updates', d.updates); set('Stage', d.stage); set('Page', d.page);
  set('ZIP', d.top_zip || d.zip); set('Area', d.area || String(d.areas || '').split(' | ')[0].replace(/^1\. /, ''));
  set('Areas', d.areas); set('Area ZIPs', zips); set('Income', Number(d.incomeYear) || undefined); set('Pay entered', d.pay_entered);
  set('Budget', d.budget); set('AMI %', d.amiPct); set('AMI band', d.amiBand); set('Household', d.household || d.hh);
  set('When', d.move || d.when); set('Pets', d.pets); set('Car', d.car); set('Invited by', d.ref);
  set('Address', d.address); set('Owns', d.owns); set('Model', d.model);
  return o;
}
function sidenetJoin_(d) {
  const email = String(d.email || '').trim().toLowerCase();
  if (!email || !d.name) return { ok: false, error: 'Name and email are needed.' };
  const role = d.role === 'owner' ? 'owner' : 'renter';
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const sh = ss_().getSheetByName('SideNet'), head = head_(sh);
    const seen = emailRows_(sh, head, email).map(x => x.r).find(r => r.Role === role);
    const member = seen ? Number(seen.Member) : nextMember_(sh, head);
    // renters: a second row keeps answers sent from another device (owners: first row only, as before)
    if (!seen || role === 'renter') append_('SideNet', Object.assign(sidenetRow_(d), { Member: member, Role: role, Email: email, Stage: seen ? 'Joined again: ' + (d.stage || '') : d.stage, Updated: new Date() }));
    const out = { ok: true, member: member, ref: String(member), again: !!seen };
    if (role === 'renter' && !seen) out.token = renterToken_(email);
    if (role === 'owner') { out.near = sidenetDemand_(d.zip); out.waiting = out.near.renters; }
    return out;
  } finally { lock.releaseLock(); }
}
function renterToken_(email) { const p = 'renter|' + email; return Utilities.base64EncodeWebSafe(p) + '.' + sign_(p); }
function renterOf_(token) {
  const [p, sig] = String(token || '').split('.'); if (!p || !sig) return '';
  const payload = Utilities.newBlob(Utilities.base64DecodeWebSafe(p)).getDataAsString();
  return sign_(payload) === sig && payload.indexOf('renter|') === 0 ? payload.slice(7) : '';
}
// The renter's rows, newest last: [{ row, r }]
function renterRows_(email) {
  const sh = ss_().getSheetByName('SideNet'), head = head_(sh);
  return { sh: sh, head: head, rows: emailRows_(sh, head, email).filter(x => x.r.Role === 'renter') };
}
function sidenetUpdate_(token, d) {
  const email = renterOf_(token); if (!email) return { ok: false, auth: false, error: 'Please log in again.' };
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const f = renterRows_(email), last = f.rows[f.rows.length - 1];
    if (!last) return { ok: false, error: 'unknown' };
    const o = Object.assign(sidenetRow_(d), { Updated: new Date() });
    // one write for the whole row; text read back is escaped again, so a cell that was "'=..." never becomes a formula
    const v = last.v.map(x => typeof x === 'string' ? clean_(x) : x);
    Object.keys(o).forEach(k => { const c = f.head.indexOf(k); if (c >= 0) v[c] = k === 'Updated' || k === 'Income' ? o[k] : clean_(o[k]); });
    f.sh.getRange(last.row, 1, 1, v.length).setValues([v]);
    return { ok: true, member: Number(last.r.Member), ref: String(last.r.Member) };
  } finally { lock.releaseLock(); }
}
function sidenetDelete_(token) {   // "Delete my account": the renter's rows are removed
  const email = renterOf_(token); if (!email) return { ok: false, auth: false, error: 'Please log in again.' };
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try { const f = renterRows_(email); f.rows.slice().reverse().forEach(x => f.sh.deleteRow(x.row)); return { ok: true, deleted: f.rows.length }; }
  finally { lock.releaseLock(); }
}
// Log in from another device: a 6-digit code by email, good for 10 minutes and 5 tries; one email a minute, 5 an hour.
function sidenetCode_(email) {
  email = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, error: 'email' };
  const cache = CacheService.getScriptCache();
  if (cache.get('codewait:' + email)) return { ok: false, error: 'wait' };
  const hour = Number(cache.get('codehour:' + email) || 0); if (hour >= 5) return { ok: false, error: 'wait' };
  if (!renterRows_(email).rows.length) { Utilities.sleep(300); return { ok: false, error: 'unknown' }; }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  cache.put('code:' + email, JSON.stringify({ code: code, tries: 0 }), 600);
  cache.put('codewait:' + email, '1', 60); cache.put('codehour:' + email, String(hour + 1), 3600);
  MailApp.sendEmail({ to: email, name: 'Sidenet', subject: 'Your Sidenet code: ' + code,
    body: 'Your Sidenet log-in code is ' + code + '.\n\nIt works for 10 minutes. If you didn\'t ask for it, you can ignore this email.\n\nSidenet by Sidesuites\nhttps://sidesuites.com/sidenet/' });
  return { ok: true };
}
function sidenetLogin_(email, code) {
  email = String(email || '').trim().toLowerCase(); code = String(code || '').replace(/\D/g, '');
  const cache = CacheService.getScriptCache(), key = 'code:' + email, hit = cache.get(key);
  if (!hit) return { ok: false, error: 'code' };
  const c = JSON.parse(hit);
  if (c.code !== code) { c.tries++; if (c.tries >= 5) cache.remove(key); else cache.put(key, JSON.stringify(c), 600); Utilities.sleep(300); return { ok: false, error: 'code' }; }
  cache.remove(key);
  const f = renterRows_(email); if (!f.rows.length) return { ok: false, error: 'unknown' };
  const first = f.rows[0].r, r = {};   // the newest answer to each question, across the renter's rows
  f.rows.forEach(x => Object.keys(x.r).forEach(k => { if (x.r[k] !== '' && x.r[k] != null) r[k] = x.r[k]; }));
  return { ok: true, token: renterToken_(email), renter: {
    name: r.Name, phone: r.Phone, updates: r.Updates, joined: String(first.Received || '').slice(0, 10), member: Number(r.Member) || undefined, ref: String(r.Member || ''),
    areas: String(r['Area ZIPs'] || r.ZIP || '').split(',').map(z => z.trim()).filter(z => /^\d{5}$/.test(z)), hh: Number(r.Household) || 1, income: Number(r.Income) || 0,
    extras: { move: r.When || '', pets: r.Pets || '', car: r.Car || '' } } };
}
// Renters near a ZIP code: the number owners and buyers see ("X people want to rent a Sidesuites home near you").
// Honest by design: only renters who signed up in the last DEMAND_DAYS, each email counted once (its latest answers),
// who picked this ZIP code or one whose center is within `miles` (default DEMAND_MILES) of it. A renter's picks are
// "Area ZIPs" (in order; the first is their top pick), or the single ZIP of the older sign-up form.
// canPay: the middle (median) monthly budget, 30% of pay, of those renters who gave their pay, shown only from
// SHOW_AT renters up and rounded to $25. Counts and that one figure only; never names, contacts or single incomes.
const DEMAND_MILES = 3, DEMAND_DAYS = 180, SHOW_AT = 3;
// ZIP code centers (lat, lon) from Census ZCTA shapes, Miami-Dade and Broward (same as /sidenet/app/zips.json)
const ZIP_CENTERS = {'33004':[26.0578,-80.1383],'33009':[25.9854,-80.1467],'33010':[25.833,-80.2788],'33012':[25.8657,-80.3025],'33013':[25.8622,-80.2703],'33014':[25.9043,-80.3031],'33015':[25.9414,-80.3176],'33016':[25.895,-80.3326],'33018':[25.9259,-80.3795],'33019':[26.0241,-80.1216],'33020':[26.019,-80.1523],'33021':[26.0233,-80.1876],'33023':[25.9894,-80.2153],'33024':[26.0269,-80.2453],'33025':[25.9874,-80.2815],'33026':[26.0259,-80.2964],'33027':[25.9824,-80.3436],'33028':[26.0185,-80.3449],'33029':[25.9924,-80.4088],'33030':[25.4847,-80.51],'33031':[25.5275,-80.5011],'33032':[25.5303,-80.3918],'33033':[25.4842,-80.4152],'33034':[25.2852,-80.6234],'33035':[25.4071,-80.3884],'33039':[25.5021,-80.3997],'33054':[25.9069,-80.2583],'33055':[25.9482,-80.2779],'33056':[25.9492,-80.2456],'33060':[26.2348,-80.1206],'33062':[26.2459,-80.0899],'33063':[26.2501,-80.2088],'33064':[26.2786,-80.1157],'33065':[26.2729,-80.2603],'33066':[26.2535,-80.1775],'33067':[26.3078,-80.2261],'33068':[26.2157,-80.2177],'33069':[26.2357,-80.158],'33071':[26.2439,-80.2663],'33073':[26.2985,-80.1828],'33076':[26.3168,-80.2753],'33101':[25.7793,-80.1987],'33109':[25.7588,-80.1376],'33122':[25.7974,-80.2984],'33125':[25.7839,-80.2375],'33126':[25.7799,-80.2989],'33127':[25.8132,-80.2055],'33128':[25.7765,-80.204],'33129':[25.7491,-80.1991],'33130':[25.7681,-80.203],'33131':[25.7632,-80.1844],'33132':[25.7778,-80.1741],'33133':[25.7286,-80.2405],'33134':[25.7535,-80.2711],'33135':[25.7665,-80.2351],'33136':[25.7868,-80.2046],'33137':[25.8154,-80.178],'33138':[25.854,-80.1784],'33139':[25.7847,-80.1461],'33140':[25.8184,-80.1345],'33141':[25.8517,-80.14],'33142':[25.8119,-80.2385],'33143':[25.7022,-80.2978],'33144':[25.7633,-80.3123],'33145':[25.7531,-80.2345],'33146':[25.7205,-80.2728],'33147':[25.8514,-80.2382],'33149':[25.7177,-80.1609],'33150':[25.8521,-80.2072],'33154':[25.8831,-80.1321],'33155':[25.7367,-80.311],'33156':[25.6682,-80.2973],'33157':[25.6062,-80.3426],'33158':[25.6373,-80.3094],'33160':[25.934,-80.1319],'33161':[25.8937,-80.1825],'33162':[25.9281,-80.1778],'33165':[25.7343,-80.3588],'33166':[25.8286,-80.3166],'33167':[25.8852,-80.2369],'33168':[25.8929,-80.2093],'33169':[25.943,-80.2145],'33170':[25.5577,-80.4614],'33172':[25.7863,-80.3604],'33173':[25.7022,-80.3572],'33174':[25.7616,-80.3611],'33175':[25.7336,-80.4076],'33176':[25.6586,-80.3589],'33177':[25.5967,-80.4046],'33178':[25.858,-80.4195],'33179':[25.958,-80.1799],'33180':[25.9606,-80.1421],'33181':[25.8987,-80.1509],'33182':[25.7837,-80.4339],'33183':[25.7003,-80.4044],'33184':[25.7595,-80.4065],'33185':[25.7271,-80.4498],'33186':[25.6555,-80.4105],'33187':[25.596,-80.5071],'33189':[25.5731,-80.3373],'33190':[25.5593,-80.3483],'33193':[25.7012,-80.4664],'33194':[25.7169,-80.5741],'33196':[25.6514,-80.4864],'33301':[26.1212,-80.1274],'33304':[26.1387,-80.1218],'33305':[26.1533,-80.12],'33306':[26.1655,-80.1139],'33308':[26.1882,-80.1061],'33309':[26.188,-80.1732],'33311':[26.1441,-80.1732],'33312':[26.0883,-80.1817],'33313':[26.1504,-80.2263],'33314':[26.0676,-80.2231],'33315':[26.0871,-80.153],'33316':[26.0978,-80.1212],'33317':[26.1122,-80.2264],'33319':[26.1827,-80.2257],'33321':[26.2121,-80.2696],'33322':[26.1502,-80.2745],'33323':[26.152,-80.3165],'33324':[26.1123,-80.2741],'33325':[26.1097,-80.3216],'33326':[26.1159,-80.3681],'33327':[26.1118,-80.4246],'33328':[26.0671,-80.2723],'33330':[26.0591,-80.3218],'33331':[26.0598,-80.3681],'33332':[26.0302,-80.4453],'33334':[26.1831,-80.1344],'33351':[26.1793,-80.2746],'33441':[26.3111,-80.0973],'33442':[26.3104,-80.1455]};
function miles_(a, b) {
  const R = 3958.8, r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function sidenetDemand_(zip, miles) {
  zip = String(zip || '').trim(); if (!/^\d{5}$/.test(zip)) return { ok: false, error: 'Enter a 5-digit ZIP code.' };
  miles = Math.min(10, Math.max(1, Number(miles) || DEMAND_MILES));
  const key = 'demand2:' + zip + ':' + miles, cache = CacheService.getScriptCache(), hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  const here = ZIP_CENTERS[zip], since = Date.now() - DEMAND_DAYS * 864e5, latest = {}, first = {};
  cols_('SideNet', ['Received', 'Role', 'Email', 'Stage', 'Area ZIPs', 'ZIP', 'Income']).forEach(r => {
    if (r.Role !== 'renter' || /delete/i.test(String(r.Stage))) return;
    const email = String(r.Email || '').trim().toLowerCase(); if (!email) return;
    if (!first[email]) first[email] = Date.parse(r.Received);
    latest[email] = r;
  });
  let near = 0, inZip = 0, top = 0; const budgets = [];
  Object.keys(latest).forEach(email => {
    if (!(first[email] >= since)) return;
    const r = latest[email], zips = String(r['Area ZIPs'] || r.ZIP || '').split(',').map(z => z.trim()).filter(z => /^\d{5}$/.test(z));
    const close = zips.some(z => z === zip || (here && ZIP_CENTERS[z] && miles_(here, ZIP_CENTERS[z]) <= miles));
    if (!close) return;
    near++; if (zips.indexOf(zip) >= 0) inZip++; if (zips[0] === zip) top++;
    const inc = Number(r.Income); if (inc > 0) budgets.push(inc * 0.3 / 12);
  });
  budgets.sort((a, b) => a - b);
  const mid = budgets.length ? (budgets.length % 2 ? budgets[(budgets.length - 1) / 2] : (budgets[budgets.length / 2 - 1] + budgets[budgets.length / 2]) / 2) : 0;
  const out = { ok: true, zip: zip, miles: miles, days: DEMAND_DAYS, renters: near, inZip: inZip, topPick: top, located: !!here,
    canPay: budgets.length >= SHOW_AT ? Math.round(mid / 25) * 25 : null, gavePay: budgets.length };
  cache.put(key, JSON.stringify(out), 1800);   // 30 minutes
  return out;
}
// Older call kept for pages already live: renters who asked for exactly this ZIP code.
function sidenetWaiting_(zip) {
  zip = String(zip || '').trim(); if (!/^\d{5}$/.test(zip)) return 0;
  return cols_('SideNet', ['Role', 'ZIP', 'Area ZIPs']).filter(r => r.Role === 'renter' && (String(r.ZIP) === zip || String(r['Area ZIPs'] || '').split(',').indexOf(zip) >= 0)).length;
}

// ---------------------------------------------------------------- one-time setup helper
// Run this once from the editor (Run > setup) to create the Sheet and grant the permissions.
function setup() { const b = ss_(true); Logger.log('Sheet: ' + b.getUrl()); Logger.log('Open slots now: ' + slots_().slots.length); }
