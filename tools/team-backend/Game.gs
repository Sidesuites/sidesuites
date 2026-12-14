/**
 * The iguana games: Patio Wars (sidesuites.com/iguanas/) and Lluvia de Iguanas (/iguanas/catch/).
 * Accounts, rounds, leaderboards and the prize drawings. One of the two runs the contest (GAME.game below).
 *
 * Why a score can't be faked:
 *   1. The browser never reports a score. It sends the round's tap or move log; this script replays the round with
 *      GameCore.gs or CatchCore.gs (the same rules file the game runs) from the seed IT handed out, and keeps its own score.
 *   2. Every round starts here (game_start): a random seed, a round id and the start time are kept on the server.
 *      A round id counts once. Only an account's newest round can be submitted, so nobody can fetch many seeds
 *      and play only the easy one, and starts are capped per hour.
 *   3. Time is checked on the server's clock: a 45-second round can't be submitted sooner than 45 s after it
 *      started (no fast-forward) or much later (no slow motion).
 *   4. Rounds that look automated (reactions faster than people react, taps dead-center every time, no misses
 *      over many swings, a score the browser computed differently) go to the team for review and stay off the
 *      board until approved.
 *   5. One verified email per player (6-digit code), with name, phone and ZIP kept for duplicate checks.
 *   5b. Each Sidenet sign-up is one person, entering one of two drawings, with a verified email and a phone. Sidesuite
 *      entrants name the backyard they'd use (any property in the service area, theirs or not). One entry per phone.
 *   6. The prizes are NOT decided by score. Everyone who signs up and plays at least one round while the contest is
 *      open is entered once in a random drawing: a free Sidesuite for a backyard of the winner's choice (the owner of
 *      that property hosts it and shares the rent, under the Sidesuite Host Agreement), or 6 months of free rent.
 *      The score and the leaderboards are for fun. The drawing runs here after the contest closes (game_draw), with a
 *      random seed that is saved with the list it drew from, so the team can show how each name was picked.
 */

// ---------------------------------------------------------------- contest settings (edit here)
const GAME = {
  game: 'net',                                 // which game the contest runs on: 'net' (Patio Wars, /iguanas/)
                                               // or 'catch' (Lluvia de Iguanas, /iguanas/catch/). The other one is practice only.
  opens: '',                                   // ISO date-time when rounds start entering people, e.g. '2027-01-05T00:00:00-05:00'.
                                               // '' = not open yet: people can sign up and play, but nobody is entered
                                               // until a date is set here (after the official rules are filed with FDACS).
  closes: '2027-01-31T23:59:59-05:00',         // last moment a round can START and still count (11:59 pm ET)
  startsPerHour: 40,                           // rounds one player can start in an hour
  board: 50,                                   // rows on the public leaderboard
  finalists: 5,
  weeklyWinners: 3,                            // top scores each week (Monday-Sunday, ET) shown to the team for weekly prizes
  dailyBoard: 20, weekBoard: 20,
  // automated-play checks (a round over any of these goes to review, not the board)
  minMedianReact: 12,                          // ticks (1/60 s): median time from an iguana showing to being netted
  minFastShare: 0.35, fastReact: 9,            // share of catches faster than 9 ticks (0.15 s)
  minMeanOffset: 4,                            // field units: average distance from the tap to the iguana's center
  perfectSwings: 45,                           // this many swings with no miss at all
  reviewAbove: { net: 250, catch: 60 },        // any score above this gets a look from the team first. Set it from playtests:
                                               // just above the best scores real people get.
  // The drawings. Each pool is drawn once, after the contest closes: a winner and this many alternates, in order.
  prizes: { owner: 'A Sidesuite installed in a backyard of the winner\'s choice', renter: '6 months of free rent in a Sidesuite' },
  alternates: 10,
};
// Where Sidesuites builds (from Check My Lot's answer). The winner of the Sidesuite must place it in one of these.
// Broward County (every city in it), the City of Miami, and unincorporated Miami-Dade.
function serviceArea_(county, slug, name, likelihood) {
  if (likelihood === 'Outside service area') return 'No';
  if (/^broward$/i.test(String(county || '')) || /broward/i.test(String(slug || ''))) return 'Yes';
  if (slug === 'miami' || slug === 'unincorporated-miami-dade') return 'Yes';
  if (/^(Miami \(City\)|City of Miami|Miami)$/i.test(String(name || '').trim()) || /^Unincorporated Miami-Dade/i.test(String(name || ''))) return 'Yes';
  return county || slug || name ? 'No' : 'Not checked';
}
// ZIP codes in Miami-Dade and Broward (the ZIP_CENTERS list in Code.gs): the first check, before the yard check.
function areaZip_(zip) { return typeof ZIP_CENTERS !== 'undefined' && Object.prototype.hasOwnProperty.call(ZIP_CENTERS, zip); }
// The two Sheet tabs, 'Iguana players' and 'Iguana rounds', are listed in SHEETS in Code.gs.

// The rules of each game (GameCore.gs and CatchCore.gs, copies of iguanas/core.js and iguanas/catch/core.js).
function cores_() { return { net: IguanaCore, catch: CatchCore }; }

function gameAction_(b) {
  switch (b.action) {
    case 'game_code': return gameCode_(b.email);
    case 'game_login': return gameLogin_(b.email, b.code);
    case 'game_join': if (b.botcheck) return { ok: false, error: 'bot' }; return gameJoin_(b.token, b.data || {});
    case 'game_me': return gameMe_(b.token);
    case 'game_start': return gameStart_(b.token, b.game, b.mode);
    case 'game_lot': return gameLot_(b.token, b.address, b.likelihood, b.folio, { county: b.county, slug: b.slug, name: b.area });
    case 'game_submit': return gameSubmit_(b.token, b.round, b.taps, b.score, b.trusted);
    case 'game_board': return gameBoard_(b.token);
    case 'game_admin': return gameAdmin_(b.team);
    case 'game_review': return gameReview_(b.team, b.round, b.status);
    case 'game_player': return gamePlayerStatus_(b.team, b.player, b.status);
    case 'game_draw': return gameDraw_(b.team, b.pool);
  }
  return null;
}

// ---------------------------------------------------------------- accounts
function playerToken_(email) { const p = 'iguana|' + email; return Utilities.base64EncodeWebSafe(p) + '.' + sign_(p); }
function playerOf_(token) {
  const [p, sig] = String(token || '').split('.'); if (!p || !sig) return '';
  let payload = ''; try { payload = Utilities.newBlob(Utilities.base64DecodeWebSafe(p)).getDataAsString(); } catch (e) { return ''; }
  return sign_(payload) === sig && payload.indexOf('iguana|') === 0 ? payload.slice(7) : '';
}
function gameSheet_(name) { return ss_().getSheetByName(name); }
function playerRow_(email) {
  const sh = gameSheet_('Iguana players'), head = head_(sh), hit = emailRows_(sh, head, email)[0];
  return hit ? { sh: sh, head: head, row: hit.row, v: hit.v, r: hit.r } : { sh: sh, head: head };
}
function gameCode_(email) {
  email = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) return { ok: false, error: 'email' };
  const cache = CacheService.getScriptCache();
  if (cache.get('gcodewait:' + email)) return { ok: false, error: 'wait' };
  const hour = Number(cache.get('gcodehour:' + email) || 0); if (hour >= 5) return { ok: false, error: 'wait' };
  const code = String(Math.floor(100000 + Math.random() * 900000));
  cache.put('gcode:' + email, JSON.stringify({ code: code, tries: 0 }), 600);
  cache.put('gcodewait:' + email, '1', 60); cache.put('gcodehour:' + email, String(hour + 1), 3600);
  MailApp.sendEmail({ to: email, name: 'Sidesuites', subject: 'Your iguana game code: ' + code,
    body: 'Your code for Patio Wars is ' + code + '.\n\nIt works for 10 minutes. If you didn\'t ask for it, you can ignore this email.\n\nSidesuites\nhttps://sidesuites.com/iguanas/' });
  return { ok: true };
}
function gameLogin_(email, code) {
  email = String(email || '').trim().toLowerCase(); code = String(code || '').replace(/\D/g, '');
  const cache = CacheService.getScriptCache(), key = 'gcode:' + email, hit = cache.get(key);
  if (!hit) return { ok: false, error: 'code' };
  const c = JSON.parse(hit);
  if (c.code !== code) { c.tries++; if (c.tries >= 5) cache.remove(key); else cache.put(key, JSON.stringify(c), 600); Utilities.sleep(300); return { ok: false, error: 'code' }; }
  cache.remove(key);
  const p = playerRow_(email);
  return { ok: true, token: playerToken_(email), player: p.r ? publicPlayer_(p.r) : null, contest: contestState_() };
}
function publicPlayer_(r) {
  return { name: r.Name, handle: r.Handle, best: Number(r.Best) || 0, rounds: Number(r.Rounds) || 0, status: r.Status || 'ok', player: Number(r.Player),
    role: roleOf_(r), entered: !!r.Entered, area: r['In service area'] || '', member: Number(r.Member) || undefined };
}
function roleOf_(r) { return r.Role || (r.Homeowner === 'No' ? 'renter' : r.Homeowner ? 'owner' : ''); }
function gameJoin_(token, d) {
  const email = playerOf_(token); if (!email) return { ok: false, auth: false, error: 'Please log in again.' };
  const role = d.role === 'owner' ? 'owner' : d.role === 'renter' ? 'renter' : '';
  const name = String(d.name || '').trim().slice(0, 80), zip = String(d.zip || '').replace(/\D/g, '').slice(0, 5);
  const address = String(d.address || '').trim().slice(0, 160), move = String(d.move || '').slice(0, 40);
  const phone = String(d.phone || '').replace(/[^\d+]/g, '').slice(0, 20), handle = String(d.handle || '').replace(/[^\w.@-]/g, '').slice(0, 30);
  if (!role) return { ok: false, error: 'Choose which drawing to enter.' };
  const owns = ['Mine', 'Family', 'Friend', 'Not sure'].indexOf(d.owns) >= 0 ? d.owns : '';
  if (!name || zip.length !== 5 || phone.replace(/\D/g, '').length < 10) return { ok: false, error: 'Name, phone and ZIP code are needed.' };
  if (role === 'owner' && address.length < 6) return { ok: false, error: 'Enter the address where you\'d put the Sidesuite.' };
  if (!areaZip_(zip)) return { ok: false, error: role === 'owner'
    ? 'Sidesuites builds in Broward County, the City of Miami and unincorporated Miami-Dade, so the backyard needs to be in one of those.'
    : 'Sidesuites are in Broward County, the City of Miami and unincorporated Miami-Dade. Enter a ZIP code there where you\'d like to rent.' };
  if (!d.agree) return { ok: false, error: 'Please agree to the official rules.' };
  let out, lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const p = playerRow_(email);
    if (p.r) return { ok: true, player: publicPlayer_(p.r) };
    const n = Number(PropertiesService.getScriptProperties().getProperty('LAST_IGUANA') || 0) + 1;
    PropertiesService.getScriptProperties().setProperty('LAST_IGUANA', String(n));
    append_('Iguana players', { Joined: new Date().toISOString(), Player: n, Email: email, Name: name, Handle: handle, Phone: phone, ZIP: zip, Homeowner: role === 'owner' ? (owns || 'Not sure') : 'No',
      Updates: d.updates ? 'Yes' : 'No', Agreed: new Date().toISOString(), Status: 'ok', Rounds: 0, Best: '', Updated: new Date(), Address: role === 'owner' ? address : '',
      Role: role, 'In service area': role === 'owner' ? 'Not checked' : 'Yes', Move: move, 'Supports ADUs': d.support ? 'Yes' : '' });
    out = { ok: true, contest: contestState_(), player: { name: name, handle: handle, best: 0, rounds: 0, status: 'ok', player: n, role: role, entered: false } };
  } finally { lock.releaseLock(); }
  // the same person becomes a Sidenet member (homeowner or renter profile), after the game's lock is let go
  try {
    const m = sidenetJoin_({ role: role, name: name, email: email, phone: phone, zip: zip, address: role === 'owner' ? address : '', owns: role === 'owner' ? (owns || 'Not sure') : '',
      updates: d.updates ? 'Yes' : 'No', move: move, page: 'Patio Wars', stage: 'Patio Wars sign-up' });
    if (m && m.member) {
      out.player.member = m.member;
      const lk = LockService.getScriptLock(); lk.waitLock(10000);
      try { const q = playerRow_(email); if (q.r) writePlayer_(q, { Member: m.member }); } finally { lk.releaseLock(); }
    }
  } catch (e) { /* the game account stands even if the Sidenet row couldn't be written; the team can add it */ }
  return out;
}
// The yard check's rating from Check My Lot (run in the player's browser at sign-up). It's the player's own report:
// the team checks the winner's yard again before awarding the prize.
const LOT_RATINGS = ['Highly likely', 'Likely', 'Unlikely', 'Outside service area', 'Address not found', 'Not checked'];
function gameLot_(token, address, likelihood, folio, where) {
  const email = playerOf_(token); if (!email) return { ok: false, auth: false };
  if (LOT_RATINGS.indexOf(likelihood) < 0) return { ok: false, error: 'rating' };
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const p = playerRow_(email); if (!p.r) return { ok: false, error: 'join' };
    where = where || {};
    const inArea = serviceArea_(String(where.county || '').slice(0, 40), String(where.slug || '').slice(0, 60), String(where.name || '').slice(0, 80), likelihood);
    writePlayer_(p, { Address: clean_(String(address || '').slice(0, 160)), 'Lot check': likelihood, Folio: clean_(String(folio || '').slice(0, 30)),
      Area: clean_(String(where.name || where.county || '').slice(0, 80)), 'In service area': inArea, Updated: new Date() });
    return { ok: true, inArea: inArea };
  } finally { lock.releaseLock(); }
}
// Dates in Eastern Time, kept as labels ('Day 2026-12-20', 'Week of 2026-12-14', the week named by its Monday) so the
// Sheet keeps them as text and never turns them into dates in its own time zone.
function boardKey_() { return 'gboard:' + ymdET_(Date.now()); }   // the cached boards, per day so midnight resets them
function ymdET_(ms) { return Utilities.formatDate(new Date(ms), 'America/New_York', 'yyyy-MM-dd'); }
function dayET_(ms) { return 'Day ' + ymdET_(ms); }
function weekET_(ms) {
  const d = ymdET_(ms), dow = Number(Utilities.formatDate(new Date(ms), 'America/New_York', 'u'));   // 1 = Monday
  const t = Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - (dow - 1) * 864e5;
  return 'Week of ' + new Date(t).toISOString().slice(0, 10);
}
// Today's yard: the same seed for everyone today, made from the script's secret so nobody can work it out ahead.
function dailySeed_(day) {
  const b = Utilities.computeHmacSha256Signature('daily|' + day, secret_());
  return (((b[0] & 255) << 24) | ((b[1] & 255) << 16) | ((b[2] & 255) << 8) | (b[3] & 255)) >>> 0;
}
function gameMe_(token) {
  const email = playerOf_(token); if (!email) return { ok: false, auth: false };
  const p = playerRow_(email);
  return { ok: true, player: p.r ? publicPlayer_(p.r) : null, contest: contestState_() };
}

// ---------------------------------------------------------------- rounds
function contestState_(at) {
  at = at || Date.now();
  if (!GAME.opens || at < Date.parse(GAME.opens)) return 'soon';
  return at <= Date.parse(GAME.closes) ? 'open' : 'closed';
}
function gameStart_(token, game, mode) {
  const email = playerOf_(token); if (!email) return { ok: false, auth: false, error: 'Please log in again.' };
  if ((game || 'net') !== GAME.game) return { ok: false, error: 'game' };
  const p = playerRow_(email); if (!p.r) return { ok: false, error: 'join' };
  if (p.r.Status === 'disqualified') return { ok: false, error: 'disqualified' };
  const cache = CacheService.getScriptCache(), hk = 'gstarts:' + email + ':' + Math.floor(Date.now() / 3600e3), n = Number(cache.get(hk) || 0);
  if (n >= GAME.startsPerHour) return { ok: false, error: 'limit' };
  cache.put(hk, String(n + 1), 3700);
  const now = Date.now(), round = Utilities.getUuid(), day = dayET_(now), isDaily = mode === 'daily';
  if (isDaily) {   // one try a day: the try is used up when it starts, so quitting a bad start doesn't give another
    if (String(p.r.Day || '') === day) return { ok: false, error: 'daily-done', score: p.r['Day score'] };
    const lock = LockService.getScriptLock(); lock.waitLock(10000);
    try { const q = playerRow_(email); writePlayer_(q, { Day: day, 'Day score': '', 'Day swings': '', 'Day at': '' }); } finally { lock.releaseLock(); }
  }
  const seed = isDaily ? dailySeed_(day) : Math.floor(Math.random() * 4294967296) >>> 0;
  cache.put('ground:' + round, JSON.stringify({ email: email, seed: seed, at: now, game: GAME.game, mode: isDaily ? 'daily' : '', day: day }), 1800);
  cache.put('gcur:' + email, round, 1800);   // only the newest round can be submitted
  return { ok: true, round: round, seed: seed, contest: contestState_(now) };
}
function median_(a) { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
// Signs that a machine played. Each one sends the round to review; none of them alone means cheating.
function assess_(game, res, browserScore, trusted, secs) {
  const f = [], react = (res.react || []).filter(x => x >= 0), offs = res.offs || [];
  if (react.length >= 10 && median_(react) < GAME.minMedianReact) f.push('fast reactions (median ' + Math.round(median_(react) * 1000 / 60) + ' ms)');
  if (react.length >= 10 && react.filter(x => x < GAME.fastReact).length / react.length > GAME.minFastShare) f.push('many catches under 150 ms');
  if (offs.length >= 10 && offs.reduce((a, b) => a + b, 0) / offs.length < GAME.minMeanOffset) f.push('taps dead-center');
  if (game === 'net' && res.swings >= GAME.perfectSwings && res.misses === 0 && res.tails === 0) f.push('no misses in ' + res.swings + ' swings');
  if (game === 'catch' && res.catches >= 30 && res.escaped === 0 && res.hits === 0) f.push('caught every iguana and dodged every coconut');
  if (Number(browserScore) !== res.score) f.push('browser said ' + browserScore);
  if (trusted === false) f.push('taps not from a real screen or mouse');
  if (res.score > GAME.reviewAbove[game]) f.push('score above ' + GAME.reviewAbove[game]);
  return f;
}
function gameSubmit_(token, round, taps, browserScore, trusted) {
  const email = playerOf_(token); if (!email) return { ok: false, auth: false, error: 'Please log in again.' };
  const cache = CacheService.getScriptCache(), raw = cache.get('ground:' + String(round || ''));
  if (!raw) return { ok: false, error: 'This round expired or was already counted.' };
  const r = JSON.parse(raw);
  if (r.email !== email) return { ok: false, error: 'This round belongs to another player.' };
  if (cache.get('gcur:' + email) !== round) { cache.remove('ground:' + round); return { ok: false, error: 'A newer round was started, so this one no longer counts.' }; }
  cache.remove('ground:' + round); cache.remove('gcur:' + email);   // a round counts once
  const game = r.game || 'net', core = cores_()[game], now = Date.now(), secs = (now - r.at) / 1000;
  if (!core.validTaps(taps)) return { ok: false, error: 'This round\'s data was damaged, so it doesn\'t count.' };
  // the round lasted as long as its replay says (Lluvia de Iguanas ends early when the hearts run out), by the server's clock
  const res = core.run(r.seed, taps), played = (res.ticks || core.TICKS) / core.FPS, state = contestState_(r.at);
  if (secs < played) return { ok: false, error: 'This round ended too soon to count.' };
  if (secs > played + 15) return { ok: false, error: 'This round took too long to arrive, so it doesn\'t count. Check your connection and play again.' };
  res.swings = game === 'net' ? res.swings : res.escaped;   // the tiebreak: fewer swings, or fewer iguanas that got away
  const flags = assess_(game, res, browserScore, trusted, secs);
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const p = playerRow_(email); if (!p.r) return { ok: false, error: 'join' };
    const isDaily = r.mode === 'daily', week = weekET_(r.at);
    if (isDaily) return dailySubmit_(p, r, round, res, flags, taps, browserScore, secs, game);
    const best = Number(p.r.Best) || 0, swingsBest = Number(p.r['Best swings']) || 0;
    const better = p.r.Best === '' || res.score > best || (res.score === best && res.swings < swingsBest);
    const sameWeek = String(p.r.Week || '') === week, wBest = Number(p.r['Week best']) || 0;
    const weekBetter = !sameWeek || p.r['Week best'] === '' || res.score > wBest || (res.score === wBest && res.swings < Number(p.r['Week swings']));
    const counts = state === 'open' && p.r.Status !== 'disqualified';
    const status = !counts ? 'practice' : flags.length ? 'review' : 'ok';
    // keep the rounds that matter: new personal bests and anything for review (with taps, so the team can watch them)
    if (counts && (flags.length || better || weekBetter) && res.score > 0) {
      append_('Iguana rounds', { Game: game, Mode: 'contest', Week: week, Round: round, Player: p.r.Player, Email: email, Score: res.score, Catches: res.catches, Golds: res.golds,
        Neighbors: res.neighbors, Tails: res.tails, Swings: res.swings, Misses: res.misses, Status: status, Flags: flags.join('; '),
        Seed: String(r.seed), Started: new Date(r.at).toISOString(), Seconds: Math.round(secs * 10) / 10, 'Browser score': browserScore,
        Taps: JSON.stringify(taps) });
    }
    const set = { Rounds: (Number(p.r.Rounds) || 0) + 1, Updated: new Date() };
    const enters = counts && !p.r.Entered; if (enters) set.Entered = new Date(r.at).toISOString();   // one played round = in the drawing
    if (status === 'ok' && better) Object.assign(set, { Best: res.score, 'Best swings': res.swings, 'Best at': new Date(now).toISOString(), 'Best round': round });
    if (status === 'ok' && weekBetter && res.score > 0) Object.assign(set, { Week: week, 'Week best': res.score, 'Week swings': res.swings, 'Week at': new Date(now).toISOString() });
    writePlayer_(p, set);
    if (status === 'ok' && (better || weekBetter)) cache.remove(boardKey_());
    const out = { ok: true, score: res.score, result: { catches: res.catches, golds: res.golds, neighbors: res.neighbors, tails: res.tails, swings: res.swings, escaped: res.escaped, hits: res.hits },
      status: status, best: set.Best != null ? set.Best : best, newBest: status === 'ok' && better, entered: !!(p.r.Entered || enters), newlyEntered: enters, role: roleOf_(p.r) };
    out.rank = rankOf_(email);
    return out;
  } finally { lock.releaseLock(); }
}
function writePlayer_(p, set) {
  const v = p.v.map(x => typeof x === 'string' ? clean_(x) : x);
  Object.keys(set).forEach(k => { const c = p.head.indexOf(k); if (c >= 0) v[c] = set[k]; });
  p.sh.getRange(p.row, 1, 1, v.length).setValues([v]);
}

// Today's yard: the one try is scored and goes on the daily board (unless it needs review). It never touches the
// contest or weekly boards: everyone sees the same yard today, so a second account could scout it.
function dailySubmit_(p, r, round, res, flags, taps, browserScore, secs, game) {
  const status = p.r.Status === 'disqualified' ? 'practice' : flags.length ? 'review' : 'ok';
  if (res.score > 0) append_('Iguana rounds', { Game: game, Mode: 'daily', Week: r.day, Round: round, Player: p.r.Player, Email: p.r.Email, Score: res.score, Catches: res.catches,
    Golds: res.golds, Neighbors: res.neighbors, Tails: res.tails, Swings: res.swings, Misses: res.misses, Status: status, Flags: flags.join('; '), Seed: String(r.seed),
    Started: new Date(r.at).toISOString(), Seconds: Math.round(secs * 10) / 10, 'Browser score': browserScore, Taps: JSON.stringify(taps) });
  const set = { Rounds: (Number(p.r.Rounds) || 0) + 1, Updated: new Date() };
  const enters = p.r.Status !== 'disqualified' && contestState_(r.at) === 'open' && !p.r.Entered; if (enters) set.Entered = new Date(r.at).toISOString();
  if (status === 'ok') Object.assign(set, { Day: r.day, 'Day score': res.score, 'Day swings': res.swings, 'Day at': new Date().toISOString() });
  writePlayer_(p, set); CacheService.getScriptCache().remove(boardKey_());
  const out = { ok: true, mode: 'daily', score: res.score, status: status, result: { catches: res.catches, golds: res.golds, swings: res.swings },
    entered: !!(p.r.Entered || enters), newlyEntered: enters, role: roleOf_(p.r) };
  if (status === 'ok') { const i = rankedBy_('day').findIndex(x => String(x.Email).toLowerCase() === String(p.r.Email).toLowerCase()); out.dayRank = i < 0 ? null : i + 1; }
  return out;
}

// ---------------------------------------------------------------- leaderboard
// Score (high first), then fewer swings, then who got there first: two players are never tied.
function ranked_() { return rankedBy_('all'); }
// 'all' = contest (best ever), 'week' = this week's best, 'day' = today's yard. Each sorted the same way.
function rankedBy_(which) {
  const now = Date.now(), week = weekET_(now), day = dayET_(now);
  const k = which === 'week' ? ['Week best', 'Week swings', 'Week at'] : which === 'day' ? ['Day score', 'Day swings', 'Day at'] : ['Best', 'Best swings', 'Best at'];
  return cols_('Iguana players', ['Player', 'Email', 'Name', 'Handle', 'Status', 'Best', 'Best swings', 'Best at', 'Rounds', 'Week', 'Week best', 'Week swings', 'Week at', 'Day', 'Day score', 'Day swings', 'Day at'])
    .filter(r => r.Status !== 'disqualified' && r[k[0]] !== '' && Number(r[k[0]]) > 0 &&
      (which === 'week' ? String(r.Week) === week : which === 'day' ? String(r.Day) === day : true))
    .map(r => Object.assign(r, { Best: r[k[0]], 'Best swings': r[k[1]], 'Best at': r[k[2]] }))
    .sort((a, b) => (Number(b.Best) - Number(a.Best)) || (Number(a['Best swings']) - Number(b['Best swings'])) || String(a['Best at']).localeCompare(String(b['Best at'])));
}
function shown_(r) {   // never a full name or contact details
  if (r.Handle) return '@' + String(r.Handle).replace(/^@/, '');
  const parts = String(r.Name || '').trim().split(/\s+/);
  return parts[0] + (parts.length > 1 ? ' ' + parts[parts.length - 1][0] + '.' : '');
}
function rankOf_(email) { const i = ranked_().findIndex(r => String(r.Email).toLowerCase() === email); return i < 0 ? null : i + 1; }
function gameBoard_(token) {
  const cache = CacheService.getScriptCache();
  let rows = cache.get(boardKey_());
  const pub = (list, n) => list.slice(0, n).map((r, i) => ({ rank: i + 1, name: shown_(r), score: Number(r.Best), swings: Number(r['Best swings']) }));
  if (!rows) {
    rows = JSON.stringify({ board: pub(ranked_(), GAME.board), week: pub(rankedBy_('week'), GAME.weekBoard), day: pub(rankedBy_('day'), GAME.dailyBoard) });
    cache.put(boardKey_(), rows, 30);
  }
  const out = Object.assign({ ok: true, contest: contestState_(), closes: GAME.closes }, JSON.parse(rows));
  const email = playerOf_(token);
  if (email) {
    const at = which => { const i = rankedBy_(which).findIndex(r => String(r.Email).toLowerCase() === email); return i < 0 ? null : i + 1; };
    out.you = at('all'); out.youWeek = at('week'); out.youDay = at('day');
  }
  return out;
}

// ---------------------------------------------------------------- team: review and finals (needs the team login)
function gameAdmin_(team) {
  if (!check_(team)) return { ok: false, auth: false, error: 'Please log in again.' };
  const players = ranked_(), byEmail = {};
  const all = cols_('Iguana players', ['Player', 'Email', 'Name', 'Handle', 'Phone', 'ZIP', 'Homeowner', 'Status', 'Rounds', 'Best', 'Address', 'Lot check', 'Role', 'Area', 'In service area', 'Entered', 'Member', 'Supports ADUs', 'Move']);
  all.forEach(r => { byEmail[String(r.Email).toLowerCase()] = r; });
  const phones = {}; Object.keys(byEmail).forEach(e => { const ph = String(byEmail[e].Phone).replace(/\D/g, '').slice(-10); if (ph) (phones[ph] = phones[ph] || []).push(e); });
  const rounds = rows_('Iguana rounds').filter(r => r.Status === 'review' || r.Status === 'ok' || r.Status === 'approved');
  const contestRounds = rounds.filter(r => r.Mode !== 'daily');
  const bestRound = {}; contestRounds.forEach(r => { const k = String(r.Email).toLowerCase(); if (!bestRound[k] || Number(r.Score) > Number(bestRound[k].Score)) bestRound[k] = r; });
  // weekly prize winners: each player's best counted round in each week, top few per week, newest week first
  const weeks = {};
  contestRounds.filter(r => r.Status !== 'review').forEach(r => {
    const w = String(r.Week || '') || weekET_(Date.parse(r.Received)), k = String(r.Email).toLowerCase(), W_ = weeks[w] = weeks[w] || {};
    if (!W_[k] || Number(r.Score) > Number(W_[k].Score) || (Number(r.Score) === Number(W_[k].Score) && Number(r.Swings) < Number(W_[k].Swings))) W_[k] = r;
  });
  const weekly = Object.keys(weeks).sort().reverse().slice(0, 12).map(w => ({ week: w, top: Object.keys(weeks[w]).map(k => weeks[w][k])
    .sort((a, b) => (Number(b.Score) - Number(a.Score)) || (Number(a.Swings) - Number(b.Swings)) || String(a.Received).localeCompare(String(b.Received)))
    .slice(0, GAME.weeklyWinners).map(r => { const x = byEmail[String(r.Email).toLowerCase()] || {}; return { name: x.Name, handle: x.Handle, email: r.Email, phone: x.Phone, score: Number(r.Score), round: r.Round }; }) }));
  return { ok: true, sheet: ss_().getUrl(), game: GAME.game, finalists: GAME.finalists, contest: contestState_(), closes: GAME.closes,
    top: players.slice(0, 100).map((r, i) => { const e = String(r.Email).toLowerCase(), x = byEmail[e] || {}, ph = String(x.Phone || '').replace(/\D/g, '').slice(-10);
      return { rank: i + 1, player: r.Player, name: r.Name, handle: r.Handle, email: e, phone: x.Phone, zip: x.ZIP, homeowner: x.Homeowner, role: roleOf_(x), entered: !!x.Entered, inArea: x['In service area'], rounds: r.Rounds, address: x.Address, lot: x['Lot check'],
        score: Number(r.Best), swings: Number(r['Best swings']), at: r['Best at'], samePhone: (phones[ph] || []).length > 1 }; }),
    review: rounds.filter(r => r.Status === 'review').map(roundOut_), weekly: weekly,
    pools: { owner: entrants_(all, 'owner').length, renter: entrants_(all, 'renter').length }, prizes: GAME.prizes, drawings: drawings_(), demand: demand_(all),
    replays: Object.keys(bestRound).map(k => roundOut_(bestRound[k])) };
}
// ---------------------------------------------------------------- the drawings
// Who is in a pool: signed up for that drawing, played at least one round while the contest was open, and not
// disqualified. One entry per phone number (the earliest stays): a second account for the same person adds no chance.
// The backyard given at sign-up doesn't decide entry: the winner names a qualifying one, owned by them or by a host
// who signs the Sidesuite Host Agreement, or the prize goes to the next name drawn.
function entrants_(all, pool) {
  const seenPhone = {};
  return all.filter(r => roleOf_(r) === pool && r.Entered && r.Status !== 'disqualified')
    .sort((a, b) => String(a.Entered).localeCompare(String(b.Entered)) || (Number(a.Player) - Number(b.Player)))
    .filter(r => {
      const ph = String(r.Phone || '').replace(/\D/g, '').slice(-10);
      if (ph && seenPhone[ph]) return false;
      if (ph) seenPhone[ph] = 1; return true;
    });
}
function hex_(bytes) { return bytes.map(b => ('0' + (b & 255).toString(16)).slice(-2)).join(''); }
// Draw a pool: the winner and GAME.alternates alternates, in order. Only once per pool, and only after the contest closes.
// The seed is random (two UUIDs). The order follows from the seed and the sorted list of entrant numbers alone:
// number i of the stream is HMAC-SHA256(seed, i), and a shuffle (Fisher-Yates) uses it. Both are saved, so the same
// draw can be checked later from the Sheet.
function gameDraw_(team, pool) {
  if (!check_(team)) return { ok: false, auth: false, error: 'Please log in again.' };
  if (pool !== 'owner' && pool !== 'renter') return { ok: false, error: 'pool' };
  if (contestState_() !== 'closed') return { ok: false, error: 'The drawing can only run after the contest closes (' + GAME.closes + ').' };
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (rows_('Iguana drawings').some(r => r.Pool === pool)) return { ok: false, error: 'This pool was already drawn. Use the alternates, in order, if the winner doesn\'t qualify.' };
    const all = cols_('Iguana players', ['Player', 'Email', 'Name', 'Phone', 'ZIP', 'Status', 'Address', 'Lot check', 'Role', 'Homeowner', 'Area', 'In service area', 'Entered']);
    const list = entrants_(all, pool).sort((a, b) => Number(a.Player) - Number(b.Player));
    if (!list.length) return { ok: false, error: 'Nobody is in this pool.' };
    const ids = list.map(r => Number(r.Player)).join(',');
    const seed = Utilities.getUuid() + Utilities.getUuid();
    const picks = drawOrder_(seed, list.length, Math.min(list.length, 1 + GAME.alternates)).map(i => list[i]);
    const id = 'D-' + pool + '-' + Utilities.formatDate(new Date(), 'America/New_York', 'yyyyMMdd-HHmmss');
    append_('Iguana drawings', { Drawing: id, Pool: pool, Prize: GAME.prizes[pool], Entrants: list.length,
      'Entrants hash': hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, ids)), Seed: seed, Picked: picks.map(r => r.Player).join(','), By: 'team login' });
    picks.forEach((r, i) => append_('Iguana drawn', { Drawing: id, Pool: pool, Order: i === 0 ? 'Winner' : 'Alternate ' + i, Player: r.Player, Name: r.Name, Email: r.Email,
      Phone: r.Phone, Address: r.Address, ZIP: r.ZIP, Area: r.Area, 'Lot check': r['Lot check'], Entered: r.Entered, Outcome: '' }));
    return { ok: true, drawing: id, entrants: list.length, drawings: drawings_() };
  } finally { lock.releaseLock(); }
}
function drawOrder_(seed, n, k) {
  let i = 0; const key = Utilities.newBlob(seed).getBytes();
  const next = () => { const b = Utilities.computeHmacSha256Signature(Utilities.newBlob(String(i++)).getBytes(), key); return (((b[0] & 255) << 24) | ((b[1] & 255) << 16) | ((b[2] & 255) << 8) | (b[3] & 255)) >>> 0; };
  const below = m => { const lim = 4294967296 - (4294967296 % m); let x; do { x = next(); } while (x >= lim); return x % m; };   // no bias
  const a = []; for (let j = 0; j < n; j++) a.push(j);
  for (let j = 0; j < k; j++) { const t = j + below(n - j), x = a[j]; a[j] = a[t]; a[t] = x; }
  return a.slice(0, k);
}
function drawings_() {
  const drawn = rows_('Iguana drawn');
  return rows_('Iguana drawings').map(d => ({ drawing: d.Drawing, pool: d.Pool, prize: d.Prize, entrants: d.Entrants, at: d.Received, seed: d.Seed, hash: d['Entrants hash'],
    picks: drawn.filter(x => x.Drawing === d.Drawing).map(x => ({ order: x.Order, player: x.Player, name: x.Name, email: x.Email, phone: x.Phone, address: x.Address, zip: x.ZIP,
      area: x.Area, lot: x['Lot check'], outcome: x.Outcome })) }));
}
// Demand, for cities and counties: sign-ups by role and area. Counts only.
function demand_(all) {
  const owners = all.filter(r => roleOf_(r) === 'owner'), renters = all.filter(r => roleOf_(r) === 'renter'), byArea = {}, byZip = {};
  owners.forEach(r => { const a = r['In service area'] === 'No' ? 'Outside the service area' : (r.Area || 'Yard not checked yet'), o = byArea[a] = byArea[a] || { owners: 0, fit: 0, played: 0 };
    o.owners++; if (r['Lot check'] === 'Highly likely' || r['Lot check'] === 'Likely') o.fit++; if (r.Entered) o.played++; });
  renters.forEach(r => { const z = String(r.ZIP || ''); byZip[z] = (byZip[z] || 0) + 1; });
  return { owners: owners.length, renters: renters.length, supporters: all.filter(r => r['Supports ADUs'] === 'Yes').length,
    areas: Object.keys(byArea).map(a => Object.assign({ area: a }, byArea[a])).sort((a, b) => b.owners - a.owners),
    renterZips: Object.keys(byZip).map(z => ({ zip: z, renters: byZip[z] })).sort((a, b) => b.renters - a.renters).slice(0, 40) };
}
function roundOut_(r) {
  return { game: r.Game || 'net', mode: r.Mode || 'contest', round: r.Round, player: r.Player, email: r.Email, score: Number(r.Score), catches: r.Catches, golds: r.Golds, swings: r.Swings, misses: r.Misses,
    status: r.Status, flags: r.Flags, seed: Number(r.Seed), started: r.Started, received: r.Received, taps: r.Taps };
}
function gameReview_(team, round, status) {
  if (!check_(team)) return { ok: false, auth: false, error: 'Please log in again.' };
  if (status !== 'approved' && status !== 'rejected') return { ok: false, error: 'status' };
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const sh = gameSheet_('Iguana rounds'), head = head_(sh), col = head.indexOf('Round') + 1;
    const cell = sh.getRange(2, col, Math.max(1, sh.getLastRow() - 1), 1).createTextFinder(String(round)).matchEntireCell(true).findNext();
    if (!cell) return { ok: false, error: 'not found' };
    const v = sh.getRange(cell.getRow(), 1, 1, head.length).getValues()[0], r = {}; head.forEach((h, i) => { r[h] = v[i]; });
    sh.getRange(cell.getRow(), head.indexOf('Status') + 1).setValue(status);
    if (status === 'approved') {
      // re-check the score from the taps, then it counts like any other round (received time = when it was played)
      const game = r.Game || 'net', res = cores_()[game].run(Number(r.Seed), JSON.parse(r.Taps)), p = playerRow_(String(r.Email).toLowerCase());
      if (game !== 'net') res.swings = res.escaped;
      const at = new Date(r.Received).toISOString(), set = { Updated: new Date() };
      if (r.Mode === 'daily') { if (String(p.r.Day) === String(r.Week)) Object.assign(set, { 'Day score': res.score, 'Day swings': res.swings, 'Day at': at }); }
      else {
        const best = Number(p.r.Best) || 0;
        if (p.r.Best === '' || res.score > best || (res.score === best && res.swings < Number(p.r['Best swings']))) Object.assign(set, { Best: res.score, 'Best swings': res.swings, 'Best at': at, 'Best round': r.Round });
        const w = String(r.Week || '') || weekET_(Date.parse(r.Received));
        if (String(p.r.Week) !== w ? w > String(p.r.Week) : (p.r['Week best'] === '' || res.score > Number(p.r['Week best'])))
          Object.assign(set, { Week: w, 'Week best': res.score, 'Week swings': res.swings, 'Week at': at });
      }
      writePlayer_(p, set);
    }
    CacheService.getScriptCache().remove(boardKey_());
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function gamePlayerStatus_(team, player, status) {   // 'disqualified' takes a player off the board; 'ok' puts them back
  if (!check_(team)) return { ok: false, auth: false, error: 'Please log in again.' };
  if (status !== 'disqualified' && status !== 'ok') return { ok: false, error: 'status' };
  const sh = gameSheet_('Iguana players'), head = head_(sh), col = head.indexOf('Player') + 1;
  const cell = sh.getRange(2, col, Math.max(1, sh.getLastRow() - 1), 1).createTextFinder(String(player)).matchEntireCell(true).findNext();
  if (!cell) return { ok: false, error: 'not found' };
  sh.getRange(cell.getRow(), head.indexOf('Status') + 1).setValue(status);
  CacheService.getScriptCache().remove(boardKey_());
  return { ok: true };
}
