// Tests for the iguana game's rules and its anti-cheat server. Run: node tools/iguanas/test.js
// It loads the real tools/team-backend/*.gs into a sandbox with small fakes of Google's Sheets, Cache, Properties,
// Lock, Mail and Utilities services, then plays honest rounds and tries the cheats the server must refuse.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto'), assert = require('assert');
const root = path.join(__dirname, '..', '..'), be = path.join(root, 'tools', 'team-backend');
let pass = 0; const ok = (c, m) => { assert.ok(c, m); pass++; console.log('  ok  ' + m); };

// 1. the server's copy of the rules is the browser's file
ok(fs.readFileSync(path.join(be, 'GameCore.gs'), 'utf8') === fs.readFileSync(path.join(root, 'iguanas', 'core.js'), 'utf8'), 'GameCore.gs is an exact copy of iguanas/core.js');
ok(fs.readFileSync(path.join(be, 'CatchCore.gs'), 'utf8') === fs.readFileSync(path.join(root, 'iguanas', 'catch', 'core.js'), 'utf8'), 'CatchCore.gs is an exact copy of iguanas/catch/core.js');
const Core = require(path.join(root, 'iguanas', 'core.js')), Catch = require(path.join(root, 'iguanas', 'catch', 'core.js'));

// a bot that plays like a fast person: nets the nearest visible iguana `react` ticks after it shows, `jitter` off center
function bot(seed, react, jitter, rnd) {
  const s = Core.create(seed), taps = [];
  while (!s.over) {
    let now = [];
    if (s.tick >= s.nextSwing && s.tick >= s.frozenUntil && rnd() < (react > 20 ? 0.03 : 1)) {
      const g = (s.coconuts || []).filter(c => c.landed < 0 && c.y > 200)[0] || s.iguanas.filter(g => Core.catchable(g) && g.x > 0 && g.x < 360 && g.y > 0 && g.y < 640 && g.seen >= 0 && s.tick - g.seen >= react)[0];
      if (g) { const a = rnd() * 6.283, d = jitter * rnd() + (jitter && rnd() < 0.2 ? 45 : 0); now = [[Math.max(0, Math.min(360, Math.round(g.x + Math.cos(a) * d))), Math.max(0, Math.min(640, Math.round(g.y + Math.sin(a) * d)))]]; taps.push([s.tick].concat(now[0])); }
      else if (rnd() < 0.02) { now = [[Math.round(rnd() * 360), Math.round(200 + rnd() * 400)]]; taps.push([s.tick].concat(now[0])); }   // a person also misses
    }
    Core.step(s, now);
  }
  return { taps, res: s.res };
}
// Every run is the same run: the bots, the server's Math.random, its ids and its secret all come from these fixed seeds.
function seeded(a) {   // mulberry32, as in core.js
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const SEED = 7, rnd = seeded(SEED), serverRnd = seeded(SEED + 1);

// 2. determinism: same seed and taps -> same score, every time
const b1 = bot(99, 20, 10, rnd);
ok(JSON.stringify(Core.run(99, b1.taps)) === JSON.stringify(b1.res), 'replaying a round gives exactly the score it had live');
ok(Core.run(99, b1.taps).score === Core.run(99, b1.taps).score, 'replays are deterministic');
ok(Core.validTaps(b1.taps) && !Core.validTaps([[5, 1, 1], [4, 1, 1]]) && !Core.validTaps([[0, 1.5, 1]]) && !Core.validTaps([[0, 999, 1]]) && !Core.validTaps([[2700, 1, 1]]), 'tap logs out of order, fractional, off the field or past the round are refused');
// taps faster than a swing can be made don't add swings
const spam = []; for (let t = 0; t < Core.TICKS; t++) spam.push([t, 180, 400]);
ok(Core.run(1, spam).swings <= Math.ceil(Core.TICKS / Core.COOLDOWN), 'tapping every frame gives at most one swing per 0.25 s');

// 3. the server, in a sandbox
let NOW = Date.parse('2026-12-20T12:00:00-05:00');
class FakeDate extends Date { constructor(...a) { a.length ? super(...a) : super(NOW); } static now() { return NOW; } }
function Sheet(name) { this.name = name; this.d = []; }
Sheet.prototype = {
  getLastRow() { return this.d.length; }, getLastColumn() { return this.d.reduce((m, r) => Math.max(m, r.length), 0); },
  appendRow(v) { this.d.push(v.slice()); }, setFrozenRows() {}, getDataRange() { return this.getRange(1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); },
  getRange(r, c, nr = 1, nc = 1) { const sh = this; return {
    getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(((sh.d[r - 1 + i] || [])[c - 1 + j]) ?? ''); o.push(row); } return o; },
    setValues(v) { v.forEach((row, i) => row.forEach((x, j) => { sh.d[r - 1 + i] = sh.d[r - 1 + i] || []; sh.d[r - 1 + i][c - 1 + j] = x; })); return this; },
    setValue(x) { return this.setValues([[x]]); }, setFontWeight() { return this; },
    createTextFinder(t) { let mc = true; const f = { matchCase(b) { mc = b; return f; }, matchEntireCell() { return f; },
      findAll() { const out = []; for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { const v = String(((sh.d[r - 1 + i] || [])[c - 1 + j]) ?? ''); if (mc ? v === String(t) : v.toLowerCase() === String(t).toLowerCase()) out.push({ getRow: () => r + i }); } return out; },
      findNext() { return f.findAll()[0] || null; } }; return f; } }; } };
const book = { s: {}, getSheetByName(n) { return this.s[n] || null; }, insertSheet(n) { return (this.s[n] = new Sheet(n)); }, getSheets() { return Object.values(this.s); }, deleteSheet() {}, getUrl() { return 'https://sheet'; }, getId() { return 'id'; } };
const props = { TOKEN_SECRET: 'test-secret-' + SEED }, cache = {}, mail = [];   // a fixed fake secret: it sets the daily yard
let uuids = 0;
const ctx = {
  Date: FakeDate, Math: Object.assign(Object.create(Math), { random: serverRnd }), JSON, console,
  SpreadsheetApp: { create() { return book; }, openById() { return book; } },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); } }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = String(v); }, remove: k => { delete cache[k]; } }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  MailApp: { sendEmail: m => mail.push(m) },
  ContentService: { createTextOutput: t => ({ t, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
  Logger: { log() {} },
  Utilities: {
    base64EncodeWebSafe: s => Buffer.from(typeof s === 'string' ? s : Buffer.from(s.map(b => b & 255))).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
    base64DecodeWebSafe: s => [...Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')],
    newBlob: b => ({ getDataAsString: () => Buffer.from(b).toString('utf8'), getBytes: () => [...Buffer.from(b)].map(x => x > 127 ? x - 256 : x) }),
    computeHmacSha256Signature: (v, k) => { const B = x => typeof x === 'string' ? x : Buffer.from(x.map(y => y & 255)); return [...crypto.createHmac('sha256', B(k)).update(B(v)).digest()].map(x => x > 127 ? x - 256 : x); },
    computeDigest: (alg, v) => [...crypto.createHash('sha256').update(v).digest()].map(x => x > 127 ? x - 256 : x), DigestAlgorithm: { SHA_256: 'sha256' },
    getUuid: () => crypto.createHash('sha256').update(SEED + '|' + uuids++).digest('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*/, '$1-$2-$3-$4-$5'), sleep() {},
    formatDate: (d, tz, f) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }).formatToParts(d).map(x => [x.type, x.value]));
      return f === 'u' ? String(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday) + 1) : p.year + '-' + p.month + '-' + p.day; }
  }
};
vm.createContext(ctx);
['Code.gs', 'GameCore.gs', 'CatchCore.gs', 'Game.gs'].forEach(f => vm.runInContext(fs.readFileSync(path.join(be, f), 'utf8'), ctx, { filename: f }));
const call = b => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(b) } }).t);
ctx.ss_(true);

function signUp(email, name, phone, role = 'owner', address = '1 Main St', zip = '33133') {
  assert.ok(call({ action: 'game_code', email }).ok);
  const code = mail[mail.length - 1].subject.match(/\d{6}/)[0];
  ok(!call({ action: 'game_login', email, code: '000000' }).ok, 'a wrong code is refused (' + email + ')');
  const l = call({ action: 'game_login', email, code }); assert.ok(l.ok && l.player === null);
  const j = call({ action: 'game_join', token: l.token, data: { name, phone, zip, role, address: role === 'owner' ? address : '', agree: true } }); assert.ok(j.ok, JSON.stringify(j));
  return l.token;
}
const ana = signUp('ana@example.com', 'Ana Perez', '305-555-0101'), bo = signUp('bo@example.com', 'Bo Diaz', '305-555-0102', 'owner', '2 Main St');
// ---- signing up: a Sidenet homeowner or renter, in the area Sidesuites serves
function freshToken(email) { call({ action: 'game_code', email }); const code = mail[mail.length - 1].subject.match(/\d{6}/)[0]; return call({ action: 'game_login', email, code }).token; }
const zz = freshToken('zz@example.com');
ok(/which drawing/.test(call({ action: 'game_join', token: zz, data: { name: 'Z Z', phone: '3055550199', zip: '33133', agree: true } }).error), 'sign-up needs a choice of drawing');
ok(/address where you/.test(call({ action: 'game_join', token: zz, data: { role: 'owner', name: 'Z Z', phone: '3055550199', zip: '33133', agree: true } }).error), 'a Sidesuite entrant must name the backyard they\'d use');
ok(/Broward County, the City of Miami and unincorporated Miami-Dade/.test(call({ action: 'game_join', token: zz, data: { role: 'owner', name: 'Z Z', phone: '3055550199', zip: '32801', address: '1 Orange Ave', agree: true } }).error), 'an address outside Miami-Dade and Broward is refused');
const sn = ctx.rows_('SideNet');
ok(sn.some(r => r.Email === 'ana@example.com' && r.Role === 'owner' && r.Page === 'Patio Wars' && r.Address === '1 Main St') && ctx.rows_('Iguana players')[0].Member == sn[0].Member && sn[0].Member, 'signing up makes a Sidenet profile, linked to the player');
ok(!call({ action: 'game_me', token: ana }).player.entered, 'signing up alone doesn\'t enter the drawing');
ok(!call({ action: 'game_start', token: 'x.y' }).ok, 'a forged account token is refused');
const forgedToken = Buffer.from('iguana|ana@example.com').toString('base64') + '.AAAA';
ok(call({ action: 'game_start', token: forgedToken }).auth === false, 'a token with a made-up signature is refused');

function round(token, play, wait = 46, extra = {}) {
  const st = call({ action: 'game_start', token }); assert.ok(st.ok, JSON.stringify(st));
  const p = play(st.seed); NOW += wait * 1000;
  return Object.assign(call(Object.assign({ action: 'game_submit', token, round: st.round, taps: p.taps, score: p.res.score, trusted: true }, extra)), { _st: st, _p: p });
}
// Aims within 14 units: catches average about 7 units off center. At 9 the average was 4 to 5, right on the server's
// "taps dead-center" line (GAME.minMeanOffset, 4), so honest rounds were held by chance.
const human = seed => bot(seed, 30, 14, rnd);

const a0 = round(ana, human);
ok(a0.status === 'practice' && !a0.entered && !call({ action: 'game_me', token: ana }).player.entered && call({ action: 'game_me', token: ana }).contest === 'soon', 'until a start date is set, rounds are practice and nobody is entered');
vm.runInContext("GAME.opens = '2026-12-15T00:00:00-05:00'", ctx);
const a1 = round(ana, human); if (a1.status !== 'ok') console.log(a1);
ok(a1.ok && a1.status === 'ok' && a1.score === Core.run(a1._st.seed, a1._p.taps).score, 'an honest round counts with the server\'s own score (' + a1.score + ')');
ok(a1.rank === 1, 'and it goes on the board at #1');

// claiming a bigger score than the taps earn changes nothing: the server's replay is the score
const forged = round(bo, human, 46, { score: 9999 });
ok(forged.ok && forged.score !== 9999 && forged.score === Core.run(forged._st.seed, forged._p.taps).score, 'a claimed score of 9999 is ignored; the replayed score is kept');
ok(forged.status === 'review', 'and the mismatch sends the round to review, off the board');
ok(call({ action: 'game_board' }).board.every(r => r.score !== 9999), 'the forged number never reaches the board');

// the same round can't be sent twice
const again = call({ action: 'game_submit', token: ana, round: a1._st.round, taps: a1._p.taps, score: a1.score });
ok(!again.ok, 'a round can be counted only once');

// too fast: submitted before 45 s of real time (fast-forward)
ok(/too soon/.test(round(ana, human, 30).error), 'a round sent before 45 seconds have passed is refused');
// too slow: played in slow motion
ok(/too long/.test(round(ana, human, 75).error), 'a round sent long after 45 seconds (slow motion) is refused');

// seed shopping: start two rounds, submit the older one
const s1 = call({ action: 'game_start', token: ana }), s2 = call({ action: 'game_start', token: ana }); NOW += 46000;
const p1 = human(s1.seed);
ok(/newer round/.test(call({ action: 'game_submit', token: ana, round: s1.round, taps: p1.taps, score: p1.res.score }).error), 'only the newest round can be submitted (no picking the easiest seed)');
const p2 = human(s2.seed); ok(call({ action: 'game_submit', token: ana, round: s2.round, taps: p2.taps, score: p2.res.score }).ok, 'the newest round still counts');

// someone else's round
const sb = call({ action: 'game_start', token: bo }); NOW += 46000; const pb = human(sb.seed);
ok(/another player/.test(call({ action: 'game_submit', token: ana, round: sb.round, taps: pb.taps, score: pb.res.score }).error), 'a player can\'t submit another player\'s round');

// a perfect bot: reacts in 2 frames, taps dead center, never misses -> review, not the board
const perfect = round(bo, seed => bot(seed, 2, 0, rnd));
ok(perfect.status === 'review' && !perfect.newBest, 'a superhuman bot round is held for review (' + perfect.score + ' pts)');
const board = call({ action: 'game_board' }).board;
ok(board.every(r => r.name !== 'Bo D.'), 'and it is not on the public board');
ok(board.every(r => !/@|\d{3}-/.test(r.name)) && board.some(r => r.name === 'Ana P.'), 'the board shows first name and last initial, never emails or phones');
ok(!call({ action: 'game_review', team: 'nope', round: perfect._st.round, status: 'approved' }).ok, 'only the team can approve a held round');
ok(call({ action: 'game_admin', team: 'nope' }).auth === false, 'only the team can see the admin list');

// garbage taps
const st = call({ action: 'game_start', token: ana }); NOW += 46000;
ok(/damaged/.test(call({ action: 'game_submit', token: ana, round: st.round, taps: [[10, 50, 50], [5, 50, 50]], score: 0 }).error), 'a doctored tap log is refused');

// untrusted (script-generated) clicks are flagged
const un = round(ana, human, 46, { trusted: false });
ok(un.status === 'review', 'rounds with script-generated clicks are held for review');

// rate limit
for (let i = 0; i < 40; i++) call({ action: 'game_start', token: bo });
ok(call({ action: 'game_start', token: bo }).error === 'limit', 'starts are capped per hour');
NOW += 3600e3;

// ties: same score -> fewer swings wins -> earlier wins. Two players are never tied on the board.
const rows = ctx.ranked_();
ok(rows.every((r, i) => i === 0 || Number(rows[i - 1].Best) > Number(r.Best) || (Number(rows[i - 1].Best) === Number(r.Best) && (Number(rows[i - 1]['Best swings']) < Number(r['Best swings']) || String(rows[i - 1]['Best at']) <= String(r['Best at'])))), 'the board order breaks ties by swings, then by time');

// a score above the review line waits for the team, even if it looks human
NOW += 3600e3; vm.runInContext('GAME.reviewAbove.net = 40', ctx);
const big = round(ana, human);
ok(big.score > 40 && big.status === 'review', 'a human-looking score above the review line (' + big.score + ' > 40) is checked by the team first');
vm.runInContext('GAME.reviewAbove.net = 150', ctx);
// the team approves it after watching the replay: then it counts
const cnt = vm.runInContext('ranked_().length', ctx);
ok(vm.runInContext("check_ = () => true; true", ctx) && call({ action: 'game_review', team: 't', round: big._st.round, status: 'approved' }).ok, 'the team can approve a held round');
ok(call({ action: 'game_board' }).board.some(r => r.name === 'Ana P.' && r.score >= big.score), 'an approved round goes on the board');
ok(call({ action: 'game_player', team: 't', player: 2, status: 'disqualified' }).ok && call({ action: 'game_start', token: bo }).error === 'disqualified', 'a disqualified player can\'t start contest rounds');

// ---- combos, the boss and the gold coconut are part of the replayed rules
const full = bot(5, 2, 0, () => 0.5);   // 0.5: never takes the bot's random stray swing, which could break the combo
ok(full.res.boss === 1 && full.res.coconut === 1 && full.res.maxStreak >= 15, 'a perfect round beats the boss, nets the gold coconut and builds a combo');
ok(Core.run(5, full.taps).score === full.res.score, 'combo points replay exactly');
ok(Core.mult({ streak: 4 }) === 1 && Core.mult({ streak: 5 }) === 2 && Core.mult({ streak: 15 }) === 4 && Core.mult({ streak: 40 }) === 4, 'combo: x2 after 5 in a row, up to x4');

// ---- weekly board and today's yard
NOW = Date.parse('2026-12-21T10:00:00-05:00');   // a Monday
const wk = round(ana, human);
let bd = call({ action: 'game_board', token: ana });
ok(wk.status === 'ok' && bd.week.some(r => r.name === 'Ana P.' && r.score === wk.score) && bd.youWeek === 1, 'a counted round goes on this week\'s board (' + wk.score + ')');
NOW += 7 * 864e5;
bd = call({ action: 'game_board', token: ana });
ok(!bd.week.some(r => r.name === 'Ana P.') && bd.board.some(r => r.name === 'Ana P.'), 'a new week starts an empty weekly board; the contest board keeps the best');
let bo2; const d1 = call({ action: 'game_start', token: ana, mode: 'daily' }), d1b = call({ action: 'game_start', token: bo2 = signUp('cy@example.com', 'Cy Lopez', '305-555-0103'), mode: 'daily' });
ok(d1.ok && d1b.ok && d1.seed === d1b.seed, 'today\'s yard is the same yard for everyone');
ok(call({ action: 'game_start', token: ana, mode: 'daily' }).error === 'daily-done', 'one try a day: starting today\'s yard again is refused, even before the first try ends');
const dp = human(d1.seed); NOW += 46000;
const dr = call({ action: 'game_submit', token: ana, round: d1.round, taps: dp.taps, score: dp.res.score, trusted: true });
bd = call({ action: 'game_board', token: ana });
ok(dr.ok && dr.mode === 'daily' && bd.day.some(r => r.name === 'Ana P.' && r.score === dr.score) && bd.youDay === 1, 'the daily try goes on today\'s board');
ok(!bd.week.some(r => r.name === 'Ana P.'), 'and does not count toward the weekly or contest boards');
NOW += 864e5;
ok(call({ action: 'game_start', token: ana, mode: 'daily' }).ok && call({ action: 'game_board' }).day.length === 0, 'the next day has a new yard and an empty daily board');
ok(call({ action: 'game_lot', token: ana, likelihood: 'Highly likely', address: '1 Main St' }).ok && !call({ action: 'game_lot', token: ana, likelihood: '<b>x</b>' }).ok, 'the yard check result is saved, and only known ratings are accepted');
ok(call({ action: 'game_lot', token: ana, likelihood: 'Likely', address: '1 Main St', county: 'Miami-Dade', slug: 'miami', area: 'Miami (City)' }).inArea === 'Yes'
  && call({ action: 'game_lot', token: ana, likelihood: 'Likely', address: '1 Main St', county: 'Broward', slug: 'fort-lauderdale', area: 'Fort Lauderdale' }).inArea === 'Yes'
  && call({ action: 'game_lot', token: ana, likelihood: 'Likely', address: '1 Main St', county: 'Miami-Dade', slug: 'unincorporated-miami-dade', area: 'Unincorporated Miami-Dade' }).inArea === 'Yes', 'the City of Miami, Broward and unincorporated Miami-Dade are in the service area');
ok(call({ action: 'game_me', token: ana }).player.entered, 'one played round enters the drawing');
// more entrants: a renter; a second account with Ana's phone; a homeowner in a Miami-Dade city Sidesuites doesn't serve; one who never plays
const dee = signUp('dee@example.com', 'Dee Ruiz', '954-555-0104', 'renter', '', '33301'), eve = signUp('eve@example.com', 'Eve Perez', '305-555-0101', 'owner', '9 Bay Rd');
const fay = signUp('fay@example.com', 'Fay Gil', '305-555-0106', 'owner', '5 Ocean Dr', '33180');
ok(ctx.rows_('SideNet').some(r => r.Email === 'dee@example.com' && r.Role === 'renter' && r.ZIP == '33301'), 'a renter signs up with the ZIP where they want to rent, and gets a Sidenet renter profile');
ok(call({ action: 'game_lot', token: fay, likelihood: 'Likely', address: '5 Ocean Dr', county: 'Miami-Dade', slug: 'aventura', area: 'Aventura' }).inArea === 'No', 'a Miami-Dade city Sidesuites doesn\'t serve is outside the area');
[dee, eve, fay].forEach(t => { NOW += 3600e3; round(t, human); });
ok(/after the contest closes/.test(call({ action: 'game_draw', team: 't', pool: 'owner' }).error), 'the drawing can\'t run while the contest is open');
const ad = call({ action: 'game_admin', team: 't' });
ok(ad.pools.owner === 2 && ad.pools.renter === 1, 'each pool holds one entry per phone and nobody who never played; a backyard outside the area doesn\'t block entry, since the winner picks the yard (' + JSON.stringify(ad.pools) + ')');
ok(ad.demand.owners >= 4 && ad.demand.renters === 1 && ad.demand.renterZips[0].zip == '33301', 'the team sees demand by area and renter ZIP');

// ---- Lluvia de Iguanas (catch and dodge), with the contest switched to it
// a person-like player: heads for the lowest iguana, a little late and a little off, and sidesteps close coconuts sometimes
function catcher(seed, lag, jitter, dodge) {
  const s = Catch.create(seed), log = []; let last = -1;
  while (!s.over) {
    let now = [];
    if (s.tick % lag === 0) {
      let best = null; for (const t of s.things) if ((t.kind === 'iguana' || t.kind === 'gold') && t.y < Catch.NET_Y && (!best || t.y > best.y)) best = t;
      let tx = best ? best.x + (rnd() - 0.5) * jitter : s.x;
      for (const t of s.things) if (t.kind === 'coconut' && t.y > 420 && Math.abs(t.x - tx) < 40 && rnd() < dodge) tx += t.x < tx ? 50 : -50;
      tx = Math.max(0, Math.min(360, Math.round(tx)));
      if (tx !== last) { now = [[tx]]; log.push([s.tick, tx]); last = tx; }
    }
    Catch.step(s, now);
  }
  return { taps: log, res: s.res };
}
const cb = catcher(42, 6, 30, 0.7);
ok(JSON.stringify(Catch.run(42, cb.taps)) === JSON.stringify(cb.res), 'Lluvia de Iguanas: replaying a round gives exactly the score it had live');
ok(!Catch.validTaps([[3, 10], [2, 10]]) && !Catch.validTaps([[0, 400]]) && !Catch.validTaps([[0, 1, 2]]), 'Lluvia de Iguanas: doctored move logs are refused');
ok(call({ action: 'game_start', token: ana, game: 'catch' }).error === 'game', 'only the game the contest runs on can start contest rounds');
vm.runInContext("GAME.game = 'catch'", ctx);
ok(call({ action: 'game_start', token: ana }).error === 'game', 'once the contest moves to the other game, the net game is practice');
const lr = (() => { const st = call({ action: 'game_start', token: ana, game: 'catch' }); const p = catcher(st.seed, 6, 30, 0.7); NOW += Math.ceil(p.res.ticks / 60 + 1) * 1000;
  return Object.assign(call({ action: 'game_submit', token: ana, game: 'catch', round: st.round, taps: p.taps, score: p.res.score, trusted: true }), { _st: st, _p: p }); })();
ok(lr.ok && lr.score === Catch.run(lr._st.seed, lr._p.taps).score, 'Lluvia de Iguanas: an honest round counts with the server\'s own score (' + lr.score + ', ' + Math.round(lr._p.res.ticks / 60) + ' s)');
const lf = (() => { const st = call({ action: 'game_start', token: ana, game: 'catch' }); const p = catcher(st.seed, 6, 30, 0.7); NOW += Math.ceil(p.res.ticks / 60 + 1) * 1000;
  return call({ action: 'game_submit', token: ana, game: 'catch', round: st.round, taps: p.taps, score: 500, trusted: true }); })();
ok(lf.ok && lf.score !== 500 && lf.status === 'review', 'Lluvia de Iguanas: a claimed score is ignored and the round is held for review');
const le = (() => { const st = call({ action: 'game_start', token: ana, game: 'catch' }); const p = catcher(st.seed, 6, 30, 0.7); NOW += Math.floor(p.res.ticks / 60 / 2) * 1000;
  return call({ action: 'game_submit', token: ana, game: 'catch', round: st.round, taps: p.taps, score: p.res.score, trusted: true }); })();
ok(/too soon/.test(le.error), 'Lluvia de Iguanas: a round sent faster than it could be played is refused');
const lb = (() => { const st = call({ action: 'game_start', token: ana, game: 'catch' }); const p = catcher(st.seed, 1, 0, 1); NOW += Math.ceil(p.res.ticks / 60 + 1) * 1000;
  return Object.assign(call({ action: 'game_submit', token: ana, game: 'catch', round: st.round, taps: p.taps, score: p.res.score, trusted: true }), { _p: p }); })();
ok(lb.score <= 60 || lb.status === 'review', 'Lluvia de Iguanas: a bot\'s high score (' + lb.score + ') waits for review');
vm.runInContext("GAME.game = 'net'", ctx);

// after the close, rounds are practice
NOW = Date.parse('2027-02-01T08:00:00-05:00');
const late = round(ana, human);
ok(late.status === 'practice' && !late.newBest, 'rounds started after the contest closes are practice only');
vm.runInContext('check_ = t => t === "t"', ctx);
ok(call({ action: 'game_draw', team: 'nope', pool: 'owner' }).auth === false, 'only the team can run the drawing');
const dr1 = call({ action: 'game_draw', team: 't', pool: 'owner' }), dr2 = call({ action: 'game_draw', team: 't', pool: 'renter' });
const dw = dr2.drawings.find(d => d.pool === 'owner'), rw = dr2.drawings.find(d => d.pool === 'renter');
ok(dr1.ok && dw.picks[0].order === 'Winner' && dw.picks.length === 2 && dw.picks.map(x => x.email).sort().join() === 'ana@example.com,fay@example.com' && rw.picks[0].email === 'dee@example.com', 'after the close the team draws a winner and alternates from each pool');
ok(!call({ action: 'game_draw', team: 't', pool: 'owner' }).ok, 'each pool is drawn once: no re-draws');
ok(JSON.stringify(ctx.drawOrder_(dw.seed, 50, 11)) === JSON.stringify(ctx.drawOrder_(dw.seed, 50, 11)) && new Set(ctx.drawOrder_('abc', 50, 50)).size === 50, 'the order follows from the saved seed alone, and never picks a name twice');
const hits = new Array(5).fill(0); for (let i = 0; i < 5000; i++) hits[ctx.drawOrder_('s' + i, 5, 1)[0]]++;
ok(hits.every(h => h > 880 && h < 1120), 'every entrant has the same chance (' + hits.join(', ') + ' wins in 5000 draws of 5)');

console.log('\n' + pass + ' checks passed');
