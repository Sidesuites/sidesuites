/* Sidesuites walkthrough: décor for the furnished rooms (the website's own; not part of the Furniture Planner).
   Two framed paintings, a stack of two coffee-table books and a candle, taken from the owner's furnished renders of
   December 2, 2026, so the furnished walkthrough looks lived in. Loaded by walk.js after catalog.js and before
   furn.js, only when a visitor turns "Furnished" on.

   How it plugs in:
   - it adds its pieces to the catalog's own tables (SSCatalog.ITEMS / MATS) and answers buildMesh() for them, so the
     furniture plugin lights them from the room's baked light exactly as it does a chair;
   - the pictures (the two paintings and the top book's cover) are drawn here on canvases, with no image files, and
     handed to the engine's texture table by SSDecor.textures(world, K). furn.js gives each face its texture
     coordinates in the piece's own inches (u = x + y, v = z on a wall face; u = y, v = x on a top face), so each
     texture carries the scale and offset that fit it to its face;
   - SSDecor.items(unit, items) returns where the pieces go in each unit. A piece that stands on a table is placed
     from that table in the layout (and is left out when the table is not there). None of them is solid: they never
     change where a visitor can walk.
   Units: inches, in the piece's own frame (x across, y front (-) to back (+), z up from its underside). */
(function () {
  'use strict';
  var C = window.SSCatalog;
  /* register on the catalog this page has now, unless that catalog already has the décor: a catalog loaded again (a
     second try after a failed one) must get its décor too, so window.SSDecor is not the test */
  if (!C || C.ITEMS.decor_art_a) return;

  /* ------------------------------------------------------------------ sizes */
  var A = { w: 37.2, h: 26.4, d: 1.5, frame: 0.7, inset: 0.3 };            /* the abstract, landscape, thin oak frame */
  var A2 = { w: 31.0, h: 22.0, d: 1.5, frame: 0.6, inset: 0.3 };           /* the same abstract a size smaller, for The Cesar's 61 in side wall */
  var B = { w: 21.4, h: 14.6, d: 1.0, frame: 0.45, inset: 0.25 };          /* the geometric print, landscape (as the owner's render shows it), with its mat */
  var BOOK = { w1: 8.2, d1: 5.9, h1: 0.85, w2: 9.3, d2: 6.7, h2: 1.05, turn: 12 };   /* top book, lower book, the lower one turned */
  var CANDLE = { dish: 2.5, dishH: 0.22, r: 1.45, h: 4.4 };

  /* ------------------------------------------------------------------ materials */
  var MATS = {
    decor_oak: { color: '#c9a877', rough: 0.55, metal: 0, env: 0.15 },
    decor_art_a: { color: '#f3efe8', rough: 0.92, metal: 0, env: 0, map: 'decor_art_a' },
    decor_art_a2: { color: '#f3efe8', rough: 0.92, metal: 0, env: 0, map: 'decor_art_a2' },
    decor_art_b: { color: '#f3efe8', rough: 0.92, metal: 0, env: 0, map: 'decor_art_b' },
    decor_cover: { color: '#ffffff', rough: 0.7, metal: 0, env: 0.08, map: 'decor_cover' },
    decor_cream: { color: '#efe6d3', rough: 0.7, metal: 0, env: 0.08 },
    decor_teal: { color: '#1f6f6b', rough: 0.65, metal: 0, env: 0.08 },
    decor_pages: { color: '#f5f0e6', rough: 0.95, metal: 0, env: 0 },
    decor_wax: { color: '#f2e9d7', rough: 0.6, metal: 0, env: 0.08 },
    decor_dish: { color: '#cfb680', rough: 0.45, metal: 0.3, env: 0.45 },
    decor_wick: { color: '#2a2622', rough: 0.9, metal: 0, env: 0 },
    decor_flame: { color: '#ffb44d', rough: 0.5, metal: 0, env: 0, kind: 'glow' }
  };
  for (var mk in MATS) C.MATS[mk] = MATS[mk];

  var none = { k: 0, spread: 1 };
  C.ITEMS.decor_art_a = { name: 'Painting, abstract', w: A.w, d: A.d, h: A.h, shape: 'rect', flat: true, decor: true, shadow: none };
  C.ITEMS.decor_art_a2 = { name: 'Painting, abstract', w: A2.w, d: A2.d, h: A2.h, shape: 'rect', flat: true, decor: true, shadow: none };
  C.ITEMS.decor_art_b = { name: 'Print, geometric', w: B.w, d: B.d, h: B.h, shape: 'rect', flat: true, decor: true, shadow: none };
  C.ITEMS.decor_books = { name: 'Coffee-table books', w: BOOK.w2 + 0.6, d: BOOK.d2 + 1.2, h: BOOK.h1 + BOOK.h2, shape: 'rect', flat: true, decor: true, shadow: none };
  C.ITEMS.decor_candle = { name: 'Candle', w: CANDLE.dish * 2, d: CANDLE.dish * 2, h: CANDLE.dishH + CANDLE.h + 1.3, shape: 'circle', flat: true, decor: true, shadow: none };

  /* ------------------------------------------------------------------ meshes */
  function Build() { this.by = {}; this.groups = []; }
  Build.prototype.g = function (mat) {
    if (!this.by[mat]) { this.by[mat] = { mat: mat, inner: false, glow: mat === 'decor_flame', pos: [], nrm: [], idx: [] }; this.groups.push(this.by[mat]); }
    return this.by[mat];
  };
  /* a four-cornered face; the corners may come in either order, the winding is set from the normal */
  Build.prototype.quad = function (mat, a, b, c, d, n) {
    var g = this.g(mat), i = g.pos.length / 3;
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var front = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] >= 0;
    [a, b, c, d].forEach(function (p) { g.pos.push(p[0], p[1], p[2]); g.nrm.push(n[0], n[1], n[2]); });
    if (front) g.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); else g.idx.push(i, i + 2, i + 1, i, i + 3, i + 2);
  };
  /* a box, optionally turned about z by `deg` around (cx, cy); `skip` names faces to leave out: 'top', 'front'… */
  Build.prototype.box = function (mat, x0, x1, y0, y1, z0, z1, o) {
    o = o || {};
    var self = this, a = (o.deg || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cx = o.cx || 0, cy = o.cy || 0, skip = o.skip || '';
    function P(x, y, z) { var dx = x - cx, dy = y - cy; return [cx + dx * ca - dy * sa, cy + dx * sa + dy * ca, z]; }
    function N(x, y, z) { return [x * ca - y * sa, x * sa + y * ca, z]; }
    function f(name, m, p, n) { if (skip.indexOf(name) < 0) self.quad(m || mat, p[0], p[1], p[2], p[3], n); }
    f('top', o.top, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], [0, 0, 1]);
    f('bottom', o.bottom, [P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), P(x1, y0, z0)], [0, 0, -1]);
    f('front', o.front, [P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], N(0, -1, 0));
    f('back', o.back, [P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0)], N(0, 1, 0));
    f('left', o.left, [P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0)], N(-1, 0, 0));
    f('right', o.right, [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], N(1, 0, 0));
  };
  /* a round, upright solid from radius r0 at z0 to r1 at z1, with its ends closed when asked */
  Build.prototype.round = function (mat, cx, cy, z0, z1, r0, r1, seg, caps) {
    var g = this.g(mat), i0 = g.pos.length / 3, k, t, c, s, slope = (r0 - r1) / Math.max(1e-6, z1 - z0), nl = Math.sqrt(1 + slope * slope);
    for (k = 0; k <= seg; k++) {
      t = k / seg * Math.PI * 2; c = Math.cos(t); s = Math.sin(t);
      g.pos.push(cx + c * r0, cy + s * r0, z0, cx + c * r1, cy + s * r1, z1);
      g.nrm.push(c / nl, s / nl, slope / nl, c / nl, s / nl, slope / nl);
    }
    for (k = 0; k < seg; k++) { var a = i0 + k * 2; g.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    function cap(z, r, up) {
      if (r <= 0) return;
      var j0 = g.pos.length / 3; g.pos.push(cx, cy, z); g.nrm.push(0, 0, up);
      for (k = 0; k <= seg; k++) { t = k / seg * Math.PI * 2; g.pos.push(cx + Math.cos(t) * r, cy + Math.sin(t) * r, z); g.nrm.push(0, 0, up); }
      for (k = 1; k <= seg; k++) { if (up > 0) g.idx.push(j0, j0 + k, j0 + k + 1); else g.idx.push(j0, j0 + k + 1, j0 + k); }
    }
    if (caps !== false) { cap(z1, r1, 1); cap(z0, r0, -1); }
  };

  /* a framed picture: four oak bars, the picture set a little way back, a closed back */
  function framed(S, art) {
    var b = new Build(), w = S.w / 2, d = S.d / 2, f = S.frame, yf = -d + S.inset;
    b.box('decor_oak', -w, w, -d, d, S.h - f, S.h);                   /* top bar */
    b.box('decor_oak', -w, w, -d, d, 0, f);                           /* bottom bar */
    b.box('decor_oak', -w, -w + f, -d, d, f, S.h - f, { skip: 'top bottom' });
    b.box('decor_oak', w - f, w, -d, d, f, S.h - f, { skip: 'top bottom' });
    b.quad(art, [-w + f, yf, f], [w - f, yf, f], [w - f, yf, S.h - f], [-w + f, yf, S.h - f], [0, -1, 0]);
    return { groups: b.groups };
  }
  function books() {
    var b = new Build(), K = BOOK, c = 0.07;                          /* c: how far the covers stand past the pages */
    /* the lower book, turned a few degrees: teal covers and spine (at the back), pages on the other three sides */
    var w = K.w2 / 2, d = K.d2 / 2, o = { deg: K.turn };
    b.box('decor_pages', -w + c, w - c, -d + c, d - 0.01, 0.06, K.h2 - 0.06, { deg: K.turn, skip: 'top bottom back' });
    b.box('decor_teal', -w, w, -d, d, 0, 0.06, o);
    b.box('decor_teal', -w, w, -d, d, K.h2 - 0.06, K.h2, o);
    b.box('decor_teal', -w, w, d - 0.05, d, 0.06, K.h2 - 0.06, { deg: K.turn, skip: 'top bottom' });
    /* the top book, square to the piece so its cover picture sits true */
    w = K.w1 / 2; d = K.d1 / 2; var z0 = K.h2, z1 = K.h2 + K.h1;
    b.box('decor_pages', -w + c, w - c, -d + c, d - 0.01, z0 + 0.05, z1 - 0.05, { skip: 'top bottom back' });
    b.box('decor_cream', -w, w, -d, d, z0, z0 + 0.05);
    b.box('decor_cream', -w, w, d - 0.05, d, z0 + 0.05, z1 - 0.05, { skip: 'top bottom' });
    b.box('decor_cream', -w, w, -d, d, z1 - 0.05, z1, { skip: 'top' });
    b.quad('decor_cover', [-w, -d, z1], [w, -d, z1], [w, d, z1], [-w, d, z1], [0, 0, 1]);
    return { groups: b.groups };
  }
  function candle() {
    var b = new Build(), K = CANDLE, z = K.dishH, top = z + K.h;
    b.round('decor_dish', 0, 0, 0, z, K.dish, K.dish, 28);
    b.round('decor_wax', 0, 0, z, top - 0.12, K.r, K.r, 28, false);
    b.round('decor_wax', 0, 0, top - 0.12, top, K.r, K.r - 0.14, 28);          /* the softened rim */
    b.round('decor_wick', 0, 0, top, top + 0.3, 0.045, 0.04, 6);
    b.round('decor_flame', 0, 0, top + 0.22, top + 0.6, 0.06, 0.2, 12);       /* the flame: a drop */
    b.round('decor_flame', 0, 0, top + 0.6, top + 1.25, 0.2, 0, 12);
    return { groups: b.groups };
  }
  var MESH = {
    decor_art_a: function () { return framed(A, 'decor_art_a'); },
    decor_art_a2: function () { return framed(A2, 'decor_art_a2'); },
    decor_art_b: function () { return framed(B, 'decor_art_b'); },
    decor_books: books,
    decor_candle: candle
  };
  var catalogMesh = C.buildMesh;
  C.buildMesh = function (type) { return MESH[type] ? MESH[type]() : catalogMesh.apply(C, arguments); };

  /* ------------------------------------------------------------------ the pictures */
  function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  /* the mottle of printed paper: soft light and dark clouds, then a fine grain */
  function paper(g, w, h, seed, strength) {
    var r = rnd(seed), i, x, y, rad, gr;
    for (i = 0; i < 90; i++) {
      x = r() * w; y = r() * h; rad = (0.06 + r() * 0.16) * w;
      gr = g.createRadialGradient(x, y, 0, x, y, rad);
      var light = r() > 0.5, a = (0.03 + r() * 0.05) * strength;
      gr.addColorStop(0, light ? 'rgba(255,250,238,' + a + ')' : 'rgba(96,74,48,' + a + ')');
      gr.addColorStop(1, light ? 'rgba(255,250,238,0)' : 'rgba(96,74,48,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (i = 0; i < w * h / 55; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,' + 0.05 * strength + ')' : 'rgba(60,45,30,' + 0.05 * strength + ')';
      g.fillRect(r() * w, r() * h, 1.2, 1.2);
    }
  }
  function oval(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, rx, ry, (rot || 0) * Math.PI / 180, 0, Math.PI * 2); }

  /* painting A: the abstract over the sofa. Drawn on a 1080 x 756 board, as the painting reads in the owner's render */
  function drawA() {
    var W = 1080, H = 756, S = 1.25, cv = canvas(W * S, H * S), g = cv.getContext('2d');
    if (!g) return null;                                              /* no 2D canvas to be had (its memory used up, or blocked) */
    g.scale(S, S); g.lineCap = 'round'; g.lineJoin = 'round';
    var INK = '#1c1a19', TEAL = '#1f665f', OLIVE = '#7a8a42', MUSTARD = '#e0a12d', RED = '#c2491f';
    g.fillStyle = '#eaddc5'; g.fillRect(0, 0, W, H);
    function band() { g.beginPath(); g.moveTo(0, 572); g.bezierCurveTo(140, 574, 260, 606, 420, 610); g.bezierCurveTo(560, 612, 640, 590, 760, 600); g.bezierCurveTo(900, 612, 980, 618, 1080, 604); g.lineTo(1080, 756); g.lineTo(0, 756); g.closePath(); }
    function teal() { oval(g, 312, 366, 176, 266, 8); }
    function leaf() { g.beginPath(); g.moveTo(622, 106); g.quadraticCurveTo(564, 428, 366, 690); g.quadraticCurveTo(424, 368, 622, 106); g.closePath(); }   /* a slim lens, tip to tip */
    function sun() { oval(g, 787, 250, 146, 133, 0); }
    function ball() { oval(g, 802, 506, 178, 146, 0); }
    band(); g.fillStyle = '#c4ccb8'; g.fill();
    oval(g, 125, 147, 79, 58, -6); g.fillStyle = '#e2a998'; g.fill();
    oval(g, 518, 86, 26, 26, 0); g.fillStyle = '#d8552c'; g.fill();
    teal(); g.fillStyle = TEAL; g.fill();
    leaf(); g.fillStyle = OLIVE; g.fill();
    g.save(); teal(); g.clip(); leaf(); g.fillStyle = '#1d4a35'; g.fill(); g.restore();           /* where the leaf crosses the teal */
    g.save(); band(); g.clip(); leaf(); g.fillStyle = '#6f8044'; g.fill(); g.restore();
    sun(); g.fillStyle = MUSTARD; g.fill();
    ball(); g.fillStyle = RED; g.fill();
    g.save(); sun(); g.clip(); ball(); g.fillStyle = '#b03d17'; g.fill(); g.restore();             /* where the two discs overlap */
    g.save(); band(); g.clip(); ball(); g.fillStyle = '#b4442a'; g.fill(); g.restore();
    oval(g, 102, 650, 34, 34, 0); g.fillStyle = MUSTARD; g.fill();
    /* the cream strokes on the teal */
    g.strokeStyle = '#e8dcc2'; g.lineWidth = 6.5;
    g.beginPath(); g.moveTo(205, 485); g.bezierCurveTo(200, 380, 236, 262, 318, 190); g.stroke();
    g.beginPath(); g.moveTo(250, 482); g.bezierCurveTo(248, 380, 286, 256, 362, 192); g.stroke();
    /* the black line work */
    g.strokeStyle = INK; g.fillStyle = INK;
    g.lineWidth = 3.4;
    [[692, 276, 780, 262, 880, 213], [674, 321, 790, 300, 900, 256], [656, 362, 790, 345, 915, 297]].forEach(function (q) { g.beginPath(); g.moveTo(q[0], q[1]); g.quadraticCurveTo(q[2], q[3], q[4], q[5]); g.stroke(); });
    g.lineWidth = 4.2;
    g.beginPath(); g.moveTo(50, 480); g.bezierCurveTo(112, 536, 300, 540, 470, 436); g.bezierCurveTo(622, 344, 760, 104, 992, 74); g.stroke();
    oval(g, 50, 480, 16, 16, 0); g.fill(); oval(g, 995, 73, 16, 16, 0); g.fill();
    oval(g, 557, 567, 30, 30, 0); g.fill();
    g.lineWidth = 9; oval(g, 982, 335, 36, 36, 0); g.stroke();
    g.lineWidth = 4.2; g.beginPath(); g.moveTo(982, 372); g.lineTo(983, 672); g.stroke();
    g.setTransform(1, 0, 0, 1, 0, 0);
    paper(g, cv.width, cv.height, 20261202, 1);
    g.strokeStyle = INK; g.lineWidth = 7; g.strokeRect(3.5, 3.5, cv.width - 7, cv.height - 7);     /* the dark reveal inside the frame */
    return cv;
  }

  /* painting B: the geometric print by the dining table: five columns by three rows of square cells on a narrow mat.
     Drawn on a 1025 x 685 board (50 px to the inch of the 20.5 x 13.7 in picture inside the frame) */
  function drawB() {
    var W = 1025, H = 685, S = 1.2, cv = canvas(W * S, H * S), g = cv.getContext('2d');
    if (!g) return null;
    g.scale(S, S);
    var MUSTARD = '#d89a2a', INK = '#1f1b19', TEAL = '#1f7e70', CORAL = '#cf4a29', PINK = '#e7b3a4', SAGE = '#b4c6af', CREAM = '#efe5cf';
    g.fillStyle = '#ede7da'; g.fillRect(0, 0, W, H);                                              /* the mat */
    var gap = 6, cw = 182, rh = 182, AW = 5 * cw, AH = 3 * rh + 2 * gap, X0 = (W - AW) / 2, Y0 = (H - AH) / 2;   /* square 3.64 in cells, so the circles are round */
    g.fillStyle = CREAM; g.fillRect(X0, Y0, AW, AH);
    function cell(c, r, bg, draw) {
      var x = X0 + c * cw, y = Y0 + r * (rh + gap);
      g.save(); g.beginPath(); g.rect(x, y, cw, rh); g.clip();
      if (bg) { g.fillStyle = bg; g.fillRect(x, y, cw, rh); }
      if (draw) draw(x, y, cw, rh);
      g.restore();
    }
    function el(color, x, y, rx, ry) { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); }
    /* row 1 */
    cell(0, 0, MUSTARD, function (x, y, w, h) { el(INK, x, y + h, w * 0.88, h * 0.85); });
    cell(1, 0, null, function (x, y, w, h) { el(TEAL, x + w / 2, y + h / 2, w * 0.33, h * 0.34); });
    cell(2, 0, CORAL, function (x, y, w, h) { el(CREAM, x + w / 2, y + h, w * 0.5, h * 0.47); });
    cell(3, 0, null, function (x, y, w, h) { el(MUSTARD, x + w, y, w * 0.98, h * 0.86); });
    cell(4, 0, TEAL, function (x, y, w, h) { el(PINK, x + w, y + h, w * 0.88, h * 0.86); });
    /* row 2 */
    cell(0, 1, null, function (x, y, w, h) { el(CORAL, x, y + h / 2, w * 0.46, h * 0.46); });
    cell(1, 1, INK, function (x, y, w, h) { el(MUSTARD, x + w / 2, y + h / 2, w * 0.34, h * 0.34); });
    cell(2, 1, SAGE, function (x, y, w, h) { el(CREAM, x, y, w * 0.92, h * 0.86); });
    cell(3, 1, PINK, function (x, y, w, h) { el(INK, x + w / 2, y, w * 0.46, h * 0.46); });
    cell(4, 1, null, function (x, y, w, h) {
      g.strokeStyle = CORAL; g.lineWidth = w * 0.085;
      [0.42, 0.275, 0.13].forEach(function (k) { g.beginPath(); g.arc(x + w / 2, y + h, w * k, Math.PI, 0); g.stroke(); });
    });
    /* row 3 */
    cell(0, 2, TEAL, function (x, y, w, h) { el(CREAM, x + w, y, w * 0.86, h * 0.84); });
    cell(1, 2, null, function (x, y, w, h) { el(INK, x + w, y + h, w * 0.86, h * 0.84); });
    cell(2, 2, MUSTARD, function (x, y, w, h) { el(CREAM, x + w / 2, y + h / 2, w * 0.36, h * 0.33); el(MUSTARD, x + w / 2, y + h / 2, w * 0.17, h * 0.16); });
    cell(3, 2, null, function (x, y, w, h) { el(TEAL, x + w, y + h / 2, w * 0.46, h * 0.42); });
    cell(4, 2, CORAL, function (x, y, w, h) { el(INK, x, y, w * 0.92, h * 0.86); });
    /* the bevel of the mat around the print */
    g.strokeStyle = 'rgba(70,55,40,.28)'; g.lineWidth = 1.6; g.strokeRect(X0 - 0.8, Y0 - 0.8, AW + 1.6, AH + 1.6);
    g.setTransform(1, 0, 0, 1, 0, 0);
    paper(g, cv.width, cv.height, 1202, 0.8);
    return cv;
  }

  /* the top book's cover. Drawn the way it reads (title left to right along the book's long side), then laid on the
     texture turned, because a top face takes u from the piece's y and v from its x */
  function drawCover() {
    var Wi = 820, Hi = 590, n = canvas(Wi, Hi), g = n.getContext('2d');
    if (!g) return null;
    g.fillStyle = '#efe6d3'; g.fillRect(0, 0, Wi, Hi);
    g.fillStyle = '#e0a12d'; g.beginPath(); g.ellipse(566, 250, 168, 168, 0, 0, Math.PI * 2); g.fill();          /* the mustard sun */
    g.fillStyle = '#c2491f'; g.beginPath(); g.ellipse(430, 610, 360, 250, 0, 0, Math.PI * 2); g.fill();          /* the red hill */
    g.fillStyle = '#1f2a44'; g.textBaseline = 'alphabetic';
    g.font = '800 96px "Hanken Grotesk", "Helvetica Neue", Helvetica, Arial, sans-serif'; g.fillText('MODERN', 44, 128);
    g.font = '700 24px "Hanken Grotesk", "Helvetica Neue", Helvetica, Arial, sans-serif'; g.fillText('FORM & COLOR', 49, 170);
    paper(g, Wi, Hi, 77, 0.6);
    var Wc = Hi, Hc = Wi, cv = canvas(Wc, Hc), t = cv.getContext('2d');
    if (!t) return null;
    t.setTransform(0, -Hc / Wi, -Wc / Hi, 0, Wc, Hc);
    t.drawImage(n, 0, 0);
    return cv;
  }

  /* hand the pictures to the engine's texture table (once); furn.js calls this before it registers the materials.
     A picture that cannot be drawn is skipped: its painting is marked `unseen` in the catalog and furn.js leaves it out
     (no blank frame on the wall); without its picture the top book keeps a plain cover. Tried again next time */
  function textures(world, K) {
    if (!world || !world.tex || !K || !K.CanvasTex) return;
    var like = world.tex.lvp || world.tex.walnut || null;
    function put(name, cv, ru, rv, ou, ov) {
      var t = new K.CanvasTex(cv);
      if (like) t.colorSpace = like.colorSpace;
      t.wrapS = t.wrapT = 1001;                                       /* clamp to the edge */
      t.anisotropy = world.maxAniso || 1;
      t.repeat.set(ru, rv); t.offset.set(ou, ov);
      t.needsUpdate = true;
      world.tex[name] = t;
    }
    function face(name, cv, S) {                                      /* a wall face: u = x + y, v = z */
      var fw = S.w - 2 * S.frame, fh = S.h - 2 * S.frame, yf = -S.d / 2 + S.inset;
      C.ITEMS[name].unseen = !cv;
      if (cv) put(name, cv, 1 / fw, 1 / fh, 0.5 - yf / fw, -S.frame / fh);
    }
    if (!world.tex.decor_art_a || !world.tex.decor_art_a2) {          /* one drawing serves both sizes of the abstract */
      var a = drawA();
      if (!world.tex.decor_art_a) face('decor_art_a', a, A);
      if (!world.tex.decor_art_a2) face('decor_art_a2', a, A2);
    }
    if (!world.tex.decor_art_b) face('decor_art_b', drawB(), B);
    if (!world.tex.decor_cover) { var cover = drawCover(); if (cover) put('decor_cover', cover, 1 / BOOK.d1, 1 / BOOK.w1, 0.5, 0.5); }   /* a top face: u = y, v = x */
  }
  /* let the pictures go (when the furniture is turned off for good) */
  function release(world) {
    ['decor_art_a', 'decor_art_a2', 'decor_art_b', 'decor_cover'].forEach(function (k) { if (world && world.tex && world.tex[k]) { world.tex[k].dispose(); delete world.tex[k]; } });
  }

  /* ------------------------------------------------------------------ where the pieces go */
  var GAP = 0.06;                                                     /* a hair off the wall, so the back never fights the panel */
  var SIDE_A = 2.25, SIDE_B = 133.75, PARTITION = 288;                /* inside faces: the hall-side wall, the kitchen-side wall, the living/bedroom wall */
  var PLACE = {
    /* The Marcos (one-bedroom): the abstract over the sofa on the bedroom wall, the print by the dining table,
       the candle and the books on the two round tables in front of the sofa */
    'one-bedroom': [
      { id: 'decor-art-a', type: 'decor_art_a', x: PARTITION - GAP - A.d / 2, y: 73.4, rot: 270, z: 41.5 },   /* centred on the futon */
      { id: 'decor-art-b', type: 'decor_art_b', x: 69, y: SIDE_A + GAP + B.d / 2, rot: 180, z: 41.6 },
      { id: 'decor-candle', type: 'decor_candle', on: 'side_table_round', near: [237.7, 83.72], lx: 0.4, ly: -0.3, rot: 0 },
      { id: 'decor-books', type: 'decor_books', on: 'side_table_round', near: [238.12, 68.02], lx: 0, ly: 0, rot: 346 }
    ],
    /* The Cesar (studio): the abstract (a size smaller: the walnut wall ends 61.25 in above the floor) over the loveseat,
       the print by the dining table, the books beside the lamp on the coffee table's middle level (14.25 in: the table's
       listed height is its top level, so dz lowers them by 1.5 in), the candle on the dining table */
    'studio': [
      { id: 'decor-art-a', type: 'decor_art_a2', x: 251.1, y: SIDE_B - GAP - A2.d / 2, rot: 0, z: 35.4 },
      { id: 'decor-art-b', type: 'decor_art_b', x: 69, y: SIDE_A + GAP + B.d / 2, rot: 180, z: 41.6 },
      { id: 'decor-books', type: 'decor_books', on: 'coffee_table_steel', near: [279.45, 98.89], lx: 1.8, ly: -4.9, rot: 258, dz: -1.5 },
      { id: 'decor-candle', type: 'decor_candle', on: 'dtable', near: [34.65, 32.62], lx: 0, ly: 0, rot: 0 }
    ]
  };
  /* the piece of `type` in the layout that stands nearest to `near` (a table can be nudged in the planner; a table
     that has been taken out, or stands somewhere else altogether, takes its décor with it) */
  function hostOf(items, type, near) {
    var best = null, bd = 1e9;
    (items || []).forEach(function (it) {
      if (!it || it.type !== type || it.host) return;
      var d = Math.hypot(it.x - near[0], it.y - near[1]);
      if (d < bd) { bd = d; best = it; }
    });
    return bd <= 30 ? best : null;
  }
  function items(unit, layout) {
    var out = [];
    (PLACE[unit] || []).forEach(function (p) {
      if (!p.on) { out.push({ id: p.id, type: p.type, x: p.x, y: p.y, rot: p.rot, z: p.z, decor: true }); return; }
      var h = hostOf(layout, p.on, p.near), def = h && C.ITEMS[h.type];
      if (!h || !def) return;
      var q = C.rot(p.lx, p.ly, h.rot || 0);
      out.push({ id: p.id, type: p.type, x: h.x + q[0], y: h.y + q[1], rot: ((h.rot || 0) + p.rot) % 360, z: (h.z || 0) + def.h + (p.dz || 0),
        host: h.id, slot: -1, lx: p.lx, ly: p.ly, decor: true });
    });
    return out;
  }

  window.SSDecor = { items: items, textures: textures, release: release, draw: { a: drawA, b: drawB, cover: drawCover } };
})();
