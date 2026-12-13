/* Sidesuites walkthrough: the Victorian interior style (?style=victorian).
   A parlour and bedroom furnished as a homeowner would furnish an ADU in the Victorian manner today: a diamond-tufted
   camelback sofa in wine velvet, a button-tufted wingback (The Cesar) and a floral wingback on turned legs (The Marcos),
   an ebonised pedestal table with hourglass-back side chairs in the dining corner, a cherry oval coffee table on
   cabriole legs, an iron bed with scrollwork and turned cherry posts, a cherry nightstand, a tall carved chest with a
   marble top, Persian-pattern rugs, brass lamps with bell shades, a gilt arched mirror, two gilt-framed paintings, a
   fern on a scroll iron stand and a parlour palm.
   Every piece is drawn at the size its seller lists for it (w x d x h, inches), from the seller's photos; the pictures
   (rugs, paintings, the floral cover) are drawn here on canvases, with no image files.

   How it plugs in (as decor.js does): it adds its pieces and materials to the catalog's own tables
   (SSCatalog.ITEMS / MATS, every name starting victorian_), so the catalog's buildMesh() builds them and furn.js lights
   them from the room's baked light; its pictures are handed to the engine's texture table through
   window.SSStyleHooks.victorian.textures(world, K), which furn.js calls beside the décor's own.
   Units: inches. Item frame: origin at the footprint centre on the floor, +x across, +y the back of the piece
   (a sofa's back, a bed's head, the wall side of a chest), +z up. */
(function () {
  'use strict';
  var C = window.SSCatalog;
  if (!C || C.ITEMS.victorian_sofa_camelback) return;            /* no catalog, or this style is in already */

  /* ------------------------------------------------------------------ materials */
  var MATS = {
    victorian_velvet_wine: { color: '#5c1321', rough: 0.82, metal: 0, env: 0.06 },
    victorian_velvet_wine_dk: { color: '#3a0a14', rough: 0.86, metal: 0, env: 0.04 },
    victorian_oxblood: { color: '#4d1517', rough: 0.4, metal: 0, env: 0.3 },
    victorian_oxblood_dk: { color: '#2b0b0c', rough: 0.45, metal: 0, env: 0.2 },
    victorian_floral: { color: '#d9c9ad', rough: 0.9, metal: 0, env: 0.02, map: 'victorian_floral' },
    victorian_floral_dk: { color: '#5e3f33', rough: 0.85, metal: 0, env: 0.03 },
    victorian_beige: { color: '#cbb995', rough: 0.9, metal: 0, env: 0.02 },
    victorian_gold_damask: { color: '#b48c40', rough: 0.72, metal: 0.1, env: 0.12 },
    victorian_mahogany: { color: '#4e2215', rough: 0.34, metal: 0, env: 0.3, wood: 1 },
    victorian_walnut: { color: '#4a2c1c', rough: 0.4, metal: 0, env: 0.25, wood: 1 },
    victorian_cherry: { color: '#6a2a18', rough: 0.32, metal: 0, env: 0.32, wood: 1 },
    victorian_cherry_dk: { color: '#47190e', rough: 0.36, metal: 0, env: 0.28, wood: 1 },
    victorian_ebony: { color: '#1f1b18', rough: 0.42, metal: 0, env: 0.28 },
    victorian_marble: { color: '#e7e2d8', rough: 0.2, metal: 0, env: 0.4 },
    victorian_brass: { color: '#b8914a', rough: 0.3, metal: 1, env: 1 },
    victorian_brass_old: { color: '#8a6a35', rough: 0.42, metal: 1, env: 0.9 },
    victorian_copper: { color: '#9a5a32', rough: 0.35, metal: 1, env: 0.9 },
    victorian_gilt: { color: '#c49c47', rough: 0.3, metal: 0.9, env: 1 },
    victorian_gilt_dk: { color: '#8b6829', rough: 0.4, metal: 0.85, env: 0.9 },
    victorian_bronze: { color: '#3f3226', rough: 0.45, metal: 0.7, env: 0.6 },
    victorian_iron: { color: '#1d1c1b', rough: 0.5, metal: 0.5, env: 0.4 },
    victorian_silk: { color: '#efe4cb', rough: 0.9, metal: 0, env: 0.02 },
    victorian_linen: { color: '#ece6d8', rough: 0.95, metal: 0, env: 0 },
    victorian_glow: { color: '#fff1d6', rough: 0.5, metal: 0, env: 0, kind: 'glow' },
    victorian_mirror: { color: '#d4dada', rough: 0.04, metal: 1, env: 1 },
    victorian_rug_lg: { color: '#7a1b1d', rough: 1, metal: 0, env: 0, map: 'victorian_rug_lg' },
    victorian_rug_sm: { color: '#7a1b1d', rough: 1, metal: 0, env: 0, map: 'victorian_rug_sm' },
    victorian_art_land: { color: '#6d6a4c', rough: 0.85, metal: 0, env: 0.04, map: 'victorian_art_land' },
    victorian_art_still: { color: '#3b2a1e', rough: 0.85, metal: 0, env: 0.04, map: 'victorian_art_still' },
    victorian_canvas_back: { color: '#3a2c20', rough: 0.9, metal: 0, env: 0 },
    victorian_mattress: { color: '#efeae0', rough: 0.95, metal: 0, env: 0 },
    victorian_duvet: { color: '#e9e0cc', rough: 1, metal: 0, env: 0 },
    victorian_sheet: { color: '#f3efe6', rough: 1, metal: 0, env: 0 },
    victorian_pillow: { color: '#f1ebdf', rough: 1, metal: 0, env: 0 },
    victorian_throw: { color: '#5a1622', rough: 0.85, metal: 0, env: 0.04 },
    victorian_leaf: { color: '#2b5222', rough: 0.55, metal: 0, env: 0.1 },
    victorian_leaf_lt: { color: '#3e6c2b', rough: 0.55, metal: 0, env: 0.1 },
    victorian_cane_stem: { color: '#5d6a33', rough: 0.6, metal: 0, env: 0.05 },
    victorian_pot_brown: { color: '#5b3a24', rough: 0.6, metal: 0, env: 0.1 },
    victorian_pot_black: { color: '#1c1c1c', rough: 0.55, metal: 0, env: 0.15 },
    victorian_soil: { color: '#2a1d14', rough: 1, metal: 0, env: 0 }
  };
  for (var mk in MATS) C.MATS[mk] = MATS[mk];

  /* ------------------------------------------------------------------ part helpers (the catalog's own part shapes) */
  function opt(p, o) { if (o) for (var k in o) p[k] = o[k]; return p; }
  function box(c, s, mat, o) { return opt({ t: 'box', c: c, s: s, mat: mat }, o); }
  function lathe(x, y, profile, mat, o) { return opt({ t: 'lathe', x: x, y: y, profile: profile, mat: mat }, o); }
  function cyl(x, y, z0, z1, r, mat, o) { return lathe(x, y, [[0, z0], [r, z0], [r, z1], [0, z1]], mat, o); }
  function leg(b, t, rb, rt, mat) { return { t: 'leg', b: b, tp: t, rb: rb, rt: rt, mat: mat }; }
  function tube(pts, r, mat, o) { return opt({ t: 'tube', pts: pts, r: r, mat: mat }, o); }
  function ball(c, r, mat, o) { return opt({ t: 'ball', c: c, r: typeof r === 'number' ? [r, r, r] : r, mat: mat }, o); }
  function blob(c, s, mat, o) { return opt({ t: 'blob', c: c, s: s, mat: mat }, o); }
  function ext(pts, a0, a1, mat, o) { return opt({ t: 'ext', pts: pts, a0: a0, a1: a1, mat: mat }, o); }
  function ellipse(a, b, n, cx, cy) { var out = []; for (var i = 0; i < n; i++) { var t = 2 * Math.PI * i / n; out.push([(cx || 0) + a * Math.cos(t), (cy || 0) + b * Math.sin(t)]); } return out; }
  function arc(cx, cz, r, a0, a1, n) { var out = []; for (var i = 0; i <= n; i++) { var t = (a0 + (a1 - a0) * i / n) * Math.PI / 180; out.push([cx + r * Math.cos(t), cz + r * Math.sin(t)]); } return out; }
  function mirrorX(pts) { return pts.map(function (p) { return [-p[0], p[1]]; }); }
  /* a closed loop of points as a tube (a frame's bead, a ring) */
  function ring(pts, r, mat, o) { return tube(pts.concat([pts[0]]), r, mat, o); }
  /* a spiral scroll in a vertical plane: centre (cx, y, cz), turning from radius r0 inward, `turns` turns, `dir` +1/-1 */
  function scroll(cx, y, cz, r0, turns, dir, start, mat, r) {
    var pts = [], n = Math.ceil(turns * 18);
    for (var i = 0; i <= n; i++) {
      var f = i / n, t = (start + dir * f * turns * 360) * Math.PI / 180, rr = r0 * (1 - 0.72 * f);
      pts.push([cx + rr * Math.cos(t), y, cz + rr * Math.sin(t)]);
    }
    return tube(pts, r, mat, { icon: false, seg: 6 });
  }
  /* tufting: buttons on a flat upright face at y = yf, in a diamond grid, with the pleats between them */
  function tufts(parts, yf, rows, mat, pleat) {
    var pts = [];
    rows.forEach(function (row, i) { row.xs.forEach(function (x) { pts.push({ x: x, z: row.z, i: i }); parts.push(ball([x, yf - 0.06, row.z], [0.45, 0.28, 0.45], mat, { seg: 8, lat: 4, icon: false })); }); });
    if (!pleat) return;
    pts.forEach(function (a) {
      pts.forEach(function (b) {
        if (b.i !== a.i + 1) return;
        var dx = Math.abs(b.x - a.x);
        if (dx > 0.2 && dx < pleat) parts.push(tube([[a.x, yf - 0.04, a.z], [b.x, yf - 0.04, b.z]], 0.13, mat, { icon: false, seg: 5 }));
      });
    });
  }
  /* a rolled arm's front profile (x across, z up), in the arm's own x: body from xi to xo, the roll on top */
  function rollArm(xi, xo, z0, rc, zc, r) {
    var c = Math.max(-0.98, Math.min(0.98, (xo - rc) / r)), a0 = -Math.acos(c) * 180 / Math.PI, a1 = 180 - a0;
    var zj = zc + r * Math.sin(a0 * Math.PI / 180), pts = [[xi, z0], [xo, z0]];
    arc(rc, zc, r, a0, a1, 16).forEach(function (p) { pts.push(p); });
    pts.push([xi, zj]);
    return pts;
  }
  /* a cabriole leg: knee out, ankle in, a pad foot */
  function cabriole(parts, x, y, top, out, r, mat) {
    var ox = out[0], oy = out[1];
    parts.push(tube([[x, y, top], [x + ox * 0.9, y + oy * 0.9, top * 0.72], [x - ox * 0.25, y - oy * 0.25, top * 0.3], [x + ox * 0.35, y + oy * 0.35, 0.8]], r, mat, { fillet: 1.4 }));
    parts.push(lathe(x + ox * 0.4, y + oy * 0.4, [[0, 0], [r * 1.35, 0], [r * 1.42, 0.3], [r * 1.0, 0.85], [0, 0.85]], mat, { icon: false }));
  }
  var shadowOf = function (k, s) { return { k: k, spread: s }; };
  function item(id, def) { C.ITEMS[id] = def; }

  /* ================================================================== the sofa: camelback, diamond-tufted velvet, 73.25 x 33.25 x 33.5 */
  (function () {
    var W = 73.25, D = 33.25, H = 33.5, hw = W / 2, hd = D / 2, V = 'victorian_velvet_wine', VD = 'victorian_velvet_wine_dk', L = 'victorian_walnut', parts = [];
    var zl = 5.5, zb = 11.5, zs = 18.5;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {               /* tapered legs with a collar */
      parts.push(lathe(q[0] * (hw - 3.3), q[1] * (hd - 3), [[0, 0], [0.55, 0], [0.62, 0.4], [0.8, 3.4], [0.95, zl - 0.7], [1.18, zl - 0.55], [1.18, zl + 0.3], [0, zl + 0.3]], L));
    });
    parts.push(box([0, 0.3, (zl + zb) / 2 + 0.15], [W - 1.4, D - 1.8, zb - zl + 0.3], V, { bevel: 1.2 }));
    [-1, 1].forEach(function (s) {                                             /* rolled arms, the roll turned outward */
      var prof = rollArm(-2.4, 2.0, zb - 0.2, 0.4, 21.4, 3.2).map(function (p) { return [p[0] * s, p[1]]; });
      parts.push(ext(prof, -hd + 0.4, hd - 0.6, V, { plane: 'xz', c: [s * (hw - 3.6), 0, 0], bevel: 0.7 }));
      var face = rollArm(-1.9, 1.5, zb + 0.6, 0.4, 21.4, 2.6).map(function (p) { return [p[0] * s, p[1]]; });
      parts.push(ext(face, -hd + 0.15, -hd + 0.6, VD, { plane: 'xz', c: [s * (hw - 3.6), 0, 0], bevel: 0.2, icon: false }));
    });
    /* the seat: one bench cushion with a welt along its front */
    parts.push(box([0, -3.9, (zb + zs) / 2], [W - 11.8, D - 8.6, zs - zb], V, { bevel: 2.2 }));
    parts.push(tube([[-(hw - 7.6), -hd + 1.2, zs - 1.0], [hw - 7.6, -hd + 1.2, zs - 1.0]], 0.32, VD, { icon: false }));
    /* the camel back: a hump in the middle, a lift at each end */
    var xb = hw - 1.2, top = function (x) { return 28.2 + 5.3 * Math.exp(-Math.pow(x / 17, 2)) + 1.0 * Math.exp(-Math.pow((Math.abs(x) - 31) / 4.5, 2)); };
    var back = [[-xb, zb], [xb, zb]], n = 28, i;
    for (i = 0; i <= n; i++) { var x = xb - 2 * xb * i / n; back.push([x, top(x)]); }
    var yb0 = hd - 8.4;
    parts.push(ext(back, yb0, hd - 0.2, V, { plane: 'xz', bevel: 1.6 }));
    /* the piping along the back's crest */
    var crest = [];
    for (i = 0; i <= n; i++) { var xc = (xb - 1.2) - 2 * (xb - 1.2) * i / n; crest.push([xc, yb0 + 1.2, top(xc) - 0.35]); }
    parts.push(tube(crest, 0.3, VD, { icon: false }));
    /* diamond tufting across the back */
    var rows = [], zr = [21.4, 24.9, 28.4, 31.4];
    zr.forEach(function (z, r) {
      var xs = [], j;
      for (j = -6; j <= 6; j++) { var xx = (j + (r % 2) * 0.5) * 7.1; if (Math.abs(xx) <= hw - 8 && top(xx) - z > 2.4) xs.push(xx); }
      rows.push({ z: z, xs: xs });
    });
    tufts(parts, yb0, rows, VD, 4.5);
    /* two gold damask throw pillows at the ends */
    [-1, 1].forEach(function (s) { parts.push(blob([s * (hw - 14.5), yb0 - 2.6, zs + 7.4], [17, 5.5, 16], 'victorian_gold_damask', { e: [0.45, 0.32], rx: -14, rz: s * 6 })); });
    item('victorian_sofa_camelback', { label: 'Sofa, camelback, tufted velvet', name: 'Sofa, camelback, tufted velvet', w: W, d: D, h: H, fit: true,
      shape: 'rect', shadow: shadowOf(0.5, 6), parts: parts });
  })();

  /* ================================================================== wingback chairs */
  function wingback(o) {
    var W = o.W, D = o.D, H = o.H, hw = W / 2, hd = D / 2, F = o.fab, FD = o.fabDk, Wd = o.wood, parts = [], zb = 9.5, zd = 15, zs = 19;
    [-1, 1].forEach(function (s) {
      var xf = s * (hw - 2.6), yf = -hd + 2.6, xb = s * (hw - 2.6);
      if (o.legs === 'cabriole') {
        parts.push(box([xf, yf, zb - 0.6], [2.5, 2.5, 1.6], Wd, { bevel: 0.3, icon: false }));
        cabriole(parts, xf, yf, zb - 0.2, [0, -1.5], 0.95, Wd);
        parts.push(leg([xb, hd - 1.2, 0], [xb, hd - 2.9, zb + 0.2], 0.75, 1.0, Wd));
      } else {
        [[xf, yf], [xb, hd - 2.4]].forEach(function (q) {
          parts.push(lathe(q[0], q[1], [[0, 0], [0.72, 0], [0.82, 0.6], [0.66, 1.3], [0.95, 2.3], [0.66, 3.3], [1.12, 4.9], [1.18, 5.9], [0.78, 7.0], [0.95, 8.1], [1.25, 8.5], [1.25, zb + 0.2], [0, zb + 0.2]], Wd));
        });
      }
    });
    parts.push(box([0, 0, (zb + zd) / 2], [W - 0.8, D - 1.2, zd - zb], F, { bevel: 0.9 }));
    parts.push(box([0, -3.1, (zd + zs) / 2 + 0.1], [W - 8.8, D - 6.8, zs - zd + 0.2], F, { bevel: 1.5 }));
    /* rolled arms */
    var armTop = 25.5;
    [-1, 1].forEach(function (s) {
      var prof = rollArm(-1.8, 1.4, zd - 0.2, 0.3, armTop - 2.5, 2.5).map(function (p) { return [p[0] * s, p[1]]; });
      parts.push(ext(prof, -hd + 0.3, hd - 4.0, F, { plane: 'xz', c: [s * (hw - 2.6), 0, 0], bevel: 0.5 }));
    });
    /* the back, with an arched crest */
    var xb2 = hw - 2.6, back = [[-xb2, zd], [xb2, zd]], n = 20, i;
    for (i = 0; i <= n; i++) { var x = xb2 - 2 * xb2 * i / n, u = x / xb2; back.push([x, H - 4.6 + 4.4 * Math.pow(Math.max(0, 1 - u * u), 0.6)]); }
    var yb0 = hd - 5.5;
    parts.push(ext(back, yb0, hd - 0.3, F, { plane: 'xz', bevel: 1.2 }));
    /* the wings, sweeping from the crest down to the arms */
    var wing = [[hd - 0.3, zd], [hd - 0.3, H - 6], [hd - 1.5, H - 4.2], [hd - 4.5, H - 3.6], [hd - 9, H - 4.5], [hd - 14, H - 7.5], [hd - 18.5, H - 11.5],
      [-hd + 9.2, armTop + 2.6], [-hd + 8.6, armTop + 0.3], [-hd + 9.0, armTop - 3.2], [hd - 4.0, armTop - 3.2], [hd - 4.0, zd]];
    [-1, 1].forEach(function (s) {
      parts.push(ext(wing, s > 0 ? hw - 3.2 : -(hw - 0.3), s > 0 ? hw - 0.3 : -(hw - 3.2), F, { plane: 'yz', bevel: 0.9 }));
    });
    /* piping round the seat deck's front */
    parts.push(tube([[-(hw - 0.6), -hd + 0.75, zd - 0.2], [hw - 0.6, -hd + 0.75, zd - 0.2]], 0.28, FD, { icon: false }));
    if (o.tuft) {
      var rows = [{ z: 23.8, xs: [-6.3, 0, 6.3] }, { z: 28.4, xs: [-9.4, -3.15, 3.15, 9.4] }, { z: 33.0, xs: [-6.3, 0, 6.3] }, { z: H - 4.5, xs: [-3.15, 3.15] }];
      tufts(parts, yb0, rows, FD, 4);
    }
    /* nailheads: round each arm's front and along the seat deck's front edge */
    if (o.nails) {
      [-1, 1].forEach(function (s) {
        var ax = s * (hw - 2.6), yN = -hd + 0.3 - 0.07, k;
        for (k = 0; k <= 15; k++) { var t = (-55 + k * 290 / 15) * Math.PI / 180; parts.push(ball([ax + s * (0.3 + 1.95 * Math.cos(t)), yN, armTop - 2.5 + 1.95 * Math.sin(t)], [0.2, 0.1, 0.2], o.nails, { seg: 6, lat: 3, icon: false })); }
        for (k = 0; k < 6; k++) { var z = zd + 0.6 + k * 0.95; parts.push(ball([ax + s * 1.05, yN, z], [0.2, 0.1, 0.2], o.nails, { seg: 6, lat: 3, icon: false })); parts.push(ball([ax - s * 1.45, yN, z], [0.2, 0.1, 0.2], o.nails, { seg: 6, lat: 3, icon: false })); }
      });
      for (var kx = 0; kx <= 26; kx++) { var xn = -(hw - 1.2) + kx * (W - 2.4) / 26; parts.push(ball([xn, -hd + 0.6 - 0.07, zb + 0.9], [0.2, 0.1, 0.2], o.nails, { seg: 6, lat: 3, icon: false })); }
    }
    return parts;
  }
  item('victorian_chair_wingback', { label: 'Wingback chair, button-tufted, faux leather', name: 'Wingback chair, button-tufted, faux leather', w: 29, d: 32, h: 41.5, fit: true,
    shape: 'rect', shadow: shadowOf(0.5, 5), parts: wingback({ W: 29, D: 32, H: 41.5, fab: 'victorian_oxblood', fabDk: 'victorian_oxblood_dk', wood: 'victorian_mahogany', legs: 'cabriole', tuft: true, nails: 'victorian_brass' }) });
  item('victorian_chair_wingback_floral', { label: 'Wingback chair, floral, turned legs', name: 'Wingback chair, floral, turned legs', w: 29.5, d: 32, h: 39.5, fit: true,
    shape: 'rect', shadow: shadowOf(0.5, 5), parts: wingback({ W: 29.5, D: 32, H: 39.5, fab: 'victorian_floral', fabDk: 'victorian_floral_dk', wood: 'victorian_walnut', legs: 'spindle', tuft: false, nails: 'victorian_copper' }) });

  /* ================================================================== dining: pedestal table 36 in round, hourglass-back side chair */
  (function () {
    var R = 18, H = 30, E = 'victorian_ebony', parts = [];
    parts.push(lathe(0, 0, [[0, H - 1.25], [R - 0.6, H - 1.25], [R - 0.1, H - 1.0], [R, H - 0.6], [R - 0.15, H - 0.2], [R - 0.5, H], [0, H]], E));
    parts.push(cyl(0, 0, H - 3.4, H - 1.2, 14.8, E, { icon: false }));
    parts.push(lathe(0, 0, [[0, H - 3.6], [15.1, H - 3.6], [15.1, H - 3.2], [0, H - 3.2]], E, { icon: false }));
    /* the turned column */
    parts.push(lathe(0, 0, [[0, 6.0], [3.3, 6.0], [3.5, 6.8], [2.7, 7.6], [2.3, 8.6], [3.9, 11.4], [4.5, 14.2], [3.7, 16.8], [2.1, 18.8], [1.85, 19.8], [2.65, 20.6], [2.05, 21.4], [2.4, 24.2], [3.7, 25.4], [3.9, H - 3.4], [0, H - 3.4]], E));
    parts.push(cyl(0, 0, 3.6, 7.0, 3.7, E, { icon: false }));
    /* four splayed, carved feet */
    var foot = [[2.0, 7.4], [5.0, 6.3], [8.8, 3.9], [12.4, 2.4], [14.9, 1.75], [15.75, 1.25], [15.75, 0], [13.6, 0], [12.0, 0.9], [8.2, 1.75], [4.2, 3.0], [2.0, 3.4]];
    [45, 135, 225, 315].forEach(function (a) {
      parts.push(ext(foot, -1.35, 1.35, E, { plane: 'xz', rz: a, bevel: 0.35 }));
      var t = a * Math.PI / 180;
      parts.push(ball([14.9 * Math.cos(t), 14.9 * Math.sin(t), 1.9], [1.0, 1.0, 0.8], E, { seg: 10, lat: 6, icon: false }));
    });
    item('victorian_table_pedestal', { label: 'Dining table, round pedestal, ebonised', name: 'Dining table, round pedestal, ebonised', w: 36, d: 36, h: H, fit: true,
      shape: 'circle', shadow: shadowOf(0.45, 5), parts: parts, tops: [[-R, R, -R, R, H]], knee: [0] });
  })();
  (function () {
    var W = 23, D = 17.5, H = 38.25, hw = W / 2, hd = D / 2, Wd = 'victorian_walnut', F = 'victorian_beige', parts = [];
    [-1, 1].forEach(function (s) {
      cabriole(parts, s * (hw - 1.9), -hd + 1.9, 14.2, [0, -1.2], 0.72, Wd);
      parts.push(tube([[s * (hw - 1.9), hd - 0.9, 0], [s * (hw - 1.9), hd - 1.9, 14.3]], 0.68, Wd, {}));
      parts.push(tube([[s * (hw - 1.9), hd - 1.9, 14.3], [s * (hw - 2.1), hd - 1.4, 26], [s * (hw - 2.4), hd - 0.7, 36.4]], 0.62, Wd, { fillet: 2 }));
    });
    parts.push(tube([[-(hw - 2.4), hd - 0.7, 36.4], [-(hw - 5), hd - 0.5, 36.9], [-3.2, hd - 0.38, 37.0], [0, hd - 0.3, 37.6], [3.2, hd - 0.38, 37.0], [hw - 5, hd - 0.5, 36.9], [hw - 2.4, hd - 0.7, 36.4]], 0.65, Wd, {}));
    /* the hourglass splat: a walnut surround and its beige panel */
    function splat(k) {
      var prof = [[3.2, 18.6], [4.0, 21.4], [2.1, 25.4], [3.6, 28.6], [5.0, 31.6], [4.4, 34.4], [3.6, 36.4]], out = [], i;
      for (i = 0; i < prof.length; i++) out.push([prof[i][0] * k, 18.6 + (prof[i][1] - 18.6) * (k < 1 ? 0.94 : 1) + (k < 1 ? 0.6 : 0)]);
      for (i = prof.length - 1; i >= 0; i--) out.push([-out[i][0], out[i][1]]);
      return out;
    }
    parts.push(ext(splat(1), hd - 1.7, hd - 0.75, Wd, { plane: 'xz', bevel: 0.2 }));
    parts.push(ext(splat(0.76), hd - 1.95, hd - 1.6, F, { plane: 'xz', bevel: 0.12, icon: false }));
    parts.push(box([0, -0.2, 14.45], [W - 2.5, D - 2.4, 1.8], Wd, { bevel: 0.25 }));
    parts.push(box([0, -0.45, 16.3], [W - 1.6, D - 1.8, 2.2], F, { bevel: 0.9 }));
    var def = { label: 'Dining chair, hourglass back, upholstered seat', name: 'Dining chair, hourglass back, upholstered seat', w: W, d: D, h: H, fit: true,
      shape: 'rect', shadow: shadowOf(0.4, 4), parts: parts, chair: true };
    item('victorian_chair_dining', def);
  })();

  /* ================================================================== oval coffee table, cherry, cabriole legs, 45 x 27.8 x 18.5 */
  (function () {
    var W = 45, D = 27.8, H = 18.5, a = W / 2, b = D / 2, Ch = 'victorian_cherry', CD = 'victorian_cherry_dk', parts = [];
    parts.push(ext(ellipse(a, b, 56), H - 1.1, H, Ch, { plane: 'xy', bevel: 0.4 }));
    parts.push(ext(ellipse(a - 1.6, b - 1.5, 48), H - 4.6, H - 1.05, CD, { plane: 'xy', hole: ellipse(a - 2.6, b - 2.5, 48), bevel: 0.15 }));
    parts.push(box([0, -(b - 1.75), H - 2.85], [13, 0.5, 2.6], Ch, { bevel: 0.12, icon: false }));          /* the drawer front */
    parts.push(ball([0, -(b - 1.4), H - 2.85], [0.5, 0.45, 0.5], 'victorian_brass', { seg: 10, lat: 6, icon: false }));
    parts.push(ext(ellipse(a - 4.8, b - 4.2, 48), 4.4, 5.2, Ch, { plane: 'xy', bevel: 0.2 }));               /* the lower shelf */
    [35, 145, 215, 325].forEach(function (deg) {
      var t = deg * Math.PI / 180, x = (a - 3.1) * Math.cos(t), y = (b - 2.9) * Math.sin(t), ox = Math.cos(t) * 1.4, oy = Math.sin(t) * 1.4;
      cabriole(parts, x, y, H - 1.2, [ox, oy], 0.9, Ch);
    });
    item('victorian_coffee_oval', { label: 'Coffee table, oval, cabriole legs, cherry', name: 'Coffee table, oval, cabriole legs, cherry', w: W, d: D, h: H, fit: true,
      shape: 'rect', shadow: shadowOf(0.45, 5), parts: parts, tops: [[-a + 3, a - 3, -b + 3, b - 3, H]] });
  })();

  /* ================================================================== nightstand, cherry, two drawers, 21.63 x 15.75 x 23.75 */
  (function () {
    var W = 21.63, D = 15.75, H = 23.75, hw = W / 2, hd = D / 2, Ch = 'victorian_cherry', CD = 'victorian_cherry_dk', B = 'victorian_brass_old', parts = [];
    parts.push(box([0, 0, H - 0.5], [W, D, 1.0], Ch, { bevel: 0.35 }));
    parts.push(box([0, 0.1, H - 1.3], [W - 0.9, D - 0.7, 0.6], CD, { bevel: 0.15 }));
    parts.push(box([0, 0.3, (5.6 + H - 1.55) / 2], [W - 1.8, D - 1.2, H - 1.55 - 5.6], Ch, { bevel: 0.2 }));
    [[14.4, 21.4], [6.9, 13.9]].forEach(function (z) {
      parts.push(box([0, -hd + 0.55, (z[0] + z[1]) / 2], [W - 3.0, 0.7, z[1] - z[0]], Ch, { bevel: 0.18 }));
      parts.push(box([0, -hd + 0.25, (z[0] + z[1]) / 2], [W - 5.2, 0.2, z[1] - z[0] - 2.0], CD, { bevel: 0.08, icon: false }));
      var zc = (z[0] + z[1]) / 2;
      [-3.4, 3.4].forEach(function (x) { parts.push(ball([x, -hd + 0.15, zc + 0.6], [0.45, 0.15, 0.45], B, { seg: 8, lat: 4, icon: false })); });
      parts.push(tube([[-3.4, -hd + 0.05, zc + 0.5], [-2.4, -hd - 0.25, zc - 0.6], [0, -hd - 0.35, zc - 0.95], [2.4, -hd - 0.25, zc - 0.6], [3.4, -hd + 0.05, zc + 0.5]], 0.14, B, { icon: false, seg: 6 }));
    });
    /* the shaped apron and four short turned feet */
    var ap = [[-hw + 1.0, 4.4], [hw - 1.0, 4.4], [hw - 1.0, 6.2], [-hw + 1.0, 6.2]];
    parts.push(ext([[-hw + 1, 6.2], [-hw + 1, 4.6], [-6, 4.9], [-3, 4.1], [0, 3.6], [3, 4.1], [6, 4.9], [hw - 1, 4.6], [hw - 1, 6.2]], -hd + 0.4, -hd + 1.4, Ch, { plane: 'xz', bevel: 0.15, icon: false }));
    void ap;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
      parts.push(lathe(q[0] * (hw - 1.5), q[1] * (hd - 1.4), [[0, 0], [0.75, 0], [0.9, 0.5], [0.65, 1.4], [1.1, 2.7], [1.0, 3.9], [1.25, 4.6], [1.25, 6.0], [0, 6.0]], Ch));
    });
    item('victorian_nightstand', { label: 'Nightstand, two drawers, cherry', name: 'Nightstand, two drawers, cherry', w: W, d: D, h: H, fit: true,
      shape: 'rect', shadow: shadowOf(0.45, 4), parts: parts, tops: [[-hw, hw, -hd, hd, H]] });
  })();

  /* ================================================================== tall chest, five drawers, carved, marble top, 43 x 19.5 x 54 */
  (function () {
    var W = 43, D = 19.5, H = 54, hw = W / 2, hd = D / 2, Ch = 'victorian_cherry_dk', CL = 'victorian_cherry', B = 'victorian_brass_old', parts = [];
    parts.push(box([0, 0, H - 0.75], [W, D, 1.5], 'victorian_marble', { bevel: 0.45 }));
    parts.push(box([0, 0.2, H - 2.1], [W - 1.0, D - 0.8, 1.2], Ch, { bevel: 0.3 }));
    parts.push(box([0, 0.35, H - 3.1], [W - 2.2, D - 1.3, 0.9], CL, { bevel: 0.2 }));
    parts.push(box([0, 0.5, (6 + H - 3.5) / 2], [W - 3.6, D - 1.6, H - 3.5 - 6], Ch, { bevel: 0.2 }));
    /* the pilasters at the front corners, with carved capitals */
    [-1, 1].forEach(function (s) {
      var x = s * (hw - 2.5);
      parts.push(box([x, -hd + 1.3, (6 + H - 3.5) / 2], [2.8, 1.6, H - 3.5 - 6], Ch, { bevel: 0.3 }));
      parts.push(box([x, -hd + 0.9, (8 + H - 6) / 2], [1.4, 0.4, H - 14], CL, { bevel: 0.15, icon: false }));
      parts.push(blob([x, -hd + 0.9, H - 5.0], [3.2, 1.6, 2.6], CL, { e: [0.5, 0.6], icon: false }));
      parts.push(blob([x, -hd + 0.9, 7.4], [3.2, 1.6, 2.2], CL, { e: [0.5, 0.6], icon: false }));
    });
    /* five drawers, each with a raised panel and two bail pulls */
    var z0 = 7.0, z1 = H - 4.2, gap = 0.35, hDr = (z1 - z0 - 4 * gap) / 5, k;
    for (k = 0; k < 5; k++) {
      var za = z0 + k * (hDr + gap), zc = za + hDr / 2;
      parts.push(box([0, -hd + 1.05, zc], [W - 8.4, 0.8, hDr], Ch, { bevel: 0.2 }));
      parts.push(box([0, -hd + 0.6, zc], [W - 12, 0.25, hDr - 2.2], CL, { bevel: 0.25, icon: false }));
      [-9.5, 9.5].forEach(function (x) {
        parts.push(blob([x, -hd + 0.5, zc + 0.9], [2.6, 0.2, 1.1], B, { e: [0.5, 0.5], icon: false }));
        parts.push(tube([[x - 1.5, -hd + 0.45, zc + 0.8], [x - 1.0, -hd + 0.1, zc - 0.5], [x, -hd, zc - 0.9], [x + 1.0, -hd + 0.1, zc - 0.5], [x + 1.5, -hd + 0.45, zc + 0.8]], 0.13, B, { icon: false, seg: 6 }));
      });
    }
    /* the plinth, its carved apron and four bun feet */
    parts.push(box([0, 0.1, 4.6], [W - 0.6, D - 0.6, 2.8], Ch, { bevel: 0.3 }));
    var ap = [[-hw + 3, 3.4], [-6, 3.4], [-3.5, 2.2], [0, 1.6], [3.5, 2.2], [6, 3.4], [hw - 3, 3.4], [hw - 3, 4.0], [-hw + 3, 4.0]];
    parts.push(ext(ap, -hd + 0.2, -hd + 1.1, CL, { plane: 'xz', bevel: 0.15, icon: false }));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
      parts.push(lathe(q[0] * (hw - 2.1), q[1] * (hd - 2.0), [[0, 0], [1.2, 0], [1.75, 0.8], [1.85, 1.7], [1.5, 2.6], [1.6, 3.3], [0, 3.3]], Ch));
    });
    item('victorian_chest_tall', { label: 'Chest of drawers, tall, carved, marble top', name: 'Chest of drawers, tall, carved, marble top', w: W, d: D, h: H, fit: true,
      shape: 'rect', shadow: shadowOf(0.5, 5), parts: parts, tops: [[-hw, hw, -hd, hd, H]] });
  })();

  /* ================================================================== armoire: two doors over two drawers, full-width clothes rod, mahogany, 31.5 x 20.79 x 72.05 */
  (function () {
    var W = 31.5, D = 20.79, H = 72.05, hw = W / 2, hd = D / 2, M = 'victorian_mahogany', MD = 'victorian_cherry_dk', B = 'victorian_brass_old', parts = [];
    parts.push(box([0, 0, H - 0.6], [W, D, 1.2], M, { bevel: 0.3 }));                                   /* the top and its cornice */
    parts.push(box([0, 0.2, H - 1.75], [W - 0.8, D - 0.5, 1.1], MD, { bevel: 0.25 }));
    parts.push(box([0, 0.35, (3.2 + H - 2.3) / 2], [W - 1.4, D - 0.9, H - 2.3 - 3.2], M, { bevel: 0.2 }));
    parts.push(box([0, 0.2, 1.6], [W - 0.6, D - 0.6, 3.2], MD, { bevel: 0.2 }));                       /* the kick base */
    parts.push(ext([[-hw + 0.6, 3.2], [-hw + 0.6, 1.9], [-6, 2.2], [-3, 1.5], [0, 1.2], [3, 1.5], [6, 2.2], [hw - 0.6, 1.9], [hw - 0.6, 3.2]], -hd + 0.15, -hd + 0.6, M, { plane: 'xz', bevel: 0.1, icon: false }));
    var yf = -hd + 0.45, z0 = 3.6, dz = 8.6, k;
    for (k = 0; k < 2; k++) {                                                                               /* the two drawers */
      var zc = z0 + k * (dz + 0.3) + dz / 2;
      parts.push(box([0, yf, zc], [W - 2.2, 0.7, dz], M, { bevel: 0.18 }));
      parts.push(box([0, yf - 0.32, zc], [W - 6.0, 0.15, dz - 2.6], MD, { bevel: 0.1, icon: false }));
      [-6.5, 6.5].forEach(function (x) { parts.push(ball([x, yf - 0.55, zc], [0.5, 0.45, 0.5], B, { seg: 10, lat: 6, icon: false })); });
    }
    var dz0 = z0 + 2 * dz + 0.6 + 0.4, dz1 = H - 2.6, dh = dz1 - dz0, dw = (W - 2.2) / 2 - 0.15;      /* the two doors, each with a raised arched panel */
    [-1, 1].forEach(function (s) {
      var xc = s * (dw / 2 + 0.15);
      parts.push(box([xc, yf, dz0 + dh / 2], [dw, 0.75, dh], M, { bevel: 0.2 }));
      var pw = dw - 3.4, pz0 = dz0 + 2.0, pz1 = dz1 - 2.0, pts = [[-pw / 2, pz0], [pw / 2, pz0], [pw / 2, pz1 - 3.0]], i;
      for (i = 0; i <= 12; i++) { var t = i / 12, ang = Math.PI * t; pts.push([pw / 2 * Math.cos(ang), pz1 - 3.0 + 3.0 * Math.sin(ang)]); }
      pts.push([-pw / 2, pz1 - 3.0]);
      parts.push(ext(pts.map(function (q) { return [q[0] + xc, q[1]]; }), yf - 0.55, yf - 0.37, MD, { plane: 'xz', bevel: 0.12, icon: false }));
      parts.push(ball([s * 1.3, yf - 0.62, dz0 + dh * 0.45], [0.48, 0.45, 0.48], B, { seg: 10, lat: 6, icon: false }));
    });
    parts.push(box([0, yf - 0.05, dz0 + dh / 2], [0.25, 0.7, dh], MD, { icon: false }));                 /* the meeting stile */
    item('victorian_armoire', { label: 'Armoire, two doors and two drawers, mahogany', name: 'Armoire, two doors and two drawers, mahogany', w: W, d: D, h: H, fit: true,
      shape: 'rect', shadow: shadowOf(0.5, 5), parts: parts });
  })();

  /* ================================================================== the bed: queen, iron scrollwork, turned cherry posts, 64.5 x 87 x 43.7 */
  (function () {
    var W = 64.5, D = 87, H = 43.7, HF = 31.5, hw = W / 2, hd = D / 2, Ch = 'victorian_cherry', Br = 'victorian_bronze', parts = [], i;
    var px = hw - 1.6, py = hd - 1.6;
    function post(y, h) {
      var k = h / H, prof = [[0, 0], [1.1, 0], [1.25, 0.6], [1.0, 1.2], [1.0, 6], [1.6, 7], [1.6, 15.5], [1.1, 16.4], [1.0, 24], [1.35, 25], [1.0, 26], [1.0, 38.4], [1.4, 39.3], [1.0, 40.1], [0.7, 40.7], [1.1, 41.5], [1.15, 42.4], [0.85, 43.2], [0.3, 43.6], [0, 43.7]];
      prof = prof.map(function (p, j) { return [Math.min(1.6, p[0]), j < 6 ? p[1] : p[1] * k + (1 - k) * 0]; });
      [-1, 1].forEach(function (s) { parts.push(lathe(s * px, y, prof, Ch)); });
    }
    post(py, H); post(-py, HF);
    /* side rails */
    [-1, 1].forEach(function (s) { parts.push(box([s * px, 0, 10.6], [1.1, D - 5.2, 4.6], Br, { bevel: 0.2 })); });
    /* the headboard: a high arch, spindles, a pair of scrolls round a cast rosette */
    var xa = px - 1.0, harc = function (x) { var u = x / xa; return 33.6 + 6.8 * Math.pow(Math.max(0, 1 - u * u), 0.7); }, arcPts = [];
    for (i = 0; i <= 24; i++) { var x = -xa + 2 * xa * i / 24; arcPts.push([x, py, harc(x)]); }
    parts.push(tube(arcPts, 0.55, Br, {}));
    parts.push(tube([[-xa, py, 20.2], [xa, py, 20.2]], 0.45, Br, {}));
    parts.push(tube([[-xa, py, 28.6], [-8.5, py, 28.6]], 0.32, Br, { icon: false }));
    parts.push(tube([[8.5, py, 28.6], [xa, py, 28.6]], 0.32, Br, { icon: false }));
    for (var xs = -27; xs <= 27; xs += 4.5) { if (Math.abs(xs) < 9) continue; parts.push(tube([[xs, py, 20.2], [xs, py, harc(xs)]], 0.26, Br, { icon: false, seg: 6 })); }
    [-1, 1].forEach(function (s) {
      parts.push(scroll(s * 4.4, py, 31.4, 3.6, 1.15, -s, s > 0 ? 180 : 0, Br, 0.3));
      parts.push(scroll(s * 4.4, py, 24.6, 3.0, 1.0, s, s > 0 ? 180 : 0, Br, 0.28));
      parts.push(tube([[s * 8.5, py, 20.2], [s * 8.5, py, harc(8.5)]], 0.3, Br, { icon: false, seg: 6 }));
    });
    parts.push(ball([0, py, 28.2], [1.2, 0.7, 1.2], Br, { seg: 12, lat: 6, icon: false }));
    /* the footboard: a scooped rail, spindles, one scroll pair */
    var fScoop = function (x) { var u = x / xa; return 22.6 + 5.4 * u * u; }, fPts = [];
    for (i = 0; i <= 20; i++) { var xf = -xa + 2 * xa * i / 20; fPts.push([xf, -py, fScoop(xf)]); }
    parts.push(tube(fPts, 0.5, Br, {}));
    parts.push(tube([[-xa, -py, 13.6], [xa, -py, 13.6]], 0.42, Br, {}));
    for (var xs2 = -27; xs2 <= 27; xs2 += 4.5) { if (Math.abs(xs2) < 5) continue; parts.push(tube([[xs2, -py, 13.6], [xs2, -py, fScoop(xs2)]], 0.24, Br, { icon: false, seg: 6 })); }
    [-1, 1].forEach(function (s) { parts.push(scroll(s * 2.6, -py, 18.2, 2.5, 1.0, -s, s > 0 ? 180 : 0, Br, 0.26)); });
    /* the bedding: a 60 x 80 mattress, an ivory coverlet, the sheet turned back, a burgundy throw, pillows */
    var mz0 = 11.8, mz1 = 21.8, my = -0.8;
    parts.push(box([0, 0, mz0 - 0.4], [W - 4.4, D - 6, 0.8], Br, { inner: true, icon: false }));
    parts.push(box([0, my, (mz0 + mz1) / 2], [60, 80, mz1 - mz0], 'victorian_mattress', { bevel: 1.8 }));
    var dv0 = my - 40 - 0.6, dvL = 66;
    parts.push(box([0, dv0 + dvL / 2, mz1 - 4.5], [61.6, dvL, 10.4], 'victorian_duvet', { bevel: 1.2 }));
    parts.push(box([0, dv0 + dvL - 3.2, mz1 + 0.75], [61.8, 6.4, 1.5], 'victorian_sheet', { bevel: 0.7 }));
    parts.push(box([0, dv0 + 9.5, mz1 + 0.95], [62.4, 19, 0.9], 'victorian_throw', { bevel: 0.4 }));
    [-1, 1].forEach(function (s) { parts.push(box([s * 31.0, dv0 + 9.5, mz1 - 3.6], [0.8, 19, 8.6], 'victorian_throw', { bevel: 0.35, icon: false })); });
    [-1, 1].forEach(function (s) { parts.push(blob([s * 14.6, my + 40 - 9.5, mz1 + 3.4], [26, 17, 6.4], 'victorian_pillow', { e: [0.62, 0.42], rx: -10 })); });
    parts.push(blob([0, my + 40 - 15.5, mz1 + 6.4], [19, 5.4, 13.5], 'victorian_gold_damask', { e: [0.45, 0.32], rx: -16 }));
    item('victorian_bed_iron', { label: 'Bed, queen, iron scrollwork, turned posts', name: 'Bed, queen, iron scrollwork, turned posts', w: W, d: D, h: H, fit: true,
      shape: 'rect', shadow: shadowOf(0.5, 6), parts: parts });
  })();

  /* ================================================================== lamps */
  (function () {
    var B = 'victorian_brass', Bo = 'victorian_brass_old', S = 'victorian_silk', parts = [];
    parts.push(lathe(0, 0, [[0, 0], [3.0, 0], [3.0, 0.8], [2.2, 1.4], [1.2, 2.2], [1.0, 3.2], [2.6, 5.0], [3.6, 8.0], [3.6, 10.5], [2.6, 13.0], [1.1, 14.5], [0.9, 15.5], [1.4, 16.2], [0.6, 17.0], [0, 17.0]], B, { smooth: true }));
    [-1, 1].forEach(function (s) { parts.push(tube([[s * 2.9, 0, 11.4], [s * 4.1, 0, 10.6], [s * 4.0, 0, 8.6], [s * 3.4, 0, 8.4]], 0.22, Bo, { icon: false, seg: 6 })); });   /* the urn's handles */
    parts.push(cyl(0, 0, 16.8, 21.9, 0.24, Bo, { icon: false }));
    parts.push(cyl(0, 0, 21.4, 24.8, 1.25, 'victorian_glow', { glow: true, icon: false }));
    parts.push(lathe(0, 0, [[7.5, 19.5], [7.2, 20.6], [6.3, 23.0], [5.4, 26.0], [4.7, 28.6], [4.5, 29.5], [4.35, 29.5], [4.55, 28.6], [5.25, 26.0], [6.15, 23.0], [7.05, 20.6], [7.35, 19.5]], S, { smooth: true }));
    parts.push(tube(ellipse(7.48, 7.48, 40).map(function (p) { return [p[0], p[1], 19.55]; }).concat([[7.48, 0, 19.55]]), 0.12, 'victorian_gold_damask', { icon: false, seg: 5 }));
    parts.push(cyl(0, 0, 29.4, 29.85, 0.35, Bo, { icon: false }));
    parts.push(ball([0, 0, 30.1], [0.42, 0.42, 0.4], B, { seg: 10, lat: 6, icon: false }));
    item('victorian_lamp_table', { label: 'Table lamp, brass urn, bell shade', name: 'Table lamp, brass urn, bell shade', w: 15, d: 15, h: 30.5, fit: true,
      shape: 'circle', shadow: shadowOf(0.3, 2), parts: parts, sits: true });
  })();
  (function () {
    var B = 'victorian_brass', Bo = 'victorian_brass_old', S = 'victorian_linen', parts = [];
    parts.push(lathe(0, 0, [[0, 0], [5.4, 0], [5.4, 0.6], [4.6, 1.3], [2.4, 2.1], [1.2, 2.8], [1.0, 3.6], [0, 3.6]], Bo, { smooth: true }));
    parts.push(cyl(0, 0, 3.4, 52.5, 0.42, B, {}));
    [14, 30, 44].forEach(function (z) { parts.push(lathe(0, 0, [[0, z - 0.6], [0.78, z - 0.4], [0.85, z], [0.78, z + 0.4], [0, z + 0.6]], Bo, { icon: false })); });
    parts.push(box([0, 0, 48.6], [1.6, 1.2, 1.6], Bo, { bevel: 0.3, icon: false }));      /* the swing knuckle */
    parts.push(cyl(0, 0, 52.5, 56.2, 1.3, 'victorian_glow', { glow: true, icon: false }));
    parts.push(lathe(0, 0, [[7.0, 49.5], [6.85, 50.6], [6.0, 53.4], [5.2, 56.4], [4.7, 59.0], [4.6, 60.0], [4.45, 60.0], [4.55, 59.0], [5.05, 56.4], [5.85, 53.4], [6.7, 50.6], [6.85, 49.5]], S, { smooth: true }));
    parts.push(cyl(0, 0, 59.9, 61.3, 0.16, Bo, { icon: false }));
    parts.push(ball([0, 0, 61.5], [0.5, 0.5, 0.5], B, { seg: 10, lat: 6, icon: false }));
    item('victorian_lamp_floor', { label: 'Floor lamp, antique brass, bell shade', name: 'Floor lamp, antique brass, bell shade', w: 14, d: 14, h: 62, fit: true,
      shape: 'circle', shadow: shadowOf(0.35, 3), parts: parts });
  })();

  /* ================================================================== wall pieces: the gilt arched mirror and two gilt-framed paintings */
  (function () {
    var W = 30, H = 40, D = 1.2, hw = W / 2, G = 'victorian_gilt', GD = 'victorian_gilt_dk', parts = [];
    function arch(hx, z0, zs, rz, n) {               /* a rectangle from z0 to zs with an elliptic arch above it */
      var pts = [[-hx, z0], [hx, z0]], i;
      for (i = 0; i <= n; i++) { var t = Math.PI * i / n; pts.push([hx * Math.cos(t), zs + rz * Math.sin(t)]); }
      return pts;
    }
    var outer = arch(hw, 0, 30, 10, 32), inner = arch(hw - 2.7, 2.7, 30, 7.4, 32);
    parts.push(ext(outer, -D / 2, D / 2, G, { plane: 'xz', hole: inner, bevel: 0.25 }));
    parts.push(ext(inner, -0.05, 0.35, 'victorian_mirror', { plane: 'xz' }));
    /* the beads round the inner and outer edges, and the baroque ornament: a crest, scrolls at the corners */
    var inB = arch(hw - 2.55, 2.55, 30, 7.55, 32), outB = arch(hw - 0.25, 0.25, 30, 9.75, 32);
    parts.push(ring(inB.map(function (p) { return [p[0], -D / 2 - 0.02, p[1]]; }), 0.32, GD, { icon: false, seg: 6 }));
    parts.push(ring(outB.map(function (p) { return [p[0], -D / 2 + 0.1, p[1]]; }), 0.3, G, { icon: false, seg: 6 }));
    parts.push(blob([0, -D / 2 - 0.1, 38.0], [6.5, 0.9, 3.6], G, { e: [0.5, 0.55], icon: false }));
    parts.push(ball([0, -D / 2 - 0.35, 38.4], [1.1, 0.5, 1.1], GD, { seg: 10, lat: 5, icon: false }));
    [-1, 1].forEach(function (s) {
      parts.push(blob([s * (hw - 1.8), -D / 2 - 0.1, 1.9], [3.4, 0.8, 3.4], G, { e: [0.5, 0.5], icon: false }));
      parts.push(scroll(s * (hw - 4.6), -D / 2 - 0.18, 1.5, 1.3, 1.0, s, 90, GD, 0.2));
      parts.push(blob([s * 9.5, -D / 2 - 0.1, 36.0], [4.6, 0.7, 1.8], G, { e: [0.5, 0.55], rz: 0, icon: false }));
    });
    item('victorian_mirror_arched', { label: 'Mirror, arched, ornate gilt frame', name: 'Mirror, arched, ornate gilt frame', w: W, d: D, h: H, fit: true,
      shape: 'rect', flat: true, decor: true, shadow: shadowOf(0, 1), parts: parts });
  })();
  var ART = {};
  function painting(id, label, W, H, D, bar, pic) {
    var hw = W / 2, hd = D / 2, G = 'victorian_gilt', GD = 'victorian_gilt_dk', parts = [], yf = -hd + 0.55;
    parts.push(box([0, -hd + bar * 0.0 + D / 2, H - bar / 2], [W, D, bar], G, { bevel: 0.25 }));
    parts.push(box([0, 0, bar / 2], [W, D, bar], G, { bevel: 0.25 }));
    parts.push(box([-hw + bar / 2, 0, H / 2], [bar, D, H - 2 * bar + 0.02], G, { bevel: 0.25 }));
    parts.push(box([hw - bar / 2, 0, H / 2], [bar, D, H - 2 * bar + 0.02], G, { bevel: 0.25 }));
    var ib = [[-hw + bar, -hd + 0.3, bar], [hw - bar, -hd + 0.3, bar], [hw - bar, -hd + 0.3, H - bar], [-hw + bar, -hd + 0.3, H - bar]];
    parts.push(ring(ib, 0.26, GD, { icon: false, seg: 6 }));
    var ob = [[-hw + 0.35, -hd + 0.3, 0.35], [hw - 0.35, -hd + 0.3, 0.35], [hw - 0.35, -hd + 0.3, H - 0.35], [-hw + 0.35, -hd + 0.3, H - 0.35]];
    parts.push(ring(ob, 0.22, G, { icon: false, seg: 6 }));
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
      parts.push(blob([q[0] * (hw - bar / 2), -hd + 0.3, H / 2 + q[1] * (H / 2 - bar / 2)], [bar * 0.95, 0.5, bar * 0.95], GD, { e: [0.5, 0.5], icon: false }));
    });
    parts.push(box([0, yf + 0.05, H / 2], [W - 2 * bar + 0.02, 0.1, H - 2 * bar + 0.02], pic, { icon: false }));
    parts.push(box([0, hd - 0.15, H / 2], [W - 0.4, 0.3, H - 0.4], 'victorian_canvas_back', { icon: false }));
    ART[pic] = { fw: W - 2 * bar, fh: H - 2 * bar, yf: yf, z0: bar };
    item(id, { label: label, name: label, w: W, d: D, h: H, shape: 'rect', flat: true, decor: true, shadow: shadowOf(0, 1), parts: parts });
  }
  painting('victorian_art_landscape', 'Painting, pastoral landscape, gilt frame', 33, 23, 2, 1.6, 'victorian_art_land');
  painting('victorian_art_still_life', 'Painting, flowers in a vase, gilt frame', 24, 18, 1.62, 1.35, 'victorian_art_still');

  /* ================================================================== rugs: Persian pattern, 5 ft 3 x 7 ft 7 and 3 ft 11 x 5 ft 7 */
  var RUG = { victorian_rug_lg: { w: 91, d: 63 }, victorian_rug_sm: { w: 67, d: 47 } };
  item('victorian_rug_persian_lg', { label: 'Rug, Persian pattern, red', name: 'Rug, Persian pattern, red', w: 91, d: 63, h: 0.35, shape: 'rect', flat: true, shadow: shadowOf(0, 1),
    parts: [box([0, 0, 0.175], [91, 63, 0.35], 'victorian_rug_lg', { bevel: 0.1 })] });
  item('victorian_rug_persian_sm', { label: 'Rug, Persian pattern, red, small', name: 'Rug, Persian pattern, red, small', w: 67, d: 47, h: 0.35, shape: 'rect', flat: true, shadow: shadowOf(0, 1),
    parts: [box([0, 0, 0.175], [67, 47, 0.35], 'victorian_rug_sm', { bevel: 0.1 })] });

  /* ================================================================== plants: a fern on a scroll iron stand, a parlour palm */
  (function () {
    var I = 'victorian_iron', parts = [], a = 4.7, b = 5.6, i;
    function oval(rx, ry, z, n) { return ellipse(rx, ry, n || 28).map(function (p) { return [p[0], p[1], z]; }); }
    parts.push(ring(oval(a, b, 29.65), 0.3, I, {}));
    parts.push(ring(oval(3.3, 3.95, 26.2), 0.26, I, {}));
    parts.push(ext(ellipse(3.35, 4.0, 28), 25.95, 26.2, I, { plane: 'xy', icon: false }));
    parts.push(ring(oval(3.1, 3.7, 9.5), 0.24, I, { icon: false }));
    [90, 210, 330].forEach(function (deg) {
      var t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
      parts.push(tube([[a * c, b * s, 29.6], [3.4 * c, 4.0 * s, 26.2], [2.9 * c, 3.5 * s, 18], [3.1 * c, 3.7 * s, 9.5], [3.9 * c, 4.7 * s, 3.5], [4.6 * c, 5.5 * s, 0.6]], 0.3, I, { fillet: 1.5 }));
      parts.push(ball([4.6 * c, 5.5 * s, 0.45], [0.6, 0.6, 0.45], I, { seg: 8, lat: 4, icon: false }));
      /* a C-scroll between the two top rings and one at the knee */
      var t2 = (deg + 60) * Math.PI / 180, c2 = Math.cos(t2), s2 = Math.sin(t2), sp = [];
      for (i = 0; i <= 14; i++) { var u = i / 14, ang = Math.PI * 1.6 * u, rr = 1.7 * (1 - 0.5 * u); sp.push([(4.0 + rr * Math.cos(ang) * 0.4) * c2, (4.8 + rr * Math.cos(ang) * 0.4) * s2, 27.9 + rr * Math.sin(ang) * 0.95]); }
      parts.push(tube(sp, 0.16, I, { icon: false, seg: 5 }));
      var sp2 = [];
      for (i = 0; i <= 16; i++) { var v = i / 16, an = Math.PI * 1.8 * v, r2 = 2.2 * (1 - 0.55 * v); sp2.push([(3.1 + 0.35 * r2 * Math.cos(an)) * c, (3.7 + 0.35 * r2 * Math.cos(an)) * s, 13.0 + r2 * Math.sin(an) * 1.2]); }
      parts.push(tube(sp2, 0.15, I, { icon: false, seg: 5 }));
    });
    item('victorian_plant_stand', { label: 'Plant stand, scroll iron', name: 'Plant stand, scroll iron', w: 10, d: 11.85, h: 30, fit: true,
      shape: 'rect', shadow: shadowOf(0.3, 2), parts: parts, tops: [[-3.3, 3.3, -3.9, 3.9, 26.2]] });
  })();
  /* one leaf segment as a flattened blob: from p0, heading `hd` (degrees from +x), rising `el` degrees, length L, width w */
  function leaf(parts, p0, hd, el, L, w, mat, o) {
    var h = hd * Math.PI / 180, e = el * Math.PI / 180, d = [Math.cos(h) * Math.cos(e), Math.sin(h) * Math.cos(e), Math.sin(e)];
    parts.push(blob([p0[0] + d[0] * L / 2, p0[1] + d[1] * L / 2, p0[2] + d[2] * L / 2], [w, L, Math.max(0.12, w * 0.12)], mat, opt({ e: [0.5, 0.7], rx: el, rz: hd - 90, icon: false }, o)));
    return [p0[0] + d[0] * L, p0[1] + d[1] * L, p0[2] + d[2] * L];
  }
  (function () {                                    /* a Boston fern in its planter, 14 W x 20 H */
    var parts = [], k;
    parts.push(lathe(0, 0, [[0, 0], [3.3, 0], [3.6, 0.5], [4.4, 4.6], [4.8, 5.6], [4.9, 6.2], [4.5, 6.4], [0, 6.4]], 'victorian_pot_brown', { smooth: true }));
    parts.push(cyl(0, 0, 6.0, 6.3, 4.3, 'victorian_soil', { icon: false }));
    for (k = 0; k < 30; k++) {
      var hdg = k * 137.508, inner = k % 3, L1 = 4.6 + inner * 0.9, L2 = 4.4 + ((k * 7) % 5) * 0.5, L3 = 2.6 + (k % 4) * 0.4;
      var el1 = 64 - inner * 9 - (k % 5) * 2, p = [Math.cos(hdg * Math.PI / 180) * 0.8, Math.sin(hdg * Math.PI / 180) * 0.8, 6.2];
      var mat = k % 2 ? 'victorian_leaf' : 'victorian_leaf_lt';
      p = leaf(parts, p, hdg, el1, L1, 1.9, mat);
      p = leaf(parts, p, hdg, el1 - 52, L2, 2.2, mat);
      leaf(parts, p, hdg, el1 - 100, L3, 1.5, mat);
    }
    item('victorian_fern', { label: 'Fern in a planter', name: 'Fern in a planter', w: 14, d: 14, h: 20, fit: true, shape: 'circle', flat: false, shadow: shadowOf(0.25, 2), parts: parts, sits: true });
  })();
  (function () {                                    /* a parlour palm, 4 ft, in its 6.75 in pot */
    var parts = [], f;
    parts.push(lathe(0, 0, [[0, 0], [2.8, 0], [3.0, 0.4], [3.375, 5.6], [3.375, 6.0], [0, 6.0]], 'victorian_pot_black', {}));
    parts.push(cyl(0, 0, 5.4, 5.8, 3.1, 'victorian_soil', { icon: false }));
    var canes = [[0.6, 0.2, 31, 10], [-0.7, 0.5, 38, 140], [0.1, -0.8, 44, 255], [-0.3, -0.2, 26, 320]];
    canes.forEach(function (cn, ci) {
      var top = [cn[0] * 3.2, cn[1] * 3.2, cn[2]];
      parts.push(tube([[cn[0], cn[1], 5.6], [cn[0] * 2, cn[1] * 2, cn[2] * 0.6], top], 0.22, 'victorian_cane_stem', { icon: false, seg: 6 }));
      for (f = 0; f < 4; f++) {
        var hdg = cn[3] + f * 90 + ci * 17, h = hdg * Math.PI / 180, el = 38 - f * 6, p = top.slice(), seg, L = 2.6;
        for (seg = 0; seg < 7; seg++) {
          var e = (el - seg * 13) * Math.PI / 180, d = [Math.cos(h) * Math.cos(e), Math.sin(h) * Math.cos(e), Math.sin(e)];
          var q = [p[0] + d[0] * L, p[1] + d[1] * L, p[2] + d[2] * L];
          parts.push(tube([p, q], 0.08, 'victorian_cane_stem', { icon: false, seg: 4 }));
          var ll = 6.2 - Math.abs(seg - 2.5) * 0.9;
          [-1, 1].forEach(function (s) { leaf(parts, q, hdg + s * 62, el - seg * 13 - 28, ll, 0.75, ci % 2 ? 'victorian_leaf' : 'victorian_leaf_lt', { seg: 8, lat: 4 }); });
          p = q;
        }
      }
    });
    item('victorian_palm_parlor', { label: 'Parlour palm in a pot', name: 'Parlour palm in a pot', w: 27, d: 27, h: 48, fit: true, shape: 'circle', shadow: shadowOf(0.25, 3), parts: parts });
  })();

  /* ================================================================== the pictures, drawn on canvases */
  function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function oval(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), (rot || 0) * Math.PI / 180, 0, Math.PI * 2); }
  /* a Persian rug, drawn with its long side up the canvas (canvas x = the rug's depth, canvas y = its width) */
  function drawRug(Wpx, Hpx, seed) {
    var cv = canvas(Wpx, Hpx), g = cv.getContext('2d');
    if (!g) return null;
    var r = rnd(seed), RED = '#7c1a1c', RED2 = '#9a2a24', NAVY = '#1e2a4a', IVORY = '#e6d8b8', GOLD = '#c4973f', ROSE = '#b8574a', GREEN = '#4d5f3a', BROWN = '#3a2418';
    var S = Wpx / 63;                                              /* pixels to the inch (the small rug draws its motifs a little smaller) */
    g.fillStyle = NAVY; g.fillRect(0, 0, Wpx, Hpx);
    var b1 = 7.2 * S, b2 = 9.0 * S;                                /* the main border, the guard stripes */
    function frame(inset, col, wd) { g.strokeStyle = col; g.lineWidth = wd; g.strokeRect(inset, inset, Wpx - 2 * inset, Hpx - 2 * inset); }
    frame(0.9 * S, IVORY, 0.5 * S); frame(1.7 * S, RED2, 0.9 * S);
    /* the border's rosettes and vine */
    function rosette(x, y, R, c1, c2) {
      var k; g.fillStyle = c1;
      for (k = 0; k < 8; k++) { var t = k * Math.PI / 4; oval(g, x + Math.cos(t) * R * 0.55, y + Math.sin(t) * R * 0.55, R * 0.42, R * 0.2, k * 45); g.fill(); }
      g.fillStyle = c2; oval(g, x, y, R * 0.34, R * 0.34); g.fill();
      g.fillStyle = c1; oval(g, x, y, R * 0.14, R * 0.14); g.fill();
    }
    var bm = (2.6 * S + b1) / 2 + 0.8 * S, step = 6.0 * S, x, y;
    g.strokeStyle = GOLD; g.lineWidth = 0.35 * S;
    function vine(x0, y0, x1, y1) { var L = Math.hypot(x1 - x0, y1 - y0), n = Math.round(L / step), i; g.beginPath(); for (i = 0; i <= n * 4; i++) { var f = i / (n * 4), px = x0 + (x1 - x0) * f, py = y0 + (y1 - y0) * f, w = Math.sin(f * n * Math.PI * 2) * 1.1 * S; if (x0 === x1) px += w; else py += w; if (!i) g.moveTo(px, py); else g.lineTo(px, py); } g.stroke(); return n; }
    var nx = vine(bm, bm, Wpx - bm, bm); vine(bm, Hpx - bm, Wpx - bm, Hpx - bm); var ny = vine(bm, bm, bm, Hpx - bm); vine(Wpx - bm, bm, Wpx - bm, Hpx - bm);
    for (var i = 0; i <= nx; i++) { x = bm + (Wpx - 2 * bm) * i / nx; rosette(x, bm, 2.3 * S, i % 2 ? ROSE : RED2, IVORY); rosette(x, Hpx - bm, 2.3 * S, i % 2 ? ROSE : RED2, IVORY); }
    for (i = 1; i < ny; i++) { y = bm + (Hpx - 2 * bm) * i / ny; rosette(bm, y, 2.3 * S, i % 2 ? ROSE : RED2, IVORY); rosette(Wpx - bm, y, 2.3 * S, i % 2 ? ROSE : RED2, IVORY); }
    frame(b1, IVORY, 0.45 * S); frame(b1 + 0.6 * S, GOLD, 0.35 * S);
    /* the field */
    var fx = b2, fy = b2, fw = Wpx - 2 * b2, fh = Hpx - 2 * b2, cx = Wpx / 2, cy = Hpx / 2;
    g.fillStyle = RED; g.fillRect(fx, fy, fw, fh);
    g.save(); g.beginPath(); g.rect(fx, fy, fw, fh); g.clip();
    /* the all-over flowers and leaves */
    var gs = 4.2 * S;
    for (y = fy + gs / 2; y < fy + fh; y += gs) for (x = fx + gs / 2 + ((Math.round((y - fy) / gs) % 2) * gs / 2); x < fx + fw; x += gs) {
      var t = r();
      if (t < 0.45) { g.fillStyle = t < 0.2 ? GOLD : IVORY; oval(g, x, y, 0.45 * S, 0.45 * S); g.fill(); }
      else if (t < 0.75) { g.fillStyle = NAVY; oval(g, x, y, 0.9 * S, 0.35 * S, r() * 180); g.fill(); }
      else { g.fillStyle = GREEN; oval(g, x, y, 0.8 * S, 0.3 * S, 45 + r() * 90); g.fill(); g.fillStyle = ROSE; oval(g, x + 0.4 * S, y, 0.35 * S, 0.35 * S); g.fill(); }
    }
    /* the corner spandrels */
    [[fx, fy, 1, 1], [fx + fw, fy, -1, 1], [fx, fy + fh, 1, -1], [fx + fw, fy + fh, -1, -1]].forEach(function (c) {
      var R1 = fw * 0.2, R2 = R1 * 0.8;
      g.fillStyle = NAVY; g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(c[0] + c[2] * R1, c[1]); g.quadraticCurveTo(c[0] + c[2] * R1 * 0.55, c[1] + c[3] * R1 * 0.55, c[0], c[1] + c[3] * R1 * 1.25); g.closePath(); g.fill();
      g.strokeStyle = IVORY; g.lineWidth = 0.35 * S; g.stroke();
      g.fillStyle = GOLD; g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(c[0] + c[2] * R2 * 0.5, c[1]); g.quadraticCurveTo(c[0] + c[2] * R2 * 0.3, c[1] + c[3] * R2 * 0.3, c[0], c[1] + c[3] * R2 * 0.62); g.closePath(); g.fill();
      rosette(c[0] + c[2] * R1 * 0.35, c[1] + c[3] * R1 * 0.4, 1.7 * S, ROSE, IVORY);
    });
    /* the central medallion: a lobed lozenge, layered, with pendants up and down the long way */
    function lozenge(rx, ry, lobes, col, edge) {
      g.beginPath();
      for (var k = 0; k <= 96; k++) {
        var a = k / 96 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), base = 1 / (Math.abs(c) + Math.abs(s)), m = base * (1 + 0.07 * Math.cos(a * lobes));
        var px = cx + c * rx * m, py = cy + s * ry * m; if (!k) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fillStyle = col; g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = 0.4 * S; g.stroke(); }
    }
    var mrx = fw * 0.42, mry = fh * 0.3;
    [-1, 1].forEach(function (s) {                                   /* the pendants */
      g.fillStyle = NAVY; oval(g, cx, cy + s * (mry + 3.4 * S), 3.0 * S, 2.4 * S); g.fill(); g.strokeStyle = IVORY; g.lineWidth = 0.35 * S; g.stroke();
      g.fillStyle = GOLD; oval(g, cx, cy + s * (mry + 3.4 * S), 1.2 * S, 1.0 * S); g.fill();
    });
    lozenge(mrx, mry, 16, NAVY, IVORY);
    lozenge(mrx * 0.8, mry * 0.8, 12, IVORY);
    lozenge(mrx * 0.72, mry * 0.72, 12, RED2, GOLD);
    lozenge(mrx * 0.46, mry * 0.46, 8, NAVY, IVORY);
    rosette(cx, cy, 3.6 * S, GOLD, RED2);
    for (i = 0; i < 8; i++) { var ta = i * Math.PI / 4; rosette(cx + Math.cos(ta) * mrx * 0.6, cy + Math.sin(ta) * mry * 0.6, 1.5 * S, i % 2 ? IVORY : GOLD, NAVY); }
    g.restore();
    /* the pile: a fine speckle, and a little wear along the middle */
    for (i = 0; i < Wpx * Hpx / 9; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,240,215,0.06)' : 'rgba(20,8,6,0.09)'; g.fillRect(r() * Wpx, r() * Hpx, 1.4, 1.4); }
    var wear = g.createRadialGradient(cx, cy, 0, cx, cy, Hpx * 0.5); wear.addColorStop(0, 'rgba(235,215,190,0.07)'); wear.addColorStop(1, 'rgba(235,215,190,0)');
    g.fillStyle = wear; g.fillRect(0, 0, Wpx, Hpx);
    void BROWN;
    return cv;
  }
  /* oil-paint mottle and an aged varnish over a picture */
  function varnish(g, w, h, seed, warm) {
    var r = rnd(seed), i, gr;
    for (i = 0; i < 160; i++) {
      var x = r() * w, y = r() * h, rad = (0.03 + r() * 0.08) * w;
      gr = g.createRadialGradient(x, y, 0, x, y, rad);
      var a = 0.03 + r() * 0.05, light = r() > 0.5;
      gr.addColorStop(0, light ? 'rgba(255,240,200,' + a + ')' : 'rgba(40,25,10,' + a + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.fillStyle = 'rgba(150,110,40,' + warm + ')'; g.fillRect(0, 0, w, h);
    var v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(25,15,5,0.42)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
    for (i = 0; i < w * h / 40; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,245,220,0.05)' : 'rgba(30,20,10,0.06)'; g.fillRect(r() * w, r() * h, 1.3, 1.3); }
  }
  /* the pastoral landscape: a river under a big sky, trees, distant hills, cattle at the water */
  function drawLandscape() {
    var w = 900, h = 600, cv = canvas(w, h), g = cv.getContext('2d');
    if (!g) return null;
    var r = rnd(1871), i, x, y;
    var sky = g.createLinearGradient(0, 0, 0, h * 0.62); sky.addColorStop(0, '#6f8ea6'); sky.addColorStop(0.55, '#b9c3b8'); sky.addColorStop(1, '#e9d9b0');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (i = 0; i < 26; i++) {                                         /* clouds */
      x = r() * w; y = h * (0.06 + r() * 0.3); var cr = 30 + r() * 70;
      var cg = g.createRadialGradient(x, y, 0, x, y, cr); cg.addColorStop(0, 'rgba(250,244,228,0.55)'); cg.addColorStop(1, 'rgba(250,244,228,0)');
      g.fillStyle = cg; oval(g, x, y, cr * 1.8, cr * 0.7); g.fill();
    }
    g.fillStyle = '#7d8f8a'; g.beginPath(); g.moveTo(0, h * 0.6);                /* far hills */
    for (x = 0; x <= w; x += 20) g.lineTo(x, h * 0.55 - Math.sin(x / 140) * 18 - Math.sin(x / 47) * 6);
    g.lineTo(w, h * 0.65); g.lineTo(0, h * 0.65); g.fill();
    g.fillStyle = '#5c6d4a'; g.beginPath(); g.moveTo(0, h * 0.64);
    for (x = 0; x <= w; x += 20) g.lineTo(x, h * 0.6 - Math.sin(x / 90 + 1) * 10);
    g.lineTo(w, h); g.lineTo(0, h); g.fill();
    var mead = g.createLinearGradient(0, h * 0.62, 0, h); mead.addColorStop(0, '#8a8a4c'); mead.addColorStop(1, '#4e4a26');
    g.fillStyle = mead; g.fillRect(0, h * 0.64, w, h * 0.36);
    /* the river, winding to the front */
    g.fillStyle = '#c9c6a8'; g.beginPath(); g.moveTo(w * 0.42, h * 0.63);
    g.bezierCurveTo(w * 0.52, h * 0.7, w * 0.3, h * 0.78, w * 0.46, h); g.lineTo(w * 0.78, h); g.bezierCurveTo(w * 0.56, h * 0.82, w * 0.66, h * 0.7, w * 0.48, h * 0.63); g.fill();
    g.fillStyle = 'rgba(120,140,150,0.35)'; g.fillRect(w * 0.4, h * 0.63, w * 0.4, 3);
    /* the trees: dark clumps on the left, a group on the right bank */
    function clump(cx, cy, s, col) { for (var k = 0; k < 18; k++) { g.fillStyle = k % 3 ? col : '#2c3a22'; oval(g, cx + (r() - 0.5) * s, cy - r() * s * 1.1, s * (0.25 + r() * 0.25), s * (0.22 + r() * 0.2)); g.fill(); } g.fillStyle = '#3a2a1c'; g.fillRect(cx - s * 0.04, cy - s * 0.1, s * 0.08, s * 0.35); }
    clump(w * 0.12, h * 0.66, 190, '#3c4c2c'); clump(w * 0.27, h * 0.67, 120, '#46553a'); clump(w * 0.83, h * 0.64, 140, '#4a5a38'); clump(w * 0.95, h * 0.66, 110, '#3a4a2c');
    /* cattle at the water's edge */
    [[0.6, 0.74], [0.64, 0.76], [0.34, 0.8]].forEach(function (c, k) { g.fillStyle = k === 1 ? '#e8dcc0' : '#5a3a24'; oval(g, w * c[0], h * c[1], 14, 7); g.fill(); g.fillRect(w * c[0] - 10, h * c[1], 3, 9); g.fillRect(w * c[0] + 7, h * c[1], 3, 9); oval(g, w * c[0] + 14, h * c[1] - 3, 5, 4); g.fill(); });
    for (i = 0; i < 1400; i++) { g.fillStyle = r() > 0.5 ? 'rgba(200,190,110,0.12)' : 'rgba(40,40,20,0.12)'; g.fillRect(r() * w, h * 0.66 + r() * h * 0.34, 3, 1.5); }
    varnish(g, w, h, 33, 0.1);
    return cv;
  }
  /* the still life: flowers in a blue-and-white vase on a ledge, a dark ground */
  function drawStill() {
    var w = 800, h = 600, cv = canvas(w, h), g = cv.getContext('2d');
    if (!g) return null;
    var r = rnd(1889), i;
    var bg = g.createRadialGradient(w * 0.45, h * 0.35, 20, w * 0.5, h * 0.5, w * 0.7); bg.addColorStop(0, '#5a4630'); bg.addColorStop(1, '#1c140d');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a2a1a'; g.fillRect(0, h * 0.78, w, h * 0.22); g.fillStyle = '#5a412a'; g.fillRect(0, h * 0.78, w, 6);
    /* the vase */
    var vx = w * 0.5, vy = h * 0.78;
    g.fillStyle = '#d9dcd6'; g.beginPath(); g.moveTo(vx - 40, vy); g.bezierCurveTo(vx - 95, vy - 70, vx - 70, vy - 150, vx - 28, vy - 175); g.lineTo(vx + 28, vy - 175); g.bezierCurveTo(vx + 70, vy - 150, vx + 95, vy - 70, vx + 40, vy); g.closePath(); g.fill();
    g.strokeStyle = '#2f4f86'; g.lineWidth = 5; for (i = 0; i < 5; i++) { g.beginPath(); g.arc(vx + (i - 2) * 22, vy - 90 + (i % 2) * 18, 14, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.35)'; oval(g, vx - 35, vy - 105, 8, 40, 10); g.fill();
    /* leaves, then the flowers: roses, peonies, a few white blooms */
    for (i = 0; i < 40; i++) { var a = -Math.PI * (0.05 + r() * 0.9), d = 80 + r() * 150; g.fillStyle = i % 2 ? '#2f4a24' : '#46602e'; oval(g, vx + Math.cos(a) * d * 1.2, vy - 180 + Math.sin(a) * d * 0.9, 26, 9, a * 57 + 90); g.fill(); }
    function bloom(x, y, R, c1, c2) { for (var k = 0; k < 14; k++) { var t = r() * Math.PI * 2, d = r() * R * 0.6; g.fillStyle = k % 3 ? c1 : c2; oval(g, x + Math.cos(t) * d, y + Math.sin(t) * d, R * 0.5, R * 0.38, t * 57); g.fill(); } g.fillStyle = c2; oval(g, x, y, R * 0.25, R * 0.22); g.fill(); }
    var cols = [['#c24a55', '#7e1f2c'], ['#e7b8b0', '#b86a6a'], ['#efe6d4', '#c8b79a'], ['#d9895a', '#9a4a2a'], ['#b3343f', '#6a1420']];
    for (i = 0; i < 17; i++) { var aa = -Math.PI * (0.1 + r() * 0.8), dd = 40 + r() * 120, c = cols[i % cols.length]; bloom(vx + Math.cos(aa) * dd * 1.25, vy - 200 + Math.sin(aa) * dd * 0.95, 26 + r() * 16, c[0], c[1]); }
    g.fillStyle = '#c24a55'; oval(g, vx + 150, vy - 8, 18, 9, 20); g.fill();                  /* a fallen petal and a rose on the ledge */
    bloom(vx - 170, vy - 14, 22, '#e7b8b0', '#b86a6a');
    varnish(g, w, h, 77, 0.08);
    return cv;
  }
  /* the floral cover of The Marcos' wingback: roses and leaves on cream, one 9 in repeat */
  function drawFloral() {
    var n = 288, cv = canvas(n, n), g = cv.getContext('2d');
    if (!g) return null;
    var r = rnd(1860), i;
    g.fillStyle = '#e6dac2'; g.fillRect(0, 0, n, n);
    function at(fn) { [-n, 0, n].forEach(function (ox) { [-n, 0, n].forEach(function (oy) { g.save(); g.translate(ox, oy); fn(); g.restore(); }); }); }   /* drawn wrapped, so the repeat is seamless */
    var spots = [[0.25, 0.3, 1], [0.75, 0.75, 1], [0.72, 0.22, 0.6], [0.22, 0.78, 0.65]];
    spots.forEach(function (sp, k) {
      var x = sp[0] * n, y = sp[1] * n, s = sp[2];
      at(function () {
        for (i = 0; i < 7; i++) { var a = r() * Math.PI * 2, d = (18 + r() * 22) * s; g.fillStyle = i % 2 ? '#5f7348' : '#7d8c5a'; oval(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 13 * s, 5 * s, a * 57); g.fill(); }
        var c1 = k % 2 ? '#b8505a' : '#c97a76', c2 = k % 2 ? '#7c2632' : '#9a4a4c';
        for (i = 0; i < 9; i++) { var t = i / 9 * Math.PI * 2; g.fillStyle = i % 2 ? c1 : c2; oval(g, x + Math.cos(t) * 9 * s, y + Math.sin(t) * 9 * s, 10 * s, 7 * s, t * 57); g.fill(); }
        g.fillStyle = c2; oval(g, x, y, 6 * s, 6 * s); g.fill(); g.fillStyle = '#e8c6a0'; oval(g, x - 2 * s, y - 2 * s, 2 * s, 2 * s); g.fill();
      });
    });
    for (i = 0; i < 40; i++) { var px = r() * n, py = r() * n; at(function () { g.fillStyle = 'rgba(160,140,90,0.5)'; oval(g, px, py, 1.6, 1.6); g.fill(); }); }
    for (i = 0; i < n * n / 30; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(60,40,20,0.05)'; g.fillRect(r() * n, r() * n, 1.2, 1.2); }
    return cv;
  }

  /* hand the pictures to the engine's texture table (once); furn.js calls this before it registers the materials.
     A picture that cannot be drawn leaves its material its plain colour (a red rug, a dark painting) */
  var NAMES = ['victorian_rug_lg', 'victorian_rug_sm', 'victorian_art_land', 'victorian_art_still', 'victorian_floral'];
  function textures(world, K) {
    if (!world || !world.tex || !K || !K.CanvasTex) return;
    var like = world.tex.lvp || world.tex.walnut || null;
    function put(name, cv, ru, rv, ou, ov, wrap) {
      if (!cv) return;
      var t = new K.CanvasTex(cv);
      if (like) t.colorSpace = like.colorSpace;
      t.wrapS = t.wrapT = wrap || 1001;                             /* 1001 clamp to the edge, 1000 repeat */
      t.anisotropy = world.maxAniso || 1;
      t.repeat.set(ru, rv); t.offset.set(ou, ov);
      t.needsUpdate = true;
      world.tex[name] = t;
      C.MATS[name].color = '#ffffff';                                /* the picture carries the colour now */
    }
    /* a rug's top face takes u from the piece's y (its depth) and v from its x (its width) */
    ['victorian_rug_lg', 'victorian_rug_sm'].forEach(function (k, i) {
      if (world.tex[k]) return;
      var R = RUG[k], s = i ? 7.4 : 8;
      put(k, drawRug(Math.round(R.d * s), Math.round(R.w * s), i ? 4471 : 1883), 1 / R.d, 1 / R.w, 0.5, 0.5);
    });
    /* a painting's front face: u = x + y, v = z */
    [['victorian_art_land', drawLandscape], ['victorian_art_still', drawStill]].forEach(function (p) {
      if (world.tex[p[0]]) return;
      var A = ART[p[0]];
      put(p[0], p[1](), 1 / A.fw, 1 / A.fh, 0.5 - A.yf / A.fw, -A.z0 / A.fh);
    });
    if (!world.tex.victorian_floral) put('victorian_floral', drawFloral(), 1 / 9, 1 / 9, 0, 0, 1000);
  }
  function release(world) {
    NAMES.forEach(function (k) { if (world && world.tex && world.tex[k]) { world.tex[k].dispose(); delete world.tex[k]; } });
  }
  window.SSStyleHooks = window.SSStyleHooks || {};
  window.SSStyleHooks.victorian = { textures: textures, release: release, draw: { rug: drawRug, landscape: drawLandscape, still: drawStill, floral: drawFloral } };
})();
