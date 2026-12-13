/* Sidesuites walkthrough: the Brutalist interior style (?style=brutalist).
   Low, massive, monolithic pieces in cast concrete, travertine, oiled and blackened oak, bouclé and wool, in a muted
   sand, stone and charcoal palette. Every piece is a real product, built here at the seller's listed width, depth and
   height (inches); the makers and shops are named only in the owner's private sourcing document, never here.

   How it plugs in (as decor.js does): the pieces and their materials are added to the catalog's own tables
   (SSCatalog.ITEMS / MATS, every id prefixed brutalist_), built by the catalog's buildMesh from plain part lists, and
   the surface pictures (concrete, travertine, bouclé, wool, the painting) are drawn on canvases and handed to the
   engine's texture table through window.SSStyleHooks.brutalist, which furn.js calls beside the décor's own hooks.
   Item frame: origin at the footprint centre on the floor, +x across the width, +y to the back, +z up. */
(function () {
  'use strict';
  var C = window.SSCatalog;
  if (!C || C.ITEMS.brutalist_sofa_block) return;            /* once per catalog */

  /* ------------------------------------------------------------------ part helpers (as in catalog.js) */
  function opt(p, o) { if (o) for (var k in o) p[k] = o[k]; return p; }
  function box(c, s, mat, o) { return opt({ t: 'box', c: c, s: s, mat: mat }, o); }
  function lathe(x, y, profile, mat, o) { return opt({ t: 'lathe', x: x, y: y, profile: profile, mat: mat }, o); }
  function cyl(x, y, z0, z1, r, mat, o) { return lathe(x, y, [[0, z0], [r, z0], [r, z1], [0, z1]], mat, o); }
  function tube(pts, r, mat, o) { return opt({ t: 'tube', pts: pts, r: r, mat: mat }, o); }
  function ball(c, r, mat, o) { return opt({ t: 'ball', c: c, r: typeof r === 'number' ? [r, r, r] : r, mat: mat }, o); }
  function blob(c, s, mat, o) { return opt({ t: 'blob', c: c, s: s, mat: mat }, o); }
  function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* ------------------------------------------------------------------ materials */
  var MATS = {
    brutalist_boucle:   { color: '#ffffff', rough: 1.0,  metal: 0, env: 0,    map: 'brutalist_tx_boucle' },   /* cream bouclé */
    brutalist_trav:     { color: '#ffffff', rough: 0.82, metal: 0, env: 0.06, map: 'brutalist_tx_trav' },     /* honed travertine finish */
    brutalist_conc:     { color: '#ffffff', rough: 0.9,  metal: 0, env: 0.04, map: 'brutalist_tx_conc' },     /* grey cast concrete */
    brutalist_conc_dk:  { color: '#ffffff', rough: 0.9,  metal: 0, env: 0.04, map: 'brutalist_tx_concdk' },   /* granite-grey planter */
    brutalist_hatch:    { color: '#ffffff', rough: 0.88, metal: 0, env: 0.05, map: 'brutalist_tx_hatch' },    /* crosshatched cast stone */
    brutalist_bedfab:   { color: '#ffffff', rough: 1.0,  metal: 0, env: 0,    map: 'brutalist_tx_weave' },    /* stone-grey chenille */
    brutalist_wool:     { color: '#ffffff', rough: 1.0,  metal: 0, env: 0,    map: 'brutalist_tx_wool' },     /* undyed wool rug */
    brutalist_art:      { color: '#ffffff', rough: 0.95, metal: 0, env: 0,    map: 'brutalist_tx_art' },
    brutalist_art_ln:   { color: '#ffffff', rough: 0.6,  metal: 0, env: 0.08, map: 'brutalist_tx_artln' },   /* glossy canvas */
    brutalist_frame:    { color: '#4a3a2c', rough: 0.5,  metal: 0, env: 0.15, wood: 1 },
    brutalist_oak:      { color: '#b88f62', rough: 0.6,  metal: 0, env: 0.1, wood: 1 },
    brutalist_oak_end:  { color: '#a37b51', rough: 0.7,  metal: 0, env: 0.05 },
    brutalist_oak_blk:  { color: '#2a2622', rough: 0.55, metal: 0, env: 0.12, wood: 1 },
    brutalist_shadow:   { color: '#1c1b1a', rough: 0.9,  metal: 0, env: 0 },
    brutalist_sheet:    { color: '#ebe8e1', rough: 1.0,  metal: 0, env: 0 },
    brutalist_duvet:    { color: '#c9c4ba', rough: 1.0,  metal: 0, env: 0 },
    brutalist_pillow:   { color: '#e2ddd3', rough: 1.0,  metal: 0, env: 0 },
    brutalist_throw:    { color: '#45433f', rough: 1.0,  metal: 0, env: 0 },
    brutalist_linen:    { color: '#ece5d6', rough: 0.95, metal: 0, env: 0 },
    brutalist_paper:    { color: '#f1eee8', rough: 0.9,  metal: 0, env: 0 },
    brutalist_white_mt: { color: '#e9e8e4', rough: 0.5,  metal: 0.2, env: 0.3 },
    brutalist_socket:   { color: '#2b2a28', rough: 0.45, metal: 0.6, env: 0.5 },
    brutalist_glow:     { color: '#fff0d2', rough: 0.5,  metal: 0, env: 0, kind: 'glow' },
    brutalist_stoneware:{ color: '#1f1e1c', rough: 0.97, metal: 0, env: 0.02 },
    brutalist_canvas:   { color: '#d9d8d4', rough: 0.95, metal: 0, env: 0 },
    brutalist_soil:     { color: '#3b3128', rough: 1.0,  metal: 0, env: 0 },
    brutalist_bark:     { color: '#5b4c3d', rough: 0.95, metal: 0, env: 0 },
    brutalist_leaf:     { color: '#76825f', rough: 0.8,  metal: 0, env: 0.05 },
    brutalist_leaf_lt:  { color: '#98a284', rough: 0.8,  metal: 0, env: 0.05 }
  };
  for (var mk in MATS) C.MATS[mk] = MATS[mk];

  var I = C.ITEMS;
  function add(id, def) { def.label = def.name; I[id] = def; }

  /* ------------------------------------------------------------------ sofa: two armless block modules (84.2 x 41.3 x 28.3) */
  (function () {
    var W = 84.2, D = 41.3, H = 28.3, hd = D / 2, M = W / 2, parts = [], B = 'brutalist_boucle';
    [-1, 1].forEach(function (s) {
      var cx = s * M / 2, mw = M - 0.3;
      /* hidden feet, set well back under the block */
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { parts.push(box([cx + q[0] * (mw / 2 - 4), q[1] * (hd - 4), 1], [2, 2, 2], 'brutalist_shadow', { icon: false })); });
      parts.push(box([cx, 0, 8], [mw, D, 12], B, { bevel: 1.6 }));                          /* the base block */
      parts.push(box([cx, -5.6, 17.1], [mw - 0.2, 30, 7.2], B, { bevel: 2.6 }));            /* the deep seat cushion */
      parts.push(box([cx, hd - 5.6, 21.1], [mw - 0.2, 11.2, 14.4], B, { bevel: 3.2 }));     /* the back block */
    });
    /* one charcoal lumbar cushion leaning on the right module's back */
    parts.push(blob([M / 2 + 4, 6.2, 23.6], [20, 6, 11], 'brutalist_throw', { e: [0.35, 0.3], rx: -12 }));
    add('brutalist_sofa_block', { name: 'Sofa, low armless block, two modules, boucle', w: W, d: D, h: H, shape: 'rect',
      shadow: { k: 0.55, spread: 6 }, parts: parts });
  })();

  /* ------------------------------------------------------------------ block tables: a slab top on a set-back block */
  function slabTable(W, D, H, top, inset, mat) {
    var parts = [];
    parts.push(box([0, 0, H - top / 2], [W, D, top], mat, { bevel: 0.25 }));
    parts.push(box([0, 0, 0.35 + (H - top - 0.35) / 2], [W - 2 * inset, D - 2 * inset, H - top - 0.35 + 0.02], mat, { bevel: 0.15 }));
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { parts.push(cyl(q[0] * (W / 2 - inset - 1.2), q[1] * (D / 2 - inset - 1.2), 0, 0.4, 0.7, 'brutalist_shadow', { icon: false })); });
    return parts;
  }
  add('brutalist_ctable_block', { name: 'Coffee table, rectangular block, cast concrete, travertine finish', w: 47.24, d: 27.56, h: 16.1, shape: 'rect',
    shadow: { k: 0.5, spread: 5 }, parts: slabTable(47.24, 27.56, 16.1, 3.2, 2.6, 'brutalist_trav'), tops: [[-23.62, 23.62, -13.78, 13.78, 16.1]] });
  add('brutalist_cube_side', { name: 'Side table, square cube, cast concrete, travertine finish', w: 14.96, d: 14.96, h: 19.1, shape: 'rect',
    shadow: { k: 0.45, spread: 4 }, parts: slabTable(14.96, 14.96, 19.1, 2.4, 1.4, 'brutalist_trav'), tops: [[-7.48, 7.48, -7.48, 7.48, 19.1]] });

  /* ------------------------------------------------------------------ bed: low box frame, slim cushioned headboard (65.5 x 85.5 x 35) */
  (function () {
    var W = 65.5, L = 85.5, H = 35, hl = L / 2, hbT = 4.2, F = 'brutalist_bedfab', parts = [];
    var y0 = -hl, y1 = hl - hbT, fz = 12;                                                      /* the frame, in front of the headboard */
    parts.push(box([0, (y0 + y1) / 2, 0.25], [W - 2, y1 - y0 - 2, 0.5], 'brutalist_shadow', { icon: false }));
    parts.push(box([0, (y0 + y1) / 2, 0.5 + (fz - 0.5) / 2], [W, y1 - y0, fz - 0.5], F, { bevel: 1.1 }));
    parts.push(box([0, hl - hbT / 2, H / 2], [W, hbT, H], F, { bevel: 1.4 }));               /* headboard, finished all round */
    /* mattress (60 x 80, 10 in), set 3 in into the frame */
    var my1 = y1 - 0.4, my0 = my1 - 80, mz0 = fz - 3, mz1 = mz0 + 10, my = (my0 + my1) / 2;
    parts.push(box([0, my, (mz0 + mz1) / 2], [60, 80, 10], 'brutalist_sheet', { bevel: 1.8 }));
    /* duvet over the lower two thirds, falling a little over the sides and foot */
    parts.push(box([0, my0 + 26.5, mz1 - 1.6], [62.6, 54.2, 4.4], 'brutalist_duvet', { bevel: 1.9 }));
    parts.push(box([0, my0 + 54.5, mz1 + 0.2], [62.2, 5.5, 2.4], 'brutalist_duvet', { bevel: 1.0 }));   /* the turned-back fold */
    parts.push(box([0, my0 + 9.5, mz1 + 0.7], [63.4, 15, 1.1], 'brutalist_throw', { bevel: 0.5 }));     /* a charcoal throw across the foot */
    [-1, 1].forEach(function (s) {
      parts.push(blob([s * 14.2, my1 - 8.5, mz1 + 3.0], [26, 17, 6.4], 'brutalist_pillow', { e: [0.55, 0.4], rx: 18 }));
    });
    parts.push(blob([0, my1 - 15, mz1 + 3.4], [20, 7.5, 11], 'brutalist_throw', { e: [0.35, 0.3], rx: -20 }));
    add('brutalist_bed_box', { name: 'Bed, queen, low box platform, slim upholstered headboard', w: W, d: L, h: H, shape: 'rect',
      shadow: { k: 0.55, spread: 6 }, parts: parts });
  })();

  /* ------------------------------------------------------------------ nightstand: solid oak block, drawer over an open cubby (20 x 17 x 17) */
  (function () {
    var W = 20, D = 17, H = 17, t = 1.25, hw = W / 2, hd = D / 2, O = 'brutalist_oak', parts = [];
    parts.push(box([0, 0, H - t / 2], [W, D, t], O, { bevel: 0.12 }));                       /* top */
    [-1, 1].forEach(function (s) { parts.push(box([s * (hw - t / 2), 0, (H - t) / 2], [t, D, H - t], O, { bevel: 0.1 })); });
    parts.push(box([0, 0, t / 2 + 0.6], [W - 2 * t, D - 0.6, t], O, { inner: true }));        /* the cubby floor, raised a little above the floor */
    parts.push(box([0, hd - 0.4, (H - t) / 2 + 0.6], [W - 2 * t, 0.8, H - t - 0.6], O, { inner: true }));   /* back */
    var dz0 = 10.6, dz1 = H - t;                                                              /* the drawer */
    parts.push(box([0, 0.3, dz0 - 0.4], [W - 2 * t, D - 1.2, 0.8], O, { inner: true }));
    parts.push(box([0, -hd + 0.55, (dz0 + dz1) / 2], [W - 2 * t - 0.3, 1.1, dz1 - dz0 - 0.3], O, { bevel: 0.08 }));
    parts.push(box([0, -hd + 0.02, dz0 + 0.55], [8, 0.1, 0.5], 'brutalist_shadow', { icon: false }));   /* the finger pull under the front */
    add('brutalist_nightstand_oak', { name: 'Nightstand, solid oak block, drawer over open cubby', w: W, d: D, h: H, shape: 'rect',
      shadow: { k: 0.5, spread: 4 }, parts: parts, tops: [[-hw, hw, -hd, hd, H]] });
  })();

  /* ------------------------------------------------------------------ tall chest: a plain oak block of four deep drawers on a set-back base (30 x 19.5 x 44.5) */
  (function () {
    var W = 30, D = 19.5, H = 44.5, hw = W / 2, hd = D / 2, t = 0.9, bz = 3.25, O = 'brutalist_oak', parts = [];
    parts.push(box([0, 0.4, bz / 2], [W - 3, D - 2.6, bz], 'brutalist_oak_end'));                       /* the base, set back on all sides */
    parts.push(box([0, 0, H - t / 2], [W, D, t], O, { bevel: 0.15 }));                                    /* top */
    [-1, 1].forEach(function (s) { parts.push(box([s * (hw - t / 2), 0, bz + (H - bz - t) / 2], [t, D, H - bz - t], O, { bevel: 0.1 })); });
    parts.push(box([0, 0, bz + t / 2], [W - 2 * t, D, t], O));                                            /* bottom */
    parts.push(box([0, hd - 0.3, bz + (H - bz) / 2], [W - 2 * t, 0.6, H - bz - t], O, { inner: true }));   /* back */
    var z0 = bz + t, z1 = H - t, n = 4, gap = 0.18, fh = (z1 - z0 - gap * (n + 1)) / n;
    for (var i = 0; i < n; i++) {
      var zb = z0 + gap + i * (fh + gap);
      parts.push(box([0, -hd + 0.45, zb + fh / 2 + 0.35], [W - 2 * t - 0.2, 0.9, fh - 0.7], O, { bevel: 0.06 }));   /* the drawer front */
      parts.push(box([0, -hd + 0.75, zb + 0.35], [W - 2 * t - 0.2, 0.3, 0.7], 'brutalist_shadow', { icon: false }));   /* the finger groove under it */
    }
    add('brutalist_chest_oak', { name: 'Chest of drawers, tall, four drawers, solid oak block', w: W, d: D, h: H, shape: 'rect',
      shadow: { k: 0.55, spread: 5 }, parts: parts, tops: [[-hw, hw, -hd, hd, H]] });
  })();

  /* ------------------------------------------------------------------ wardrobe: a plain black-brown block, two slab doors with routed finger grips,
     a hanging rail and a shelf inside, on a low recessed plinth (31.125 x 21.625 x 69.25) */
  (function () {
    var W = 31.125, D = 21.625, H = 69.25, hw = W / 2, hd = D / 2, t = 0.75, pz = 2.75, B = 'brutalist_oak_blk', parts = [];
    parts.push(box([0, 0.6, pz / 2], [W - 1.6, D - 2.4, pz], 'brutalist_shadow'));                         /* the plinth, set back */
    parts.push(box([0, 0.4, H - t / 2], [W, D - 0.8, t], B, { bevel: 0.1 }));                               /* top */
    [-1, 1].forEach(function (s) { parts.push(box([s * (hw - t / 2), 0.4, pz + (H - pz - t) / 2], [t, D - 0.8, H - pz - t], B, { bevel: 0.08 })); });
    parts.push(box([0, 0.4, pz + t / 2], [W - 2 * t, D - 0.8, t], B));                                        /* bottom */
    parts.push(box([0, hd - 0.3, pz + (H - pz) / 2], [W - 2 * t, 0.6, H - pz - t], B, { inner: true }));     /* back */
    parts.push(box([0, 0.3, H - 13.5], [W - 2 * t, D - 1.6, t], B, { inner: true }));                       /* the shelf */
    parts.push(tube([[-hw + t, 0.5, H - 16.5], [hw - t, 0.5, H - 16.5]], 0.5, 'brutalist_socket', { seg: 10, icon: false }));   /* the rail */
    var dw = (W - 0.25) / 2, dh = H - pz - 0.25;
    [-1, 1].forEach(function (s) {
      parts.push(box([s * (dw / 2 + 0.06), -hd + 0.4, pz + 0.12 + dh / 2], [dw - 0.12, 0.75, dh], B, { bevel: 0.08 }));   /* the door */
      parts.push(box([s * 0.55, -hd + 0.0, pz + 0.12 + dh * 0.52], [0.7, 0.06, 14], 'brutalist_shadow', { icon: false }));   /* the routed grip */
    });
    add('brutalist_wardrobe_blk', { name: 'Wardrobe, two doors, plain block, black-brown, hanging rail', w: W, d: D, h: H, shape: 'rect',
      shadow: { k: 0.6, spread: 5 }, parts: parts });
  })();

  /* ------------------------------------------------------------------ dining: round concrete pedestal table (32 diam x 29.5) */
  (function () {
    var R = 16, H = 29.5, K = 'brutalist_conc', parts = [];
    parts.push(lathe(0, 0, [[0, 0], [9.6, 0], [10, 0.4], [10, 1.2], [9.4, 1.6], [7, 1.8], [0, 1.8]], K));
    parts.push(cyl(0, 0, 1.7, H - 2, 7, K));
    parts.push(lathe(0, 0, [[0, H - 2.05], [R - 0.3, H - 2.05], [R, H - 1.75], [R, H - 0.3], [R - 0.3, H], [0, H]], K));
    add('brutalist_dtable_pedestal', { name: 'Dining table, round, cast concrete, cylinder pedestal', w: 2 * R, d: 2 * R, h: H, shape: 'circle',
      shadow: { k: 0.4, spread: 6 }, parts: parts, knee: true, tops: [[-11.3, 11.3, -11.3, 11.3, H]] });
  })();

  /* ------------------------------------------------------------------ dining chair: flat oak slabs on square legs, black oak (20 x 21 x 30) */
  (function () {
    var W = 20, D = 21, H = 30, hw = W / 2, hd = D / 2, L = 1.8, sz = 17.2, st = 1.3, O = 'brutalist_oak_blk', parts = [];
    [[-1, -1], [1, -1]].forEach(function (q) { parts.push(box([q[0] * (hw - L / 2), -hd + L / 2, sz / 2], [L, L, sz], O, { bevel: 0.08 })); });
    [-1, 1].forEach(function (s) { parts.push(box([s * (hw - L / 2), hd - L / 2, H / 2], [L, L, H], O, { bevel: 0.08 })); });   /* rear legs run up to the back */
    parts.push(box([0, -0.2, sz + st / 2], [W, D - 0.4, st], O, { bevel: 0.12 }));          /* seat slab */
    parts.push(box([0, hd - L / 2 + 0.1, H - 4.8], [W - 2 * L + 0.02, 1.25, 9.6], O, { bevel: 0.1 }));   /* back slab between the legs */
    [-1, 1].forEach(function (s) { parts.push(box([s * (hw - L - 0.5), 0, sz - 0.9], [0.9, D - 2 * L, 1.6], O, { icon: false })); });  /* underside supports */
    add('brutalist_dchair_slab', { name: 'Dining chair, solid oak slabs, square legs, black oak', w: W, d: D, h: H, shape: 'rect',
      shadow: { k: 0.4, spread: 4 }, parts: parts, chair: true });
  })();

  /* ------------------------------------------------------------------ table lamp: concrete block base, linen shade (12 diam x 18.5) */
  (function () {
    var parts = [], b = 4.7;
    parts.push(box([0, 0, 9.8 / 2], [b, b, 9.8], 'brutalist_conc', { bevel: 0.2 }));
    parts.push(cyl(0, 0, 9.8, 10.9, 0.55, 'brutalist_socket', { icon: false }));
    parts.push(cyl(0, 0, 10.9, 12.2, 0.75, 'brutalist_glow', { glow: true, icon: false }));
    parts.push(lathe(0, 0, [[5.86, 10.5], [6, 10.5], [6, 18.5], [5.86, 18.5], [5.86, 10.5]], 'brutalist_linen', { seg: 40 }));
    parts.push(lathe(0, 0, [[0, 15.9], [5.8, 15.9]], 'brutalist_glow', { glow: true, icon: false, seg: 32 }));   /* the lit diffuser, seen from below */
    add('brutalist_tlamp_concrete', { name: 'Table lamp, concrete block base, linen shade', w: 12, d: 12, h: 18.5, shape: 'circle',
      shadow: { k: 0.35, spread: 2 }, parts: parts, sits: true });
  })();

  /* ------------------------------------------------------------------ floor lamp: a slim textile tube on a disc foot (54 high, 7 in shade) */
  (function () {
    var parts = [];
    parts.push(lathe(0, 0, [[0, 0], [4.3, 0], [4.5, 0.25], [4.4, 0.7], [1.2, 0.9], [0, 0.9]], 'brutalist_white_mt', { smooth: true }));
    parts.push(cyl(0, 0, 0.9, 4.4, 0.4, 'brutalist_white_mt', { icon: false }));
    parts.push(lathe(0, 0, [[3.42, 4.4], [3.5, 4.4], [3.5, 54], [3.42, 54], [3.42, 4.4]], 'brutalist_paper', { seg: 32 }));
    parts.push(cyl(0, 0, 53.2, 53.5, 3.3, 'brutalist_glow', { glow: true, icon: false }));
    parts.push(cyl(0, 0, 4.4, 4.7, 3.3, 'brutalist_glow', { glow: true, icon: false }));
    add('brutalist_flamp_tube', { name: 'Floor lamp, slim textile tube, disc foot', w: 9, d: 9, h: 54, shape: 'circle',
      shadow: { k: 0.4, spread: 3 }, parts: parts });
  })();

  /* ------------------------------------------------------------------ console: a cast-stone slab on two block legs (55 x 14 x 32.3) */
  (function () {
    var W = 55, D = 14, H = 32.3, top = 3.6, lw = 8.5, M = 'brutalist_hatch', parts = [];
    parts.push(box([0, 0, H - top / 2], [W, D, top], M, { bevel: 1.2 }));
    [-1, 1].forEach(function (s) { parts.push(box([s * (W / 2 - 3.2 - lw / 2), 0, (H - top + 0.6) / 2], [lw, D - 1.2, H - top + 0.6], M, { bevel: 1.2 })); });
    add('brutalist_console_slab', { name: 'Console table, cast stone slab on block legs, crosshatch', w: W, d: D, h: H, shape: 'rect',
      shadow: { k: 0.5, spread: 5 }, parts: parts, tops: [[-W / 2, W / 2, -D / 2, D / 2, H]] });
  })();

  /* ------------------------------------------------------------------ vase: black stoneware, irregular swell (15 high) */
  (function () {
    var parts = [];
    var v = lathe(0, 0, [[0, 0], [3.0, 0], [3.9, 1.0], [4.45, 3.4], [4.5, 6.2], [4.05, 9.4], [3.1, 11.9], [2.3, 13.6], [2.15, 14.6], [2.45, 15], [2.1, 15], [1.8, 14.3], [0, 14.3]], 'brutalist_stoneware', { smooth: true, seg: 28 });
    parts.push(v);
    parts.push(blob([1.1, -0.6, 6.6], [8.2, 7.6, 9.4], 'brutalist_stoneware', { e: [0.7, 0.8] }));   /* the lopsided bulge of the hand-thrown body */
    add('brutalist_vase_black', { name: 'Vase, large, black stoneware, irregular', w: 9, d: 9, h: 15, shape: 'circle',
      shadow: { k: 0.3, spread: 2 }, parts: parts, flat: true, decor: true, sits: true });
  })();

  /* ------------------------------------------------------------------ painting: grey and black gestural canvas, 30 x 40, hung portrait */
  var ART = { w: 30, h: 40, d: 1.5 };
  add('brutalist_art_mono', { name: 'Canvas, gestural, grey and black, 30 x 40', w: ART.w, d: ART.d, h: ART.h, shape: 'rect',
    shadow: { k: 0, spread: 1 }, flat: true, decor: true,
    parts: [box([0, 0.05, ART.h / 2], [ART.w, ART.d - 0.1, ART.h], 'brutalist_canvas', { bevel: 0.15 }),
            box([0, -ART.d / 2 + 0.03, ART.h / 2], [ART.w - 0.3, 0.06, ART.h - 0.3], 'brutalist_art', { icon: false })] });

  /* ------------------------------------------------------------------ a smaller framed canvas, black line work on white, 24 x 18, hung landscape
     (for the side walls, which stand plumb only to about 61 in before they curve into the vault) */
  var LN = { w: 24, h: 18, d: 1.4, f: 0.55 };
  (function () {
    var parts = [], W = LN.w, H = LN.h, D = LN.d, f = LN.f, fr = 'brutalist_frame';
    parts.push(box([0, 0.25, H / 2], [W - 2 * f - 0.5, D - 0.5, H - 2 * f - 0.5], 'brutalist_canvas'));        /* the stretched canvas */
    parts.push(box([0, -D / 2 + 0.33, H / 2], [W - 2 * f - 0.6, 0.06, H - 2 * f - 0.6], 'brutalist_art_ln', { icon: false }));
    [-1, 1].forEach(function (s) {                                                                          /* a slim floater frame */
      parts.push(box([s * (W / 2 - f / 2), 0, H / 2], [f, D, H], fr, { bevel: 0.08 }));
      parts.push(box([0, 0, H / 2 + s * (H / 2 - f / 2)], [W - 2 * f + 0.02, D, f], fr, { bevel: 0.08 }));
    });
    add('brutalist_art_line', { name: 'Canvas, framed, black line work on white, 24 x 18', w: W, d: D, h: H, shape: 'rect',
      shadow: { k: 0, spread: 1 }, flat: true, decor: true, parts: parts });
  })();

  /* ------------------------------------------------------------------ rug: handwoven undyed wool, 63 x 91, 1 in thick */
  add('brutalist_rug_wool', { name: 'Rug, handwoven undyed wool, thick, 63 x 91', w: 63, d: 91, h: 1, shape: 'rect',
    shadow: { k: 0, spread: 1 }, flat: true, parts: [box([0, 0, 0.5], [63, 91, 1], 'brutalist_wool', { bevel: 0.45 })] });

  /* ------------------------------------------------------------------ olive tree in a round concrete planter (16 diam x 16; about 66 in all) */
  (function () {
    var parts = [], r = rnd(20261212), i, k;
    parts.push(lathe(0, 0, [[0, 0], [7.6, 0], [8, 0.4], [8, 15.6], [7.7, 16], [7.0, 16], [7.0, 15.2], [0, 15.2]], 'brutalist_conc_dk', { seg: 40 }));
    parts.push(cyl(0, 0, 14.6, 14.9, 6.95, 'brutalist_soil', { icon: false }));
    /* a slender, slightly crooked stem that forks into three */
    var stem = [[0, 0, 14.6], [0.6, -0.3, 24], [-0.4, 0.4, 33], [0.3, 0.2, 40]];
    parts.push(tube(stem, 0.75, 'brutalist_bark', { seg: 8, icon: false }));
    var tips = [[-6.5, 2.0, 55], [5.8, -3.2, 57], [0.8, 5.2, 61]];
    tips.forEach(function (t) { parts.push(tube([[0.3, 0.2, 40], [t[0] * 0.45, t[1] * 0.45, 46], t], 0.42, 'brutalist_bark', { seg: 6, icon: false })); });
    /* the crown: loose clusters of narrow silver-green leaves */
    var heads = [[-6.5, 2.0, 55, 6], [5.8, -3.2, 57, 6.4], [0.8, 5.2, 61, 5.6], [-2.5, -4.5, 50, 4.8], [3.5, 3.5, 49, 4.6], [-1, 0, 63.5, 4]];
    heads.forEach(function (h, j) {
      for (k = 0; k < 56; k++) {
        var a = r() * Math.PI * 2, e = (r() - 0.35) * 1.4, rad = h[3] * (0.35 + 0.65 * Math.sqrt(r()));
        var x = h[0] + Math.cos(a) * rad, y = h[1] + Math.sin(a) * rad, z = h[2] + e * h[3] * 0.55;
        if (Math.hypot(x, y) > 10.6) { var f = 10.6 / Math.hypot(x, y); x *= f; y *= f; }
        parts.push(ball([x, y, Math.min(65.6, z)], [2.1, 0.5, 0.18], (k + j) % 3 ? 'brutalist_leaf' : 'brutalist_leaf_lt',
          { seg: 6, lat: 3, rz: r() * 180, rx: (r() - 0.5) * 70, icon: false }));
      }
    });
    add('brutalist_plant_olive', { name: 'Olive tree, faux, in a round concrete planter', w: 16, d: 16, h: 66, shape: 'circle',
      shadow: { k: 0.5, spread: 5 }, parts: parts, solids: [[-8, 8, -8, 8, 0, 16]] });
  })();

  /* ------------------------------------------------------------------ surface pictures */
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function speckle(g, w, h, seed, n, cols, rmin, rmax) {
    var R = rnd(seed), i;
    for (i = 0; i < n; i++) {
      g.fillStyle = cols[(R() * cols.length) | 0];
      var x = R() * w, y = R() * h, rr = rmin + R() * (rmax - rmin);
      g.beginPath(); g.ellipse(x, y, rr, rr * (0.6 + R() * 0.6), R() * Math.PI, 0, Math.PI * 2); g.fill();
      /* wrap at the edges, so the tile repeats without a seam */
      if (x < rmax || x > w - rmax || y < rmax || y > h - rmax) {
        [[w, 0], [-w, 0], [0, h], [0, -h]].forEach(function (o) { g.beginPath(); g.ellipse(x + o[0], y + o[1], rr, rr * 0.8, 0, 0, Math.PI * 2); g.fill(); });
      }
    }
  }
  function clouds(g, w, h, seed, n, light, dark, a0, a1, s0, s1) {
    var R = rnd(seed), i, k;
    for (i = 0; i < n; i++) {
      var x = R() * w, y = R() * h, rad = (s0 + R() * (s1 - s0)) * w, a = a0 + R() * (a1 - a0), col = R() > 0.5 ? light : dark;
      for (k = 0; k < 5; k++) {
        var ox = k === 0 ? 0 : k === 1 ? w : k === 2 ? -w : 0, oy = k === 3 ? h : k === 4 ? -h : 0;
        var gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        gr.addColorStop(0, 'rgba(' + col + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + col + ',0)');
        g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
      }
    }
  }
  /* honed travertine: warm sand with soft horizontal bands and small open pits */
  function drawTrav() {
    var S = 512, cv = canvas(S, S), g = cv.getContext('2d'), R = rnd(77), i;
    if (!g) return null;
    g.fillStyle = '#d6c8b0'; g.fillRect(0, 0, S, S);
    for (i = 0; i < 26; i++) {                                         /* the bedding: bands across v (the height of a side) */
      var y = R() * S, th = 4 + R() * 26, a = 0.05 + R() * 0.12;
      g.fillStyle = R() > 0.45 ? 'rgba(244,236,220,' + a + ')' : 'rgba(150,128,96,' + a + ')';
      g.beginPath(); g.moveTo(0, y);
      for (var x = 0; x <= S; x += 32) g.lineTo(x, y + Math.sin(x / S * Math.PI * 2 + i) * 3);
      g.lineTo(S, y + th); for (x = S; x >= 0; x -= 32) g.lineTo(x, y + th + Math.sin(x / S * Math.PI * 2 + i * 1.7) * 3);
      g.closePath(); g.fill();
    }
    clouds(g, S, S, 31, 40, '250,244,232', '140,118,88', 0.04, 0.09, 0.05, 0.16);
    speckle(g, S, S, 9, 520, ['rgba(120,98,70,.55)', 'rgba(150,126,94,.45)', 'rgba(96,78,58,.5)'], 0.6, 2.6);
    for (i = 0; i < 70; i++) {                                         /* the pits run along the bedding */
      g.fillStyle = 'rgba(112,92,66,' + (0.35 + R() * 0.3) + ')';
      g.beginPath(); g.ellipse(R() * S, R() * S, 2 + R() * 7, 0.8 + R() * 1.6, (R() - 0.5) * 0.15, 0, Math.PI * 2); g.fill();
    }
    return cv;
  }
  /* cast concrete: cool grey mottle, fine grain and pinholes; `dark` for the granite-grey planter */
  function drawConc(dark) {
    var S = 512, cv = canvas(S, S), g = cv.getContext('2d');
    if (!g) return null;
    g.fillStyle = dark ? '#77756f' : '#a8a59e'; g.fillRect(0, 0, S, S);
    clouds(g, S, S, dark ? 5 : 3, 60, '220,218,212', '70,68,64', 0.05, 0.11, 0.04, 0.2);
    speckle(g, S, S, dark ? 41 : 13, 2600, ['rgba(255,255,255,.12)', 'rgba(40,40,38,.14)', 'rgba(120,118,112,.2)'], 0.4, 1.1);
    speckle(g, S, S, dark ? 43 : 17, 160, ['rgba(38,37,35,.55)', 'rgba(60,58,54,.5)'], 0.6, 1.8);   /* pinholes */
    return cv;
  }
  /* cast stone with a fine pressed crosshatch, warm stone */
  function drawHatch() {
    var S = 512, cv = canvas(S, S), g = cv.getContext('2d'), i, p = S / 16;
    if (!g) return null;
    g.fillStyle = '#cbbda4'; g.fillRect(0, 0, S, S);
    clouds(g, S, S, 23, 36, '246,238,222', '140,120,92', 0.05, 0.1, 0.06, 0.18);
    g.lineWidth = 2.2;
    for (i = -16; i <= 32; i++) {
      g.strokeStyle = 'rgba(120,102,76,.30)';
      g.beginPath(); g.moveTo(i * p, 0); g.lineTo(i * p - S, S); g.stroke();
      g.beginPath(); g.moveTo(i * p, 0); g.lineTo(i * p + S, S); g.stroke();
      g.strokeStyle = 'rgba(250,244,230,.22)';
      g.beginPath(); g.moveTo(i * p + 2, 0); g.lineTo(i * p + 2 - S, S); g.stroke();
      g.beginPath(); g.moveTo(i * p + 2, 0); g.lineTo(i * p + 2 + S, S); g.stroke();
    }
    speckle(g, S, S, 29, 700, ['rgba(110,92,68,.35)', 'rgba(255,250,240,.2)'], 0.5, 1.4);
    return cv;
  }
  /* small loops of yarn, close together: bouclé (cream), chenille (stone grey), the rug's coarse wool */
  function drawLoops(seed, base, hi, lo, n, r0, r1) {
    var S = 256, cv = canvas(S, S), g = cv.getContext('2d'), R = rnd(seed), i;
    if (!g) return null;
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    for (i = 0; i < n; i++) {
      var x = R() * S, y = R() * S, rr = r0 + R() * (r1 - r0), light = R() > 0.5;
      g.strokeStyle = light ? hi : lo; g.lineWidth = rr * 0.55;
      [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]].forEach(function (o) { g.beginPath(); g.arc(x + o[0], y + o[1], rr, 0, Math.PI * 2); g.stroke(); });
    }
    return cv;
  }
  function drawWool() {
    var S = 512, cv = canvas(S, S), g = cv.getContext('2d'), R = rnd(88), i, j;
    if (!g) return null;
    g.fillStyle = '#e8e2d5'; g.fillRect(0, 0, S, S);
    var row = S / 32;                                                   /* thick handwoven rows (a coarse weft) */
    for (j = 0; j < 32; j++) for (i = 0; i < 64; i++) {
      var x = i * S / 64 + (j % 2) * S / 128, y = j * row, sh = 0.85 + R() * 0.3;
      g.fillStyle = 'rgba(' + Math.round(226 * sh) + ',' + Math.round(218 * sh) + ',' + Math.round(202 * sh) + ',0.9)';
      g.beginPath(); g.ellipse(x + S / 128, y + row / 2, S / 128 + 0.6, row / 2 + 0.4, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(150,136,112,.25)'; g.lineWidth = 1; g.stroke();
    }
    clouds(g, S, S, 61, 24, '255,252,244', '160,146,120', 0.04, 0.08, 0.1, 0.3);
    return cv;
  }
  /* the painting: a cool grey field, washes of warm grey and two gestural black strokes */
  function drawArt() {
    var W = 600, H = 800, cv = canvas(W, H), g = cv.getContext('2d'), R = rnd(4242), i;
    if (!g) return null;
    g.fillStyle = '#d7d5cf'; g.fillRect(0, 0, W, H);
    clouds(g, W, H, 7, 30, '238,236,230', '120,118,112', 0.08, 0.16, 0.12, 0.4);
    g.fillStyle = 'rgba(150,146,138,.55)';                                /* a broad grey wash, top left */
    g.beginPath(); g.moveTo(40, 90); g.bezierCurveTo(260, 40, 430, 120, 520, 260); g.bezierCurveTo(420, 330, 230, 300, 60, 380); g.closePath(); g.fill();
    g.fillStyle = 'rgba(90,88,84,.35)';
    g.beginPath(); g.moveTo(330, 470); g.bezierCurveTo(470, 450, 560, 560, 540, 720); g.bezierCurveTo(430, 760, 300, 700, 280, 600); g.closePath(); g.fill();
    g.lineCap = 'round'; g.lineJoin = 'round';
    function stroke(pts, w0, col) {                                       /* a dry brush: many thin lines along one path */
      for (var k = 0; k < 26; k++) {
        var sh = (k / 25 - 0.5) * w0;
        g.strokeStyle = col.replace('A', (0.12 + R() * 0.25).toFixed(2)); g.lineWidth = 1.5 + R() * 3.5;
        g.beginPath(); g.moveTo(pts[0][0] + sh, pts[0][1] + sh * 0.3);
        g.bezierCurveTo(pts[1][0] + sh, pts[1][1] + sh * 0.3, pts[2][0] + sh, pts[2][1] - sh * 0.2, pts[3][0] + sh * 0.8, pts[3][1]);
        g.stroke();
      }
    }
    stroke([[110, 640], [140, 380], [380, 210], [500, 470]], 70, 'rgba(22,21,20,A)');
    stroke([[90, 250], [250, 300], [300, 560], [470, 690]], 26, 'rgba(30,29,28,A)');
    g.fillStyle = 'rgba(245,244,240,.8)';
    g.fillRect(380, 120, 120, 14);
    for (i = 0; i < 900; i++) { g.fillStyle = R() > 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)'; g.fillRect(R() * W, R() * H, 2, 2); }
    return cv;
  }

  /* the smaller canvas: a white ground, a few sweeping black lines and one solid black and one grey shape */
  function drawLine() {
    var W = 720, H = 540, cv = canvas(W, H), g = cv.getContext('2d'), R = rnd(1812), i;
    if (!g) return null;
    g.fillStyle = '#f2f1ed'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#7b7873';
    g.beginPath(); g.ellipse(470, 300, 120, 128, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#181716';
    g.beginPath(); g.moveTo(110, 430); g.bezierCurveTo(120, 300, 210, 210, 300, 230); g.bezierCurveTo(360, 245, 350, 360, 300, 430); g.closePath(); g.fill();
    g.strokeStyle = '#141413'; g.lineCap = 'round';
    g.lineWidth = 7; g.beginPath(); g.moveTo(60, 120); g.bezierCurveTo(260, 40, 420, 210, 660, 110); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.moveTo(380, 470); g.bezierCurveTo(470, 400, 560, 470, 650, 400); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.arc(560, 170, 34, 0.3, Math.PI * 1.7); g.stroke();
    for (i = 0; i < 500; i++) { g.fillStyle = R() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.04)'; g.fillRect(R() * W, R() * H, 2, 2); }
    return cv;
  }

  var TEX = ['brutalist_tx_artln', 'brutalist_tx_trav', 'brutalist_tx_conc', 'brutalist_tx_concdk', 'brutalist_tx_hatch', 'brutalist_tx_boucle', 'brutalist_tx_weave', 'brutalist_tx_wool', 'brutalist_tx_art'];
  function textures(world, K) {
    if (!world || !world.tex || !K || !K.CanvasTex) return;
    var like = world.tex.lvp || world.tex.walnut || null;
    function put(name, draw, tile, clamp, sh) {
      if (world.tex[name]) return;
      var cv = draw(); if (!cv) return;
      var t = new K.CanvasTex(cv);
      if (like) t.colorSpace = like.colorSpace;
      t.wrapS = t.wrapT = clamp ? 1001 : 1000;                        /* clamped or repeating */
      t.anisotropy = world.maxAniso || 1;
      t.repeat.set(1 / tile[0], 1 / tile[1]);
      if (sh) t.offset.set(sh[0], sh[1]);
      t.needsUpdate = true;
      world.tex[name] = t;
    }
    put('brutalist_tx_trav', drawTrav, [30, 30]);
    put('brutalist_tx_conc', function () { return drawConc(false); }, [34, 34]);
    put('brutalist_tx_concdk', function () { return drawConc(true); }, [30, 30]);
    put('brutalist_tx_hatch', drawHatch, [14, 14]);
    put('brutalist_tx_boucle', function () { return drawLoops(5, '#ddd6c9', 'rgba(246,242,234,.75)', 'rgba(170,160,144,.55)', 1500, 2.2, 4.4); }, [5, 5]);
    put('brutalist_tx_weave', function () { return drawLoops(6, '#8f8b84', 'rgba(176,172,164,.55)', 'rgba(92,89,84,.55)', 2200, 1.2, 2.4); }, [3.5, 3.5]);
    put('brutalist_tx_wool', drawWool, [16, 16]);
    /* the painting's face is a wall face of the piece: u = x + y (y = the face, -d/2 + 0.03), v = z */
    var yf = -ART.d / 2 + 0.03;
    put('brutalist_tx_art', drawArt, [ART.w, ART.h], true, [0.5 - yf / ART.w, 0]);
    var lw = LN.w - 2 * LN.f - 0.6, lh = LN.h - 2 * LN.f - 0.6, yl = -LN.d / 2 + 0.33 - 0.03, z0 = (LN.h - lh) / 2;
    put('brutalist_tx_artln', drawLine, [lw, lh], true, [0.5 - yl / lw, -z0 / lh]);
  }
  function release(world) {
    TEX.forEach(function (k) { if (world && world.tex && world.tex[k]) { world.tex[k].dispose(); delete world.tex[k]; } });
  }
  window.SSStyleHooks = window.SSStyleHooks || {};
  window.SSStyleHooks.brutalist = { textures: textures, release: release };
})();
