/**
 * The iguana games: Este Patio Es Nuestro (sidesuites.com/iguanas/) and Lluvia de Iguanas (/iguanas/catch/).
 * Accounts, rounds, leaderboard and finals. One of the two runs the contest (GAME.game below).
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
 *   6. One winner: rank = score, then fewer swings, then whoever got there first. And the prize is decided by
 *      a live final round played by the top finalists, so even a perfect bot can't win the Sidesuite.
 */

// ---------------------------------------------------------------- contest settings (edit here)
const GAME = {
  game: 'net',                                 // which game the contest runs on: 'net' (Este Patio Es Nuestro, /iguanas/)
                                               // or 'catch' (Lluvia de Iguanas, /iguanas/catch/). The other one is practice only.
  opens: '',                                   // ISO date-time; '' = rounds count from today. e.g. '2027-01-05T00:00:00-05:00'
  closes: '2027-01-31T23:59:59-05:00',         // last moment a round can START and still count (11:59 pm ET)
  startsPerHour: 40,                           // rounds one player can start in an hour
  board: 50,                                   // rows on the public leaderboard
  finalists: 5,
  // automated-play checks (a round over any of these goes to review, not the board)
  minMedianReact: 12,                          // ticks (1/60 s): median time from an iguana showing to being netted
  minFastShare: 0.35, fastReact: 9,            // share of catches faster than 9 ticks (0.15 s)
  minMeanOffset: 4,                            // field units: average distance from the tap to the iguana's center
  perfectSwings: 45,                           // this many swings with no miss at all
  reviewAbove: { net: 150, catch: 60 },        // any score above this gets a look from the team first. Set it from playtests:
                                               // just above the best scores real people get.
};
// The two Sheet tabs, 'Iguana players' and 'Iguana rounds', are listed in SHEETS in Code.gs.

// The rules of each game (GameCore.gs and CatchCore.gs, copies of iguanas/core.js and iguanas/catch/core.js).
function cores_() { return { net: IguanaCore, catch: CatchCore }; }

function gameAction_(b) {
  switch (b.action) {
    case 'game_code': return gameCode_(b.email);
    case 'game_login': return gameLogin_(b.email, b.code);
    case 'game_join': if (b.botcheck) return { ok: false, error: 'bot' }; return gameJoin_(b.token, b.data || {});
    case 'game_me': return gameMe_(b.token);
    case 'game_start': return gameStart_(b.token, b.game);
    case 'game_submit': return gameSubmit_(b.token, b.round, b.taps, b.score, b.trusted);
    case 'game_board': return gameBoard_(b.token);
    case 'game_admin': return gameAdmin_(b.team);
    case 'game_review': return gameReview_(b.team, b.round, b.status);
    case 'game_player': return gamePlayerStatus_(b.team, b.player, b.status);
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
    body: 'Your code for Este Patio Es Nuestro is ' + code + '.\n\nIt works for 10 minutes. If you didn\'t ask for it, you can ignore this email.\n\nSidesuites\nhttps://sidesuites.com/iguanas/' });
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
  return { ok: true, token: playerToken_(email), player: p.r ? publicPlayer_(p.r) : null };
}
function publicPlayer_(r) {
  return { name: r.Name, handle: r.Handle, best: Number(r.Best) || 0, rounds: Number(r.Rounds) || 0, status: r.Status || 'ok', player: Number(r.Player) };
}
function gameJoin_(token, d) {
  const email = playerOf_(token); if (!email) return { ok: false, auth: false, error: 'Please log in again.' };
  const name = String(d.name || '').trim().slice(0, 80), zip = String(d.zip || '').replace(/\D/g, '').slice(0, 5);
  const phone = String(d.phone || '').replace(/[^\d+]/g, '').slice(0, 20), handle = String(d.handle || '').replace(/[^\w.@-]/g, '').slice(0, 30);
  if (!name || zip.length !== 5 || phone.replace(/\D/g, '').length < 10) return { ok: false, error: 'Name, phone and ZIP code are needed.' };
  if (!d.agree) return { ok: false, error: 'Please agree to the official rules.' };
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const p = playerRow_(email);
    if (p.r) return { ok: true, player: publicPlayer_(p.r) };
    const n = Number(PropertiesService.getScriptProperties().getProperty('LAST_IGUANA') || 0) + 1;
    PropertiesService.getScriptProperties().setProperty('LAST_IGUANA', String(n));
    append_('Iguana players', { Joined: new Date().toISOString(), Player: n, Email: email, Name: name, Handle: handle, Phone: phone, ZIP: zip, Homeowner: d.homeowner ? 'Yes' : 'No',
      Updates: d.updates ? 'Yes' : 'No', Agreed: new Date().toISOString(), Status: 'ok', Rounds: 0, Best: '', Updated: new Date() });
    return { ok: true, player: { name: name, handle: handle, best: 0, rounds: 0, status: 'ok', player: n } };
  } finally { lock.releaseLock(); }
}
function gameMe_(token) {
  const email = playerOf_(token); if (!email) return { ok: false, auth: false };
  const p = playerRow_(email);
  return { ok: true, player: p.r ? publicPlayer_(p.r) : null, contest: contestState_() };
}

// ---------------------------------------------------------------- rounds
function contestState_(at) {
  at = at || Date.now();
  if (GAME.opens && at < Date.parse(GAME.opens)) return 'soon';
  return at <= Date.parse(GAME.closes) ? 'open' : 'closed';
}
function gameStart_(token, game) {
  const email = playerOf_(token); if (!email) return { ok: false, auth: false, error: 'Please log in again.' };
  if ((game || 'net') !== GAME.game) return { ok: false, error: 'game' };
  const p = playerRow_(email); if (!p.r) return { ok: false, error: 'join' };
  if (p.r.Status === 'disqualified') return { ok: false, error: 'disqualified' };
  const cache = CacheService.getScriptCache(), hk = 'gstarts:' + email + ':' + Math.floor(Date.now() / 3600e3), n = Number(cache.get(hk) || 0);
  if (n >= GAME.startsPerHour) return { ok: false, error: 'limit' };
  cache.put(hk, String(n + 1), 3700);
  const seed = Math.floor(Math.random() * 4294967296) >>> 0, round = Utilities.getUuid(), now = Date.now();
  cache.put('ground:' + round, JSON.stringify({ email: email, seed: seed, at: now, game: GAME.game }), 1800);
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
    const best = Number(p.r.Best) || 0, swingsBest = Number(p.r['Best swings']) || 0;
    const better = p.r.Best === '' || res.score > best || (res.score === best && res.swings < swingsBest);
    const counts = state === 'open' && p.r.Status !== 'disqualified';
    const status = !counts ? 'practice' : flags.length ? 'review' : 'ok';
    // keep the rounds that matter: new personal bests and anything for review (with taps, so the team can watch them)
    if (counts && (flags.length || better) && res.score > 0) {
      append_('Iguana rounds', { Game: game, Round: round, Player: p.r.Player, Email: email, Score: res.score, Catches: res.catches, Golds: res.golds,
        Neighbors: res.neighbors, Tails: res.tails, Swings: res.swings, Misses: res.misses, Status: status, Flags: flags.join('; '),
        Seed: String(r.seed), Started: new Date(r.at).toISOString(), Seconds: Math.round(secs * 10) / 10, 'Browser score': browserScore,
        Taps: JSON.stringify(taps) });
    }
    const set = { Rounds: (Number(p.r.Rounds) || 0) + 1, Updated: new Date() };
    if (status === 'ok' && better) Object.assign(set, { Best: res.score, 'Best swings': res.swings, 'Best at': new Date(now).toISOString(), 'Best round': round });
    writePlayer_(p, set);
    if (status === 'ok' && better) cache.remove('gboard');
    const out = { ok: true, score: res.score, result: { catches: res.catches, golds: res.golds, neighbors: res.neighbors, tails: res.tails, swings: res.swings, escaped: res.escaped, hits: res.hits },
      status: status, best: set.Best != null ? set.Best : best, newBest: status === 'ok' && better };
    out.rank = rankOf_(email);
    return out;
  } finally { lock.releaseLock(); }
}
function writePlayer_(p, set) {
  const v = p.v.map(x => typeof x === 'string' ? clean_(x) : x);
  Object.keys(set).forEach(k => { const c = p.head.indexOf(k); if (c >= 0) v[c] = set[k]; });
  p.sh.getRange(p.row, 1, 1, v.length).setValues([v]);
}

// ---------------------------------------------------------------- leaderboard
// Score (high first), then fewer swings, then who got there first: two players are never tied.
function ranked_() {
  return cols_('Iguana players', ['Player', 'Email', 'Name', 'Handle', 'Status', 'Best', 'Best swings', 'Best at', 'Rounds'])
    .filter(r => r.Status !== 'disqualified' && r.Best !== '' && Number(r.Best) > 0)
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
  let rows = cache.get('gboard');
  if (!rows) {
    rows = JSON.stringify(ranked_().slice(0, GAME.board).map((r, i) => ({ rank: i + 1, name: shown_(r), score: Number(r.Best), swings: Number(r['Best swings']), at: r['Best at'] })));
    cache.put('gboard', rows, 30);
  }
  const out = { ok: true, board: JSON.parse(rows), contest: contestState_(), closes: GAME.closes };
  const email = playerOf_(token); if (email) out.you = rankOf_(email);
  return out;
}

// ---------------------------------------------------------------- team: review and finals (needs the team login)
function gameAdmin_(team) {
  if (!check_(team)) return { ok: false, auth: false, error: 'Please log in again.' };
  const players = ranked_(), byEmail = {};
  cols_('Iguana players', ['Player', 'Email', 'Name', 'Handle', 'Phone', 'ZIP', 'Homeowner', 'Status', 'Rounds', 'Best']).forEach(r => { byEmail[String(r.Email).toLowerCase()] = r; });
  const phones = {}; Object.keys(byEmail).forEach(e => { const ph = String(byEmail[e].Phone).replace(/\D/g, '').slice(-10); if (ph) (phones[ph] = phones[ph] || []).push(e); });
  const rounds = rows_('Iguana rounds').filter(r => r.Status === 'review' || r.Status === 'ok' || r.Status === 'approved');
  const bestRound = {}; rounds.forEach(r => { const k = String(r.Email).toLowerCase(); if (!bestRound[k] || Number(r.Score) > Number(bestRound[k].Score)) bestRound[k] = r; });
  return { ok: true, sheet: ss_().getUrl(), game: GAME.game, finalists: GAME.finalists, contest: contestState_(), closes: GAME.closes,
    top: players.slice(0, 100).map((r, i) => { const e = String(r.Email).toLowerCase(), x = byEmail[e] || {}, ph = String(x.Phone || '').replace(/\D/g, '').slice(-10);
      return { rank: i + 1, player: r.Player, name: r.Name, handle: r.Handle, email: e, phone: x.Phone, zip: x.ZIP, homeowner: x.Homeowner, rounds: r.Rounds,
        score: Number(r.Best), swings: Number(r['Best swings']), at: r['Best at'], samePhone: (phones[ph] || []).length > 1 }; }),
    review: rounds.filter(r => r.Status === 'review').map(roundOut_),
    replays: Object.keys(bestRound).map(k => roundOut_(bestRound[k])) };
}
function roundOut_(r) {
  return { game: r.Game || 'net', round: r.Round, player: r.Player, email: r.Email, score: Number(r.Score), catches: r.Catches, golds: r.Golds, swings: r.Swings, misses: r.Misses,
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
      const best = Number(p.r.Best) || 0;
      if (p.r.Best === '' || res.score > best || (res.score === best && res.swings < Number(p.r['Best swings'])))
        writePlayer_(p, { Best: res.score, 'Best swings': res.swings, 'Best at': new Date(r.Received).toISOString(), 'Best round': r.Round, Updated: new Date() });
    }
    CacheService.getScriptCache().remove('gboard');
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
  CacheService.getScriptCache().remove('gboard');
  return { ok: true };
}
