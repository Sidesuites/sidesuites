/* Sidesuites walkthrough: the "Mid-century modern" interior style (?style=midcentury).
   Walnut case pieces on splayed, tapered legs, a rust velvet tufted loveseat (The Cesar) or an olive tweed track-arm
   sofa (The Marcos), a moulded walnut-plywood lounge chair, a white pedestal dining table with moulded red side chairs,
   a low walnut bed with a chevron headboard, a walnut dresser and a two-door walnut wardrobe, brass and milk-glass
   lamps, a wood-ray wall clock, a mustard and teal canvas, an orange diamond-lattice rug and a sansevieria in an olive
   pot on a walnut stand.
   Every piece is drawn at the size its seller lists (the sources are kept outside this repository).

   How it plugs in: like decor.js, it adds its pieces and materials to the catalog's own tables (SSCatalog.ITEMS and
   SSCatalog.MATS), every id prefixed with "midcentury_", and returns at once when they are already there. Each piece is
   a list of the catalog's part types (box, leg, tube, ball, blob, ext), so the catalog builds and caches its mesh and
   furn.js lights it like any other piece. No textures: patterns are geometry.
   Units: inches, in the piece's own frame (x across, y front (-) to back (+), z up from the floor). */
(function () {
  'use strict';
  var C = window.SSCatalog;
  if (!C || C.ITEMS.midcentury_sofa_tufted) return;
  var P = 'midcentury_';

  /* ------------------------------------------------------------------ part helpers (the catalog's own part types) */
  function opt(p, o) { if (o) for (var k in o) p[k] = o[k]; return p; }
  function m(n) { return P + n; }
  function box(c, s, mat, o) { return opt({ t: 'box', c: c, s: s, mat: m(mat) }, o); }
  function leg(b, t, rb, rt, mat, o) { return opt({ t: 'leg', b: b, tp: t, rb: rb, rt: rt, mat: m(mat) }, o); }
  function tube(pts, r, mat, o) { return opt({ t: 'tube', pts: pts, r: r, mat: m(mat) }, o); }
  function ball(c, r, mat, o) { return opt({ t: 'ball', c: c, r: typeof r === 'number' ? [r, r, r] : r, mat: m(mat) }, o); }
  function blob(c, s, mat, o) { return opt({ t: 'blob', c: c, s: s, mat: m(mat) }, o); }
  function ext(pts, a0, a1, mat, o) { return opt({ t: 'ext', pts: pts, a0: a0, a1: a1, mat: m(mat) }, o); }
  var NI = { icon: false };
  function ni(o) { return opt({ icon: false }, o); }

  /* 2D outlines */
  function circ(r, n, cx, cy) { var out = [], k, a; n = n || 48; for (k = 0; k < n; k++) { a = 2 * Math.PI * k / n; out.push([(cx || 0) + r * Math.cos(a), (cy || 0) + r * Math.sin(a)]); } return out; }
  function superEll(a, b, e, n) {                       /* |x/a|^e + |y/b|^e = 1 */
    var out = [], k, t, c, s; n = n || 64;
    for (k = 0; k < n; k++) { t = 2 * Math.PI * k / n; c = Math.cos(t); s = Math.sin(t); out.push([a * Math.sign(c) * Math.pow(Math.abs(c), 2 / e), b * Math.sign(s) * Math.pow(Math.abs(s), 2 / e)]); }
    return out;
  }
  /* a band of thickness th about a polyline (used for moulded plywood seen in section) */
  function band(path, th) {
    var L = [], R = [], i, n = path.length;
    for (i = 0; i < n; i++) {
      var a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
      var nx = -dy / l * th / 2, ny = dx / l * th / 2;
      L.push([path[i][0] + nx, path[i][1] + ny]); R.push([path[i][0] - nx, path[i][1] - ny]);
    }
    return L.concat(R.reverse());
  }
  /* a smooth polyline through control points (Catmull-Rom), n points per span */
  function spline(Q, n) {
    var out = [], i, s, k;
    for (i = 0; i < Q.length - 1; i++) for (s = 0; s < n; s++) {
      var t = s / n, p0 = Q[Math.max(0, i - 1)], p1 = Q[i], p2 = Q[i + 1], p3 = Q[Math.min(Q.length - 1, i + 2)], q = [];
      for (k = 0; k < 2; k++) q.push(0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t));
      out.push(q);
    }
    out.push(Q[Q.length - 1].slice());
    return out;
  }
  /* a soft closed outline round (cx, cy): radii rx, ry, wobbled by a few harmonics */
  function pebble(cx, cy, rx, ry, w, n) {
    var out = [], k, t, f; n = n || 40;
    for (k = 0; k < n; k++) {
      t = 2 * Math.PI * k / n; f = 1;
      (w || []).forEach(function (h) { f += h[1] * Math.cos(h[0] * t + h[2]); });
      out.push([cx + rx * f * Math.cos(t), cy + ry * f * Math.sin(t)]);
    }
    return out;
  }
  /* a splayed, tapered leg: from the floor point (bx, by) up to (tx, ty, tz) */
  function splay(bx, by, tx, ty, tz, rb, rt, mat, o) { return leg([bx, by, 0], [tx, ty, tz], rb, rt, mat, opt({ icon: false }, o)); }
  /* moulded plywood or plastic seen in section, dished across its width: the width is cut into strips, each strip's
     section pushed toward the sitter by dish * (x / hw)^2, so the edges curl up like a moulded seat */
  function dished(sec, th, hw, dish, n, mat, o) {
    var out = [], i, k, N = sec.length;
    var nrm = sec.map(function (q, j) { var a = sec[Math.max(0, j - 1)], b = sec[Math.min(N - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1; return [-dy / l, dx / l]; });
    for (i = 0; i < n; i++) {
      var x0 = -hw + 2 * hw * i / n, x1 = x0 + 2 * hw / n, xm = (x0 + x1) / 2, off = dish * Math.pow(xm / hw, 2), path = [];
      for (k = 0; k < N; k++) path.push([sec[k][0] + nrm[k][0] * off, sec[k][1] + nrm[k][1] * off]);
      out.push(ext(band(path, th), x0 - 0.02, x1 + 0.02, mat, opt({ plane: 'yz' }, i === Math.floor(n / 2) ? o : opt({ icon: false }, o))));
    }
    return out;
  }

  /* ------------------------------------------------------------------ materials */
  var MATS = {
    walnut:      { color: '#6a3f26', rough: 0.45, metal: 0, env: 0.2, wood: 1, grain: 1.1 },
    walnut_dk:   { color: '#432617', rough: 0.5,  metal: 0, env: 0.15, wood: 1 },
    walnut_ply:  { color: '#7a4a2c', rough: 0.4,  metal: 0, env: 0.25, wood: 1, grain: 1.4 },
    teak:        { color: '#9a6236', rough: 0.45, metal: 0, env: 0.18, wood: 1 },
    beech:       { color: '#c9a06a', rough: 0.5,  metal: 0, env: 0.12, wood: 1, grain: 0.6 },
    ash_light:   { color: '#d8bd8e', rough: 0.55, metal: 0, env: 0.1, wood: 1, grain: 0.6 },
    groove:      { color: '#24150d', rough: 0.8,  metal: 0, env: 0 },
    velvet_rust: { color: '#a5502a', rough: 0.85, metal: 0, env: 0.05, fabric: 1, soft: [1, 0.12, 0.12] },
    velvet_rust_dk: { color: '#7d3a1d', rough: 0.85, metal: 0, env: 0.03, fabric: 1 },
    tweed_olive: { color: '#6b6a3b', rough: 0.95, metal: 0, env: 0.02, fabric: 1, soft: [2, 0.2, 0.15] },
    tweed_olive_dk: { color: '#55542e', rough: 0.95, metal: 0, env: 0.02, fabric: 1 },
    leather_brown: { color: '#5b3220', rough: 0.42, metal: 0, env: 0.3, leather: 1, soft: [1, 0.06, 0.09] },
    alu:         { color: '#c8cbcf', rough: 0.25, metal: 1, env: 0.85 },
    black:       { color: '#1c1b1c', rough: 0.45, metal: 0.4, env: 0.35 },
    brass:       { color: '#b48c3e', rough: 0.3,  metal: 1, env: 0.75 },
    gold:        { color: '#c6a457', rough: 0.4,  metal: 1, env: 0.65 },
    linen:       { color: '#e6d8bd', rough: 0.95, metal: 0, env: 0.02, fabric: 1 },
    glow:        { color: '#fff0d2', rough: 0.5,  metal: 0, env: 0, kind: 'glow' },
    gloss_white: { color: '#f3f1ec', rough: 0.15, metal: 0, env: 0.55 },
    red_mould:   { color: '#b0261d', rough: 0.35, metal: 0, env: 0.35 },
    olive_glaze: { color: '#6c7140', rough: 0.3,  metal: 0, env: 0.45 },
    soil:        { color: '#2b1d13', rough: 1.0,  metal: 0, env: 0 },
    leaf:        { color: '#35602d', rough: 0.45, metal: 0, env: 0.2 },
    leaf_band:   { color: '#5f8a3e', rough: 0.5,  metal: 0, env: 0.15 },
    leaf_edge:   { color: '#c4b75a', rough: 0.5,  metal: 0, env: 0.12 },
    mattress:    { color: '#f0eee8', rough: 0.95, metal: 0, env: 0, fabric: 1, soft: [2, 0, 0.2] },
    duvet:       { color: '#d8c8a4', rough: 1.0,  metal: 0, env: 0, fabric: 1, soft: [2, 0.5, 0.22] },
    sheet:       { color: '#f3f0e8', rough: 1.0,  metal: 0, env: 0, fabric: 1, soft: [2, 0.25, 0.22] },
    pillow:      { color: '#f2eee6', rough: 1.0,  metal: 0, env: 0, fabric: 1, soft: [1, 0.3, 0.2] },
    throw_teal:  { color: '#1f6767', rough: 1.0,  metal: 0, env: 0, fabric: 1, soft: [2, 0.4, 0.2] },
    cushion_mustard: { color: '#c9942a', rough: 0.95, metal: 0, env: 0, fabric: 1, soft: [1, 0.3, 0.2] },
    rug_cream:   { color: '#eadcc0', rough: 1.0,  metal: 0, env: 0, fabric: 1 },
    rug_orange:  { color: '#d36d2c', rough: 1.0,  metal: 0, env: 0, fabric: 1 },
    rug_rust:    { color: '#9c4126', rough: 1.0,  metal: 0, env: 0, fabric: 1 },
    rug_brown:   { color: '#5a3826', rough: 1.0,  metal: 0, env: 0, fabric: 1 },
    canvas:      { color: '#efe6d2', rough: 0.92, metal: 0, env: 0 },
    paint_mustard: { color: '#d6a02c', rough: 0.85, metal: 0, env: 0 },
    paint_teal:  { color: '#1d6a70', rough: 0.85, metal: 0, env: 0 },
    paint_teal_lt: { color: '#5ea3a1', rough: 0.85, metal: 0, env: 0 },
    paint_orange: { color: '#cf6a2b', rough: 0.85, metal: 0, env: 0 },
    paint_ink:   { color: '#2b2a28', rough: 0.85, metal: 0, env: 0 },
    frame_natural: { color: '#cfae7c', rough: 0.55, metal: 0, env: 0.1, wood: 1, grain: 0.6 },
    dial:        { color: '#efe7d4', rough: 0.5,  metal: 0, env: 0.15 },
    nickel:      { color: '#b9bbbd', rough: 0.3,  metal: 1, env: 0.75 }
  };
  for (var mk in MATS) C.MATS[P + mk] = MATS[mk];

  var ITEMS = {};

  /* ================================================================== the tufted velvet loveseat, 72 x 38 x 34
     A tufted bench seat between square arms, two loose back cushions, two round bolsters, tapered walnut legs. */
  (function () {
    var W = 72, D = 38, H = 34, hw = W / 2, hd = D / 2, zl = 6.5, zb = 13, zs = 18.5, aw = 5.5, V = 'velvet_rust', p = [], i, j;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { p.push(splay(q[0] * (hw - 2.2), q[1] * (hd - 2.2), q[0] * (hw - 3.4), q[1] * (hd - 3.4), zl, 0.45, 0.85, 'walnut')); });
    p.push(box([0, 0, (zl + zb) / 2], [W, D, zb - zl], V, { bevel: 0.8 }));                                   /* the frame */
    [-1, 1].forEach(function (s) { p.push(box([s * (hw - aw / 2), 0, (zl + 25.5) / 2], [aw, D, 25.5 - zl], V, { bevel: 1.4 })); });   /* square arms */
    p.push(box([0, hd - 3, (zb + 29) / 2], [W - 2 * aw, 6, 29 - zb], V, { bevel: 1.2 }));                    /* the back */
    p.push(box([0, -3, (zb + zs) / 2], [W - 2 * aw - 0.2, 32, zs - zb], V, { bevel: 1.7 }));                  /* the tufted bench seat */
    for (i = 0; i < 7; i++) for (j = 0; j < 2; j++) p.push(ball([-25.5 + i * 8.5, -12 + j * 11 + (i % 2) * 2.5, zs - 0.12], [0.42, 0.42, 0.2], 'velvet_rust_dk', ni({ seg: 8, lat: 4 })));
    [-1, 1].forEach(function (s) {
      p.push(box([s * 15.25, 9.6, 26.3], [30.2, 6.6, 15.4], V, { bevel: 2.6, rx: -12 }));                   /* loose back cushions */
      p.push(ball([s * 7.2, 6.4, 30.6], [0.4, 0.2, 0.4], 'velvet_rust_dk', ni({ seg: 8, lat: 4 })));
      p.push(tube([[s * (hw - aw - 0.1), 1.5, zs + 4.1], [s * (hw - aw - 9.3), 1.5, zs + 4.1]], 4.1, V, { seg: 20 }));   /* round bolsters */
      p.push(ball([s * (hw - aw - 9.35), 1.5, zs + 4.1], [0.5, 0.7, 0.7], 'velvet_rust_dk', NI));
    });
    ITEMS.sofa_tufted = { label: 'Tufted velvet loveseat', name: 'Loveseat, rust velvet, tufted', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.5, spread: 6 }, parts: p };
  })();

  /* ================================================================== the track-arm sofa, 79 x 35 x 33
     Slim track arms, three seat and three back cushions in olive tweed, slim tapered walnut legs. Seat 19.5 high and
     22 deep, arms 26.5 high (as listed). */
  (function () {
    var W = 79, D = 35, H = 33, hw = W / 2, hd = D / 2, zl = 7, zb = 14, zs = 19.5, aw = 5, T = 'tweed_olive', p = [], cw = (W - 2 * aw) / 3;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { p.push(splay(q[0] * (hw - 1.8), q[1] * (hd - 1.8), q[0] * (hw - 3), q[1] * (hd - 3), zl, 0.38, 0.75, 'walnut')); });
    p.push(box([0, 0, (zl + zb) / 2], [W, D, zb - zl], T, { bevel: 0.6 }));
    [-1, 1].forEach(function (s) { p.push(box([s * (hw - aw / 2), 0, (zl + 26.5) / 2], [aw, D, 26.5 - zl], T, { bevel: 0.7 })); });
    p.push(box([0, hd - 2.5, (zb + 27) / 2], [W - 2 * aw, 5, 27 - zb], T, { bevel: 0.7 }));
    for (var i = 0; i < 3; i++) {
      var x = -hw + aw + cw * (i + 0.5);
      p.push(box([x, -hd + 11, (zb + zs) / 2], [cw - 0.25, 22, zs - zb], T, { bevel: 1.1 }));               /* seat cushions */
      p.push(box([x, 8.6, 26.1], [cw - 0.25, 6.6, 13.4], T, { bevel: 1.4, rx: -8 }));                       /* back cushions */
      p.push(box([x, -hd + 0.02, zs - 0.6], [cw - 2, 0.06, 0.25], 'tweed_olive_dk', NI));                   /* welt line */
    }
    ITEMS.sofa_track = { label: 'Track-arm sofa', name: 'Sofa, olive tweed, track arms', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.5, spread: 6 }, parts: p };
  })();

  /* ================================================================== the moulded plywood lounge chair, 33 x 36 x 32
     A low, reclined chair: a walnut plywood seat pan, lower back and headrest, each holding a thick brown leather
     cushion, padded arms, and a low five-star aluminium swivel base. Seat 19 high and 21 deep (as listed). */
  (function () {
    var p = [], k, a, cy = -1.5;
    p.push(leg([0, cy, 2.2], [0, cy, 4.2], 2.0, 1.5, 'alu', NI));
    for (k = 0; k < 5; k++) {
      a = (90 + 72 * k) * Math.PI / 180;
      var tip = [13.4 * Math.cos(a), cy + 13.4 * Math.sin(a), 1.25];
      p.push(blob([6.7 * Math.cos(a), cy + 6.7 * Math.sin(a), 2.7], [13.6, 2.2, 1.5], 'alu', { rz: (90 + 72 * k), e: [0.6, 0.6], icon: false }));
      p.push(ball([tip[0], tip[1], 0.6], [1.0, 1.0, 0.6], 'black', NI));
    }
    p.push(leg([0, cy, 4], [0, cy, 9.6], 1.15, 1.0, 'alu', NI));
    p.push(box([0, cy, 10.1], [10, 10, 0.9], 'black', NI));
    dished([[-17, 14.6], [-14.5, 12.6], [-8, 11.3], [0, 10.8], [6.4, 11.3]], 0.7, 13.6, 1.4, 10, 'walnut_ply').forEach(function (q) { p.push(q); });
    p.push(blob([0, -5.6, 14.6], [26.4, 22.4, 6.4], 'leather_brown', { e: [0.28, 0.32] }));
    p.push(box([0, -5.6, 17.82], [22, 0.12, 0.06], 'walnut_dk', NI));
    dished(spline([[6.6, 11.2], [9.2, 16.5], [12.0, 22.6]], 5), 0.7, 13.2, 1.4, 10, 'walnut_ply').forEach(function (q) { p.push(q); });
    p.push(blob([0, 7.9, 17.6], [25.6, 6.6, 12.6], 'leather_brown', { e: [0.28, 0.32], rx: -27 }));
    dished(spline([[13.0, 23.4], [15.2, 28.0], [16.9, 32]], 5), 0.7, 12.4, 1.2, 10, 'walnut_ply').forEach(function (q) { p.push(q); });
    p.push(blob([0, 13.3, 27.6], [24, 6.2, 8.4], 'leather_brown', { e: [0.28, 0.32], rx: -30 }));
    p.push(box([0, 14.8, 21.2], [2.6, 0.9, 9], 'black', { rx: -27, icon: false }));                      /* the metal spine linking the shells */
    [-1, 1].forEach(function (s) {
      p.push(box([s * 14.9, -2.6, 19.2], [3.4, 17.5, 0.7], 'walnut_ply', { bevel: 0.25 }));
      p.push(blob([s * 14.9, -2.8, 20.9], [4.6, 18.4, 3.0], 'leather_brown', { e: [0.35, 0.4] }));
      p.push(box([s * 14.9, 7.2, 17.4], [1.0, 3.4, 4.6], 'black', NI));
      p.push(box([s * 12.6, -3, 14.6], [0.9, 3.2, 4.2], 'black', NI));
    });
    ITEMS.lounge_chair = { label: 'Lounge chair', name: 'Lounge chair, walnut plywood and leather', w: 33, d: 36, h: 32, fit: true, shape: 'rect', shadow: { k: 0.45, spread: 6 }, parts: p };
  })();

  /* ================================================================== its ottoman, 26 x 21 x 17 */
  (function () {
    var p = [], k, a;
    p.push(leg([0, 0, 3], [0, 0, 5.4], 1.6, 1.2, 'alu', NI));
    for (k = 0; k < 4; k++) {
      a = (45 + 90 * k) * Math.PI / 180;
      var tip = [10.2 * Math.cos(a), 8.4 * Math.sin(a), 1.2];
      p.push(tube([[0, 0, 4.3], tip], 0.55, 'alu', NI));
      p.push(ball([tip[0], tip[1], 0.55], [0.9, 0.9, 0.55], 'black', NI));
    }
    p.push(leg([0, 0, 5], [0, 0, 11.6], 0.85, 0.85, 'alu', NI));
    p.push(box([0, 0, 11.9], [8, 8, 0.6], 'black', NI));
    p.push(ext(band([[-10.5, 13.4], [-3, 12.5], [4, 12.4], [10.5, 13.1]], 0.7), -12.6, 12.6, 'walnut_ply', { plane: 'yz', bevel: 0.3 }));
    p.push(blob([0, 0, 14.85], [25.2, 20.6, 4.3], 'leather_brown', { e: [0.33, 0.33] }));
    ITEMS.lounge_ottoman = { label: 'Ottoman', name: 'Ottoman, walnut plywood and leather', w: 26, d: 21, h: 17, fit: true, shape: 'rect', shadow: { k: 0.4, spread: 5 }, parts: p, partOf: P + 'lounge_chair' };
  })();

  /* ================================================================== the oval walnut coffee table, 53.5 x 22 x 15
     A thick surfboard-oval top on four splayed, tapered legs, with a lower shelf of turned spindles. */
  (function () {
    var W = 53.5, D = 22, H = 15, tt = 1.25, p = [], i;
    p.push(ext(superEll(W / 2, D / 2, 2.4, 72), H - tt, H, 'walnut', { plane: 'xy', bevel: 0.35 }));
    p.push(ext(superEll(W / 2 - 6, D / 2 - 3.2, 2.4, 48), H - tt - 0.9, H - tt, 'walnut_dk', { plane: 'xy', icon: false }));
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { p.push(splay(q[0] * 22.6, q[1] * 8.4, q[0] * 19, q[1] * 6.4, H - tt - 0.5, 0.5, 0.95, 'walnut')); });
    var zr = 4.6, xr = 22.6 - 3.6 * zr / (H - tt - 0.5), yr = 8.4 - 2 * zr / (H - tt - 0.5);
    [-1, 1].forEach(function (s) { p.push(box([0, s * yr, zr], [2 * xr, 0.9, 1.3], 'walnut', ni({ bevel: 0.2 }))); });
    for (i = 0; i < 11; i++) p.push(tube([[-16.5 + i * 3.3, -yr, zr + 0.35], [-16.5 + i * 3.3, yr, zr + 0.35]], 0.36, 'walnut', ni({ seg: 8 })));
    ITEMS.coffee_oval = { label: 'Oval coffee table', name: 'Coffee table, walnut oval', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.4, spread: 6 }, parts: p, tops: [[-W / 2 + 4, W / 2 - 4, -D / 2 + 2, D / 2 - 2, H]] };
  })();

  /* ================================================================== the round pedestal dining table, 36 x 36 x 29.5
     A 1.5 in white gloss top on a one-piece flared pedestal, its foot 20 in across. */
  (function () {
    var R = 18, H = 29.5, p = [], G = 'gloss_white';
    p.push(ext(circ(R, 72), H - 1.5, H, G, { plane: 'xy', bevel: 0.45 }));
    p.push(ext(circ(10, 64), 0, 0.6, G, { plane: 'xy', bevel: 0.25, icon: false }));
    [[0.6, 9.6, 1.5, 6.6], [1.5, 6.6, 3.1, 3.9], [3.1, 3.9, 6, 2.6], [6, 2.6, 16, 1.95], [16, 1.95, 23, 2.4], [23, 2.4, 26, 4.2], [26, 4.2, 28, 8]].forEach(function (s) {
      p.push(leg([0, 0, s[0]], [0, 0, s[2]], s[1], s[3], G, NI));
    });
    ITEMS.dining_pedestal = { label: 'Round pedestal table', name: 'Dining table, round white pedestal', w: 36, d: 36, h: H, shape: 'circle', shadow: { k: 0.35, spread: 7 }, parts: p, tops: [[-R + 3, R - 3, -R + 3, R - 3, H]], knee: [0] };
  })();

  /* ================================================================== the moulded side chair, 18.1 x 16.1 x 33
     A red moulded seat-and-back on four splayed beech dowel legs with black wire braces. */
  (function () {
    var p = [], zt = 15.6;
    var L = [[-7.6, -6.6, -4.7, -3.9], [7.6, -6.6, 4.7, -3.9], [7.6, 6.9, 4.7, 4.0], [-7.6, 6.9, -4.7, 4.0]];
    L.forEach(function (q) { p.push(splay(q[0], q[1], q[2], q[3], zt, 0.42, 0.55, 'beech')); });
    function at(q, z) { var f = z / zt; return [q[0] + (q[2] - q[0]) * f, q[1] + (q[3] - q[1]) * f, z]; }
    p.push(tube([at(L[0], 6.5), at(L[3], 6.5)], 0.11, 'black', ni({ seg: 6 })));
    p.push(tube([at(L[1], 6.5), at(L[2], 6.5)], 0.11, 'black', ni({ seg: 6 })));
    p.push(tube([at(L[0], 6.5), at(L[2], 9.5)], 0.1, 'black', ni({ seg: 6 })));
    p.push(tube([at(L[1], 6.5), at(L[3], 9.5)], 0.1, 'black', ni({ seg: 6 })));
    p.push(box([0, 0, zt + 0.3], [10.5, 8.6, 0.6], 'black', NI));
    /* the seat and back: one moulded piece, its edges curled up and in (the catalog's own moulded-seat part) */
    p.push({ t: 'shell', path: [[-8, 17.9], [-6.6, 17.1], [0, 16.5], [4.8, 16.8], [7.2, 18.9], [7.9, 23.5], [7.7, 33]], hw: 8.95, th: 0.45, mat: m('red_mould'), r: 2.6, dish: 1.6, pw: 3.2, taper: 0.85 });
    ITEMS.chair_molded = { label: 'Moulded side chair', name: 'Dining chair, red moulded seat, dowel legs', w: 18.1, d: 16.1, h: 33, fit: true, shape: 'rect', shadow: { k: 0.35, spread: 4 }, parts: p, chair: true };
  })();

  /* ================================================================== the walnut six-drawer dresser, 47 x 17.5 x 32.5
     A walnut case on four splayed, tapered legs, two columns of three drawers with brushed-nickel bar pulls. */
  (function () {
    var W = 47, D = 17.5, H = 32.5, hw = W / 2, hd = D / 2, zl = 7, t = 0.85, p = [], WN = 'walnut', i, c;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { p.push(splay(q[0] * (hw - 1.8), q[1] * (hd - 1.7), q[0] * (hw - 3.2), q[1] * (hd - 3.0), zl + 0.2, 0.5, 0.95, 'walnut')); });
    p.push(box([0, 0, zl + 0.5], [W - 4.6, D - 4.4, 1.0], 'walnut_dk', NI));                               /* leg frame */
    p.push(box([0, 0, H - 0.6], [W, D, 1.2], WN, { bevel: 0.3 }));                                          /* top */
    p.push(box([0, 0, zl + 1.45], [W - 0.4, D - 0.4, 0.9], WN, NI));                                       /* bottom */
    [-1, 1].forEach(function (s) { p.push(box([s * (hw - t / 2), 0, (zl + 1 + H - 1.2) / 2], [t, D, H - 2.2 - zl], WN, NI)); });
    p.push(box([0, hd - 0.3, (zl + 1 + H - 1.2) / 2], [W - 2 * t, 0.6, H - 2.2 - zl], WN, NI));
    var z0 = zl + 1.9, z1 = H - 1.4, fh = (z1 - z0) / 3, yf = -hd + 0.45;
    p.push(box([0, -hd + 1.2, (z0 + z1) / 2], [W - 2 * t, 0.4, z1 - z0 + 0.2], 'groove', NI));             /* the dark reveal behind the fronts */
    for (c = 0; c < 2; c++) for (i = 0; i < 3; i++) {
      var x0 = c ? 0 : -hw + t, x1 = c ? hw - t : 0, za = z0 + i * fh, xc = (x0 + x1) / 2;
      p.push(box([xc, yf, za + fh / 2], [x1 - x0 - 0.18, 0.75, fh - 0.18], WN, { bevel: 0.08, icon: false }));
      p.push(box([xc, yf - 0.62, za + fh * 0.62], [6.5, 0.32, 0.38], 'nickel', ni({ bevel: 0.12 })));
      [-1, 1].forEach(function (s) { p.push(box([xc + s * 3.0, yf - 0.48, za + fh * 0.62], [0.32, 0.4, 0.32], 'nickel', NI)); });
    }
    return (ITEMS.dresser_six = { label: 'Six-drawer dresser', name: 'Dresser, walnut, six drawers', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.45, spread: 6 }, parts: p, tops: [[-hw + 1, hw - 1, -hd + 1, hd - 1, H]] });
  })();

  /* ================================================================== the walnut wardrobe, 34.6 x 21.7 x 70.9
     A walnut case on a recessed plinth: two full-height doors over the hanging rail and two wide drawers below, all
     opened by hidden finger-pull grooves (a dark channel along the doors' inner edges and the drawers' top edges). */
  (function () {
    var W = 34.6, D = 21.7, H = 70.9, hw = W / 2, hd = D / 2, zp = 2.6, t = 0.75, p = [], WN = 'walnut', yf = -hd + 0.4;
    p.push(box([0, 1.0, zp / 2], [W - 2.4, D - 3.0, zp], 'walnut_dk', NI));                                  /* recessed plinth */
    p.push(box([0, 0, H - 0.5], [W, D, 1.0], WN, { bevel: 0.25 }));                                         /* top */
    p.push(box([0, 0, zp + 0.4], [W, D, 0.8], WN, NI));                                                     /* bottom */
    [-1, 1].forEach(function (s) { p.push(box([s * (hw - t / 2), 0, (zp + H) / 2], [t, D, H - zp], WN, { bevel: 0.15 })); });
    p.push(box([0, hd - 0.3, (zp + H) / 2], [W - 2 * t, 0.6, H - zp - 1], WN, NI));                        /* back */
    var z0 = zp + 0.85, zd = z0 + 2 * 9.6, z1 = H - 1.05;                                                   /* drawers to zd, doors above */
    p.push(box([0, -hd + 1.2, (z0 + z1) / 2], [W - 2 * t, 0.4, z1 - z0], 'groove', NI));                   /* the reveal behind the fronts */
    [0, 1].forEach(function (i) {                                                                           /* two drawers */
      var za = z0 + i * 9.6;
      p.push(box([0, yf, za + 4.55], [W - 2 * t - 0.2, 0.8, 9.1], WN, { bevel: 0.08, icon: false }));
      p.push(box([0, yf - 0.05, za + 9.1 + 0.18], [W - 2 * t - 3, 0.85, 0.42], 'walnut_dk', NI));           /* finger groove */
    });
    [-1, 1].forEach(function (s) {                                                                          /* two doors */
      var xc = s * (W - 2 * t) / 4;
      p.push(box([xc, yf, (zd + 0.3 + z1) / 2], [(W - 2 * t) / 2 - 0.2, 0.8, z1 - zd - 0.3], WN, { bevel: 0.08, icon: false }));
      p.push(box([s * 0.55, yf - 0.05, zd + 0.3 + (z1 - zd) * 0.55], [0.45, 0.85, 22], 'walnut_dk', NI));  /* finger groove */
    });
    ITEMS.wardrobe_two_door = { label: 'Wardrobe', name: 'Wardrobe, walnut, two doors over two drawers', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.5, spread: 6 }, parts: p };
  })();

  /* ================================================================== the walnut queen bed, 62 x 82 x 38
     A low walnut frame on a recessed plinth, two black steel legs at the foot, and a headboard with a subtle chevron
     pattern that shows above the pillows. Made up with a mattress, an oatmeal duvet, a teal throw and pillows. */
  (function () {
    var W = 62, D = 82, H = 38, hw = W / 2, hd = D / 2, hb = 2.2, yh = hd - hb, zr0 = 3.5, zr1 = 11, p = [], i, j;
    p.push(box([0, (yh - hd) / 2 + 6, zr0 / 2], [W - 8, yh + hd - 22, zr0], 'walnut_dk', NI));              /* plinth */
    [-1, 1].forEach(function (s) {
      p.push(box([s * (hw - 0.6), (yh - hd) / 2, (zr0 + zr1) / 2], [1.2, yh + hd, zr1 - zr0], 'walnut', { bevel: 0.25 }));   /* side rails */
      p.push(box([s * (hw - 4), -hd + 3, zr0 / 2], [1.5, 1.5, zr0], 'black', NI));                         /* steel legs at the foot */
    });
    p.push(box([0, -hd + 0.6, (zr0 + zr1) / 2], [W - 2.4, 1.2, zr1 - zr0], 'walnut', { bevel: 0.25 }));    /* foot rail */
    p.push(box([0, (yh - hd) / 2, zr1 - 1.6], [W - 2.6, yh + hd - 2.4, 0.8], 'ash_light', NI));             /* slats */
    p.push(box([0, hd - hb / 2, H / 2 + 0.5], [W, hb, H - 1], 'walnut', { bevel: 0.35 }));                  /* headboard */
    /* the chevron: shallow dark grooves in four columns of stacked Vs on the headboard's face */
    var cols = 4, cwid = (W - 3) / cols, yf = hd - hb - 0.02;
    for (i = 0; i < cols; i++) for (j = 0; j < 9; j++) {
      var xc = -hw + 1.5 + cwid * (i + 0.5), z = 4.5 + j * 3.75, hx = cwid / 2 - 0.3, rise = 2.2, g = 0.11;
      p.push(ext([[xc - hx, z + rise - g], [xc, z - g], [xc, z + g], [xc - hx, z + rise + g]], yf - 0.06, yf + 0.02, 'walnut_dk', { plane: 'xz', icon: false }));
      p.push(ext([[xc, z - g], [xc + hx, z + rise - g], [xc + hx, z + rise + g], [xc, z + g]], yf - 0.06, yf + 0.02, 'walnut_dk', { plane: 'xz', icon: false }));
    }
    for (i = 1; i < cols; i++) p.push(box([-hw + 1.5 + cwid * i, yf - 0.02, 21], [0.18, 0.08, 34], 'walnut_dk', NI));
    /* bedding */
    var mt = zr1 - 1.2 + 10, y0 = -hd + 1.4, yb = yh - 0.4;
    p.push(box([0, (y0 + yb) / 2, mt - 5], [W - 2.6, yb - y0, 10], 'mattress', { bevel: 1.6 }));
    var dl = 64;
    p.push(box([0, y0 + dl / 2 - 0.6, mt + 0.75], [W - 1.6, dl, 1.6], 'duvet', { bevel: 0.75 }));
    [-1, 1].forEach(function (s) { p.push(box([s * (hw - 0.75), y0 + dl / 2 - 0.6, mt - 3.6], [1.0, dl, 8.2], 'duvet', { bevel: 0.45, icon: false })); });
    p.push(box([0, y0 - 0.6, mt - 3.6], [W - 1.6, 1.0, 8.2], 'duvet', { bevel: 0.45, icon: false }));
    p.push(box([0, y0 + dl - 3.8, mt + 1.05], [W - 2.2, 7, 2.6], 'sheet', { bevel: 1.1 }));
    p.push(box([0, y0 + 9, mt + 1.75], [W - 1.2, 15, 1.2], 'throw_teal', { bevel: 0.5 }));
    [-1, 1].forEach(function (s) { p.push(box([s * (hw - 0.4), y0 + 9, mt - 2.2], [0.8, 15, 7.4], 'throw_teal', { bevel: 0.35, icon: false })); });
    [-1, 1].forEach(function (s) { p.push(blob([s * 14.4, yb - 8.6, mt + 3.0], [25, 16, 6.4], 'pillow', { e: [0.6, 0.42], rx: 8 })); });
    p.push(blob([0, yb - 15.6, mt + 3.4], [15, 5, 12], 'cushion_mustard', { e: [0.5, 0.5], rx: -14 }));
    ITEMS.bed_queen = { label: 'Queen bed', name: 'Queen bed, walnut, chevron headboard', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.6, spread: 7 }, parts: p };
  })();

  /* ================================================================== the walnut nightstand, 19.5 x 14.25 x 21.5
     One drawer above an open shelf, on four splayed, tapered legs. */
  (function () {
    var W = 19.5, D = 14.25, H = 21.5, hw = W / 2, hd = D / 2, zl = 5.5, t = 0.75, p = [], WN = 'walnut';
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { p.push(splay(q[0] * (hw - 1.3), q[1] * (hd - 1.3), q[0] * (hw - 2.5), q[1] * (hd - 2.4), zl + 0.2, 0.42, 0.75, 'walnut')); });
    p.push(box([0, 0, H - 0.4], [W, D, 0.8], WN, { bevel: 0.22 }));
    p.push(box([0, 0, zl + 0.4], [W, D, 0.8], WN, NI));
    [-1, 1].forEach(function (s) { p.push(box([s * (hw - t / 2), 0, (zl + H) / 2], [t, D, H - zl - 1.2], WN, NI)); });
    p.push(box([0, hd - 0.3, (zl + H) / 2], [W - 2 * t, 0.6, H - zl - 1.2], WN, NI));
    p.push(box([0, 0, 13.6], [W - 2 * t, D - 0.6, 0.6], WN, NI));                                          /* the shelf under the drawer */
    p.push(box([0, hd - 0.7, 9.6], [W - 2 * t - 0.2, 0.2, 7], 'walnut_dk', { inner: true, icon: false }));   /* the cubby's back, in shade */
    p.push(box([0, -hd + 0.38, 17.3], [W - 2 * t - 0.2, 0.75, 6.1], WN, { bevel: 0.08, icon: false }));    /* the drawer */
    p.push(box([0, -hd - 0.02, 19.4], [5.2, 0.06, 0.55], 'groove', NI));
    ITEMS.nightstand = { label: 'Nightstand', name: 'Nightstand, walnut, one drawer', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.4, spread: 4 }, parts: p, tops: [[-hw + 1, hw - 1, -hd + 1, hd - 1, H]] };
  })();

  /* ================================================================== the milk-glass globe lamp, 5.9 x 8.7 */
  (function () {
    var p = [];
    p.push(ext(circ(2.15, 36), 0, 0.5, 'gold', { plane: 'xy', bevel: 0.15 }));
    p.push(leg([0, 0, 0.5], [0, 0, 1.2], 1.6, 0.7, 'gold', NI));
    p.push(leg([0, 0, 1.2], [0, 0, 3.1], 0.5, 0.5, 'gold', NI));
    p.push(ext(circ(1.15, 24), 2.75, 3.1, 'gold', { plane: 'xy', icon: false }));
    p.push(ball([0, 0, 5.75], 2.95, 'glow', { seg: 22, lat: 12, glow: true }));
    ITEMS.lamp_globe = { label: 'Globe table lamp', name: 'Table lamp, milk-glass globe, gold base', w: 5.9, d: 5.9, h: 8.7, shape: 'circle', shadow: { k: 0.3, spread: 2 }, parts: p, sits: true, light: { z: 5.75, lm: 120, glow: true } };
  })();

  /* ================================================================== the brass table lamp with a ball of rods, 12 x 34.75
     A round brass foot, a slim stem carrying a ball of brass rods with bead ends, a linen drum shade. */
  (function () {
    var p = [], k, n = 16, zc = 13.5;
    p.push(ext(circ(3.9, 40), 0, 1.1, 'brass', { plane: 'xy', bevel: 0.3 }));
    p.push(leg([0, 0, 1.1], [0, 0, 27], 0.3, 0.3, 'brass', NI));
    p.push(ball([0, 0, zc], 1.25, 'brass', { seg: 14, lat: 8, icon: false }));
    for (k = 0; k < n; k++) {
      var zz = 1 - 2 * (k + 0.5) / n, rr = Math.sqrt(1 - zz * zz), a = k * 2.39996, dir = [rr * Math.cos(a), rr * Math.sin(a), zz];
      var end = [dir[0] * 4.6, dir[1] * 4.6, zc + dir[2] * 4.6];
      p.push(tube([[dir[0] * 1.1, dir[1] * 1.1, zc + dir[2] * 1.1], end], 0.09, 'brass', ni({ seg: 6 })));
      p.push(ball(end, 0.42, 'brass', ni({ seg: 8, lat: 5 })));
    }
    p.push(ext(circ(6, 56), 24.75, 34.75, 'linen', { plane: 'xy', hole: circ(5.88, 56) }));
    p.push(tube([[-5.9, 0, 34.4], [5.9, 0, 34.4]], 0.08, 'brass', ni({ seg: 5 })));
    p.push(tube([[0, -5.9, 34.4], [0, 5.9, 34.4]], 0.08, 'brass', ni({ seg: 5 })));
    p.push(ball([0, 0, 29.5], [1.3, 1.3, 1.8], 'glow', { seg: 14, lat: 8, glow: true, icon: false }));
    ITEMS.lamp_rods = { label: 'Brass table lamp', name: 'Table lamp, brass ball of rods, linen drum shade', w: 12, d: 12, h: 34.75, shape: 'circle', shadow: { k: 0.3, spread: 3 }, parts: p, sits: true, light: { z: 29.5, lm: 220, glow: true } };
  })();

  /* ================================================================== the three-legged walnut floor lamp, 19 x 61
     Three walnut legs splayed 17 in across, a black stem and a beige linen drum shade 9.7 in deep. */
  (function () {
    var p = [], k, H = 61, zs = H - 9.7;
    for (k = 0; k < 3; k++) {
      var a = (90 + 120 * k) * Math.PI / 180;
      p.push(leg([8.5 * Math.cos(a), 8.5 * Math.sin(a), 0], [1.05 * Math.cos(a), 1.05 * Math.sin(a), 44.5], 0.48, 0.42, 'walnut', NI));
    }
    p.push(leg([0, 0, 42.8], [0, 0, 46], 1.35, 1.2, 'walnut', NI));
    p.push(leg([0, 0, 46], [0, 0, 55], 0.32, 0.32, 'black', NI));
    p.push(ext(circ(9.5, 64), zs, H, 'linen', { plane: 'xy', hole: circ(9.38, 64) }));
    [0, 60, 120].forEach(function (d) { var a = d * Math.PI / 180; p.push(tube([[-9.4 * Math.cos(a), -9.4 * Math.sin(a), H - 0.4], [9.4 * Math.cos(a), 9.4 * Math.sin(a), H - 0.4]], 0.07, 'black', ni({ seg: 5 }))); });
    p.push(ball([0, 0, 55.6], [1.4, 1.4, 1.9], 'glow', { seg: 14, lat: 8, glow: true, icon: false }));
    ITEMS.lamp_three_leg = { label: 'Floor lamp', name: 'Floor lamp, three walnut legs, linen shade', w: 19, d: 19, h: H, shape: 'circle', shadow: { k: 0.3, spread: 4 }, parts: p, light: { z: 55.6, lm: 380, glow: true } };
  })();

  /* ================================================================== the wood-ray wall clock, 24 across
     Long and short tapered rays in three woods round a cream dial with a brass rim. Hangs on a wall: its back is at +y. */
  (function () {
    var R = 12, D = 2.5, hd = D / 2, zc = R, p = [], k;
    var woods = ['walnut', 'teak', 'walnut_dk', 'ash_light'];
    function ray(a, r0, r1, w0, w1, y0, y1, mat) {
      var c = Math.cos(a), s = Math.sin(a), nx = -s, nz = c;
      var pts = [[r0 * c + nx * w0 / 2, zc + r0 * s + nz * w0 / 2], [r1 * c + nx * w1 / 2, zc + r1 * s + nz * w1 / 2], [r1 * c - nx * w1 / 2, zc + r1 * s - nz * w1 / 2], [r0 * c - nx * w0 / 2, zc + r0 * s - nz * w0 / 2]];
      p.push(ext(pts, y0, y1, mat, { plane: 'xz', bevel: 0.12 }));
    }
    for (k = 0; k < 24; k++) {
      var a = Math.PI / 2 + k * Math.PI / 12, long = k % 2 === 0;
      ray(a, 3.5, long ? R - 0.05 : 9, long ? 1.1 : 0.9, long ? 0.42 : 0.38, long ? -0.45 : -0.3, long ? 0.35 : 0.2, long ? woods[(k / 2) % 4] : 'walnut_dk');
    }
    p.push(ext(circ(2, 24, 0, zc), 0.2, hd, 'black', { plane: 'xz', icon: false }));
    p.push(ext(circ(4.7, 48, 0, zc), -0.85, -0.25, 'brass', { plane: 'xz', bevel: 0.15 }));
    p.push(ext(circ(4.3, 48, 0, zc), -0.98, -0.6, 'dial', { plane: 'xz' }));
    for (k = 0; k < 12; k++) { var b = k * Math.PI / 6; p.push(ext(circ(0.16, 8, 3.7 * Math.cos(b), zc + 3.7 * Math.sin(b)), -1.02, -0.95, 'walnut_dk', { plane: 'xz', icon: false })); }
    function hand(ang, len, w, y0, y1) {
      var c = Math.cos(ang), s = Math.sin(ang), nx = -s, nz = c;
      p.push(ext([[-0.5 * c + nx * w, zc - 0.5 * s + nz * w], [len * c + nx * w * 0.4, zc + len * s + nz * w * 0.4], [len * c - nx * w * 0.4, zc + len * s - nz * w * 0.4], [-0.5 * c - nx * w, zc - 0.5 * s - nz * w]], y0, y1, 'black', { plane: 'xz', icon: false }));
    }
    hand(Math.PI / 2 - 1.15, 2.5, 0.2, -1.1, -1.03);       /* ten past ten */
    hand(Math.PI / 2 + 1.0, 3.5, 0.15, -1.18, -1.11);
    p.push(ext(circ(0.32, 12, 0, zc), -1.25, -1.0, 'brass', { plane: 'xz', icon: false }));
    ITEMS.clock_rays = { label: 'Wall clock', name: 'Wall clock, wood rays', w: 24, d: D, h: 24, shape: 'rect', flat: true, decor: true, shadow: { k: 0, spread: 1 }, parts: p };
  })();

  /* ================================================================== the framed mustard and teal canvas, 16 x 24 and 24 x 36
     Portrait, a natural wood frame, colour fields brushed on a cream ground. Hangs on a wall: its back is at +y. */
  function canvasArt(W, H) {
    var D = 1.5, hd = D / 2, f = 0.75, hw = W / 2, p = [], u = W / 24, v = H / 36, k = 0;
    p.push(box([0, 0, H - f / 2], [W, D, f], 'frame_natural', { bevel: 0.08 }));
    p.push(box([0, 0, f / 2], [W, D, f], 'frame_natural', { bevel: 0.08 }));
    [-1, 1].forEach(function (s) { p.push(box([s * (hw - f / 2), 0, H / 2], [f, D, H - 2 * f], 'frame_natural', { bevel: 0.08 })); });
    p.push(box([0, 0.1, H / 2], [W - 2 * f, D - 0.2, H - 2 * f], 'canvas', NI));
    var yc = -hd + 0.2;
    function shape(pts, mat) { k++; p.push(ext(pts.map(function (q) { return [q[0] * u, q[1] * v]; }), yc - 0.02 - 0.02 * k, yc, mat, { plane: 'xz', icon: false })); }
    shape(pebble(-2, 13, 8, 8.5, [[2, 0.12, 0.6], [3, 0.07, 1.9], [5, 0.03, 0.4]]), 'paint_mustard');
    shape(pebble(4.5, 24.5, 6, 8.2, [[2, 0.1, 2.1], [3, 0.08, 0.3], [4, 0.04, 1.1]]), 'paint_teal');
    shape(pebble(-6, 26.5, 3.6, 4.2, [[2, 0.12, 1.2], [3, 0.06, 2.5]]), 'paint_teal_lt');
    shape(pebble(6.5, 8.5, 3.8, 3.4, [[2, 0.14, 0.2], [3, 0.08, 1.4]]), 'paint_orange');
    shape(band(spline([[-9, 4], [-4, 7.5], [2, 15], [6, 21], [9.5, 31]], 6), 0.55), 'paint_ink');
    shape(band(spline([[-8.5, 31], [-3, 29.5], [1, 31.5], [5, 33]], 6), 0.35), 'paint_ink');
    shape(pebble(1.5, 18.5, 2.2, 2.0, [[2, 0.1, 0.9]]), 'canvas');
    return { label: 'Framed canvas', name: 'Canvas, mustard and teal colour fields', w: W, d: D, h: H, shape: 'rect', flat: true, decor: true, shadow: { k: 0, spread: 1 }, parts: p };
  }
  ITEMS.print_small = canvasArt(16, 24);
  ITEMS.print_large = canvasArt(24, 36);

  /* ================================================================== the orange and cream rug, 84 x 60 (5 x 7 ft)
     A cream field with a lattice of orange, rust and brown diamonds inside an orange border. */
  (function () {
    var W = 84, D = 60, H = 0.4, p = [], i, j, zt = H + 0.025;
    p.push(box([0, 0, H / 2], [W, D, H], 'rug_cream', { bevel: 0.12 }));
    var b = 2.5, bw = 2.6;
    p.push(box([0, D / 2 - b - bw / 2, zt], [W - 2 * b, bw, 0.05], 'rug_orange', NI));
    p.push(box([0, -D / 2 + b + bw / 2, zt], [W - 2 * b, bw, 0.05], 'rug_orange', NI));
    p.push(box([W / 2 - b - bw / 2, 0, zt], [bw, D - 2 * b - 2 * bw, 0.05], 'rug_orange', NI));
    p.push(box([-W / 2 + b + bw / 2, 0, zt], [bw, D - 2 * b - 2 * bw, 0.05], 'rug_orange', NI));
    var nx = 10, ny = 6, sx = (W - 2 * (b + bw) - 4) / nx, sy = (D - 2 * (b + bw) - 4) / ny, cols = ['rug_orange', 'rug_rust', 'rug_orange', 'rug_brown'];
    for (i = 0; i < nx; i++) for (j = 0; j < ny; j++) {
      var x = -W / 2 + b + bw + 2 + sx * (i + 0.5), y = -D / 2 + b + bw + 2 + sy * (j + 0.5), mat = cols[(i + j * 3) % 4];
      p.push(ext([[x - sx * 0.42, y], [x, y - sy * 0.42], [x + sx * 0.42, y], [x, y + sy * 0.42]], H, H + 0.05, mat, { plane: 'xy', icon: false }));
      p.push(ext([[x - sx * 0.16, y], [x, y - sy * 0.16], [x + sx * 0.16, y], [x, y + sy * 0.16]], H + 0.05, H + 0.07, 'rug_cream', { plane: 'xy', icon: false }));
    }
    ITEMS.rug_diamond = { label: 'Diamond rug', name: 'Rug, orange and cream diamonds, 5 x 7', w: W, d: D, h: 0.47, shape: 'rect', shadow: { k: 0, spread: 1 }, parts: p, flat: true };
  })();

  /* ================================================================== the snake plant in an olive pot on a walnut stand
     The stand and pot are 10 x 10 x 16.5 (as listed); the plant's sword leaves rise about 2 ft above the soil. */
  (function () {
    var p = [], k, zr = 7.2;
    for (k = 0; k < 4; k++) {
      var a = (45 + 90 * k) * Math.PI / 180;
      p.push(leg([5.4 * Math.cos(a), 5.4 * Math.sin(a), 0], [3.9 * Math.cos(a), 3.9 * Math.sin(a), zr + 0.6], 0.32, 0.42, 'walnut', NI));
    }
    p.push(ext(circ(4.75, 40), zr, zr + 0.75, 'walnut', { plane: 'xy', hole: circ(4.1, 40), bevel: 0.15 }));
    p.push(blob([0, 0, zr + 0.2 + 4.65], [10, 10, 9.3], 'olive_glaze', { e: [0.32, 1], seg: 32 }));
    p.push(ext(circ(4.3, 32), 16.72, 16.78, 'soil', { plane: 'xy', icon: false }));
    var leaves = [
      [0, 0.6, 27, 2.9, 1.5], [70, 1.2, 23, 2.6, 2.8], [140, 1.1, 25.5, 2.8, 2.2], [205, 1.3, 21, 2.5, 3.2], [270, 1.0, 24, 2.7, 2.4],
      [320, 1.4, 19, 2.3, 3.6], [35, 1.8, 17, 2.2, 4.0], [175, 1.9, 18.5, 2.3, 3.8], [240, 0.4, 25.8, 2.6, 0.9]
    ];
    leaves.forEach(function (L) {
      var a = L[0] * Math.PI / 180, r0 = L[1], Hh = L[2], Wd = L[3], lean = L[4], n = 12, left = [], right = [], i;
      for (i = 0; i <= n; i++) {
        var t = i / n, hwd = Wd / 2 * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.25) * 0.5 + 0.35)) * (1 - Math.pow(t, 3.2)), xc = lean * Math.pow(t, 1.6);
        left.push([xc - Math.max(0.05, hwd), t * Hh]); right.push([xc + Math.max(0.05, hwd), t * Hh]);
      }
      var o = { plane: 'xz', rz: L[0], c: [r0 * Math.cos(a), r0 * Math.sin(a), 16.3] };
      p.push(ext(left.concat(right.reverse()), -0.09, 0.09, 'leaf', o));
    });
    ITEMS.plant_snake = { label: 'Snake plant', name: 'Snake plant, olive pot, walnut stand', w: 12, d: 12, h: 44, shape: 'circle', shadow: { k: 0.35, spread: 3 }, parts: p };
  })();

  for (var id in ITEMS) C.ITEMS[P + id] = ITEMS[id];
})();
