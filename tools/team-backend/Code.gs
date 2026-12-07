/**
 * Sidesuites team backend (Google Apps Script web app).
 *
 * Deployed ONCE from the contact@sidesuites.com Google account (see README.md in this folder). It:
 *   - books 30-minute consultation calls straight into that account's Google Calendar (with a Meet link and an
 *     invitation to the customer), offering only the open slots in the booking window below;
 *   - keeps every waitlist sign-up (home page form and Check My Lot) in a Google Sheet;
 *   - keeps every address looked up on Check My Lot, with its likelihood rating, in the same Sheet;
 *   - checks the team login and serves those lists to /team-login/.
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
  // SideNet members (/sidenet/renter/ and /sidenet/owner/). Member numbers count up from 1 across both roles.
  SideNet: ['Received', 'Member', 'Role', 'Name', 'Email', 'Phone', 'ZIP', 'Area', 'Address', 'Budget', 'When', 'Household', 'Pets', 'Owns', 'Stage', 'Model', 'Invited by', 'Updates', 'Page'],
};
function ss_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('SHEET_ID'), book = id ? SpreadsheetApp.openById(id) : null;
  if (!book) { book = SpreadsheetApp.create('Sidesuites team data'); props.setProperty('SHEET_ID', book.getId()); }
  Object.keys(SHEETS).forEach(name => {
    let sh = book.getSheetByName(name);
    if (!sh) { sh = book.insertSheet(name); sh.appendRow(SHEETS[name]); sh.setFrozenRows(1); sh.getRange(1, 1, 1, SHEETS[name].length).setFontWeight('bold'); }
  });
  const blank = book.getSheetByName('Sheet1'); if (blank && book.getSheets().length > 1) book.deleteSheet(blank);
  return book;
}
function append_(name, obj) {
  const cols = SHEETS[name], sh = ss_().getSheetByName(name);
  // a leading = + - @ would make the cell a formula: keep visitor text as plain text
  sh.appendRow(cols.map(c => c === 'Received' ? new Date() : clean_(obj[c])));
}
function clean_(v) { v = v == null ? '' : String(v).slice(0, 2000); return /^[=+\-@]/.test(v) ? "'" + v : v; }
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
    switch (b.action) {
      case 'waitlist': if (b.botcheck) return json_({ ok: true }); append_('Waitlist', b.data || {}); return json_({ ok: true });
      case 'sidenet_join': if (b.botcheck) return json_({ ok: true }); return json_(sidenetJoin_(b.data || {}));
      case 'sidenet_waiting': return json_({ ok: true, waiting: sidenetWaiting_(b.zip) });
      case 'sidenet_demand': return json_(sidenetDemand_(b.zip, b.miles));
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
function sidenetJoin_(d) {
  const email = String(d.email || '').trim().toLowerCase();
  if (!email || !d.name) return { ok: false, error: 'Name and email are needed.' };
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const rows = rows_('SideNet');
    const seen = rows.find(r => String(r.Email).toLowerCase() === email && r.Role === d.role);
    let member = seen ? Number(seen.Member) : rows.reduce((m, r) => Math.max(m, Number(r.Member) || 0), 0) + 1;
    if (!seen) append_('SideNet', {
      Member: member, Role: d.role === 'owner' ? 'owner' : 'renter', Name: d.name, Email: email, Phone: d.phone, ZIP: d.zip, Area: d.area,
      Address: d.address, Budget: d.budget, When: d.when, Household: d.household, Pets: d.pets, Owns: d.owns, Stage: d.stage,
      Model: d.model, 'Invited by': d.ref, Updates: d.updates, Page: d.page,
    });
    return { ok: true, member: member, ref: String(member), again: !!seen, waiting: d.role === 'owner' ? sidenetDemand_(d.zip).renters : undefined, near: d.role === 'owner' ? sidenetDemand_(d.zip) : undefined };
  } finally { lock.releaseLock(); }
}
// Renters near a ZIP code: the number owners and buyers see ("X people want to rent a Sidesuite near you").
// Honest by design: only renters who signed up in the last DEMAND_DAYS, each email counted once, whose ZIP code's
// center is within `miles` (default DEMAND_MILES) of this ZIP code's center. Counts only; never names or contacts.
const DEMAND_MILES = 3, DEMAND_DAYS = 180;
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
  const key = 'demand:' + zip + ':' + miles, cache = CacheService.getScriptCache(), hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  const here = ZIP_CENTERS[zip], since = Date.now() - DEMAND_DAYS * 864e5, seen = {};
  let near = 0, inZip = 0;
  rows_('SideNet').forEach(r => {
    if (r.Role !== 'renter') return;
    const email = String(r.Email || '').trim().toLowerCase(), at = Date.parse(r.Received);
    if (!email || seen[email] || !(at >= since)) return;
    const z = String(r.ZIP || '').trim(), there = ZIP_CENTERS[z];
    const close = z === zip || (here && there && miles_(here, there) <= miles);
    if (!close) return;
    seen[email] = true; near++; if (z === zip) inZip++;
  });
  const out = { ok: true, zip: zip, miles: miles, days: DEMAND_DAYS, renters: near, inZip: inZip, located: !!here };
  cache.put(key, JSON.stringify(out), 600);   // 10 minutes
  return out;
}
// Older call kept for pages already live: renters who asked for exactly this ZIP code.
function sidenetWaiting_(zip) {
  zip = String(zip || '').trim(); if (!/^\d{5}$/.test(zip)) return 0;
  return rows_('SideNet').filter(r => r.Role === 'renter' && String(r.ZIP) === zip).length;
}

// ---------------------------------------------------------------- one-time setup helper
// Run this once from the editor (Run > setup) to create the Sheet and grant the permissions.
function setup() { const b = ss_(); Logger.log('Sheet: ' + b.getUrl()); Logger.log('Open slots now: ' + slots_().slots.length); }
