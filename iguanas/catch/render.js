/* Iguana Rain: drawing. Uses the yard and iguanas from iguanas/render.js. Changes nothing in the round. */
var CatchArt = (function () {
  'use strict';
  var C = CatchCore, Y = IguanaArt, W = C.W, H = C.H, TAU = Math.PI * 2;
  function circle(ctx, x, y, r, f) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = f; ctx.fill(); }
  function coconut(ctx, t, tick) {
    ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(tick * t.spin);
    circle(ctx, 0, 0, t.r, '#6B4426'); ctx.fillStyle = '#4A2E18'; ctx.beginPath(); ctx.ellipse(-3, -2, t.r * 0.8, t.r * 0.5, 0.6, 0, TAU); ctx.fill();
    circle(ctx, -3, -4, 1.8, '#2A1A0E'); circle(ctx, 2, -5, 1.8, '#2A1A0E'); circle(ctx, -0.5, 0, 1.8, '#2A1A0E');
    ctx.restore();
  }
  function faller(ctx, t, tick) {   // a falling iguana, legs out
    var g = { x: t.x, y: t.y, hx: Math.sin(tick * 0.12 + t.id) * 0.35, hy: 1, size: t.kind === 'gold' ? 0.62 : 0.7, id: t.id, kind: t.kind };
    var d = Math.sqrt(g.hx * g.hx + 1); g.hx /= d; g.hy /= d;
    Y.iguana(ctx, g, tick * 2);
  }
  function homeowner(ctx, s, tick) {
    var x = s.x, y = C.PLAYER_Y, hurt = s.tick < s.hurtUntil && Math.floor(s.tick / 5) % 2, sticky = s.tick < s.stickyUntil;
    if (hurt) ctx.globalAlpha = 0.45;
    var walk = Math.sin(tick * 0.4) * (Math.abs(s.target - s.x) > 1 ? 4 : 0);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y + 36, 22, 6, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2E3B55'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 5, y + 14); ctx.lineTo(x - 7 + walk, y + 34); ctx.moveTo(x + 5, y + 14); ctx.lineTo(x + 7 - walk, y + 34); ctx.stroke();
    ctx.fillStyle = '#F5C842'; Y.rr(ctx, x - 13, y - 14, 26, 32, 8); ctx.fill();              // yellow shirt
    circle(ctx, x, y - 24, 10, '#C98E64');                                                     // head
    ctx.fillStyle = '#E8DCC0'; ctx.beginPath(); ctx.ellipse(x, y - 31, 15, 4, 0, 0, TAU); ctx.fill(); Y.rr(ctx, x - 8, y - 40, 16, 10, 4); ctx.fill();   // straw hat
    ctx.strokeStyle = '#C98E64'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - 12, y - 8); ctx.lineTo(x - 16, C.NET_Y + 10); ctx.moveTo(x + 12, y - 8); ctx.lineTo(x + 16, C.NET_Y + 10); ctx.stroke();
    // the net held overhead
    ctx.strokeStyle = sticky ? '#E59A2E' : '#6B4A2B'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 16, C.NET_Y + 10); ctx.lineTo(x - C.NET_HALF, C.NET_Y); ctx.moveTo(x + 16, C.NET_Y + 10); ctx.lineTo(x + C.NET_HALF, C.NET_Y); ctx.stroke();
    ctx.fillStyle = sticky ? 'rgba(242,158,46,.55)' : 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(x, C.NET_Y + 6, C.NET_HALF, 10, 0, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = '#3A3A3A'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, C.NET_Y, C.NET_HALF, 5, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function frame(ctx, s, scale) {
    var tick = s.tick;
    Y.background(ctx, scale);
    ctx.fillStyle = 'rgba(207,198,180,.9)'; ctx.fillRect(0, C.GROUND - 10, W, H - C.GROUND + 10);   // patio strip
    s.landed.forEach(function (l) {   // escaped iguanas run off
      var k = (s.tick - l.at) * 3; Y.iguana(ctx, { x: l.x + l.dir * k, y: C.GROUND - 4, hx: l.dir, hy: 0, size: 0.6, id: l.id, kind: l.kind }, tick);
    });
    homeowner(ctx, s, tick);
    s.things.forEach(function (t) { if (t.kind === 'coconut') coconut(ctx, t, tick); else if (t.kind === 'mango') Y.mango(ctx, { x: t.x, y: t.y, landed: -1 }, tick); else faller(ctx, t, tick); });
    Y.canopy(ctx, tick);
  }
  function hud(ctx, s) {   // hearts, under the score
    for (var i = 0; i < C.HEARTS; i++) {
      var x = 22 + i * 22, y = 64; ctx.fillStyle = i < s.hearts ? '#E2573B' : 'rgba(41,30,23,.5)';
      ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.bezierCurveTo(x - 10, y - 2, x - 4, y - 10, x, y - 4); ctx.bezierCurveTo(x + 4, y - 10, x + 10, y - 2, x, y + 6); ctx.fill();
    }
  }
  return { frame: frame, hud: hud };
})();
