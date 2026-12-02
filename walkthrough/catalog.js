/* Sidesuites furniture catalog (set chosen 2026-12-01).
   One source for the planner (top-view icons), the 3D walkthrough (meshes) and the
   photoreal pipeline (meshes exported from here with node).
   Units: inches. Item-local frame: origin at the footprint centre on the floor,
   +x = width, +y = back of the piece (bed head, chair back, the wall side of a cabinet), +z = up.
   Sizes, finishes and prices are the sellers' own, read from each product page on 2026-12-01.
   The shapes are built here from those sizes and the product photos; they are not the makers' 3D files. */
(function (root) {
  'use strict';

  /* soft: [subdivision levels, wrinkle depth in inches, wrinkle size in metres] for the photoreal pipeline */
  var MATS = {
    /* shared */
    dark:          { color: '#1c1c1e', rough: 0.8,  metal: 0.0, env: 0.0 },
    rubber:        { color: '#131314', rough: 0.9,  metal: 0.0, env: 0.0 },
    chrome:        { color: '#e9eaec', rough: 0.07, metal: 1.0, env: 1.25 },
    alu:           { color: '#d3d5d8', rough: 0.2,  metal: 1.0, env: 1.0 },
    alu_black:     { color: '#1a1a1c', rough: 0.36, metal: 0.5, env: 0.45 },
    zinc:          { color: '#b3b7bc', rough: 0.45, metal: 1.0, env: 0.7 },
    /* Eames lounge chair and ottoman */
    palisander:    { color: '#532a1a', rough: 0.3,  metal: 0.0, env: 0.35, wood: 1, grain: 2.0 },
    leather_black: { color: '#17171a', rough: 0.4,  metal: 0.0, env: 0.3, leather: 1, soft: [1, 0.1, 0.09] },
    /* Thuma bed */
    thuma_walnut:  { color: '#6f4630', rough: 0.5,  metal: 0.0, env: 0.15, wood: 1 },
    slat:          { color: '#d9c7a3', rough: 0.7,  metal: 0.0, env: 0.05 },
    mattress:      { color: '#f1efea', rough: 0.95, metal: 0.0, env: 0.0, fabric: 1, soft: [2, 0.0, 0.2] },
    duvet:         { color: '#ebe7de', rough: 1.0,  metal: 0.0, env: 0.0, fabric: 1, soft: [2, 0.5, 0.22] },
    sheet:         { color: '#f3f1ec', rough: 1.0,  metal: 0.0, env: 0.0, fabric: 1, soft: [2, 0.25, 0.22] },
    pillow:        { color: '#f4f2ee', rough: 1.0,  metal: 0.0, env: 0.0, fabric: 1, soft: [1, 0.3, 0.2] },
    /* folding dining table and the chair pictured with it */
    table_walnut:  { color: '#6f3d27', rough: 0.42, metal: 0.0, env: 0.2, wood: 1 },
    leather_cognac:{ color: '#853f20', rough: 0.45, metal: 0.0, env: 0.25, leather: 1, soft: [1, 0.05, 0.07] },
    cane:          { color: '#d8b67a', rough: 0.75, metal: 0.0, env: 0.05, cane: 1 },
    /* Eames storage unit */
    ply:           { color: '#dcbf93', rough: 0.5,  metal: 0.0, env: 0.15, wood: 1 },
    ply_edge:      { color: '#c8a777', rough: 0.6,  metal: 0.0, env: 0.05, plyEdge: 1 },
    esu_black:     { color: '#1c1c1d', rough: 0.45, metal: 0.0, env: 0.2 },
    esu_tan:       { color: '#d5c6ba', rough: 0.6,  metal: 0.0, env: 0.08 },
    /* triangle coffee table */
    cherry:        { color: '#74321b', rough: 0.28, metal: 0.0, env: 0.4, wood: 1, grain: 1.1 },
    glass:         { color: '#e3f0ec', rough: 0.0,  metal: 0.0, env: 1.0, kind: 'glass', alpha: 0.3 },
    glass_edge:    { color: '#7fb3a6', rough: 0.08, metal: 0.0, env: 0.9, alpha: 0.75, glassEdge: 1 },
    /* caterpillar sofa */
    pu_black:      { color: '#151517', rough: 0.5,  metal: 0.0, env: 0.22, leather: 1, soft: [2, 0.4, 0.15] },
    /* Kubus steel units */
    kubus_ruby:    { color: '#8c1418', rough: 0.38, metal: 0.0, env: 0.3 },
    kubus_orange:  { color: '#dc4f12', rough: 0.38, metal: 0.0, env: 0.3 },
    /* second batch (December 1, 2026) */
    leather_tan:   { color: '#a8632c', rough: 0.42, metal: 0.0, env: 0.28, leather: 1, soft: [1, 0.04, 0.08] },
    marble:        { color: '#edebe7', rough: 0.22, metal: 0.0, env: 0.35, marble: 1 },
    steel_raw:     { color: '#c6c8ca', rough: 0.34, metal: 1.0, env: 0.85 },
    cherry_light:  { color: '#9a5226', rough: 0.36, metal: 0.0, env: 0.25, wood: 1, grain: 1.0 },
    lafer_walnut:  { color: '#4b2f21', rough: 0.45, metal: 0.0, env: 0.2, wood: 1 },
    cowhide:       { color: '#8b5631', rough: 0.9,  metal: 0.0, env: 0.0, fabric: 1, cowhide: 1, soft: [1, 0.15, 0.12] },
    leather_dark:  { color: '#3a2317', rough: 0.5,  metal: 0.0, env: 0.2, leather: 1 },
    haver_walnut:  { color: '#6a4530', rough: 0.5,  metal: 0.0, env: 0.15, wood: 1 },
    murphy_walnut: { color: '#5b3424', rough: 0.45, metal: 0.0, env: 0.18, wood: 1 },
    honey_wood:    { color: '#b8742f', rough: 0.5,  metal: 0.0, env: 0.15, wood: 1 },
    leather_red:   { color: '#b3191e', rough: 0.4,  metal: 0.0, env: 0.3, leather: 1, ribbed: 1, soft: [1, 0.03, 0.06] },
    yowos_orange:  { color: '#ef8a1e', rough: 0.45, metal: 0.0, env: 0.2 },
    rug_yellow:    { color: '#e6cf4b', rough: 1.0,  metal: 0.0, env: 0.0, fabric: 1 },
    rug_brown:     { color: '#6a3d29', rough: 1.0,  metal: 0.0, env: 0.0, fabric: 1 },
    rug_blue:      { color: '#3f8fd1', rough: 1.0,  metal: 0.0, env: 0.0, fabric: 1 },
    rug_terra:     { color: '#bd6b3f', rough: 1.0,  metal: 0.0, env: 0.0, fabric: 1 },
    rug_brick:     { color: '#9c3027', rough: 1.0,  metal: 0.0, env: 0.0, fabric: 1 },
    rug_cream:     { color: '#ecdcbc', rough: 1.0,  metal: 0.0, env: 0.0, fabric: 1 },
    rug_rust:      { color: '#c8452e', rough: 1.0,  metal: 0.0, env: 0.0, fabric: 1 },
    rug_rust_lt:   { color: '#cd4c33', rough: 1.0,  metal: 0.0, env: 0.0, fabric: 1 },
    rug_rust_dk:   { color: '#c2402a', rough: 1.0,  metal: 0.0, env: 0.0, fabric: 1 },
    leather_cognac: { color: '#7c4627', rough: 0.5,  metal: 0.0, env: 0.2,  leather: 1, soft: [1, 0.04, 0.08] },
    leather_green:  { color: '#2c4a2b', rough: 0.4,  metal: 0.0, env: 0.3,  leather: 1, soft: [1, 0.04, 0.08] },
    leather_oxblood: { color: '#4c1b1f', rough: 0.42, metal: 0.0, env: 0.3, leather: 1, soft: [1, 0.04, 0.08] },
    nook_brown:    { color: '#7a4a2c', rough: 0.5,  metal: 0.0, env: 0.15, wood: 1 },
    screen_brown:  { color: '#5c2f1e', rough: 0.4,  metal: 0.0, env: 0.2,  wood: 1 },
    screen_cream:  { color: '#e4dac6', rough: 0.95, metal: 0.0, env: 0.0,  fabric: 1 },
    rug_cocoa:     { color: '#6d412c', rough: 1.0,  metal: 0.0, env: 0.0,  fabric: 1 },
    rug_slate:     { color: '#8ea2ad', rough: 1.0,  metal: 0.0, env: 0.0,  fabric: 1 },
    rug_mist:      { color: '#cdd0cb', rough: 1.0,  metal: 0.0, env: 0.0,  fabric: 1 },
    cast_nickel:   { color: '#3c3e43', rough: 0.45, metal: 0.9,  env: 0.6 },
    soil:          { color: '#2a1d14', rough: 1.0,  metal: 0.0, env: 0.0 },
    bark:          { color: '#5a4030', rough: 0.9,  metal: 0.0, env: 0.0 },
    leaf_green:    { color: '#2e6a2b', rough: 0.45, metal: 0.0, env: 0.2 },
    tonstad_oak:   { color: '#c9a271', rough: 0.55, metal: 0.0, env: 0.12, wood: 1, grain: 0.7 },
    pru_white:     { color: '#efefec', rough: 0.5,  metal: 0.0, env: 0.15 },
    pru_oak:       { color: '#b49a78', rough: 0.55, metal: 0.0, env: 0.12, wood: 1, grain: 0.6 },
    mirror:        { color: '#e9edee', rough: 0.03, metal: 1.0, env: 1.0 },
    pax_white:     { color: '#eeede8', rough: 0.55, metal: 0.0, env: 0.15 },
    pax_shade:     { color: '#e6e4de', rough: 0.6,  metal: 0.0, env: 0.1 },
    pax_groove:    { color: '#cfccc4', rough: 0.7,  metal: 0.0, env: 0.0 },
    bamboo:        { color: '#c9a06a', rough: 0.5,  metal: 0.0, env: 0.15, wood: 1, grain: 0.6 },
    /* IKEA lamp (kept from the first set) */
    ps_yellow:     { color: '#f2c21c', rough: 0.4,  metal: 0.0, env: 0.35 },
    lamp_glow:     { color: '#fff1d6', rough: 0.5,  metal: 0.0, env: 0.0, kind: 'glow' }
  };

  /* ------------------------------------------------------------------ small vector and curve helpers */
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  function unit(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function sgnpow(v, e) { return (v < 0 ? -1 : 1) * Math.pow(Math.abs(v), e); }
  /* a point on the unit superellipse at polar angle th; e = 1 is a circle, small e is squarer */
  function sup(th, e) {
    var c = Math.cos(th), s = Math.sin(th), k = Math.pow(Math.pow(Math.abs(c), 2 / e) + Math.pow(Math.abs(s), 2 / e), -e / 2);
    return [c * k, s * k];
  }
  function crPoint(P, i, t) {                              /* Catmull-Rom between P[i] and P[i+1], ends held */
    var p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[Math.min(P.length - 1, i + 1)], p3 = P[Math.min(P.length - 1, i + 2)], out = [], k;
    for (k = 0; k < p1.length; k++) {
      out.push(0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t));
    }
    return out;
  }
  function dist(a, b) { var s = 0; for (var k = 0; k < a.length; k++) s += (a[k] - b[k]) * (a[k] - b[k]); return Math.sqrt(s); }
  /* n + 1 points evenly spaced along the smooth curve through P (2D or 3D) */
  function resample(P, n) {
    var fine = [], i, s, L = [0], out = [], j = 0, k;
    for (i = 0; i < P.length - 1; i++) for (s = 0; s < 8; s++) fine.push(crPoint(P, i, s / 8));
    fine.push(P[P.length - 1].slice());
    for (i = 1; i < fine.length; i++) L.push(L[i - 1] + dist(fine[i], fine[i - 1]));
    var total = L[L.length - 1];
    for (i = 0; i <= n; i++) {
      var t = total * i / n; while (j < L.length - 2 && L[j + 1] < t) j++;
      var f = (t - L[j]) / Math.max(1e-9, L[j + 1] - L[j]), q = [];
      for (k = 0; k < fine[j].length; k++) q.push(fine[j][k] + (fine[j + 1][k] - fine[j][k]) * f);
      out.push(q);
    }
    return out;
  }
  /* closed smooth outline through P (2D), n points */
  function loop(P, n) {
    var m = P.length, fine = [], i, s, L = [0], out = [], j = 0;
    for (i = 0; i < m; i++) for (s = 0; s < 8; s++) {
      var p0 = P[(i + m - 1) % m], p1 = P[i], p2 = P[(i + 1) % m], p3 = P[(i + 2) % m], t = s / 8, q = [];
      for (var k = 0; k < 2; k++) q.push(0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t));
      fine.push(q);
    }
    fine.push(fine[0]);
    for (i = 1; i < fine.length; i++) L.push(L[i - 1] + dist(fine[i], fine[i - 1]));
    var total = L[L.length - 1];
    for (i = 0; i < n; i++) {
      var tt = total * i / n; while (j < L.length - 2 && L[j + 1] < tt) j++;
      var f = (tt - L[j]) / Math.max(1e-9, L[j + 1] - L[j]);
      out.push([fine[j][0] + (fine[j + 1][0] - fine[j][0]) * f, fine[j][1] + (fine[j + 1][1] - fine[j][1]) * f]);
    }
    return out;
  }
  /* side-view paths are [y, z] lists, front to back or bottom to top; the normal points to the sitter's side */
  function frames2(R) {
    return R.map(function (p, i) {
      var a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], ty = b[0] - a[0], tz = b[1] - a[1], l = Math.sqrt(ty * ty + tz * tz) || 1;
      return { p: p, t: [ty / l, tz / l], n: [-tz / l, ty / l] };
    });
  }
  function offsetPath(path, d, e0, e1) {
    var F = frames2(resample(path, 10)), out = F.map(function (f) { return [f.p[0] + f.n[0] * d, f.p[1] + f.n[1] * d]; }), n = out.length - 1;
    out[0] = [out[0][0] - F[0].t[0] * (e0 || 0), out[0][1] - F[0].t[1] * (e0 || 0)];
    out[n] = [out[n][0] + F[n].t[0] * (e1 || 0), out[n][1] + F[n].t[1] * (e1 || 0)];
    return out;
  }
  function pathAt(path, f) { var F = frames2(resample(path, 40)); return F[Math.max(0, Math.min(40, Math.round(f * 40)))]; }
  function rrect(w, d, r, n) {                             /* rounded rectangle outline, counter-clockwise */
    var out = [], hw = w / 2, hd = d / 2, k, a; n = n || 5; r = Math.min(r, hw, hd);
    [[hw - r, hd - r, 0], [-(hw - r), hd - r, 90], [-(hw - r), -(hd - r), 180], [hw - r, -(hd - r), 270]].forEach(function (c) {
      for (k = 0; k <= n; k++) { a = (c[2] + 90 * k / n) * Math.PI / 180; out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); }
    });
    return out;
  }

  /* ------------------------------------------------------------------ part helpers (data only) */
  function opt(p, o) { if (o) for (var k in o) p[k] = o[k]; return p; }
  function box(c, s, mat, o) { return opt({ t: 'box', c: c, s: s, mat: mat }, o); }
  function lathe(x, y, profile, mat, o) { return opt({ t: 'lathe', x: x, y: y, profile: profile, mat: mat }, o); }
  function cyl(x, y, z0, z1, r, mat, o) { return lathe(x, y, [[0, z0], [r, z0], [r, z1], [0, z1]], mat, o); }
  function leg(b, t, rb, rt, mat) { return { t: 'leg', b: b, tp: t, rb: rb, rt: rt, mat: mat }; }
  /* a disc with rounded top and bottom edges */
  function softDisc(x, y, z0, z1, r, e, mat, o) {
    var pr = [[0, z0]], n = 4, i, a;
    for (i = 0; i <= n; i++) { a = (-Math.PI / 2) + (Math.PI / 2) * (i / n); pr.push([r - e + e * Math.cos(a), z0 + e + e * Math.sin(a)]); }
    for (i = 0; i <= n; i++) { a = (Math.PI / 2) * (i / n); pr.push([r - e + e * Math.cos(a), z1 - e + e * Math.sin(a)]); }
    pr.push([0, z1]);
    var p = lathe(x, y, pr, mat, o); p.smooth = true; return p;
  }
  /* round tube along 3D points; fillet rounds the bends */
  function tube(pts, r, mat, o) { return opt({ t: 'tube', pts: pts, r: r, mat: mat }, o); }
  function ball(c, r, mat, o) { return opt({ t: 'ball', c: c, r: typeof r === 'number' ? [r, r, r] : r, mat: mat }, o); }
  /* cushion-like solid: c centre, s full sizes, e [side squareness, plan squareness] (1 round, small square) */
  function blob(c, s, mat, o) { return opt({ t: 'blob', c: c, s: s, mat: mat }, o); }
  /* outline pts pushed from a0 to a1; plane 'xy' rises along z, 'yz' runs along x, 'xz' runs along y */
  function ext(pts, a0, a1, mat, o) { return opt({ t: 'ext', pts: pts, a0: a0, a1: a1, mat: mat }, o); }
  /* a plate or cushion bent along a side-view path: hw half width, th thickness, r plan corner radius,
     dish = how far the side edges curl toward the sitter, pw = squareness of the cross-section */
  function shell(path, hw, th, mat, o) { return opt({ t: 'shell', path: path, hw: hw, th: th, mat: mat }, o); }

  /* a thick folded cushion: a closed side-view outline (prof) drawn in toward a centre line (skel) at both sides so the ends are round;
     hw [z0, half width, z1, half width] narrows it with height; seamsX are stitched lines running front to back,
     creases [y, z, depth, width] are folds running across */
  function loft(prof, skel, mat, o) { return opt({ t: 'loft', prof: prof, skel: skel, mat: mat }, o); }

  var ITEMS = {};

  /* cast-aluminium star base: n blades around (cx, cy), tips at radius R, post up to zTop */
  function starBase(parts, cx, cy, n, R, a0, zTop) {
    for (var k = 0; k < n; k++) {
      var ang = a0 + k * 360 / n, ca = Math.cos(ang * Math.PI / 180), sa = Math.sin(ang * Math.PI / 180);
      parts.push(ext([[0.9, 2.0], [R - 0.7, 0.95], [R, 0.95], [R, 1.75], [0.9, 4.05]], -0.72, 0.72, 'alu_black', { plane: 'yz', rz: ang - 90, c: [cx, cy, 0], bevel: 0.2, icon: false }));
      parts.push(ext([[1.4, 4.0], [R - 0.25, 1.74], [R - 0.25, 1.82], [1.4, 4.1]], -0.4, 0.4, 'alu', { plane: 'yz', rz: ang - 90, c: [cx, cy, 0], icon: false }));
      parts.push(cyl(cx + (R - 0.5) * ca, cy + (R - 0.5) * sa, 0, 0.97, 0.52, 'alu', { icon: false }));
    }
    parts.push(lathe(cx, cy, [[0, 1.8], [1.75, 1.8], [1.95, 2.5], [1.95, 4.1], [1.25, 4.9], [0, 4.9]], 'alu_black', { icon: false }));
    parts.push(cyl(cx, cy, 4.8, zTop, 0.8, 'alu_black', { icon: false }));
    parts.push(softDisc(cx, cy, zTop - 0.25, zTop + 0.25, 3.0, 0.2, 'alu_black', { icon: false }));
  }
  /* a leather button sitting on a cushion made with shell() */
  function buttons(parts, cp, hw, th, pw, dish, f, xs) {
    var a = pathAt(cp, f);
    xs.forEach(function (bx) {
      var u = Math.abs(bx) / hw, off = (th / 2) * Math.pow(Math.max(0, 1 - Math.pow(u, pw)), 1 / pw) + dish * u * u - 0.16;
      parts.push(ball([bx, a.p[0] + a.n[0] * off, a.p[1] + a.n[1] * off], [0.5, 0.5, 0.5], 'leather_black', { seg: 8, lat: 5, icon: false }));
    });
  }

  /* 1. Eames Lounge Chair (670), Classic: 32.75 w x 32.75 d x 31.5 h in. Oiled Santos Palisander shells,
        black Bamboo leather alternative, five-point cast-aluminium swivel base. */
  (function () {
    var parts = [], BY = 0.5;
    starBase(parts, 0, BY, 5, 13.2, 270, 7.25);
    var seatP = [[-14.4, 11.0], [-12.3, 10.1], [-6.8, 9.0], [-0.8, 7.9], [3.7, 7.2], [5.8, 7.4]];
    var backP = [[5.0, 9.6], [6.9, 13.2], [8.9, 17.2], [10.6, 20.6]];
    var headP = [[11.2, 21.9], [12.9, 25.2], [14.6, 28.6], [15.9, 31.1]];
    parts.push(shell(seatP, 11.6, 0.55, 'palisander', { r: 4.4, dish: 4.3, pw: 7, taper: 1 }));
    parts.push(shell(backP, 12.2, 0.55, 'palisander', { r: 4.2, dish: 3.0, pw: 7, taper: 1 }));
    parts.push(shell(headP, 12.9, 0.55, 'palisander', { r: 4.2, dish: 2.6, pw: 7, taper: 1 }));
    var seatC = offsetPath(seatP, 2.75, 1.5, -0.4), backC = offsetPath(backP, 2.35, 0.2, 0.5), headC = offsetPath(headP, 2.25, 0.3, 0.35);
    parts.push(shell(seatC, 10.5, 4.9, 'leather_black', { r: 4.0, dish: 2.3, pw: 2.7, taper: 0.5 }));
    parts.push(shell(backC, 11.5, 4.1, 'leather_black', { r: 3.8, dish: 2.0, pw: 2.7, taper: 0.5 }));
    parts.push(shell(headC, 12.2, 3.9, 'leather_black', { r: 3.8, dish: 1.8, pw: 2.7, taper: 0.5 }));
    buttons(parts, seatC, 10.5, 4.9, 2.7, 2.3, 0.5, [-5.1, 5.1]);
    buttons(parts, backC, 11.5, 4.1, 2.7, 2.0, 0.52, [-5.4, 5.4]);
    buttons(parts, headC, 12.2, 3.9, 2.7, 1.8, 0.5, [-5.6, 5.6]);
    var armP = [[-9.9, 17.2], [-5.2, 18.9], [1.2, 20.1], [6.8, 20.7], [9.7, 20.8]];
    var bA = pathAt(backP, 0.74), bB = pathAt(headP, 0.3);
    [-1, 1].forEach(function (sx) {
      parts.push(shell(offsetPath(armP, -1.5, 0, 0), 2.15, 0.5, 'palisander', { x0: sx * 14.1, r: 2.0, pw: 6, taper: 1, icon: false }));
      parts.push(shell(armP, 2.28, 2.5, 'leather_black', { x0: sx * 14.1, r: 2.2, pw: 2.6, taper: 0.6 }));
      parts.push(box([sx * 12.9, 2.6, 15.6], [0.4, 5.5, 5.2], 'alu_black', { bevel: 0.15, rx: 8, icon: false }));          /* arm bracket, mostly hidden */
      parts.push(tube([[sx * 4.7, bA.p[0] - bA.n[0] * 0.62, bA.p[1] - bA.n[1] * 0.62], [sx * 4.7, bB.p[0] - bB.n[0] * 0.62, bB.p[1] - bB.n[1] * 0.62]], 0.34, 'alu_black', { icon: false }));
    });
    ITEMS.lounge = {
      name: 'Eames Lounge Chair and Ottoman', short: 'Eames', label: 'Lounge chair', store: 'Eames Office', sku: 'ES67071',
      kind: 'Classic size · Oiled Santos Palisander · Black Bamboo leather alternative', price: 11445,
      url: 'https://www.eamesoffice.com/product/eames-lounge-chair-and-ottoman/?attribute_pa_size=classic&attribute_pa_shell-finish=oiled-santos-palisander&attribute_upholstery-type=Bamboo+Leather+Alternative&attribute_pa_fabric-or-leather-color=black-bamboo-leather-alternative',
      w: 32.75, d: 32.75, h: 31.5, fit: true, listed: '32 3/4 × 32 3/4 × 31 1/2 in',
      shape: 'rect', shadow: { k: 0.45, spread: 6 }, parts: parts,
      note: 'Made to order: 8 to 10 weeks. The price covers the chair and the ottoman.'
    };
  })();

  /* 2. Eames ottoman (671): 26 w x 21.5 d x 17.25 h in, four-point base. Sold with the chair. */
  (function () {
    var parts = [];
    starBase(parts, 0, 0, 4, 10.3, 45, 11.3);
    var otP = [[-9.6, 13.4], [-6.5, 12.4], [0, 12.0], [6.5, 12.4], [9.6, 13.4]];
    parts.push(shell(otP, 12.75, 0.55, 'palisander', { r: 4.8, dish: 1.5, pw: 7, taper: 1 }));
    var otC = offsetPath(otP, 2.75, 0.75, 0.75);
    parts.push(shell(otC, 12.3, 5.0, 'leather_black', { r: 4.4, dish: 1.2, pw: 2.7, taper: 0.5 }));
    buttons(parts, otC, 12.3, 5.0, 2.7, 1.2, 0.5, [-5.6, 5.6]);
    ITEMS.ottoman = {
      name: 'Eames ottoman', short: 'Eames', label: 'Ottoman', store: 'Eames Office', sku: 'ES67071', partOf: 'lounge',
      kind: 'Comes with the lounge chair', price: 0,
      url: ITEMS.lounge.url, w: 26, d: 21.5, h: 17.25, fit: true, listed: '26 × 21 1/2 × 17 1/4 in',
      shape: 'rect', shadow: { k: 0.45, spread: 5 }, parts: parts, note: 'One ottoman comes with each lounge chair.'
    };
  })();

  /* 3. Thuma Essential Storage Bed, Queen, Walnut, frame only: 65 w x 85 d x 11 h in.
        A continuous solid-wood box close to the floor; the slats lift for storage underneath. */
  (function () {
    var W = 65, D = 85, H = 11, parts = [];
    parts.push(ext(rrect(W, D, 1.3, 5), 0.3, H, 'thuma_walnut', { plane: 'xy', hole: rrect(W - 4, D - 4, 0.15, 1), bevel: 0.16 }));
    parts.push(box([0, 0, 8.7], [W - 4.2, D - 4.2, 0.7], 'slat', { inner: true, icon: false }));
    var mz0 = 9.4, mh = 10, mtop = mz0 + mh;                                    /* mattress top 19.4 */
    parts.push(box([0, 0, mz0 + mh / 2], [60, 80, mh], 'mattress', { bevel: 1.8 }));
    var dv = 56, y0 = -40 - 0.3;
    parts.push(box([0, y0 + dv / 2, mtop + 0.7], [61.4, dv, 2.3], 'duvet', { bevel: 1.05 }));
    parts.push(box([-30.5, y0 + dv / 2, mtop - 3.2], [1.1, dv, 8.0], 'duvet', { bevel: 0.5, icon: false }));
    parts.push(box([30.5, y0 + dv / 2, mtop - 3.2], [1.1, dv, 8.0], 'duvet', { bevel: 0.5, icon: false }));
    parts.push(box([0, y0 + 0.55, mtop - 3.2], [61.4, 1.1, 8.0], 'duvet', { bevel: 0.5, icon: false }));
    parts.push(box([0, y0 + dv - 3.4, mtop + 1.0], [61.6, 6.8, 2.8], 'sheet', { bevel: 1.2 }));
    parts.push(blob([-15, 40 - 10.2, mtop + 2.6], [26, 17, 6.2], 'pillow', { e: [0.62, 0.42], rx: 6 }));
    parts.push(blob([15, 40 - 10.2, mtop + 2.6], [26, 17, 6.2], 'pillow', { e: [0.62, 0.42], rx: 6 }));
    ITEMS.thuma = {
      name: 'Essential Storage Bed', short: 'Thuma', label: 'Queen bed', store: 'Thuma', sku: 'Q-LU-ESS-DW',
      kind: 'Queen · Walnut · Frame only', price: 2095,
      url: 'https://www.thuma.co/products/essential-storage-bed?variant=47891668238441',
      w: W, d: D, h: 25.5, listed: '65 × 85 × 11 in frame',
      shape: 'rect', shadow: { k: 0.6, spread: 7 }, parts: parts,
      note: 'Ships in 5 to 6 weeks. Drawn with a queen mattress and bedding, which Thuma sells separately.'
    };
  })();

  /* 4. BulbSquare folding oval dining table, walnut, 47.24 in: 47.24 l x 23.62 w x 29.13 h in.
        A square centre on four steel legs with two half-round leaves that fold down. */
  (function () {
    var L = 47.24, W = 23.62, H = 29.13, tt = 0.75, R = W / 2, g = 0.03, lp = 11.42 - 0.75, parts = [], k, a;
    parts.push(box([0, 0, H - tt / 2], [2 * (R - g), W, tt], 'table_walnut', { bevel: 0.07 }));
    [-1, 1].forEach(function (sx) {
      var pts = [];
      for (k = 0; k <= 20; k++) { a = (-90 + 180 * k / 20) * Math.PI / 180; pts.push([sx * (R + g + (L / 2 - R - g) * Math.cos(a)), R * Math.sin(a)]); }
      parts.push(ext(pts, H - tt, H, 'table_walnut', { plane: 'xy', bevel: 0.07 }));
    });
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
      parts.push(tube([[q[0] * lp, q[1] * lp, 0.55], [q[0] * lp, q[1] * lp, H - tt]], 0.75, 'chrome', { icon: false }));
      parts.push(cyl(q[0] * lp, q[1] * lp, 0, 0.6, 0.8, 'rubber', { icon: false }));
      parts.push(box([q[0] * (lp - 1.6), q[1] * (lp - 0.42), H - tt - 1.5], [1.9, 0.14, 1.5], 'chrome', { icon: false }));     /* leaf bracket */
    });
    [-1, 1].forEach(function (s) {
      parts.push(box([0, s * lp, H - tt - 1.5], [2 * lp - 1.7, 0.7, 2.6], 'table_walnut', { icon: false }));
      parts.push(box([s * lp, 0, H - tt - 1.5], [0.7, 2 * lp - 1.7, 2.6], 'table_walnut', { icon: false }));
    });
    ITEMS.dtable = {
      name: 'Foldable Oval Dining Table', short: 'BulbSquare', label: 'Dining table', store: 'BulbSquare', sku: 'FC04369-01-1',
      kind: 'Walnut · 47.24 in (120 cm) · melamine top, stainless steel legs', price: 558.56, was: 743.77,
      url: 'https://www.bulbsquare.com/products/modern-minimalist-foldable-oval-melamine-faced-board-wood-stainless-steel-dining-table-for-4-seats?variant=44570233077960',
      w: L, d: W, h: H, listed: '47 1/4 × 23 5/8 × 29 1/8 in',
      shape: 'rect', shadow: { k: 0.35, spread: 7 }, parts: parts,
      note: 'The listing is the table only. Both end leaves fold down.'
    };
  })();

  /* 5. The chair in the table's photos: BulbSquare rattan-back cantilever chair, brown faux leather:
        18.11 w x 18.9 d x 31.5 h in, seat 18.9 in high. A separate listing, not one of the nine links. */
  (function () {
    var parts = [], xs = 8.55, zs = 16.3, zf = 0.5, yb = 8.7, yf = -8.5;
    parts.push(tube([[xs, yb, 30.3], [xs, 7.6, zs], [xs, yf, zs], [xs, yf, zf], [xs, yb, zf], [-xs, yb, zf], [-xs, yf, zf], [-xs, yf, zs], [-xs, 7.6, zs], [-xs, yb, 30.3]], 0.5, 'chrome', { fillet: 2.1, icon: false }));
    parts.push(blob([0, -0.54, 17.55], [17.72, 17.32, 2.7], 'leather_cognac', { e: [0.5, 0.3] }));
    [[-3.9, -4.3], [3.9, -4.3], [-3.9, 3.3], [3.9, 3.3]].forEach(function (q) { parts.push(ball([q[0], q[1], 18.78], [0.34, 0.34, 0.2], 'leather_cognac', { seg: 8, lat: 4, icon: false })); });
    var bp = [[7.65, 19.9], [8.2, 25.5], [8.9, 31.3]];
    parts.push(shell(bp, 8.86, 1.1, 'leather_cognac', { r: 2.4, dish: 0.8, pw: 10, taper: 1 }));
    parts.push(shell(offsetPath(bp, 0, -1.55, -1.55), 7.3, 1.27, 'cane', { r: 1.1, dish: 0.543, pw: 14, taper: 1 }));
    ITEMS.dchair = {
      name: 'Rattan-Back Cantilever Dining Chair', short: 'BulbSquare', label: 'Dining chair', store: 'BulbSquare', sku: 'FR00260-01-1',
      kind: 'Brown faux oil-wax leather · stainless steel frame', price: 392.59, was: 543.14, extra: true,
      url: 'https://www.bulbsquare.com/products/traditional-vintage-arc-stainless-steel-faux-oil-wax-leather-sponge-plastic-rattan-weaving-dining-chair-backrest-armless-for-dining-room',
      w: 18.11, d: 18.9, h: 31.5, fit: true, listed: '18 1/8 × 18 7/8 × 31 1/2 in',
      shape: 'rect', shadow: { k: 0.4, spread: 5 }, parts: parts,
      note: 'Not one of your nine links: this is the chair in the table\'s photos, a separate BulbSquare listing.'
    };
  })();

  /* 6. Eames Storage Unit ESU 150 (one high, one wide): 24.5 w x 16 d x 20.5 h in.
        Zinc-plated steel angles, birch plywood top, black shelf, one side panel, cross wires at the rear and right. */
  (function () {
    var W = 24.5, D = 16, H = 20.5, hw = W / 2, hd = D / 2, parts = [], zu0 = 0.7, zu1 = H - 0.75, zs = 5.3;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
      parts.push(box([q[0] * (hw - 0.06), q[1] * (hd - 0.625), (zu0 + zu1) / 2], [0.12, 1.25, zu1 - zu0], 'zinc', { icon: false }));
      parts.push(box([q[0] * (hw - 0.625), q[1] * (hd - 0.06), (zu0 + zu1) / 2], [1.25, 0.12, zu1 - zu0], 'zinc', { icon: false }));
      parts.push(cyl(q[0] * (hw - 0.6), q[1] * (hd - 0.6), 0, zu0 + 0.05, 0.5, 'rubber', { icon: false }));
    });
    parts.push(box([0, 0, H - 0.375], [W - 0.06, D - 0.06, 0.75], 'ply', { bevel: 0.04 }));
    parts.push(box([0, -hd + 0.012, H - 0.375], [W - 0.2, 0.024, 0.68], 'ply_edge', { icon: false }));
    parts.push(box([0, hd - 0.012, H - 0.375], [W - 0.2, 0.024, 0.68], 'ply_edge', { icon: false }));
    parts.push(box([-hw + 0.012, 0, H - 0.375], [0.024, D - 0.2, 0.68], 'ply_edge', { icon: false }));
    parts.push(box([hw - 0.012, 0, H - 0.375], [0.024, D - 0.2, 0.68], 'ply_edge', { icon: false }));
    parts.push(box([0, 0, zs], [W - 0.3, D - 0.3, 0.68], 'ply_edge', { icon: false }));
    parts.push(box([0, 0, zs + 0.37], [W - 0.3, D - 0.3, 0.06], 'esu_black', { inner: true, icon: false }));
    parts.push(box([-hw + 0.24, 0, (zs + 0.4 + zu1) / 2], [0.2, D - 1.1, zu1 - zs - 0.4], 'esu_tan', { icon: false }));
    var zb = zs + 1.2, zt = zu1 - 1.0;
    parts.push(tube([[-hw + 0.7, hd - 0.22, zt], [hw - 0.7, hd - 0.22, zb]], 0.09, 'zinc', { icon: false, seg: 6 }));
    parts.push(tube([[-hw + 0.7, hd - 0.3, zb], [hw - 0.7, hd - 0.3, zt]], 0.09, 'zinc', { icon: false, seg: 6 }));
    parts.push(tube([[hw - 0.22, -hd + 0.7, zt], [hw - 0.22, hd - 0.7, zb]], 0.09, 'zinc', { icon: false, seg: 6 }));
    parts.push(tube([[hw - 0.3, -hd + 0.7, zb], [hw - 0.3, hd - 0.7, zt]], 0.09, 'zinc', { icon: false, seg: 6 }));
    ITEMS.esu = {
      name: 'Eames Storage Unit ESU 150', short: 'Eames ESU', label: 'Storage unit', store: 'Hive Modern', sku: 'Herman Miller ESU 150',
      kind: 'Zinc-plated frame · neutral colours (assumed)', price: 813.75, was: 1085,
      url: 'https://hivemodern.com/pages/product1444/herman-miller-eames-storage-unit-150',
      w: W, d: D, h: H, listed: '24 1/2 × 16 × 20 1/2 in',
      shape: 'rect', shadow: { k: 0.45, spread: 4 }, parts: parts,
      note: 'Your link does not choose a frame or colours. This is the zinc frame with the neutral colours, shown first on the page; a black frame and a bright (blue) set are the other choices.'
    };
  })();

  /* 7. Modterior Triangle Coffee Table, cherry: 50 l x 36 w x 16 h in, 3/4 in tempered glass on two
        interlocking solid-wood pieces (a reproduction of the Noguchi table). The long edge is the back. */
  (function () {
    var parts = [], H = 16, gt = 0.75, zb = H - gt;
    var gl = loop([[-23.5, 12.5], [-14, 17.4], [0, 18], [14, 17.4], [23.5, 12.5], [24.6, 5.5], [18.5, -4.5], [9, -13.5], [1.5, -17.6], [-5.5, -16.6], [-12, -10], [-19.5, -1.5], [-24.7, 6.5]], 72);
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    gl.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    gl = gl.map(function (p) { return [(p[0] - (x0 + x1) / 2) * 50 / (x1 - x0), (p[1] - (y0 + y1) / 2) * 36 / (y1 - y0)]; });
    /* one wooden piece, side view: s along its length from the horn end, z up; the pivot is at s = 26.4 */
    var prof = loop([[0.8, 0], [3.5, 0], [10, 0.5], [18, 0.55], [24.5, 0.1], [27.2, 0], [28.3, 1.2], [28.4, 4.0], [27.8, 6.6], [26.6, 7.62], [25.2, 7.3], [24.0, 5.9],
      [21.5, 4.6], [16.5, 4.1], [11.5, 4.5], [8.3, 5.9], [6.3, 8.6], [5.1, 12.0], [4.2, 14.6], [3.3, zb], [2.3, zb - 0.25], [1.5, 12.0], [0.5, 7.5], [0, 3.5], [0.15, 1.0]], 84)
      .map(function (p) { return [p[0], Math.max(0, Math.min(zb, p[1]))]; });
    var pv = [1.5, -10.0], sp = 26.4;
    function place(far, flip) {
      var dx = pv[0] - far[0], dy = pv[1] - far[1], l = Math.sqrt(dx * dx + dy * dy); dx /= l; dy /= l;      /* horn end -> pivot */
      var rz = Math.atan2(-dx, dy) * 180 / Math.PI, pts = prof.map(function (p) { return [p[0], flip ? zb - p[1] : p[1]]; });
      parts.push(ext(pts, -0.95, 0.95, 'cherry', { plane: 'yz', rz: rz, c: [pv[0] - sp * dx, pv[1] - sp * dy, 0], bevel: 0.5, smooth: 60 }));
    }
    place([-18.5, 9.5], false);
    place([20.0, 9.5], true);
    parts.push(ext(gl, zb, H, 'glass', { plane: 'xy', sideMat: 'glass_edge', bevel: 0.06, smooth: 60 }));
    ITEMS.ctable = {
      name: 'Triangle Coffee Table', short: 'Modterior', label: 'Coffee table', store: 'Modterior', sku: 'NCT-100-CHERRY',
      kind: 'Cherry base · 3/4 in tempered glass top', price: 599, was: 999,
      url: 'https://www.modterior.com/Triangle-Glass-Top-Coffee-Table-Cherry.html',
      w: 50, d: 36, h: H, listed: '50 × 36 × 16 in',
      shape: 'rect', shadow: { k: 0.22, spread: 5 }, parts: parts,
      note: 'A reproduction of the Noguchi table.'
    };
  })();

  /* 8. Intuition Decor Maggis Caterpillar Sofa, two seater, black faux leather:
        51.5 w x 39.76 d x 27.1 h in, seat 13.3 in high. All foam, no frame, pleated. */
  (function () {
    var parts = [];
    parts.push(loft([[-17.5, 0.15], [-12, 0], [0, 0], [10, 0], [15.5, 0.3], [18.6, 1.8], [19.8, 5.5], [19.88, 10], [19.6, 16], [18.9, 21.5], [17.6, 25.3],
      [15.6, 26.9], [13.2, 27.1], [10.9, 26.3], [9.6, 24.0], [8.9, 20.5], [8.0, 17.0], [6.6, 14.6], [3.5, 13.4], [-3, 13.3], [-10, 13.3], [-15.5, 12.9],
      [-18.6, 11.6], [-19.75, 9.0], [-19.88, 6.0], [-19.4, 2.6]],
      [[-13.2, 6.6], [6, 6.6], [13.2, 8.6], [14.1, 21.2]], 'pu_black', {
        hw: [10, 25.75, 27.1, 19.6], pw: 3.4, n: 128, seamsX: [-8.6, 8.6], seamDepth: 0.1, seamSig: 0.85,
        creases: [[-19.9, 9.3, 0.12, 1.05], [-19.9, 4.7, 0.12, 1.05], [-14.6, 13.1, 0.05, 1.0], [5.9, 14.0, 0.26, 1.7], [7.6, 16.9, 0.09, 0.9], [8.6, 19.9, 0.14, 1.05], [9.4, 22.9, 0.11, 0.95],
          [12.4, 27.0, 0.06, 1.2], [19.2, 21.2, 0.12, 1.2], [19.8, 15.2, 0.12, 1.2], [19.9, 9.2, 0.12, 1.2], [18.9, 3.2, 0.1, 1.2]]
      }));
    ITEMS.sofa = {
      name: 'Maggis Caterpillar Sofa Two Seater', short: 'Maggis', label: 'Sofa', store: 'Intuition Decor', sku: 'ID-TG102BLACK',
      kind: 'Two seater · Black faux leather', price: 749,
      url: 'https://intuitiondecor.com/product/maggis-caterpillar-sofa-two-seater/?attribute_pa_color=black&variant=17381',
      w: 51.5, d: 39.76, h: 27.1, fit: true, listed: '51 1/2 × 39 3/4 × 27 1/8 in',
      shape: 'rect', shadow: { k: 0.6, spread: 6 }, parts: parts,
      note: 'In stock. Seat height 13.3 in.'
    };
  })();

  /* 9-11. The Essential Kubus units: chrome steel tubes on ball joints with powder-coated steel panels.
        Module sizes in mm centre to centre (750 wide, 350 deep; 175, 350 and 500 high); tubes 19 mm, balls 25 mm. */
  function kubus(o) {
    var MM = 1 / 25.4, parts = [], rb = 0.492, rt = 0.374, X = [], Z = [], tot = 0, k, i;
    o.cols.forEach(function (c) { tot += c; });
    var x = -tot / 2 * MM; X.push(x); o.cols.forEach(function (c) { x += c * MM; X.push(x); });
    var z = o.foot + rb; Z.push(z); o.levels.forEach(function (l) { z += l * MM; Z.push(z); });
    var yh = o.depth / 2 * MM, topK = Z.length - 1, e = rb * 0.7, M = o.color, pt = 0.2, g = rt + 0.04;
    X.forEach(function (xv) {
      [-yh, yh].forEach(function (yv) {
        Z.forEach(function (zv, kk) { parts.push(ball([xv, yv, zv], rb, 'chrome', { seg: 10, lat: 6, icon: kk === topK })); });
        for (k = 0; k < Z.length - 1; k++) parts.push(tube([[xv, yv, Z[k] + e], [xv, yv, Z[k + 1] - e]], rt, 'chrome', { icon: false, seg: 8 }));
        parts.push(cyl(xv, yv, 0, o.foot + 0.06, 0.46, 'rubber', { icon: false }));
      });
    });
    Z.forEach(function (zv, kk) {
      [-yh, yh].forEach(function (yv) { for (i = 0; i < X.length - 1; i++) parts.push(tube([[X[i] + e, yv, zv], [X[i + 1] - e, yv, zv]], rt, 'chrome', { icon: kk === topK, seg: 8 })); });
      X.forEach(function (xv) { parts.push(tube([[xv, -yh + e, zv], [xv, yh - e, zv]], rt, 'chrome', { icon: kk === topK, seg: 8 })); });
    });
    var api = {
      X: X, Z: Z, yh: yh, parts: parts,
      shelf: function (ci, kk, inner) { parts.push(box([(X[ci] + X[ci + 1]) / 2, 0, Z[kk]], [X[ci + 1] - X[ci] - 2 * g, 2 * yh - 2 * g, pt], M, { inner: !!inner, icon: kk === topK })); },
      back: function (ci, li, inner) { parts.push(box([(X[ci] + X[ci + 1]) / 2, yh, (Z[li] + Z[li + 1]) / 2], [X[ci + 1] - X[ci] - 2 * g, pt, Z[li + 1] - Z[li] - 2 * g], M, { inner: !!inner, icon: false })); },
      side: function (xi, li) { parts.push(box([X[xi], 0, (Z[li] + Z[li + 1]) / 2], [pt, 2 * yh - 2 * g, Z[li + 1] - Z[li] - 2 * g], M, { icon: false })); },
      door: function (ci, li) {
        var cx = (X[ci] + X[ci + 1]) / 2, hgt = Z[li + 1] - Z[li] - 2 * g;
        parts.push(box([cx, -yh, (Z[li] + Z[li + 1]) / 2], [X[ci + 1] - X[ci] - 2 * g, pt, hgt], M, { icon: false }));
        parts.push(ball([cx, -yh - pt / 2 - 0.1, Z[li + 1] - g - Math.min(2.0, hgt * 0.3)], [0.62, 0.2, 0.62], 'chrome', { seg: 12, lat: 5, icon: false }));
      }
    };
    return api;
  }
  var KUBUS_NOTE = 'Made to order: 7 to 10 weeks from order. Steel panels on a chrome tube frame.';

  /* 9. Kubus Modular Side Table, Mandarin Orange, fully assembled: 30.5 w x 15 d x 22 h in. Open above, drop-down door below. */
  (function () {
    var K = kubus({ cols: [750], levels: [350, 175], depth: 356, foot: 0.35, color: 'kubus_orange' });
    K.shelf(0, 0, true); K.shelf(0, 1, true); K.shelf(0, 2);
    K.back(0, 0); K.back(0, 1, true); K.side(0, 0); K.side(1, 0); K.side(0, 1); K.side(1, 1); K.door(0, 0);
    ITEMS.kside = {
      name: 'Kubus Modular Side Table', short: 'Kubus', label: 'Nightstand', store: 'The Essential', sku: 'kubus_modular_side_table-10',
      kind: 'Mandarin Orange · Fully assembled', price: 665,
      url: 'https://theessential.com/products/kubus-closed-storage-side-table?variant=41353672785969',
      w: 30.51, d: 15, h: 22, listed: '30 1/2 × 15 × 22 in',
      shape: 'rect', shadow: { k: 0.5, spread: 4 }, parts: K.parts, note: KUBUS_NOTE
    };
  })();

  /* 10. Kubus Double Bookshelf, Ruby Red, flat-packed: 60 w x 14.7 d x 70.5 h in. Two bays, five levels; the lower two close. */
  (function () {
    var K = kubus({ cols: [750, 750], levels: [350, 350, 350, 350, 350], depth: 350, foot: 0.62, color: 'kubus_ruby' }), c, l;
    for (c = 0; c < 2; c++) {
      for (l = 0; l <= 5; l++) K.shelf(c, l, l > 0 && l < 5);
      for (l = 0; l < 5; l++) { K.back(c, l, l >= 2); if (l < 2) K.door(c, l); }
    }
    for (l = 0; l < 5; l++) { K.side(0, l); K.side(1, l); K.side(2, l); }
    ITEMS.kshelf = {
      name: 'Kubus Double Bookshelf', short: 'Kubus', label: 'Bookshelf', store: 'The Essential', sku: 'kubus_modular_pedestal-8',
      kind: 'Ruby Red · Flat-packed', price: 1995,
      url: 'https://theessential.com/products/kubus-double-bookshelf?variant=41010183667761',
      w: 60.04, d: 14.76, h: 70.5, listed: '60 × 14 3/4 × 70 1/2 in',
      shape: 'rect', shadow: { k: 0.55, spread: 4 }, parts: K.parts, note: KUBUS_NOTE + ' Arrives flat-packed for assembly.'
    };
  })();

  /* 11. Kubus Single Wardrobe, Ruby Red, flat-packed: 30.5 w x 14.7 d x 75.5 h in.
        Two closed compartments below, an open hanging space with a rail, an open box on top. */
  (function () {
    var K = kubus({ cols: [750], levels: [350, 175, 500, 500, 350], depth: 350, foot: 0.7, color: 'kubus_ruby' });
    K.shelf(0, 0, true); K.shelf(0, 1, true); K.shelf(0, 2); K.shelf(0, 4, true); K.shelf(0, 5);
    K.back(0, 0); K.back(0, 1); K.back(0, 4, true);
    [0, 1, 4].forEach(function (l) { K.side(0, l); K.side(1, l); });
    K.door(0, 0); K.door(0, 1);
    var zr = K.Z[4] - 1.7;
    K.parts.push(tube([[0, -K.yh + 1.2, zr], [0, K.yh - 0.6, zr]], 0.3, 'chrome', { icon: false, seg: 8 }));                  /* hanging rail */
    K.parts.push(tube([[0, K.yh - 1.4, zr], [0, K.yh - 1.4, K.Z[4] - 0.2]], 0.22, 'chrome', { icon: false, seg: 6 }));
    K.parts.push(tube([[0, -K.yh + 2.2, zr], [0, -K.yh + 2.2, K.Z[4] - 0.2]], 0.22, 'chrome', { icon: false, seg: 6 }));
    ITEMS.kward = {
      name: 'Kubus Single Wardrobe', short: 'Kubus', label: 'Wardrobe', store: 'The Essential', sku: 'kubus_modular_pedestal-8',
      kind: 'Ruby Red · Flat-packed', price: 1395,
      url: 'https://theessential.com/products/kubus-single-wardrobe?variant=41010365726769',
      w: 30.51, d: 14.76, h: 75.5, listed: '30 1/2 × 14 3/4 × 75 1/2 in',
      shape: 'rect', shadow: { k: 0.5, spread: 4 }, parts: K.parts, note: KUBUS_NOTE + ' Arrives flat-packed for assembly.'
    };
  })();

  /* 12. IKEA PS 2026 floor uplighter, yellow: height 72 in, base dia 11 in, shade dia 6 in (kept from the first set) */
  (function () {
    var parts = [];
    parts.push(softDisc(0, 0, 0, 0.95, 5.5, 0.35, 'ps_yellow'));
    parts.push(cyl(0, 0, 0.95, 63.6, 0.5, 'ps_yellow'));
    parts.push(cyl(0, 0, 29.4, 31.2, 0.85, 'ps_yellow'));                       /* joints */
    parts.push(cyl(0, 0, 55.4, 57.2, 0.85, 'ps_yellow'));
    parts.push(lathe(0, 0, [[0, 63.6], [1.7, 63.6], [3.0, 72], [2.78, 72], [1.5, 64.4], [0, 64.4]], 'ps_yellow'));
    parts.push(cyl(0, 0, 65.2, 65.5, 1.55, 'lamp_glow', { glow: true }));
    ITEMS.lamp = {
      name: 'IKEA PS 2026 Floor Uplighter', short: 'IKEA PS 2026', label: 'Floor lamp', store: 'IKEA', sku: '706.085.42',
      kind: 'Yellow · 72 in', price: 59.99, offer: { price: 39.99, note: 'IKEA Family price $39.99 through Dec 21, 2026' },
      url: 'https://www.ikea.com/us/en/p/-70608542', w: 11, d: 11, h: 72, listed: '72 in tall, 11 in base',
      shape: 'circle', shadow: { k: 0.5, spread: 3 }, parts: parts, light: { z: 66, lm: 345 },
      note: 'Kept from the first set. The real lamp bends at its joints; it is drawn straight here.'
    };
  })();

  /* ================================================================== second batch, added December 1, 2026
     Twelve more pieces. Sizes are the listed ones; where a listing leaves a size out the note on the piece says so. */
  function mix(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }

  /* 13. Thorvald & Design Florence Three Seater Sofa, tan premium leather: 90.2 w x 31.9 d x 31.9 h in,
         seat 17.1 high and 20.9 deep, arms 23.6 high. Tufted cushions on a polished steel frame. */
  (function () {
    var W = 90.2, D = 31.9, H = 31.9, parts = [], hw = W / 2, hd = D / 2, at = 3.9, zb = 7.6, zp = 11.4, zs = 17.1, za = 23.6, L = 'leather_tan', i, j, k;
    [-1, 0, 1].forEach(function (sx) {
      [-1, 1].forEach(function (sy) { parts.push(box([sx * (hw - 2.4), sy * (hd - 2.4), zb / 2], [0.9, 0.9, zb], 'chrome', { icon: false })); });
      parts.push(box([sx * (hw - 2.4), 0, zb - 0.45], [0.9, D - 4.8, 0.9], 'chrome', { icon: false }));
    });
    [-1, 1].forEach(function (sy) { parts.push(box([0, sy * (hd - 2.4), zb - 0.45], [W - 4.8, 0.9, 0.9], 'chrome', { icon: false })); });
    parts.push(box([0, 0, (zb + zp) / 2], [W - 0.2, D - 0.2, zp - zb], L, { bevel: 0.5 }));
    [-1, 1].forEach(function (sx) { parts.push(box([sx * (hw - at / 2), 0, (zb + za) / 2], [at, D, za - zb], L, { bevel: 0.6 })); });
    parts.push(box([0, hd - at / 2, (zb + za) / 2], [W - 2 * at + 0.3, at, za - zb], L, { bevel: 0.6 }));
    var cw = (W - 2 * at) / 3, sd = 20.9, y0 = -hd + 0.5, tw = cw / 3, by0 = y0 + sd, bz0 = zs - 0.8, bh = H - bz0;
    for (i = 0; i < 3; i++) {
      var cx = -hw + at + cw * (i + 0.5);
      parts.push(box([cx, y0 + sd / 2, zp + 2.3], [cw - 0.5, sd - 0.4, 4.6], L, { bevel: 0.8 }));                 /* seat core */
      for (j = 0; j < 3; j++) for (k = 0; k < 3; k++) parts.push(box([cx + (j - 1) * tw, y0 + sd * (k + 0.5) / 3, zs - 1.3], [tw - 0.12, sd / 3 - 0.12, 2.6], L, { bevel: 0.95, icon: false }));
      for (j = 0; j < 2; j++) for (k = 0; k < 2; k++) parts.push(ball([cx + (j - 0.5) * tw, y0 + sd * (k + 1) / 3, zs - 0.75], [0.42, 0.42, 0.22], L, { seg: 8, lat: 4, icon: false }));
      parts.push(box([cx, by0 + 3.6, bz0 + bh / 2 - 0.1], [cw - 0.5, 5.6, bh - 0.3], L, { bevel: 0.8 }));         /* back core */
      for (j = 0; j < 3; j++) for (k = 0; k < 2; k++) parts.push(box([cx + (j - 1) * tw, by0 + 1.3, bz0 + bh * (k + 0.5) / 2], [tw - 0.12, 2.6, bh / 2 - 0.12], L, { bevel: 0.95, icon: false }));
      for (j = 0; j < 2; j++) parts.push(ball([cx + (j - 0.5) * tw, by0 + 0.75, bz0 + bh / 2], [0.42, 0.22, 0.42], L, { seg: 8, lat: 4, icon: false }));
    }
    ITEMS.florence = {
      name: 'Florence Three Seater Sofa', short: 'Florence', label: 'Three-seat sofa', store: 'Thorvald & Design', sku: 'ZB-779',
      kind: 'Three seater · Tan premium leather', price: 1856,
      url: 'https://thorvalddesign.com/product/the-florence/?attribute_pa_color=tan-premium-leather&attribute_pa_style=three-seater',
      w: W, d: D, h: H, fit: true, listed: '90.2 × 31.9 × 31.9 in',
      shape: 'rect', shadow: { k: 0.5, spread: 6 }, parts: parts,
      note: 'The page shows $1,856 beside crossed-out prices of $6,188 and $4,087. One was due to ship by Dec 3 and five more by Dec 17. Comes assembled.'
    };
  })();

  /* 14. Thorvald & Design Achille Floor Lamp, Carrara marble and stainless steel: 95 in high, 84.6 to 88.6 in from the back of
         the base to the front of the shade, base 7 x 9.5 x 21.6 in, shade 12.6 in across and 9 high, hanging 53 in above the floor.
         The piece's footprint is the marble base; the arm reaches forward (toward -y) over whatever is in front of it. */
  (function () {
    var parts = [], bw = 7, bd = 9.5, bh = 21.6, R = 36.95, z0 = 57.55, F = 73.55, pts = [[0, 0, bh - 0.6], [0, 0, z0]], n = 22, i, reach = [];
    for (i = 1; i <= n; i++) { var a = (180 - (180 - 7.7) * i / n) * Math.PI / 180; pts.push([0, -(R + R * Math.cos(a)), z0 + R * Math.sin(a)]); }
    for (i = 2; i < pts.length; i += 3) reach.push(pts[i]);
    parts.push(box([0, 0, bh / 2], [bw, bd, bh], 'marble', { bevel: 0.45 }));
    parts.push(tube(pts, 0.5, 'chrome', { seg: 10 }));
    parts.push(lathe(0, -F, [[0, 61.4], [2.5, 61.2], [4.1, 60.1], [5.3, 57.9], [5.95, 55.1], [6.0, 53], [6.3, 53], [6.25, 55.2], [5.6, 58.2], [4.3, 60.5], [2.6, 61.7], [1.2, 62.0], [1.0, 62.9], [0, 62.9]], 'chrome'));
    parts.push(cyl(0, -F, 56.3, 56.6, 4.7, 'lamp_glow', { glow: true, icon: false }));
    ITEMS.arco = {
      name: 'Achille Floor Lamp', short: 'Achille', label: 'Arc lamp', store: 'Thorvald & Design', sku: 'ZB-338',
      kind: 'Carrara marble base · stainless steel arm and shade', price: 484,
      url: 'https://thorvalddesign.com/product/the-achille/?attribute_pa_color=carrara-marble',
      w: bw, d: bd, h: 95, listed: '95 in high, reaches 84.6 in',
      shape: 'rect', shadow: { k: 0.5, spread: 3 }, parts: parts, light: { z: 55.6, lm: 520, y: -F, down: true },
      over: [{ x: 0, y: -F, r: 6.3, z0: 53, z1: 63, what: 'shade' }], reach: reach,
      solids: [[-bw / 2, bw / 2, -bd / 2, bd / 2, 0, bh], [-6.3, 6.3, -F - 6.3, -F + 6.3, 53, 63]],
      note: 'The page shows $484 beside crossed-out prices of $1,613 and $835. The arm can be set to reach up to 88.6 in. The marble base weighs about 140 lb and takes two people to move. Shipment by Dec 17.'
    };
  })();

  /* 15. The Essential Industry Coffee Table (the link's address calls it rivet-table): 20.2 in across, 15.75 in high.
         Raw stainless steel sheet: a round top in three levels on two crossing upright sheets. */
  (function () {
    var Rr = 10.1, H = 15.75, t = 0.14, parts = [], S = 'steel_raw';
    function sector(a0, a1) { var p = [[0, 0]], a; for (a = a0; a <= a1 + 0.01; a += 6) p.push([Rr * Math.cos(a * Math.PI / 180), Rr * Math.sin(a * Math.PI / 180)]); return p; }
    parts.push(ext(sector(0, 180), H - t, H, S, { plane: 'xy' }));
    parts.push(ext(sector(270, 360), H - 1.5 - t, H - 1.5, S, { plane: 'xy' }));
    parts.push(ext(sector(180, 270), H - 3.0 - t, H - 3.0, S, { plane: 'xy' }));
    parts.push(box([0, 0, (H - t) / 2], [17.6, t, H - t], S, { icon: false }));
    parts.push(box([0, 4.4, (H - t) / 2], [t, 8.8, H - t], S, { icon: false }));
    parts.push(box([0, -4.4, (H - 1.5 - t) / 2], [t, 8.8, H - 1.5 - t], S, { icon: false }));
    ITEMS.rivet = {
      name: 'Industry Coffee Table', short: 'Industry', label: 'Steel coffee table', store: 'The Essential', sku: 'IndustryCoffeeTable',
      kind: 'Raw stainless steel', price: 345,
      url: 'https://theessential.com/products/rivet-table?variant=40555868586033',
      w: 20.2, d: 20.2, h: H, listed: '20.2 in round, 15 3/4 in high',
      shape: 'circle', shadow: { k: 0.45, spread: 4 }, parts: parts, tops: [[-Rr, Rr, -Rr, Rr, H, 0, Rr / 2]],        /* a lamp is seated on the middle of the highest level */
      note: 'The page names it Industry Coffee Table. 7 to 10 weeks from order.'
    };
  })();

  /* 16. OnShelf Twisted Stainless Steel Vintage Round Side Table, cherry: listed as 15.7 x 17.7 in.
         A round wood top on one steel stem; three legs swirl out from it to ball feet. */
  (function () {
    var parts = [], H = 17.7, R = 7.85, k, i;
    parts.push(softDisc(0, 0, H - 0.85, H, R, 0.3, 'cherry_light'));
    parts.push(cyl(0, 0, 5.6, H - 0.85, 0.5, 'chrome', { icon: false }));
    for (k = 0; k < 3; k++) {
      var a0 = (90 + 120 * k) * Math.PI / 180, pts = [];
      for (i = 0; i <= 10; i++) { var f = i / 10, r = 0.15 + 6.2 * Math.pow(f, 0.85), a = a0 + 1.9 * f; pts.push([r * Math.cos(a), r * Math.sin(a), 6.1 - 5.1 * f * f * (3 - 2 * f)]); }
      parts.push(tube(pts, 0.45, 'chrome', { seg: 8, icon: false }));
      parts.push(ball(pts[10], 0.95, 'chrome', { seg: 10, lat: 6, icon: false }));
    }
    ITEMS.twist = {
      name: 'Twisted Stainless Steel Vintage Round Side Table', short: 'Twisted frame', label: 'Round side table', store: 'OnShelf', sku: '',
      kind: 'Cherry top · stainless steel frame', price: 181.3, was: 259,
      url: 'https://onshelfdecor.com/products/twisted-stainless-steel-frame-vintage-round-side-table?variant=49440922108216',
      w: 15.7, d: 15.7, h: H, listed: '15.7 in round, 17.7 in high',
      shape: 'circle', shadow: { k: 0.4, spread: 4 }, parts: parts, tops: [[-7.85, 7.85, -7.85, 7.85, H, 0, 0]],
      note: 'The page gives the size as 15.7 × 17.7 in and also as 45 × 48 cm, which do not agree. This is drawn from the inch figures. Delivery 10 to 21 business days.'
    };
  })();

  /* 17. The Essential Lafer Lounge Chair and Side Table: 59.5 w x 26.5 d x 29.5 h in. One piece: a low chair and a
         walnut tray table on a shared polished steel frame, cowhide cushions, a leather sling between the two. */
  (function () {
    var W = 59.5, D = 26.5, H = 29.5, parts = [], hw = W / 2, C = 'chrome', Wd = 'lafer_walnut', fy = 11.4, zr = 8.7, s, u = [];
    [-1, 1].forEach(function (sy) {
      parts.push(tube([[-hw + 1.6, sy * fy, zr], [hw - 1.6, sy * fy, zr]], 0.55, C, { seg: 10 }));
      [-1, 1].forEach(function (sx) { parts.push(tube([[sx * (hw - 2.2), sy * fy, zr], [sx * hw, sy * fy, zr]], 1.05, Wd, { seg: 12, icon: false })); });
    });
    [-1, 1].forEach(function (sx) {
      var x = sx * (hw - 4.2);
      parts.push(tube([[x, -fy, zr], [x, -fy, 1.3], [x, fy, 1.3], [x, fy, zr]], 0.5, C, { fillet: 1.6, seg: 10, icon: false }));
      [-1, 1].forEach(function (sy) {
        parts.push(box([x, sy * fy, 0.8], [2.4, 2.4, 1.6], Wd, { bevel: 0.3, icon: false }));
        parts.push(tube([[x - sx * 8.5, sy * fy, zr - 0.4], [x - sx * 0.6, sy * fy, 1.9]], 0.3, C, { seg: 8, icon: false }));
      });
    });
    var sx0 = -hw + 1.2, sx1 = -3.6, scx = (sx0 + sx1) / 2, sw = sx1 - sx0;
    parts.push(box([scx, 0, zr + 1.3], [sw, D - 3.4, 1.4], Wd, { bevel: 0.2, icon: false }));
    [sx0 + 0.8, sx1 - 0.8].forEach(function (x) {
      parts.push(box([x, 0.4, zr + 1.6], [1.6, D - 1.0, 2.0], Wd, { bevel: 0.3 }));
      parts.push(tube([[x, 9.6, zr + 1.2], [x, 12.3, H - 2.2]], 0.85, Wd, { seg: 10, icon: false }));
    });
    parts.push(tube([[sx0 - 0.4, 12.1, H - 3.4], [sx1 + 0.4, 12.1, H - 3.4]], 0.6, Wd, { seg: 10, icon: false }));
    parts.push(blob([scx, -1.6, zr + 4.8], [sw - 3.0, 21.5, 5.6], 'cowhide', { e: [0.35, 0.3] }));
    parts.push(blob([scx, 8.5, zr + 13.6], [sw - 3.0, 5.6, 13.4], 'cowhide', { e: [0.3, 0.35], rx: -11 }));
    var tx0 = 4.4, tx1 = hw - 1.4, tcx = (tx0 + tx1) / 2, tw = tx1 - tx0;
    parts.push(box([tcx, 0, zr + 1.6], [tw, D - 5.0, 1.1], Wd, { bevel: 0.15 }));
    [-1, 1].forEach(function (sy) { parts.push(box([tcx, sy * (D / 2 - 2.9), zr + 2.5], [tw, 0.9, 1.2], Wd, { bevel: 0.2, icon: false })); });
    for (s = 0; s <= 12; s++) u.push([-3.4 * Math.cos(Math.PI * s / 12), zr - 0.2 - 6.0 * Math.sin(Math.PI * s / 12)]);
    for (s = 12; s >= 0; s--) u.push([-3.15 * Math.cos(Math.PI * s / 12), zr - 0.2 - 5.75 * Math.sin(Math.PI * s / 12)]);
    parts.push(ext(u, -7.5, 7.5, 'leather_dark', { plane: 'xz', icon: false }));
    [-3.4, 3.4].forEach(function (x) { parts.push(tube([[x, -fy, zr], [x, fy, zr]], 0.4, C, { seg: 8, icon: false })); });
    ITEMS.lafer = {
      name: 'Lafer Lounge Chair and Side Table', short: 'Lafer', label: 'Lounge chair + table', store: 'The Essential', sku: 'laferloungechair',
      kind: 'Black walnut · polished stainless steel · natural cowhide', price: 1425,
      url: 'https://theessential.com/products/lafer-lounge-chair?variant=41029395939377',
      w: W, d: D, h: H, fit: true, listed: '59 1/2 × 26 1/2 × 29 1/2 in',
      shape: 'rect', shadow: { k: 0.4, spread: 5 }, parts: parts, tops: [[5, 27.8, -10, 10, 10.9]],
      note: 'One piece: the chair and its side table share a frame, with the table on the sitter\'s left as pictured. 7 to 10 weeks from order.'
    };
  })();

  /* 18. Docos Veltrix Table Lamp, silver and brown, US plug: 9.8 in wide, 12.6 in high. Three stacked chrome shades
         on a thin stem and a stitched leather base. It sits on whatever table or shelf it is dropped on. */
  (function () {
    var parts = [], k, C = 'chrome';
    parts.push(softDisc(0, 0, 0, 1.35, 2.95, 0.35, 'leather_cognac'));
    parts.push(cyl(0, 0, 1.3, 1.75, 0.75, C, { icon: false }));
    parts.push(cyl(0, 0, 1.6, 8.3, 0.2, C, { icon: false }));
    [8.2, 9.6, 11.0].forEach(function (z, i) {
      var r = 4.9 - 0.1 * i;
      parts.push(lathe(0, 0, [[0, z + 0.1], [r - 0.45, z + 0.1], [r, z - 0.15], [r, z + 0.05], [r - 0.5, z + 0.45], [0, z + 0.6]], C));
      if (i < 2) parts.push(cyl(0, 0, z + 0.55, z + 1.45, 3.7, 'lamp_glow', { glow: true, icon: false }));
    });
    parts.push(cyl(0, 0, 11.55, 12.05, 3.2, C, { icon: false }));
    for (k = 0; k < 3; k++) parts.push(ball([2.2 * Math.cos(k * 2.0944 + 0.5), 2.2 * Math.sin(k * 2.0944 + 0.5), 12.3], 0.3, C, { seg: 8, lat: 5, icon: false }));
    ITEMS.veltrix = {
      name: 'Veltrix Table Lamp', short: 'Veltrix', label: 'Table lamp', store: 'Docos', sku: 'DCT-S1722-01',
      kind: 'Silver and brown · US plug', price: 255, was: 395,
      url: 'https://docos.us/products/veltrix-table-lamp?variant=51604062142738',
      w: 9.8, d: 9.8, h: 12.6, listed: '9.8 in wide, 12.6 in high',
      shape: 'circle', shadow: { k: 0.35, spread: 2 }, parts: parts, sits: true, light: { z: 9.9, lm: 160, glow: true },
      note: 'Drop it on a desk, table or shelf and it sits on top. Built-in warm white LED. Made to order: about 4 to 6 weeks door to door.'
    };
  })();

  /* 19. Baxton Studio Haversham 84 in entertainment center (Home Depot), walnut brown: 83.88 w x 15.66 d x 38.37 h in overall.
         Three sections in a row: a tower of three open tiers on legs, a two-drawer cabinet on the floor, an open bench.
         The listing gives only the overall size; the sections are proportioned from its photo. */
  (function () {
    var W = 83.88, D = 15.66, H = 38.37, hw = W / 2, hd = D / 2, parts = [], M = 'haver_walnut', t = 0.7, i;
    var tw = 18.2, tx0 = -hw, lz = 8.1, th = (H - lz) / 3;
    [[tx0 + 1.4, -hd + 1.4], [tx0 + tw - 1.4, -hd + 1.4], [tx0 + 1.4, hd - 1.4], [tx0 + tw - 1.4, hd - 1.4]].forEach(function (q) { parts.push(leg([q[0], q[1], 0], [q[0], q[1], lz], 0.5, 0.85, M)); });
    for (i = 0; i < 3; i++) {
      var off = (i % 2) ? 0.76 : 0, x0 = tx0 + off, x1 = x0 + tw - 0.76, z0 = lz + i * th, z1 = z0 + th, cx = (x0 + x1) / 2, dv = x0 + (x1 - x0) * ((i % 2) ? 0.4 : 0.6);
      parts.push(box([cx, 0, z0 + t / 2], [x1 - x0, D, t], M, { icon: false }));
      parts.push(box([cx, 0, z1 - t / 2], [x1 - x0, D, t], M, { icon: i === 2 }));
      parts.push(box([x0 + t / 2, 0, (z0 + z1) / 2], [t, D, th], M, { icon: false }));
      parts.push(box([x1 - t / 2, 0, (z0 + z1) / 2], [t, D, th], M, { icon: false }));
      parts.push(box([dv, 0, (z0 + z1) / 2], [t, D - 0.4, th - 2 * t], M, { icon: false }));
      var nx0 = (i % 2) ? x0 + t : dv, nx1 = (i % 2) ? dv : x1 - t;
      parts.push(box([(nx0 + nx1) / 2, hd - 0.2, (z0 + z1) / 2], [nx1 - nx0, 0.3, th - 2 * t], M, { inner: true, icon: false }));
    }
    var cx0 = tx0 + tw, cw = 35.5, ch = 7.6;
    parts.push(box([cx0 + cw / 2, 0.15, 0.5], [cw - 1.2, D - 1.5, 1.0], 'dark', { icon: false }));
    parts.push(box([cx0 + cw / 2, 0.2, (1.0 + ch) / 2], [cw, D - 0.4, ch - 1.0], M, { bevel: 0.08 }));
    [0, 1].forEach(function (q) { parts.push(box([cx0 + cw * (q + 0.5) / 2, -hd + 0.25, 1.0 + (ch - 1.0) / 2], [cw / 2 - 0.35, 0.5, ch - 1.5], M, { bevel: 0.06, icon: false })); });
    var bx1 = hw, bw = 33.58, bx0 = bx1 - bw, bz0 = 7.95, bz1 = 14.2, bcx = (bx0 + bx1) / 2;
    parts.push(box([bcx, 0, bz1 - t / 2], [bw, D, t], M));
    parts.push(box([bcx, 0, bz0 + t / 2], [bw, D, t], M, { icon: false }));
    [bx0 + t / 2, bcx, bx1 - t / 2].forEach(function (x) { parts.push(box([x, 0, (bz0 + bz1) / 2], [t, D - 0.2, bz1 - bz0 - 2 * t + 0.02], M, { icon: false })); });
    [-1, 1].forEach(function (sy) { parts.push(leg([bx1 - 2.0, sy * (hd - 1.5), 0], [bx1 - 2.0, sy * (hd - 1.5), bz0], 0.5, 0.85, M)); });
    ITEMS.haver = {
      name: 'Baxton Studio Haversham 84 in. Entertainment Center', short: 'Haversham', label: 'Room divider', store: 'The Home Depot', sku: '28862-6784-HD',
      kind: 'Walnut brown · 2 drawers', price: 202.41,
      url: 'https://www.homedepot.com/p/Baxton-Studio-Haversham-84-in-Walnut-Wood-Entertainment-Center-with-2-Drawer-Fits-TVs-Up-to-46-in-with-Built-In-Storage-28862-6784-HD/301174708',
      w: W, d: D, h: H, listed: '83.88 × 15.66 × 38.37 in',
      shape: 'rect', shadow: { k: 0.5, spread: 4 }, parts: parts,
      tops: [[tx0, tx0 + tw, -hd, hd, H], [bx0, bx1, -hd, hd, bz1], [cx0, bx0, -hd, hd, ch]],
      note: 'A TV stand used here as a low divider: 38 in high at the tower end, 14 in along the bench. The listing gives only the overall size, so the three sections are proportioned from its photo.'
    };
  })();

  /* 20. Bed Bath & Beyond Murphy Bed with Height Adjustable Storage Compartments and Shelf, queen, walnut:
         listed 119 l x 61.02 w x 68.22 h in. The bed folds down sideways out of a wall cabinet with a storage tower at one end.
         Two pieces share the product: murphy (folded up) and murphy_open (folded down); the planner switches between them. */
  (function () {
    var W = 119, H = 68.22, DC = 17, DO = 61.02, twr = 32.4, t = 0.75, M = 'murphy_walnut', hw = W / 2;
    function build(open) {
      var D = open ? DO : DC, yb = D / 2, yf = yb - DC, yc = (yb + yf) / 2, parts = [], x1 = hw, x0 = hw - twr, bx0 = -hw, bx1 = x0, tcx = (x0 + x1) / 2;
      [x0 + t / 2, x1 - t / 2].forEach(function (x) { parts.push(box([x, yc, H / 2], [t, DC, H], M, { icon: false })); });
      parts.push(box([tcx, yb - 0.2, H / 2], [twr - 2 * t, 0.3, H - 1], M, { inner: true, icon: false }));
      [11.5, 25.4, 39.3, 53.2].forEach(function (z) { parts.push(box([tcx, yc + 0.3, z], [twr - 2 * t, DC - 0.8, t], M, { inner: true, icon: false })); });
      parts.push(box([tcx, yf + 0.4, 6.1], [twr - 2 * t - 0.3, 0.7, 9.6], M, { bevel: 0.08, icon: false }));
      parts.push(tube([[tcx - 2.2, yf - 0.25, 6.1], [tcx + 2.2, yf - 0.25, 6.1]], 0.18, 'chrome', { seg: 6, icon: false }));
      parts.push(box([tcx, yc, 0.7], [twr - 2 * t, DC - 1, 1.2], M, { icon: false }));
      parts.push(box([bx0 + t / 2, yc, H / 2], [t, DC, H], M, { icon: false }));
      parts.push(box([0, yc, H - t / 2], [W, DC, t], M));
      parts.push(box([(bx0 + bx1) / 2, yb - 0.2, H / 2], [bx1 - bx0 - t, 0.3, H - 1], M, { inner: true, icon: false }));
      parts.push(box([(bx0 + bx1) / 2, yf + 0.5, H - 3.6], [bx1 - bx0 - t, 1.0, 5.6], M, { icon: false }));
      var px0 = bx0 + t + 0.3, px1 = bx1 - 0.3, pcx = (px0 + px1) / 2, pw = px1 - px0;
      if (!open) {
        parts.push(box([pcx, yf + 0.55, 31.3], [pw, 1.1, 58.2], M, { bevel: 0.1, icon: false }));
        [-1, 1].forEach(function (s) { parts.push(box([pcx + s * (pw / 2 - 6), yf - 0.1, 31], [1.6, 0.5, 52], M, { bevel: 0.1, icon: false })); });
      } else {
        var py1 = yb - 0.9, py0 = -yb, pcy = (py0 + py1) / 2, pd = py1 - py0, pz = 12.4, mw = 80, md = 59.2, mh = 9, mcy = py0 + 1.1 + md / 2;
        parts.push(box([pcx, pcy, pz - 0.6], [pw, pd, 1.2], M, { icon: false }));
        [py0 + 0.5, py1 - 0.5].forEach(function (y) { parts.push(box([pcx, y, pz + 1.0], [pw, 1.0, 4.4], M, { bevel: 0.1, icon: false })); });
        [px0 + 0.5, px1 - 0.5].forEach(function (x) { parts.push(box([x, pcy, pz + 1.0], [1.0, pd, 4.4], M, { bevel: 0.1, icon: false })); });
        [-1, 1].forEach(function (s) { parts.push(box([pcx + s * (pw / 2 - 6), py0 + 1.6, (pz - 1.2) / 2], [1.6, 1.6, pz - 1.2], M, { icon: false })); });
        parts.push(box([pcx, mcy, pz + mh / 2], [mw, md, mh], 'mattress', { bevel: 1.6 }));
        parts.push(box([pcx - 12, mcy, pz + mh + 0.7], [54, md + 1.2, 2.2], 'duvet', { bevel: 1.0 }));
        parts.push(box([pcx + 16.5, mcy, pz + mh + 0.9], [6, md + 1.3, 2.6], 'sheet', { bevel: 1.1 }));
        [-1, 1].forEach(function (s) { parts.push(blob([pcx + mw / 2 - 9.5, mcy + s * 14.5, pz + mh + 2.6], [17, 26, 6.0], 'pillow', { e: [0.62, 0.42] })); });
      }
      return parts;
    }
    var common = {
      name: 'Murphy Bed with Height Adjustable Storage Compartments and Shelf', short: 'Queen, folds away', label: 'Murphy bed', store: 'Bed Bath & Beyond', sku: '47088576',
      kind: 'Queen · Walnut', price: 948.95,
      url: 'https://www.bedbathandbeyond.com/Home-Garden/Murphy-Bed-with-Height-Adjustable-Storage-Compartments-and-Shelf/44138834/product.html',
      h: H, shape: 'rect', listed: '119 × 68.2 in; 61 in out from the wall when down',
      note: 'The page prices it from $948.95, with Queen and Walnut as the options shown first. Its listed size (119 × 61.02 × 68.22 in) is with the bed down; the 17 in depth when folded up is an estimate, and the page does not say a mattress is included. The storage tower can go on either end.'
    };
    ITEMS.murphy = mix(common, { w: W, d: DC, shadow: { k: 0.55, spread: 5 }, parts: build(false), toggle: 'murphy_open', state: 'Folded up', flip: 'Fold down', shift: -(DO - DC) / 2, tops: [[-hw, hw, -DC / 2, DC / 2, H]] });
    ITEMS.murphy_open = mix(common, {
      w: W, d: DO, shadow: { k: 0.5, spread: 6 }, parts: build(true), toggle: 'murphy', alias: 'murphy', state: 'Folded down', flip: 'Fold up', shift: (DO - DC) / 2,
      foot: [[-hw, hw, DO / 2 - DC, DO / 2], [-hw + 1.05, hw - twr - 0.3, -DO / 2, DO / 2 - DC]],
      solids: [[-hw, hw, DO / 2 - DC, DO / 2, 0, H], [-hw + 1.05, hw - twr - 0.3, -DO / 2, DO / 2 - DC, 0, 24.5]],
      tops: [[-hw, hw, DO / 2 - DC, DO / 2, H]]
    });
  })();

  /* 21. Wayfair Latitude Run Platform Bed with Integrated Desk and Storage Headboard, twin, walnut:
         listed 43.1 w x 94.1 l x 31.1 h in for the bed. A bookcase headboard, drawers at the foot, and a desk beside the
         headboard. The desk is not in the listed size; it is drawn about 35 x 19 in from the photo, on the left seen from the foot. */
  (function () {
    var BW = 43.1, L = 94.1, H = 31.1, DW = 35, DD = 19, DH = 29.5, W = BW + DW, hw = W / 2, hl = L / 2, M = 'honey_wood', t = 0.75, parts = [];
    var bx0 = -hw + DW, bx1 = hw, bcx = (bx0 + bx1) / 2, hb = 9.5, fb = 9.6, yh0 = hl - hb, yf1 = -hl + fb;
    parts.push(box([bcx, hl - hb / 2, H - t / 2], [BW, hb, t], M));
    [bx0 + t / 2, bx1 - t / 2].forEach(function (x) { parts.push(box([x, hl - hb / 2, H / 2], [t, hb, H], M, { icon: false })); });
    parts.push(box([bcx, hl - 0.2, H / 2], [BW - 2 * t, 0.3, H - 1], M, { inner: true, icon: false }));
    parts.push(box([bcx, hl - hb / 2, 21.6], [BW - 2 * t, hb - 0.4, t], M, { inner: true, icon: false }));
    parts.push(box([bcx, yh0 + 0.4, 10.8], [BW - 2 * t, 0.8, 21.6], M, { icon: false }));
    [bx0 + 0.5, bx1 - 0.5].forEach(function (x) { parts.push(box([x, (yh0 + yf1) / 2, 6.3], [1.0, yh0 - yf1, 12.6], M, { bevel: 0.1, icon: false })); });
    parts.push(box([bcx, (yh0 + yf1) / 2, 11.2], [BW - 2, yh0 - yf1, 0.8], 'slat', { inner: true, icon: false }));
    parts.push(box([bcx, -hl + fb / 2, 6.5], [BW, fb, 13], M, { bevel: 0.1 }));
    [0, 1].forEach(function (q) {
      parts.push(box([bx0 + BW * (q + 0.5) / 2, -hl + 0.2, 6.0], [BW / 2 - 0.6, 0.5, 9.4], M, { bevel: 0.06, icon: false }));
      parts.push(ball([bx0 + BW * (q + 0.5) / 2, -hl - 0.2, 6.0], 0.45, 'alu', { seg: 8, lat: 5, icon: false }));
    });
    var mz = 11.6, mh = 8, my1 = yh0 - 0.2, my0 = my1 - 75, mcy = (my0 + my1) / 2;
    parts.push(box([bcx, mcy, mz + mh / 2], [38, 75, mh], 'mattress', { bevel: 1.5 }));
    parts.push(box([bcx, my0 + 26, mz + mh + 0.7], [39.4, 52, 2.2], 'duvet', { bevel: 1.0 }));
    parts.push(box([bcx, my0 + 50.5, mz + mh + 0.9], [39.6, 5.6, 2.6], 'sheet', { bevel: 1.1 }));
    parts.push(blob([bcx, my1 - 9, mz + mh + 2.5], [26, 16, 6.0], 'pillow', { e: [0.62, 0.42], rx: 6 }));
    var dx0 = -hw, dx1 = bx0, dy0 = hl - DD, dcy = hl - DD / 2;
    parts.push(box([(dx0 + dx1) / 2, dcy, DH - t / 2], [DW, DD, t], M));
    [dx0 + t / 2, dx0 + 8 - t / 2].forEach(function (x) { parts.push(box([x, dcy, (DH - t) / 2], [t, DD - 0.6, DH - t], M, { icon: false })); });
    [1.2, 10.6, 19.8].forEach(function (z) { parts.push(box([dx0 + 4, dcy, z], [8 - 2 * t, DD - 0.8, t], M, { inner: true, icon: false })); });
    parts.push(box([dx0 + 4, hl - 0.2, DH / 2], [8 - 2 * t, 0.3, DH - 1.5], M, { inner: true, icon: false }));
    parts.push(box([(dx0 + 8 + dx1) / 2, hl - 0.5, DH - 4], [dx1 - dx0 - 8, 0.7, 6.5], M, { icon: false }));
    ITEMS.beddesk = {
      name: 'Platform Bed with Integrated Desk and Storage Headboard', short: 'Twin, with desk', label: 'Bed with desk', store: 'Wayfair', sku: 'W122515178',
      kind: 'Latitude Run · Twin · Walnut', price: 439.99, was: 579.99,
      url: 'https://www.wayfair.com/furniture/pdp/latitude-run-platform-bed-with-integrated-desk-and-storage-headboard-w122515178.html?piid=705542184',
      w: W, d: L, h: H, listed: '43.1 × 94.1 × 31.1 in bed, desk beside it',
      shape: 'rect', shadow: { k: 0.55, spread: 6 }, parts: parts,
      foot: [[bx0, bx1, -hl, hl], [dx0, dx1, dy0, hl]], solids: [[bx0, bx1, -hl, hl, 0, H], [dx0, dx1, dy0, hl, 0, DH]],
      tops: [[dx0, dx1, dy0, hl, DH], [bx0, bx1, yh0, hl, H]],
      note: 'The listed size covers the bed, headboard and footboard. The desk beside the headboard is not in it and is drawn about 35 × 19 in from the photo. Drawn with a twin mattress, which is not included. Needs full assembly. Delivery shown as Dec 12 to 16.'
    };
  })();

  /* 22. Modterior Modern Classic Management Office Chair, red: 20.5 w x 22 d x 35 to 38.5 h in, seat 17 to 20.5 in high.
         A ribbed leather sling on an aluminium frame with loop arms and a five-point base on casters. Drawn at its lowest height. */
  (function () {
    var parts = [], k, C = 'chrome', R = 10.9, path = [[-9.6, 17.3], [-4.5, 16.7], [1.5, 16.25], [5.6, 16.6], [7.5, 18.6], [8.3, 23.5], [9.1, 30], [9.8, 34.6]];
    for (k = 0; k < 5; k++) {
      var a = (90 + 72 * k) * Math.PI / 180, ex = R * Math.cos(a) * 0.93, ey = R * Math.sin(a) * 0.93;
      parts.push(tube([[0, 0, 4.9], [ex * 0.6, ey * 0.6, 3.9], [ex, ey, 3.1]], 0.55, 'alu', { seg: 8 }));
      parts.push(ball([ex, ey, 1.25], [1.05, 1.05, 1.25], 'dark', { seg: 10, lat: 6, icon: false }));
    }
    parts.push(cyl(0, 0, 3.6, 9.2, 1.05, 'alu_black', { icon: false }));
    parts.push(cyl(0, 0, 9.2, 14.6, 0.6, C, { icon: false }));
    parts.push(box([0, 0.5, 15.1], [5.6, 7.4, 1.5], 'alu_black', { bevel: 0.3, icon: false }));
    parts.push(shell(path, 8.75, 1.15, 'leather_red', { r: 1.2, dish: 0.5, pw: 8 }));
    [-1, 1].forEach(function (s) {
      parts.push(tube(path.map(function (p) { return [s * 9.05, p[0], p[1] - 0.25]; }), 0.42, C, { fillet: 1.2, seg: 8, icon: false }));
      parts.push(tube([[s * 9.6, -5.6, 17.0], [s * 10.0, -6.4, 23.8], [s * 10.0, -4.2, 26.3], [s * 10.0, 5.6, 26.8], [s * 9.5, 8.0, 24.6]], 0.42, C, { fillet: 1.6, seg: 8, icon: false }));
    });
    parts.push(tube([[-9.05, 3.4, 16.0], [0, 2.6, 15.6], [9.05, 3.4, 16.0]], 0.4, C, { seg: 8, icon: false }));
    ITEMS.mchair = {
      name: 'Modern Classic Management Office Chair', short: 'Management', label: 'Desk chair', store: 'Modterior', sku: 'MT131RED',
      kind: 'Red Italian leather · aluminium frame', price: 399, was: 699,
      url: 'https://www.modterior.com/Modern-Classic-Manage-Office-Chair-RED.html',
      w: 22.4, d: 22.4, h: 35.2, listed: '20.5 × 22 in, 35 to 38.5 in high',
      shape: 'circle', shadow: { k: 0.4, spread: 4 }, parts: parts,
      note: 'Height adjusts; drawn at its lowest, with the seat 17 in high. Arms come off. The page gives no shipping time.'
    };
  })();

  /* 23. YOWOS Flamenco Wave Display Shelf 69.4 in, orange: 15.3 w x 15.3 d x 69.4 h in. A corner shelf: two upright panels
         with a wave-cut front edge and five quarter-round shelves. The corner it fits into is at +x, +y. */
  (function () {
    var S = 15.3, H = 69.4, c = S / 2, t = 0.6, parts = [], M = 'yowos_orange', z, prof = [[0, 0]];
    var CP = [[0, 15.3], [6, 15.3], [13.4, 12.1], [18.3, 7.2], [24.4, 10], [32.9, 13.6], [40.2, 12.1], [47.5, 7.2], [54.8, 6.4], [60.9, 8.5], [69.4, 9.3]];
    function wAt(zz) { for (var i = 0; i < CP.length - 1; i++) if (zz <= CP[i + 1][0]) { var f = (zz - CP[i][0]) / (CP[i + 1][0] - CP[i][0]); f = f * f * (3 - 2 * f); return CP[i][1] + (CP[i + 1][1] - CP[i][1]) * f; } return CP[CP.length - 1][1]; }
    for (z = 0; z < H; z += 1.3) prof.push([wAt(z), z]);
    prof.push([wAt(H), H]); prof.push([0, H]);
    parts.push(ext(prof.map(function (p) { return [c - p[0], p[1]]; }).reverse(), c - t, c, M, { plane: 'xz' }));
    parts.push(ext(prof.map(function (p) { return [c - p[0], p[1]]; }).reverse(), c - t, c, M, { plane: 'yz' }));
    [0.4, 18.3, 35.3, 50.4, 61.6].forEach(function (zs) {
      var r = wAt(zs) - 0.5, p = [[c - t, c - t]], a;
      for (a = 180; a <= 270.01; a += 7.5) p.push([c - t + r * Math.cos(a * Math.PI / 180), c - t + r * Math.sin(a * Math.PI / 180)]);
      parts.push(ext(p, zs, zs + t, M, { plane: 'xy' }));
    });
    ITEMS.flamenco = {
      name: 'YOWOS Flamenco Wave Display Shelf 69.4″H', short: 'Flamenco Wave', label: 'Corner bookshelf', store: 'Yowos', sku: '',
      kind: 'Orange · 5 tiers · plywood', price: 139, was: 309,
      url: 'https://yowos.com/products/yowos-viva-la-vida-series-flamenco-wave-corner-bookshelf?variant=43251259080773',
      w: S, d: S, h: H, listed: '15.3 × 15.3 × 69.4 in',
      shape: 'rect', shadow: { k: 0.4, spread: 3 }, parts: parts,
      note: 'A corner piece: turn it so its two flat sides meet the walls. Needs assembly. In stock, ships in 1 to 3 business days.'
    };
  })();

  /* 24. Voltyx area rug, checkered border, colour "House Reflection - 01", the 50 x 80 cm size the link selects (19.7 x 31.5 in).
         A yellow field with a scalloped edge inside a border of brown and blue blocks. It lies flat: other pieces stand on it. */
  (function () {
    var W = 31.5, D = 19.7, parts = [], bw = 2.6, nx = 8, ny = 5, i, p = [];
    parts.push(box([0, 0, 0.14], [W, D, 0.28], 'rug_brown', { bevel: 0.05 }));
    for (i = 0; i < nx; i++) [-1, 1].forEach(function (s) { if ((i + (s > 0 ? 1 : 0)) % 2 === 0) parts.push(box([-W / 2 + W * (i + 0.5) / nx, s * (D / 2 - bw / 2), 0.29], [W / nx, bw, 0.04], 'rug_blue')); });
    /* the short sides run between the long sides' corner blocks, so no two blocks lie on top of each other, and the colours keep alternating round the corners */
    var ih = D - 2 * bw; ny = 4;
    for (i = 0; i < ny; i++) [-1, 1].forEach(function (s) { if ((i + (s > 0 ? 0 : 1)) % 2 === 0) parts.push(box([s * (W / 2 - bw / 2), -ih / 2 + ih * (i + 0.5) / ny, 0.29], [bw, ih / ny, 0.04], 'rug_blue')); });
    function side(x0, y0, x1, y1, n) {
      var ox = (y1 - y0), oy = -(x1 - x0), l = Math.sqrt(ox * ox + oy * oy), k; ox /= l; oy /= l;
      for (k = 0; k < n * 8; k++) { var s = k / (n * 8), b = 0.9 * Math.abs(Math.sin(Math.PI * n * s)); p.push([x0 + (x1 - x0) * s + ox * b, y0 + (y1 - y0) * s + oy * b]); }
    }
    var fx = W / 2 - bw - 0.7, fy = D / 2 - bw - 0.7;
    side(-fx, -fy, fx, -fy, 6); side(fx, -fy, fx, fy, 4); side(fx, fy, -fx, fy, 6); side(-fx, fy, -fx, -fy, 4);
    parts.push(ext(p, 0.28, 0.35, 'rug_yellow', { plane: 'xy' }));
    ITEMS.rug = {
      name: 'Area Rug, Checkered Pattern with Contrasting Border', short: 'Voltyx, 50 × 80 cm', label: 'Yellow rug', store: 'Voltyx', sku: 'Wiio+16607230591244',
      kind: 'House Reflection - 01 · 50 × 80 cm', price: 235.90, was: 381.99,
      url: 'https://voltyx.de/en/products/area-rug-checkered-pattern-low-pile-stain-resistant-fibers?variant=68241270309094',
      w: W, d: D, h: 0.35, listed: '31.5 × 19.7 in (80 × 50 cm)',
      shape: 'rect', shadow: { k: 0, spread: 1 }, parts: parts, flat: true,
      note: 'Your link selects the smallest but one size, 50 × 80 cm (about 20 × 31 in), which is doormat size. The same rug comes in sizes up to 160 × 230 cm. Ships to the USA: 1 to 5 working days to process, then 1 to 5 by USPS.'
    };
  })();

  /* 25. The same Voltyx rug in colour "House Reflection - 07", the 80 x 160 cm size the second link selects (31.5 x 63 in).
         A terracotta field crossed by a fine cream windowpane check, inside a brick-red border with a cream outer line. */
  (function () {
    var W = 63, D = 31.5, parts = [], bw = 2.3, e = 0.35, nx = 12, ny = 6, i, fw = W - 2 * bw, fd = D - 2 * bw;
    parts.push(box([0, 0, 0.14], [W, D, 0.28], 'rug_cream', { bevel: 0.05 }));
    parts.push(box([0, 0, 0.29], [W - 2 * e, D - 2 * e, 0.04], 'rug_brick'));
    parts.push(box([0, 0, 0.31], [fw, fd, 0.04], 'rug_terra'));
    var lw = 0.22, j;
    for (i = 1; i < ny; i++) parts.push(box([0, -fd / 2 + fd * i / ny, 0.33], [fw, lw, 0.03], 'rug_cream'));
    /* the lines across are cut where they meet the lines along, so no two lie on top of each other */
    for (i = 1; i < nx; i++) for (j = 0; j < ny; j++) {
      var y0 = -fd / 2 + fd * j / ny + (j ? lw / 2 : 0), y1 = -fd / 2 + fd * (j + 1) / ny - (j < ny - 1 ? lw / 2 : 0);
      parts.push(box([-fw / 2 + fw * i / nx, (y0 + y1) / 2, 0.33], [lw, y1 - y0, 0.03], 'rug_cream'));
    }
    ITEMS.rug2 = {
      name: 'Area Rug, Checkered Pattern with Contrasting Border', short: 'Voltyx, 80 × 160 cm', label: 'Checked rug', store: 'Voltyx', sku: 'Wiio+16607230591244',
      kind: 'House Reflection - 07 · 80 × 160 cm', price: 235.90, was: 381.99,
      url: 'https://voltyx.de/en/products/area-rug-checkered-pattern-low-pile-stain-resistant-fibers?variant=68241271357670',
      w: W, d: D, h: 0.35, listed: '63 × 31.5 in (160 × 80 cm)',
      shape: 'rect', shadow: { k: 0, spread: 1 }, parts: parts, flat: true,
      note: 'Your second rug link selects colour House Reflection - 07 in the 80 × 160 cm size (about 2 ft 7 in × 5 ft 3 in), a runner. The page lists it as loop-textured cotton with a washed backing and says only a few are left. The check is drawn from the store photo of a larger size, so the number of squares is approximate.'
    };
  })();

  /* 26. The Rug Decor 5x5 Square Modern Solid Design Rust Hand Tufted Wool Rug, sold through Shop: 5 ft x 5 ft.
         One solid rust colour with the faint uneven bands of hand-dyed wool. */
  (function () {
    var W = 60, parts = [], ys = [-24.5, -17, -11.5, -3, 4.5, 9, 16.5, 23], hs = [3.2, 1.6, 4.4, 2.2, 5, 1.4, 3.6, 2.4];
    parts.push(box([0, 0, 0.25], [W, W, 0.5], 'rug_rust', { bevel: 0.08 }));
    ys.forEach(function (y, k) { parts.push(box([0, y, 0.5], [W - 0.6, hs[k], 0.03], k % 2 ? 'rug_rust_dk' : 'rug_rust_lt', { icon: false })); });   /* in 3D only: the plan shows one plain colour */
    ITEMS.rug3 = {
      name: '5x5 Square Modern Solid Design Rust Hand Tufted Wool Rug', short: 'The Rug Decor, 5 × 5 ft', label: 'Rust rug', store: 'The Rug Decor, on Shop', sku: '',
      kind: 'Rust · 5 × 5 ft square · hand-tufted wool', price: 297.99, was: 350,
      url: 'https://shop.com/products/15507130155142?variantId=68050912379014',
      w: W, d: W, h: 0.52, listed: '60 × 60 in (5 × 5 ft)',
      shape: 'rect', shadow: { k: 0, spread: 1 }, parts: parts, flat: true,
      note: 'The page says only one is left. It gives the size as 5 × 5 ft and no pile height, so the half-inch thickness is an estimate.'
    };
  })();

  /* flat surfaces of the first pieces that a table lamp can sit on: [x0, x1, y0, y1, height] in the piece's own frame */
  ITEMS.esu.tops = [[-12.25, 12.25, -8, 8, 20.5]];
  ITEMS.kside.tops = [[-15.2, 15.2, -7.5, 7.5, 22]];
  ITEMS.dtable.tops = [[-23.6, 23.6, -11.8, 11.8, 29.13]];
  /* a chair may be pushed in under a table or desk: `knee` lists the outline rectangles (by index) a chair can overlap */
  ITEMS.dtable.knee = [0]; ITEMS.beddesk.knee = [1];
  ITEMS.dchair.chair = true; ITEMS.mchair.chair = true;
  ITEMS.ctable.tops = [[-14, 14, -6, 12, 16]];

  /* ------------------------------------------------------------------ third batch, December 1, 2026 (evening): seven more linked pieces */

  /* 27. Corrigan Studio 71" Mid Century Modern Leather Convertible Futon, brown faux leather (Wayfair W009209705):
         71 w x 33 d x 31.5 h in as a sofa, seat 16 high and 20.87 deep, legs 7.87; folded flat it is a 71 x 42 in bed.
         A split seat and split back quilted in square pillows, short padded arms that hinge up, black metal legs.
         Two states of one product, like the Murphy bed: futon (sofa) and futon_flat (bed). */
  (function () {
    var W = 71, DS = 33, DF = 42, H = 31.5, zs = 16, zl = 7.87, sd = 20.87, L = 'leather_cognac', hw = W / 2, aw = 5.3, sw = (W - 2 * aw) / 2;
    function legs(parts, yf, yb) {
      [-1, 0, 1].forEach(function (sx) {
        var x = sx * (hw - aw - 2.4);
        parts.push(leg([x + sx * 1.3, yf - 1.7, 0], [x, yf + 1.2, zl], 0.32, 0.6, 'alu_black'));
        parts.push(leg([x + sx * 1.3, yb + 1.7, 0], [x, yb - 1.2, zl], 0.32, 0.6, 'alu_black'));
      });
      parts.push(box([0, (yf + yb) / 2, zl + 0.45], [W - 2 * aw - 3, yb - yf + 4.4, 0.9], 'alu_black', { icon: false }));
    }
    function quilt(parts, cx, y0, y1, rows) {               /* square pillows on top of a seat half */
      var cw = (sw - 0.5) / 3, rd = (y1 - y0) / rows, i, j;
      for (i = 0; i < 3; i++) for (j = 0; j < rows; j++)
        parts.push(box([cx - sw / 2 + 0.25 + cw * (i + 0.5), y0 + rd * (j + 0.5), zs - 1.5], [cw - 0.14, rd - 0.14, 3.0], L, { bevel: 1.05, icon: false }));
    }
    var sofa = [], y0 = -DS / 2, ys1 = y0 + sd, a = 20 * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), bh = 16.6, bt = 5.2;
    legs(sofa, y0 + 4.4, ys1 - 1.8);
    [-1, 1].forEach(function (sx) {
      var cx = sx * (sw / 2 + 0.12), i, j, cw = (sw - 0.5) / 3;
      sofa.push(box([cx, y0 + (sd + 1.6) / 2, zs - 4.4], [sw - 0.24, sd + 1.6, 5.6], L, { bevel: 1.1 }));
      quilt(sofa, cx, y0 + 0.15, ys1 - 0.1, 2);
      /* the back: a slab leaning 20 degrees, pillows on its face */
      var py = ys1 + 4.0, pz = zs - 1.6, cy = py + bh / 2 * sa, cz = pz + bh / 2 * ca;
      sofa.push(box([cx, cy, cz], [sw - 0.24, bt, bh], L, { bevel: 1.1, rx: -20 }));
      for (i = 0; i < 3; i++) for (j = 0; j < 2; j++) {
        var u = (j - 0.5) * bh / 2, f = bt / 2 + 0.35;
        sofa.push(box([cx - sw / 2 + 0.25 + cw * (i + 0.5), cy + u * sa - f * ca, cz + u * ca + f * sa], [cw - 0.14, 2.6, bh / 2 - 0.14], L, { bevel: 1.05, rx: -20, icon: false }));
      }
      /* the arm, hinged up about 22 degrees */
      var x0 = hw - aw - 0.05, x1 = hw;
      sofa.push(ext([[sx * x0, zs - 5.0], [sx * (x1 - 0.3), zs - 2.9], [sx * x1, zs + 1.6], [sx * (x0 + 0.3), zs - 0.3]], y0 + 0.5, ys1 - 0.6, L, { plane: 'xz', bevel: 0.9, smooth: 50 }));
    });
    var flat = [], f0 = -DF / 2;
    legs(flat, f0 + 4.4, f0 + sd - 1.8);
    [-1, 1].forEach(function (sx) {
      var cx = sx * (sw / 2 + 0.12);
      flat.push(leg([sx * (hw - aw - 5), DF / 2 - 3.0, 0], [sx * (hw - aw - 5), DF / 2 - 4.6, zs - 7.2], 0.3, 0.45, 'alu_black'));
      flat.push(box([cx, 0, zs - 4.4], [sw - 0.24, DF - 0.2, 5.6], L, { bevel: 1.1 }));
      quilt(flat, cx, f0 + 0.15, DF / 2 - 0.15, 4);
      flat.push(box([sx * (hw - aw / 2 - 0.05), f0 + sd / 2, zs - 3.3], [aw - 0.2, sd - 0.9, 4.6], L, { bevel: 1.0 }));
    });
    var common = {
      name: '71" Mid Century Modern Leather Convertible Futon, Twin Size, with Adjustable Arms', short: 'Corrigan Studio · brown', label: 'Futon sofa', store: 'Wayfair', sku: 'W009209705',
      kind: 'Corrigan Studio · Brown faux leather', price: 249.99, was: 289,
      url: 'https://www.wayfair.com/furniture/pdp/corrigan-studio-71-mid-century-modern-leather-convertible-futon-twin-size-with-adjustable-arms-w009209705.html?piid=1985894112',
      listed: '71 × 33 × 31.5 in; 71 × 42 in folded flat', shape: 'rect', fit: true,
      note: 'Your link selects Brown; Black was out of stock. The page showed a Cyber Monday price. It folds flat to a 71 × 42 in sleeping surface: tap it a second time, or use Fold, to switch. Weight limit 750 lb. Delivery shown as Dec 6 to 8.'
    };
    ITEMS.futon = mix(common, { w: W, d: DS, h: H, shadow: { k: 0.5, spread: 6 }, parts: sofa, toggle: 'futon_flat', state: 'Set up as a sofa', flip: 'Fold flat', shift: -(DF - DS) / 2 });
    ITEMS.futon_flat = mix(common, { w: W, d: DF, h: zs, shadow: { k: 0.5, spread: 6 }, parts: flat, toggle: 'futon', alias: 'futon', state: 'Folded flat as a bed', flip: 'Sit up', shift: (DF - DS) / 2 });
  })();

  /* 28. George Oliver 55'' Upholstered Loveseat, green faux leather (Wayfair W112330790): 55 w x 25 d x 31.5 h in, seat 17 high,
         back 14.5 above the seat. An armless bench seat sewn in channels, a short back cushion toward one end, a small swivelling
         wood table on a black post at the front corner, four black metal legs. */
  (function () {
    var W = 55, D = 25, H = 31.5, zs = 17, parts = [], G = 'leather_green', hw = W / 2, hd = D / 2, i, n = 6, cw = (W - 0.6) / n, sy0 = -hd + 1.15, sdp = D - 1.15;
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sy) {
      parts.push(leg([sx * (hw - 1.2), sy * (hd - 1.6) + (sy < 0 ? 0.6 : 0), 0], [sx * (hw - 4.6), sy * (hd - 4.0) + (sy < 0 ? 0.6 : 0), 7.5], 0.3, 0.6, 'alu_black'));
    }); });
    parts.push(box([0, sy0 + sdp / 2, 7.9], [W - 3.4, sdp - 3, 0.9], 'alu_black', { icon: false }));
    parts.push(box([0, sy0 + sdp / 2, 10.0], [W - 0.3, sdp - 0.2, 3.4], G, { bevel: 1.3 }));
    for (i = 0; i < n; i++) parts.push(box([-hw + 0.3 + cw * (i + 0.5), sy0 + sdp / 2, 14.2], [cw - 0.08, sdp - 0.4, 5.6], G, { bevel: 1.7 }));
    var bw = 34, bx = -hw + 1.6 + bw / 2;                     /* back cushion, toward the -x end: the left as you face the piece */
    parts.push(box([bx, hd - 3.5, zs + 7.0], [bw, 6.0, 14.6], G, { bevel: 2.2, rx: -7 }));
    parts.push(box([bx, hd - 1.7, zs + 0.4], [bw - 8, 1.1, 3.2], 'alu_black', { icon: false }));
    var px = -hw + 3.4, py = -hd + 0.6, top = [], q;         /* the swivel table: post at the front corner, top swung in over the seat */
    parts.push(tube([[px, py, 8.4], [px, py, 23.2], [px + 1.4, py + 1.6, 24.4]], 0.55, 'alu_black', { seg: 8 }));
    for (q = 0; q < 360; q += 12) { var cq = Math.cos(q * Math.PI / 180), sq = Math.sin(q * Math.PI / 180); top.push([10.4 * (cq < 0 ? -1 : 1) * Math.pow(Math.abs(cq), 0.6), 5.2 * (sq < 0 ? -1 : 1) * Math.pow(Math.abs(sq), 0.6)]); }
    parts.push(ext(top, 24.4, 25.2, 'table_walnut', { plane: 'xy', c: [px + 9.2, py + 5.8, 0], bevel: 0.28, smooth: 60 }));
    ITEMS.loveseat = {
      name: "55'' Upholstered Loveseat", short: 'George Oliver · 55 in', label: 'Green loveseat', store: 'Wayfair', sku: 'W112330790',
      kind: 'George Oliver · Green faux leather', price: 279.99, was: 335.99,
      url: 'https://www.wayfair.com/furniture/pdp/george-oliver-55-upholstered-loveseat-w112330790.html?piid=1508975792',
      w: W, d: D, h: H, fit: true, listed: '55 × 25 × 31.5 in',
      shape: 'rect', shadow: { k: 0.5, spread: 6 }, parts: parts,
      note: 'Your link selects Green; it also comes in beige, black, blue, gray and pink. Armless, with a short back cushion and a small swivelling table on a post. The back cushion is drawn toward the left end as you face it, from the photos; the listing does not say whether it can go at the other end. Weight limit 500 lb. Delivery shown as Dec 5 to 7.'
    };
  })();

  /* 29. Latitude Run L-Shaped Corner Breakfast Nook Bench With Hidden Flip-Top Storage, brown (Wayfair W122290949).
         The listing's 43.3 w x 15.7 d x 17.9 h in is one storage bench; its dimension drawing shows the L as 59 in along each wall,
         15.7 deep and 17.9 high: two benches with rounded free ends and a square corner unit. Fluted sides, flat lids, no back,
         no cushions. The outer corner of the L is at +x, +y. */
  (function () {
    var S = 59, T = 15.7, H = 17.9, h = S / 2, e = h - T, M = 'nook_brown', parts = [], rr = T / 2, g = 0.2, i, k, zf0 = 0.6, zf1 = H - 0.9, zc = (zf0 + zf1) / 2, zh = zf1 - zf0;
    function arc(cx, cy, r, a0, a1) { var p = [], a; for (a = a0; a <= a1 + 0.01; a += 10) p.push([cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)]); return p; }
    function benchA(d) { return [[e - (d ? g : 0), e + d], [e - (d ? g : 0), h - d]].concat(arc(-h + rr, h - rr, rr - d, 90, 270)); }          /* along the back wall, round end at -x */
    function benchC(d) { return [[h - d, e - (d ? g : 0)], [e + d, e - (d ? g : 0)]].concat(arc(h - rr, -h + rr, rr - d, 180, 360)); }         /* along the side wall, round end at -y */
    [[benchA, 'a'], [benchC, 'c']].forEach(function (b) {
      parts.push(ext(b[0](1.0), 0, 0.5, 'alu_black', { plane: 'xy', icon: false }));
      parts.push(ext(b[0](g), 0.5, H - 0.8, M, { plane: 'xy', smooth: 60 }));
      parts.push(ext(b[0](0), H - 0.8, H, M, { plane: 'xy', bevel: 0.2, smooth: 60 }));
    });
    parts.push(box([h - rr, h - rr, 0.25], [T - 2, T - 2, 0.5], 'alu_black', { icon: false }));
    parts.push(box([h - rr, h - rr, (0.5 + H - 0.8) / 2], [T - 2 * g, T - 2 * g, H - 1.3], M));
    parts.push(box([h - rr, h - rr, H - 0.4], [T, T, 0.8], M, { bevel: 0.2 }));
    /* the fluting: a narrow rib about every inch, all the way round */
    var fo = { icon: false };
    for (i = -h + rr; i <= h - g - 0.3; i += 0.98) { parts.push(box([i, h - g, zc], [0.5, 0.2, zh], M, fo)); parts.push(box([h - g, i, zc], [0.2, 0.5, zh], M, fo)); }
    for (i = -h + rr; i <= e - g - 0.3; i += 0.98) { parts.push(box([i, e + g, zc], [0.5, 0.2, zh], M, fo)); parts.push(box([e + g, i, zc], [0.2, 0.5, zh], M, fo)); }
    for (k = 96; k <= 264; k += 7.2) {
      var ak = k * Math.PI / 180, bk = (k + 90) * Math.PI / 180;
      parts.push(box([-h + rr + (rr - g) * Math.cos(ak), h - rr + (rr - g) * Math.sin(ak), zc], [0.2, 0.5, zh], M, { icon: false, rz: k }));
      parts.push(box([h - rr + (rr - g) * Math.cos(bk), -h + rr + (rr - g) * Math.sin(bk), zc], [0.2, 0.5, zh], M, { icon: false, rz: k + 90 }));
    }
    parts.push(box([-4, e + g, H - 1.25], [3.4, 0.5, 0.7], 'alu_black', fo));        /* finger notches under the lids */
    parts.push(box([e + g, -4, H - 1.25], [0.5, 3.4, 0.7], 'alu_black', fo));
    ITEMS.nook = {
      name: 'L-Shaped Corner Breakfast Nook Bench With Hidden Flip-Top Storage', short: 'Latitude Run · L-shaped', label: 'Breakfast nook bench', store: 'Wayfair', sku: 'W122290949',
      kind: 'Latitude Run · Brown · bench only', price: 279.99, was: 639.99,
      url: 'https://www.wayfair.com/furniture/pdp/latitude-run-l-shaped-corner-breakfast-nook-bench-with-hidden-flip-top-storage-w122290949.html?piid=1716118461',
      w: S, d: S, h: H, listed: '59 × 59 in along the walls, 15.7 deep, 17.9 high',
      shape: 'rect', shadow: { k: 0.55, spread: 5 }, parts: parts,
      foot: [[-h, h, e, h], [e, h, -h, e]], solids: [[-h, h, e, h, 0, H], [e, h, -h, e, 0, H]], tops: [[-h, h, e, h, H], [e, h, -h, e, H]],
      note: 'Bench only: no table, cushions or backrest come with it. The listing gives 43.3 × 15.7 × 17.9 in, which is one of the two storage benches; its dimension drawing shows the L as 59 in along each wall, and that is how it is drawn. Flip-top storage. Weight limit 242 lb. Needs full assembly. Delivery shown as Dec 6.'
    };
  })();

  /* 30. George Oliver 3 Panels Nut-brown Manufactured Wood Folding Room Divider (Wayfair W118469024), the 70.87 h x 70.87 w size:
         three hinged panels 1.97 in thick, each with a column of four round inserts that pivot. Drawn standing in a shallow zigzag
         (16 degrees), which makes it about 68.6 in across and 8.4 in deep, with the inserts closed. */
  (function () {
    var pw = 70.87 / 3, t = 1.97, H = 70.87, a = 16, ar = a * Math.PI / 180, c = pw * Math.cos(ar), s = pw * Math.sin(ar), parts = [], k, j, r = 7.2;
    function disc(cz) { var p = [], q; for (q = 0; q < 360; q += 12) p.push([r * Math.cos(q * Math.PI / 180), cz + r * Math.sin(q * Math.PI / 180)]); return p; }
    for (k = 0; k < 3; k++) {
      var rz = (k % 2 ? 1 : -1) * a, cx = (k - 1) * c;
      parts.push(box([cx, 0, H / 2], [pw - 0.14, t, H], 'screen_brown', { rz: rz, bevel: 0.14 }));
      for (j = 0; j < 4; j++) parts.push(ext(disc(H * (j + 0.5) / 4), -t / 2 - 0.07, t / 2 + 0.07, 'screen_cream', { plane: 'xz', rz: rz, c: [cx, 0, 0], smooth: 60, icon: false }));
    }
    ITEMS.screen = {
      name: '3 Panels Nut-brown Manufactured Wood Folding Room Divider', short: 'George Oliver · 3 panels', label: 'Folding screen', store: 'Wayfair', sku: 'W118469024',
      kind: 'George Oliver · 70.87 in high × 70.87 in wide', price: 1099.99, was: 1469.99,
      url: 'https://www.wayfair.com/furniture/pdp/george-oliver-3-panels-nut-brown-manufactured-wood-folding-room-divider-w118469024.html?piid=731631615',
      w: 3 * c + t * Math.sin(ar), d: s + t * Math.cos(ar), h: H, listed: '70.87 × 70.87 × 1.97 in opened flat',
      shape: 'rect', shadow: { k: 0.5, spread: 4 }, parts: parts,
      note: 'Your link selects the 70.87 in high × 70.87 in wide size. Three hinged panels with round inserts that pivot; drawn standing in a shallow zigzag, about 68½ in across and 8½ in deep, with the inserts closed. The page showed delivery in 9 to 10 weeks.'
    };
  })();

  /* 31. Interior Icons Gordon Chair, oxblood vegan leather (TES690): 28 w x 25 d x 29 h in. Wide flat bars of polished stainless
         steel run up the front as legs and back as arms; two bars close together stand at the middle of the back; a thick seat pad
         and a floating back bolster, both button tufted. Only the overall size is listed. */
  (function () {
    var W = 28, D = 25, H = 29, parts = [], O = 'leather_oxblood', C = 'chrome', hw = W / 2, hd = D / 2, bw = 3.2, bt = 0.45, za = 20.6, rc = 1.9, q;
    [-1, 1].forEach(function (sx) {
      var x = sx * (hw - bw / 2), pr = [[-hd, 0], [-hd + bt, 0], [-hd + bt, za - rc]];
      for (q = 180; q >= 90; q -= 15) pr.push([-hd + rc + (rc - bt) * Math.cos(q * Math.PI / 180), za - rc + (rc - bt) * Math.sin(q * Math.PI / 180)]);
      pr.push([hd - 3.2, za - bt], [hd - 3.2, za]);
      for (q = 90; q <= 180; q += 15) pr.push([-hd + rc + rc * Math.cos(q * Math.PI / 180), za - rc + rc * Math.sin(q * Math.PI / 180)]);
      parts.push(ext(pr, x - bw / 2, x + bw / 2, C, { plane: 'yz', smooth: 50 }));
      parts.push(box([sx * 1.6, hd - 1.1, 13.7], [2.3, bt, 27.4], C));                       /* the split spine */
      [-1, 1].forEach(function (sy) { parts.push(ball([sx * 5.2, -1.3 + sy * 4.6, 17.05], [0.5, 0.5, 0.2], O, { seg: 8, lat: 4, icon: false })); });
      parts.push(ball([sx * 5.4, hd - 6.75, 24.95], [0.5, 0.22, 0.5], O, { seg: 8, lat: 4, icon: false }));
    });
    parts.push(box([0, -hd + 1.3, 11.0], [W - 2 * bw - 0.2, 0.9, 1.3], C, { icon: false }));
    parts.push(box([0, hd - 1.9, 11.0], [W - 2 * bw - 0.2, 0.9, 1.3], C, { icon: false }));
    parts.push(box([0, -1.3, 14.45], [W - 2 * bw - 0.5, 21.4, 5.5], O, { bevel: 1.7 }));
    parts.push(box([0, hd - 4.0, 24.7], [W - 2 * bw + 1.6, 5.4, 8.6], O, { bevel: 2.1, rx: -8 }));
    ITEMS.gordon = {
      name: 'Gordon Chair', short: 'Gordon · oxblood', label: 'Chrome armchair', store: 'Interior Icons', sku: 'TES690',
      kind: 'Oxblood vegan leather · polished stainless steel', price: 549, was: 3150,
      url: 'https://interioricons.com/products/gordon-chair-oxblood-vegan-leather',
      w: W, d: D, h: H, fit: true, listed: '28 × 25 × 29 in',
      shape: 'rect', shadow: { k: 0.45, spread: 5 }, parts: parts,
      note: 'The page showed $549 beside a crossed-out price of about $3,150. Ships fully assembled in about 6 weeks from Los Angeles. Only the overall size is listed, so the seat height, about 17 in, is taken from the photos.'
    };
  })();

  /* 32. Brink & Campman Element Chad Brown Blue, the 4 ft 7 in x 5 ft 5 in size (Perigold P110207913): 55 x 65 in, pile 0.71 in.
         A freeform hand-tufted wool rug of three overlapping pebble shapes: brown, slate blue and a pale grey that shows at the
         left end and along the top. The outlines are drawn from the store photo. */
  (function () {
    function loop(P, n) {                                   /* a smooth closed outline through the points */
      var out = [], m = P.length, i, k, d;
      for (i = 0; i < m; i++) {
        var p0 = P[(i + m - 1) % m], p1 = P[i], p2 = P[(i + 1) % m], p3 = P[(i + 2) % m];
        for (k = 0; k < n; k++) {
          var t = k / n, t2 = t * t, t3 = t2 * t, pt = [0, 0];
          for (d = 0; d < 2; d++) pt[d] = 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3);
          out.push(pt);
        }
      }
      return out;
    }
    var parts = [];
    parts.push(ext(loop([[32.2, -3], [25, 7.5], [12, 15], [-2, 21.5], [-16, 26.4], [-26.5, 23.5], [-30, 14], [-27.5, 3], [-27, -9], [-21, -18], [-9, -24.4], [5, -27.2], [18, -23], [28, -12.5]], 5), 0, 0.66, 'rug_cocoa', { plane: 'xy', bevel: 0.18, smooth: 70 }));
    parts.push(ext(loop([[-32.2, 2], [-29, -5.5], [-20, -8], [0, 0], [14, 12], [16.5, 21.5], [9, 27.2], [-6, 25.8], [-20, 18], [-30, 10]], 5), 0, 0.685, 'rug_mist', { plane: 'xy', smooth: 70 }));
    parts.push(ext(loop([[17, 4], [12.5, 16.5], [0, 24.6], [-14, 22.6], [-24.5, 12], [-26.8, -2], [-20, -14.5], [-6, -20.8], [8, -17], [15, -7]], 5), 0, 0.71, 'rug_slate', { plane: 'xy', smooth: 70 }));
    ITEMS.rug4 = {
      name: 'Element Chad Brown Blue', short: 'Brink & Campman, 4′7″ × 5′5″', label: 'Pebble rug', store: 'Perigold', sku: 'P110207913',
      kind: 'Brink & Campman · 4′7″ × 5′5″ · hand-tufted wool', price: 454, was: 774.39,
      url: 'https://www.perigold.com/rugs/pdp/brink-campman-element-chad-brown-blue-p110207913.html?piid=688894641',
      w: 65, d: 55, h: 0.71, fit: true, listed: '65 × 55 in (4 ft 7 in × 5 ft 5 in)',
      shape: 'rect', shadow: { k: 0, spread: 1 }, parts: parts, flat: true,
      note: 'Your link selects the smallest size, 4 ft 7 in × 5 ft 5 in; it comes in four larger ones. A freeform rug of three overlapping shapes, drawn from the store photo, so the outline is approximate. The page showed 3 left in stock and delivery by Dec 3.'
    };
  })();

  /* 33. CB2 Rough Cast Black Aluminum Indoor Planter Large (SKU 430826): 18 w x 18 d x 18 h in, a rounded pot in dark plated aluminum,
         watertight with no drainage hole. The link is the planter only; a fiddle-leaf fig is drawn in it, as in the store photo. */
  (function () {
    var parts = [], lv = 'leaf_green', i;
    var pot = lathe(0, 0, [[0, 0], [4.6, 0], [6.7, 1.1], [8.3, 4.2], [9.0, 8.2], [8.85, 12], [8.15, 15.4], [7.45, 17.7], [7.25, 18], [6.95, 18], [7.0, 17.4], [7.5, 15.4], [0, 15.4]], 'cast_nickel'); pot.smooth = true; parts.push(pot);
    parts.push(cyl(0, 0, 15.4, 15.8, 7.35, 'soil', { icon: false }));
    parts.push(tube([[-0.8, 0.3, 15.6], [-1.6, 0.7, 26], [-3.0, 1.1, 36], [-3.9, 1.6, 43.5]], 0.42, 'bark', { seg: 8, icon: false }));
    parts.push(tube([[1.0, -0.5, 15.6], [2.1, -1.0, 25], [3.4, -0.7, 33], [4.6, 0.3, 39.5]], 0.36, 'bark', { seg: 8, icon: false }));
    /* leaves: flattened ovals, [x, y, z, facing] where facing 0 lies flat, 1 stands across x, 2 stands across y */
    [[-7.0, 2.0, 26.5, 0], [-2.0, -5.5, 28.5, 0], [-6.5, -2.5, 33, 2], [-1.0, 5.6, 32, 0], [-8.0, 3.5, 38.5, 1], [-3.0, -3.5, 40, 0], [-5.5, 6.0, 43.5, 0], [-3.6, 0.8, 47.3, 1],
     [6.5, -4.0, 25.5, 0], [7.6, 2.5, 29.5, 1], [3.0, -6.0, 32.5, 2], [7.4, -1.5, 35.5, 0], [3.2, 4.6, 37.5, 0], [5.6, 1.6, 43, 2], [1.0, -2.0, 44.6, 0]].forEach(function (l) {
      var r = l[3] === 0 ? [3.3, 2.5, 0.42] : l[3] === 1 ? [0.45, 2.6, 3.4] : [2.6, 0.45, 3.4];
      parts.push(ball([l[0], l[1], l[2]], r, lv, { seg: 10, lat: 6 }));
    });
    ITEMS.planter = {
      name: 'Rough Cast Black Aluminum Indoor Planter Large', short: 'CB2 · 18 in', label: 'Planter and plant', store: 'CB2', sku: '430826',
      kind: 'Black plated aluminum · planter only', price: 251, was: 359,
      url: 'https://www.cb2.com/rough-cast-black-aluminum-indoor-planter-large/s430826',
      w: 18, d: 18, h: 50.7, listed: '18 × 18 × 18 in planter',
      shape: 'circle', shadow: { k: 0.5, spread: 5 }, parts: parts, solids: [[-9, 9, -9, 9, 0, 18]],
      note: 'The link is the planter only: 18 in across and 18 in high, watertight, with no drainage hole. The plant is not part of the listing; a fiddle-leaf fig is drawn in it, as in the store photo, so the room shows a plant. The page showed a sale price of $251 against $359.'
    };
  })();

  /* 34. DreamCloud Bamboo Platform Bed Frame, Full, natural, frame only: 57.9 w x 78.9 l x 12 h in, 8.3 in clear underneath.
         Solid bamboo rails with legs at the corners and middle, slats under a full mattress (54 x 75 in, drawn, not included). Head at +y. */
  (function () {
    var W = 57.9, L = 78.9, H = 12, hw = W / 2, hl = L / 2, B = 'bamboo', parts = [], rt = 1.6, rz0 = 8.3, i;
    [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0]].forEach(function (q) { parts.push(box([q[0] * (hw - 1.5), q[1] * (hl - 1.5), H / 2], [3, 3, H], B, { bevel: 0.2 })); });
    [-1, 1].forEach(function (s) {
      parts.push(box([s * (hw - rt / 2), 0, (rz0 + H) / 2 - 0.4], [rt, L - 6.2, H - rz0 - 0.8], B, { bevel: 0.15 }));
      parts.push(box([0, s * (hl - rt / 2), (rz0 + H) / 2 - 0.4], [W - 6.2, rt, H - rz0 - 0.8], B, { bevel: 0.15 }));
    });
    parts.push(box([0, 0, H - 2.4], [2.2, L - 3.4, 1.4], B, { icon: false }));
    for (i = 0; i < 13; i++) parts.push(box([0, -hl + 4 + (L - 8) * (i + 0.5) / 13, H - 1.0], [W - 3.4, 3.2, 0.7], B, { icon: false }));
    var mz0 = H - 0.6, mh = 10, mtop = mz0 + mh, MW = 54, ML = 75;
    parts.push(box([0, 0, mz0 + mh / 2], [MW, ML, mh], 'mattress', { bevel: 1.8 }));
    var dv = 55, y0 = -ML / 2 - 0.3;
    parts.push(box([0, y0 + dv / 2, mtop + 0.7], [MW + 1.4, dv, 2.3], 'duvet', { bevel: 1.05 }));
    parts.push(box([0, y0 + dv - 3.4, mtop + 1.0], [MW + 1.6, 6.8, 2.8], 'sheet', { bevel: 1.2 }));
    parts.push(blob([-13.2, ML / 2 - 10.2, mtop + 2.6], [24, 17, 6.2], 'pillow', { e: [0.62, 0.42], rx: 6 }));
    parts.push(blob([13.2, ML / 2 - 10.2, mtop + 2.6], [24, 17, 6.2], 'pillow', { e: [0.62, 0.42], rx: 6 }));
    ITEMS.bamboo = {
      name: 'Bamboo Platform Bed Frame', short: 'DreamCloud · Full', label: 'Full bed', store: 'DreamCloud', sku: '',
      kind: 'Full · Natural · frame only', price: 399,
      url: 'https://www.dreamcloudsleep.com/bed-frames/bamboo-platform-bed-frame/size-full+color-natural+headboard-frame-only',
      w: W, d: L, h: 27.4, listed: '57.9 × 78.9 × 12 in frame',
      shape: 'rect', shadow: { k: 0.5, spread: 6 }, parts: parts,
      foot: [[-hw, hw, -hl, hl]], solids: [[-hw, hw, -hl, hl, 0, mtop + 2]],
      note: 'Your link selected Twin ($279, 42.8 in wide); drawn and priced as the Full you asked for. Frame only: no headboard, and no mattress (one is drawn so the bed reads as a bed). Solid bamboo, 8.3 in clear underneath, tool-free assembly, ships in 1 to 2 days.'
    };
  })();

  /* 35. Poly & Bark Cadiz 92" Leather L-Shaped Corner Sectional Sofa, saddle tan (LR-C6394-5PS-SDT): 92 x 92 x 33 in, each side 36 deep,
         seat 18.5 high and 24.5 deep, arms 26 high, 6 in clear underneath on a honey rubberwood base with angled tapered legs.
         The backs run along +y and -x, so the corner is at -x, +y; the arms close the open ends at +x and -y. */
  (function () {
    var S = 92, h = S / 2, D = 36, L = 'leather_tan', Wd = 'honey_wood', parts = [], bf = 6, bc = 5.5, aw = 6, zc = 6, zs = 18.5, za = 26, H = 33, i;
    var i0 = h - D;                                                         /* inner edge of each side: y = i0 for the back side, x = -i0 for the left side */
    /* base rails and legs */
    parts.push(box([0, h - D / 2, zc - 1.1], [S - 1, D - 1, 2.2], Wd, { bevel: 0.25 }));
    parts.push(box([-h + D / 2, -D / 2, zc - 1.1], [D - 1, S - D - 1, 2.2], Wd, { bevel: 0.25 }));
    [[h - 3, i0 + 3], [h - 3, h - 3], [-h + 3, h - 3], [-h + 3, -h + 3], [-i0 - 3, -h + 3], [-i0 - 3, i0 + 3], [12, i0 + 3], [12, h - 3], [-h + 3, -12], [-i0 - 3, -12]].forEach(function (q) {
      var dx = q[0] > 0 ? 1 : -1, dy = q[1] > 0 ? 1 : -1;
      parts.push(leg([q[0] + dx * 0.9, q[1] + dy * 0.9, 0], [q[0], q[1], zc - 2.2], 0.55, 0.95, Wd));
    });
    /* upholstered frame */
    parts.push(box([0, h - D / 2, zc + 3.6], [S - 0.4, D - 0.4, 7.2], L, { bevel: 0.9 }));
    parts.push(box([-h + D / 2, -D / 2 + 0.2, zc + 3.6], [D - 0.4, S - D - 0.4, 7.2], L, { bevel: 0.9 }));
    parts.push(box([0, h - bf / 2, (zc + H) / 2], [S - 0.4, bf, H - zc], L, { bevel: 1.0 }));           /* back along +y */
    parts.push(box([-h + bf / 2, -bf / 2 - 0.02, (zc + H) / 2 - 0.01], [bf - 0.04, S - bf - 0.4, H - zc - 0.02], L, { bevel: 1.0 }));  /* back along -x */
    parts.push(box([h - aw / 2, i0 + (D - bf) / 2, (zc + za) / 2], [aw, D - bf, za - zc], L, { bevel: 1.2 }));      /* arm at +x */
    parts.push(box([-h + bf + (D - bf) / 2, -h + aw / 2, (zc + za) / 2], [D - bf, aw, za - zc], L, { bevel: 1.2 }));/* arm at -y */
    /* seat cushions: two along the back side, a corner square, two along the left side */
    var sz0 = zc + 7.2, sh = zs - sz0, sy = i0 + 0.25, sd = D - bf - bc;
    var run = S - bf - bc - aw, cw = (run - sd) / 2;                                   /* along the back: from the corner seat to the arm */
    parts.push(box([-h + bf + bc + sd / 2, sy + sd / 2, sz0 + sh / 2], [sd - 0.2, sd - 0.2, sh], L, { bevel: 1.6 }));
    for (i = 0; i < 2; i++) {
      parts.push(box([-h + bf + bc + sd + cw * (i + 0.5), sy + sd / 2, sz0 + sh / 2], [cw - 0.2, sd - 0.2, sh], L, { bevel: 1.6 }));
      parts.push(box([-h + bf + bc + sd / 2, i0 - sd - cw * (i + 0.5) + sd, sz0 + sh / 2], [sd - 0.2, cw - 0.2, sh], L, { bevel: 1.6 }));
    }
    /* back cushions and the side cushions against the arms */
    var bz0 = zs - 0.5, bh = H - 0.6 - bz0;
    for (i = 0; i < 3; i++) {
      var w3 = (S - bf - aw) / 3;
      parts.push(box([-h + bf + w3 * (i + 0.5), h - bf - bc / 2, bz0 + bh / 2], [w3 - 0.3, bc, bh], L, { bevel: 1.8, rx: -6 }));
      parts.push(box([-h + bf + bc / 2, h - bf - w3 * (i + 0.5), bz0 + bh / 2], [bc, w3 - 0.3, bh], L, { bevel: 1.8 }));
    }
    parts.push(box([h - aw - 1.6, i0 + (D - bf - bc) / 2, zs + 4.5], [3.2, D - bf - bc - 1, 9], L, { bevel: 1.4 }));
    parts.push(box([-h + bf + bc + (D - bf - bc) / 2, -h + aw + 1.6, zs + 4.5], [D - bf - bc - 1, 3.2, 9], L, { bevel: 1.4 }));
    ITEMS.cadiz = {
      name: 'Cadiz 92" Leather L-Shaped Corner Sectional Sofa', short: 'Poly & Bark · Saddle tan', label: 'L-shaped sofa', store: 'Poly & Bark', sku: 'LR-C6394-5PS-SDT',
      kind: 'Saddle tan full-grain aniline leather · honey wood base', price: 3748,
      url: 'https://www.polyandbark.com/products/cadiz-leather-corner-sectional-saddle-tan?variant=54614328016969',
      w: S, d: S, h: H, listed: '92 × 92 × 33 in, each side 36 in deep',
      shape: 'rect', shadow: { k: 0.55, spread: 7 }, parts: parts,
      foot: [[-h, h, i0, h], [-h, -i0, -h, i0]], solids: [[-h, h, i0, h, 0, H], [-h, -i0, -h, i0, 0, H]],
      note: 'The page lists $3,748, or $2,998.40 with the code BFCM. Seats four. In stock, delivery shown as Dec 15 to 31 by truck; only the legs need fitting. The corner is fixed in the drawing; turn it to put the corner where you want it.'
    };
  })();

  /* 36. IKEA PAX / GULLABERG corner wardrobe, white/white (s39602585): 63 1/4 in along one wall, 43 1/2 in along the other, 79 1/4 in high,
         PAX depth 23 5/8 in. A 39 in frame with two doors, the corner unit, and a 19 1/2 in frame with one door; framed (shaker) GULLABERG doors.
         Two drawings, one the mirror of the other, so the long side can be on either wall: tap it a second time to switch. */
  (function () {
    var WL = 63.25, WR = 43.5, H = 79.25, T = 23.625, hw = WL / 2, hd = WR / 2;
    function build(m) {                                       /* m = 1: long side along +y with the corner at +x; m = -1 mirrored */
      var parts = [], X = function (x) { return m * x; }, C = 'pax_white', i, k, dz0 = 1.6, dz1 = H - 0.6;
      parts.push(box([X(0), hd - (T - 0.4) / 2, H / 2], [WL, T - 0.4, H], C));                                   /* long carcass */
      parts.push(box([X(hw - (T - 0.4) / 2), -T / 2 + 0.4, H / 2 - 0.01], [T - 0.44, WR - T + 0.8, H - 0.02], C));              /* short carcass */
      function door(cx, cy, w, along) {                        /* a panelled door on the front face; along = 'x' faces -y, 'y' faces -x */
        var t = 0.75, fr = 3.0;
        if (along === 'x') {
          parts.push(box([X(cx), cy - t / 2, (dz0 + dz1) / 2], [w - 0.15, t, dz1 - dz0], C, { bevel: 0.08 }));
          [[cx, dz1 - fr / 2, w - 0.6, fr], [cx, dz0 + fr / 2, w - 0.6, fr], [cx - w / 2 + 0.3 + fr / 2, (dz0 + dz1) / 2, fr, dz1 - dz0 - 2 * fr - 0.02], [cx + w / 2 - 0.3 - fr / 2, (dz0 + dz1) / 2, fr, dz1 - dz0 - 2 * fr - 0.02]].forEach(function (r) {
            parts.push(box([X(r[0]), cy - t - 0.11, r[1]], [r[2], 0.22, r[3]], C, { icon: false, bevel: 0.05 }));
          });
          parts.push(box([X(cx + m * (w / 2 - 1.9)), cy - t - 0.5, 40], [0.5, 0.8, 5], 'alu', { icon: false }));
        } else {
          parts.push(box([X(cx - t / 2), cy, (dz0 + dz1) / 2], [t, w - 0.15, dz1 - dz0], C, { bevel: 0.08 }));
          [[cy, dz1 - fr / 2, w - 0.6, fr], [cy, dz0 + fr / 2, w - 0.6, fr], [cy - w / 2 + 0.3 + fr / 2, (dz0 + dz1) / 2, fr, dz1 - dz0 - 2 * fr - 0.02], [cy + w / 2 - 0.3 - fr / 2, (dz0 + dz1) / 2, fr, dz1 - dz0 - 2 * fr - 0.02]].forEach(function (r) {
            parts.push(box([X(cx - t - 0.11), r[0], r[1]], [0.22, r[2], r[3]], C, { icon: false, bevel: 0.05 }));
          });
          parts.push(box([X(cx - t - 0.5), cy + w / 2 - 1.9, 40], [0.8, 0.5, 5], 'alu', { icon: false }));
        }
      }
      var fy = hd - T + 0.4, lw = WL - T;                        /* long run front: two doors of the 39 in frame */
      door(-hw + lw / 4, fy, lw / 2, 'x'); door(-hw + 3 * lw / 4, fy, lw / 2, 'x');
      door(hw - T + 0.4, -T / 2 + 0.4 - (WR - T) / 2 + (WR - T) / 2, WR - T, 'y');                    /* short run: one door */
      parts.push(box([X(hw - T + 0.2), hd - T + 0.2, H / 2], [0.4, 0.4, H - 1], 'pax_shade', { icon: false }));  /* inside corner line */
      return parts;
    }
    var common = {
      name: 'PAX / GULLABERG corner wardrobe', label: 'Corner wardrobe', store: 'IKEA', sku: '396.025.85',
      kind: 'White/white · 63¼ × 43½ × 79¼ in', price: 1195,
      url: 'https://www.ikea.com/us/en/p/pax-gullaberg-corner-wardrobe-white-white-s39602585/',
      w: WL, d: WR, h: H, listed: '63¼ × 43½ × 79¼ in, 23⅝ in deep', shape: 'rect', shadow: { k: 0.55, spread: 5 },
      note: 'It is 79¼ in tall, and the unit’s ceiling curves down to 78 in at the long walls, so along those walls it has to stand about 1 in out from the wall; IKEA also asks for 80¾ in of ceiling to stand the frames up while assembling. Includes the frames, corner unit, three panelled doors, shelves, rail, baskets, pull-outs and drawer liner. Needs two people to assemble.'
    };
    var fa = [[-hw, hw, hd - T, hd], [hw - T, hw, -hd, hd - T]], fb = [[-hw, hw, hd - T, hd], [-hw, -hw + T, -hd, hd - T]];
    ITEMS.paxc = mix(common, { short: 'IKEA · long side left', parts: build(1), foot: fa, solids: fa.map(function (r) { return r.concat([0, H]); }), toggle: 'paxc_m', state: 'Long side on the left', flip: 'Mirror', shift: 0 });
    ITEMS.paxc_m = mix(common, { short: 'IKEA · long side right', parts: build(-1), foot: fb, solids: fb.map(function (r) { return r.concat([0, H]); }), toggle: 'paxc', alias: 'paxc', state: 'Long side on the right', flip: 'Mirror', shift: 0 });
  })();

  /* 37. IKEA TONSTAD storage combination with sliding doors, oak veneer / clear glass (795.150.58): 111 3/4 w x 14 5/8 d x 47 1/4 h in.
         Two 32 1/8 in cabinets with solid sliding doors either side of a 47 1/2 in cabinet with sliding glass doors; low plinth.
         The top is wide enough for a TV. */
  (function () {
    var W = 111.75, D = 14.625, H = 47.25, O = 'tonstad_oak', parts = [], hw = W / 2, hd = D / 2, i, pl = 2.4;
    var secs = [[-hw, -hw + 32.125, 'solid'], [-hw + 32.125, hw - 32.125, 'glass'], [hw - 32.125, hw, 'solid']];
    secs.forEach(function (sc, k) {
      var x0 = sc[0] + 0.02, x1 = sc[1] - 0.02, cx = (x0 + x1) / 2, w = x1 - x0;
      parts.push(box([cx, 0.6, H / 2], [w, D - 1.2, H], O, { bevel: 0.1 }));                                  /* carcass */
      parts.push(box([cx, -hd + 0.9, pl / 2], [w - 1.4, 0.6, pl], O, { icon: false }));                       /* recessed plinth front */
      var dz0 = pl + 0.4, dz1 = H - 1.0, dw = (w - 1.4) / 2 + 0.4;
      for (i = 0; i < 2; i++) {
        var dx = x0 + 0.7 + dw / 2 + i * (w - 1.4 - dw), dy = -hd + 0.35 + (i ? 0 : 0.7);
        if (sc[2] === 'solid') parts.push(box([dx, dy, (dz0 + dz1) / 2], [dw, 0.6, dz1 - dz0], O, { bevel: 0.06 }));
        else {
          var fw = 1.1;
          [[dx, dz1 - fw / 2, dw, fw], [dx, dz0 + fw / 2, dw, fw], [dx - dw / 2 + fw / 2, (dz0 + dz1) / 2, fw, dz1 - dz0 - 2 * fw - 0.02], [dx + dw / 2 - fw / 2, (dz0 + dz1) / 2, fw, dz1 - dz0 - 2 * fw - 0.02]].forEach(function (r) { parts.push(box([r[0], dy, r[1]], [r[2], 0.6 - (r[3] < fw + 0.01 ? 0 : 0.02), r[3]], O, { bevel: 0.05 })); });
          parts.push(box([dx, dy, (dz0 + dz1) / 2], [dw - 2 * fw + 0.2, 0.18, dz1 - dz0 - 2 * fw + 0.2], 'glass', { icon: false }));
        }
      }
      if (sc[2] === 'glass') [16.5, 31.5].forEach(function (z) { parts.push(box([cx, 1.0, z], [w - 1.6, D - 3.4, 0.7], O, { icon: false })); });
    });
    ITEMS.tonstad = {
      name: 'TONSTAD storage combination with sliding doors', short: 'IKEA · oak / glass', label: 'Oak sideboard', store: 'IKEA', sku: '795.150.58',
      kind: 'Oak veneer · clear glass', price: 980,
      url: 'https://www.ikea.com/us/en/p/tonstad-storage-combination-w-sliding-doors-oak-veneer-clear-glass-s79515058/',
      w: W, d: D, h: H, listed: '111¾ × 14⅝ × 47¼ in',
      shape: 'rect', shadow: { k: 0.55, spread: 5 }, parts: parts, tops: [[-hw, hw, -hd, hd, H]],
      note: 'Two 32⅛ in cabinets with solid sliding doors either side of a 47½ in cabinet with sliding glass doors; the top takes a TV. It must be anchored to the wall. Comes in 6 packages and needs assembly.'
    };
  })();

  /* 38-40. AllModern Pru armoires, white carcass with oak-look doors on a plinth: the corner unit (33.86 x 33.86 x 81.5 in, one door on
         the cut-off front), the two-door wardrobe with one mirrored door (40.16 x 20.47 x 81.5 in) and the low two-door cabinet
         (35.83 x 20.47 x 54.72 in). The corner unit's back corner is at +x, +y. */
  (function () {
    var Wt = 'pru_white', O = 'pru_oak', pl = 2.6, T = 20.47;
    function flat(W, H, mirror) {
      var parts = [], hw = W / 2, hd = T / 2, dz0 = pl + 0.3, dz1 = H - 0.4, dw = (W - 1.6) / 2;
      parts.push(box([0, 0.4, H / 2], [W, T - 0.8, H], Wt, { bevel: 0.08 }));
      parts.push(box([0, -hd + 1.1, pl / 2], [W - 1.2, 0.5, pl], Wt, { icon: false }));
      [-1, 1].forEach(function (sx) {
        var cx = sx * (dw / 2 + 0.06);
        parts.push(box([cx, -hd + 0.4, (dz0 + dz1) / 2], [dw - 0.12, 0.75, dz1 - dz0], O, { bevel: 0.06 }));
        parts.push(box([sx * 1.4, -hd - 0.5, (dz0 + dz1) / 2 + (H > 60 ? 4 : 0)], [0.45, 0.6, H > 60 ? 9 : 7], 'alu', { icon: false }));
        if (mirror && sx > 0) parts.push(box([cx + 1.2, -hd - 0.02, (dz0 + dz1) / 2], [dw - 7, 0.06, dz1 - dz0 - 10], 'mirror', { icon: false, bevel: 0.02 }));
      });
      return parts;
    }
    var common = { store: 'AllModern', shape: 'rect', shadow: { k: 0.55, spread: 5 } };
    ITEMS.pru2 = mix(common, {
      name: 'Pru Armoire, two doors with mirror', short: 'AllModern · 40 in', label: 'Wardrobe, mirror door', sku: 'A110023079',
      kind: 'White with oak-look doors · 2 doors, one mirrored', price: 1149, was: 1249,
      url: 'https://www.allmodern.com/home/pdp/allmodern-pru-armoire-a110023079.html',
      w: 40.16, d: T, h: 81.5, listed: '40.16 × 20.47 × 81.5 in', parts: flat(40.16, 81.5, true),
      note: 'Two shelves and a hanging rail. 81½ in tall, so along the long walls it has to stand about 2½ in out from the wall under the curved ceiling. The page showed delivery in about 30 weeks; needs full assembly.'
    });
    ITEMS.pru_low = mix(common, {
      name: 'Pru Armoire, low two-door', short: 'AllModern · 36 in, low', label: 'Low cabinet', sku: 'A110021482',
      kind: 'White with oak-look doors · 2 doors', price: 949, was: 1099,
      url: 'https://www.allmodern.com/home/pdp/allmodern-pru-armoire-a110021482.html',
      w: 35.83, d: T, h: 54.72, listed: '35.83 × 20.47 × 54.72 in', parts: flat(35.83, 54.72, false), tops: [[-17.9, 17.9, -10.2, 10.2, 54.72]],
      note: 'Two shelves and a hanging rail. The page showed delivery in about 30 weeks; needs full assembly.'
    });
    (function () {
      var S = 33.86, h = S / 2, H = 81.5, parts = [], pts = [[-h, h], [-h, h - T], [h - T, -h], [h, -h], [h, h]];
      parts.push(ext(pts, 0, H, Wt, { plane: 'xy', bevel: 0.08 }));
      var ax = -h, ay = h - T, bx = h - T, by = -h, mx = (ax + bx) / 2, my = (ay + by) / 2, len = Math.hypot(bx - ax, by - ay), nx = -0.7071, ny = -0.7071;
      parts.push(box([mx + nx * 0.4, my + ny * 0.4, (pl + 0.3 + H - 0.4) / 2], [len - 1.2, 0.75, H - 0.7 - pl], O, { rz: -45, bevel: 0.06 }));
      parts.push(box([mx + nx * 1.1 + 0.7071 * 4, my + ny * 1.1 - 0.7071 * 4, H / 2 + 4], [0.6, 0.45, 9], 'alu', { rz: -45, icon: false }));
      ITEMS.pru_corner = mix(common, {
        name: 'Pru Armoire, corner', short: 'AllModern · corner', label: 'Corner wardrobe, Pru', sku: 'A110022983',
        kind: 'White with oak-look door · 1 door', price: 1149, was: 1299,
        url: 'https://www.allmodern.com/home/pdp/allmodern-pru-armoire-a110022983.html',
        w: S, d: S, h: H, listed: '33.86 × 33.86 × 81.5 in', parts: parts,
        foot: [[-h, h, h - T, h], [h - T, h, -h, h - T], [-h + 6, h - T, h - T - 6, h - T], [h - T - 6, h - T, -h + 6, h - T - 6]],
        solids: [[-h, h, h - T, h, 0, H], [h - T, h, -h, h - T, 0, H]],
        note: 'Fits into a corner with its door on the cut-off front. Two shelves and a hanging rail. 81½ in tall, so in a corner on a long wall it has to stand about 2½ in out from that wall under the curved ceiling. The page showed delivery in about 30 weeks; needs full assembly.'
      });
    })();
  })();

  /* Two box faces that lie in one plane, face the same way and overlap (a side panel and a top panel sharing a corner block, say)
     come out black in the path-traced renders and can flicker in the walkthrough. Pull one face of each such pair in by a hair
     (a tenth of a millimetre per step): greedy, in part order, so faces that share a plane all end at different depths. */
  function deconflict(parts) {
    var E = 0.004, idx = [], orig = [], lv = [], i, j, ax, sg;
    parts.forEach(function (p, k) { if (p.t === 'box' && !p.rx && !p.rz) { idx.push(k); orig.push({ c: p.c.slice(), s: p.s.slice() }); } });
    function face(o, a, g) { return o.c[a] + g * o.s[a] / 2; }
    function lap(A, B, a) { return Math.min(A.c[a] + A.s[a] / 2, B.c[a] + B.s[a] / 2) - Math.max(A.c[a] - A.s[a] / 2, B.c[a] - B.s[a] / 2); }
    for (j = 0; j < idx.length; j++) {
      lv[j] = {};
      for (ax = 0; ax < 3; ax++) for (sg = -1; sg <= 1; sg += 2) {
        var f = face(orig[j], ax, sg), used = {}, any = false, L = 0, a1 = (ax + 1) % 3, a2 = (ax + 2) % 3;
        if (ax === 2 && sg < 0 && f <= 0.02) continue;        /* undersides resting on the floor are never seen */
        for (i = 0; i < j; i++) if (Math.abs(face(orig[i], ax, sg) - f) < 1e-4 && lap(orig[i], orig[j], a1) > 0.02 && lap(orig[i], orig[j], a2) > 0.02) { used[lv[i][ax + '|' + sg] || 0] = 1; any = true; }
        if (any) while (used[L]) L++;
        lv[j][ax + '|' + sg] = L;
        if (L) {
          var q = parts[idx[j]], n = {}, key; for (key in q) n[key] = q[key];
          n.c = q.c.slice(); n.s = q.s.slice(); n.c[ax] -= sg * L * E / 2; n.s[ax] -= L * E; parts[idx[j]] = n;
        }
      }
    }
  }
  Object.keys(ITEMS).forEach(function (k) { deconflict(ITEMS[k].parts); });

  /* the tray, in order. murphy_open is the Murphy bed folded down and futon_flat the futon laid flat: the same products, switched to in place. */
  var ORDER = ['sofa', 'cadiz', 'florence', 'futon', 'loveseat', 'ctable', 'rivet', 'twist', 'lounge', 'ottoman', 'lafer', 'gordon', 'esu', 'haver', 'screen', 'thuma', 'bamboo', 'murphy', 'beddesk', 'kside', 'kshelf', 'kward', 'paxc', 'pru_corner', 'pru2', 'pru_low', 'tonstad', 'flamenco',
               'dtable', 'dchair', 'nook', 'mchair', 'lamp', 'arco', 'veltrix', 'planter', 'rug', 'rug2', 'rug3', 'rug4'];
  /* pieces of the first (IKEA) set; a saved layout that still has one is replaced by the new starter */
  var LEGACY = { bed: 1, table: 1, chair: 1, kallax: 1, drona: 1, pouf: 1 };

  /* ------------------------------------------------------------------ meshes */
  function Group(mat, flags) { this.mat = mat; this.flags = flags || {}; this.pos = []; this.nrm = []; this.idx = []; }
  Group.prototype.v = function (p, n) { this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); return this.pos.length / 3 - 1; };
  Group.prototype.tri = function (a, b, c) {
    /* keep the winding that agrees with the vertex normals (counter-clockwise seen from outside) */
    var P = this.pos, N = this.nrm;
    var ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
    var vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    var cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * cx + cy * cy + cz * cz < 1e-12) return;
    var nx = N[a * 3] + N[b * 3] + N[c * 3], ny = N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1], nz = N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2];
    if (cx * nx + cy * ny + cz * nz >= 0) this.idx.push(a, b, c); else this.idx.push(a, c, b);
  };
  Group.prototype.quad = function (a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); };

  function xform(p) {                    /* rx about local x, then rz about z, both through the part centre */
    var rx = (p.rx || 0) * Math.PI / 180, rz = (p.rz || 0) * Math.PI / 180;
    var cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    return function (v) {
      var x = v[0], y = v[1] * cx - v[2] * sx, z = v[1] * sx + v[2] * cx;
      return [x * cz - y * sz, x * sz + y * cz, z];
    };
  }
  function axisCoords(h, r) {
    var a = r <= 1e-6 ? [-h, h] : [-h, -h + 0.5 * r, -h + r, h - r, h - 0.5 * r, h], out = [], i, j;
    for (i = 0; i < a.length; i++) {
      if (out.length) {
        var gap = a[i] - out[out.length - 1];
        if (gap <= 1e-6) continue;
        var n = Math.ceil(gap / 9);                       /* no span longer than 9 in */
        for (j = 1; j < n; j++) out.push(out[out.length - 1] + (a[i] - out[out.length - 1]) / (n - j + 1));
      }
      out.push(a[i]);
    }
    return out;
  }
  function addBox(G, p) {
    var h = [p.s[0] / 2, p.s[1] / 2, p.s[2] / 2], r = Math.min(p.bevel || 0, h[0], h[1], h[2]), R = xform(p), c = p.c;
    for (var k = 0; k < 3; k++) for (var sg = -1; sg <= 1; sg += 2) {
      var i = (k + 1) % 3, j = (k + 2) % 3, U = axisCoords(h[i], r), V = axisCoords(h[j], r), ids = [];
      for (var a = 0; a < U.length; a++) {
        ids.push([]);
        for (var b = 0; b < V.length; b++) {
          var pt = [0, 0, 0]; pt[k] = sg * h[k]; pt[i] = U[a]; pt[j] = V[b];
          var n = [0, 0, 0], pos = pt;
          if (r > 1e-6) {
            var q = [0, 0, 0], d = [0, 0, 0], ln = 0;
            for (var m = 0; m < 3; m++) { q[m] = Math.max(-(h[m] - r), Math.min(h[m] - r, pt[m])); d[m] = pt[m] - q[m]; ln += d[m] * d[m]; }
            ln = Math.sqrt(ln) || 1; n = [d[0] / ln, d[1] / ln, d[2] / ln];
            pos = [q[0] + n[0] * r, q[1] + n[1] * r, q[2] + n[2] * r];
          } else n[k] = sg;
          var P = R(pos), N = R(n);
          ids[a].push(G.v([P[0] + c[0], P[1] + c[1], P[2] + c[2]], N));
        }
      }
      for (a = 0; a < U.length - 1; a++) for (b = 0; b < V.length - 1; b++) G.quad(ids[a][b], ids[a + 1][b], ids[a + 1][b + 1], ids[a][b + 1]);
    }
  }
  function maxR(pr) { var m = 0; for (var i = 0; i < pr.length; i++) m = Math.max(m, pr[i][0]); return m; }
  function addLathe(G, p) {
    var src = p.profile, pr = [src[0]], seg = p.seg || (maxR(src) > 6 ? 40 : maxR(src) > 1.2 ? 24 : 12), norms = [], i, s;
    for (i = 1; i < src.length; i++) {                     /* split long radial runs (table top) */
      var run = Math.abs(src[i][0] - src[i - 1][0]), cnt = run > 9 ? Math.ceil(run / 7) : 1;
      for (s = 1; s <= cnt; s++) pr.push([src[i - 1][0] + (src[i][0] - src[i - 1][0]) * s / cnt, src[i - 1][1] + (src[i][1] - src[i - 1][1]) * s / cnt]);
    }
    for (i = 0; i < pr.length - 1; i++) {
      var dr = pr[i + 1][0] - pr[i][0], dz = pr[i + 1][1] - pr[i][1], l = Math.sqrt(dr * dr + dz * dz) || 1;
      norms.push([dz / l, -dr / l]);
    }
    function ring(pt, n) {
      var ids = [];
      for (s = 0; s <= seg; s++) {
        var a = 2 * Math.PI * s / seg, ca = Math.cos(a), sa = Math.sin(a);
        ids.push(G.v([p.x + pt[0] * ca, p.y + pt[0] * sa, pt[1]], [n[0] * ca, n[0] * sa, n[1]]));
      }
      return ids;
    }
    function avg(a, b) { var x = a[0] + b[0], z = a[1] + b[1], l = Math.sqrt(x * x + z * z) || 1; return [x / l, z / l]; }
    for (i = 0; i < pr.length - 1; i++) {
      var n0 = norms[i], n1 = norms[i];
      if (p.smooth) {
        if (i > 0 && pr[i][0] > 1e-6) n0 = avg(norms[i - 1], norms[i]);
        if (i < pr.length - 2 && pr[i + 1][0] > 1e-6) n1 = avg(norms[i], norms[i + 1]);
      }
      var A = ring(pr[i], n0), B = ring(pr[i + 1], n1);
      for (s = 0; s < seg; s++) G.quad(A[s], A[s + 1], B[s + 1], B[s]);
    }
  }
  function addLeg(G, p) {
    var seg = 12, s, A = [], B = [], b = p.b, t = p.tp;
    for (s = 0; s <= seg; s++) {
      var a = 2 * Math.PI * s / seg, ca = Math.cos(a), sa = Math.sin(a);
      A.push(G.v([b[0] + p.rb * ca, b[1] + p.rb * sa, b[2]], [ca, sa, 0]));
      B.push(G.v([t[0] + p.rt * ca, t[1] + p.rt * sa, t[2]], [ca, sa, 0]));
    }
    for (s = 0; s < seg; s++) G.quad(A[s], A[s + 1], B[s + 1], B[s]);
    [[b, p.rb, -1], [t, p.rt, 1]].forEach(function (cap) {
      var c = G.v([cap[0][0], cap[0][1], cap[0][2]], [0, 0, cap[2]]), ringIds = [];
      for (s = 0; s <= seg; s++) { var an = 2 * Math.PI * s / seg; ringIds.push(G.v([cap[0][0] + cap[1] * Math.cos(an), cap[0][1] + cap[1] * Math.sin(an), cap[0][2]], [0, 0, cap[2]])); }
      for (s = 0; s < seg; s++) G.tri(c, ringIds[s], ringIds[s + 1]);
    });
  }

  /* a skin over rings of points (each ring the same length, closed around); smooth normals, outward by volume sign */
  function addSurf(G, rings, o) {
    o = o || {};
    var nR = rings.length, M = rings[0].length, P = [], T = [], i, j, k;
    for (i = 0; i < nR; i++) for (j = 0; j < M; j++) P.push(rings[i][j]);
    for (i = 0; i < nR - 1; i++) for (j = 0; j < M; j++) {
      var a = i * M + j, b = i * M + (j + 1) % M, c = (i + 1) * M + (j + 1) % M, d = (i + 1) * M + j;
      T.push([a, b, c]); T.push([a, c, d]);
    }
    function cap(ri, pole, flip) {
      var ids = [], cen;
      if (o.hardCaps) for (j = 0; j < M; j++) { ids.push(P.length); P.push(rings[ri][j].slice()); } else for (j = 0; j < M; j++) ids.push(ri * M + j);
      if (!pole) { pole = [0, 0, 0]; for (j = 0; j < M; j++) for (k = 0; k < 3; k++) pole[k] += rings[ri][j][k] / M; }
      cen = P.length; P.push(pole);
      for (j = 0; j < M; j++) T.push(flip ? [cen, ids[(j + 1) % M], ids[j]] : [cen, ids[j], ids[(j + 1) % M]]);
    }
    function capFlat(ri, flip) {                             /* the ring lies in a plane of constant x: cut it into triangles in (y, z) */
      var R2 = rings[ri].map(function (q) { return [q[1], q[2]]; }), ccw = area2(R2) > 0, ord = [];
      for (j = 0; j < M; j++) ord.push(ccw ? j : M - 1 - j);
      earClip(ord.map(function (q) { return R2[q]; })).forEach(function (t) {
        var a = ri * M + ord[t[0]], b = ri * M + ord[t[1]], c = ri * M + ord[t[2]];
        if (ccw !== flip) T.push([a, b, c]); else T.push([a, c, b]);
      });
    }
    if (o.flatCaps) { capFlat(0, true); capFlat(nR - 1, false); }
    else {
      if (o.capA !== false) cap(0, o.poleA, true);
      if (o.capB !== false) cap(nR - 1, o.poleB, false);
    }
    var N = [], vol = 0, cen3 = [0, 0, 0];
    for (i = 0; i < P.length; i++) { N.push([0, 0, 0]); for (k = 0; k < 3; k++) cen3[k] += P[i][k] / P.length; }
    T = T.filter(function (t) {
      var n = cross(sub(P[t[1]], P[t[0]]), sub(P[t[2]], P[t[0]]));
      if (dot(n, n) < 1e-14) return false;
      for (var q = 0; q < 3; q++) { N[t[q]][0] += n[0]; N[t[q]][1] += n[1]; N[t[q]][2] += n[2]; }
      vol += dot(sub(P[t[0]], cen3), n);
      return true;
    });
    var s = vol < 0 ? -1 : 1, base = G.pos.length / 3;
    for (i = 0; i < P.length; i++) { var u = unit(N[i]); G.pos.push(P[i][0], P[i][1], P[i][2]); G.nrm.push(u[0] * s, u[1] * s, u[2] * s); }
    T.forEach(function (t) { if (s > 0) G.idx.push(base + t[0], base + t[1], base + t[2]); else G.idx.push(base + t[0], base + t[2], base + t[1]); });
  }
  function addTube(G, p) {
    var pts = p.pts, r = p.r, f = p.fillet || 0, path = [], i, k;
    if (f > 0 && pts.length > 2) {
      path.push(pts[0]);
      for (i = 1; i < pts.length - 1; i++) {
        var A = pts[i - 1], B = pts[i], Cc = pts[i + 1], u = unit(sub(A, B)), v = unit(sub(Cc, B)), ang = Math.acos(Math.max(-1, Math.min(1, dot(u, v))));
        var d = Math.min(f / Math.tan(ang / 2), 0.45 * len(sub(A, B)), 0.45 * len(sub(Cc, B))), P0 = add(B, mul(u, d)), P2 = add(B, mul(v, d));
        for (k = 0; k <= 6; k++) { var t = k / 6, w0 = (1 - t) * (1 - t), w1 = 2 * t * (1 - t), w2 = t * t; path.push([P0[0] * w0 + B[0] * w1 + P2[0] * w2, P0[1] * w0 + B[1] * w1 + P2[1] * w2, P0[2] * w0 + B[2] * w1 + P2[2] * w2]); }
      }
      path.push(pts[pts.length - 1]);
    } else path = pts.slice();
    var fine = [path[0]];
    for (i = 1; i < path.length; i++) {                     /* no straight run longer than 10 in */
      var L = len(sub(path[i], path[i - 1])), n = Math.max(1, Math.ceil(L / 10));
      for (k = 1; k <= n; k++) fine.push(add(path[i - 1], mul(sub(path[i], path[i - 1]), k / n)));
    }
    var seg = p.seg || (r >= 0.6 ? 12 : r >= 0.2 ? 10 : 6), rings = [], T, N = null, B2;
    for (i = 0; i < fine.length; i++) {
      T = unit(sub(fine[Math.min(fine.length - 1, i + 1)], fine[Math.max(0, i - 1)]));
      if (!N) N = Math.abs(T[2]) < 0.9 ? unit(cross(T, [0, 0, 1])) : unit(cross(T, [1, 0, 0]));
      else N = unit(sub(N, mul(T, dot(N, T))));
      B2 = cross(T, N);
      var ring = [];
      for (k = 0; k < seg; k++) { var a = 2 * Math.PI * k / seg, ca = Math.cos(a) * r, sa = Math.sin(a) * r; ring.push([fine[i][0] + N[0] * ca + B2[0] * sa, fine[i][1] + N[1] * ca + B2[1] * sa, fine[i][2] + N[2] * ca + B2[2] * sa]); }
      rings.push(ring);
    }
    addSurf(G, rings, { hardCaps: true });
  }
  function addBall(G, p) {
    var c = p.c, r = p.r, nLat = p.lat || 6, seg = p.seg || 10, rings = [], i, s;
    for (i = 1; i < nLat; i++) {
      var ph = -Math.PI / 2 + Math.PI * i / nLat, cz = Math.sin(ph), cr = Math.cos(ph), ring = [];
      for (s = 0; s < seg; s++) { var a = 2 * Math.PI * s / seg; ring.push([c[0] + r[0] * cr * Math.cos(a), c[1] + r[1] * cr * Math.sin(a), c[2] + r[2] * cz]); }
      rings.push(ring);
    }
    addSurf(G, rings, { poleA: [c[0], c[1], c[2] - r[2]], poleB: [c[0], c[1], c[2] + r[2]] });
  }
  function addBlob(G, p) {
    var c = p.c, a = p.s[0] / 2, b = p.s[1] / 2, h = p.s[2] / 2, e1 = (p.e && p.e[0]) || 0.6, e2 = (p.e && p.e[1]) || 0.5, nLat = p.lat || 10, seg = p.seg || 24, R = xform(p), rings = [], i, s;
    function pt(lat, lon) { var Lt = sup(lat, e1), U = sup(lon, e2), v = R([a * Lt[0] * U[0], b * Lt[0] * U[1], h * Lt[1]]); return [v[0] + c[0], v[1] + c[1], v[2] + c[2]]; }
    for (i = 1; i < nLat; i++) { var ph = -Math.PI / 2 + Math.PI * i / nLat, ring = []; for (s = 0; s < seg; s++) ring.push(pt(ph, -Math.PI + 2 * Math.PI * s / seg)); rings.push(ring); }
    addSurf(G, rings, { poleA: pt(-Math.PI / 2, 0), poleB: pt(Math.PI / 2, 0) });
  }
  function addShell(G, p) {
    var nv = p.nv || 22, F0 = frames2(resample(p.path, 120)), F = [], hw = p.hw, th = p.th, pw = p.pw || 2.6, e = 2 / pw, dish = p.dish || 0, x0 = p.x0 || 0, taper = p.taper === undefined ? 0.55 : p.taper;
    var M = p.m || (pw > 4 ? 24 : 20), S = [0], i, k, rings = [];
    for (i = 0; i <= nv; i++) F.push(F0[Math.round(120 * (0.5 - 0.5 * Math.cos(Math.PI * i / nv)))]);
    for (i = 1; i <= nv; i++) S.push(S[i - 1] + dist(F[i].p, F[i - 1].p));
    var total = S[nv], r = Math.min(p.r === undefined ? hw * 0.35 : p.r, hw * 0.98, total / 2);
    for (i = 0; i <= nv; i++) {
      var dEnd = Math.min(S[i], total - S[i]), w = dEnd >= r ? hw : hw - r + Math.sqrt(Math.max(0, r * r - (r - dEnd) * (r - dEnd)));
      var tk = (th / 2) * (taper + (1 - taper) * Math.sqrt(Math.min(1, dEnd / Math.max(1e-6, r)))), ring = [];
      w = Math.max(w, hw * 0.08);
      for (k = 0; k < M; k++) {
        var q = sup(2 * Math.PI * k / M, e), off = tk * q[1] + dish * q[0] * q[0];
        ring.push([x0 + w * q[0], F[i].p[0] + F[i].n[0] * off, F[i].p[1] + F[i].n[1] * off]);
      }
      rings.push(ring);
    }
    addSurf(G, rings, {});
  }
  function closestOn(L, q) {
    var best = null, bd = 1e18;
    for (var i = 0; i < L.length - 1; i++) {
      var a = L[i], b = L[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      var c = [a[0] + dx * t, a[1] + dy * t], d = (c[0] - q[0]) * (c[0] - q[0]) + (c[1] - q[1]) * (c[1] - q[1]);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
  function addLoft(G, p) {
    var n = p.n || 96, P = loop(p.prof, n), nu = p.nu || 56, pw = p.pw || 3.2, hwf = p.hw, sx = p.seamsX || [], sd = p.seamDepth || 0.1, ss = p.seamSig || 0.9, cr = p.creases || [], i, j, k, rings = [];
    var A = P.map(function (q) { return closestOn(p.skel, q); });
    var CF = P.map(function (q) { var f = 0; cr.forEach(function (c) { var d = Math.sqrt((q[0] - c[0]) * (q[0] - c[0]) + (q[1] - c[1]) * (q[1] - c[1])) / c[3]; f = Math.max(f, c[2] * Math.exp(-d * d)); }); return f; });
    var US = [], fe = 0.07, ue = Math.pow(1 - Math.pow(fe, pw), 1 / pw);
    US.push(-ue); for (i = 1; i < nu; i++) US.push(-Math.cos(Math.PI * i / nu)); US.push(ue);
    for (i = 0; i < US.length; i++) {                        /* the outermost rings are thin slivers, closed flat */
      var u = US[i], f = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), pw)), 1 / pw), ring = [];
      for (j = 0; j < n; j++) {
        var ze = A[j][1] + (P[j][1] - A[j][1]) * f, t = Math.max(0, Math.min(1, (ze - hwf[0]) / (hwf[2] - hwf[0]))), x = (hwf[1] + (hwf[3] - hwf[1]) * t) * u, g = 0;
        for (k = 0; k < sx.length; k++) { var dx = (x - sx[k]) / ss; g = Math.max(g, sd * Math.exp(-dx * dx)); }
        var sc = f * (1 - g) * (1 - CF[j]);
        ring.push([x, A[j][0] + (P[j][0] - A[j][0]) * sc, A[j][1] + (P[j][1] - A[j][1]) * sc]);
      }
      rings.push(ring);
    }
    addSurf(G, rings, { flatCaps: true });
  }
  function area2(P) { var s = 0; for (var i = 0; i < P.length; i++) { var a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; }
  function earClip(poly) {                                  /* counter-clockwise simple polygon -> index triples */
    var idx = [], tris = [], i, guard = 0;
    for (i = 0; i < poly.length; i++) idx.push(i);
    function cr(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
    while (idx.length > 3 && guard++ < 20000) {
      var found = false;
      for (i = 0; i < idx.length; i++) {
        var i0 = idx[(i + idx.length - 1) % idx.length], i1 = idx[i], i2 = idx[(i + 1) % idx.length], a = poly[i0], b = poly[i1], c = poly[i2];
        if (cr(a, b, c) <= 1e-9) continue;
        var ok = true;
        for (var j = 0; j < idx.length; j++) {
          var q = idx[j]; if (q === i0 || q === i1 || q === i2) continue;
          var p = poly[q]; if (cr(a, b, p) >= -1e-9 && cr(b, c, p) >= -1e-9 && cr(c, a, p) >= -1e-9) { ok = false; break; }
        }
        if (!ok) continue;
        tris.push([i0, i1, i2]); idx.splice(i, 1); found = true; break;
      }
      if (!found) idx.splice(0, 1);
    }
    if (idx.length === 3) tris.push([idx[0], idx[1], idx[2]]);
    return tris;
  }
  function addExt(getG, p) {
    var pts = p.pts.map(function (q) { return [q[0], q[1]]; }), i, k;
    if (area2(pts) < 0) pts.reverse();
    var split = [];
    for (i = 0; i < pts.length; i++) {                      /* no outline edge longer than 9 in */
      var A0 = pts[i], B0 = pts[(i + 1) % pts.length], Ld = dist(A0, B0), cnt0 = Math.max(1, Math.ceil(Ld / 9));
      for (k = 0; k < cnt0; k++) split.push([A0[0] + (B0[0] - A0[0]) * k / cnt0, A0[1] + (B0[1] - A0[1]) * k / cnt0]);
    }
    pts = split;
    var n = pts.length, G = getG(p.mat, p), GS = p.sideMat ? getG(p.sideMat, p) : G;
    var a0 = p.a0, a1 = p.a1, r = Math.min(p.bevel || 0, (a1 - a0) / 2 - 1e-4), sm = Math.cos((p.smooth === undefined ? 40 : p.smooth) * Math.PI / 180);
    var rz = (p.rz || 0) * Math.PI / 180, cz = Math.cos(rz), sz = Math.sin(rz), c = p.c || [0, 0, 0], plane = p.plane || 'xy';
    function mapN(u, v, w) { var x, y, z; if (plane === 'xy') { x = u; y = v; z = w; } else if (plane === 'yz') { y = u; z = v; x = w; } else { x = u; z = v; y = w; } return [x * cz - y * sz, x * sz + y * cz, z]; }
    function map(u, v, w) { var q = mapN(u, v, w); return [q[0] + c[0], q[1] + c[1], q[2] + c[2]]; }
    var en = [], vn = [], hard = [], mit = [];
    for (i = 0; i < n; i++) { var A = pts[i], B = pts[(i + 1) % n], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.sqrt(dx * dx + dy * dy) || 1; en.push([dy / l, -dx / l]); }
    for (i = 0; i < n; i++) {
      var e0 = en[(i + n - 1) % n], e1 = en[i], dd = e0[0] * e1[0] + e0[1] * e1[1], sx = e0[0] + e1[0], sy = e0[1] + e1[1], sl = Math.sqrt(sx * sx + sy * sy) || 1, km = 1 / Math.max(0.35, 1 + dd);
      hard.push(dd < sm); vn.push([sx / sl, sy / sl]); mit.push([sx * km, sy * km]);
    }
    function inset(d) { return pts.map(function (q, j) { return [q[0] - mit[j][0] * d, q[1] - mit[j][1] * d]; }); }
    var layers = [], K = 3, ph;
    if (r > 1e-6) for (k = 0; k <= K; k++) { ph = (Math.PI / 2) * (1 - k / K); layers.push({ w: a0 + r - r * Math.sin(ph), d: r - r * Math.cos(ph), nr: Math.cos(ph), nw: -Math.sin(ph) }); }
    else layers.push({ w: a0, d: 0, nr: 1, nw: 0 });
    var span = (a1 - r) - (a0 + r), cnt = Math.max(1, Math.ceil(span / 9));
    for (k = 1; k < cnt; k++) layers.push({ w: a0 + r + span * k / cnt, d: 0, nr: 1, nw: 0 });
    if (r > 1e-6) for (k = 0; k <= K; k++) { ph = (Math.PI / 2) * (k / K); layers.push({ w: a1 - r + r * Math.sin(ph), d: r - r * Math.cos(ph), nr: Math.cos(ph), nw: Math.sin(ph) }); }
    else layers.push({ w: a1, d: 0, nr: 1, nw: 0 });
    var outl = layers.map(function (Ly) { return inset(Ly.d); });
    for (k = 0; k < layers.length - 1; k++) for (i = 0; i < n; i++) {
      var j2 = (i + 1) % n, nA = hard[i] ? en[i] : vn[i], nB = hard[j2] ? en[i] : vn[j2], L0 = layers[k], L1 = layers[k + 1];
      var v0 = GS.v(map(outl[k][i][0], outl[k][i][1], L0.w), mapN(nA[0] * L0.nr, nA[1] * L0.nr, L0.nw));
      var v1 = GS.v(map(outl[k][j2][0], outl[k][j2][1], L0.w), mapN(nB[0] * L0.nr, nB[1] * L0.nr, L0.nw));
      var v2 = GS.v(map(outl[k + 1][j2][0], outl[k + 1][j2][1], L1.w), mapN(nB[0] * L1.nr, nB[1] * L1.nr, L1.nw));
      var v3 = GS.v(map(outl[k + 1][i][0], outl[k + 1][i][1], L1.w), mapN(nA[0] * L1.nr, nA[1] * L1.nr, L1.nw));
      GS.quad(v0, v1, v2, v3);
    }
    var capO = inset(r > 1e-6 ? r : 0), H = null;
    if (p.hole) {
      H = p.hole.map(function (q) { return [q[0], q[1]]; }); if (area2(H) < 0) H.reverse();
      for (i = 0; i < H.length; i++) {                      /* inner walls face the opening */
        var hA = H[i], hB = H[(i + 1) % H.length], hx = hB[0] - hA[0], hy = hB[1] - hA[1], hl = Math.sqrt(hx * hx + hy * hy) || 1, hn = [-hy / hl, hx / hl];
        var w0 = G.v(map(hA[0], hA[1], a0), mapN(hn[0], hn[1], 0)), w1 = G.v(map(hB[0], hB[1], a0), mapN(hn[0], hn[1], 0));
        var w2 = G.v(map(hB[0], hB[1], a1), mapN(hn[0], hn[1], 0)), w3 = G.v(map(hA[0], hA[1], a1), mapN(hn[0], hn[1], 0));
        G.quad(w0, w1, w2, w3);
      }
    }
    [[a0, -1], [a1, 1]].forEach(function (cp) {
      var nn = mapN(0, 0, cp[1]), ids = capO.map(function (q) { return G.v(map(q[0], q[1], cp[0]), nn); });
      if (!H) { earClip(capO).forEach(function (t) { G.tri(ids[t[0]], ids[t[1]], ids[t[2]]); }); return; }
      var hid = H.map(function (q) { return G.v(map(q[0], q[1], cp[0]), nn); }), m = H.length, j0 = 0, best = 1e9, ii = 0, jj = 0;
      for (i = 0; i < m; i++) { var ds = dist(capO[0], H[i]); if (ds < best) { best = ds; j0 = i; } }
      while (ii < n || jj < m) {
        var oi = ii % n, oi1 = (ii + 1) % n, hj = (j0 + jj) % m, hj1 = (j0 + jj + 1) % m;
        if (jj >= m || (ii < n && dist(capO[oi1], H[hj]) <= dist(capO[oi], H[hj1]))) { G.tri(ids[oi], ids[oi1], hid[hj]); ii++; }
        else { G.tri(ids[oi], hid[hj1], hid[hj]); jj++; }
      }
    });
  }

  function bboxOf(groups) {
    var b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
    groups.forEach(function (G) { for (var i = 0; i < G.pos.length; i += 3) for (var k = 0; k < 3; k++) { b[k * 2] = Math.min(b[k * 2], G.pos[i + k]); b[k * 2 + 1] = Math.max(b[k * 2 + 1], G.pos[i + k]); } });
    return b;
  }
  var meshCache = {};
  /* -> { groups: [{ mat, inner, glow, pos:[...], nrm:[...], idx:[...] }] } in item-local inches */
  function buildMesh(type) {
    if (meshCache[type]) return meshCache[type];
    var it = ITEMS[type], by = {}, groups = [];
    function getG(mat, p) {
      var key = mat + (p.inner ? '|i' : '') + (p.glow ? '|g' : ''), G = by[key];
      if (!G) { G = by[key] = new Group(mat, { inner: !!p.inner, glow: !!p.glow }); groups.push(G); }
      return G;
    }
    it.parts.forEach(function (p) {
      if (p.t === 'ext') return addExt(getG, p);
      var G = getG(p.mat, p);
      if (p.t === 'box') addBox(G, p); else if (p.t === 'lathe') addLathe(G, p); else if (p.t === 'leg') addLeg(G, p);
      else if (p.t === 'tube') addTube(G, p); else if (p.t === 'ball') addBall(G, p); else if (p.t === 'blob') addBlob(G, p); else if (p.t === 'shell') addShell(G, p); else if (p.t === 'loft') addLoft(G, p);
    });
    if (it.fit) {                                          /* soft and sculpted pieces: settle the outside to the listed size */
      var b = bboxOf(groups), kx = it.w / (b[1] - b[0]), ky = it.d / (b[3] - b[2]), kz = it.h / b[5], mx = (b[0] + b[1]) / 2, my = (b[2] + b[3]) / 2;
      groups.forEach(function (G) {
        for (var i = 0; i < G.pos.length; i += 3) {
          G.pos[i] = (G.pos[i] - mx) * kx; G.pos[i + 1] = (G.pos[i + 1] - my) * ky; G.pos[i + 2] *= kz;
          var nx = G.nrm[i] / kx, ny = G.nrm[i + 1] / ky, nz = G.nrm[i + 2] / kz, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
          G.nrm[i] = nx / l; G.nrm[i + 1] = ny / l; G.nrm[i + 2] = nz / l;
        }
      });
    }
    return (meshCache[type] = { groups: groups.map(function (G) { return { mat: G.mat, inner: G.flags.inner, glow: G.flags.glow, pos: G.pos, nrm: G.nrm, idx: G.idx }; }) });
  }
  function bbox(type) { return bboxOf(buildMesh(type).groups); }

  /* ------------------------------------------------------------------ top view (plan icons) */
  /* -> shapes sorted bottom to top:
     { k:'rect', x, y, w, h, rz, r } | { k:'circle', x, y, r } | { k:'ell', x, y, rx, ry } | { k:'poly', pts } | { k:'line', pts, w }, each with mat and z */
  function topView(type) {
    var out = [];
    ITEMS[type].parts.forEach(function (p) {
      if (p.icon === false) return;
      var rxr = (p.rx || 0) * Math.PI / 180, i;
      if (p.t === 'box') {
        out.push({ k: 'rect', x: p.c[0], y: p.c[1], w: p.s[0], h: Math.abs(p.s[1] * Math.cos(rxr)) + Math.abs(p.s[2] * Math.sin(rxr)), rz: p.rz || 0, r: Math.min(p.bevel || 0, p.s[0] / 2, p.s[1] / 2), mat: p.mat, z: p.c[2] + p.s[2] / 2 });
      } else if (p.t === 'lathe') {
        var zt = -1e9; p.profile.forEach(function (q) { zt = Math.max(zt, q[1]); });
        out.push({ k: 'circle', x: p.x, y: p.y, r: maxR(p.profile), mat: p.mat, z: zt });
      } else if (p.t === 'leg') out.push({ k: 'circle', x: p.tp[0], y: p.tp[1], r: p.rt, mat: p.mat, z: p.tp[2] });
      else if (p.t === 'ball') out.push({ k: 'ell', x: p.c[0], y: p.c[1], rx: p.r[0], ry: p.r[1], mat: p.mat, z: p.c[2] + p.r[2] });
      else if (p.t === 'blob') {
        var bh = Math.abs(p.s[1] * Math.cos(rxr)) + Math.abs(p.s[2] * Math.sin(rxr));
        out.push({ k: 'rect', x: p.c[0], y: p.c[1], w: p.s[0], h: bh, rz: p.rz || 0, r: Math.min(p.s[0], bh) / 2 * Math.min(1, ((p.e && p.e[1]) || 0.5) * 1.15), mat: p.mat, z: p.c[2] + p.s[2] / 2 });
      } else if (p.t === 'tube') {
        var zm = -1e9; p.pts.forEach(function (q) { zm = Math.max(zm, q[2]); });
        out.push({ k: 'line', pts: p.pts.map(function (q) { return [q[0], q[1]]; }), w: 2 * p.r, mat: p.mat, z: zm + p.r });
      } else if (p.t === 'shell') {
        var ya = 1e9, yb = -1e9, zs = -1e9; p.path.forEach(function (q) { ya = Math.min(ya, q[0]); yb = Math.max(yb, q[0]); zs = Math.max(zs, q[1]); });
        var sh = (yb - ya) + p.th * 0.7;
        out.push({ k: 'rect', x: p.x0 || 0, y: (ya + yb) / 2, w: 2 * p.hw, h: sh, rz: 0, r: Math.min(p.r === undefined ? p.hw * 0.35 : p.r, p.hw, sh / 2), mat: p.mat, z: zs + p.th / 2 });
      } else if (p.t === 'loft') {
        var ly0 = 1e9, ly1 = -1e9, lz = -1e9; p.prof.forEach(function (q) { ly0 = Math.min(ly0, q[0]); ly1 = Math.max(ly1, q[0]); lz = Math.max(lz, q[1]); });
        out.push({ k: 'rect', x: 0, y: (ly0 + ly1) / 2, w: 2 * Math.max(p.hw[1], p.hw[3]), h: ly1 - ly0, rz: 0, r: 7, mat: p.mat, z: lz });
        (p.seamsX || []).forEach(function (sxv) { out.push({ k: 'line', pts: [[sxv, ly0 + 2], [sxv, ly1 - 2]], w: 0.5, mat: 'dark', z: lz + 0.1 }); });
        out.push({ k: 'line', pts: [[-Math.min(p.hw[1], p.hw[3]) + 1, ly1 - 12], [Math.min(p.hw[1], p.hw[3]) - 1, ly1 - 12]], w: 0.5, mat: 'dark', z: lz + 0.1 });
      } else if (p.t === 'ext') {
        var a = (p.rz || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), c = p.c || [0, 0, 0], pl = p.plane || 'xy';
        if (pl === 'xy') out.push({ k: 'poly', pts: p.pts.map(function (q) { return [q[0] * ca - q[1] * sa + c[0], q[0] * sa + q[1] * ca + c[1]]; }), mat: p.sideMat && MATS[p.mat].alpha ? p.mat : p.mat, z: p.a1 + c[2] });
        else {
          var u0 = 1e9, u1 = -1e9, v1 = -1e9; p.pts.forEach(function (q) { u0 = Math.min(u0, q[0]); u1 = Math.max(u1, q[0]); v1 = Math.max(v1, q[1]); });
          var lx = pl === 'yz' ? (p.a0 + p.a1) / 2 : (u0 + u1) / 2, ly = pl === 'yz' ? (u0 + u1) / 2 : (p.a0 + p.a1) / 2, w = pl === 'yz' ? p.a1 - p.a0 : u1 - u0, h = pl === 'yz' ? u1 - u0 : p.a1 - p.a0;
          out.push({ k: 'rect', x: lx * ca - ly * sa + c[0], y: lx * sa + ly * ca + c[1], w: w, h: h, rz: p.rz || 0, r: Math.min(p.bevel || 0, w / 2, h / 2), mat: p.mat, z: v1 + c[2] });
        }
      }
    });
    out.sort(function (a, b) { return a.z - b.z; });
    return out;
  }

  /* ------------------------------------------------------------------ placement helpers (unit inches) */
  function rot(x, y, deg) { var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }
  function corners(item) {
    var it = ITEMS[item.type], hw = it.w / 2, hd = it.d / 2;
    return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(function (q) { var r = rot(q[0], q[1], item.rot || 0); return [item.x + r[0], item.y + r[1]]; });
  }
  function aabb(item) {
    var it = ITEMS[item.type];
    if (it.shape === 'circle') return [item.x - it.w / 2, item.x + it.w / 2, item.y - it.d / 2, item.y + it.d / 2];
    var c = corners(item), x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    c.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    return [x0, x1, y0, y1];
  }
  /* world position of a compartment in a host piece (no piece in this set has one; kept for saved layouts) */
  function slotWorld(host, i) {
    var s = (ITEMS[host.type].slots || [])[i] || [0, 0, 0], r = rot(s[0], s[1], host.rot || 0);
    return { x: host.x + r[0], y: host.y + r[1], z: (host.z || 0) + s[2], rot: host.rot || 0 };
  }

  /* ------------------------------------------------------------------ starter layouts */
  /* unit inches: x along the length from the entry wall, y across from the hall side wall.
     Side walls are at y = 2.25 and 133.75; pieces stand 0.4 in off them. */
  function starter(unit) {
    var items = [], n = 0, LO = 2.25 + 0.4, HI = 133.75 - 0.4;
    function put(type, x, y, r) { var it = { id: 's' + (++n), type: type, x: +x.toFixed(2), y: +y.toFixed(2), rot: r || 0, z: 0 }; items.push(it); return it; }
    function hi(type) { return HI - ITEMS[type].d / 2; }           /* back against the far side wall */
    function lo(type) { return LO + ITEMS[type].d / 2; }           /* back against the hall-side wall (turned 180) */
    /* dining in the corner by the entry wall, the same in both plans: the table's long side on the hall-side wall,
       one chair on the open long side and one at the open end, each pushed 5 in under the top */
    var tx = 0.35 + 0.4 + ITEMS.dtable.w / 2, ty = lo('dtable');
    put('dtable', tx, ty, 0);
    put('dchair', tx, ty + ITEMS.dtable.d / 2 + ITEMS.dchair.d / 2 - 5, 0);
    put('dchair', tx + ITEMS.dtable.w / 2 + ITEMS.dchair.d / 2 - 5, ty, 270);
    if (unit === 'studio') {
      /* the lamp stands at the head of the bed, between the bed and the sofa */
      put('sofa', 249.5, hi('sofa'), 0); put('ctable', 249.5, 64, 0); put('lamp', 280.9, 127.5, 0);
      put('thuma', 319, hi('thuma'), 0); put('kside', 367.75, hi('kside'), 0);
      put('esu', 252.25, lo('esu'), 180); put('kshelf', 298.02, lo('kshelf'), 180); put('kward', 343.8, lo('kward'), 180);
    } else {
      put('sofa', 253.75, hi('sofa'), 0); put('ctable', 253.75, 65, 0); put('esu', 208.25, hi('esu'), 0);
      put('thuma', 379, hi('thuma'), 0); put('kside', 427.9, hi('kside'), 0);
      put('kshelf', 361.02, lo('kshelf'), 180); put('kward', 406.8, lo('kward'), 180);
      /* the lamp stands at the head of the bed, between the bed and the lounge chair */
      put('lounge', 317, 106, 12); put('ottoman', 324.5, 70.8, 12); put('lamp', 340.75, 127.5, 0);
    }
    return items;
  }
  /* height of the flat surface of piece `it` under the plan point (wx, wy), or null when it has none there */
  function topRect(it, wx, wy) {                 /* the surface itself: [x0, x1, y0, y1, height] and, on a small table, the spot [x, y] a lamp is seated at */
    var d = ITEMS[it.type]; if (!d || !d.tops) return null;
    var q = rot(wx - it.x, wy - it.y, -(it.rot || 0)), best = null;
    d.tops.forEach(function (t) { if (q[0] >= t[0] && q[0] <= t[1] && q[1] >= t[2] && q[1] <= t[3] && (best === null || t[4] > best[4])) best = t; });
    return best;
  }
  function topAt(it, wx, wy) { var t = topRect(it, wx, wy); return t === null ? null : t[4] + (it.z || 0); }
  var VERSION = 2;          /* furniture set: 1 was the IKEA set, 2 is the nine linked pieces plus the IKEA lamp */
  /* a layout saved before the furniture changed is replaced by the starter; unknown pieces are dropped.
     v is the furniture-set number saved with the layout (pass it when the layout comes from a saved copy: a copy with
     no number or an older one was made by the first planner, even if only the lamp is left in it). */
  function upgrade(unit, list, v) {
    list = Array.isArray(list) ? list : [];
    if (v !== undefined && v !== VERSION) return { items: starter(unit), replaced: true };
    for (var i = 0; i < list.length; i++) if (list[i] && LEGACY[list[i].type]) return { items: starter(unit), replaced: true };
    return { items: list.filter(function (it) { return it && ITEMS[it.type]; }), replaced: false };
  }

  var api = { MATS: MATS, ITEMS: ITEMS, ORDER: ORDER, LEGACY: LEGACY, starter: starter, upgrade: upgrade, topAt: topAt, topRect: topRect, buildMesh: buildMesh, bbox: bbox, topView: topView, rot: rot, corners: corners, aabb: aabb, slotWorld: slotWorld, VERSION: VERSION };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SSCatalog = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
