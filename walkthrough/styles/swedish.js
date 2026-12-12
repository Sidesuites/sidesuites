/* Sidesuites walkthrough: the "Swedish" interior style (Sueco).
   Pale birch and pine, white-washed painted pieces, white linen slipcovers, a striped flatweave, sheepskin, an olive
   tree and framed orchard prints. Every piece is a real product, built here at the seller's listed width x depth x
   height (inches); which product each one is, and where it is sold, is kept outside this repository.

   How it plugs in (as decor.js does): it adds its pieces and materials to the catalog's own tables (SSCatalog.ITEMS /
   MATS), every id prefixed "swedish_", and the catalog's buildMesh() builds them from their parts. The two prints'
   pictures are drawn on canvases at run time and handed to the engine through window.SSStyleHooks.swedish.
   Units: inches, in the piece's own frame (x across, y front (-) to back (+), z up from the floor). */
(function () {
  'use strict';
  var C = window.SSCatalog;
  if (!C || C.ITEMS.swedish_loveseat_slipcover) return;

  /* ------------------------------------------------------------------ part helpers (the catalog's own shapes) */
  function opt(p, o) { if (o) for (var k in o) p[k] = o[k]; return p; }
  function box(c, s, mat, o) { return opt({ t: 'box', c: c, s: s, mat: mat }, o); }
  function lathe(x, y, prof, mat, o) { return opt({ t: 'lathe', x: x, y: y, profile: prof, mat: mat }, o); }
  function cyl(x, y, z0, z1, r, mat, o) { return lathe(x, y, [[0, z0], [r, z0], [r, z1], [0, z1]], mat, o); }
  function leg(b, t, rb, rt, mat) { return { t: 'leg', b: b, tp: t, rb: rb, rt: rt, mat: mat }; }
  function tube(pts, r, mat, o) { return opt({ t: 'tube', pts: pts, r: r, mat: mat }, o); }
  function ball(c, r, mat, o) { return opt({ t: 'ball', c: c, r: typeof r === 'number' ? [r, r, r] : r, mat: mat }, o); }
  function blob(c, s, mat, o) { return opt({ t: 'blob', c: c, s: s, mat: mat }, o); }
  function ext(pts, a0, a1, mat, o) { return opt({ t: 'ext', pts: pts, a0: a0, a1: a1, mat: mat }, o); }
  function shell(path, hw, th, mat, o) { return opt({ t: 'shell', path: path, hw: hw, th: th, mat: mat }, o); }
  function softDisc(x, y, z0, z1, r, e, mat, o) {
    var pr = [[0, z0]], n = 4, i, a;
    for (i = 0; i <= n; i++) { a = (-Math.PI / 2) + (Math.PI / 2) * (i / n); pr.push([r - e + e * Math.cos(a), z0 + e + e * Math.sin(a)]); }
    for (i = 0; i <= n; i++) { a = (Math.PI / 2) * (i / n); pr.push([r - e + e * Math.cos(a), z1 - e + e * Math.sin(a)]); }
    pr.push([0, z1]);
    var p = lathe(x, y, pr, mat, o); p.smooth = true; return p;
  }
  /* a smooth path through points (Chaikin corner cutting) */
  function smooth(P, n) {
    for (var k = 0; k < (n || 3); k++) {
      var Q = [P[0]];
      for (var i = 0; i < P.length - 1; i++) {
        var a = P[i], b = P[i + 1];
        Q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      Q.push(P[P.length - 1]); P = Q;
    }
    return P;
  }
  /* a flat band of bent wood along a path in the (y, z) plane, `th` thick: the outline to extrude across x */
  function band(path, th) {
    var P = smooth(path, 3), L = [], R = [], i;
    for (i = 0; i < P.length; i++) {
      var a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], dy = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dy, dz) || 1;
      var ny = -dz / l * th / 2, nz = dy / l * th / 2;
      L.push([P[i][0] + ny, P[i][1] + nz]); R.push([P[i][0] - ny, P[i][1] - nz]);
    }
    for (i = R.length - 1; i >= 0; i--) L.push(R[i]);
    return L;
  }

  /* ------------------------------------------------------------------ materials */
  var MATS = {
    swedish_birch:      { color: '#dcbf92', rough: 0.5,  metal: 0, env: 0.15, wood: 1 },
    swedish_birch_lt:   { color: '#ecd7b3', rough: 0.5,  metal: 0, env: 0.15, wood: 1 },
    swedish_pine:       { color: '#e9cd98', rough: 0.55, metal: 0, env: 0.12, wood: 1 },
    swedish_wash:       { color: '#efeae0', rough: 0.55, metal: 0, env: 0.12, wood: 1 },
    swedish_wash_in:    { color: '#ddd6c8', rough: 0.7,  metal: 0, env: 0.05 },
    swedish_oak_nat:    { color: '#d4ae7c', rough: 0.5,  metal: 0, env: 0.15, wood: 1 },
    swedish_knob:       { color: '#f2eee6', rough: 0.45, metal: 0, env: 0.2 },
    swedish_linen:      { color: '#f1eee7', rough: 0.95, metal: 0, env: 0, fabric: 1 },
    swedish_linen_sh:   { color: '#e6e1d6', rough: 0.95, metal: 0, env: 0, fabric: 1 },
    swedish_throw:      { color: '#a9b3ba', rough: 1.0,  metal: 0, env: 0, fabric: 1 },
    swedish_bedlinen:   { color: '#cdb999', rough: 1.0,  metal: 0, env: 0, fabric: 1 },
    swedish_sheet:      { color: '#f4f2ed', rough: 1.0,  metal: 0, env: 0, fabric: 1 },
    swedish_pillow:     { color: '#f6f4ef', rough: 1.0,  metal: 0, env: 0, fabric: 1 },
    swedish_mattress:   { color: '#f0eee9', rough: 0.95, metal: 0, env: 0, fabric: 1 },
    swedish_cushion:    { color: '#d8ccb6', rough: 0.95, metal: 0, env: 0, fabric: 1 },
    swedish_sheepskin:  { color: '#f3eee3', rough: 1.0,  metal: 0, env: 0, fabric: 1 },
    swedish_rug_ink:    { color: '#2b2a28', rough: 1.0,  metal: 0, env: 0, fabric: 1 },
    swedish_rug_cream:  { color: '#ebe5d6', rough: 1.0,  metal: 0, env: 0, fabric: 1 },
    swedish_jute:       { color: '#c6a878', rough: 1.0,  metal: 0, env: 0, fabric: 1 },
    swedish_jute_dk:    { color: '#ad8f61', rough: 1.0,  metal: 0, env: 0, fabric: 1 },
    swedish_fabric_lamp:{ color: '#f6f2e8', rough: 0.9,  metal: 0, env: 0.05 },
    swedish_glow:       { color: '#fff3dc', rough: 0.5,  metal: 0, env: 0, kind: 'glow' },
    swedish_milkglass:       { color: '#f7f4ee', rough: 0.18, metal: 0, env: 0.45 },
    swedish_brass:      { color: '#c9a25b', rough: 0.3,  metal: 1, env: 1 },
    swedish_white_mt:   { color: '#f1f0ec', rough: 0.4,  metal: 0.2, env: 0.4 },
    swedish_ceramic:    { color: '#ece7dc', rough: 0.65, metal: 0, env: 0.12 },
    swedish_pot:        { color: '#f0ede7', rough: 0.4,  metal: 0, env: 0.3 },
    swedish_soil:       { color: '#4a3b2e', rough: 1.0,  metal: 0, env: 0 },
    swedish_bark:       { color: '#8a7559', rough: 0.9,  metal: 0, env: 0 },
    swedish_twig:       { color: '#6e5c47', rough: 0.9,  metal: 0, env: 0 },
    swedish_leaf:       { color: '#7d8a66', rough: 0.85, metal: 0, env: 0.05 },
    swedish_leaf_dk:    { color: '#66734f', rough: 0.85, metal: 0, env: 0.05 },
    swedish_leaf_sm:    { color: '#929c7c', rough: 0.85, metal: 0, env: 0.05 },
    swedish_frame:      { color: '#e6d3b2', rough: 0.55, metal: 0, env: 0.12 },
    swedish_shade_dark: { color: '#3a3330', rough: 0.9,  metal: 0, env: 0 },
    swedish_print_a:    { color: '#ffffff', rough: 0.92, metal: 0, env: 0, map: 'swedish_print_a' },
    swedish_print_b:    { color: '#ffffff', rough: 0.92, metal: 0, env: 0, map: 'swedish_print_b' }
  };
  for (var mk in MATS) C.MATS[mk] = MATS[mk];

  function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function put(id, def) { def.label = def.name; C.ITEMS[id] = def; }

  /* ------------------------------------------------------------------ loveseat, slipcovered white linen (71 5/8 x 36 1/4 x 36 1/4)
     rolled arms 9 7/8 wide and 26 3/4 high, seat 18 1/2 high and 22 7/8 deep, the loose cover falling to just above
     the floor over short wooden feet */
  (function () {
    var W = 71.625, D = 36.25, H = 36.25, hw = W / 2, hd = D / 2, aw = 9.875, ah = 26.75, zf = 1.6, parts = [], L = 'swedish_linen', S = 'swedish_linen_sh';
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sy) {
      parts.push(cyl(sx * (hw - 3), sy * (hd - 3), 0, zf + 0.3, 0.9, 'swedish_oak_nat', { icon: false }));
    }); });
    var sw = W - 2 * aw, yb0 = hd - 6.4;                                             /* seat width between the arms; the back frame's front */
    parts.push(box([0, (-hd + yb0) / 2, (zf + 13) / 2], [sw + 0.4, yb0 + hd, 13 - zf], L, { bevel: 0.9 }));           /* the skirted seat base */
    parts.push(box([0, (yb0 + hd) / 2, (zf + 29.9) / 2], [W - 2, hd - yb0, 29.9 - zf], L, { bevel: 1.6 }));           /* the back frame under its cover */
    [-1, 1].forEach(function (sx) {
      var cx = sx * (hw - aw / 2), r = 4.75;
      parts.push(box([cx, 0, (zf + ah - r) / 2], [aw - 0.4, D - 0.3, ah - r - zf], L, { bevel: 1.2 }));
      parts.push(tube([[cx, -hd + 0.5, ah - r], [cx, hd - 0.6, ah - r]], r, L, { seg: 20 }));                    /* the roll */
      parts.push(box([cx + sx * 0.2, -hd + 0.25, (zf + ah) / 2 - 1.2], [aw - 2.2, 0.5, ah - zf - 4.5], S, { bevel: 0.2, icon: false }));   /* the folded front panel */
      parts.push(box([cx, -hd + 0.6, zf + 0.6], [aw - 0.2, 1.4, 1.2], S, { bevel: 0.4, icon: false }));         /* the cover's hem */
    });
    parts.push(box([0, -hd + 0.6, zf + 0.6], [sw + 0.6, 1.4, 1.2], S, { bevel: 0.4, icon: false }));
    var cw = sw / 2, sd = 22.875;
    [-1, 1].forEach(function (sx) {
      var cx = sx * (cw / 2 + 0.1);
      parts.push(box([cx, -hd + sd / 2 + 0.2, 15.75], [cw - 0.4, sd, 5.5], L, { bevel: 2.2 }));                  /* seat cushion, 18 1/2 high */
      parts.push(box([cx, -hd + 0.55, 15.75], [cw - 3.5, 0.3, 0.35], S, { icon: false }));                       /* its welt */
      parts.push(blob([cx, yb0 - 3.3, 27.1], [cw - 0.8, 8.0, 18.2], L, { e: [0.35, 0.3], rx: -9 }));            /* back cushion, up to 36 1/4 */
    });
    put('swedish_loveseat_slipcover', { name: 'Loveseat, slipcovered, white linen', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.55, spread: 5 }, parts: parts });
  })();

  /* ------------------------------------------------------------------ armchair, bentwood birch with a light beige cushion and a sheepskin (26 3/4 x 32 1/4 x 39 3/8)
     layer-glued bent birch: an armrest that curves down into a floor runner on each side, a cushioned seat and high
     back hung between them, seat 16 1/2 high */
  (function () {
    var W = 26.75, D = 32.25, H = 39.375, parts = [], B = 'swedish_birch', bw = 2.0, xs = W / 2 - bw / 2;
    var side = [[4.5, 21.6], [-6, 22.3], [-12.6, 21.6], [-15.4, 17.5], [-15.6, 9], [-14.4, 2.2], [-10.5, 0.45], [0, 0.45], [12, 0.45], [15.2, 1.0], [16.0, 2.6]];
    [-1, 1].forEach(function (sx) {
      parts.push(ext(band(side, 0.95), sx * xs - bw / 2, sx * xs + bw / 2, B, { plane: 'yz', bevel: 0.25 }));
      parts.push(ext(band([[5.2, 13.6], [9, 8], [12.6, 3.4], [14.6, 1.4]], 0.8), sx * (xs - 1.9) - 0.8, sx * (xs - 1.9) + 0.8, B, { plane: 'yz', bevel: 0.2, icon: false }));   /* the back rail down to the runner */
    });
    parts.push(tube([[-xs, -14.2, 17.8], [xs, -14.2, 17.8]], 0.55, B, { seg: 10, icon: false }));               /* front crossbar */
    parts.push(tube([[-xs, 13.2, 1.2], [xs, 13.2, 1.2]], 0.5, B, { seg: 10, icon: false }));                    /* rear foot bar */
    var seat = [[-14.3, 17.4], [-10.5, 15.4], [-4, 13.4], [2.5, 13.0], [6.6, 15.4], [9.4, 21], [11.8, 28], [13.6, 34], [14.9, 38.2]];
    parts.push(shell(seat.map(function (p) { return [p[0] + 0.9, p[1] - 1.5]; }), 10.9, 0.7, B, { r: 1.8, pw: 6, icon: false }));    /* the bent plywood seat shell */
    parts.push(shell(seat, 10.6, 4.0, 'swedish_cushion', { r: 2.4, pw: 3.2, dish: 0.25 }));
    /* the sheepskin laid over the back and down onto the seat */
    var skin = [[-9.5, 18.6], [-3.5, 16.2], [2.8, 15.8], [6.2, 17.9], [8.8, 23], [11, 29.5], [12.6, 35], [13.4, 38.6], [14.8, 39.0]];
    parts.push(shell(skin, 9.0, 1.7, 'swedish_sheepskin', { r: 3.6, pw: 2.4, dish: 0.6 }));
    put('swedish_armchair_bentwood', { name: 'Armchair, bentwood birch, with sheepskin', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.4, spread: 4 }, parts: parts });
  })();

  /* ------------------------------------------------------------------ coffee table, round birch with a lower shelf (27 1/2 dia x 16 1/2) */
  (function () {
    var R = 13.75, H = 16.5, parts = [], B = 'swedish_birch';
    parts.push(softDisc(0, 0, H - 0.9, H, R, 0.35, B));
    parts.push(lathe(0, 0, [[0, H - 1.6], [R - 1.6, H - 1.6], [R - 1.4, H - 0.9], [0, H - 0.9]], 'swedish_birch_lt', { icon: false }));   /* the apron under the top */
    parts.push(softDisc(0, 0, 4.2, 4.95, R - 2.2, 0.25, B, { icon: false }));
    for (var k = 0; k < 4; k++) {
      var a = (45 + 90 * k) * Math.PI / 180, r = R - 2.6;
      parts.push(leg([r * Math.cos(a) * 1.02, r * Math.sin(a) * 1.02, 0], [r * Math.cos(a), r * Math.sin(a), H - 0.9], 0.85, 0.95, B));
    }
    put('swedish_coffee_table_round', { name: 'Coffee table, round, birch', w: 2 * R, d: 2 * R, h: H, shape: 'circle', shadow: { k: 0.45, spread: 3 }, parts: parts,
      tops: [[-R, R, -R, R, H]] });
  })();

  /* ------------------------------------------------------------------ gateleg dining table, solid birch, one leaf up (35 x 31 1/2 x 29 1/8)
     the centre carcass with three drawers at each end, the raised leaf on its swung-out gates, the other leaf hanging */
  (function () {
    var W = 35, D = 31.5, H = 29.125, t = 0.75, hd = D / 2, parts = [], B = 'swedish_birch';
    var c0 = 7.25, c1 = 16.75;                                                            /* centre section, x */
    parts.push(box([(c0 + c1) / 2, 0, H - t / 2], [c1 - c0, D, t], B, { bevel: 0.12 }));
    parts.push(box([(-W / 2 + c0) / 2 - 0.01, 0, H - t / 2], [c0 + W / 2 - 0.02, D, t], B, { bevel: 0.12 }));      /* the raised leaf */
    parts.push(box([c1 + 0.37, 0, H - t - 12.4], [0.74, D - 0.4, 24.75], B, { bevel: 0.1 }));                     /* the hanging leaf */
    parts.push(box([(c0 + c1) / 2, 0, (1.2 + H - t) / 2], [c1 - c0 - 0.8, D - 3.0, H - t - 1.2], B));             /* carcass */
    parts.push(box([(c0 + c1) / 2, 0, 0.6], [c1 - c0 - 1.4, D - 4, 1.2], 'swedish_birch_lt', { icon: false }));  /* base */
    [-1, 1].forEach(function (sy) {
      var y = sy * (hd - 1.5);
      [[21.3, 27.7], [11.9, 20.9], [2.0, 11.3]].forEach(function (z) {
        parts.push(box([(c0 + c1) / 2, y + sy * 0.12, (z[0] + z[1]) / 2], [c1 - c0 - 1.3, 0.3, z[1] - z[0] - 0.25], 'swedish_birch_lt', { bevel: 0.08, icon: false }));
        parts.push(ball([(c0 + c1) / 2, y + sy * 0.55, (z[0] + z[1]) / 2 + 1.2], [0.55, 0.45, 0.55], B, { seg: 10, lat: 5, icon: false }));
      });
      /* a gate swung out under the raised leaf */
      var lx = -W / 2 + 3.2, ly = sy * (hd - 3.4);
      parts.push(box([lx, ly, (H - t) / 2], [1.4, 1.4, H - t], B, { bevel: 0.15 }));
      parts.push(box([(lx + c0) / 2, ly, H - t - 1.4], [c0 - lx, 1.1, 2.4], B, { icon: false }));
      parts.push(box([(lx + c0) / 2, ly, 2.2], [c0 - lx, 1.1, 1.3], B, { icon: false }));
      parts.push(box([c0 - 0.3, ly, (H - t) / 2], [1.2, 1.2, H - t - 0.4], B, { icon: false }));
    });
    put('swedish_table_gateleg', { name: 'Dining table, gateleg, birch, one leaf up', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.45, spread: 4 }, parts: parts,
      tops: [[-W / 2, c1, -hd, hd, H]], knee: [0] });
  })();

  /* ------------------------------------------------------------------ windsor-style spindle back dining chair, natural solid wood (18 1/2 x 18 1/2 x 34 3/4)
     a saddled seat 17 in high, four splayed turned legs with stretchers, a bow back over seven spindles */
  (function () {
    var W = 18.5, D = 18.5, H = 34.75, zs = 17, parts = [], M = 'swedish_oak_nat', i;
    var seat = [];
    for (i = 0; i <= 16; i++) { var a = Math.PI + Math.PI * i / 16; seat.push([Math.cos(a) * 9.1, 2.0 - Math.sin(a) * 7.0]); }   /* rounded back half */
    seat.push([8.4, -7.6], [6.8, -9.0], [-6.8, -9.0], [-8.4, -7.6]);
    parts.push(ext(seat, zs - 1.5, zs, M, { plane: 'xy', bevel: 0.45 }));
    var L = [[-7.6, -7.9], [7.6, -7.9], [-7.2, 7.4], [7.2, 7.4]], T = [[-5.9, -5.9], [5.9, -5.9], [-5.6, 5.0], [5.6, 5.0]];
    for (i = 0; i < 4; i++) parts.push(leg([L[i][0], L[i][1], 0], [T[i][0], T[i][1], zs - 1.4], 0.62, 0.7, M));
    function at(i, f) { return [L[i][0] + (T[i][0] - L[i][0]) * f, L[i][1] + (T[i][1] - L[i][1]) * f, (zs - 1.4) * f]; }
    parts.push(tube([at(0, 0.38), at(2, 0.38)], 0.42, M, { seg: 8, icon: false }));
    parts.push(tube([at(1, 0.38), at(3, 0.38)], 0.42, M, { seg: 8, icon: false }));
    var m0 = at(0, 0.38), m2 = at(2, 0.38), m1 = at(1, 0.38), m3 = at(3, 0.38);
    parts.push(tube([[(m0[0] + m2[0]) / 2, (m0[1] + m2[1]) / 2, m0[2]], [(m1[0] + m3[0]) / 2, (m1[1] + m3[1]) / 2, m1[2]]], 0.4, M, { seg: 8, icon: false }));
    /* the bow: rises from the seat's back corners, leans back, crowns at the listed height */
    var bow = [], n = 18;
    for (i = 0; i <= n; i++) {
      var u = i / n, ang = Math.PI * u, bx = -Math.cos(ang) * 7.6, bz = zs + 0.2 + Math.sin(ang) * (H - 0.6 - zs - 0.2);
      bow.push([bx, 5.4 + 3.2 * Math.sin(ang) * 0.9 + (bz - zs) * 0.05, bz]);
    }
    parts.push(tube(bow, 0.55, M, { seg: 10 }));
    for (i = -3; i <= 3; i++) {
      var sx = i * 1.75, f = Math.acos(Math.max(-1, Math.min(1, -sx / 7.6))) / Math.PI, top = bow[Math.round(f * n)];
      parts.push(tube([[sx, 5.0, zs - 0.2], [sx * 0.98, top[1] - 0.1, top[2] - 0.4]], 0.27, M, { seg: 6, icon: false }));
    }
    put('swedish_chair_spindle', { name: 'Dining chair, spindle back, natural wood', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.35, spread: 3 }, parts: parts, chair: true });
  })();

  /* ------------------------------------------------------------------ queen bed, solid pine, dressed in linen (63 x 82 1/4 x 36 1/4)
     square posts, a low two-board headboard 36 1/4 high, a 12 5/8 in footboard, side rails, slats; a 59 7/8 x 79 1/2
     mattress with a beige linen duvet, a white sheet folded back and two pillows */
  (function () {
    var W = 63, Ln = 82.25, H = 36.25, FB = 12.625, hw = W / 2, hl = Ln / 2, ps = 2.75, parts = [], P = 'swedish_pine';
    [[-1, -1, FB], [1, -1, FB], [-1, 1, H], [1, 1, H]].forEach(function (q) {
      var x = q[0] * (hw - ps / 2), y = q[1] * (hl - ps / 2);
      parts.push(box([x, y, q[2] / 2], [ps, ps, q[2]], P, { bevel: 0.35 }));
    });
    parts.push(box([0, hl - ps / 2, H - 4.4], [W - 2 * ps + 0.2, 1.3, 6.6], P, { bevel: 0.25 }));                /* headboard boards */
    parts.push(box([0, hl - ps / 2, 22.4], [W - 2 * ps + 0.2, 1.3, 9.0], P, { bevel: 0.25 }));
    parts.push(box([0, -hl + ps / 2, FB - 3.3], [W - 2 * ps + 0.2, 1.3, 5.6], P, { bevel: 0.25 }));             /* footboard board */
    [-1, 1].forEach(function (sx) { parts.push(box([sx * (hw - 0.75), 0, 9.4], [1.3, Ln - 2 * ps + 0.2, 5.6], P, { bevel: 0.2 })); });
    parts.push(box([0, 0, 7.4], [W - 3, Ln - 6, 0.6], 'swedish_birch_lt', { inner: true, icon: false }));      /* the slats */
    var mw = 59.875, ml = 79.5, mz0 = 7.8, mz1 = 17.6, my = hl - ps - ml / 2 - 0.2;
    parts.push(box([0, my, (mz0 + mz1) / 2], [mw, ml, mz1 - mz0], 'swedish_mattress', { bevel: 1.6 }));
    var dy0 = my - ml / 2 - 0.6, dy1 = my + ml / 2 - 21;                                  /* the duvet: from over the foot to below the pillows */
    parts.push(box([0, (dy0 + dy1) / 2, mz1 - 3.2], [mw + 2.6, dy1 - dy0, 7.4], 'swedish_bedlinen', { bevel: 1.4 }));
    parts.push(box([0, dy1 - 3.2, mz1 + 1.1], [mw + 2.8, 7.4, 2.2], 'swedish_sheet', { bevel: 0.9 }));          /* the sheet turned down over it */
    parts.push(box([0, (dy0 + dy1) / 2 - 8, mz1 + 0.45], [mw + 2.2, (dy1 - dy0) - 18, 0.9], 'swedish_bedlinen', { bevel: 0.45, icon: false }));   /* the duvet's loft */
    parts.push(box([0, dy0 + 8.5, mz1 + 1.4], [mw + 3.2, 13, 1.6], 'swedish_throw', { bevel: 0.7, icon: false }));   /* a folded throw across the foot */
    [-1, 1].forEach(function (sx) {
      parts.push(blob([sx * 14.4, my + ml / 2 - 10.5, mz1 + 3.6], [26, 18, 7.2], 'swedish_pillow', { e: [0.6, 0.4], rx: 14 }));
      parts.push(blob([sx * 13.6, my + ml / 2 - 15.5, mz1 + 2.8], [20, 13, 5.6], 'swedish_bedlinen', { e: [0.6, 0.45], rx: 18 }));
    });
    put('swedish_bed_pine', { name: 'Bed, queen, solid pine, linen bedding', w: W, d: Ln, h: H, shape: 'rect', shadow: { k: 0.55, spread: 6 }, parts: parts });
  })();

  /* ------------------------------------------------------------------ nightstand, white-washed solid pine, a drawer over an open shelf (18 1/8 x 13 3/4 x 27 1/2) */
  (function () {
    var W = 18.125, D = 13.75, H = 27.5, hw = W / 2, hd = D / 2, parts = [], M = 'swedish_wash', t = 0.75;
    parts.push(box([0, 0, H - 0.5], [W, D, 1.0], M, { bevel: 0.2 }));
    [-1, 1].forEach(function (sx) { parts.push(box([sx * (hw - 0.6 - t / 2), 0.2, (H - 1) / 2], [t, D - 1.2, H - 1], M, { bevel: 0.1 })); });
    parts.push(box([0, hd - 0.9, (H - 1 + 3.2) / 2], [W - 2.4, 0.4, H - 1 - 3.2], 'swedish_wash_in', { inner: true, icon: false }));
    parts.push(box([0, 0.2, 3.6], [W - 2.6, D - 1.6, t], M, { icon: false }));                                    /* bottom shelf */
    parts.push(box([0, 0.2, 18.9], [W - 2.6, D - 1.6, t], M, { icon: false }));                                   /* under the drawer */
    parts.push(box([0, -hd + 0.8, 2.3], [W - 2.6, 0.8, 2.4], M, { icon: false }));                                /* the apron */
    parts.push(box([0, -hd + 0.75, 22.6], [W - 2.9, 0.75, 6.2], M, { bevel: 0.12 }));                             /* drawer front */
    parts.push(ball([0, -hd + 0.15, 22.6], [0.6, 0.5, 0.6], 'swedish_knob', { seg: 10, lat: 5, icon: false }));
    put('swedish_nightstand', { name: 'Nightstand, white-washed pine', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.45, spread: 3 }, parts: parts,
      tops: [[-hw, hw, -hd, hd, H]] });
  })();

  /* ------------------------------------------------------------------ dresser, three drawers, white-washed solid pine (42 1/2 x 19 5/8 x 37 3/4) */
  (function () {
    var W = 42.5, D = 19.625, H = 37.75, hw = W / 2, hd = D / 2, parts = [], M = 'swedish_wash', tz = H - 1.1;
    parts.push(box([0, 0, H - 0.55], [W, D, 1.1], M, { bevel: 0.25 }));
    parts.push(box([0, 0.3, (4.2 + tz) / 2], [W - 1.6, D - 1.6, tz - 4.2], M, { bevel: 0.15 }));                 /* the carcass */
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sy) {                                               /* the corner posts down to the feet */
      parts.push(box([sx * (hw - 1.4), sy * (hd - 1.4), tz / 2], [2.0, 2.0, tz], M, { bevel: 0.2 }));
    }); });
    var ap = []; for (var i = 0; i <= 20; i++) { var u = i / 20, xx = -hw + 2.4 + (W - 4.8) * u; ap.push([xx, 4.2 - 1.5 * Math.pow(Math.sin(Math.PI * u), 0.6)]); }
    ap.push([hw - 2.4, 4.2 + 0.01], [hw - 2.4, 4.6], [-hw + 2.4, 4.6]);
    parts.push(ext(ap.slice(0, 21).concat([[hw - 2.4, 4.6], [-hw + 2.4, 4.6]]), -hd + 0.6, -hd + 1.4, M, { plane: 'xz', icon: false }));   /* the shaped apron */
    var fz = [[25.6, 35.4], [15.4, 25.2], [5.2, 15.0]];
    fz.forEach(function (z) {
      parts.push(box([0, -hd + 0.55, (z[0] + z[1]) / 2], [W - 4.8, 0.9, z[1] - z[0]], M, { bevel: 0.15 }));
      parts.push(box([0, -hd + 0.05, (z[0] + z[1]) / 2], [W - 7.2, 0.1, z[1] - z[0] - 2.4], 'swedish_wash_in', { icon: false }));   /* a fine panel line */
      parts.push(box([0, -hd - 0.0, (z[0] + z[1]) / 2], [W - 7.6, 0.12, z[1] - z[0] - 2.8], M, { icon: false }));
      [-1, 1].forEach(function (sx) { parts.push(ball([sx * 10.2, -hd - 0.35, (z[0] + z[1]) / 2], [0.75, 0.6, 0.75], 'swedish_knob', { seg: 12, lat: 6, icon: false })); });
    });
    put('swedish_dresser', { name: 'Dresser, three drawers, white-washed pine', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.5, spread: 4 }, parts: parts,
      tops: [[-hw, hw, -hd, hd, H]] });
  })();

  /* ------------------------------------------------------------------ wardrobe, two doors, warm white, with a clothes rail inside (32 1/4 x 23 5/8 x 76 3/8)
     a painted carcass on a recessed base, a shallow cornice, two full-height doors with framed panels and round knobs */
  (function () {
    var W = 32.25, D = 23.625, H = 76.375, hw = W / 2, hd = D / 2, parts = [], M = 'swedish_wash', zb = 3.0, zt = H - 1.6, yf = -hd + 0.9;
    parts.push(box([0, 0.6, zb / 2], [W - 1.6, D - 2.4, zb], 'swedish_wash_in', { icon: false }));                  /* recessed base */
    parts.push(box([0, 0.4, (zb + zt) / 2], [W - 0.6, D - 1.6, zt - zb], M, { bevel: 0.15 }));                      /* carcass */
    parts.push(box([0, 0, H - 0.8], [W, D, 1.6], M, { bevel: 0.3 }));                                              /* cornice */
    parts.push(box([0, -0.2, H - 2.0], [W - 0.4, D - 0.6, 0.8], M, { bevel: 0.2, icon: false }));
    var dw = (W - 1.4) / 2, dz0 = zb + 0.4, dz1 = zt - 0.4, mid = dz0 + (dz1 - dz0) * 0.62;
    [-1, 1].forEach(function (sx) {
      var cx = sx * (dw / 2 + 0.12);
      parts.push(box([cx, yf - 0.35, (dz0 + dz1) / 2], [dw - 0.1, 0.8, dz1 - dz0], M, { bevel: 0.15 }));             /* door */
      [[dz0 + 3.0, mid - 1.5], [mid + 1.5, dz1 - 3.0]].forEach(function (z) {                                      /* two framed panels on each door */
        parts.push(box([cx, yf - 0.8, (z[0] + z[1]) / 2], [dw - 5.2, 0.1, z[1] - z[0]], 'swedish_wash_in', { icon: false }));
        parts.push(box([cx, yf - 0.85, (z[0] + z[1]) / 2], [dw - 5.8, 0.12, z[1] - z[0] - 0.6], M, { icon: false }));
      });
      parts.push(ball([sx * 1.9, yf - 1.3, mid], [0.7, 0.55, 0.7], 'swedish_knob', { seg: 12, lat: 6, icon: false }));
    });
    put('swedish_wardrobe', { name: 'Wardrobe, two doors, warm white', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.55, spread: 5 }, parts: parts });
  })();

  /* ------------------------------------------------------------------ floor lamp, a slim white fabric column (7 dia x 54) */
  (function () {
    var R = 3.5, H = 54, parts = [];
    parts.push(softDisc(0, 0, 0, 0.7, R, 0.25, 'swedish_white_mt'));
    parts.push(cyl(0, 0, 0.7, 5.2, 0.45, 'swedish_white_mt', { icon: false }));
    parts.push(lathe(0, 0, [[0, 5.0], [R - 0.05, 5.0], [R, 5.4], [R, H - 0.6], [R - 0.08, H], [0, H]], 'swedish_glow', { glow: true }));
    for (var z = 9; z < H - 2; z += 4.5) parts.push(cyl(0, 0, z, z + 0.08, R + 0.03, 'swedish_fabric_lamp', { icon: false }));   /* the shade's ribs */
    put('swedish_lamp_floor', { name: 'Floor lamp, white fabric column', w: 2 * R, d: 2 * R, h: H, shape: 'circle', shadow: { k: 0.4, spread: 3 }, parts: parts, light: { z: 34, lm: 380, glow: true } });
  })();

  /* ------------------------------------------------------------------ table lamp, white glass globe on a brass oval base (8 x 12 x 15) */
  (function () {
    var parts = [];
    parts.push(ball([0, 0, 0.35], [2.5, 3.5, 0.35], 'swedish_brass', { seg: 20, lat: 6 }));
    parts.push(box([0, 0, 0.35], [4.9, 6.9, 0.7], 'swedish_brass', { bevel: 0.3, icon: false }));
    parts.push(cyl(0, 0, 0.7, 6.6, 0.32, 'swedish_brass', { icon: false }));
    parts.push(cyl(0, 0, 6.2, 7.2, 1.0, 'swedish_brass', { icon: false }));
    parts.push(ball([0, 0, 10.9], [4.0, 6.0, 4.1], 'swedish_glow', { seg: 28, lat: 12, glow: true }));
    put('swedish_lamp_table', { name: 'Table lamp, white glass globe, brass base', w: 8, d: 12, h: 15, shape: 'rect', shadow: { k: 0.3, spread: 2 }, parts: parts, sits: true, light: { z: 10.9, lm: 160, glow: true } });
  })();

  /* ------------------------------------------------------------------ striped flatweave rug, black and warm white wool (67 x 94) */
  (function () {
    var W = 67, D = 94, th = 0.25, parts = [], n = 17, i, sw = (D - 6) / n;
    parts.push(box([0, 0, th / 2], [W, D, th], 'swedish_rug_cream', { bevel: 0.05 }));
    for (i = 0; i < n; i++) if (i % 2) parts.push(box([0, -D / 2 + 3 + sw * (i + 0.5), th + 0.01], [W - 0.2, sw, 0.03], 'swedish_rug_ink', { icon: true }));
    put('swedish_rug_striped', { name: 'Rug, flatweave, black and warm white stripes', w: W, d: D, h: th + 0.04, shape: 'rect', shadow: { k: 0, spread: 1 }, parts: parts, flat: true });
  })();

  /* ------------------------------------------------------------------ jute flatweave rug, natural (94 x 118) */
  (function () {
    var W = 94, D = 118, th = 0.3, parts = [], i;
    parts.push(box([0, 0, th / 2], [W, D, th], 'swedish_jute', { bevel: 0.06 }));
    [[W - 1, 1.2, 0, D / 2 - 3.2], [W - 1, 1.2, 0, -D / 2 + 3.2], [1.2, D - 7.6, W / 2 - 3.2, 0], [1.2, D - 7.6, -W / 2 + 3.2, 0]].forEach(function (b) {
      parts.push(box([b[2], b[3], th + 0.01], [b[0], b[1], 0.03], 'swedish_jute_dk', { icon: false }));
    });
    for (i = 1; i < 26; i++) parts.push(box([0, -D / 2 + 5 + (D - 10) * i / 26, th + 0.005], [W - 9, 0.18, 0.02], 'swedish_jute_dk', { icon: false }));
    put('swedish_rug_jute', { name: 'Rug, flatweave jute, natural', w: W, d: D, h: th + 0.04, shape: 'rect', shadow: { k: 0, spread: 1 }, parts: parts, flat: true });
  })();

  /* ------------------------------------------------------------------ sheepskin, warm white (22 x 33) */
  (function () {
    var W = 22, D = 33, parts = [], pts = [], i;
    for (i = 0; i < 40; i++) {
      var a = i / 40 * Math.PI * 2, r = 1 + 0.06 * Math.sin(a * 5 + 0.7) + 0.04 * Math.sin(a * 9 + 2.1);
      var leg4 = 0.10 * Math.pow(Math.abs(Math.sin(2 * a)), 6);                               /* the four leg points */
      pts.push([Math.cos(a) * (W / 2 - 1.4) * (r + leg4), Math.sin(a) * (D / 2 - 1.6) * (r * 0.97 + leg4 * 0.6)]);
    }
    parts.push(ext(pts, 0, 0.55, 'swedish_sheepskin', { plane: 'xy', bevel: 0.25 }));
    [[0, 0, 15, 26], [-3.5, 7, 8, 9], [3.6, -6.5, 8, 10], [0, -12, 9, 6], [0.5, 12.5, 8, 5]].forEach(function (q, k) {
      parts.push(blob([q[0], q[1], 0.65], [q[2], q[3], 1.5 - k * 0.12], 'swedish_sheepskin', { e: [0.5, 0.7], icon: k === 0 }));
    });
    put('swedish_sheepskin', { name: 'Sheepskin, warm white', w: W, d: D, h: 1.5, shape: 'rect', shadow: { k: 0, spread: 1 }, parts: parts, flat: true });
  })();

  /* ------------------------------------------------------------------ framed orchard prints (16 1/4 x 20, light wood frame) */
  var PR = { w: 16.25, h: 20, d: 1.0, frame: 0.85, inset: 0.35 };
  function framedPrint(art) {
    var w = PR.w / 2, d = PR.d / 2, f = PR.frame, h = PR.h, parts = [], F = 'swedish_frame', yf = -d + PR.inset;
    parts.push(box([0, 0, h - f / 2], [PR.w, PR.d, f], F, { bevel: 0.08 }));
    parts.push(box([0, 0, f / 2], [PR.w, PR.d, f], F, { bevel: 0.08 }));
    parts.push(box([-w + f / 2, 0, h / 2], [f, PR.d, h - 2 * f + 0.02], F, { bevel: 0.08 }));
    parts.push(box([w - f / 2, 0, h / 2], [f, PR.d, h - 2 * f + 0.02], F, { bevel: 0.08 }));
    parts.push(box([0, d - 0.15, h / 2], [PR.w - 2 * f + 0.1, 0.3, h - 2 * f + 0.1], F, { icon: false }));
    parts.push(box([0, yf + 0.01, h / 2], [PR.w - 2 * f, 0.02, h - 2 * f], art, { icon: false }));               /* the picture: its front face at yf */
    return parts;
  }
  put('swedish_print_orchard_a', { name: 'Print, orchard plate, framed', w: PR.w, d: PR.d, h: PR.h, shape: 'rect', shadow: { k: 0, spread: 1 }, parts: framedPrint('swedish_print_a'), flat: true, decor: true });
  put('swedish_print_orchard_b', { name: 'Print, orchard plate, framed', w: PR.w, d: PR.d, h: PR.h, shape: 'rect', shadow: { k: 0, spread: 1 }, parts: framedPrint('swedish_print_b'), flat: true, decor: true });

  /* ------------------------------------------------------------------ vase, a tall grooved warm white cylinder with twigs (4 3/4 dia x 9) */
  (function () {
    var R = 2.375, H = 9, pr = [[0, 0], [R - 0.15, 0], [R, 0.25]], z, parts = [];
    for (z = 0.6; z < 4.6; z += 0.5) pr.push([R - 0.12, z], [R, z + 0.25]);                                   /* the grooves of the lower half */
    pr.push([R, H - 0.15], [R - 0.2, H], [R - 0.45, H], [R - 0.45, H - 2], [0, H - 2]);
    parts.push(lathe(0, 0, pr, 'swedish_ceramic', { smooth: false }));
    [[0.4, 0.2, -0.6, -2.6, 21], [-0.5, 0.3, 2.8, 1.2, 19], [0.2, -0.5, 1.2, 3.6, 23], [-0.2, -0.2, -2.4, 2.4, 17]].forEach(function (q, k) {
      var tip = [q[2], q[3], q[4]], mid = [q[0] + q[2] * 0.45, q[1] + q[3] * 0.45, 13 + k];
      parts.push(tube([[q[0], q[1], H - 1.5], mid, tip], 0.09, 'swedish_twig', { seg: 5, icon: false }));
      for (var j = 0; j < 5; j++) {
        var f = 0.35 + j * 0.14, p = [mid[0] + (tip[0] - mid[0]) * f, mid[1] + (tip[1] - mid[1]) * f, mid[2] + (tip[2] - mid[2]) * f];
        parts.push(ball([p[0] + (j % 2 ? 0.5 : -0.5), p[1], p[2]], [0.55, 0.3, 0.9], j % 2 ? 'swedish_leaf_sm' : 'swedish_leaf', { seg: 6, lat: 4, icon: false }));
      }
    });
    put('swedish_vase', { name: 'Vase, warm white ceramic, with twigs', w: 2 * R, d: 2 * R, h: H, shape: 'circle', shadow: { k: 0.25, spread: 1 }, parts: parts, flat: true, decor: true, sits: true });
  })();

  /* ------------------------------------------------------------------ olive tree in a pot (pot 7 1/2 dia, 59 high) */
  (function () {
    var R = 3.75, H = 59, parts = [], k;
    parts.push(lathe(0, 0, [[0, 0], [R - 0.5, 0], [R - 0.25, 0.4], [R, 6.4], [R + 0.05, 7.0], [R - 0.4, 7.0], [R - 0.45, 6.4], [0, 6.4]], 'swedish_pot', { smooth: false }));
    parts.push(cyl(0, 0, 6.2, 6.5, R - 0.45, 'swedish_soil', { icon: false }));
    var stem = [[0, 0, 6], [0.4, 0.2, 16], [-0.5, 0.4, 26], [0.3, -0.2, 33]];
    parts.push(tube(stem, 0.6, 'swedish_bark', { seg: 8 }));
    var br = [[[0.3, -0.2, 33], [-4.5, 1.5, 41], [-8, 2, 47]], [[0.3, -0.2, 33], [4.2, -1.0, 42], [7.5, -2.5, 49]], [[0.3, -0.2, 33], [0.8, 2.4, 44], [1.2, 3.5, 54]], [[-0.2, 0.3, 30], [-2.5, -3.2, 39], [-3.5, -5.5, 45]]];
    br.forEach(function (b) { parts.push(tube(b, 0.32, 'swedish_bark', { seg: 6, icon: false })); });
    var rr = rnd(77), tips = [[-8, 2, 47], [7.5, -2.5, 49], [1.2, 3.5, 54], [-3.5, -5.5, 45], [0.4, 0, 46]];
    tips.forEach(function (t, i) {                                                      /* loose clusters of narrow grey-green leaves round each branch end */
      for (k = 0; k < 16; k++) {
        var a = rr() * Math.PI * 2, el = (rr() - 0.35) * Math.PI * 0.7, r = 2 + rr() * 5.2;
        var c = [t[0] + Math.cos(a) * Math.cos(el) * r, t[1] + Math.sin(a) * Math.cos(el) * r, t[2] + Math.sin(el) * r * 0.9 + 1.5];
        parts.push(blob(c, [2.6 + rr() * 1.4, 1.5 + rr() * 0.8, 1.5 + rr() * 0.6], k % 3 === 0 ? 'swedish_leaf_dk' : (k % 3 === 1 ? 'swedish_leaf' : 'swedish_leaf_sm'),
          { e: [0.8, 0.8], rz: rr() * 180, seg: 8, lat: 5, icon: i === 0 && k === 0 }));
      }
    });
    put('swedish_olive_tree', { name: 'Olive tree in a pot', w: 2 * R, d: 2 * R, h: H, shape: 'circle', shadow: { k: 0.3, spread: 6 }, parts: parts });
  })();

  /* ------------------------------------------------------------------ the prints' pictures, drawn here */
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  /* a vintage orchard plate: a mat, aged paper, a bearing branch with leaves, a plate number and a two-line caption */
  function drawPrint(kind) {
    var W = 578, H = 734, cv = canvas(W, H), g = cv.getContext('2d');           /* 40 px to the inch of the 14.45 x 18.3 in picture */
    if (!g) return null;
    var r = rnd(kind === 'a' ? 1712 : 2903), i;
    g.fillStyle = '#f6f3ec'; g.fillRect(0, 0, W, H);                             /* the white mat */
    var px = 66, py = 70, pw = W - 2 * px, ph = H - 2 * py - 10;
    g.fillStyle = '#efe4cc'; g.fillRect(px, py, pw, ph);                          /* the plate's paper */
    for (i = 0; i < 70; i++) {                                                    /* foxing and age */
      var x = px + r() * pw, y = py + r() * ph, rad = 20 + r() * 70, gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(170,130,80,' + (0.03 + r() * 0.04) + ')'); gr.addColorStop(1, 'rgba(170,130,80,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.strokeStyle = 'rgba(80,60,40,.35)'; g.lineWidth = 1.2; g.strokeRect(px - 0.5, py - 0.5, pw + 1, ph + 1);
    g.strokeStyle = 'rgba(80,60,40,.45)'; g.lineWidth = 1; g.strokeRect(px + 16, py + 16, pw - 32, ph - 32);
    function leaf(x, y, len, wid, ang, col) {
      g.save(); g.translate(x, y); g.rotate(ang);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.45, -wid, len, 0); g.quadraticCurveTo(len * 0.45, wid, 0, 0); g.closePath();
      var lg = g.createLinearGradient(0, -wid, 0, wid); lg.addColorStop(0, col[0]); lg.addColorStop(1, col[1]);
      g.fillStyle = lg; g.fill(); g.strokeStyle = 'rgba(40,50,25,.55)'; g.lineWidth = 1; g.stroke();
      g.beginPath(); g.moveTo(2, 0); g.lineTo(len * 0.95, 0); g.strokeStyle = 'rgba(230,235,200,.6)'; g.lineWidth = 1.1; g.stroke();
      for (var k = 1; k < 6; k++) { g.beginPath(); g.moveTo(len * k / 6.5, 0); g.lineTo(len * k / 6.5 + len * 0.09, (k % 2 ? -1 : 1) * wid * 0.55); g.strokeStyle = 'rgba(40,55,25,.35)'; g.lineWidth = 0.8; g.stroke(); }
      g.restore();
    }
    function drupe(x, y, rx, ry, ang, c0, c1, c2) {
      g.save(); g.translate(x, y); g.rotate(ang);
      g.beginPath();
      if (kind === 'a') { g.moveTo(0, -ry); g.bezierCurveTo(rx * 0.55, -ry, rx * 0.45, -ry * 0.25, rx, ry * 0.35); g.bezierCurveTo(rx * 1.05, ry * 1.05, -rx * 1.05, ry * 1.05, -rx, ry * 0.35); g.bezierCurveTo(-rx * 0.45, -ry * 0.25, -rx * 0.55, -ry, 0, -ry); }
      else g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      var fg = g.createRadialGradient(-rx * 0.35, -ry * 0.1, rx * 0.1, 0, ry * 0.2, rx * 1.3);
      fg.addColorStop(0, c0); fg.addColorStop(0.55, c1); fg.addColorStop(1, c2);
      g.fillStyle = fg; g.fill(); g.strokeStyle = 'rgba(60,35,20,.45)'; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = 'rgba(255,255,240,.35)'; g.beginPath(); g.ellipse(-rx * 0.38, -ry * 0.05, rx * 0.12, ry * 0.2, -0.3, 0, Math.PI * 2); g.fill();
      for (var k = 0; k < 40; k++) { g.fillStyle = 'rgba(90,60,30,.18)'; g.fillRect((r() - 0.5) * rx * 1.4, (r() - 0.2) * ry * 1.2, 1.4, 1.4); }
      g.restore();
    }
    var cx = W / 2, top = py + 70;
    g.lineCap = 'round';
    if (kind === 'a') {                                                           /* pears on a branch */
      g.strokeStyle = '#6b4f36'; g.lineWidth = 7;
      g.beginPath(); g.moveTo(cx - 150, top + 20); g.bezierCurveTo(cx - 60, top + 30, cx + 20, top + 10, cx + 150, top + 60); g.stroke();
      g.lineWidth = 3.5; g.beginPath(); g.moveTo(cx - 40, top + 22); g.quadraticCurveTo(cx - 70, top + 120, cx - 75, top + 175); g.stroke();
      g.beginPath(); g.moveTo(cx + 60, top + 28); g.quadraticCurveTo(cx + 75, top + 150, cx + 70, top + 240); g.stroke();
      leaf(cx - 120, top + 22, 120, 34, -0.5, ['#7d8f4e', '#4f6232']); leaf(cx - 10, top + 20, 110, 30, -1.2, ['#86985a', '#566a36']);
      leaf(cx + 100, top + 48, 115, 32, 0.4, ['#7a8c4a', '#4c5f30']); leaf(cx + 20, top + 25, 100, 28, 0.9, ['#8fa062', '#5a6d3a']);
      drupe(cx - 75, top + 255, 62, 82, 0.12, '#f2e48e', '#d9b74f', '#a9782f');
      drupe(cx + 70, top + 330, 70, 92, -0.1, '#efe08a', '#cfae48', '#9c6c2a');
      g.fillStyle = 'rgba(190,90,50,.25)'; g.beginPath(); g.ellipse(cx + 95, top + 345, 34, 50, 0, 0, Math.PI * 2); g.fill();
      leaf(cx - 160, top + 380, 90, 26, 0.2, ['#8fa062', '#5a6d3a']);
      drupe(cx - 120, top + 450, 40, 32, 0, '#efe6c6', '#d8c79a', '#b09867');     /* a cut half */
    } else {                                                                      /* plums on a branch */
      g.strokeStyle = '#5e4632'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(cx + 160, top + 10); g.bezierCurveTo(cx + 60, top + 40, cx - 30, top + 30, cx - 150, top + 90); g.stroke();
      g.lineWidth = 3; [[cx + 70, top + 33, cx + 55, top + 190], [cx - 10, top + 40, cx - 30, top + 230], [cx - 90, top + 65, cx - 110, top + 200]].forEach(function (s) {
        g.beginPath(); g.moveTo(s[0], s[1]); g.quadraticCurveTo(s[0] - 10, (s[1] + s[3]) / 2, s[2], s[3]); g.stroke();
      });
      leaf(cx + 130, top + 18, 110, 30, 0.6, ['#6f8a4f', '#455f30']); leaf(cx + 20, top + 36, 120, 32, -0.9, ['#7c9558', '#4d6834']);
      leaf(cx - 70, top + 60, 105, 28, 1.1, ['#6f8a4f', '#455f30']); leaf(cx - 140, top + 90, 100, 28, -0.4, ['#86a062', '#56703a']);
      drupe(cx + 55, top + 240, 52, 58, 0.1, '#b78ab5', '#6c3f78', '#3a1f45');
      drupe(cx - 30, top + 285, 56, 62, -0.15, '#c493bd', '#74437f', '#3d2048');
      drupe(cx - 110, top + 250, 48, 54, 0.2, '#ad83b0', '#663a72', '#361c40');
      drupe(cx + 30, top + 420, 42, 46, 0, '#e8c86a', '#c79a3a', '#8e6424');      /* a yellow one beside */
      leaf(cx + 110, top + 420, 90, 24, -0.3, ['#7c9558', '#4d6834']);
    }
    g.fillStyle = '#4a3a2c'; g.textAlign = 'center';
    g.font = 'italic 22px Newsreader, Georgia, "Times New Roman", serif';
    g.fillText(kind === 'a' ? 'Pyrus communis' : 'Prunus domestica', cx, py + ph - 52);
    g.font = '13px Georgia, "Times New Roman", serif';
    g.fillText(kind === 'a' ? 'PL. XII  ·  POIRE' : 'PL. XXIV  ·  PRUNE', cx, py + ph - 30);
    g.font = '12px Georgia, serif'; g.textAlign = 'right'; g.fillText(kind === 'a' ? '12' : '24', px + pw - 26, py + 36);
    return cv;
  }
  function textures(world, K) {
    if (!world || !world.tex || !K || !K.CanvasTex) return;
    var like = world.tex.lvp || world.tex.walnut || null, fw = PR.w - 2 * PR.frame, fh = PR.h - 2 * PR.frame, yf = -PR.d / 2 + PR.inset;
    ['a', 'b'].forEach(function (k) {
      var name = 'swedish_print_' + k;
      if (world.tex[name]) return;
      var cv = drawPrint(k);
      C.ITEMS[k === 'a' ? 'swedish_print_orchard_a' : 'swedish_print_orchard_b'].unseen = !cv;
      if (!cv) return;
      var t = new K.CanvasTex(cv);
      if (like) t.colorSpace = like.colorSpace;
      t.wrapS = t.wrapT = 1001;
      t.anisotropy = world.maxAniso || 1;
      t.repeat.set(1 / fw, 1 / fh); t.offset.set(0.5 - yf / fw, -PR.frame / fh);        /* a wall face: u = x + y, v = z */
      t.needsUpdate = true;
      world.tex[name] = t;
    });
  }
  function release(world) {
    ['swedish_print_a', 'swedish_print_b'].forEach(function (k) { if (world && world.tex && world.tex[k]) { world.tex[k].dispose(); delete world.tex[k]; } });
  }
  window.SSStyleHooks = window.SSStyleHooks || {};
  window.SSStyleHooks.swedish = { textures: textures, release: release, draw: drawPrint };
})();
