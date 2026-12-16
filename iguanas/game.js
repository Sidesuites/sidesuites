/* Patio Wars: the page. Runs a round with core.js, draws it with render.js, and talks to the team backend
 * (tools/team-backend/Game.gs) through js/team-api.js: sign-up, starting a round, sending its taps, the leaderboard.
 * The score shown here is only a preview: the server replays the taps and keeps its own. */
(function () {
  'use strict';
  // Which game this page runs: set by the page before this script (iguanas/catch/ sets Iguana Rain), else the net game.
  var G = window.IGUANA_GAME || { kind: 'net', core: IguanaCore, art: IguanaArt, name: 'Patio Wars', finals: 'iguana-finals' };
  var C = G.core, A = IguanaArt, ART = G.art, NET = G.kind === 'net', W = C.W, H = C.H, STEP_MS = 1000 / C.FPS;
  var $ = function (q, el) { return (el || document).querySelector(q); }, $$ = function (q, el) { return Array.prototype.slice.call((el || document).querySelectorAll(q)); };
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
  var params = new URLSearchParams(location.search), FINAL = params.get('final'), FINAL_SEED = Number(params.get('seed')) >>> 0;
  // ?embed: a play-only copy for other pages (the portfolio): no sign-up, no leaderboard, nothing sent anywhere.
  var EMBED = params.has('embed') || document.documentElement.hasAttribute('data-embed');
  var api = !EMBED && window.SSTeam && SSTeam.configured() ? SSTeam : null;
  if (EMBED) {
    document.documentElement.classList.add('embed');
    $$('[data-embed-text]').forEach(function (el) { el.innerHTML = el.getAttribute('data-embed-text'); });
    $$('a').forEach(function (a) { a.target = '_blank'; a.rel = 'noopener'; });
  }

  var canvas = $('#field'), ctx = canvas.getContext('2d'), stage = $('#stage'), scale = 1, dpr = 1;
  var token = store.get('iguana-token'), player = null, contest = 'open';
  var mode = 'idle', sim = C.create(rand()), demoAt = 0, t0 = 0, titleUntil = 0, round = null, taps = [], pending = [], untrusted = 0, busy = false;
  var fx = [], pointer = null, banner = null, last = null;

  function rand() { var a = new Uint32Array(1); (window.crypto || window.msCrypto).getRandomValues(a); return a[0]; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // ---------------------------------------------------------------- sizing: the 360 x 640 field, as large as fits
  function resize() {
    var r = stage.getBoundingClientRect(), w = r.width, h = r.height;
    if (w / h > W / H) w = h * W / H; else h = w * H / W;
    dpr = Math.min(window.devicePixelRatio || 1, 3); scale = w / W;
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  window.addEventListener('resize', resize); resize();

  // ---------------------------------------------------------------- sound (made on the fly, no files)
  var AC = null, muted = store.get('iguana-mute') === '1';
  function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); loadVoices(); }
  function tone(f, dur, type, vol, delay, f2) {
    if (muted || !AC) return;
    var t = AC.currentTime + (delay || 0), o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol || 0.15, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  var sfx = {
    marimba: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.35, 'sine', 0.2, i * 0.11); tone(f * 4, 0.08, 'sine', 0.05, i * 0.11); }); },
    swing: function () { tone(520, 0.09, 'triangle', 0.05, 0, 220); },
    catch: function () { tone(660, 0.07, 'square', 0.06); tone(990, 0.1, 'square', 0.06, 0.06); },
    gold: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, 0.12, 'square', 0.06, i * 0.05); }); },
    bad: function () { tone(180, 0.3, 'sawtooth', 0.08, 0, 90); },
    bonk: function () { tone(140, 0.15, 'square', 0.1, 0, 70); },
    swarm: function () { [220, 196, 175].forEach(function (f, i) { tone(f, 0.3, 'sawtooth', 0.05, i * 0.18); }); },
    end: function () { [784, 659, 523].forEach(function (f, i) { tone(f, 0.3, 'sine', 0.15, i * 0.12); }); }
  };
  // Voice lines from the videos: drop MP3s into /iguanas/audio/ with these names and they play; until then the
  // speech bubbles carry the lines and the synth sounds play. Vibration (phones that support it) follows the sound button.
  var VOICE_FILES = ['nooo', 'este-patio', 'somos-40', 'gentrify', 'oye'], voiceBuf = {}, voicesAsked = false;
  function loadVoices() {
    if (voicesAsked || !AC || !window.fetch) return; voicesAsked = true;
    VOICE_FILES.forEach(function (n) {
      fetch((G.audio || '/iguanas/audio/') + n + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
        .then(function (b) { return new Promise(function (ok, no) { AC.decodeAudioData(b, ok, no); }); }).then(function (buf) { voiceBuf[n] = buf; }).catch(function () {});
    });
  }
  function voice(n) {
    if (muted || !AC || !voiceBuf[n]) return false;
    var src = AC.createBufferSource(); src.buffer = voiceBuf[n]; src.connect(AC.destination); src.start(); return true;
  }
  function buzz(p) { if (!muted && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }
  var muteBtn = $('#mute');
  function paintMute() { muteBtn.classList.toggle('off', muted); muteBtn.setAttribute('aria-label', muted ? 'Sound on' : 'Sound off'); }
  muteBtn.addEventListener('click', function () { muted = !muted; store.set('iguana-mute', muted ? '1' : null); paintMute(); audio(); });
  paintMute();

  // ---------------------------------------------------------------- input: mouse, pen and touch alike
  function toField(e) {
    var r = canvas.getBoundingClientRect();
    return [Math.max(0, Math.min(W, Math.round((e.clientX - r.left) / r.width * W))), Math.max(0, Math.min(H, Math.round((e.clientY - r.top) / r.height * H)))];
  }
  // Net game: each tap is a swing at that spot. Iguana Rain: the player heads for the mouse; on a touch screen,
  // dragging anywhere moves them by the same amount (so a finger doesn't cover them); arrow keys work too.
  var drag = null, sent = -1;
  function head(x) { x = Math.max(0, Math.min(W, Math.round(x))); if (x !== sent) { sent = x; pending = [[x]]; } }
  canvas.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    if (mode !== 'play') return;
    if (!e.isTrusted) { untrusted++; return; }   // taps made by a script on this page don't count
    if (NET) return pending.push(toField(e));
    if (e.pointerType === 'mouse') head(toField(e)[0]); else drag = { fx: toField(e)[0], px: sim.target };
  });
  canvas.addEventListener('pointermove', function (e) {
    if (NET) { if (e.pointerType === 'mouse') pointer = toField(e); return; }
    if (mode !== 'play') return;
    if (!e.isTrusted) { untrusted++; return; }
    if (e.pointerType === 'mouse') head(toField(e)[0]);
    else if (drag) head(drag.px + (toField(e)[0] - drag.fx) * 1.3);
  });
  ['pointerup', 'pointercancel'].forEach(function (t) { canvas.addEventListener(t, function () { drag = null; }); });
  var held = 0;
  document.addEventListener('keydown', function (e) {
    if (NET || mode !== 'play' || e.repeat) return;
    var d = /^(ArrowLeft|a|A)$/.test(e.key) ? -1 : /^(ArrowRight|d|D)$/.test(e.key) ? 1 : 0;
    if (!d) return; e.preventDefault(); if (!e.isTrusted) { untrusted++; return; }
    held = d; head(d < 0 ? 0 : W);
  });
  document.addEventListener('keyup', function (e) {
    if (NET || mode !== 'play' || !held) return;
    if (/^(ArrowLeft|a|A|ArrowRight|d|D)$/.test(e.key)) { held = 0; head(sim.x); }
  });
  canvas.addEventListener('pointerleave', function () { pointer = null; });
  ['contextmenu', 'dblclick', 'gesturestart'].forEach(function (t) { stage.addEventListener(t, function (e) { e.preventDefault(); }); });
  document.addEventListener('keydown', function (e) {
    if ((e.key === ' ' || e.key === 'Enter') && (mode === 'idle' || mode === 'over') && !document.querySelector('dialog[open]') && !/INPUT|BUTTON|A|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); play(null, false); }
  });

  // ---------------------------------------------------------------- a round
  function show(id) { ['startScreen', 'overScreen'].forEach(function (s) { $('#' + s).hidden = s !== id; }); }
  function setBusy(b) { busy = b; $('#busy').hidden = !b; }
  var daily = false;
  function play(e, isDaily) {
    if (busy || mode === 'title' || mode === 'play') return;
    daily = !!isDaily;
    audio(); show(null);
    if (FINAL) return begin(FINAL_SEED, null);
    if (api && token && player) {
      setBusy(true);
      api.post('game_start', { token: token, game: G.kind, mode: daily ? 'daily' : '' }).then(function (r) {
        setBusy(false);
        if (r.ok) { contest = r.contest; return begin(r.seed, r.round); }
        if (r.error === 'daily-done') { show('startScreen'); $('[data-who]').textContent = 'You\'ve played today\'s yard' + (r.score != null && r.score !== '' ? ' (' + r.score + ')' : '') + '. A new one comes at midnight ET.'; return; }
        if (r.auth === false) { signOut(); return begin(rand(), null, 'You were signed out, so this is a practice round.'); }
        var why = { limit: 'That\'s the most rounds for this hour. This one is practice; try again later.', disqualified: 'This account can\'t enter the contest. This one is practice.', join: 'Finish signing up so your rounds count. This one is practice.', game: 'The contest is on the other iguana game. This one is practice.' }[r.error];
        begin(rand(), null, why || 'We couldn\'t start a contest round. This one is practice.');
      }, function () { setBusy(false); begin(rand(), null, 'No connection, so this is a practice round.'); });
    } else begin(rand(), null);
  }
  var practiceNote = '';
  function begin(seed, rid, note) {
    sim = C.create(seed); round = rid; taps = []; pending = []; untrusted = 0; fx = []; banner = null; practiceNote = note || ''; sent = -1; drag = null; held = 0;
    mode = 'title'; titleUntil = performance.now() + 1100; if (!voice('gentrify')) sfx.marimba();
  }
  function frameStep(now) {
    if (mode === 'title' && now >= titleUntil) { mode = 'play'; t0 = now; }
    if (mode === 'play') {
      // the round follows the clock: 60 ticks a second, however fast the screen draws (and it catches up after a hiccup)
      var target = Math.min(C.TICKS, Math.floor((now - t0) / STEP_MS));
      while (sim.tick < target) {
        var t = sim.tick, now_ = pending; pending = [];
        for (var i = 0; i < now_.length; i++) taps.push([t].concat(now_[i]));
        C.step(sim, now_); events(sim.events);
        if (sim.tick === C.SWARM_AT) { banner = { text: 'Y somos cuarenta.', until: now + 2200 }; if (!voice('somos-40')) sfx.swarm(); buzz([30, 60, 30]); }
      }
      if (sim.over) finish();
    } else if (mode === 'idle' || mode === 'over' || mode === 'submit') {   // the yard keeps living behind the menus
      if (now - demoAt >= STEP_MS) { demoAt = now; if (sim.over) sim = C.create(rand()); C.step(sim, []); }
    }
  }
  var LINES = ['¡Ñooo!', '¡Ñooo!', '¡Coño!', '¡Ay, no!'];
  function events(list) {
    var now = performance.now();
    list.forEach(function (e) {
      if (!NET) return rain(e, now);
      var swing = { kind: 'net', x: e.x, y: e.y, at: now, dur: 260 };
      if (e.t === 'catch') { fx.push(swing); fx.push({ kind: 'text', x: e.x, y: e.y - 18, text: '+' + e.pts, color: e.kind === 'boss' ? '#FF9F5A' : e.kind === 'gold' ? '#FFE58A' : e.mult > 1 ? '#C9F28A' : '#fff', at: now, dur: 800 });
        if (e.kind === 'boss') { banner = { text: '¡Tumbaste al jefe! +' + e.pts, until: now + 1800 }; sfx.gold(); buzz([20, 40, 20, 40, 60]); }
        else if (e.kind === 'gold') { sfx.gold(); buzz(30); } else { sfx.catch(); buzz(12); }
        if (e.streak && e.streak % 5 === 0 && e.streak <= 15) banner = { text: 'Combo ×' + Math.min(4, 1 + e.streak / 5) + '!', until: now + 1200, small: true };
        if (Math.random() < 0.22) { voice('nooo'); fx.push({ kind: 'say', x: e.x, y: e.y - 40, text: LINES[Math.floor(Math.random() * LINES.length)], at: now, dur: 900 }); } }
      else if (e.t === 'bossHit') { fx.push(swing); fx.push({ kind: 'text', x: e.x, y: e.y - 24, text: e.hp + (e.hp === 1 ? ' more hit!' : ' more hits!'), color: '#FF9F5A', at: now, dur: 900 }); sfx.bonk(); buzz(25); }
      else if (e.t === 'boss') { banner = { text: '¡Llegó el jefe!', until: now + 1800 }; sfx.swarm(); buzz([30, 50, 30]); }
      else if (e.t === 'coconut') { fx.push(swing); banner = { text: 'Gold coconut: bigger net!', until: now + 1800, small: true }; sfx.gold(); buzz([20, 30, 20]); }
      else if (e.t === 'neighbor') { fx.push(swing); fx.push({ kind: 'text', x: e.x, y: e.y - 18, text: '−3', color: '#FF8A70', at: now, dur: 900 });
        buzz(60); if (e.kind === 'abuela') voice('oye');
        fx.push({ kind: 'say', x: e.x, y: e.y - 44, text: e.kind === 'abuela' ? '¡Oye! ¿Qué te pasa?' : e.kind === 'dog' ? '¡Guau!' : e.kind === 'squirrel' ? '¡Chii!' : '¡Miau!', at: now, dur: 1000 }); sfx.bad(); }
      else if (e.t === 'tail') { fx.push(swing); fx.push({ kind: 'say', x: e.x, y: e.y - 30, text: '¡Este patio es nuestro!', at: now, dur: 1100 }); if (!voice('este-patio')) sfx.swing(); }
      else if (e.t === 'mango') { fx.push(swing); fx.push({ kind: 'text', x: e.x, y: e.y - 18, text: 'Bonk! Net frozen', color: '#CFE6F5', at: now, dur: 1000 }); sfx.bonk(); }
      else { fx.push(swing); sfx.swing(); }
    });
  }
  function rain(e, now) {   // Iguana Rain's moments
    if (e.t === 'catch') { fx.push({ kind: 'text', x: e.x, y: e.y - 14, text: e.kind === 'gold' ? '+5' : '+1', color: e.kind === 'gold' ? '#FFE58A' : '#fff', at: now, dur: 700 });
      if (e.kind === 'gold') sfx.gold(); else sfx.catch(); if (Math.random() < 0.15) fx.push({ kind: 'say', x: e.x, y: e.y - 44, text: LINES[Math.floor(Math.random() * LINES.length)], at: now, dur: 900 }); }
    else if (e.t === 'hit') { fx.push({ kind: 'text', x: e.x, y: e.y - 10, text: e.hearts > 0 ? 'Coconut! −1 heart' : 'Coconut!', color: '#FF8A70', at: now, dur: 1000 }); sfx.bonk(); sfx.bad(); }
    else if (e.t === 'sticky') { fx.push({ kind: 'text', x: e.x, y: e.y - 14, text: 'Mango! Sticky net', color: '#FFD08A', at: now, dur: 1000 }); sfx.bonk(); }
    else if (e.t === 'escape' && Math.random() < 0.25) fx.push({ kind: 'say', x: e.x, y: e.y - 40, text: '¡Este patio es nuestro!', at: now, dur: 1000 });
  }
  function finish() {
    mode = 'submit'; sfx.end();
    var res = sim.res, mine = { score: res.score, result: res };
    if (FINAL) {
      var list = []; try { list = JSON.parse(store.get(G.finals) || '[]'); } catch (e) {}
      list.push({ who: FINAL, seed: FINAL_SEED, game: G.kind, score: res.score, swings: NET ? res.swings : res.escaped, catches: res.catches, golds: res.golds, at: new Date().toISOString(), taps: taps });
      store.set(G.finals, JSON.stringify(list));
      return over(mine, { text: 'Final round recorded for ' + FINAL + '. Hand the device back to the Sidesuites team.', cls: 'good' });
    }
    if (!round) {
      var lb = Number(store.get('iguana-practice-best') || 0); if (res.score > lb) store.set('iguana-practice-best', String(res.score));
      if (EMBED) return over(mine, { html: 'Want to play for real? Sign up at <a href="https://sidesuites.com/iguanas/" target="_blank" rel="noopener">sidesuites.com/iguanas</a> for a chance at a free Sidesuite.', cls: '' });
      return over(mine, { text: practiceNote || (player || !api ? 'Practice round.' : 'Practice round. Sign up and play one round to enter the drawing.'), cls: '' });
    }
    setBusy(true);
    api.post('game_submit', { token: token, game: G.kind, round: round, taps: taps, score: res.score, trusted: untrusted === 0 }).then(function (r) {
      setBusy(false);
      if (!r.ok) return over(mine, { text: r.error || 'This round didn\'t count.', cls: 'warn' });
      if (player) { player.best = r.best; if (r.entered) player.entered = true; paintAccount(); }
      var prize = r.role === 'renter' ? '6 months of free rent in a Sidesuite' : 'a free Sidesuite';
      var rank = r.rank ? ' You\'re #' + r.rank + ' on the board.' : '';
      var st = r.mode === 'daily' ? (r.status === 'ok' ? { text: 'Today\'s yard: ' + r.score + (r.dayRank ? '. You\'re #' + r.dayRank + ' today.' : '.') + ' A new yard comes at midnight ET.', cls: 'good' } : { text: 'Today\'s yard: held for a quick check by the team.', cls: 'warn' })
        : r.status === 'review' ? { text: 'Counted, and held for a quick check by the team before it goes on the board.', cls: 'warn' }
        : r.status === 'practice' ? { text: contest === 'soon' ? 'Practice round: the contest hasn\'t started yet.' : 'Practice round: the contest has closed.', cls: '' }
        : r.newBest ? { text: 'New personal best!' + rank, cls: 'good' }
        : { text: 'Counted. Your best is ' + r.best + '.' + rank, cls: '' };
      if (r.newlyEntered) st = { text: 'You\'re in the drawing for ' + prize + '! Winners are drawn at random after January 31. Keep playing for the leaderboard.', cls: 'good' };
      over({ score: r.score, result: res }, st);
      loadBoard();
    }, function () { setBusy(false); over(mine, { text: 'We couldn\'t reach the server, so this round didn\'t count.', cls: 'warn' }); });
  }
  function over(r, status) {
    mode = 'over'; last = r;
    var x = r.result, bits = [x.catches + ' iguana' + (x.catches === 1 ? '' : 's')];
    if (x.golds) bits.push(x.golds + ' gold'); if (x.neighbors) bits.push(x.neighbors + ' neighbor' + (x.neighbors === 1 ? '' : 's') + ' netted');
    if (x.tails) bits.push(x.tails + ' tail' + (x.tails === 1 ? '' : 's') + ' dropped');
    if (x.escaped) bits.push(x.escaped + ' got away');
    if (x.boss) bits.push('beat the boss'); if (x.coconut) bits.push('gold coconut'); if (x.maxStreak >= 5) bits.push('best combo ' + x.maxStreak);
    if (!NET) bits.push(x.hits >= C.HEARTS ? 'out of hearts at 0:' + ('0' + Math.floor(x.ticks / C.FPS)).slice(-2) : 'made it to the end');
    $('[data-score]').textContent = r.score; $('[data-detail]').textContent = bits.join(' · ');
    var s = $('[data-status]'); if (status.html) s.innerHTML = status.html; else s.textContent = status.text; s.className = 'status ' + (status.cls || '');
    sim = C.create(rand()); show('overScreen'); paintAccount();
    setTimeout(function () { var b = $('#overScreen [data-play]'); if (b && !document.querySelector('dialog[open]')) b.focus({ preventScroll: true }); }, 50);
  }

  // ---------------------------------------------------------------- drawing
  function draw(now) {
    var k = dpr * scale;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ART.frame(ctx, sim, k);
    fx = fx.filter(function (f) { return now - f.at < f.dur; });
    fx.forEach(function (f) {
      var p = (now - f.at) / f.dur;
      if (f.kind === 'net') A.net(ctx, f.x, f.y, p, sim.tick < sim.frozenUntil, sim.netR);
      else if (f.kind === 'text') { ctx.globalAlpha = 1 - p; ctx.font = '800 20px Hanken Grotesk, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(41,30,23,.8)'; ctx.strokeText(f.text, f.x, f.y - p * 26); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y - p * 26); ctx.globalAlpha = 1; }
      else if (f.kind === 'say') bubble(f.text, f.x, f.y, 1 - Math.max(0, p - 0.7) / 0.3);
    });
    if (mode === 'play' || mode === 'title') hud(now);
    if (mode === 'title') titleCard();
    if (banner && now < banner.until) {
      var by = banner.small ? 120 : 270, bh = banner.small ? 44 : 66;
      ctx.fillStyle = 'rgba(41,30,23,.85)'; A.rr(ctx, 30, by, 300, bh, 14); ctx.fill(); ctx.fillStyle = '#EFD278';
      ctx.font = 'italic 500 ' + (banner.small ? 22 : 30) + 'px Newsreader, Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText(banner.text, W / 2, by + (banner.small ? 29 : 42));
    }
    if (NET && mode === 'play' && pointer) A.net(ctx, pointer[0], pointer[1], 0, sim.tick < sim.frozenUntil, sim.netR);
  }
  function bubble(text, x, y, alpha) {
    ctx.font = '700 14px Hanken Grotesk, sans-serif'; var w = ctx.measureText(text).width + 18; x = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, x)); y = Math.max(110, y);
    ctx.globalAlpha = Math.max(0, alpha); ctx.fillStyle = '#fff'; A.rr(ctx, x - w / 2, y - 16, w, 26, 13); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 5, y + 9); ctx.lineTo(x, y + 17); ctx.lineTo(x + 5, y + 9); ctx.fill();
    ctx.fillStyle = '#291E17'; ctx.textAlign = 'center'; ctx.fillText(text, x, y + 2); ctx.globalAlpha = 1;
  }
  function hud() {
    var left = Math.max(0, C.TICKS - sim.tick) / C.FPS;
    ctx.fillStyle = 'rgba(41,30,23,.82)'; A.rr(ctx, 10, 8, 110, 40, 20); ctx.fill(); A.rr(ctx, W - 120, 8, 110, 40, 20); ctx.fill();
    ctx.fillStyle = '#EFD278'; ctx.font = '800 22px Hanken Grotesk, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(sim.res.score, 58, 36);
    A.iguana(ctx, { x: 34, y: 28, hx: 1, hy: 0, size: 0.38, id: 0, kind: 'iguana' }, 0);
    ctx.textAlign = 'right'; ctx.fillStyle = left <= 10 ? '#FF8A70' : '#EFD278'; ctx.fillText('0:' + ('0' + Math.ceil(left)).slice(-2), W - 24, 36);
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(W - 112, 41, 94, 3); ctx.fillStyle = '#EFD278'; ctx.fillRect(W - 112, 41, 94 * left / C.SECONDS, 3);
    if (sim.tick < sim.frozenUntil) { ctx.fillStyle = 'rgba(180,220,245,.18)'; ctx.fillRect(0, 0, W, H); }
    if (ART.hud) ART.hud(ctx, sim);
    if (NET && sim.streak >= 2) {   // the combo, under the score
      var m = C.mult(sim); ctx.fillStyle = m > 1 ? 'rgba(201,242,138,.95)' : 'rgba(41,30,23,.7)'; A.rr(ctx, 10, 54, m > 1 ? 120 : 92, 24, 12); ctx.fill();
      ctx.fillStyle = m > 1 ? '#291E17' : '#EFD278'; ctx.font = '700 13px Hanken Grotesk, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText((m > 1 ? '×' + m + ' · ' : '') + sim.streak + ' in a row', 20, 70);
    }
    if (NET && sim.netR > C.NET_R) { ctx.fillStyle = '#D9A520'; ctx.font = '700 12px Hanken Grotesk, sans-serif'; ctx.textAlign = 'right'; ctx.fillText('Big net', W - 24, 66); }
  }
  function titleCard() {
    ctx.fillStyle = '#291E17'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#EFD278'; ctx.textAlign = 'center'; ctx.font = 'italic 500 34px Newsreader, Georgia, serif';
    ctx.fillText('Gentrify iguanas,', W / 2, H / 2 - 12); ctx.fillStyle = '#FBF4E2'; ctx.fillText('not people.', W / 2, H / 2 + 30);
    if (FINAL) { ctx.font = '600 15px Hanken Grotesk, sans-serif'; ctx.fillStyle = '#BFAF98'; ctx.fillText('Final round · ' + FINAL, W / 2, H / 2 + 80); }
  }
  function loop(now) { frameStep(now); draw(now); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);

  // ---------------------------------------------------------------- share
  function shareCard(score) {
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1350; var g = c.getContext('2d');
    g.fillStyle = '#291E17'; g.fillRect(0, 0, 1080, 1350);
    g.save(); g.translate(540, 380); g.scale(5, 5); A.iguana(g, { x: 0, y: 0, hx: 1, hy: 0, size: 1, id: 0, kind: 'iguana' }, 3); g.restore();
    g.textAlign = 'center'; g.fillStyle = '#EFD278'; g.font = '600 260px Newsreader, Georgia, serif'; g.fillText(String(score), 540, 790);
    g.fillStyle = '#FBF4E2'; g.font = '500 54px Hanken Grotesk, sans-serif'; g.fillText('points in ' + G.name, 540, 880);
    g.font = 'italic 500 56px Newsreader, Georgia, serif'; g.fillStyle = '#EFD278'; g.fillText('Gentrify iguanas, not people.', 540, 1050);
    g.font = '500 40px Hanken Grotesk, sans-serif'; g.fillStyle = '#BFAF98'; g.fillText('Beat me: sidesuites.com/iguanas', 540, 1230);
    return new Promise(function (ok) { c.toBlob(ok, 'image/png'); });
  }
  $('[data-share]').addEventListener('click', function () {
    var score = last ? last.score : 0, text = 'I scored ' + score + ' catching iguanas in ' + G.name + '. Play one round to enter the drawing for a free Sidesuite.', url = location.origin === 'https://sidesuites.com' ? location.href.split(/[?#]/)[0] : 'https://sidesuites.com/iguanas/';
    shareCard(score).then(function (blob) {
      var file = blob && window.File ? new File([blob], 'iguanas-' + score + '.png', { type: 'image/png' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], text: text + ' ' + url });
      if (navigator.share) return navigator.share({ title: G.name, text: text, url: url });
      return navigator.clipboard.writeText(text + ' ' + url).then(function () { $('[data-status]').textContent = 'Copied. Paste it anywhere to challenge your friends.'; });
    }).catch(function () {});
  });

  // ---------------------------------------------------------------- leaderboard
  var boardPanel = $('#boardPanel');
  $$('[data-open-board]').forEach(function (b) { b.addEventListener('click', function () { boardPanel.classList.add('open'); loadBoard(); }); });
  $('[data-close]', boardPanel).addEventListener('click', function () { boardPanel.classList.remove('open'); });
  // Three boards: the contest (best single round, all time), this week (weekly prizes), today's yard (one try a day).
  var boards = null, tab = 'all';
  $$('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { tab = b.dataset.tab; paintBoard(); }); });
  function paintBoard() {
    var ol = $('#board'), r = boards; if (!r) return;
    $$('[data-tab]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.tab === tab)); });
    var list = tab === 'week' ? r.week || [] : tab === 'day' ? r.day || [] : r.board, you = tab === 'week' ? r.youWeek : tab === 'day' ? r.youDay : r.you;
    ol.innerHTML = list.length ? list.map(function (x) {
      return '<li class="' + (you === x.rank ? 'me ' : '') + (tab === 'all' && x.rank <= 5 || tab === 'week' && x.rank <= 3 ? 'top' : '') + '"><span class="r">' + x.rank + '</span><span>' + esc(x.name) + '</span><span class="s">' + x.score + '</span></li>';
    }).join('') : '<li class="empty">' + (tab === 'day' ? 'Nobody has played today\'s yard yet.' : tab === 'week' ? 'No scores this week yet.' : 'No scores yet. Be the first.') + '</li>';
    $('[data-you]').textContent = you ? 'You\'re #' + you + (tab === 'day' ? ' today.' : tab === 'week' ? ' this week.' : '.') : '';
    $('[data-tabnote]').textContent = tab === 'day' ? 'Everyone plays the same yard today, one try each. It resets at midnight ET and doesn\'t count toward the Sidesuite.'
      : tab === 'week' ? 'Best round this week (Monday to Sunday, ET).' : 'Best single round per player.';
  }
  function loadBoard() {
    var ol = $('#board');
    if (!api) { ol.innerHTML = '<li class="empty">The leaderboard isn\'t connected yet.</li>'; return; }
    api.post('game_board', { token: token || '' }).then(function (r) {
      if (!r.ok) throw 0;
      boards = r; paintBoard();
    }).catch(function () { ol.innerHTML = '<li class="empty">The leaderboard is unavailable right now.</li>'; });
  }
  loadBoard(); setInterval(function () { if (mode !== 'play') loadBoard(); }, 60000);

  // ---------------------------------------------------------------- account
  var sheet = $('#signSheet'), emailForm = $('#emailForm'), codeForm = $('#codeForm'), joinForm = $('#joinForm');
  // The yard check: Check My Lot runs on the player's address in a hidden frame and tells this page its rating.
  // It decides nothing in the game; it tells the player (and the team) whether their yard could take a Sidesuite.
  var lotStep = $('#lotStep');
  function enterNote() {
    return contest === 'soon' ? ' The drawing hasn\'t opened yet. Once it opens, play one round and you\'re in. We\'ll email you when it starts.'
      : contest === 'closed' ? ' The drawing has closed.' : ' Play one round to enter the drawing.';
  }
  function checkYard(address) {
    [emailForm, codeForm, joinForm].forEach(function (x) { x.hidden = true; }); lotStep.hidden = false;
    var out = $('[data-lot]', lotStep), done = false, frame = document.createElement('iframe');
    out.textContent = 'Checking whether that yard fits a Sidesuite…'; $('[data-lot-link]', lotStep).hidden = false; $('[data-lot-link]', lotStep).href = '/check-my-lot/?address=' + encodeURIComponent(address);
    frame.src = '/check-my-lot/?address=' + encodeURIComponent(address); frame.title = 'Check My Lot'; frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1;
    frame.style.cssText = 'position:absolute;width:1px;height:1px;left:-9999px;border:0';
    function finish(row) {
      if (done) return; done = true; window.removeEventListener('message', onMsg); setTimeout(function () { frame.remove(); }, 1000);
      var L = row && row.Likelihood, county = row && row.County || '', slug = row && row.Slug || '', area = row && (row.Jurisdiction || row.City) || '';
      var outside = L === 'Outside service area' || (county || slug) && !(/broward/i.test(county) || slug === 'miami' || slug === 'unincorporated-miami-dade');
      var play = enterNote();
      out.textContent = outside ? 'That address looks outside the area we build in (Broward County, the City of Miami and unincorporated Miami-Dade), so it can\'t take the Sidesuite. You can still enter: if you win, you pick a backyard in the area.'
        : L === 'Highly likely' ? 'Good news: that yard looks like a strong fit for a Sidesuite.' + play
        : L === 'Likely' ? 'That yard could take a Sidesuite, with a few things to confirm. If you\'re drawn, we\'ll check it with you and the owner.' + play
        : L === 'Unlikely' ? 'That yard doesn\'t look like it can take a Sidesuite today. If you\'re drawn, you can pick another backyard that qualifies.' + play
        : 'We couldn\'t check that address automatically. If you\'re drawn, we\'ll check the yard with you.' + play;
      api.post('game_lot', { token: token, address: address, likelihood: L || 'Not checked', folio: row && row.Folio || '', county: county, slug: slug, area: area }).catch(function () {});
    }
    function onMsg(e) { if (e.origin === location.origin && e.data && e.data.type === 'sidesuites-lot') finish(e.data.row); }
    window.addEventListener('message', onMsg); document.body.appendChild(frame);
    setTimeout(function () { finish(null); }, 45000);
  }
  $('[data-lot-done]', lotStep).addEventListener('click', function () { sheet.close(); });
  function step(which) { lotStep.hidden = true; [emailForm, codeForm, joinForm].forEach(function (f) { f.hidden = f !== which; $('[data-msg]', f).textContent = ''; }); var i = $('input:not([type=checkbox])', which); if (i) setTimeout(function () { i.focus(); }, 30); }
  function openSign() { if (!api) return; step(token && !player ? joinForm : emailForm); if (sheet.showModal) sheet.showModal(); else sheet.setAttribute('open', ''); }
  $$('[data-signin]').forEach(function (b) { b.addEventListener('click', openSign); });
  function signOut() { token = null; player = null; store.set('iguana-token', null); paintAccount(); loadBoard(); }
  function paintAccount() {
    var who = player ? 'Playing as ' + (player.handle ? '@' + player.handle : player.name) + (player.best ? ' · best ' + player.best : '') + (player.entered ? ' · in the drawing' : contest === 'soon' ? ' · the drawing opens soon' : ' · play one round to enter') : FINAL ? 'Final round for ' + FINAL : api ? 'Not signed up: rounds are practice.' : 'Practice mode.';
    $('[data-who]').textContent = who;
    $$('[data-signin]').forEach(function (b) { b.hidden = !!player || !api || !!FINAL; });
    $$('[data-daily]').forEach(function (b) { b.hidden = !player || !api || !!FINAL || !NET; });
    var a = $('[data-acct]');
    a.innerHTML = player ? esc(who) + ' · <button type="button" data-out>Log out</button>' : api && !FINAL ? '<button type="button" data-in>Sign up or log in</button> to put your rounds on the board.' : '';
    var o = $('[data-out]', a); if (o) o.addEventListener('click', signOut);
    var n = $('[data-in]', a); if (n) n.addEventListener('click', openSign);
  }
  function msg(f, t) { $('[data-msg]', f).textContent = t; }
  function busyForm(f, b) { $('button[type=submit]', f).disabled = b; }
  var pendingEmail = '';
  emailForm.addEventListener('submit', function (e) {
    e.preventDefault(); pendingEmail = emailForm.email.value.trim().toLowerCase(); busyForm(emailForm, true);
    api.post('game_code', { email: pendingEmail }).then(function (r) {
      busyForm(emailForm, false);
      if (r.ok) { $('[data-email]', codeForm).textContent = pendingEmail; return step(codeForm); }
      msg(emailForm, r.error === 'wait' ? 'A code was just sent. Wait a minute, then try again.' : r.error === 'email' ? 'Check the email address.' : 'Something went wrong. Try again.');
    }, function () { busyForm(emailForm, false); msg(emailForm, 'No connection. Try again.'); });
  });
  $('[data-back]', codeForm).addEventListener('click', function () { step(emailForm); });
  codeForm.addEventListener('submit', function (e) {
    e.preventDefault(); busyForm(codeForm, true);
    api.post('game_login', { email: pendingEmail, code: codeForm.code.value }).then(function (r) {
      busyForm(codeForm, false);
      if (!r.ok) return msg(codeForm, 'That code didn\'t work. Check it, or go back for a new one.');
      token = r.token; store.set('iguana-token', token); player = r.player; contest = r.contest || contest;
      if (player) { sheet.close(); paintAccount(); loadBoard(); } else step(joinForm);
    }, function () { busyForm(codeForm, false); msg(codeForm, 'No connection. Try again.'); });
  });
  function roleFields() {
    var role = (joinForm.querySelector('input[name=role]:checked') || {}).value || 'owner';
    $$('[data-for]', joinForm).forEach(function (n) { n.hidden = n.getAttribute('data-for') !== role; });
    joinForm.address.required = role === 'owner';
  }
  $$('input[name=role]', joinForm).forEach(function (x) { x.addEventListener('change', roleFields); }); roleFields();
  joinForm.addEventListener('submit', function (e) {
    e.preventDefault(); var f = joinForm; busyForm(f, true);
    var role = (f.querySelector('input[name=role]:checked') || {}).value || '', addr = role === 'owner' ? f.address.value.trim() : '';
    if (!role) { busyForm(f, false); return msg(f, 'Choose which drawing to enter.'); }
    if (role === 'owner' && addr.length < 6) { busyForm(f, false); return msg(f, 'Enter the address where you\'d put the Sidesuite.'); }
    api.post('game_join', { token: token, botcheck: f.botcheck.value, data: { role: role, name: f.name.value, phone: f.phone.value, zip: f.zip.value, handle: f.handle.value.replace(/^@/, ''),
      address: addr, owns: role === 'owner' ? f.owns.value : '', move: role === 'renter' ? f.move.value : '', support: f.support.checked, updates: f.updates.checked, agree: f.agree.checked } }).then(function (r) {
      busyForm(f, false);
      if (r.auth === false) { signOut(); return step(emailForm); }
      if (!r.ok) return msg(f, r.error || 'Something went wrong. Try again.');
      player = r.player; contest = r.contest || contest; paintAccount(); loadBoard();
      if (role === 'owner') return checkYard(addr + (f.zip.value ? ' ' + f.zip.value : ''));
      [emailForm, codeForm, joinForm].forEach(function (x) { x.hidden = true; }); lotStep.hidden = false; $('[data-lot-link]', lotStep).hidden = true;
      $('[data-lot]', lotStep).textContent = 'Your Sidenet account is ready.' + enterNote();
    }, function () { busyForm(f, false); msg(f, 'No connection. Try again.'); });
  });
  if (api && token && !FINAL) api.post('game_me', { token: token }).then(function (r) {
    if (r.auth === false) return signOut();
    if (r.ok) { player = r.player; contest = r.contest || contest; paintAccount(); }
  }).catch(function () {});
  paintAccount();

  // ---------------------------------------------------------------- the rest
  $$('[data-play]').forEach(function (b) { b.addEventListener('click', function () { play(null, false); }); });
  $$('[data-daily]').forEach(function (b) { b.addEventListener('click', function () { play(null, true); }); });
  var help = $('#helpSheet');
  $('[data-help]', help).innerHTML = ['h1', '.lede', '.points', '.tips', '.side-l .fine'].map(function (q) { var n = $('.side-l ' + q) || $(q); return n ? n.outerHTML : ''; }).join('');
  $$('[data-open-help]').forEach(function (b) { b.addEventListener('click', function () { help.showModal(); }); });
  if (FINAL) { $('#startScreen h2').insertAdjacentHTML('afterend', '<p><b>Final round: ' + esc(FINAL) + '</b><br>Every finalist plays the same yard.</p>'); }
})();
