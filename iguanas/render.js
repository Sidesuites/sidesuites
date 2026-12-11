/* Este Patio Es Nuestro: drawing. Draws a round's state (from core.js) on a canvas that is already scaled to the
 * 360 x 640 field. Used by the game (iguanas/game.js) and by the team's replay viewer (iguanas/admin/).
 * Nothing here changes the round. */
var IguanaArt = (function () {
  'use strict';
  var C = IguanaCore, W = C.W, H = C.H, TAU = Math.PI * 2;
  var SKIN = [['#6E9A3A', '#4E7428', '#A9C76A'], ['#A87A4E', '#7C5634', '#D2B08A'], ['#7E8F74', '#5A6A50', '#B7C3A9']];
  var GOLD = ['#E8B730', '#B98A12', '#FFE58A'];
  var BOSS = ['#B4703F', '#6E6A66', '#D9B48C'];   // the big orange-gray one from the videos

  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function circle(ctx, x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill(); }

  // ---------------------------------------------------------------- the yard (static: drawn once into a cached canvas)
  function palm(ctx, x, y, s) {
    ctx.strokeStyle = '#8B6B43'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 8 * s, y - 40 * s, x + 2 * s, y - 80 * s); ctx.stroke();
    var tx = x + 2 * s, ty = y - 80 * s; ctx.strokeStyle = '#3F7A3A'; ctx.lineWidth = 5 * s;
    [[-40, 6], [-28, -14], [0, -22], [28, -14], [40, 6], [-18, 18], [20, 18]].forEach(function (p) {
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + p[0] * s * 0.5, ty + p[1] * s - 14 * s, tx + p[0] * s, ty + p[1] * s); ctx.stroke();
    });
  }
  function yard(ctx) {
    var g = ctx.createLinearGradient(0, 0, 0, 90); g.addColorStop(0, '#8FD3F4'); g.addColorStop(1, '#CDEFFC');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 96);
    palm(ctx, 210, 78, 0.9); palm(ctx, 330, 82, 1.05); palm(ctx, 175, 80, 0.7);
    // white vinyl fence
    ctx.fillStyle = '#F7F7F2'; ctx.fillRect(0, 44, W, 52);
    ctx.strokeStyle = '#D9D9D0'; ctx.lineWidth = 1;
    for (var x = 0; x <= W; x += 24) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x, 38, 18, 58); ctx.strokeRect(x + 0.5, 38.5, 17, 57); ctx.beginPath(); ctx.moveTo(x, 38); ctx.lineTo(x + 9, 32); ctx.lineTo(x + 18, 38); ctx.fillStyle = '#FFFFFF'; ctx.fill(); }
    // lawn, mowed stripes
    var lg = ctx.createLinearGradient(0, 96, 0, H); lg.addColorStop(0, '#7CC05A'); lg.addColorStop(1, '#5DA544');
    ctx.fillStyle = lg; ctx.fillRect(0, 96, W, H - 96);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; for (var s = 0; s < W; s += 60) ctx.fillRect(s, 96, 30, H - 96);
    // stepping stones from the Sidesuite door
    ctx.fillStyle = '#CFC6B4'; [[104, 214], [116, 246], [106, 278], [120, 306]].forEach(function (p) { ctx.beginPath(); ctx.ellipse(p[0], p[1], 13, 8, 0, 0, TAU); ctx.fill(); });
    sidesuite(ctx);
    // pool
    ctx.fillStyle = '#E9E1D0'; rr(ctx, 22, 462, 186, 146, 16); ctx.fill();
    var pg = ctx.createLinearGradient(0, 470, 0, 600); pg.addColorStop(0, '#5CC8EA'); pg.addColorStop(1, '#2E9BD0');
    ctx.fillStyle = pg; rr(ctx, 32, 472, 166, 126, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
    for (var i = 0; i < 6; i++) { ctx.beginPath(); var yy = 488 + i * 19; ctx.moveTo(44, yy); ctx.bezierCurveTo(80, yy - 6, 110, yy + 6, 186, yy - 2); ctx.stroke(); }
    // mango tree trunk (the canopy is drawn on top of the iguanas)
    ctx.fillStyle = '#7A5532'; ctx.beginPath(); ctx.moveTo(276, 240); ctx.lineTo(294, 240); ctx.lineTo(290, 170); ctx.lineTo(280, 170); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(285, 238, 60, 14, 0, 0, TAU); ctx.fill();
  }
  function sidesuite(ctx) {
    var x = 14, y = 72, w = 150, h = 120;
    ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(x + 6, y + h - 4, w, 10);
    ctx.fillStyle = '#BFD7E6'; ctx.fillRect(x, y + 14, w, h - 14);                     // pale-blue panels
    ctx.fillStyle = '#B98A5E'; for (var i = 0; i < 5; i++) ctx.fillRect(x + 8 + i * 30, y + 22, 7, h - 30);   // wood-look strips
    ctx.fillStyle = '#3B3B3B'; ctx.fillRect(x - 6, y + 6, w + 12, 12);                  // roof edge
    ctx.fillStyle = '#E8632B'; rr(ctx, x + 58, y + 48, 34, h - 48, 3); ctx.fill();      // orange door
    ctx.fillStyle = 'rgba(255,255,255,0.65)'; rr(ctx, x + 64, y + 56, 22, 30, 2); ctx.fill();   // frosted glass
    ctx.fillStyle = '#F5C842'; ctx.beginPath(); ctx.moveTo(x + 46, y + 34); ctx.lineTo(x + 104, y + 34); ctx.lineTo(x + 110, y + 46); ctx.lineTo(x + 40, y + 46); ctx.fill();   // yellow awning
    ctx.fillStyle = '#DDEAF2'; rr(ctx, x + 112, y + 44, 30, 34, 2); ctx.fill(); rr(ctx, x + 10, y + 44, 34, 34, 2); ctx.fill();
  }
  function canopy(ctx, tick) {
    var T = C.TREE;
    [[0, 0, 52, '#2F6B2C'], [-40, 10, 36, '#2A6128'], [40, 8, 38, '#2A6128'], [-20, -30, 36, '#3A7D33'], [24, -28, 36, '#3A7D33'], [0, 22, 40, '#336F2E']]
      .forEach(function (b) { circle(ctx, T.x + b[0], T.y + b[1], b[2], b[3]); });
    [[-30, 10], [18, 20], [34, -8], [-8, -20], [-44, -12], [6, 34]].forEach(function (m) { circle(ctx, T.x + m[0], T.y + m[1], 5, '#F2A33A'); });
  }
  function pot(ctx) {
    var p = C.SPOTS[0];
    ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 30, 30, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#C8643B'; ctx.beginPath(); ctx.moveTo(p.x - 26, p.y - 14); ctx.lineTo(p.x + 26, p.y - 14); ctx.lineTo(p.x + 19, p.y + 30); ctx.lineTo(p.x - 19, p.y + 30); ctx.fill();
    ctx.fillStyle = '#B4552F'; ctx.fillRect(p.x - 29, p.y - 20, 58, 10);
    ctx.fillStyle = '#3E8B3A'; [[-14, -30], [0, -40], [14, -30], [-6, -26], [8, -26]].forEach(function (l) { ctx.beginPath(); ctx.ellipse(p.x + l[0], p.y + l[1], 7, 15, l[0] * 0.04, 0, TAU); ctx.fill(); });
  }
  function rock(ctx) {
    var p = C.SPOTS[2];
    ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 22, 40, 10, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#D8CBAE'; ctx.beginPath(); ctx.moveTo(p.x - 38, p.y + 20); ctx.quadraticCurveTo(p.x - 40, p.y - 18, p.x - 8, p.y - 26); ctx.quadraticCurveTo(p.x + 30, p.y - 30, p.x + 38, p.y + 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#BBAA88'; [[-20, -6, 4], [-4, 4, 3], [12, -12, 4], [20, 6, 3], [-12, 12, 2.5], [4, -18, 2.5]].forEach(function (h) { circle(ctx, p.x + h[0], p.y + h[1], h[2], '#B4A381'); });
  }

  // ---------------------------------------------------------------- characters
  function iguana(ctx, g, tick, peek) {
    var pal = g.kind === 'gold' ? GOLD : g.kind === 'boss' ? BOSS : SKIN[g.id % 3], s = g.size, a = Math.atan2(g.hy, g.hx), step = Math.sin((tick + g.id * 7) * 0.45) * 5;
    ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(a); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(-8, 5, 34, 10, 0, 0, TAU); ctx.fill();
    if (!g.tailless) {   // tail, banded
      ctx.fillStyle = pal[0]; ctx.beginPath(); ctx.moveTo(-16, -5); ctx.quadraticCurveTo(-40, -2 + step * 0.4, -58, step * 0.6); ctx.quadraticCurveTo(-40, 4 + step * 0.4, -16, 5); ctx.fill();
      ctx.strokeStyle = pal[1]; ctx.lineWidth = 2; for (var b = 0; b < 4; b++) { ctx.beginPath(); ctx.moveTo(-24 - b * 8, -4 + b * 0.6); ctx.lineTo(-24 - b * 8, 4 - b * 0.6); ctx.stroke(); }
    } else { ctx.fillStyle = pal[1]; ctx.beginPath(); ctx.arc(-17, 0, 4, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = pal[1]; ctx.lineWidth = 3.5; ctx.lineCap = 'round';   // legs
    [[8, 1], [-10, -1]].forEach(function (l, i) { var k = (i ? -step : step);
      ctx.beginPath(); ctx.moveTo(l[0], -6); ctx.lineTo(l[0] + k, -15); ctx.stroke(); ctx.beginPath(); ctx.moveTo(l[0], 6); ctx.lineTo(l[0] - k, 15); ctx.stroke(); });
    ctx.fillStyle = pal[0]; ctx.beginPath(); ctx.ellipse(0, 0, 20, 10, 0, 0, TAU); ctx.fill();   // body
    ctx.fillStyle = pal[1]; for (var sp = -14; sp <= 12; sp += 5) { ctx.beginPath(); ctx.moveTo(sp - 2, -1); ctx.lineTo(sp, -4); ctx.lineTo(sp + 2, -1); ctx.fill(); }   // spikes along the back
    ctx.fillStyle = pal[2]; ctx.beginPath(); ctx.ellipse(-2, 2, 12, 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = pal[0]; ctx.beginPath(); ctx.ellipse(22, 0, 9, 7, 0, 0, TAU); ctx.fill();   // head
    ctx.fillStyle = pal[2]; ctx.beginPath(); ctx.ellipse(20, 6, 5, 4, 0, 0, TAU); ctx.fill();   // dewlap
    circle(ctx, 25, -4, 2.2, '#1B1B1B'); circle(ctx, 25, 4, 2.2, '#1B1B1B'); circle(ctx, 25.6, -4.6, 0.8, '#fff'); circle(ctx, 25.6, 3.4, 0.8, '#fff');
    if (g.kind === 'boss') {   // a crest and a scar, so it reads as the big one
      ctx.fillStyle = '#6E6A66'; for (var c = -10; c <= 16; c += 4) { ctx.beginPath(); ctx.moveTo(c - 2, -2); ctx.lineTo(c, -9); ctx.lineTo(c + 2, -2); ctx.fill(); }
      ctx.strokeStyle = '#4A3A2E'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(19, -6); ctx.lineTo(24, 0); ctx.stroke();
    }
    if (g.kind === 'gold') { ctx.strokeStyle = 'rgba(255,255,255,' + (0.4 + 0.4 * Math.sin(tick * 0.3)) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, 24, 13, 0, 0, TAU); ctx.stroke(); }
    ctx.restore();
  }
  function hidden(ctx, g, tick) {   // a hiding iguana shows only a hint
    var sp = C.SPOTS[g.spot] || C.SPOTS[0], pal = g.kind === 'gold' ? GOLD : SKIN[g.id % 3];
    if (sp.name === 'pool') {
      ctx.globalAlpha = 0.35; ctx.fillStyle = pal[1]; ctx.beginPath(); ctx.ellipse(g.x, g.y, 18, 7, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      for (var i = 0; i < 3; i++) { var t = ((tick + g.id * 13 + i * 20) % 60) / 60; circle(ctx, g.x - 8 + i * 8, g.y - t * 18, 2 + t * 2, 'rgba(255,255,255,' + (0.8 - t * 0.8) + ')'); }
    } else {   // a tail sticking out
      var dir = g.x < sp.x ? -1 : 1, bx = sp.x + dir * (sp.name === 'tree' ? 30 : 26), by = sp.y + (sp.name === 'tree' ? 50 : 8), sw = Math.sin(tick * 0.2 + g.id) * 4;
      ctx.strokeStyle = pal[0]; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + dir * 14, by + 10, bx + dir * 18 + sw, by + 24); ctx.stroke();
    }
  }
  function neighbor(ctx, n, tick) {
    var bob = Math.abs(Math.sin(tick * 0.25 + n.id)) * 3, f = n.hx >= 0 ? 1 : -1;
    ctx.save(); ctx.translate(n.x, n.y); ctx.scale(f, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(0, n.r * 0.7, n.r * 1.1, 6, 0, 0, TAU); ctx.fill();
    if (n.kind === 'cat') {
      ctx.fillStyle = '#F0A548'; ctx.beginPath(); ctx.ellipse(-2, -bob, 15, 9, 0, 0, TAU); ctx.fill();
      circle(ctx, 13, -8 - bob, 8, '#F0A548'); ctx.beginPath(); ctx.moveTo(8, -14 - bob); ctx.lineTo(10, -22 - bob); ctx.lineTo(14, -15 - bob); ctx.moveTo(15, -15 - bob); ctx.lineTo(19, -21 - bob); ctx.lineTo(20, -12 - bob); ctx.fill();
      ctx.strokeStyle = '#F0A548'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-16, -bob); ctx.quadraticCurveTo(-26, -14, -20, -22); ctx.stroke();
      circle(ctx, 16, -9 - bob, 1.6, '#222');
    } else if (n.kind === 'dog') {
      ctx.fillStyle = '#9A6B43'; ctx.beginPath(); ctx.ellipse(-2, -bob, 19, 11, 0, 0, TAU); ctx.fill();
      circle(ctx, 18, -10 - bob, 10, '#9A6B43'); ctx.fillStyle = '#6E4A2C'; ctx.beginPath(); ctx.ellipse(13, -12 - bob, 4, 9, 0.3, 0, TAU); ctx.fill();
      circle(ctx, 27, -8 - bob, 3, '#222'); circle(ctx, 21, -12 - bob, 1.8, '#222');
      ctx.strokeStyle = '#9A6B43'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-20, -4); ctx.lineTo(-28, -16 + bob); ctx.stroke();
    } else if (n.kind === 'squirrel') {
      ctx.fillStyle = '#8C6A4F'; ctx.beginPath(); ctx.ellipse(0, -bob, 10, 6, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-8, -2 - bob); ctx.quadraticCurveTo(-24, -6, -16, -22 - bob); ctx.quadraticCurveTo(-8, -16, -6, -4 - bob); ctx.fillStyle = '#A9886A'; ctx.fill();   // bushy tail
      circle(ctx, 10, -5 - bob, 5.5, '#8C6A4F'); circle(ctx, 9, -11 - bob, 2, '#8C6A4F'); circle(ctx, 12.5, -6 - bob, 1.3, '#222');
    } else {   // Abuela, with her cafecito
      ctx.fillStyle = '#C94F7C'; ctx.beginPath(); ctx.moveTo(-14, 14); ctx.lineTo(14, 14); ctx.lineTo(9, -12 - bob); ctx.lineTo(-9, -12 - bob); ctx.fill();
      circle(ctx, 0, -20 - bob, 9, '#E2B08C'); circle(ctx, 0, -27 - bob, 8, '#E9E9E9'); circle(ctx, -6, -30 - bob, 5, '#E9E9E9');
      ctx.strokeStyle = '#333'; ctx.lineWidth = 1; ctx.strokeRect(1, -22 - bob, 5, 3); ctx.strokeRect(-6, -22 - bob, 5, 3);
      ctx.fillStyle = '#fff'; ctx.fillRect(12, -4 - bob, 6, 6);
    }
    ctx.restore();
  }
  function mango(ctx, m, tick) {
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.landed < 0 ? tick * 0.15 : 0.4);
    ctx.fillStyle = '#F29E2E'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 12, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#E1513A'; ctx.beginPath(); ctx.ellipse(-3, -4, 4, 6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3A7D33'; ctx.beginPath(); ctx.ellipse(3, -12, 4, 2, 0.5, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function tail(ctx, t, tick) {
    var w = Math.sin((tick - t.at) * 0.6) * 6 * Math.max(0, 1 - (tick - t.at) / 120);
    ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(Math.atan2(t.hy, t.hx)); ctx.scale(t.size, t.size);
    ctx.strokeStyle = '#6E9A3A'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.quadraticCurveTo(0, w, -22, -w); ctx.stroke(); ctx.restore();
  }
  // the net: a hoop with mesh on a handle. swing 0..1 animates a swoop; frozen draws it iced over
  function goldCoconut(ctx, m, tick) {
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.landed < 0 ? tick * 0.08 : (tick - m.landed) * 0.3);
    var g = ctx.createRadialGradient(-4, -5, 2, 0, 0, 15); g.addColorStop(0, '#FFF3B0'); g.addColorStop(0.5, '#F2C232'); g.addColorStop(1, '#A87A10');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7A5508'; [[-3, -4], [2, -5], [-0.5, 0]].forEach(function (h) { ctx.beginPath(); ctx.arc(h[0], h[1], 1.8, 0, TAU); ctx.fill(); });
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,240,160,' + (0.5 + 0.5 * Math.sin(tick * 0.4)) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(m.x, m.y, 18, 0, TAU); ctx.stroke();
  }
  function net(ctx, x, y, swing, frozen, r) {
    r = r || C.NET_R;
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.5 + (swing > 0 ? Math.sin(swing * Math.PI) * 0.9 : 0));
    ctx.strokeStyle = frozen ? '#9FB8C8' : '#6B4A2B'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(40, 44); ctx.stroke();
    var big = r > C.NET_R, k = r + 3;
    ctx.strokeStyle = frozen ? '#CFE6F5' : big ? '#D9A520' : '#3A3A3A'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, r + 4, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.8;
    for (var i = -k + 1; i <= k - 1; i += 6) { ctx.beginPath(); ctx.moveTo(i, -k); ctx.lineTo(i, k); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-k, i); ctx.lineTo(k, i); ctx.stroke(); }
    ctx.restore();
  }

  // ---------------------------------------------------------------- one frame
  var bg = null, bgScale = 0;
  function background(ctx, scale) {
    if (!bg || bgScale !== scale) {
      bg = document.createElement('canvas'); bg.width = Math.ceil(W * scale); bg.height = Math.ceil(H * scale); bgScale = scale;
      var b = bg.getContext('2d'); b.scale(scale, scale); yard(b);
    }
    ctx.drawImage(bg, 0, 0, W, H);
  }
  // order by y so nearer things overlap farther ones
  function frame(ctx, s, scale) {
    var tick = s.tick;
    background(ctx, scale);
    s.tails.forEach(function (t) { tail(ctx, t, tick); });
    s.iguanas.forEach(function (g) { if (g.state === 'hide' && C.SPOTS[g.spot] && C.SPOTS[g.spot].name === 'pool') hidden(ctx, g, tick); });
    var all = [];
    s.iguanas.forEach(function (g) { all.push({ y: g.y, f: g.state === 'hide' ? (C.SPOTS[g.spot] && C.SPOTS[g.spot].name === 'pool' ? null : function () { hidden(ctx, g, tick); }) : function () { iguana(ctx, g, tick); } }); });
    s.neighbors.forEach(function (n) { all.push({ y: n.y, f: function () { neighbor(ctx, n, tick); } }); });
    all.push({ y: C.SPOTS[0].y + 20, f: function () { pot(ctx); } });
    all.push({ y: C.SPOTS[2].y + 16, f: function () { rock(ctx); } });
    all.sort(function (a, b) { return a.y - b.y; }).forEach(function (o) { if (o.f) o.f(); });
    canopy(ctx, tick);
    s.mangoes.forEach(function (m) { mango(ctx, m, tick); });
    (s.coconuts || []).forEach(function (m) { goldCoconut(ctx, m, tick); });
    s.iguanas.forEach(function (g) {   // the boss's hits left
      if (g.kind !== 'boss' || g.state === 'hide') return;
      for (var h = 0; h < C.BOSS_HP; h++) circle(ctx, g.x - 10 + h * 10, g.y - 30, 3.5, h < g.hp ? '#E2573B' : 'rgba(41,30,23,.4)');
    });
  }
  return { frame: frame, net: net, iguana: iguana, rr: rr, background: background, canopy: canopy, mango: mango };
})();
