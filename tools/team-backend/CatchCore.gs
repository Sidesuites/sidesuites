/* Iguana Rain (catch and dodge): the rules of one round.
 * Like iguanas/core.js, this file runs unchanged in the browser and on the server (pasted as
 * tools/team-backend/CatchCore.gs), which replays every round from its seed and the player's moves and keeps its
 * own score. Deterministic: + - * /, Math.sqrt, Math.floor, its own seeded random numbers, 60 ticks a second.
 *
 * The player slides along the bottom of the yard with a net. Iguanas fall out of the mango tree: catch them.
 * Coconuts fall too: one on the head costs a heart (3 hearts). A mango in the net makes it sticky (slow) for 1 s.
 * The round ends at 45 s or when the hearts run out. Input: where the player is heading, [tick, x], logged only
 * when it changes.
 */
var CatchCore = (function () {
  'use strict';
  var W = 360, H = 640, FPS = 60, SECONDS = 45, TICKS = SECONDS * FPS, SWARM_AT = TICKS - 10 * FPS;
  var PLAYER_Y = 586, NET_Y = 548, NET_HALF = 24, BODY_HALF = 14, GROUND = 626;
  var SPEED = 6.2, STICKY_SPEED = 2, STICKY = FPS, HEARTS = 3, SAFE = 60;
  var POINTS = { iguana: 1, gold: 5 };
  var KINDS = { iguana: { r: 11 }, gold: { r: 9 }, coconut: { r: 12 }, mango: { r: 10 } };

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0; var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function between(r, lo, hi) { return lo + r() * (hi - lo); }

  function create(seed) {
    seed = seed >>> 0;
    return { seed: seed, tick: 0, over: false, r: rng(seed ^ 0x51ED270B), nextId: 1, next: 30,
      x: W / 2, target: W / 2, hearts: HEARTS, hurtUntil: 0, stickyUntil: 0, things: [], landed: [], events: [],
      res: { score: 0, catches: 0, golds: 0, escaped: 0, hits: 0, mangoes: 0, moves: 0, jumps: 0, ticks: 0 } };
  }
  function drop(s, swarm) {
    var r = s.r, frac = s.tick / TICKS, roll = r(), kind;
    if (swarm) kind = roll < 0.12 ? 'gold' : roll < 0.8 ? 'iguana' : 'coconut';
    else kind = roll < 0.07 ? 'gold' : roll < 0.55 ? 'iguana' : roll < 0.83 ? 'coconut' : 'mango';
    var x = between(r, 20, W - 20);
    s.things.push({ id: s.nextId++, kind: kind, x: x, y: -20, vx: kind === 'gold' ? between(r, 1.2, 2.2) * (r() < 0.5 ? -1 : 1) : between(r, -0.6, 0.6),
      vy: between(r, 1.2, 2.2) + frac * 2.4 + (kind === 'coconut' ? 0.6 : 0), g: 0.015 + frac * 0.03, r: KINDS[kind].r, spin: between(r, -0.2, 0.2) });
  }
  // inputs = [[x], ...] since the last tick; the last one wins
  function step(s, inputs) {
    if (s.over) return s;
    s.events = [];
    var R = s.res, i;
    if (inputs && inputs.length) {
      var nx = inputs[inputs.length - 1][0];
      R.moves++; if (Math.abs(nx - s.target) > 150) R.jumps++;
      s.target = nx;
    }
    var sp = s.tick < s.stickyUntil ? STICKY_SPEED : SPEED, d = s.target - s.x;
    s.x += d > sp ? sp : d < -sp ? -sp : d;
    var frac = s.tick / TICKS;
    if (s.tick >= s.next) {
      if (s.tick >= SWARM_AT) { drop(s, true); s.next = s.tick + 9; }
      else { drop(s, false); if (s.r() < frac * 0.5) drop(s, false); s.next = s.tick + Math.floor(between(s.r, 26, 44) * (1 - 0.55 * frac)); }
    }
    var keep = [];
    for (i = 0; i < s.things.length; i++) {
      var t = s.things[i];
      t.vy += t.g; t.x += t.vx; t.y += t.vy;
      if (t.x < t.r) { t.x = t.r; t.vx = -t.vx; } else if (t.x > W - t.r) { t.x = W - t.r; t.vx = -t.vx; }
      var inNet = t.y + t.r >= NET_Y - 6 && t.y - t.r <= NET_Y + 8 && Math.abs(t.x - s.x) <= NET_HALF + t.r * 0.4;
      var onHead = t.y + t.r >= PLAYER_Y - 24 && t.y - t.r <= PLAYER_Y + 30 && Math.abs(t.x - s.x) <= BODY_HALF + t.r * 0.6;
      if (t.kind === 'iguana' || t.kind === 'gold') {
        if (inNet) { R.catches++; if (t.kind === 'gold') R.golds++; R.score += POINTS[t.kind]; s.events.push({ t: 'catch', kind: t.kind, x: t.x, y: NET_Y }); continue; }
      } else if (t.kind === 'mango') {
        if (inNet) { R.mangoes++; s.stickyUntil = s.tick + STICKY; s.events.push({ t: 'sticky', x: t.x, y: NET_Y }); continue; }
      } else if (inNet || onHead) {   // coconut
        if (s.tick >= s.hurtUntil) { s.hearts--; R.hits++; s.hurtUntil = s.tick + SAFE; s.events.push({ t: 'hit', x: t.x, y: t.y, hearts: s.hearts }); }
        continue;
      }
      if (t.y - t.r >= GROUND) {
        if (t.kind === 'iguana' || t.kind === 'gold') { R.escaped++; s.landed.push({ x: t.x, dir: t.x < s.x ? -1 : 1, at: s.tick, kind: t.kind, id: t.id }); s.events.push({ t: 'escape', x: t.x, y: GROUND }); }
        continue;
      }
      keep.push(t);
    }
    s.things = keep;
    s.landed = s.landed.filter(function (l) { return s.tick - l.at < 90; });
    s.tick++; R.ticks = s.tick;
    if (s.tick >= TICKS || s.hearts <= 0) s.over = true;
    return s;
  }
  // inputs = [[tick, x], ...] in tick order
  function run(seed, inputs) {
    var s = create(seed), k = 0;
    while (!s.over) {
      var now = [];
      while (k < inputs.length && inputs[k][0] === s.tick) { now.push([inputs[k][1]]); k++; }
      step(s, now);
    }
    return s.res;
  }
  function validTaps(a) {
    if (!Array.isArray(a) || a.length > 6000) return false;
    var last = 0;
    for (var i = 0; i < a.length; i++) {
      var t = a[i];
      if (!Array.isArray(t) || t.length !== 2) return false;
      if (typeof t[0] !== 'number' || typeof t[1] !== 'number' || Math.floor(t[0]) !== t[0] || Math.floor(t[1]) !== t[1]) return false;
      if (t[0] < last || t[0] >= TICKS || t[1] < 0 || t[1] > W) return false;
      last = t[0];
    }
    return true;
  }
  return { W: W, H: H, FPS: FPS, SECONDS: SECONDS, TICKS: TICKS, SWARM_AT: SWARM_AT, PLAYER_Y: PLAYER_Y, NET_Y: NET_Y, NET_HALF: NET_HALF,
    GROUND: GROUND, HEARTS: HEARTS, POINTS: POINTS, create: create, step: step, run: run, validTaps: validTaps };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CatchCore;
