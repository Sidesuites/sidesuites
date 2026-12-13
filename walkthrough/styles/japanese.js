/* Sidesuites walkthrough: the Japanese interior style (?style=japanese).
   A calm, low-to-the-floor room: light oak, ash and spruce with dark walnut accents, natural linen and jute, paper
   lanterns, a low platform bed, a low table with floor cushions, a bonsai and a flower vase. Each piece is modelled at
   the width, depth and height its seller lists, so it reads as the real piece would in the rooms.

   How it plugs in (as decor.js does): it adds its pieces and materials to the catalog's own tables (SSCatalog.ITEMS /
   MATS), every id prefixed "japanese_"; the catalog's buildMesh() builds them from their parts. The two pictures (the
   three-panel landscape and the hanging scroll) are drawn here on canvases, with no image files, and handed to the
   engine's texture table through window.SSStyleHooks.japanese.textures(world, K), which furn.js calls beside the
   décor's own. furn.js maps a wall face as u = x + y, v = z in the piece's own inches, so each texture carries the scale
   and offset that fit it to its face.
   Units: inches, in the piece's own frame (x across, y front (-) to back (+), z up from its underside). */
(function () {
  'use strict';
  var C = window.SSCatalog;
  /* register once on the catalog this page has now (a catalog loaded again gets the style again) */
  if (!C || C.ITEMS.japanese_loveseat) return;

  /* ------------------------------------------------------------------ part helpers (the catalog's own part shapes) */
  function opt(p, o) { if (o) for (var k in o) p[k] = o[k]; return p; }
  function box(c, s, mat, o) { return opt({ t: 'box', c: c, s: s, mat: mat }, o); }
  function lathe(x, y, profile, mat, o) { return opt({ t: 'lathe', x: x, y: y, profile: profile, mat: mat }, o); }
  function cyl(x, y, z0, z1, r, mat, o) { return lathe(x, y, [[0, z0], [r, z0], [r, z1], [0, z1]], mat, o); }
  function leg(b, t, rb, rt, mat) { return { t: 'leg', b: b, tp: t, rb: rb, rt: rt, mat: mat }; }
  function tube(pts, r, mat, o) { return opt({ t: 'tube', pts: pts, r: r, mat: mat }, o); }
  function ball(c, r, mat, o) { return opt({ t: 'ball', c: c, r: typeof r === 'number' ? [r, r, r] : r, mat: mat }, o); }
  function blob(c, s, mat, o) { return opt({ t: 'blob', c: c, s: s, mat: mat }, o); }
  var NI = { icon: false };

  /* ------------------------------------------------------------------ materials */
  var MATS = {
    japanese_oak: { color: '#c9a77c', rough: 0.6, metal: 0, env: 0.12, wood: 1 },          /* light oak veneer */
    japanese_oak_lt: { color: '#c4a274', rough: 0.6, metal: 0, env: 0.12, wood: 1 },       /* the dining set's paler oak */
    japanese_rubberwood: { color: '#c79d6a', rough: 0.58, metal: 0, env: 0.12, wood: 1 },
    japanese_acacia: { color: '#a8784c', rough: 0.55, metal: 0, env: 0.14, wood: 1 },      /* the low table */
    japanese_spruce: { color: '#dcc49b', rough: 0.65, metal: 0, env: 0.1, wood: 1 },       /* the lantern's frame */
    japanese_walnut: { color: '#5b3e2c', rough: 0.55, metal: 0, env: 0.14, wood: 1 },      /* dark accents */
    japanese_shadow: { color: '#2a231d', rough: 0.9, metal: 0, env: 0 },                   /* recesses, gaps, plinths */
    japanese_chenille: { color: '#e4dac7', rough: 0.95, metal: 0, env: 0.03, fabric: 1 },
    japanese_beige: { color: '#d9ccb4', rough: 0.95, metal: 0, env: 0.03, fabric: 1 },     /* the chair seats */
    japanese_canvas: { color: '#d4c4a2', rough: 0.95, metal: 0, env: 0.03, fabric: 1 },    /* the floor cushions */
    japanese_canvas_dk: { color: '#9d8b6a', rough: 0.95, metal: 0, env: 0.02, fabric: 1 },
    japanese_linen_white: { color: '#efeadf', rough: 0.95, metal: 0, env: 0.03, fabric: 1 },
    japanese_linen_oat: { color: '#d8cbb2', rough: 0.95, metal: 0, env: 0.03, fabric: 1 },
    japanese_indigo: { color: '#2e3b55', rough: 0.95, metal: 0, env: 0.02, fabric: 1 },    /* the indigo runner on the bed */
    japanese_rattan: { color: '#c9a56b', rough: 0.7, metal: 0, env: 0.08, cane: 1 },       /* the sofa's woven side panels */
    japanese_paper: { color: '#efe6d3', rough: 0.9, metal: 0, env: 0.02 },
    japanese_paper_glow: { color: '#fff1d8', rough: 0.6, metal: 0, env: 0, kind: 'glow' },
    japanese_wire: { color: '#f1f0ec', rough: 0.45, metal: 0.1, env: 0.3 },
    japanese_glaze_green: { color: '#6f7d56', rough: 0.3, metal: 0, env: 0.35 },
    japanese_glaze_white: { color: '#ebe5d8', rough: 0.35, metal: 0, env: 0.3 },
    japanese_glaze_dark: { color: '#3a332f', rough: 0.35, metal: 0, env: 0.3 },
    japanese_moss: { color: '#5d6b39', rough: 0.95, metal: 0, env: 0 },
    japanese_leaf: { color: '#44583a', rough: 0.85, metal: 0, env: 0.02 },
    japanese_leaf_lt: { color: '#5a7046', rough: 0.85, metal: 0, env: 0.02 },
    japanese_bark: { color: '#5a4636', rough: 0.9, metal: 0, env: 0 },
    japanese_branch: { color: '#4a392c', rough: 0.85, metal: 0, env: 0 },
    japanese_blossom: { color: '#f2e1df', rough: 0.8, metal: 0, env: 0.03 },
    japanese_jute: { color: '#b99b6c', rough: 0.98, metal: 0, env: 0 },
    japanese_jute_dk: { color: '#ae9063', rough: 0.98, metal: 0, env: 0 },
    japanese_jute_lt: { color: '#c1a475', rough: 0.98, metal: 0, env: 0 },
    japanese_cord: { color: '#3b3a2e', rough: 0.9, metal: 0, env: 0 },
    japanese_art_1: { color: '#f3efe8', rough: 0.92, metal: 0, env: 0, map: 'japanese_art_1' },
    japanese_art_2: { color: '#f3efe8', rough: 0.92, metal: 0, env: 0, map: 'japanese_art_2' },
    japanese_art_3: { color: '#f3efe8', rough: 0.92, metal: 0, env: 0, map: 'japanese_art_3' },
    japanese_scroll: { color: '#f3efe8', rough: 0.92, metal: 0, env: 0, map: 'japanese_scroll' },
    japanese_ink: { color: '#f3efe8', rough: 0.92, metal: 0, env: 0, map: 'japanese_ink' },
    japanese_frame_black: { color: '#1d1b1a', rough: 0.5, metal: 0, env: 0.2 }
  };
  for (var mk in MATS) C.MATS[mk] = MATS[mk];

  var ITEMS = {};

  /* ------------------------------------------------------------------ loveseat: 70.9 W x 31.5 D x 32.3 H, seat 17.7 H.
     A rubberwood frame on four round tapered legs (7.5 in), curved wooden arms with a woven rattan side panel, loose
     seat and back cushions in an oatmeal chenille */
  (function () {
    var W = 70.9, D = 31.5, H = 32.3, hw = W / 2, hd = D / 2, LZ = 7.5, ZS = 17.7, aw = 4, P = [], wd = 'japanese_rubberwood', fb = 'japanese_chenille';
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { P.push(leg([q[0] * (hw - 2.2), q[1] * (hd - 2.4), 0], [q[0] * (hw - 2.2), q[1] * (hd - 2.4), LZ], 0.6, 0.85, wd)); });
    P.push(box([0, 0, LZ + 1.25], [W - 1.2, D - 1.2, 2.5], wd, { bevel: 0.3 }));                         /* the seat frame, 7.5 to 10 in */
    [-1, 1].forEach(function (s) {
      var x = s * (hw - aw / 2);
      P.push(box([x, -hd + 1.3, LZ + 2.5 + 6.6], [aw - 0.4, 2.2, 13.2], wd, { bevel: 0.35 }));          /* the front post */
      P.push(box([x, hd - 1.4, LZ + 2.5 + 9.6], [aw - 0.4, 2.4, 19.2], wd, { bevel: 0.35 }));           /* the back post */
      P.push(tube([[x, -hd + 1.3, 23.4], [x, -hd + 3.5, 24.6], [x, -5, 25.2], [x, 4, 26.2], [x, hd - 4, 28.0], [x, hd - 1.4, 29.6]], 1.15, wd, { fillet: 3, icon: false }));   /* the curved arm rail */
      P.push(box([x, 0, 17.0], [0.6, D - 6.0, 12.4], 'japanese_rattan', NI));                         /* the woven side panel */
      P.push(box([x, 0, 11.3], [aw - 0.8, D - 4.6, 1.2], wd, NI));                                    /* its lower rail */
    });
    var sw = (W - 2 * aw) / 2;
    [-1, 1].forEach(function (s) {
      P.push(blob([s * sw / 2, -1.6, (LZ + 2.5 + ZS) / 2], [sw - 0.3, D - 7.2, ZS - LZ - 2.5], fb, { e: [0.22, 0.3] }));
      P.push(blob([s * sw / 2, hd - 5.0, 24.6], [sw - 0.5, 6.4, 15.2], fb, { e: [0.3, 0.38], rx: -9 }));
    });
    P.push(box([0, hd - 1.3, 20.6], [W - 2 * aw, 2.2, 21.2], fb, { bevel: 0.8, icon: false }));          /* the upholstered back */
    ITEMS.japanese_loveseat = { label: 'Loveseat', name: 'Wood-frame loveseat with rattan sides', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.5, spread: 6 }, parts: P };
  })();

  /* ------------------------------------------------------------------ low tables (chabudai): solid wood top on a
     crossed base at each end, joined by a stretcher. 47.2 x 23.6 x 13.8 and 39.4 x 19.7 x 13.8 */
  function lowTable(id, L, Wd, H, name) {
    var P = [], hl = L / 2, hd = Wd / 2, tt = 1.2, wd = 'japanese_acacia', zb = H - tt, ex = hl - 6;
    P.push(box([0, 0, H - tt / 2], [L, Wd, tt], wd, { bevel: 0.18 }));
    [-1, 1].forEach(function (s) {
      var x = s * ex, dy = 2 * (hd - 3.2), dz = zb - 1.9, len = Math.sqrt(dy * dy + dz * dz), a = Math.atan2(dz, dy) * 180 / Math.PI;
      P.push(box([x, 0, zb / 2 + 0.2], [1.3, len, 1.5], wd, { rx: a, icon: false }));
      P.push(box([x, 0, zb / 2 + 0.2], [1.3, len, 1.5], wd, { rx: -a, icon: false }));
      P.push(box([x, 0, 0.55], [1.7, Wd - 4.0, 1.1], wd, NI));                                        /* the foot */
      P.push(box([x, 0, zb - 0.55], [1.7, Wd - 4.0, 1.1], wd, NI));                                   /* the cleat under the top */
    });
    P.push(box([0, 0, zb / 2 + 0.2], [2 * ex - 1.3, 1.1, 1.5], wd, NI));                              /* the stretcher */
    ITEMS[id] = { label: 'Low table', name: name, w: L, d: Wd, h: H, shape: 'rect', shadow: { k: 0.35, spread: 5 }, parts: P, tops: [[-hl, hl, -hd, hd, H]] };
  }
  lowTable('japanese_low_table', 47.2, 23.6, 13.8, 'Low wood table, large');
  lowTable('japanese_low_table_sm', 39.4, 19.7, 13.8, 'Low wood table, small');

  /* ------------------------------------------------------------------ floor cushion (zabuton): 27 x 30 x 2, cotton canvas, tufted */
  (function () {
    var P = [];
    P.push(blob([0, 0, 1.0], [27, 30, 2.0], 'japanese_canvas', { e: [0.18, 0.16] }));
    P.push(ball([0, 0, 1.95], [0.7, 0.7, 0.22], 'japanese_canvas_dk', { seg: 10, lat: 5, icon: false }));
    ITEMS.japanese_zabuton = { label: 'Floor cushion', name: 'Floor cushion', w: 27, d: 30, h: 2, shape: 'rect', shadow: { k: 0.3, spread: 3 }, parts: P };
  })();

  /* ------------------------------------------------------------------ dining table, extendable, closed: 31.5 x 27.5 x 29.5, oak veneer */
  (function () {
    var W = 31.5, D = 27.5, H = 29.5, hw = W / 2, hd = D / 2, tt = 1.4, P = [], wd = 'japanese_oak_lt';
    P.push(box([0, 0, H - tt / 2], [W, D, tt], wd, { bevel: 0.12 }));
    P.push(box([0, 0, H + 0.004], [0.08, D - 0.3, 0.01], 'japanese_shadow', NI));                     /* the seam of the extension */
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { P.push(box([q[0] * (hw - 1.3), q[1] * (hd - 1.3), (H - tt) / 2], [1.9, 1.9, H - tt], wd, { bevel: 0.1, icon: false })); });
    P.push(box([0, -hd + 1.7, H - tt - 1.6], [W - 4.6, 0.8, 3.2], wd, NI));
    P.push(box([0, hd - 1.7, H - tt - 1.6], [W - 4.6, 0.8, 3.2], wd, NI));
    P.push(box([-hw + 1.7, 0, H - tt - 1.6], [0.8, D - 4.6, 3.2], wd, NI));
    P.push(box([hw - 1.7, 0, H - tt - 1.6], [0.8, D - 4.6, 3.2], wd, NI));
    ITEMS.japanese_dining_table = { label: 'Dining table', name: 'Oak dining table, extendable', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.35, spread: 6 }, parts: P, tops: [[-hw, hw, -hd, hd, H]], knee: [0] };
  })();

  /* ------------------------------------------------------------------ dining chair: 16.5 W x 18.875 D x 34.625 H,
     oak-effect frame, upholstered seat in light beige, a wide curved top rail */
  (function () {
    var W = 16.5, D = 18.875, H = 34.625, hw = W / 2, hd = D / 2, P = [], wd = 'japanese_oak_lt', zs = 17.6;
    [-1, 1].forEach(function (s) {
      var x = s * (hw - 0.8);
      P.push(box([x, -hd + 0.85, zs / 2], [1.4, 1.4, zs], wd, { bevel: 0.08, icon: false }));
      P.push(tube([[x, hd - 2.4, 0], [x, hd - 2.3, zs], [x, hd - 0.75, H - 0.7]], 0.7, wd, { fillet: 2, icon: false }));
      P.push(box([x, 0, 6.5], [0.7, D - 4.0, 0.9], wd, NI));                                           /* the side stretcher */
    });
    P.push(box([0, -0.4, zs - 1.0], [W - 1.4, D - 3.4, 2.0], wd, { bevel: 0.15 }));                  /* the seat frame */
    P.push(blob([0, -0.6, zs + 0.9], [W - 0.9, D - 2.6, 2.2], 'japanese_beige', { e: [0.25, 0.3] }));
    P.push(box([0, hd - 0.85, H - 3.3], [W - 1.2, 0.9, 5.4], wd, { rx: -7, bevel: 0.25 }));         /* the curved top rail */
    P.push(box([0, hd - 1.35, 24.6], [W - 1.6, 0.6, 1.4], wd, { rx: -7, icon: false }));
    ITEMS.japanese_dining_chair = { label: 'Dining chair', name: 'Oak dining chair, upholstered seat', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.4, spread: 5 }, parts: P, chair: true };
  })();

  /* ------------------------------------------------------------------ low platform bed, queen: frame 65.25 W x 85.5 L x
     9.25 H (deck 6.5 in, the mattress set 2 in down into the frame, 15 slats), on a recessed plinth; shown made up with a
     7 in mattress, linen bedding, two pillows and an indigo runner (19.3 in to the top of the pillows) */
  (function () {
    var W = 65.25, L = 85.5, FH = 9.25, hw = W / 2, hl = L / 2, P = [], wd = 'japanese_oak', deck = FH - 2, i;
    P.push(box([0, 0, 1.5], [W - 9, L - 9, 3.0], 'japanese_shadow', NI));                             /* the recessed plinth */
    P.push(box([0, hl - 0.75, (3 + FH) / 2], [W, 1.5, FH - 3], wd, { bevel: 0.2 }));
    P.push(box([0, -hl + 0.75, (3 + FH) / 2], [W, 1.5, FH - 3], wd, { bevel: 0.2 }));
    P.push(box([hw - 0.75, 0, (3 + FH) / 2], [1.5, L - 3, FH - 3], wd, { bevel: 0.2 }));
    P.push(box([-hw + 0.75, 0, (3 + FH) / 2], [1.5, L - 3, FH - 3], wd, { bevel: 0.2 }));
    P.push(box([0, 0, (3 + deck - 0.4) / 2], [2, L - 3, deck - 0.4 - 3], wd, NI));                    /* the centre rail */
    for (i = 0; i < 15; i++) P.push(box([0, -hl + 3.2 + i * (L - 6.4) / 14, deck - 0.2], [W - 3, 3.0, 0.4], wd, NI));
    var mz = deck, mt = mz + 7;                                                                        /* the mattress, 60 x 80 x 7 */
    P.push(box([0, 0, mz + 3.5], [60, 80, 7], 'japanese_linen_white', { bevel: 1.1 }));
    P.push(box([0, -9.5, mt + 0.7], [61.6, 61, 1.4], 'japanese_linen_oat', { bevel: 0.65 }));         /* the duvet */
    [-1, 1].forEach(function (s) { P.push(box([s * 30.6, -9.5, mt - 2.4], [0.8, 61, 6.2], 'japanese_linen_oat', { bevel: 0.35, icon: false })); });
    P.push(box([0, -40.2, mt - 2.4], [61.6, 0.8, 6.2], 'japanese_linen_oat', { bevel: 0.35, icon: false }));
    P.push(blob([0, 21.6, mt + 1.2], [61.8, 5.2, 2.4], 'japanese_linen_white', { e: [0.4, 0.5], icon: false }));   /* the turned-down top */
    P.push(box([0, -27, mt + 1.45], [62.2, 13, 0.3], 'japanese_indigo', { icon: false }));            /* the runner */
    [-1, 1].forEach(function (s) { P.push(box([s * 31.15, -27, mt - 1.8], [0.3, 13, 6.6], 'japanese_indigo', NI)); });
    [-1, 1].forEach(function (s) { P.push(blob([s * 14.6, 32.6, mt + 2.5], [26, 17, 5.0], 'japanese_linen_white', { e: [0.35, 0.45] })); });
    ITEMS.japanese_platform_bed = { label: 'Platform bed', name: 'Low platform bed, queen', w: W, d: L, h: 19.3, shape: 'rect', shadow: { k: 0.55, spread: 6 }, parts: P };
  })();

  /* ------------------------------------------------------------------ nightstand: 15.8 W x 13.8 D x 17.1 H, solid oak,
     two drawers with recessed pulls, on short square legs */
  (function () {
    var W = 15.8, D = 13.8, H = 17.1, hw = W / 2, hd = D / 2, P = [], wd = 'japanese_oak', z0 = 3.2;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { P.push(box([q[0] * (hw - 1.0), q[1] * (hd - 1.0), z0 / 2], [1.2, 1.2, z0], wd, NI)); });
    P.push(box([0, 0, (z0 + H) / 2], [W, D, H - z0], wd, { bevel: 0.25 }));
    var zm = (z0 + H) / 2;
    P.push(box([0, -hd - 0.005, zm], [W - 1.2, 0.04, 0.18], 'japanese_shadow', NI));                  /* the gap between the drawers */
    [z0 + 0.6, H - 0.6].forEach(function (z) { P.push(box([0, -hd - 0.005, z], [W - 1.2, 0.04, 0.14], 'japanese_shadow', NI)); });
    [zm + 0.9, z0 + 1.5].forEach(function (z) { P.push(box([0, -hd + 0.25, z], [4.2, 0.6, 0.75], 'japanese_shadow', NI)); });   /* the recessed pulls */
    ITEMS.japanese_nightstand = { label: 'Nightstand', name: 'Oak nightstand, two drawers', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.45, spread: 4 }, parts: P, tops: [[-hw, hw, -hd, hd, H]] };
  })();

  /* ------------------------------------------------------------------ rice paper floor lantern: 12 x 12 x 50, an oval
     paper lantern shade on four slim white wire legs */
  (function () {
    var P = [], z0 = 31.5, z1 = 50, r = 6;
    P.push(lathe(0, 0, [[0, z0], [3.0, z0 + 0.25], [4.9, z0 + 1.6], [5.85, z0 + 4.2], [r, z0 + 7.5], [r, z0 + 11], [5.85, z0 + 14.3], [4.9, z0 + 16.9], [3.0, z1 - 0.25], [0, z1]], 'japanese_paper_glow', { glow: true, smooth: true }));
    [z0 + 4.2, z0 + 7.5, z0 + 11, z0 + 14.3].forEach(function (z, k) { var rr = k === 0 || k === 3 ? 5.88 : 6.02; P.push(cyl(0, 0, z - 0.06, z + 0.06, rr, 'japanese_paper', NI)); });
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
      P.push(tube([[q[0] * 4.1, q[1] * 4.1, 0.15], [q[0] * 2.1, q[1] * 2.1, z0 + 0.5]], 0.17, 'japanese_wire', { seg: 6, icon: false }));
      P.push(ball([q[0] * 4.1, q[1] * 4.1, 0.2], 0.28, 'japanese_wire', { seg: 8, lat: 4, icon: false }));
    });
    P.push(cyl(0, 0, z0 - 0.6, z0 + 0.6, 2.25, 'japanese_wire', NI));
    ITEMS.japanese_paper_lantern = { label: 'Floor lamp', name: 'Rice paper floor lantern', w: 12, d: 12, h: 50, shape: 'circle', shadow: { k: 0.3, spread: 3 }, parts: P, light: { z: 40, lm: 180 } };
  })();

  /* ------------------------------------------------------------------ shoji floor lamp: 12 x 12 x 72, a spruce frame
     with a window-pane lattice over white paper on all four sides, natural finish */
  (function () {
    var S = 12, H = 72, h = S / 2, P = [], wd = 'japanese_spruce', zb = 3.0, zt = 70.2, i;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { P.push(box([q[0] * (h - 0.45), q[1] * (h - 0.45), H / 2], [0.9, 0.9, H], wd, NI)); });
    [zb - 0.4, zt + 0.4, H - 0.3].forEach(function (z) {
      [-1, 1].forEach(function (s) {
        P.push(box([0, s * (h - 0.45), z], [S - 1.8, 0.8, z === H - 0.3 ? 0.6 : 0.8], wd, NI));
        P.push(box([s * (h - 0.45), 0, z], [0.8, S - 1.8, z === H - 0.3 ? 0.6 : 0.8], wd, NI));
      });
    });
    P.push(box([0, 0, H - 0.3], [S - 1.8, S - 1.8, 0.4], 'japanese_paper', NI));                      /* the paper top */
    var pz = (zb + zt) / 2, ph = zt - zb;
    [-1, 1].forEach(function (s) {
      P.push(box([0, s * (h - 0.5), pz], [S - 1.8, 0.08, ph], 'japanese_paper_glow', { glow: true, icon: false }));
      P.push(box([s * (h - 0.5), 0, pz], [0.08, S - 1.8, ph], 'japanese_paper_glow', { glow: true, icon: false }));
      /* the lattice: two uprights and a crossbar every 5.6 in, standing just proud of the paper */
      [-(S - 1.8) / 6, (S - 1.8) / 6].forEach(function (u) {
        P.push(box([u, s * (h - 0.28), pz], [0.32, 0.34, ph], wd, NI));
        P.push(box([s * (h - 0.28), u, pz], [0.34, 0.32, ph], wd, NI));
      });
      for (i = 1; i < 12; i++) {
        var z = zb + i * ph / 12;
        P.push(box([0, s * (h - 0.28), z], [S - 1.8, 0.34, 0.32], wd, NI));
        P.push(box([s * (h - 0.28), 0, z], [0.34, S - 1.8, 0.32], wd, NI));
      }
    });
    ITEMS.japanese_shoji_lamp = { label: 'Floor lamp', name: 'Paper and wood floor lantern, tall', w: S, d: S, h: H, shape: 'rect', shadow: { k: 0.35, spread: 3 }, parts: P, light: { z: 48, lm: 300 } };
  })();

  /* ------------------------------------------------------------------ table lamp: 8 in round, 10 in high, a white
     ribbed shade like folded paper on a small base */
  (function () {
    var P = [], i;
    P.push(cyl(0, 0, 0, 0.7, 2.3, 'japanese_wire', NI));
    P.push(lathe(0, 0, [[0, 0.7], [2.2, 0.85], [3.5, 2.2], [4.0, 4.6], [3.8, 7.0], [2.9, 8.9], [1.4, 9.85], [0, 10]], 'japanese_paper_glow', { glow: true, smooth: true }));
    for (i = 0; i < 4; i++) { var z = 2.4 + i * 1.9, r = [3.58, 3.98, 3.98, 3.62][i]; P.push(cyl(0, 0, z - 0.05, z + 0.05, r + 0.03, 'japanese_paper', NI)); }
    ITEMS.japanese_table_lamp = { label: 'Table lamp', name: 'Paper-look table lamp', w: 8, d: 8, h: 10, shape: 'circle', shadow: { k: 0.3, spread: 2 }, parts: P, sits: true, light: { z: 5.5, lm: 120, glow: true } };
  })();

  /* ------------------------------------------------------------------ wardrobe: 38.75 W x 23.625 D x 74.75 H, light oak,
     two sliding doors with recessed framed panels over two external drawers with finger cuts, on a recessed plinth;
     a hanging rail and shelves inside (closed doors show only the fronts) */
  (function () {
    var W = 38.75, D = 23.625, H = 74.75, hw = W / 2, hd = D / 2, P = [], wd = 'japanese_oak', zp = 2.4, g = 0.25;
    P.push(box([0, 0.6, zp / 2], [W - 2.5, D - 2.5, zp], 'japanese_shadow', NI));
    P.push(box([0, 0.6, (zp + H) / 2], [W, D - 1.2, H - zp], wd, { bevel: 0.25 }));
    /* the two external drawers along the bottom */
    var dh = 8.5, dz0 = zp + 0.5, fw = (W - 1.0 - g) / 2, i;
    for (i = 0; i < 2; i++) {
      var cx = -hw + 0.5 + fw / 2 + i * (fw + g);
      P.push(box([cx, -hd + 0.4, dz0 + dh / 2], [fw, 0.8, dh], wd, { bevel: 0.1, icon: false }));
      P.push(box([cx, -hd - 0.005, dz0 + dh - 0.45], [fw * 0.42, 0.02, 0.7], 'japanese_shadow', NI));
    }
    /* the two sliding doors on their tracks, one just in front of the other, each a frame round a recessed panel */
    var z0 = dz0 + dh + g + 0.3, z1 = H - 0.5, dhh = z1 - z0, cz = (z0 + z1) / 2, dw = W / 2 - 0.3, fr = 2.2;
    P.push(box([0, -hd + 1.1, z0 - 0.2], [W - 1, 0.6, 0.4], 'japanese_shadow', NI));   /* the bottom track */
    [[-1, -hd + 0.9], [1, -hd + 0.1]].forEach(function (q) {
      var x = q[0] * (dw / 2 + 0.05), y = q[1];
      P.push(box([x, y + 0.4, cz], [dw, 0.4, dhh], wd, { bevel: 0.06, icon: false }));            /* recessed panel */
      P.push(box([x, y + 0.15, z1 - fr / 2], [dw, 0.5, fr], wd, { bevel: 0.08, icon: false }));   /* frame: top */
      P.push(box([x, y + 0.15, z0 + fr / 2], [dw, 0.5, fr], wd, { bevel: 0.08, icon: false }));   /* frame: bottom */
      P.push(box([x - dw / 2 + fr / 2, y + 0.15, cz], [fr, 0.5, dhh], wd, { bevel: 0.08, icon: false }));
      P.push(box([x + dw / 2 - fr / 2, y + 0.15, cz], [fr, 0.5, dhh], wd, { bevel: 0.08, icon: false }));
      /* the long finger pull let into the inner stile */
      P.push(box([x - q[0] * (dw / 2 - fr / 2), y - 0.105, cz], [0.5, 0.02, 14], 'japanese_shadow', NI));
    });
    ITEMS.japanese_wardrobe = { label: 'Wardrobe', name: 'Oak wardrobe, sliding doors', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.55, spread: 6 }, parts: P };
  })();

  /* ------------------------------------------------------------------ chest of drawers: 54.5 W x 18.875 D x 34.375 H,
     light oak, six drawers in two columns of three with a finger cut along each front's top edge, on a recessed plinth */
  (function () {
    var W = 54.5, D = 18.875, H = 34.375, hw = W / 2, hd = D / 2, P = [], wd = 'japanese_oak', zp = 2.4, ft = 0.75, g = 0.25;
    P.push(box([0, 0.5, zp / 2], [W - 2.5, D - 2.5, zp], 'japanese_shadow', NI));
    P.push(box([0, ft / 2, (zp + H) / 2], [W, D - ft, H - zp], wd, { bevel: 0.25 }));
    var fw = (W - 1.0 - g) / 2, fh = (H - zp - 1.0 - 2 * g) / 3, r, c;
    for (c = 0; c < 2; c++) for (r = 0; r < 3; r++) {
      var cx = -hw + 0.5 + fw / 2 + c * (fw + g), z0 = zp + 0.5 + r * (fh + g), cz = z0 + fh / 2;
      P.push(box([cx, -hd + ft / 2, cz], [fw, ft, fh], wd, { bevel: 0.1, icon: false }));
      /* the integrated handle: a dark finger cut across the middle of the front's top edge */
      P.push(box([cx, -hd - 0.005, z0 + fh - 0.45], [fw * 0.42, 0.02, 0.7], 'japanese_shadow', NI));
    }
    ITEMS.japanese_dresser = { label: 'Chest of drawers', name: 'Oak chest of drawers, six drawers', w: W, d: D, h: H, shape: 'rect', shadow: { k: 0.5, spread: 5 }, parts: P, tops: [[-hw, hw, -hd, hd, H]] };
  })();

  /* ------------------------------------------------------------------ the pictures' sizes */
  var TRI = { pw: 24, h: 36, d: 1.5, gap: 1.5, frame: 0.5, yf: -0.75 + 0.35 };          /* three framed canvas panels, 24 x 36 each */
  TRI.w = 3 * TRI.pw + 2 * TRI.gap;
  var INK = { w: 24, h: 16, d: 1.25, frame: 0.6, yf: -0.625 + 0.3 };                               /* the ink landscape, 24 x 16, framed canvas */
  var SCR = { w: 18, h: 60, d: 1.3, mw: 16.6, z0: 1.4, z1: 59.3, yf: 0.65 - 0.12 - 0.02 };          /* the hanging scroll, 18 x 60 */

  /* ------------------------------------------------------------------ three-panel landscape: each 24 x 36, framed canvas */
  (function () {
    var P = [], T = TRI, k;
    for (k = 0; k < 3; k++) {
      var xc = (k - 1) * (T.pw + T.gap), hw = T.pw / 2, f = T.frame;
      P.push(box([xc, 0, T.h - f / 2], [T.pw, T.d, f], 'japanese_walnut', NI));
      P.push(box([xc, 0, f / 2], [T.pw, T.d, f], 'japanese_walnut', NI));
      P.push(box([xc - hw + f / 2, 0, T.h / 2], [f, T.d, T.h - 2 * f], 'japanese_walnut', NI));
      P.push(box([xc + hw - f / 2, 0, T.h / 2], [f, T.d, T.h - 2 * f], 'japanese_walnut', NI));
      P.push(box([xc, T.yf + 0.02, T.h / 2], [T.pw - 2 * f, 0.04, T.h - 2 * f], 'japanese_art_' + (k + 1), NI));
      P.push(box([xc, T.d / 2 - 0.1, T.h / 2], [T.pw - 2 * f, 0.2, T.h - 2 * f], 'japanese_shadow', NI));
    }
    ITEMS.japanese_triptych = { name: 'Landscape print, three panels', w: T.w, d: T.d, h: T.h, shape: 'rect', flat: true, decor: true, shadow: { k: 0, spread: 1 }, parts: P };
  })();

  /* ------------------------------------------------------------------ ink landscape: 24 W x 16 H, canvas in a slim black frame */
  (function () {
    var P = [], T = INK, hw = T.w / 2, f = T.frame, m = 'japanese_frame_black';
    P.push(box([0, 0, T.h - f / 2], [T.w, T.d, f], m, NI));
    P.push(box([0, 0, f / 2], [T.w, T.d, f], m, NI));
    P.push(box([-hw + f / 2, 0, T.h / 2], [f, T.d, T.h - 2 * f], m, NI));
    P.push(box([hw - f / 2, 0, T.h / 2], [f, T.d, T.h - 2 * f], m, NI));
    P.push(box([0, T.yf + 0.02, T.h / 2], [T.w - 2 * f, 0.04, T.h - 2 * f], 'japanese_ink', NI));
    P.push(box([0, T.d / 2 - 0.1, T.h / 2], [T.w - 2 * f, 0.2, T.h - 2 * f], 'japanese_shadow', NI));
    ITEMS.japanese_ink_print = { name: 'Ink landscape print, framed', w: T.w, d: T.d, h: T.h, shape: 'rect', flat: true, decor: true, shadow: { k: 0, spread: 1 }, parts: P };
  })();

  /* ------------------------------------------------------------------ hanging scroll: 18 W x 60 H, a printed ink
     painting on paper in a green silk mount, a thin rod at the top, a roller with turned ends at the bottom, and its cord */
  (function () {
    var P = [], S = SCR, by = S.d / 2 - 0.65;
    P.push(box([0, S.yf + 0.02, (S.z0 + S.z1) / 2], [S.mw, 0.04, S.z1 - S.z0], 'japanese_scroll', NI));
    P.push(box([0, by + 0.2, S.z1 + 0.25], [S.mw + 0.1, 0.4, 0.5], 'japanese_walnut', NI));          /* the top rod */
    P.push(tube([[-S.mw / 2 - 0.05, by, S.z0], [S.mw / 2 + 0.05, by, S.z0]], 0.62, 'japanese_walnut', { seg: 14, icon: false }));   /* the roller */
    [-1, 1].forEach(function (s) { P.push(tube([[s * (S.mw / 2), by, S.z0], [s * (S.w / 2), by, S.z0]], 0.65, 'japanese_glaze_dark', { seg: 14, icon: false })); });
    P.push(tube([[-S.mw / 2 + 1.5, S.d / 2 - 0.35, S.z1 + 0.4], [0, S.d / 2 - 0.08, S.z1 + 4.6], [S.mw / 2 - 1.5, S.d / 2 - 0.35, S.z1 + 0.4]], 0.07, 'japanese_cord', { seg: 5, icon: false }));
    ITEMS.japanese_scroll = { name: 'Hanging scroll, ink painting', w: S.w, d: S.d, h: S.h, shape: 'rect', flat: true, decor: true, shadow: { k: 0, spread: 1 }, parts: P };
  })();

  /* ------------------------------------------------------------------ bonsai (faux pine): tree 16.5 x 9.8 x 20.8 in a
     glazed rectangular basin 10.6 x 7.5 x 2.7 */
  (function () {
    var P = [];
    P.push(box([0, 0, 1.55], [10.6, 7.5, 2.3], 'japanese_glaze_dark', { bevel: 0.25 }));
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { P.push(box([q[0] * 4.4, q[1] * 3.0, 0.2], [1.2, 0.9, 0.4], 'japanese_glaze_dark', NI)); });
    P.push(box([0, 0, 2.62], [9.9, 6.8, 0.16], 'japanese_moss', NI));
    P.push(ball([-1.4, 0.2, 2.7], [1.6, 1.3, 0.45], 'japanese_bark', { seg: 10, lat: 5, icon: false }));      /* the root flare */
    P.push(tube([[-1.4, 0.2, 2.6], [-2.3, 0.3, 5.6], [-0.6, -0.3, 8.6], [1.4, 0.2, 11.2], [0.5, 0.3, 14.2], [-0.8, 0, 17.4]], 0.75, 'japanese_bark', { fillet: 1.2, seg: 9, icon: false }));
    P.push(tube([[-2.0, 0.2, 7.2], [-4.6, 0.5, 9.0]], 0.33, 'japanese_bark', { seg: 6, icon: false }));
    P.push(tube([[1.2, 0.2, 11.0], [4.8, -0.4, 12.4]], 0.32, 'japanese_bark', { seg: 6, icon: false }));
    P.push(tube([[0.2, 0.3, 14.6], [-3.6, 0.1, 15.6]], 0.28, 'japanese_bark', { seg: 6, icon: false }));
    P.push(blob([-5.0, 0.4, 9.9], [6.4, 5.6, 2.4], 'japanese_leaf', { e: [0.6, 0.7] }));
    P.push(blob([-4.7, 0.1, 10.8], [4.6, 4.0, 1.4], 'japanese_leaf_lt', { e: [0.6, 0.7], icon: false }));
    P.push(blob([5.0, -0.4, 12.6], [6.4, 6.4, 2.6], 'japanese_leaf', { e: [0.6, 0.7] }));
    P.push(blob([5.0, -0.5, 13.5], [4.4, 4.6, 1.4], 'japanese_leaf_lt', { e: [0.6, 0.7], icon: false }));
    P.push(blob([-3.6, 0.1, 15.7], [6.6, 6.0, 2.6], 'japanese_leaf', { e: [0.6, 0.7] }));
    P.push(blob([-3.4, 0, 16.6], [4.6, 4.2, 1.4], 'japanese_leaf_lt', { e: [0.6, 0.7], icon: false }));
    P.push(blob([-0.8, 0, 18.9], [6.0, 5.4, 3.8], 'japanese_leaf', { e: [0.6, 0.7] }));
    P.push(blob([-0.7, 0, 19.9], [4.2, 3.8, 1.8], 'japanese_leaf_lt', { e: [0.6, 0.7], icon: false }));
    ITEMS.japanese_bonsai = { name: 'Bonsai, faux pine', w: 16.5, d: 9.8, h: 20.8, shape: 'rect', flat: true, decor: true, shadow: { k: 0.25, spread: 2 }, parts: P };
  })();

  /* ------------------------------------------------------------------ flower vase (ikebana): 4 in round, 4.5 in high,
     green glaze over white, with a flowering branch */
  (function () {
    var P = [];
    P.push(lathe(0, 0, [[0, 0], [1.55, 0], [1.9, 0.45], [2.0, 1.5], [1.95, 2.0]], 'japanese_glaze_white', { smooth: true }));
    P.push(lathe(0, 0, [[1.95, 2.0], [1.85, 3.1], [1.35, 4.0], [0.95, 4.42], [0.8, 4.5], [0.62, 4.5], [0.62, 4.1], [0, 4.1]], 'japanese_glaze_green', { smooth: true }));
    P.push(tube([[0.1, 0, 4.0], [-0.4, 0.1, 8.0], [-1.8, 0.3, 11.6], [-3.6, 0.2, 13.4]], 0.11, 'japanese_branch', { fillet: 1.5, seg: 5, icon: false }));
    P.push(tube([[-0.5, 0.1, 8.4], [1.2, -0.1, 10.6], [2.6, 0, 11.2]], 0.08, 'japanese_branch', { fillet: 1, seg: 5, icon: false }));
    P.push(tube([[0, 0, 4.0], [0.4, 0, 6.4], [1.6, 0.2, 7.6]], 0.08, 'japanese_branch', { seg: 5, icon: false }));
    [[-1.0, 0.2, 10.2], [-2.3, 0.35, 12.1], [-3.4, 0.2, 13.3], [-2.9, 0.1, 12.9], [1.0, -0.1, 10.4], [2.5, 0, 11.2], [1.8, -0.1, 10.9], [1.5, 0.2, 7.6], [0.9, 0, 7.1]].forEach(function (c, k) {
      P.push(ball(c, k % 3 === 0 ? 0.34 : 0.27, 'japanese_blossom', { seg: 7, lat: 4, icon: false }));
    });
    ITEMS.japanese_vase = { name: 'Flower vase with branch', w: 4, d: 4, h: 4.5, shape: 'circle', flat: true, decor: true, shadow: { k: 0.2, spread: 1.5 }, parts: P };
  })();

  /* ------------------------------------------------------------------ jute rug, flatwoven, natural: 91 x 63 (5'3" x 7'7") */
  (function () {
    var W = 91, D = 63, P = [], i;
    P.push(box([0, 0, 0.2], [W, D, 0.4], 'japanese_jute', { bevel: 0.08 }));
    for (i = 0; i < 30; i++) { var y = -D / 2 + 1.6 + i * (D - 3.2) / 29; P.push(box([0, y, 0.401], [W - 2.4, 0.55, 0.02], i % 2 ? 'japanese_jute_dk' : 'japanese_jute_lt', NI)); }
    [-1, 1].forEach(function (s) { P.push(box([s * (W / 2 - 0.6), 0, 0.41], [1.2, D - 0.4, 0.03], 'japanese_jute_dk', NI)); });
    ITEMS.japanese_rug = { label: 'Rug', name: 'Jute rug, flatwoven', w: W, d: D, h: 0.43, shape: 'rect', shadow: { k: 0, spread: 1 }, parts: P, flat: true };
  })();

  for (var ik in ITEMS) C.ITEMS[ik] = ITEMS[ik];

  /* ------------------------------------------------------------------ the pictures */
  function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function grain(g, w, h, seed, strength) {                           /* the tooth of canvas or paper */
    var r = rnd(seed), i;
    for (i = 0; i < w * h / 60; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,' + 0.05 * strength + ')' : 'rgba(50,45,35,' + 0.05 * strength + ')';
      g.fillRect(r() * w, r() * h, 1.3, 1.3);
    }
  }
  /* a ridge line: a soft random walk across the width, so the hills read as brushed rather than drawn */
  function ridge(r, w, base, amp, rough) {
    var pts = [], y = base, x, v = 0;
    for (x = -10; x <= w + 10; x += 8) { v = v * 0.86 + (r() - 0.5) * rough; y += v; y += (base - y) * 0.04; pts.push([x, y - amp * Math.sin(x / w * Math.PI * (1.2 + r() * 0.1))]); }
    return pts;
  }
  /* the landscape across all three panels: misty mountains, a still lake, pines on the near shore. Soft green, muted
     teal and deep charcoal on warm paper. 3 x 23 in of picture by 35 in, at 30 px to the inch */
  function drawLandscape() {
    var PX = 30, fw = TRI.pw - 2 * TRI.frame, fh = TRI.h - 2 * TRI.frame, gp = (TRI.gap + 2 * TRI.frame) * PX;
    var W = Math.round(3 * fw * PX + 2 * gp), H = Math.round(fh * PX), cv = canvas(W, H), g = cv.getContext('2d');
    if (!g) return null;
    var r = rnd(19), sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#e9e4d6'); sky.addColorStop(0.55, '#e4e2d5'); sky.addColorStop(1, '#d8dccf');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(214,170,120,0.55)'; g.beginPath(); g.arc(W * 0.7, H * 0.2, H * 0.055, 0, Math.PI * 2); g.fill();     /* a pale sun */
    var layers = [
      { base: 0.40, amp: 0.16, rough: 9, col: '#b9c6bb' }, { base: 0.47, amp: 0.12, rough: 10, col: '#94aba3' },
      { base: 0.54, amp: 0.10, rough: 11, col: '#6f8b86' }, { base: 0.60, amp: 0.06, rough: 9, col: '#4f6a66' }
    ];
    layers.forEach(function (L, k) {
      var pts = ridge(r, W, L.base * H, L.amp * H, L.rough);
      g.beginPath(); g.moveTo(-10, H); pts.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.lineTo(W + 10, H); g.closePath();
      var gr = g.createLinearGradient(0, (L.base - L.amp) * H, 0, (L.base + 0.08) * H);
      gr.addColorStop(0, L.col); gr.addColorStop(1, 'rgba(230,228,216,0.9)');
      g.fillStyle = gr; g.fill();
      var mist = g.createLinearGradient(0, (L.base - 0.02) * H, 0, (L.base + 0.06) * H);              /* mist lying in the valley below each ridge */
      mist.addColorStop(0, 'rgba(236,234,224,0)'); mist.addColorStop(1, 'rgba(236,234,224,' + (0.75 - k * 0.1) + ')');
      g.fillStyle = mist; g.fillRect(0, (L.base - 0.02) * H, W, 0.08 * H);
    });
    /* the lake: a band of pale water with a few drawn ripples and the far hills' dim reflection */
    var lt = 0.64 * H, lb = 0.8 * H, lake = g.createLinearGradient(0, lt, 0, lb);
    lake.addColorStop(0, '#c9d2c8'); lake.addColorStop(1, '#a7b8b1');
    g.fillStyle = lake; g.fillRect(0, lt, W, lb - lt);
    g.strokeStyle = 'rgba(70,95,92,0.25)'; g.lineWidth = 2;
    for (var i = 0; i < 26; i++) { var y = lt + 8 + r() * (lb - lt - 16), x = r() * W, l = 60 + r() * 240; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (r() - 0.5) * 2); g.stroke(); }
    /* the near shore and its pines, in charcoal */
    var shore = ridge(r, W, 0.82 * H, 0.03 * H, 6);
    g.beginPath(); g.moveTo(-10, H); shore.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.lineTo(W + 10, H); g.closePath();
    g.fillStyle = '#3b4744'; g.fill();
    function pine(x, y, h) {
      g.strokeStyle = '#2b3331'; g.lineWidth = h * 0.035; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + h * 0.06, y - h * 0.5, x - h * 0.03, y - h); g.stroke();
      g.fillStyle = '#2d3634';
      for (var t = 0; t < 6; t++) {
        var ty = y - h * (0.35 + t * 0.12), tw = h * (0.42 - t * 0.06) * (0.8 + r() * 0.4), tx = x + (r() - 0.5) * h * 0.08;
        g.beginPath(); g.ellipse(tx + (t % 2 ? tw * 0.3 : -tw * 0.3), ty, tw * 0.55, h * 0.04, (r() - 0.5) * 0.2, 0, Math.PI * 2); g.fill();
      }
    }
    pine(W * 0.12, H * 0.86, H * 0.34); pine(W * 0.19, H * 0.85, H * 0.22); pine(W * 0.86, H * 0.86, H * 0.28); pine(W * 0.92, H * 0.87, H * 0.18);
    g.fillStyle = 'rgba(60,70,66,0.6)'; g.fillRect(W * 0.47, lt + 26, 40, 4); g.fillRect(W * 0.475, lt + 18, 3, 9);   /* a small boat */
    grain(g, W, H, 7, 1);
    /* three panels from the one picture: each panel shows its own third */
    var out = [];
    for (var k = 0; k < 3; k++) {
      var pw = Math.round(fw * PX), c = canvas(pw, H), t = c.getContext('2d');
      if (!t) return null;
      t.drawImage(cv, -Math.round(k * (fw * PX + gp)), 0);
      t.strokeStyle = 'rgba(40,35,30,0.35)'; t.lineWidth = 3; t.strokeRect(1.5, 1.5, pw - 3, H - 3);
      out.push(c);
    }
    return out;
  }
  /* the ink landscape: grey washes of mountains fading into mist, a pine on a rock and a small boat, in sumi ink on
     warm paper. 22.8 x 14.8 in at 40 px to the inch */
  function drawInk() {
    var PX = 40, W = Math.round((INK.w - 2 * INK.frame) * PX), H = Math.round((INK.h - 2 * INK.frame) * PX), cv = canvas(W, H), g = cv.getContext('2d');
    if (!g) return null;
    var r = rnd(33);
    g.fillStyle = '#ece6d6'; g.fillRect(0, 0, W, H);
    [{ b: 0.42, a: 0.2, k: 12, c: 'rgba(60,60,58,0.22)', x0: 0.35, x1: 1.0 }, { b: 0.55, a: 0.3, k: 14, c: 'rgba(40,40,38,0.45)', x0: 0.0, x1: 0.62 },
     { b: 0.66, a: 0.14, k: 12, c: 'rgba(35,35,33,0.6)', x0: 0.45, x1: 1.0 }].forEach(function (L) {
      var pts = ridge(r, W, L.b * H, L.a * H, L.k), xa = L.x0 * W, xb = L.x1 * W;
      g.save(); g.beginPath(); g.rect(xa, 0, xb - xa, H); g.clip();
      g.beginPath(); g.moveTo(xa, H); pts.forEach(function (p) { var e = Math.min(1, Math.min(p[0] - xa, xb - p[0]) / (0.15 * W)); g.lineTo(p[0], H - (H - p[1]) * Math.max(0, e)); }); g.lineTo(xb, H); g.closePath();
      var gr = g.createLinearGradient(0, (L.b - L.a) * H, 0, (L.b + 0.12) * H); gr.addColorStop(0, L.c); gr.addColorStop(1, 'rgba(236,230,214,0)');
      g.fillStyle = gr; g.fill(); g.restore();
    });
    g.strokeStyle = 'rgba(30,30,28,0.85)'; g.lineCap = 'round';                                         /* the rock and its pine, lower left */
    g.fillStyle = 'rgba(30,30,28,0.8)'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.78); g.quadraticCurveTo(W * 0.12, H * 0.7, W * 0.24, H * 0.86); g.lineTo(W * 0.3, H); g.closePath(); g.fill();
    g.lineWidth = 7; g.beginPath(); g.moveTo(W * 0.11, H * 0.76); g.bezierCurveTo(W * 0.09, H * 0.6, W * 0.17, H * 0.5, W * 0.13, H * 0.36); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(W * 0.12, H * 0.55); g.lineTo(W * 0.24, H * 0.5); g.stroke(); g.beginPath(); g.moveTo(W * 0.14, H * 0.44); g.lineTo(W * 0.04, H * 0.4); g.stroke();
    [[0.24, 0.48, 0.07], [0.04, 0.38, 0.06], [0.14, 0.34, 0.07], [0.19, 0.42, 0.05]].forEach(function (q) { g.beginPath(); g.ellipse(W * q[0], H * q[1], W * q[2], H * 0.03, 0, 0, Math.PI * 2); g.fill(); });
    g.fillStyle = 'rgba(30,30,28,0.75)'; g.fillRect(W * 0.6, H * 0.8, W * 0.05, 3); g.fillRect(W * 0.62, H * 0.765, 2, H * 0.035);   /* the boat */
    g.strokeStyle = 'rgba(30,30,28,0.25)'; g.lineWidth = 1.5;
    for (var i = 0; i < 9; i++) { var y = H * (0.82 + r() * 0.1), x = W * (0.4 + r() * 0.5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + W * 0.08, y); g.stroke(); }
    g.fillStyle = '#b23a26'; g.fillRect(W * 0.88, H * 0.1, W * 0.025, W * 0.025);                     /* the seal */
    grain(g, W, H, 34, 0.8);
    return cv;
  }
  /* the scroll: a green silk mount with a thin gold band above and below the picture, and an ink painting of a dragon
     in cloud on cream paper. 16.6 x 57.9 in, at 24 px to the inch */
  function drawScroll() {
    var PX = 24, W = Math.round(SCR.mw * PX), H = Math.round((SCR.z1 - SCR.z0) * PX), cv = canvas(W, H), g = cv.getContext('2d');
    if (!g) return null;
    var r = rnd(60);
    g.fillStyle = '#5c6b48'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,230,0.06)'; g.lineWidth = 1;                                          /* the silk's weave */
    for (var i = 0; i < W; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, H); g.stroke(); }
    var px0 = 1.6 * PX, px1 = W - 1.6 * PX, py0 = 11 * PX, py1 = H - 7.5 * PX;                        /* the picture */
    g.fillStyle = '#b89b52'; g.fillRect(px0 - 6, py0 - 0.7 * PX, px1 - px0 + 12, 0.7 * PX - 6); g.fillRect(px0 - 6, py1 + 6, px1 - px0 + 12, 0.7 * PX - 6);
    g.fillStyle = '#ece3cd'; g.fillRect(px0, py0, px1 - px0, py1 - py0);
    g.fillStyle = 'rgba(200,190,160,0.5)'; g.fillRect(0, 2.2 * PX, W, 3); g.fillRect(0, 2.2 * PX + 10, W, 3);   /* the two hanging strips' lines */
    g.save(); g.beginPath(); g.rect(px0, py0, px1 - px0, py1 - py0); g.clip();
    var cx = (px0 + px1) / 2, pw = px1 - px0, ph = py1 - py0;
    /* clouds: soft grey washes */
    for (i = 0; i < 18; i++) {
      var x = px0 + r() * pw, y = py0 + r() * ph, rad = pw * (0.12 + r() * 0.2), gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(90,90,85,0.16)'); gr.addColorStop(1, 'rgba(90,90,85,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad);
    }
    /* the dragon's body: one long S, brushed thick to thin, with the scales as short strokes along it */
    var body = [[cx + pw * 0.3, py0 + ph * 0.1], [cx - pw * 0.45, py0 + ph * 0.25], [cx + pw * 0.45, py0 + ph * 0.48], [cx - pw * 0.4, py0 + ph * 0.7], [cx + pw * 0.2, py0 + ph * 0.92]];
    function at(t) {                                                     /* a point along the S (Catmull-Rom through body) */
      var n = body.length - 1, s = Math.min(n - 1e-6, t * n), k = Math.floor(s), u = s - k;
      var p0 = body[Math.max(0, k - 1)], p1 = body[k], p2 = body[k + 1], p3 = body[Math.min(n, k + 2)];
      function cr(a, b, c, d) { return 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u); }
      return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])];
    }
    g.lineCap = 'round';
    for (i = 0; i < 160; i++) {
      var t0 = i / 160, t1 = (i + 1) / 160, a = at(t0), b = at(t1), wdt = pw * (0.11 * Math.sin(Math.PI * Math.min(1, t0 * 1.15)) + 0.012);
      g.strokeStyle = 'rgba(28,27,25,0.92)'; g.lineWidth = wdt; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    g.strokeStyle = 'rgba(236,227,205,0.55)'; g.lineWidth = 2;
    for (i = 4; i < 150; i += 3) {
      var p = at(i / 160), q = at((i + 1) / 160), nx = -(q[1] - p[1]), ny = q[0] - p[0], nl = Math.hypot(nx, ny) || 1, wd = pw * 0.035 * Math.sin(Math.PI * i / 160);
      g.beginPath(); g.arc(p[0] + nx / nl * wd * 0.3, p[1] + ny / nl * wd * 0.3, wd * 0.5, 0, Math.PI); g.stroke();
    }
    /* the head at the top of the S: a dark mass with its horns and whiskers */
    var hd = at(0);
    g.fillStyle = 'rgba(24,23,21,0.95)'; g.beginPath(); g.ellipse(hd[0] + pw * 0.03, hd[1] - pw * 0.02, pw * 0.11, pw * 0.07, -0.4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(24,23,21,0.9)'; g.lineWidth = 3;
    [[0.12, -0.16, 0.2, -0.24], [0.04, -0.16, 0.08, -0.27], [-0.08, 0.0, -0.3, -0.06], [-0.07, 0.03, -0.28, 0.1]].forEach(function (s) {
      g.beginPath(); g.moveTo(hd[0], hd[1]); g.quadraticCurveTo(hd[0] + pw * s[0], hd[1] + pw * s[1], hd[0] + pw * s[2], hd[1] + pw * s[3]); g.stroke();
    });
    g.fillStyle = '#e8dfc8'; g.beginPath(); g.arc(hd[0] + pw * 0.06, hd[1] - pw * 0.04, pw * 0.012, 0, Math.PI * 2); g.fill();   /* the eye */
    /* claws: three small dark strokes off the body */
    [0.3, 0.55, 0.78].forEach(function (t) { var p = at(t); g.lineWidth = 4; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + pw * 0.12, p[1] + pw * 0.06); g.lineTo(p[0] + pw * 0.16, p[1] + pw * 0.02); g.stroke(); });
    /* the seal: a small red square, low on the left */
    g.restore();
    g.fillStyle = '#b23a26'; g.fillRect(px0 + pw * 0.08, py1 - pw * 0.2, pw * 0.07, pw * 0.07);
    grain(g, W, H, 61, 0.8);
    return cv;
  }

  /* hand the pictures to the engine's texture table (once), as decor.js does; a picture that cannot be drawn is
     skipped and its piece marked `unseen`, so furn.js leaves it out rather than hang a blank frame */
  function textures(world, K) {
    if (!world || !world.tex || !K || !K.CanvasTex) return;
    var like = world.tex.lvp || world.tex.walnut || null;
    function put(name, cv, ru, rv, ou, ov) {
      var t = new K.CanvasTex(cv);
      if (like) t.colorSpace = like.colorSpace;
      t.wrapS = t.wrapT = 1001;
      t.anisotropy = world.maxAniso || 1;
      t.repeat.set(ru, rv); t.offset.set(ou, ov);
      t.needsUpdate = true;
      world.tex[name] = t;
    }
    if (!world.tex.japanese_art_1) {
      var L = drawLandscape(), T = TRI, fw = T.pw - 2 * T.frame, fh = T.h - 2 * T.frame, yf = T.yf;     /* the canvas faces stand at y = yf */
      C.ITEMS.japanese_triptych.unseen = !L;
      if (L) for (var k = 0; k < 3; k++) { var xc = (k - 1) * (T.pw + T.gap); put('japanese_art_' + (k + 1), L[k], 1 / fw, 1 / fh, 0.5 - (xc + yf) / fw, -T.frame / fh); }
    }
    if (!world.tex.japanese_ink) {
      var I = drawInk(), iw = INK.w - 2 * INK.frame, ih = INK.h - 2 * INK.frame;
      C.ITEMS.japanese_ink_print.unseen = !I;
      if (I) put('japanese_ink', I, 1 / iw, 1 / ih, 0.5 - INK.yf / iw, -INK.frame / ih);
    }
    if (!world.tex.japanese_scroll) {
      var S = drawScroll(), fh2 = SCR.z1 - SCR.z0;
      C.ITEMS.japanese_scroll.unseen = !S;
      if (S) put('japanese_scroll', S, 1 / SCR.mw, 1 / fh2, 0.5 - SCR.yf / SCR.mw, -SCR.z0 / fh2);
    }
  }
  function release(world) {
    ['japanese_art_1', 'japanese_art_2', 'japanese_art_3', 'japanese_ink', 'japanese_scroll'].forEach(function (k) { if (world && world.tex && world.tex[k]) { world.tex[k].dispose(); delete world.tex[k]; } });
  }
  window.SSStyleHooks = window.SSStyleHooks || {};
  window.SSStyleHooks.japanese = { textures: textures, release: release };
})();
