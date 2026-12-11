/* Este Patio Es Nuestro: the rules of one round.
 *
 * This one file runs in two places, unchanged:
 *   - in the browser (iguanas/game.js draws it and feeds it the player's taps);
 *   - on the server, pasted as tools/team-backend/GameCore.gs, which replays every submitted round from its seed and
 *     tap log and computes the score itself. The score the browser shows is never trusted.
 * So it must be deterministic: the same seed and taps give the same result on every device. It uses only + - * /,
 * Math.sqrt and Math.floor (exact in every JavaScript engine), its own seeded random numbers, and a fixed 60 ticks a second.
 * tools/iguanas/test.js checks that GameCore.gs is a byte-for-byte copy of this file.
 */
var IguanaCore = (function () {
  'use strict';
  var W = 360, H = 640, FPS = 60, SECONDS = 45, TICKS = SECONDS * FPS;
  var SWARM_AT = TICKS - 10 * FPS, SWARM_SIZE = 40;        // "Y somos 40": the last 10 seconds
  var NET_R = 10, BODY_R = 18, TAIL_LEN = 40, TAIL_R = 6;    // hit sizes, in field units (the field is 360 x 640)
  var COOLDOWN = 15;                                          // a swing takes 0.25 s before the next one
  var FREEZE = FPS;                                           // a mango hit freezes the net for 1 s
  var POINTS = { iguana: 1, gold: 5, boss: 10, neighbor: -3 };
  var BIG_NET_R = 14;                                         // the net after catching the gold coconut
  var BOSS_HP = 3, COMBO_EVERY = 5, COMBO_MAX = 4;            // x2 after 5 in a row, x3 after 10, x4 after 15
  var NEIGHBORS = { cat: { r: 16, v: 1.7 }, dog: { r: 20, v: 1.35 }, abuela: { r: 24, v: 0.6 }, squirrel: { r: 12, v: 2.2 } };
  var NEIGHBOR_KINDS = ['cat', 'dog', 'squirrel', 'squirrel', 'cat', 'dog', 'abuela'];
  // Where iguanas hide. While hidden they can't be netted.
  var SPOTS = [
    { name: 'pot', x: 70, y: 330 },
    { name: 'tree', x: 285, y: 150 },
    { name: 'rock', x: 290, y: 420 },
    { name: 'pool', x: 115, y: 535 }
  ];
  var TREE = { x: 285, y: 150, r: 62 };
  var LAWN = { x0: 16, x1: W - 16, y0: 200, y1: H - 16 };

  function rng(seed) {   // mulberry32: 32-bit integer math, identical everywhere
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function between(r, lo, hi) { return lo + r() * (hi - lo); }
  function int(r, lo, hi) { return lo + Math.floor(r() * (hi - lo + 1)); }

  function create(seed) {
    seed = seed >>> 0;
    return {
      seed: seed, tick: 0, over: false,
      spawnR: rng(seed ^ 0x9E3779B9), moveR: rng(seed ^ 0x85EBCA6B),
      nextId: 1, nextSpawn: 20, nextNeighbor: 120, nextMango: 60, swarmLeft: SWARM_SIZE,
      netR: NET_R, streak: 0, coconutAt: 0, bossAt: 0, coconuts: [],
      iguanas: [], neighbors: [], mangoes: [], tails: [], events: [],
      nextSwing: 0, frozenUntil: 0,
      res: { score: 0, catches: 0, golds: 0, neighbors: 0, tails: 0, swings: 0, misses: 0, mangoHits: 0, boss: 0, bossHits: 0, coconut: 0, maxStreak: 0, react: [], offs: [] }
    };
  }
  function mult(s) { var m = 1 + Math.floor(s.streak / COMBO_EVERY); return m > COMBO_MAX ? COMBO_MAX : m; }
  function breakStreak(s) { s.streak = 0; }
  function plan(s) {   // once a round: the boss (15-30 s in) and the gold coconut (10-35 s in)
    s.bossAt = int(s.spawnR, 15 * FPS, 30 * FPS); s.coconutAt = int(s.spawnR, 10 * FPS, 35 * FPS);
  }
  function spawnBoss(s) {
    var r = s.spawnR, p = edgePoint(r);
    var t = lawnPoint(r);
    s.iguanas.push({ id: s.nextId++, kind: 'boss', x: p.x, y: p.y, hx: 1, hy: 0, v: 0.85, legs: 10, hides: false, size: 1.35, hp: BOSS_HP, noTail: true,
      state: 'move', tx: t.x, ty: t.y, spot: -1, until: 0, seen: -1, born: s.tick, turn: 0, rush: 0 });
    s.events.push({ t: 'boss' });
  }
  function r0(s) { return s.spawnR; }
  function speedMul(s) { return 1 + 0.9 * s.tick / TICKS; }
  function visible(o) { return o.x > 0 && o.x < W && o.y > 0 && o.y < H; }

  function edgePoint(r) {   // just off the left, right or bottom edge
    var side = int(r, 0, 2);
    if (side === 0) return { x: -30, y: between(r, 230, H - 40) };
    if (side === 1) return { x: W + 30, y: between(r, 230, H - 40) };
    return { x: between(r, 40, W - 40), y: H + 30 };
  }
  function lawnPoint(r) { return { x: between(r, LAWN.x0, LAWN.x1), y: between(r, LAWN.y0, LAWN.y1) }; }

  function spawnIguana(s, swarm) {
    var r = s.spawnR, p = edgePoint(r), gold = r() < 0.1;
    var g = {
      id: s.nextId++, kind: gold ? 'gold' : 'iguana', x: p.x, y: p.y, hx: 1, hy: 0,
      v: (gold ? 1.75 : 1.05) * between(r, 0.85, 1.15) * (swarm ? 1.15 : 1), turn: 0,
      legs: swarm ? int(r, 2, 3) : int(r, 4, 8), hides: !gold && !swarm, size: gold ? 0.6 : between(r, 0.6, 0.85),
      state: 'move', tx: 0, ty: 0, spot: -1, until: 0, seen: -1, born: s.tick
    };
    var t = lawnPoint(r); g.tx = t.x; g.ty = t.y;
    s.iguanas.push(g);
  }
  function spawnNeighbor(s) {
    var r = s.spawnR, k = NEIGHBOR_KINDS[int(r, 0, NEIGHBOR_KINDS.length - 1)], left = r() < 0.5, y = between(r, 240, H - 50);
    s.neighbors.push({ id: s.nextId++, kind: k, x: left ? -40 : W + 40, y: y, tx: left ? W + 60 : -60, ty: y + between(r, -60, 60),
      hx: left ? 1 : -1, hy: 0, v: NEIGHBORS[k].v, r: NEIGHBORS[k].r, state: 'move', zig: k === 'squirrel' || k === 'cat' ? 1 : 0, left: left, turn: 0 });
  }
  function spawnMango(s) {
    var r = s.spawnR;
    var fromTree = r() < 0.35;
    s.mangoes.push({ id: s.nextId++, x: fromTree ? TREE.x + between(r, -48, 48) : between(r, 20, W - 20), y: fromTree ? TREE.y + between(r, -20, 20) : -20,
      vy: between(r, 0.5, 1.5), ground: between(r, 300, H - 20), landed: -1 });
  }

  // Move toward (tx, ty); true on arrival.
  function walk(o, v) {
    var dx = o.tx - o.x, dy = o.ty - o.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d <= v) { o.x = o.tx; o.y = o.ty; return true; }
    o.hx = dx / d; o.hy = dy / d; o.x += o.hx * v; o.y += o.hy * v;
    return false;
  }
  function exitPoint(o) {   // the nearest edge, off screen
    var l = o.x, rr = W - o.x, b = H - o.y;
    if (l <= rr && l <= b) return { x: -40, y: o.y };
    if (rr <= b) return { x: W + 40, y: o.y };
    return { x: o.x, y: H + 40 };
  }

  function catchable(g) { return g.state === 'move' || g.state === 'leave'; }
  function dist2(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
  function segDist2(px, py, ax, ay, bx, by) {
    var vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay, L = vx * vx + vy * vy, t = L ? (wx * vx + wy * vy) / L : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    return dist2(px, py, ax + vx * t, ay + vy * t);
  }

  function swing(s, x, y) {
    var R = s.res, ev = s.events;
    if (s.tick < s.frozenUntil || s.tick < s.nextSwing) return;   // net frozen or still mid-swing: the tap does nothing
    s.nextSwing = s.tick + COOLDOWN; R.swings++;
    var i, m, best = null, bd = 0, d;
    for (i = 0; i < s.coconuts.length; i++) {
      m = s.coconuts[i];
      if (m.landed < 0 && dist2(x, y, m.x, m.y) <= (16 + s.netR) * (16 + s.netR)) {
        s.coconuts.splice(i, 1); s.netR = BIG_NET_R; R.coconut = 1;
        ev.push({ t: 'coconut', x: x, y: y }); return;
      }
    }
    for (i = 0; i < s.mangoes.length; i++) {
      m = s.mangoes[i];
      if (m.landed < 0 && dist2(x, y, m.x, m.y) <= (14 + NET_R) * (14 + NET_R)) {
        s.mangoes.splice(i, 1); s.frozenUntil = s.tick + FREEZE; R.mangoHits++; breakStreak(s);
        ev.push({ t: 'mango', x: x, y: y }); return;
      }
    }
    for (i = 0; i < s.iguanas.length; i++) {
      var g = s.iguanas[i]; if (!catchable(g) || !visible(g)) continue;
      var br = BODY_R * g.size + s.netR; d = dist2(x, y, g.x, g.y);
      if (d <= br * br && (!best || d < bd)) { best = g; bd = d; }
    }
    for (i = 0; i < s.neighbors.length; i++) {
      var n = s.neighbors[i]; if (!visible(n)) continue;
      d = dist2(x, y, n.x, n.y);
      if (d <= (n.r + s.netR) * (n.r + s.netR) && (!best || d < bd)) { best = n; bd = d; }
    }
    if (best && NEIGHBORS[best.kind]) {
      s.neighbors.splice(s.neighbors.indexOf(best), 1);
      R.neighbors++; R.score = Math.max(0, R.score + POINTS.neighbor); breakStreak(s);
      ev.push({ t: 'neighbor', kind: best.kind, x: best.x, y: best.y });
      return;
    }
    if (best && best.kind === 'boss' && best.hp > 1) {   // the boss takes 3 hits; each one makes it bolt
      best.hp--; R.bossHits++; s.streak++; if (s.streak > R.maxStreak) R.maxStreak = s.streak;
      best.rush = s.tick + 45; best.turn = 0;
      ev.push({ t: 'bossHit', x: best.x, y: best.y, hp: best.hp, mult: mult(s) });
      return;
    }
    if (best) {
      s.iguanas.splice(s.iguanas.indexOf(best), 1);
      var gold = best.kind === 'gold', boss = best.kind === 'boss', k = mult(s), pts = (boss ? POINTS.boss : gold ? POINTS.gold : POINTS.iguana) * k;
      if (boss) { R.boss = 1; R.bossHits++; } else { R.catches++; if (gold) R.golds++; }
      R.score += pts; s.streak++; if (s.streak > R.maxStreak) R.maxStreak = s.streak;
      R.react.push(best.seen >= 0 ? s.tick - best.seen : -1);
      R.offs.push(Math.round(Math.sqrt(bd)));
      ev.push({ t: 'catch', kind: best.kind, x: best.x, y: best.y, size: best.size, pts: pts, mult: k, streak: s.streak });
      return;
    }
    // no body: a tail? It drops the tail and escapes, fast.
    for (i = 0; i < s.iguanas.length; i++) {
      var q = s.iguanas[i]; if (!catchable(q) || !visible(q) || q.tailless || q.noTail) continue;
      var sz = q.size, ax = q.x - q.hx * BODY_R * sz, ay = q.y - q.hy * BODY_R * sz;
      d = segDist2(x, y, ax, ay, ax - q.hx * TAIL_LEN * sz, ay - q.hy * TAIL_LEN * sz);
      if (d <= (TAIL_R + s.netR) * (TAIL_R + s.netR) && (!best || d < bd)) { best = q; bd = d; }
    }
    if (best) {
      best.tailless = true; best.state = 'flee'; var e = exitPoint(best); best.tx = e.x; best.ty = e.y;
      R.tails++; breakStreak(s); s.tails.push({ x: best.x - best.hx * (BODY_R + TAIL_LEN / 2) * best.size, y: best.y - best.hy * (BODY_R + TAIL_LEN / 2) * best.size, hx: best.hx, hy: best.hy, size: best.size, at: s.tick });
      ev.push({ t: 'tail', x: x, y: y });
      return;
    }
    R.misses++; breakStreak(s); ev.push({ t: 'miss', x: x, y: y });
  }

  function moveIguana(s, g) {
    var r = s.moveR, mul = speedMul(s);
    if (g.seen < 0 && visible(g)) g.seen = s.tick;
    if (g.state === 'hide') {
      if (s.tick >= g.until) { g.state = 'move'; g.seen = s.tick; var p = lawnPoint(r); g.tx = p.x; g.ty = p.y; g.spot = -1; }
      return true;
    }
    var v = g.v * mul * (g.state === 'flee' ? 2.4 : 1) * (s.tick < g.rush ? 2.6 : 1);
    if (g.state === 'move' && g.spot < 0 && s.tick >= g.turn) {   // darts: a new direction every 0.3 to 0.8 s
      g.turn = s.tick + int(r, 18, 48); var j = jink(r, g); g.tx = j.x; g.ty = j.y;
    }
    if (!walk(g, v)) return true;
    if (g.state === 'leave' || g.state === 'flee') return false;   // gone over the fence
    if (g.spot >= 0) { g.state = 'hide'; g.until = s.tick + int(r, 45, 120); return true; }
    if (--g.legs <= 0) { g.state = 'leave'; var e = exitPoint(g); g.tx = e.x; g.ty = e.y; return true; }
    if (g.hides && r() < 0.5) { g.spot = int(r, 0, SPOTS.length - 1); g.tx = SPOTS[g.spot].x + between(r, -6, 6); g.ty = SPOTS[g.spot].y + between(r, -6, 6); }
    else { var q = jink(r, g); g.tx = q.x; g.ty = q.y; g.turn = s.tick + int(r, 18, 48); }
    return true;
  }
  function jink(r, g) {   // a point 50 to 130 units away, on the lawn
    var dx = between(r, -1, 1), dy = between(r, -1, 1), d = Math.sqrt(dx * dx + dy * dy) || 1, k = between(r, 50, 130);
    var x = g.x + dx / d * k, y = g.y + dy / d * k;
    return { x: x < LAWN.x0 ? LAWN.x0 : x > LAWN.x1 ? LAWN.x1 : x, y: y < LAWN.y0 ? LAWN.y0 : y > LAWN.y1 ? LAWN.y1 : y };
  }

  // One tick. taps = [[x, y], ...] made while the previous tick was on screen.
  function step(s, taps) {
    if (s.over) return s;
    s.events = [];
    if (s.tick === 0) plan(s);
    for (var i = 0; taps && i < taps.length; i++) swing(s, taps[i][0], taps[i][1]);
    if (s.tick === s.bossAt) spawnBoss(s);
    if (s.tick === s.coconutAt) s.coconuts.push({ id: s.nextId++, x: TREE.x + between(r0(s), -40, 40), y: TREE.y, vy: 0.4, ground: between(r0(s), 360, H - 30), landed: -1 });
    var r = s.spawnR, frac = s.tick / TICKS;
    if (s.tick >= s.nextSpawn) {
      if (s.tick < SWARM_AT) {
        var alive = s.iguanas.length;
        if (alive < 9 + Math.floor(frac * 8)) spawnIguana(s, false);
        s.nextSpawn = s.tick + Math.floor(between(r, 34, 60) * (1 - 0.5 * frac));
      } else if (s.swarmLeft > 0) { s.swarmLeft--; spawnIguana(s, true); s.nextSpawn = s.tick + 13; }
    }
    if (s.tick >= s.nextNeighbor && s.tick < TICKS - 60) { spawnNeighbor(s); s.nextNeighbor = s.tick + int(r, 70, 150); }
    if (s.tick >= s.nextMango && s.tick < TICKS - 30) { spawnMango(s); s.nextMango = s.tick + Math.floor(int(r, 50, 110) * (1 - 0.4 * frac)); }
    s.iguanas = s.iguanas.filter(function (g) { return moveIguana(s, g); });
    s.neighbors = s.neighbors.filter(function (n) {
      if (n.zig && s.tick >= n.turn && visible(n)) { n.turn = s.tick + int(s.moveR, 20, 45); n.ty = n.y + between(s.moveR, -90, 90); if (n.ty < LAWN.y0) n.ty = LAWN.y0; if (n.ty > LAWN.y1) n.ty = LAWN.y1; }
      return !walk(n, n.v * (1 + 0.3 * frac));
    });
    s.mangoes = s.mangoes.filter(function (m) {
      if (m.landed >= 0) return s.tick - m.landed < 90;
      m.vy += 0.06; m.y += m.vy;
      if (m.y >= m.ground) { m.y = m.ground; m.landed = s.tick; }
      return true;
    });
    s.tails = s.tails.filter(function (t) { return s.tick - t.at < 120; });
    s.coconuts = s.coconuts.filter(function (m) {   // the gold coconut falls slowly; once it lands it rolls away
      if (m.landed >= 0) return s.tick - m.landed < 40;
      m.vy += 0.035; m.y += m.vy;
      if (m.y >= m.ground) { m.y = m.ground; m.landed = s.tick; }
      return true;
    });
    s.tick++;
    if (s.tick >= TICKS) s.over = true;
    return s;
  }

  // Replay a whole round. taps = [[tick, x, y], ...] in tick order (what the browser sends the server).
  function run(seed, taps) {
    var s = create(seed), k = 0;
    while (!s.over) {
      var now = [];
      while (k < taps.length && taps[k][0] === s.tick) { now.push([taps[k][1], taps[k][2]]); k++; }
      step(s, now);
    }
    return s.res;
  }

  // A tap log a person could have sent: whole numbers, ticks in order and inside the round, points on the field.
  function validTaps(taps) {
    if (!Array.isArray(taps) || taps.length > 4000) return false;
    var last = 0;
    for (var i = 0; i < taps.length; i++) {
      var t = taps[i];
      if (!Array.isArray(t) || t.length !== 3) return false;
      for (var j = 0; j < 3; j++) if (typeof t[j] !== 'number' || Math.floor(t[j]) !== t[j]) return false;
      if (t[0] < last || t[0] >= TICKS || t[1] < 0 || t[1] > W || t[2] < 0 || t[2] > H) return false;
      last = t[0];
    }
    return true;
  }

  return {
    W: W, H: H, FPS: FPS, SECONDS: SECONDS, TICKS: TICKS, SWARM_AT: SWARM_AT, NET_R: NET_R, BODY_R: BODY_R, TAIL_LEN: TAIL_LEN,
    COOLDOWN: COOLDOWN, POINTS: POINTS, BIG_NET_R: BIG_NET_R, BOSS_HP: BOSS_HP, mult: mult, SPOTS: SPOTS, TREE: TREE, NEIGHBORS: NEIGHBORS,
    create: create, step: step, run: run, validTaps: validTaps, catchable: catchable
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = IguanaCore;
