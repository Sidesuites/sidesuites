/* Sidesuites walkthrough: the "Cabin" interior style (Cabaña). Warm lodge furniture for both units: cognac leather
   seating with rolled arms, a solid-wood slab coffee table on iron legs (or a round one in The Cesar), a pine panel
   bed with a red check throw, pine nightstands and dresser, a pine dining table with ladder-back chairs, a three-leg
   wood floor lamp, bronze candlestick lamps, a braided rug, a hide rug, a blanket ladder, a framed print of misty
   peaks and a potted fig.

   Each piece is built at its listed width x depth x height (inches). Loaded by walk.js after catalog.js, decor.js and
   furn.js when a visitor picks this style; the layouts are <unit>/styles/cabin.json.

   How it plugs in, as decor.js does:
   - its pieces and materials go into the catalog's own tables (SSCatalog.ITEMS / MATS), every id prefixed cabin_, so
     the furniture plugin builds them with the catalog's own part types and lights them from the room's baked light;
   - the check throw, the braided rug, the hide and the print are drawn here on canvases (no image files) and handed to
     the engine's texture table through window.SSStyleHooks.cabin (furn.js calls it beside SSDecor's own hook).
     furn.js gives each face texture coordinates in the piece's inches (u = y, v = x on a top face; u = x + y, v = z on
     the other faces), so each texture carries the scale and offset that fit it to its face. If a canvas cannot be
     drawn, that material keeps a plain colour.
   Units: inches, in the piece's own frame (x across, y front (-) to back (+), z up from its underside). */
(function () {
  'use strict';
  var C = window.SSCatalog;
  /* register on the catalog this page has now, unless it already has this style (a catalog loaded again gets it again) */
  if (!C || C.ITEMS.cabin_bed_queen) return;

  /* ------------------------------------------------------------------ part helpers (the catalog's own part types) */
  function opt(p, o) { if (o) for (var k in o) p[k] = o[k]; return p; }
  function box(c, s, mat, o) { return opt({ t: 'box', c: c, s: s, mat: mat }, o); }
  function lathe(x, y, profile, mat, o) { return opt({ t: 'lathe', x: x, y: y, profile: profile, mat: mat }, o); }
  function cyl(x, y, z0, z1, r, mat, o) { return lathe(x, y, [[0, z0], [r, z0], [r, z1], [0, z1]], mat, o); }
  function tube(pts, r, mat, o) { return opt({ t: 'tube', pts: pts, r: r, mat: mat }, o); }
  function ball(c, r, mat, o) { return opt({ t: 'ball', c: c, r: typeof r === 'number' ? [r, r, r] : r, mat: mat }, o); }
  function blob(c, s, mat, o) { return opt({ t: 'blob', c: c, s: s, mat: mat }, o); }
  function ext(pts, a0, a1, mat, o) { return opt({ t: 'ext', pts: pts, a0: a0, a1: a1, mat: mat }, o); }
  function softDisc(x, y, z0, z1, r, e, mat, o) {
    var pr = [[0, z0]], n = 4, i, a;
    for (i = 0; i <= n; i++) { a = (-Math.PI / 2) + (Math.PI / 2) * (i / n); pr.push([r - e + e * Math.cos(a), z0 + e + e * Math.sin(a)]); }
    for (i = 0; i <= n; i++) { a = (Math.PI / 2) * (i / n); pr.push([r - e + e * Math.cos(a), z1 - e + e * Math.sin(a)]); }
    pr.push([0, z1]);
    var p = lathe(x, y, pr, mat, o); p.smooth = true; return p;
  }
  function rrect(w, d, r, n) {
    var out = [], hw = w / 2, hd = d / 2, k, a; n = n || 5; r = Math.min(r, hw, hd);
    [[hw - r, hd - r, 0], [-(hw - r), hd - r, 90], [-(hw - r), -(hd - r), 180], [hw - r, -(hd - r), 270]].forEach(function (c) {
      for (k = 0; k <= n; k++) { a = (c[2] + 90 * k / n) * Math.PI / 180; out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); }
    });
    return out;
  }
  function seeded(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  var NF = { icon: false };

  /* ------------------------------------------------------------------ materials */
  var MATS = {
    cabin_leather: { color: '#6f391c', rough: 0.48, metal: 0, env: 0.25, leather: 1, soft: [1, 0.05, 0.07] },
    cabin_wood_dark: { color: '#3b281c', rough: 0.5, metal: 0, env: 0.15, wood: 1 },
    cabin_pine: { color: '#6a4a31', rough: 0.62, metal: 0, env: 0.12, wood: 1 },          /* weathered brown pine: bed, nightstand, dresser */
    cabin_pine_alt: { color: '#5e412b', rough: 0.66, metal: 0, env: 0.1, wood: 1 },       /* the same, a board a shade darker */
    cabin_table: { color: '#75553a', rough: 0.6, metal: 0, env: 0.12, wood: 1 },          /* antique pine dining table */
    cabin_table_alt: { color: '#684a31', rough: 0.62, metal: 0, env: 0.12, wood: 1 },
    cabin_armoire: { color: '#57391f', rough: 0.6, metal: 0, env: 0.12, wood: 1 },        /* walnut-brown wardrobe, oak grain */
    cabin_armoire_alt: { color: '#4b311c', rough: 0.64, metal: 0, env: 0.1, wood: 1 },
    cabin_armoire_in: { color: '#2a1d13', rough: 0.8, metal: 0, env: 0.05, wood: 1 },    /* shadowed board grooves */
    cabin_walnut: { color: '#4a2f20', rough: 0.5, metal: 0, env: 0.15, wood: 1 },          /* walnut-finish chairs */
    cabin_round: { color: '#5b3e29', rough: 0.58, metal: 0, env: 0.12, wood: 1 },          /* round coffee table */
    cabin_slab: { color: '#5d3a22', rough: 0.42, metal: 0, env: 0.2, wood: 1 },            /* the slab's top, walnut-toned acacia */
    cabin_bark: { color: '#38281d', rough: 0.92, metal: 0, env: 0 },                       /* its natural rim */
    cabin_iron: { color: '#25221f', rough: 0.55, metal: 0.5, env: 0.3 },
    cabin_bronze: { color: '#4b3a2a', rough: 0.4, metal: 0.7, env: 0.5 },
    cabin_linen: { color: '#ddcfb4', rough: 0.9, metal: 0, env: 0.02 },
    cabin_shade: { color: '#e4d6bd', rough: 0.9, metal: 0, env: 0.02 },
    cabin_glow: { color: '#ffe8c2', rough: 0.5, metal: 0, env: 0, kind: 'glow' },
    cabin_lampwood: { color: '#b98c5d', rough: 0.55, metal: 0, env: 0.12, wood: 1 },      /* natural rubber wood */
    cabin_ladderwood: { color: '#6b4a2e', rough: 0.6, metal: 0, env: 0.12, wood: 1 },
    cabin_rush: { color: '#a8834f', rough: 0.95, metal: 0, env: 0, fabric: 1 },            /* woven seat */
    cabin_mattress: { color: '#efeae0', rough: 0.95, metal: 0, env: 0, fabric: 1, soft: [2, 0.0, 0.2] },
    cabin_sheet: { color: '#f1ede5', rough: 1.0, metal: 0, env: 0, fabric: 1, soft: [2, 0.25, 0.22] },
    cabin_duvet: { color: '#c4b393', rough: 1.0, metal: 0, env: 0, fabric: 1, soft: [2, 0.5, 0.22] },     /* oatmeal */
    cabin_pillow: { color: '#ebe4d6', rough: 1.0, metal: 0, env: 0, fabric: 1, soft: [1, 0.3, 0.2] },
    cabin_wool: { color: '#7c3325', rough: 1.0, metal: 0, env: 0, fabric: 1, soft: [1, 0.3, 0.2] },        /* a rust wool cushion */
    cabin_frame: { color: '#b38b5f', rough: 0.6, metal: 0, env: 0.12, wood: 1 },
    cabin_rattan: { color: '#a8814f', rough: 0.8, metal: 0, env: 0.05, cane: 1 },
    cabin_soil: { color: '#3a2b20', rough: 1.0, metal: 0, env: 0 },
    cabin_stem: { color: '#5b4631', rough: 0.9, metal: 0, env: 0 },
    cabin_leaf: { color: '#3c6330', rough: 0.65, metal: 0, env: 0.08 },
    cabin_leaf2: { color: '#4b7638', rough: 0.65, metal: 0, env: 0.08 },
    /* drawn here; until (or unless) the picture is made, each keeps its plain colour */
    cabin_check: { color: '#7d2a22', rough: 0.95, metal: 0, env: 0, fabric: 1, map: 'cabin_check' },
    cabin_braid: { color: '#9a8366', rough: 0.95, metal: 0, env: 0, map: 'cabin_braid' },
    cabin_hide: { color: '#4a3324', rough: 0.8, metal: 0, env: 0.04, map: 'cabin_hide' },
    cabin_print: { color: '#7f8b8c', rough: 0.9, metal: 0, env: 0, map: 'cabin_print' },
    cabin_print_s: { color: '#7f8b8c', rough: 0.9, metal: 0, env: 0, map: 'cabin_print_s' }
  };
  for (var mk in MATS) C.MATS[mk] = MATS[mk];

  /* ------------------------------------------------------------------ leather seating: one build for all three sizes
     Rolled arms 5.5 in wide and 24.5 in high, seat 19.5 in high and about 22 in deep, loose back cushions, a leather
     base on short dark turned feet. */
  function leatherSeat(W, nSeat) {
    var D = 37, hw = W / 2, hd = D / 2, aw = 5.5, ah = 24.5, zb = 4, zd = 12.5, zs = 19.5, parts = [], L = 'cabin_leather', i;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
      parts.push(lathe(q[0] * (hw - 3), q[1] * (hd - 3), [[0, 0], [0.9, 0], [1.05, 1.6], [1.25, 2.6], [1.45, zb], [0, zb]], 'cabin_wood_dark', NF));
    });
    parts.push(box([0, 0.3, (zb + zd) / 2], [W - 0.2, D - 0.6, zd - zb], L, { bevel: 0.8 }));      /* the base, under the seat */
    [-1, 1].forEach(function (sx) {                                                                  /* rolled arms, as a profile run front to back */
      var x0 = hw - aw, x1 = hw, prof = [[x0, zb], [x1 - 0.2, zb], [x1, zb + 2], [x1, ah - 3.2], [x1 - 0.9, ah - 0.7], [x1 - aw / 2, ah], [x0 + 0.8, ah - 0.6], [x0, ah - 2.6]];
      parts.push(ext(prof.map(function (p) { return [sx * p[0], p[1]]; }), -hd, hd - 0.4, L, { plane: 'xz', bevel: 0.7, smooth: 55 }));
      parts.push(box([sx * (hw - aw / 2), -hd + 0.6, zb + 9], [aw - 1.4, 0.5, 13], L, { bevel: 0.2, icon: false }));   /* the arm's front panel */
    });
    var iw = W - 2 * aw, cw = iw / nSeat;
    parts.push(box([0, hd - 4, (zd + 31) / 2], [iw + 0.4, 8, 31 - zd], L, { bevel: 1.0 }));       /* the back, behind the cushions */
    parts.push(tube([[-hw + aw - 0.2, hd - 3.6, 31.2], [hw - aw + 0.2, hd - 3.6, 31.2]], 2.8, L, { icon: false, seg: 14 }));   /* its rolled top, to 34 in */
    for (i = 0; i < nSeat; i++) {
      var cx = -iw / 2 + cw * (i + 0.5);
      parts.push(blob([cx, -hd + 12.4, (zd + zs) / 2 + 0.2], [cw - 0.3, 24.4, zs - zd + 0.4], L, { e: [0.28, 0.22] }));
      parts.push(blob([cx, hd - 11.6, 26.4], [cw - 0.5, 7.2, 14.6], L, { e: [0.35, 0.3], rx: -9 }));
    }
    return parts;
  }
  var SEAT = { shape: 'rect', shadow: { k: 0.6, spread: 6 }, sits: true };
  C.ITEMS.cabin_loveseat_leather = opt({ label: 'Leather loveseat, cognac', w: 57, d: 37, h: 34, parts: leatherSeat(57, 2) }, SEAT);
  C.ITEMS.cabin_sofa_leather = opt({ label: 'Leather sofa, cognac', w: 80, d: 37, h: 34, parts: leatherSeat(80, 3) }, SEAT);
  C.ITEMS.cabin_chair_leather = opt({ label: 'Leather club chair, cognac', w: 32.5, d: 37, h: 34, parts: leatherSeat(32.5, 1) }, SEAT);

  /* ------------------------------------------------------------------ slab coffee table, 50 x 26 x 18
     A 2 in solid slab with its natural wavy rim, on two welded iron frames */
  (function () {
    var W = 50, D = 26, H = 18, t = 2, hw = W / 2, hd = D / 2, parts = [], pts = [], k, n = 26;
    var wave = function (s, ph) { return 0.9 * Math.sin(s * 5.1 + ph) + 0.55 * Math.sin(s * 11.3 + ph * 2) + 0.3 * Math.sin(s * 23.0 + ph); };
    for (k = 0; k <= n; k++) { var s = k / n, x = -hw + 0.6 + (W - 1.2) * s; pts.push([x, hd - 1.9 + wave(s, 0.7)]); }             /* back rim, left to right */
    for (k = 0; k <= n; k++) { var s2 = 1 - k / n, x2 = -hw + 0.6 + (W - 1.2) * s2; pts.push([x2, -hd + 1.9 - wave(s2, 2.3)]); }   /* front rim, right to left */
    parts.push(ext(pts, H - t, H, 'cabin_slab', { plane: 'xy', sideMat: 'cabin_bark', bevel: 0.25, smooth: 50 }));
    [-1, 1].forEach(function (sx) {
      var x = sx * (hw - 6.5), y = hd - 4.5, z0 = 0.5, z1 = H - t;
      parts.push(tube([[x, -y, z1 - 0.6], [x, -y, z0], [x, y, z0], [x, y, z1 - 0.6]], 0.6, 'cabin_iron', { icon: false, seg: 8, fillet: 0.8 }));
      parts.push(box([x, 0, z1 - 0.6], [1.6, 2 * y + 1.2, 1.2], 'cabin_iron', { bevel: 0.1, icon: false }));
    });
    C.ITEMS.cabin_ctable_slab = { label: 'Slab coffee table, iron legs', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.4, spread: 5 }, parts: parts };
  })();

  /* ------------------------------------------------------------------ round solid-wood coffee table, 31.5 x 17.72 */
  (function () {
    var R = 15.75, H = 17.72, t = 2.4, parts = [], z1 = H - t;
    parts.push(softDisc(0, 0, z1, H, R, 0.45, 'cabin_round'));
    parts.push(lathe(0, 0, [[12.2, z1 - 3.2], [12.8, z1 - 3.2], [12.8, z1], [12.2, z1], [12.2, z1 - 3.2]], 'cabin_round', NF));   /* the apron ring */
    [45, 135, 225, 315].forEach(function (a) {
      var r = 10.2, x = r * Math.cos(a * Math.PI / 180), y = r * Math.sin(a * Math.PI / 180);
      parts.push(box([x, y, z1 / 2], [2.8, 2.8, z1], 'cabin_round', { rz: a, bevel: 0.2 }));
    });
    C.ITEMS.cabin_ctable_round = { label: 'Round coffee table, solid wood', w: 31.5, d: 31.5, h: H, shape: 'circle', shadow: { k: 0.4, spread: 5 }, parts: parts };
  })();

  /* ------------------------------------------------------------------ queen panel bed, 64 x 85.5 x 42.25
     Solid pine posts and boards at the head (42.25 in) and foot, 10 in from the floor to the frame, a 60 x 80 mattress,
     an oatmeal duvet, pillows, a rust wool cushion and a red check throw folded across the foot. Head at +y. */
  (function () {
    var W = 64, D = 85.5, H = 42.25, hw = W / 2, hd = D / 2, parts = [], P = 'cabin_pine', i;
    var ph = 3, pf = 2.5, hf = 22, zr0 = 6, zr1 = 10.5;
    [-1, 1].forEach(function (sx) {
      parts.push(box([sx * (hw - ph / 2), hd - ph / 2, (H - 1) / 2], [ph, ph, H - 1], P, { bevel: 0.15 }));            /* head posts */
      parts.push(box([sx * (hw - ph / 2), hd - ph / 2, H - 0.5], [ph + 0.6, ph + 0.6, 1], P, { bevel: 0.2 }));        /* caps */
      parts.push(box([sx * (hw - ph / 2), -hd + pf / 2, (hf - 1) / 2], [ph, pf, hf - 1], P, { bevel: 0.15 }));        /* foot posts */
      parts.push(box([sx * (hw - ph / 2), -hd + pf / 2, hf - 0.5], [ph + 0.6, pf + 0.6, 1], P, { bevel: 0.2 }));
      parts.push(box([sx * (hw - ph + 0.75), 0, (zr0 + zr1) / 2], [1.5, D - ph - pf, zr1 - zr0], P, { bevel: 0.1 }));   /* side rails */
    });
    var bw = W - 2 * ph, nb = 7;
    parts.push(box([0, hd - ph / 2, H - 4.6], [bw, 2.2, 4.2], P, { bevel: 0.2 }));                 /* head top rail */
    parts.push(box([0, hd - ph / 2, 12.5], [bw, 2.2, 4], P, { bevel: 0.2 }));                      /* head bottom rail */
    for (i = 0; i < nb; i++) parts.push(box([-bw / 2 + bw * (i + 0.5) / nb, hd - ph / 2, (14.5 + H - 6.7) / 2], [bw / nb - 0.18, 1.1, H - 6.7 - 14.5], i % 2 ? 'cabin_pine_alt' : P, NF));
    parts.push(box([0, -hd + pf / 2, hf - 3.1], [bw, 2.0, 3.6], P, { bevel: 0.2 }));               /* foot top rail */
    parts.push(box([0, -hd + pf / 2, zr0 + 2], [bw, 2.0, 4], P, { bevel: 0.2 }));
    for (i = 0; i < nb; i++) parts.push(box([-bw / 2 + bw * (i + 0.5) / nb, -hd + pf / 2, (zr0 + 4 + hf - 4.9) / 2], [bw / nb - 0.18, 1.0, hf - 4.9 - zr0 - 4], i % 2 ? 'cabin_pine_alt' : P, NF));
    /* the mattress and bedding */
    var my0 = -hd + pf, my1 = hd - ph, mz0 = zr1, mz1 = mz0 + 10, mcy = (my0 + my1) / 2;
    parts.push(box([0, mcy, (mz0 + mz1) / 2], [60, my1 - my0, 10], 'cabin_mattress', { bevel: 1.6 }));
    var dv0 = my0 - 0.3, dv1 = my1 - 17;
    parts.push(box([0, (dv0 + dv1) / 2, mz1 + 0.8], [61.4, dv1 - dv0, 2.0], 'cabin_duvet', { bevel: 0.9 }));
    [-1, 1].forEach(function (sx) { parts.push(box([sx * 30.55, (dv0 + dv1) / 2, mz1 - 3.4], [1.0, dv1 - dv0, 8.2], 'cabin_duvet', { bevel: 0.45, icon: false })); });
    parts.push(box([0, dv0 + 0.5, mz1 - 3.4], [61.4, 1.0, 8.2], 'cabin_duvet', { bevel: 0.45, icon: false }));          /* over the foot of the mattress */
    parts.push(box([0, dv1 - 3.2, mz1 + 1.1], [61.6, 6.4, 2.6], 'cabin_sheet', { bevel: 1.1 }));
    parts.push(blob([-14.5, my1 - 9.2, mz1 + 3.0], [25, 16, 6.4], 'cabin_pillow', { e: [0.62, 0.42], rx: 8 }));
    parts.push(blob([14.5, my1 - 9.2, mz1 + 3.0], [25, 16, 6.4], 'cabin_pillow', { e: [0.62, 0.42], rx: 8 }));
    parts.push(blob([0, my1 - 18.5, mz1 + 3.4], [20, 5.5, 11], 'cabin_wool', { e: [0.5, 0.4], rx: 18 }));
    /* the check throw: 50 x 72, folded in three and laid across the foot, its ends down both sides */
    var ty = my0 + 13, tz = mz1 + 2.0;
    parts.push(box([0, ty, tz + 0.55], [62.6, 17, 1.1], 'cabin_check', { bevel: 0.45 }));
    [-1, 1].forEach(function (sx) { parts.push(box([sx * 31.35, ty, tz - 4.2], [0.9, 17, 9.4], 'cabin_check', { bevel: 0.35, icon: false })); });
    C.ITEMS.cabin_bed_queen = { label: 'Queen bed, pine panels', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.6, spread: 7 }, parts: parts };
  })();

  /* ------------------------------------------------------------------ chests of drawers: the nightstand and the dresser */
  function drawers(W, D, H, cols, rows, P) {
    var hw = W / 2, hd = D / 2, parts = [], lz = 4, tt = 1.1, i, j;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { parts.push(box([q[0] * (hw - 1.3), q[1] * (hd - 1.3), lz / 2], [2.2, 2.2, lz], P, { bevel: 0.15, icon: false })); });
    parts.push(box([0, 0, lz + 0.9], [W - 0.6, D - 0.6, 1.8], P, { bevel: 0.15 }));                                    /* bottom rail */
    parts.push(box([0, 0.3, (lz + H - tt) / 2], [W - 0.8, D - 1.2, H - tt - lz], P, { bevel: 0.1 }));                  /* the case */
    parts.push(box([0, 0, H - tt / 2], [W, D, tt], P, { bevel: 0.25 }));                                               /* the top, its rim eased */
    var fz0 = lz + 1.9, fz1 = H - tt - 0.4, fh = (fz1 - fz0) / rows, fw = (W - 1.6) / cols, yf = -hd + 0.6 - 0.3;
    for (i = 0; i < cols; i++) for (j = 0; j < rows; j++) {
      var cx = -hw + 0.8 + fw * (i + 0.5), cz = fz0 + fh * (j + 0.5);
      parts.push(box([cx, yf, cz], [fw - 0.35, 0.6, fh - 0.35], (i + j) % 2 ? 'cabin_pine_alt' : P, { bevel: 0.12, icon: false }));
      parts.push(box([cx, yf - 0.55, cz + fh * 0.12], [3.6, 0.5, 0.9], 'cabin_iron', { bevel: 0.12, icon: false }));     /* iron cup pull */
      parts.push(box([cx, yf - 0.55, cz + fh * 0.12 + 0.55], [4.4, 0.5, 0.35], 'cabin_iron', NF));
    }
    return parts;
  }
  C.ITEMS.cabin_nightstand = { label: 'Nightstand, two drawers', w: 22, d: 15.75, h: 26.5, shape: 'rect', shadow: { k: 0.5, spread: 4 }, parts: drawers(22, 15.75, 26.5, 1, 2, 'cabin_pine') };
  C.ITEMS.cabin_dresser = { label: 'Dresser, six drawers', w: 52, d: 15.75, h: 32.75, shape: 'rect', shadow: { k: 0.55, spread: 4 }, parts: drawers(52, 15.75, 32.75, 2, 3, 'cabin_pine') };

  /* ------------------------------------------------------------------ wardrobe, 31.5 x 19.69 x 74.41
     Two framed board doors over a hanging rail, three wide drawers below, a cornice on top, short feet,
     drop-ring iron pulls */
  (function () {
    var W = 31.5, D = 19.69, H = 74.41, hw = W / 2, hd = D / 2, P = 'cabin_armoire', A = 'cabin_armoire_alt', parts = [];
    var fz = 3.2, ct = 2.6, yf = -hd + 1.2, i;
    function ring(x, z, r) {                                                    /* a drop ring on a small round rose */
      parts.push(box([x, yf - 0.85, z], [1.3, 0.35, 1.3], 'cabin_iron', { bevel: 0.15, icon: false }));
      var pts = [], n = 12, k, a;
      for (k = 0; k <= n; k++) { a = -Math.PI / 2 + 2 * Math.PI * k / n; pts.push([x + r * Math.cos(a), yf - 1.15, z - r + r * Math.sin(a) - 0.2]); }
      parts.push(tube(pts, 0.14, 'cabin_iron', { icon: false, seg: 6 }));
    }
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {               /* short turned feet */
      parts.push(lathe(q[0] * (hw - 1.6), q[1] * (hd - 1.6), [[0, 0], [1.0, 0], [1.15, 0.9], [1.4, 2.2], [1.5, fz], [0, fz]], P, NF));
    });
    parts.push(box([0, 0, fz + 1.0], [W - 0.4, D - 0.4, 2.0], A, { bevel: 0.2 }));                         /* plinth */
    parts.push(box([0, 0.35, (fz + 2 + H - ct) / 2], [W - 1.0, D - 1.6, H - ct - fz - 2], P, { bevel: 0.1 })); /* the case */
    parts.push(box([0, 0, H - ct + 0.7], [W - 0.4, D - 0.4, 1.4], A, { bevel: 0.2 }));                      /* cornice, stepped */
    parts.push(box([0, 0, H - 0.6], [W, D, 1.2], P, { bevel: 0.3 }));
    [-1, 1].forEach(function (sx) {                                                                           /* front stiles of the case */
      parts.push(box([sx * (hw - 1.15), yf + 0.05, (fz + 2 + H - ct) / 2], [1.5, 0.5, H - ct - fz - 2], P, { bevel: 0.12, icon: false }));
    });
    /* three drawers */
    var dz0 = fz + 2.3, dz1 = 28.6, dh = (dz1 - dz0) / 3, dw = W - 3.4;
    for (i = 0; i < 3; i++) {
      var cz = dz0 + dh * (i + 0.5);
      parts.push(box([0, yf - 0.3, cz], [dw, 0.7, dh - 0.4], i % 2 ? A : P, { bevel: 0.15, icon: false }));
      parts.push(box([0, yf - 0.7, cz], [dw - 2.4, 0.15, dh - 2.6], i % 2 ? P : A, { bevel: 0.05, icon: false })); /* a flat fielded panel */
      ring(-dw / 4, cz + 1.0, 0.75); ring(dw / 4, cz + 1.0, 0.75);
    }
    parts.push(box([0, yf - 0.15, dz1 + 0.6], [W - 2.2, 0.6, 1.2], P, { bevel: 0.12, icon: false }));     /* mid rail */
    /* two doors, framed, with board grooves in the field */
    var oz0 = dz1 + 1.4, oz1 = H - ct - 0.4, oh = oz1 - oz0, ow = (W - 3.4) / 2 - 0.1, fr = 2.4;
    [-1, 1].forEach(function (sx) {
      var cx = sx * (ow / 2 + 0.1), cz = (oz0 + oz1) / 2, k;
      parts.push(box([cx, yf - 0.2, cz], [ow, 0.6, oh], A, { bevel: 0.1, icon: false }));                  /* the field */
      parts.push(box([cx - (ow - fr) / 2, yf - 0.6, cz], [fr, 0.5, oh], P, { bevel: 0.15, icon: false }));  /* stiles */
      parts.push(box([cx + (ow - fr) / 2, yf - 0.6, cz], [fr, 0.5, oh], P, { bevel: 0.15, icon: false }));
      parts.push(box([cx, yf - 0.6, oz1 - fr / 2], [ow - 2 * fr, 0.5, fr], P, { bevel: 0.15, icon: false })); /* rails */
      parts.push(box([cx, yf - 0.6, oz0 + fr / 2], [ow - 2 * fr, 0.5, fr], P, { bevel: 0.15, icon: false }));
      parts.push(box([cx, yf - 0.6, cz], [ow - 2 * fr, 0.5, fr * 0.8], P, { bevel: 0.15, icon: false }));    /* lock rail */
      for (k = 1; k < 3; k++) parts.push(box([cx - (ow - 2 * fr) / 2 + k * (ow - 2 * fr) / 3, yf - 0.52, cz], [0.18, 0.1, oh - 2 * fr], 'cabin_armoire_in', NF));
      ring(sx * 1.6, cz + 4.5, 0.85);
    });
    C.ITEMS.cabin_wardrobe = { label: 'Wardrobe, two doors and three drawers', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.6, spread: 5 }, parts: parts };
  })();

  /* ------------------------------------------------------------------ pine dining table, 46 x 30 x 30
     Five boards on a deep apron and turned legs */
  (function () {
    var W = 46, D = 30, H = 30, hw = W / 2, hd = D / 2, t = 1.5, parts = [], i, lx = hw - 3.2, ly = hd - 3.2;
    for (i = 0; i < 5; i++) parts.push(box([0, -hd + D * (i + 0.5) / 5, H - t / 2], [W, D / 5 - 0.12, t], i % 2 ? 'cabin_table_alt' : 'cabin_table', { bevel: 0.2 }));
    var za0 = H - t - 4.5, za1 = H - t;
    [-1, 1].forEach(function (s) {
      parts.push(box([0, s * ly, (za0 + za1) / 2], [2 * lx, 1, za1 - za0], 'cabin_table', { bevel: 0.1, icon: false }));
      parts.push(box([s * lx, 0, (za0 + za1) / 2], [1, 2 * ly, za1 - za0], 'cabin_table', { bevel: 0.1, icon: false }));
    });
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
      var x = q[0] * lx, y = q[1] * ly;
      parts.push(box([x, y, (za0 + za1) / 2], [3, 3, za1 - za0], 'cabin_table', { bevel: 0.15, icon: false }));
      parts.push(lathe(x, y, [[0, 0], [1.05, 0], [1.2, 1.2], [1.0, 2.6], [1.15, 5], [1.55, 8], [1.15, 9.5], [1.3, 11], [1.7, 13], [1.3, 15.3], [1.05, 17], [1.15, 19.5], [1.45, 21.5], [1.5, za0], [0, za0]], 'cabin_table', NF));
    });
    C.ITEMS.cabin_dtable_pine = { label: 'Pine dining table', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.35, spread: 7 }, parts: parts, knee: true };
  })();

  /* ------------------------------------------------------------------ ladder-back chair, 16.5 x 18.6 x 34.6, seat 18 in */
  (function () {
    var W = 16.5, D = 18.6, H = 34.6, hw = W / 2, hd = D / 2, zs = 18, parts = [], M = 'cabin_walnut', xb = hw - 0.9, yb = hd - 1.0, xf = hw - 0.9, yf = -hd + 1.0;
    [-1, 1].forEach(function (sx) {
      parts.push(lathe(sx * xf, yf, [[0, 0], [0.62, 0], [0.75, 4], [0.62, 9], [0.78, 13], [0.72, zs], [0, zs]], M, NF));
      parts.push(lathe(sx * xb, yb, [[0, 0], [0.62, 0], [0.78, 6], [0.7, 14], [0.75, zs], [0.68, H - 1.6], [0.5, H - 1.1], [0, H - 1.1]], M, NF));
      parts.push(ball([sx * xb, yb, H - 0.55], [0.6, 0.6, 0.55], M, { seg: 10, lat: 6, icon: false }));          /* the finials */
      parts.push(tube([[sx * xf, yf, 7], [sx * xb, yb, 7]], 0.38, M, { icon: false, seg: 8 }));                    /* side stretchers */
      parts.push(tube([[sx * xf, yf, 12], [sx * xb, yb, 12]], 0.38, M, { icon: false, seg: 8 }));
    });
    parts.push(tube([[-xf, yf, 9.5], [xf, yf, 9.5]], 0.42, M, { icon: false, seg: 8 }));
    parts.push(tube([[-xb, yb, 8.5], [xb, yb, 8.5]], 0.38, M, { icon: false, seg: 8 }));
    parts.push(box([0, 0, zs - 0.8], [W - 0.8, D - 1.2, 1.6], 'cabin_rush', { bevel: 0.45 }));                 /* the woven seat */
    parts.push(box([0, yf, zs - 0.9], [2 * xf, 1.2, 1.8], M, { bevel: 0.25, icon: false }));
    [23, 27.2, 31.4].forEach(function (z) { parts.push(box([0, yb + 0.1, z], [2 * xb - 0.8, 0.6, 2.6], M, { bevel: 0.2, icon: false })); });   /* the ladder */
    C.ITEMS.cabin_dchair_ladder = { label: 'Ladder-back dining chair', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.4, spread: 4 }, parts: parts, chair: true, sits: true };
  })();

  /* ------------------------------------------------------------------ three-leg wood floor lamp, 17 x 17 x 63
     Natural wood legs meeting under a ribbed linen shade, a 12.6 in round shelf at 18.2 in */
  (function () {
    var H = 63, parts = [], R0 = 8.1, za = 50.5, ra = 0.9, i, sb = 52, st = H, rb = 8.4, rt = 6.6;
    for (i = 0; i < 3; i++) {
      var a = (90 + i * 120) * Math.PI / 180;
      parts.push(tube([[R0 * Math.cos(a), R0 * Math.sin(a), 0.4], [ra * Math.cos(a), ra * Math.sin(a), za]], 0.55, 'cabin_lampwood', { icon: false, seg: 10 }));
      parts.push(cyl(R0 * Math.cos(a), R0 * Math.sin(a), 0, 0.5, 0.62, 'cabin_wood_dark', NF));
    }
    var zsh = 18.2, rs = 6.3;
    parts.push(softDisc(0, 0, zsh - 0.75, zsh, rs, 0.2, 'cabin_lampwood'));
    parts.push(cyl(0, 0, za - 1, za + 1.2, 1.25, 'cabin_lampwood', NF));                     /* the hub */
    parts.push(cyl(0, 0, za + 1.2, 55.5, 0.3, 'cabin_bronze', NF));
    parts.push(cyl(0, 0, 55.0, 56.6, 0.75, 'cabin_bronze', NF));
    parts.push(ball([0, 0, 57.8], [1.3, 1.3, 1.6], 'cabin_glow', { glow: true, icon: false, seg: 10, lat: 6 }));
    parts.push(lathe(0, 0, [[rb - 0.15, sb], [rb, sb], [rt, st], [rt - 0.15, st], [rb - 0.15, sb]], 'cabin_shade', { seg: 40 }));
    var n = 36, slope = Math.atan((rb - rt) / (st - sb)) * 180 / Math.PI;
    for (i = 0; i < n; i++) {
      var az = 360 * i / n, rr = (rb + rt) / 2 + 0.06, c = Math.cos(az * Math.PI / 180), s = Math.sin(az * Math.PI / 180);
      parts.push(box([rr * c, rr * s, (sb + st) / 2], [0.42, 0.2, st - sb - 0.1], 'cabin_shade', { rz: az - 90, rx: slope, icon: false }));
    }
    parts.push(cyl(0, 0, sb + 0.2, sb + 0.35, rb - 0.4, 'cabin_glow', { glow: true, icon: false }));
    C.ITEMS.cabin_lamp_floor = { label: 'Three-leg wood floor lamp', w: 17, d: 17, h: H, shape: 'circle', shadow: { k: 0.35, spread: 3 }, parts: parts,
      solids: [[-8.5, 8.5, -8.5, 8.5, 0, za], [-8.5, 8.5, -8.5, 8.5, sb, H]] };
  })();

  /* ------------------------------------------------------------------ candlestick table lamp, 12 x 12 x 25
     Dark bronze, a 5 in square foot, a linen drum shade 12 in across at the bottom, 10 at the top, 9 in high */
  (function () {
    var H = 25, parts = [], B = 'cabin_bronze', sb = H - 9, rb = 6, rt = 5;
    parts.push(box([0, 0, 0.45], [5, 5, 0.9], B, { bevel: 0.25 }));
    parts.push(lathe(0, 0, [[0, 0.9], [1.7, 0.9], [1.3, 1.6], [0.7, 2.4], [0.55, 4], [0.95, 4.6], [0.5, 5.4], [0.45, 11.5], [0.8, 12.2], [1.4, 12.8], [0.9, 13.6], [0.55, 14.2], [0, 14.2]], B, NF));
    parts.push(cyl(0, 0, 14.2, 17.2, 0.6, B, NF));
    parts.push(ball([0, 0, 18.6], [1.1, 1.1, 1.4], 'cabin_glow', { glow: true, icon: false, seg: 10, lat: 6 }));
    parts.push(lathe(0, 0, [[rb - 0.1, sb], [rb, sb], [rt, H], [rt - 0.1, H], [rb - 0.1, sb]], 'cabin_linen', { seg: 40 }));
    parts.push(cyl(0, 0, sb + 0.2, sb + 0.3, rb - 0.3, 'cabin_glow', { glow: true, icon: false }));
    C.ITEMS.cabin_lamp_table = { label: 'Candlestick table lamp, bronze', w: 12, d: 12, h: H, shape: 'circle', shadow: { k: 0.3, spread: 2 }, parts: parts, sits: true };
  })();

  /* ------------------------------------------------------------------ rugs (flat) */
  C.ITEMS.cabin_rug_braided = { label: 'Braided rug, natural multi', w: 60, d: 96, h: 0.38, shape: 'rect', flat: true, shadow: { k: 0, spread: 1 },
    parts: [ext(rrect(60, 96, 2.5, 4), 0, 0.38, 'cabin_braid', { plane: 'xy', bevel: 0.12 })] };
  (function () {                                                         /* a natural hide: its outline, legs and all */
    var half = [[0, 41.5], [5.5, 42], [10, 39.5], [15, 40.2], [21, 41.2], [27, 40.3], [29.8, 36.5], [27.5, 33], [21.5, 30.5], [18.5, 26], [17.6, 17], [18.4, 6],
      [17.8, -6], [18.6, -17], [20.5, -24], [25.5, -29.5], [29.6, -34], [29.2, -38.3], [24, -40], [17.5, -38.2], [12, -38.8], [7, -41.2], [2.5, -42]];
    function mirror(h) { var out = [], j; for (j = h.length - 2; j >= 1; j--) out.push([-h[j][0], h[j][1]]); return out; }
    var pts = half.concat(mirror(half));
    C.ITEMS.cabin_rug_hide = { label: 'Hide rug, dark', w: 60, d: 84, h: 0.25, shape: 'rect', flat: true, shadow: { k: 0, spread: 1 },
      parts: [ext(pts, 0, 0.25, 'cabin_hide', { plane: 'xy', bevel: 0.08, smooth: 70 })] };
  })();

  /* ------------------------------------------------------------------ blanket ladder, 19.09 x 2.99 x 57.99, leaning
     It leans against the wall at its back (+y): its 58 in rails rise 56.8 in over 11 in, so it stands 14 in deep.
     A check throw hangs over its fourth rung. */
  (function () {
    var W = 19.09, rail = 1.6, len = 57.99, run = 11, dy = 14, hz = Math.sqrt(len * len - run * run), tilt = Math.atan(run / hz) * 180 / Math.PI, parts = [], M = 'cabin_ladderwood';
    var yb = -dy / 2 + 1.5, yt = yb + run, xr = W / 2 - rail / 2;
    [-1, 1].forEach(function (sx) { parts.push(box([sx * xr, (yb + yt) / 2, hz / 2 + 0.3], [rail, 2.99, len], M, { rx: -tilt, bevel: 0.2 })); });
    var at = function (t) { return [yb + run * t, 0.3 + hz * t]; };
    [0.13, 0.33, 0.53, 0.73, 0.92].forEach(function (t) { var p = at(t); parts.push(tube([[-xr + 0.6, p[0], p[1]], [xr - 0.6, p[0], p[1]]], 0.62, M, { icon: false, seg: 10 })); });
    var r = at(0.73), tw = 14.5;
    parts.push(tube([[-tw / 2, r[0], r[1] + 0.2], [tw / 2, r[0], r[1] + 0.2]], 1.05, 'cabin_check', { icon: false, seg: 12 }));
    parts.push(box([0, r[0] - 1.0, r[1] - 9.6], [tw, 0.55, 19.4], 'cabin_check', { bevel: 0.2, rx: -3 }));
    parts.push(box([0, r[0] + 0.95, r[1] - 7.0], [tw, 0.55, 14.2], 'cabin_check', { bevel: 0.2, rx: -tilt }));
    C.ITEMS.cabin_ladder = { label: 'Blanket ladder with a throw', w: W, d: dy, h: hz + 0.6, shape: 'rect', shadow: { k: 0.3, spread: 3 }, parts: parts };
  })();

  /* ------------------------------------------------------------------ framed print, natural wood frame, in two sizes:
     36 x 24 for a full-height wall (the partition), 24 x 16 for the long walls, which stand straight only to about
     61 in before they curve into the vault */
  var ART = { w: 36, h: 24, d: 1.5, frame: 1.25, inset: 0.45, mat: 'cabin_print' };
  var ART_S = { w: 24, h: 16, d: 1.5, frame: 1.0, inset: 0.4, mat: 'cabin_print_s' };
  function framedPrint(S, id, label) {
    var hw = S.w / 2, hd = S.d / 2, f = S.frame, F = 'cabin_frame', yf = -hd + S.inset, parts = [];
    parts.push(box([0, 0, S.h - f / 2], [S.w, S.d, f], F, { bevel: 0.12 }));
    parts.push(box([0, 0, f / 2], [S.w, S.d, f], F, { bevel: 0.12 }));
    parts.push(box([-hw + f / 2, 0, S.h / 2], [f, S.d, S.h - 2 * f], F, { bevel: 0.12, icon: false }));
    parts.push(box([hw - f / 2, 0, S.h / 2], [f, S.d, S.h - 2 * f], F, { bevel: 0.12, icon: false }));
    parts.push(box([0, yf + 0.05, S.h / 2], [S.w - 2 * f + 0.1, 0.1, S.h - 2 * f + 0.1], S.mat));
    parts.push(box([0, hd - 0.15, S.h / 2], [S.w - 2 * f + 0.1, 0.3, S.h - 2 * f + 0.1], F, NF));
    C.ITEMS[id] = { label: label, w: S.w, d: S.d, h: S.h, shape: 'rect', flat: true, decor: true, shadow: { k: 0, spread: 1 }, parts: parts };
  }
  framedPrint(ART, 'cabin_art_peaks', 'Framed print, misty peaks');
  framedPrint(ART_S, 'cabin_art_peaks_small', 'Framed print, misty peaks, small');

  /* ------------------------------------------------------------------ potted fig, 22 x 22 x 60, in an 11 x 12 rattan basket */
  (function () {
    var H = 60, parts = [], r = seeded(2207), i;
    parts.push(lathe(0, 0, [[0, 0], [4.6, 0], [5.3, 4], [5.5, 11.2], [5.75, 11.5], [5.75, 12], [5.2, 12], [5.0, 11.4], [0, 11.4]], 'cabin_rattan'));
    parts.push(cyl(0, 0, 11.0, 11.35, 5.0, 'cabin_soil', NF));
    var trunks = [[[0, 0, 11], [-0.6, 0.4, 24], [-1.6, 1.0, 38], [-2.4, 1.6, 50]], [[0.3, -0.2, 11], [1.4, -0.8, 26], [2.6, -1.2, 40], [3.4, -0.6, 52]], [[0, 0.3, 11], [0.4, 1.6, 22], [0.9, 3.0, 33]]];
    trunks.forEach(function (tp) { parts.push(tube(tp, 0.45, 'cabin_stem', { seg: 8, icon: false })); });
    for (i = 0; i < 46; i++) {                                     /* broad leaves round the stems, from 24 in up to 60 */
      var z = 25 + r() * 30, az = r() * 360, rad = 2 + r() * 4.6, len = 7 + r() * 3.4, wid = 4.6 + r() * 2;
      if (z + len * 0.55 > H) z = H - len * 0.55;
      var c = Math.cos(az * Math.PI / 180), s = Math.sin(az * Math.PI / 180), tilt = 35 + r() * 40;
      parts.push(blob([rad * c, rad * s, z], [wid, 0.32, len], i % 3 ? 'cabin_leaf' : 'cabin_leaf2', { e: [0.75, 0.75], rx: -tilt, rz: az - 90, seg: 10, lat: 6, icon: false }));
    }
    C.ITEMS.cabin_plant_fig = { label: 'Potted fig in a rattan basket', w: 22, d: 22, h: H, shape: 'circle', shadow: { k: 0.45, spread: 5 }, parts: parts };
  })();

  /* ------------------------------------------------------------------ the pictures */
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext ? c : null; }
  /* a red check, one 14 in repeat: red ground, broad dark green and black bands both ways, thin cream lines */
  function drawCheck() {
    var n = 256, cv = canvas(n, n), g = cv && cv.getContext('2d'); if (!g) return null;
    g.fillStyle = '#8f2721'; g.fillRect(0, 0, n, n);
    function band(p, w, col, a) { g.globalAlpha = a; g.fillStyle = col; g.fillRect(p, 0, w, n); g.fillRect(0, p, n, w); g.globalAlpha = 1; }
    band(0, n * 0.34, '#1c1712', 0.55); band(n * 0.42, n * 0.08, '#1f3a2a', 0.5); band(n * 0.62, n * 0.04, '#1c1712', 0.45);
    band(n * 0.8, n * 0.012, '#efe2c4', 0.75); band(n * 0.17, n * 0.01, '#d9b25c', 0.6);
    var r = seeded(91);
    for (var i = 0; i < n * n / 10; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,240,220,.05)' : 'rgba(0,0,0,.07)'; g.fillRect(r() * n, r() * n, 1, 2); }   /* the wool's nap */
    return cv;
  }
  /* the braided rug, all of it: rows of three-strand braid laid round and round from the outside in, darker rows at the border */
  function drawBraid() {
    var pin = 10, L = 96, Wd = 60, cw = L * pin, ch = Wd * pin, cv = canvas(cw, ch), g = cv && cv.getContext('2d'); if (!g) return null;
    var rowW = 1.25 * pin, k, inset, cols = ['#b9a07a', '#8a5a3a', '#cdbb98', '#6f6a55', '#a87b52', '#d6c7a8', '#7d4b33', '#9d8f70'], r = seeded(57);
    g.fillStyle = '#a89070'; g.fillRect(0, 0, cw, ch);
    for (k = 0; (inset = k * rowW) < ch / 2; k++) {
      var x0 = inset + rowW / 2, y0 = inset + rowW / 2, w = cw - 2 * x0, h = ch - 2 * y0, col = k < 4 ? ['#5a3b2a', '#7d4b33', '#4a4636', '#6d3a2a'][k] : cols[(k * 3) % cols.length];
      if (h <= 0) { g.fillStyle = col; g.fillRect(x0 - rowW / 2, ch / 2 - rowW / 2, w + rowW, rowW); break; }
      g.lineWidth = rowW * 0.98; g.strokeStyle = col; g.lineJoin = 'round';
      g.beginPath(); g.rect(x0, y0, w, h); g.stroke();
      g.save(); g.setLineDash([rowW * 0.55, rowW * 0.35]); g.lineWidth = rowW * 0.42; g.strokeStyle = 'rgba(255,245,225,.16)';
      g.beginPath(); g.rect(x0, y0 - rowW * 0.2, w, h + rowW * 0.4); g.stroke();
      g.strokeStyle = 'rgba(30,18,10,.18)'; g.lineDashOffset = rowW * 0.45;
      g.beginPath(); g.rect(x0, y0 + rowW * 0.2, w, h - rowW * 0.4); g.stroke(); g.restore();
    }
    for (k = 0; k < cw * ch / 30; k++) { g.fillStyle = r() > 0.5 ? 'rgba(255,248,232,.05)' : 'rgba(40,25,10,.06)'; g.fillRect(r() * cw, r() * ch, 2, 2); }
    return cv;
  }
  /* a dark hide in three colours: chocolate ground, black and cream patches, fine hair */
  function drawHide() {
    var cw = 672, ch = 480, cv = canvas(cw, ch), g = cv && cv.getContext('2d'); if (!g) return null;
    var r = seeded(733), i, k;
    g.fillStyle = '#3e2819'; g.fillRect(0, 0, cw, ch);
    function patch(cx, cy, rad, col) {
      var m = 48, amp = [], ph = [], h;
      for (h = 2; h <= 7; h++) { amp.push((0.28 / h) * (0.6 + r() * 0.8)); ph.push(r() * 6.283); }
      g.save(); g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 4; g.beginPath();
      for (k = 0; k <= m; k++) {
        var t = k / m * Math.PI * 2, f = 1;
        for (h = 2; h <= 7; h++) f += amp[h - 2] * Math.sin(h * t + ph[h - 2]);
        var x = cx + Math.cos(t) * rad * f * 1.2, y = cy + Math.sin(t) * rad * f * 0.85;
        if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath(); g.fill(); g.restore();
    }
    patch(cw * 0.5, ch * 0.5, ch * 0.2, '#e8e0d2');          /* a cream blaze down the middle, broken by black */
    patch(cw * 0.3, ch * 0.45, ch * 0.13, '#ece4d6');
    patch(cw * 0.72, ch * 0.55, ch * 0.11, '#e3d9c8');
    patch(cw * 0.42, ch * 0.62, ch * 0.09, '#171210');
    patch(cw * 0.6, ch * 0.36, ch * 0.1, '#181311');
    patch(cw * 0.15, ch * 0.25, ch * 0.12, '#1b1512');
    patch(cw * 0.86, ch * 0.75, ch * 0.13, '#1b1512');
    patch(cw * 0.12, ch * 0.78, ch * 0.08, '#6b4529');
    patch(cw * 0.88, ch * 0.22, ch * 0.09, '#6b4529');
    for (i = 0; i < cw * ch / 14; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,240,220,.06)' : 'rgba(0,0,0,.08)'; g.fillRect(r() * cw, r() * ch, 3, 1); }
    return cv;
  }
  /* the print: misty blue peaks under a grey sky, ridge behind ridge, dark firs along the front */
  function drawPrint() {
    var cw = 900, ch = 585, cv = canvas(cw, ch), g = cv && cv.getContext('2d'); if (!g) return null;
    var r = seeded(4410), i, x, sky = g.createLinearGradient(0, 0, 0, ch * 0.7);
    sky.addColorStop(0, '#5f6b72'); sky.addColorStop(0.55, '#a9b1ae'); sky.addColorStop(1, '#d9d6cb');
    g.fillStyle = sky; g.fillRect(0, 0, cw, ch);
    for (i = 0; i < 14; i++) {                                     /* soft clouds */
      var cx = r() * cw, cy = r() * ch * 0.35, rad = 60 + r() * 140, gr = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
      gr.addColorStop(0, 'rgba(70,78,84,.28)'); gr.addColorStop(1, 'rgba(70,78,84,0)'); g.fillStyle = gr; g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    function ridge(base, amp, rough, col, seed) {
      var q = seeded(seed), ys = [], n = 90, k;
      var p1 = q() * 6, p2 = q() * 6, p3 = q() * 6;
      for (k = 0; k <= n; k++) { var t = k / n; ys.push(base - amp * (0.55 + 0.35 * Math.sin(t * 5.3 + p1) + 0.2 * Math.sin(t * 11 + p2) + rough * Math.sin(t * 37 + p3) + rough * 0.6 * (q() - 0.5))); }
      g.fillStyle = col; g.beginPath(); g.moveTo(0, ch);
      for (k = 0; k <= n; k++) g.lineTo(cw * k / n, ys[k]);
      g.lineTo(cw, ch); g.closePath(); g.fill();
    }
    ridge(ch * 0.52, ch * 0.3, 0.06, '#8d9a9f', 3);
    g.fillStyle = 'rgba(230,232,226,.35)'; g.fillRect(0, ch * 0.42, cw, ch * 0.2);             /* mist */
    ridge(ch * 0.64, ch * 0.26, 0.08, '#6c7c80', 7);
    g.fillStyle = 'rgba(225,228,222,.3)'; g.fillRect(0, ch * 0.58, cw, ch * 0.14);
    ridge(ch * 0.78, ch * 0.2, 0.1, '#4b5c58', 11);
    ridge(ch * 0.9, ch * 0.12, 0.14, '#33433c', 17);
    for (x = 0; x < cw; x += 6 + r() * 14) {                    /* firs along the front */
      var h = 40 + r() * 80, b = ch - r() * 12, w = h * 0.32;
      g.fillStyle = r() > 0.5 ? '#1f2b25' : '#25332b'; g.beginPath(); g.moveTo(x, b - h);
      for (var s = 1; s <= 5; s++) { g.lineTo(x + w * s / 5, b - h + h * s / 5); g.lineTo(x + w * s / 10, b - h + h * s / 5); }
      for (s = 5; s >= 1; s--) { g.lineTo(x - w * s / 10, b - h + h * s / 5); g.lineTo(x - w * s / 5, b - h + h * s / 5); }
      g.closePath(); g.fill();
    }
    for (i = 0; i < cw * ch / 20; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,250,238,.05)' : 'rgba(40,30,20,.05)'; g.fillRect(r() * cw, r() * ch, 1, 1); }   /* the canvas grain */
    return cv;
  }

  var TEX = ['cabin_check', 'cabin_braid', 'cabin_hide', 'cabin_print', 'cabin_print_s'];
  function textures(world, K) {
    if (!world || !world.tex || !K || !K.CanvasTex) return;
    var like = world.tex.lvp || world.tex.walnut || null;
    function put(name, cv, wrap, ru, rv, ou, ov) {
      if (!cv) return;                                              /* no canvas: the material keeps its plain colour */
      var t = new K.CanvasTex(cv);
      if (like) t.colorSpace = like.colorSpace;
      t.wrapS = t.wrapT = wrap;
      t.anisotropy = world.maxAniso || 1;
      t.repeat.set(ru, rv); t.offset.set(ou, ov);
      t.needsUpdate = true;
      world.tex[name] = t;
      C.MATS[name].color = '#ffffff';                              /* the picture carries the colour */
    }
    if (!world.tex.cabin_check) put('cabin_check', drawCheck(), 1000, 1 / 14, 1 / 14, 0, 0);                 /* repeats every 14 in */
    if (!world.tex.cabin_braid) put('cabin_braid', drawBraid(), 1001, 1 / 96, 1 / 60, 0.5, 0.5);             /* a top face: u = y (96 in), v = x (60 in) */
    if (!world.tex.cabin_hide) put('cabin_hide', drawHide(), 1001, 1 / 84, 1 / 60, 0.5, 0.5);
    var pic = null;                                                                                          /* one drawing serves both sizes */
    [ART, ART_S].forEach(function (S) {                                                                      /* a wall face: u = x + y, v = z */
      if (world.tex[S.mat]) return;
      if (!pic) pic = drawPrint();
      var fw = S.w - 2 * S.frame, fh = S.h - 2 * S.frame, yf = -S.d / 2 + S.inset;
      put(S.mat, pic, 1001, 1 / fw, 1 / fh, 0.5 - yf / fw, -S.frame / fh);
    });
  }
  function release(world) {
    TEX.forEach(function (k) { if (world && world.tex && world.tex[k]) { world.tex[k].dispose(); delete world.tex[k]; } C.MATS[k].color = MATS[k].fallback || C.MATS[k].color; });
  }
  /* the plain colours, kept for when the pictures are let go */
  TEX.forEach(function (k) { MATS[k].fallback = MATS[k].color; });
  window.SSStyleHooks = window.SSStyleHooks || {};
  window.SSStyleHooks.cabin = { textures: textures, release: release };
})();
