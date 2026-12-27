/* Sidesuites walkthrough: furniture plugin (it began as the website's variant of the Furniture Planner's walk/furn.js).
   Puts an interior into the walkthrough (app.js) and makes it solid for walking.
   Units below are inches in the engine's unit frame (x along the length, y across, z up from the
   slab); three.js world = (x, z, -y) * 0.0254.

   HOW THE FURNITURE IS DRAWN. Each interior comes already modelled and lit: tools/walk/render builds its pieces in
   detail from the catalog, works out the light on them and on the rooms round them, and writes <unit>/baked/<look>.*
   (a "look": empty, default, or a style's id). The engine loads a look (world.fetchLook), puts its light on the rooms
   (world.showLook) and its pieces in them (world.furnish). This file says which pieces: those that stand where they
   stood when the light was made. A piece that does not (a layout edited since, a piece with no look of its own) is
   built here from the catalog instead, lit simply from the look's light at floor level and given a soft contact
   shadow, so an edited layout still works; run the tools again to bring it up to the rest.

   walk.js loads this file (after catalog.js) only when a visitor turns "Furnished" on or opens
   the page furnished, then hands it the unit's layout and the look that goes with it:
     window.__furn.apply(items, { stops, start, place, look })   -> true, or false when the engine is not ready
     window.__furn.clear()                          -> the empty rooms
     window.__furn.on() / .items() / .flip(id)      -> is it in, what is in, fold a folding piece

   WHAT TO KNOW BEFORE CHANGING IT
   1. The only way in is __furn.apply() with the items of <unit>/layout.json (or a style's).
   2. No planner chrome. furn.css is not used: the one rule set still needed (the fold button) is in walk.css.
   3. It starts when asked, not on load: apply() sets itself up on first use and reports false if the engine is not up.
   4. It can be turned off: clear() takes the pieces and shadows out, disposes of the furniture's materials and
      pictures, and hands back the engine's own colliders, walk boxes, free cells, tour stops, path search and goTo
      exactly as they were. The engine's arrays are kept by reference and never written to, so "as they were" is literal.
      The rooms then change to the light of the empty look (walk.js sees to that, as it has to be fetched).
   5. Walking stays sound with furniture in the way:
      a. reach(): free floor that the furniture closes off from the rest of the home is not offered as a place
         to walk to, so a path can always be found;
      b. nearAny(): the engine looks only 58 in around a spot for free floor and gives up beyond that; while
         furnished the search carries on as far as it takes (set on the nav object, removed by clear());
      c. stops(): a tour stop or room button whose spot is under a piece moves to the nearest free floor in the
         same room. opts.stops (the "stops" of layout.json, { zone: [x, y, lookX, lookY, tip] }) names a standing
         spot and a view that suit a room of this layout, and how far the head tips down on arriving there
         (goTo / tipTo), so the furniture is in the picture; the model's own stops are put back by clear().
         opts.start (the "start" of layout.json) is where a visitor who opens the page furnished first stands;
      d. onward(): a walk or a guided-tour leg in progress is planned again to the same place and keeps what was
         waiting on it. The planner called nav.cancel() here, which drops the tour's callback and would leave
         the tour waiting for ever;
      e. sidestep(): a visitor standing where a piece lands slides to the nearest free floor without turning
         their head (at once on a cold start and under reduced motion).
   6. The fold button of a folding piece (the futon) is kept. It is built inside #app under the panels, wears
      the walkthrough's chrome, has a full name for assistive technology ("Fold flat: futon sofa"), shows only
      when the piece is on screen, within 19 ft and not behind a wall or a closed door, never slides under the
      toolbar, and its frame loop runs only while there is a folding piece (the planner's ran always).
   7. Folding the futon changes the light around it as well: its folded state is a look of its own (<look>-flat),
      fetched when a hand comes to the button, so that a press changes both at once.
   8. Décor (decor.js, the website's own, loaded between catalog.js and this file): two framed paintings, a stack
      of coffee-table books and a candle, placed by walk.js beside the owner's furniture. Three small hooks serve
      it here: pictures() asks SSDecor for its pictures (canvas textures put in the engine's texture table), which a
      catalog material names as its "map"; clear() lets them go again. Décor pieces are "flat" in the
      catalog's sense, so they never enter the walking code above.
      The décor can never take the furniture down: pictures() calls it inside a try, and a painting whose picture
      could not be drawn (decor.js marks its catalog entry `unseen`) is left out rather than hung as a blank frame.
   9. The plan's colliders: the planner handed the 3 in walking rows of a turned or round piece to the little plan,
      which drew them as stripes and stair steps. planBoxes() gives the plan 1 in rows from the piece's outline that
      overlap a little, so each piece reads as one shape. Where a visitor can walk is unchanged (boxesFor is kept).
   10. Interior styles (walkthrough/styles/<style>.js, loaded by walk.js after this file when a visitor picks one):
      they add their pieces and materials to the same catalog tables as the décor, and may draw pictures through
      window.SSStyleHooks (styleHooks(), called beside SSDecor's own hooks). walk.js swaps a style with clear() and
      apply(); nothing else here knows about styles.

   Nothing here moves, resizes or changes the owner's furniture. */
(function () {
  'use strict';
  var C = window.SSCatalog, IN = 0.0254;
  if (!C) return;
  var wt, world, nav, man, K, FF;
  var meshes = [], decals = [], base = null, cur = null, shadowTex = {};
  var furnBoxes = [];                                /* (site) the furniture's boxes, as handed to the engine */

  /* ---------------------------------------------------------------- a piece the look does not have */
  /* tuning: how such a piece reads the light at floor level */
  var T = { top: 0.95, side: 0.62, down: 0.2, dir: 0.5, inner: 0.5, aoFloor: 0.62, aoH: 8 };
  function ss(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  /* the light at a spot on the floor plan: [day r, g, b, electric r, g, b] */
  function lightAt(x, y) {
    var F = world.field, u = Math.min(F.nx - 1.001, Math.max(0, x / F.cell - 0.5)), v = Math.min(F.ny - 1.001, Math.max(0, y / F.cell - 0.5)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * F.nx + i, o = [];
    for (var h = 0; h < 2; h++) for (var c = 0; c < 3; c++) o.push((F.rgb[k][h][c] * (1 - a) + F.rgb[k + 1][h][c] * a) * (1 - b) + (F.rgb[k + F.nx][h][c] * (1 - a) + F.rgb[k + F.nx + 1][h][c] * a) * b);
    return o;
  }
  /* light as the engine's points carry it: square roots under a shared power of two */
  function code(r, g, b, out, o) {
    var m = Math.max(r, g, b, 1e-7), e = Math.min(255, Math.max(0, Math.ceil((Math.log(m) / Math.LN2 + 14) / 20 * 255))), k = Math.pow(2, e / 255 * 20 - 14);
    out[o] = Math.min(255, Math.sqrt(r / k) * 255); out[o + 1] = Math.min(255, Math.sqrt(g / k) * 255); out[o + 2] = Math.min(255, Math.sqrt(b / k) * 255); out[o + 3] = e;
  }
  function buildItem(item) {
    var def = C.ITEMS[item.type]; if (!def) return;
    var mesh = C.buildMesh(item.type), a = (item.rot || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), z0 = FF + (item.z || 0);
    var zone = nav.zoneAt(item.x, item.y), zname = zone ? zone.name : 'liv', hosted = !!item.host && item.slot !== -1;     /* inside another piece (a lamp on a table is not) */
    /* where the daylight comes from at this spot: the way the light at floor level rises */
    var l = function (x, y) { var q = lightAt(x, y); return q[0] * 0.2126 + q[1] * 0.7152 + q[2] * 0.0722; }, e0 = l(item.x, item.y), gx = l(item.x + 14, item.y) - l(item.x - 14, item.y), gy = l(item.x, item.y + 14) - l(item.x, item.y - 14);
    var gl = Math.sqrt(gx * gx + gy * gy), gs = Math.min(1, gl / Math.max(1e-6, e0) * 1.6); if (gl > 1e-9) { gx /= gl; gy /= gl; }
    mesh.groups.forEach(function (g) {
      var md = C.MATS[g.mat] || {}, hide = !!md.cowhide;
      var nv = g.pos.length / 3, P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), UV = new Float32Array(nv * 2), D = new Uint8Array(nv * 4), E = new Uint8Array(nv * 4), Z = new Int8Array(nv * 4);
      for (var i = 0; i < nv; i++) {
        var lx = g.pos[i * 3], ly = g.pos[i * 3 + 1], lz = g.pos[i * 3 + 2], nx = g.nrm[i * 3], ny = g.nrm[i * 3 + 1], nz = g.nrm[i * 3 + 2];
        var x = item.x + lx * ca - ly * sa, y = item.y + lx * sa + ly * ca, wnx = nx * ca - ny * sa, wny = nx * sa + ny * ca, q = lightAt(x, y);
        P[i * 3] = x * IN; P[i * 3 + 1] = (z0 + lz) * IN; P[i * 3 + 2] = -y * IN;
        N[i * 3] = wnx; N[i * 3 + 1] = nz; N[i * 3 + 2] = -wny;
        /* up-facing surfaces take the most, sides a share of it, brighter toward the window; undersides and the insides
           of shelves stay dim, and bases darken at the floor */
        var up = Math.max(0, nz), dn = Math.max(0, -nz), sd = 1 - up - dn;
        var ao = (T.aoFloor + (1 - T.aoFloor) * ss(0, T.aoH, lz + (item.z || 0))) * (g.inner ? T.inner : 1) * (hosted ? 0.7 : 1);
        var k = up * T.top * (g.inner ? T.inner : 1), kd = k + (sd * T.side * (1 + T.dir * gs * (wnx * gx + wny * gy)) + dn * T.down) * ao, ke = k + (sd * T.side + dn * T.down) * ao;
        code(q[0] * kd, q[1] * kd, q[2] * kd, D, i * 4); code(q[3] * ke, q[4] * ke, q[5] * ke, E, i * 4);
        if (hide) {                                    /* cowhide: one unbroken mapping over a cushion's rounded edges (front and top agree along the rim), turning smoothly to the ends' */
          var wx = ss(0.5, 0.9, Math.abs(nx));
          UV[i * 2] = (lx + wx * ly) * 64; UV[i * 2 + 1] = (lz + (1 - wx) * ly) * 64;
        } else if (Math.abs(nz) > 0.7) { UV[i * 2] = ly * 64; UV[i * 2 + 1] = lx * 64; } else { UV[i * 2] = (lx + ly) * 64; UV[i * 2 + 1] = lz * 64; }     /* inches x 64, as the engine's own points */
      }
      var geo = new K.Geo();
      geo.setAttribute('position', new K.Attr(P, 3)); geo.setAttribute('normal', new K.Attr(N, 3)); geo.setAttribute('uv', new K.Attr(UV, 2));
      geo.setAttribute('aDay', new K.Attr(D, 4, true)); geo.setAttribute('aElec', new K.Attr(E, 4, true)); geo.setAttribute('aDd', new K.Attr(Z, 4, true)); geo.setAttribute('aDe', new K.Attr(Z, 4, true));
      geo.setIndex(new K.Attr(new Uint32Array(g.idx), 1));
      geo.computeBoundingSphere(); geo.computeBoundingBox();
      var known = world.look && world.look.mats && world.look.mats[g.mat];
      var m = new K.Mesh(geo, world.material(g.mat, zname, 'pts', { furn: known || { c: md.color, r: md.rough, m: md.metal, e: md.env, k: md.kind, a: md.alpha, map: md.map, fin: md.cowhide ? 'fin_cowhide' : md.cane ? 'fin_cane' : undefined } }));
      m.matrixAutoUpdate = false; m.userData.furn = item.id;
      if (m.material.transparent) m.renderOrder = 5;                         /* drawn after the room, as the engine does with its own glass */
      world.scene.add(m); meshes.push(m);
    });
    if (!item.host && def.shadow && def.shadow.k > 0) addShadow(item, def);
  }

  /* ---------------------------------------------------------------- contact shadow */
  function shadowTexture(shape, w, d, spread) {
    var key = shape + '|' + w.toFixed(1) + '|' + d.toFixed(1) + '|' + spread;
    if (shadowTex[key]) return shadowTex[key];
    var W = w + 2 * spread, D = d + 2 * spread, S = 128 / Math.max(W, D), cw = Math.max(16, Math.round(W * S)), ch = Math.max(16, Math.round(D * S));
    var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    var g = cv.getContext('2d'), off = 4096;
    g.shadowColor = 'rgba(0,0,0,1)'; g.shadowBlur = spread * S * 0.95; g.shadowOffsetX = off; g.fillStyle = '#000';
    g.beginPath();
    if (shape === 'circle') g.ellipse(cw / 2 - off, ch / 2, w / 2 * S * 0.96, d / 2 * S * 0.96, 0, 0, 7);
    else g.rect(cw / 2 - w / 2 * S * 0.97 - off, ch / 2 - d / 2 * S * 0.97, w * S * 0.97, d * S * 0.97);
    g.fill();
    var t = new K.CanvasTex(cv); t.needsUpdate = true;
    return (shadowTex[key] = t);
  }
  function addShadow(item, def) {
    var sp = def.shadow.spread, hw = def.w / 2 + sp, hd = def.d / 2 + sp, a = (item.rot || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), z = (FF + 0.13) * IN;
    var q = [[-hw, -hd, 0, 0], [hw, -hd, 1, 0], [hw, hd, 1, 1], [-hw, hd, 0, 1]], P = new Float32Array(12), UV = new Float32Array(8), N = new Float32Array(12);
    q.forEach(function (c, i) {
      var x = item.x + c[0] * ca - c[1] * sa, y = item.y + c[0] * sa + c[1] * ca;
      P[i * 3] = x * IN; P[i * 3 + 1] = z; P[i * 3 + 2] = -y * IN; UV[i * 2] = c[2]; UV[i * 2 + 1] = c[3]; N[i * 3 + 1] = 1;
    });
    var geo = new K.Geo();
    geo.setAttribute('position', new K.Attr(P, 3)); geo.setAttribute('normal', new K.Attr(N, 3)); geo.setAttribute('uv', new K.Attr(UV, 2));
    geo.setIndex(new K.Attr(new Uint32Array([0, 1, 2, 0, 2, 3]), 1)); geo.computeBoundingSphere();
    var mat = new K.Basic({ color: 0x000000, map: shadowTexture(def.shape, def.w, def.d, sp), transparent: true, opacity: def.shadow.k, depthWrite: false, toneMapped: false });
    var m = new K.Mesh(geo, mat); m.matrixAutoUpdate = false; m.renderOrder = 3;
    world.scene.add(m); decals.push(m);
  }

  /* ---------------------------------------------------------------- walking around it */
  function boxesFor(item) {
    var def = C.ITEMS[item.type], z0 = FF + (item.z || 0), z1 = z0 + def.h, r = ((item.rot || 0) % 360 + 360) % 360, out = [];
    if (def.solids) {                                 /* a piece made of several blocks (an L-shaped bed, a lamp's base and its shade) */
      def.solids.forEach(function (s) {
        var xs = [], ys = [];
        [[s[0], s[2]], [s[1], s[2]], [s[1], s[3]], [s[0], s[3]]].forEach(function (c) { var q = C.rot(c[0], c[1], r); xs.push(item.x + q[0]); ys.push(item.y + q[1]); });
        out.push([Math.min.apply(null, xs), Math.max.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, ys), z0 + s[4], z0 + s[5]]);
      });
      return out;
    }
    if (def.shape === 'rect' && r % 90 < 0.01) { var b = C.aabb(item); return [[b[0], b[1], b[2], b[3], z0, z1]]; }
    /* turned or round: cover it with 3 in rows, merged along x */
    var bb = C.aabb(item), s = 3, a = -r * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), hw = def.w / 2, hd = def.d / 2;
    for (var y = bb[2]; y < bb[3]; y += s) {
      var run = null;
      for (var x = bb[0]; x < bb[1] + s; x += s) {
        var dx = x + s / 2 - item.x, dy = y + s / 2 - item.y, lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
        var inside = x < bb[1] && (def.shape === 'circle' ? (lx * lx + ly * ly) <= (hw + 1) * (hw + 1) : Math.abs(lx) <= hw + 1 && Math.abs(ly) <= hd + 1);
        if (inside) { if (!run) run = [x, x + s]; else run[1] = x + s; }
        else if (run) { out.push([run[0], run[1], y, y + s, z0, z1]); run = null; }
      }
    }
    return out;
  }
  /* (site) what the little plan draws for a piece. The plan fills each of man.colliders as a rectangle of its own, so
     the 3 in walking rows of a turned or round piece came out as stripes (a hairline between rows) and stair steps.
     For the plan only: 1 in rows taken from the piece's own outline, each a quarter inch deeper on both sides so that
     neighbouring rows overlap and fill as one shape. Walking is not touched: it keeps boxesFor() (nav.solids, boxes
     and free cells), and the engine reads man.colliders only when it starts and when it draws the plan */
  function planBoxes(item) {
    var def = C.ITEMS[item.type], r = ((item.rot || 0) % 360 + 360) % 360;
    if (def.solids || (def.shape === 'rect' && r % 90 < 0.01)) return boxesFor(item);
    var z0 = FF + (item.z || 0), z1 = z0 + def.h, bb = C.aabb(item), s = 1, o = 0.25, a = -r * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), hw = def.w / 2, hd = def.d / 2, out = [];
    for (var y = bb[2]; y < bb[3]; y += s) {
      var run = null;
      for (var x = bb[0]; x < bb[1] + s; x += s) {
        var dx = x + s / 2 - item.x, dy = y + s / 2 - item.y, lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
        var inside = x < bb[1] && (def.shape === 'circle' ? (lx * lx + ly * ly) <= hw * hw : Math.abs(lx) <= hw && Math.abs(ly) <= hd);
        if (inside) { if (!run) run = [x, x + s]; else run[1] = x + s; }
        else if (run) { out.push([run[0], run[1], y - o, y + s + o, z0, z1]); run = null; }
      }
    }
    return out;
  }
  function refreshNav(items) {
    var body = function (o) { return o[5] > FF + 10 && o[4] < FF + 60; }, extra = [];
    items.forEach(function (it) { if (!it.host && C.ITEMS[it.type] && !C.ITEMS[it.type].flat) extra = extra.concat(boxesFor(it)); });
    nav.solids = base.solids.concat(extra);
    nav.boxes = base.boxes.concat(extra.filter(body));
    /* the same free-cell rule the engine uses when it starts */
    var g = nav.g, open = [];
    for (var n in world.doors) { var d = world.doors[n]; (d.def.built === 'open' ? d.colBuilt : d.colAlt).forEach(function (c) { open.push(c); }); }
    for (var j = 0; j < nav.ny; j++) for (var i = 0; i < nav.nx; i++) {
      var cx = (i + 0.5) * g, cy = (j + 0.5) * g, free = 1, k;
      for (k = 0; k < nav.boxes.length && free; k++) if (nav._hit(cx, cy, nav.boxes[k], nav.r + 0.6)) free = 0;
      for (k = 0; k < open.length && free; k++) if (nav._hit(cx, cy, open[k], nav.r + 0.6)) free = 0;
      nav.free[j * nav.nx + i] = free;
    }
    /* the little plan in the corner draws man.colliders: (site) each piece as one closed shape, planBoxes() */
    var shown = [];
    items.forEach(function (it) { if (!it.host && C.ITEMS[it.type] && !C.ITEMS[it.type].flat) shown = shown.concat(planBoxes(it)); });
    man.colliders = base.colliders.concat(shown.map(function (b) { return { x0: b[0], x1: b[1], y0: b[2], y1: b[3], z0: b[4], z1: b[5], door: null, tag: '', furn: 1 }; }));
    furnBoxes = extra;                               /* (site) kept for the walking layer below, which also takes the place of the planner's nav.cancel() here */
    reach();
  }

  /* ---------------------------------------------------------------- the website's walking layer */
  function cellOf(x, y) { return nav._cell(x, y); }
  /* keep only the free floor that connects (by the engine's own stepping rule) to the biggest walkable
     area: a pocket the furniture closes off is not somewhere to send anyone */
  function reach() {
    var nx = nav.nx, ny = nav.ny, n = nx * ny, f = nav.free, lab = new Int32Array(n), q = new Int32Array(n), best = 0, bestN = 0, id = 0, i, h, t, c, x, y, dx, dy, X, Y, k;
    for (i = 0; i < n; i++) {
      if (!f[i] || lab[i]) continue;
      id++; h = t = 0; q[t++] = i; lab[i] = id;
      while (h < t) {
        c = q[h++]; x = c % nx; y = (c / nx) | 0;
        for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          X = x + dx; Y = y + dy;
          if (X < 0 || Y < 0 || X >= nx || Y >= ny) continue;
          k = Y * nx + X;
          if (!f[k] || lab[k] || (dx && dy && (!f[y * nx + X] || !f[Y * nx + x]))) continue;
          lab[k] = id; q[t++] = k;
        }
      }
      if (t > bestN) { bestN = t; best = id; }
    }
    if (id > 1) for (i = 0; i < n; i++) if (f[i] && lab[i] !== best) f[i] = 0;
  }
  /* the free floor nearest to (x, y), inside `box` [x0, x1, y0, y1] when the room has any */
  function freeNear(x, y, box) {
    if (nav.free[cellOf(x, y)]) return [x, y];
    var nx = nav.nx, ny = nav.ny, g = nav.g, best = null, bd = 1e18, i, j, cx, cy, d;
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
      if (!nav.free[j * nx + i]) continue;
      cx = (i + 0.5) * g; cy = (j + 0.5) * g; d = (cx - x) * (cx - x) + (cy - y) * (cy - y);
      if (box && (cx < box[0] || cx > box[1] || cy < box[2] || cy > box[3])) d += 1e9;
      if (d < bd) { bd = d; best = [cx, cy]; }
    }
    return best;
  }
  /* the engine looks up to 58 in around a spot for free floor; with furniture in, look as far as it takes,
     so a path can always be planned (set on the nav object while furnished, removed with the furniture) */
  function nearAny(x, y) {
    var k = Object.getPrototypeOf(nav)._near.call(nav, x, y), c;
    if (k >= 0) return k;
    c = freeNear(x, y);
    return c ? cellOf(c[0], c[1]) : -1;
  }
  function inFurniture(x, y) {
    for (var k = 0; k < furnBoxes.length; k++) if (furnBoxes[k][5] > FF + 10 && furnBoxes[k][4] < FF + 60 && nav._hit(x, y, furnBoxes[k], nav.r)) return true;
    return false;
  }
  /* tour stops and room buttons: the model's own spot when its floor is free, else the nearest free floor
     in that room; `over` names a spot and a view for a room, [x, y, lookX, lookY, tip]. `tip` (degrees, optional)
     is how far the head tips down on arriving there, so the furniture sits in the picture and not under the toolbar */
  var tips = {};
  function stops(over) {
    tips = {};
    man.zones.forEach(function (z, i) {
      var v = (over && over[z.name]) || base.views[i], c = freeNear(v[0], v[1], z.box);
      z.view = c ? [c[0], c[1], v[2], v[3]] : base.views[i];
      if (c && isFinite(v[4])) tips[z.name] = +v[4];
    });
  }
  /* a walk that ends at a room's stop (its button, or a leg of the guided tour) ends with that tip of the head.
     The engine levels the head again as soon as the next walk starts; a look of the visitor's own always wins. */
  var tipRaf = 0;
  function tipTo(deg) {
    cancelAnimationFrame(tipRaf);
    var p0 = nav.pitch, p1 = deg * Math.PI / 180, last = p0, x = nav.x, y = nav.y, t0 = performance.now();
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { nav.pitch = p1; wt.invalidate(3); return; }
    (function step() {
      if (!cur || nav.path || nav.pitch !== last || nav.x !== x || nav.y !== y) return;
      var t = Math.min(1, (performance.now() - t0) / 700), e = t * t * (3 - 2 * t);
      nav.pitch = last = p0 + (p1 - p0) * e;
      wt.invalidate(2);
      if (t < 1) tipRaf = requestAnimationFrame(step);
    })();
  }
  function goTo(x, y, look, then) {                    /* set on the nav object while furnished, removed with the furniture */
    var tip, k, v;
    if (look) for (k = 0; k < man.zones.length; k++) {
      v = man.zones[k].view;
      if (v[0] === x && v[1] === y && v[2] === look[0] && v[3] === look[1] && tips[man.zones[k].name] !== undefined) tip = tips[man.zones[k].name];
    }
    return Object.getPrototypeOf(nav).goTo.call(nav, x, y, look, tip === undefined ? then : function () { if (cur) tipTo(tip); if (then) then(); });
  }
  /* a cold start: stand the visitor where this layout is best first seen, [x, y, lookX, lookY, tip] */
  function begin(s) {
    var c = freeNear(s[0], s[1]) || [nav.x, nav.y];
    wt.pose(c[0], c[1], Math.atan2(s[3] - c[1], s[2] - c[0]) * 180 / Math.PI, isFinite(s[4]) ? +s[4] : -0.04 * 180 / Math.PI);
  }
  /* the walk under way when the floor changes: where it was going and what was waiting on it */
  function walk() { return { dest: nav.path ? nav.path[nav.path.length - 1].slice() : null, look: nav.lookAt, then: nav.onArrive }; }
  /* a visitor standing where a piece lands slides to the nearest free floor, without turning their head
     (at once on a cold start, and for anyone who asked for less motion) */
  var slide = 0;
  function sidestep(c, now) {
    cancelAnimationFrame(slide);
    var x0 = nav.x, y0 = nav.y, lx = x0, ly = y0, t0 = performance.now(), ms = Math.min(700, 180 + 14 * Math.hypot(c[0] - x0, c[1] - y0));
    if (now || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { nav.x = c[0]; nav.y = c[1]; wt.invalidate(4); return; }
    (function step() {
      if (nav.path || nav.x !== lx || nav.y !== ly) return;                  /* they set off on their own: leave them to it */
      var t = Math.min(1, (performance.now() - t0) / ms), e = t * t * (3 - 2 * t);
      nav.x = lx = x0 + (c[0] - x0) * e; nav.y = ly = y0 + (c[1] - y0) * e;
      wt.invalidate(2);
      if (t < 1) slide = requestAnimationFrame(step);
    })();
  }
  /* after the floor changed: a walk (or a tour leg) in progress is planned again to the same place with what was
     waiting on it; someone standing still is only moved if a piece is now where they stand */
  function onward(w, place) {
    if (w.dest) {
      nav.path = null;
      if (!Object.getPrototypeOf(nav).goTo.call(nav, w.dest[0], w.dest[1], w.look, w.then)) { nav.cancel(); if (w.then) w.then(); }
    } else if (inFurniture(nav.x, nav.y)) {
      /* the nearest free floor in the room they stand in, as stops() does: the nearest by a straight line can lie
         behind a partition (The Marcos' futon by the bedroom wall would slide them through it) */
      var z = nav.zoneAt(), c = freeNear(nav.x, nav.y, z && z.box);
      if (c) sidestep(c, place);
    }
  }

  /* ---------------------------------------------------------------- apply a layout */
  function clear() {
    meshes.forEach(function (m) { world.scene.remove(m); m.geometry.dispose(); });
    decals.forEach(function (m) { world.scene.remove(m); m.geometry.dispose(); m.material.dispose(); });
    meshes = []; decals = [];
  }
  /* folding pieces (the futon) get a button that floats over them in the view */
  var flips = [], flipBox = null, flipRaf = 0, opts = {};
  function drawFlips() {
    if (!flipBox) {
      flipBox = document.createElement('div'); flipBox.id = 'furnFlips';
      var mk = document.getElementById('markers'), app = document.getElementById('app');
      if (mk && mk.parentNode) mk.parentNode.insertBefore(flipBox, mk.nextSibling); else (app || document.body).appendChild(flipBox);
    }
    var held = document.activeElement && flipBox.contains(document.activeElement) ? document.activeElement.getAttribute('data-item') : null;
    while (flipBox.firstChild) flipBox.removeChild(flipBox.firstChild);
    flips = [];
    (cur || []).forEach(function (it) {
      var d = C.ITEMS[it.type]; if (!d || !d.toggle) return;
      var w = document.createElement('div'), b = document.createElement('button');
      w.className = 'furn-flip'; w.style.display = 'none';
      b.type = 'button'; b.textContent = d.flip; b.setAttribute('aria-label', d.flip + ': ' + String(d.label || 'this piece').toLowerCase());
      b.setAttribute('data-item', it.id);
      b.addEventListener('click', function (e) { e.stopPropagation(); flipItem(it.id); });
      ['pointerenter', 'focus'].forEach(function (ev) { b.addEventListener(ev, function () { var id = folded(d.toggle); if (id) world.fetchLook(id).catch(function () {}); }); });     /* a hand on it: have the other state ready */
      w.appendChild(b); flipBox.appendChild(w); flips.push({ el: w, it: it, d: d });
      if (held === it.id) { w.style.display = ''; try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); } }   /* folded from the keyboard: the focus stays on the piece's button */
    });
    if (flips.length && !flipRaf) flipRaf = requestAnimationFrame(placeFlips);
  }
  /* is the straight line from the eye to p cut by a wall or a closed door? (the room's own solids, not the furniture) */
  function walled(e, p) {
    var d = [p[0] - e[0], p[1] - e[1], p[2] - e[2]];
    function cut(b) {
      var t0 = 0, t1 = 0.98, l, a, c, s;
      for (l = 0; l < 3; l++) {
        if (Math.abs(d[l]) < 1e-9) { if (e[l] < b[l * 2] || e[l] > b[l * 2 + 1]) return false; continue; }
        a = (b[l * 2] - e[l]) / d[l]; c = (b[l * 2 + 1] - e[l]) / d[l];
        if (a > c) { s = a; a = c; c = s; }
        t0 = Math.max(t0, a); t1 = Math.min(t1, c);
        if (t0 > t1) return false;
      }
      return true;
    }
    var k, dc;
    for (k = 0; k < base.solids.length; k++) if (cut(base.solids[k])) return true;
    dc = world.doorColliders(false);
    for (k = 0; k < dc.length; k++) if (cut([dc[k].c[0], dc[k].c[1], dc[k].c[2], dc[k].c[3], FF, FF + 82])) return true;
    return false;
  }
  function placeFlips() {
    flipRaf = 0;
    if (!flips.length || !world || !world.camera) return;
    flipRaf = requestAnimationFrame(placeFlips);
    var cv = document.getElementById('view'), bar = document.getElementById('bar'), w = cv.clientWidth, h = cv.clientHeight, eye = [nav.x, nav.y, FF + nav.eye];
    var floor = (bar ? bar.offsetTop : h) - 34;        /* the lowest the button may sit: clear of the toolbar, so it can still be pressed */
    flips.forEach(function (f) {
      var z = FF + Math.min(Math.max(f.d.h, 30), 46), v = new K.V3(f.it.x * IN, z * IN, -f.it.y * IN).project(world.camera);
      var show = v.z > -1 && v.z < 1 && Math.abs(v.x) < 0.94 && v.y > -1 && v.y < 0.9 &&
        Math.hypot(f.it.x - nav.x, f.it.y - nav.y) < 230 && !walled(eye, [f.it.x, f.it.y, z]);
      f.el.style.display = show ? '' : 'none';
      if (show) f.el.style.transform = 'translate(' + ((v.x + 1) / 2 * w).toFixed(1) + 'px,' + Math.min((1 - v.y) / 2 * h, floor).toFixed(1) + 'px) translate(-50%,-50%)';
    });
  }
  function flipItem(id) {
    var it = (cur || []).filter(function (o) { return o.id === id; })[0], d = it && C.ITEMS[it.type]; if (!d || !d.toggle || !base) return;
    var q = C.rot(0, d.shift || 0, it.rot || 0), o = opts, was = cur, id2 = folded(d.toggle);
    var go = function (L) { if (cur !== was || opts !== o) return; it.type = d.toggle; it.x += q[0]; it.y += q[1]; if (L) o.look = L; apply(cur, o); };
    /* its folded state is a look of its own; without one (or before it is in) the piece is built here */
    if (!id2) go(null); else world.fetchLook(id2).then(go, function () { go(null); });
  }
  /* the look for this interior with its folding piece as `type` ("..._flat" is folded) */
  function folded(type) { var b = opts.look && opts.look.id.replace(/-flat$/, ''); return b ? b + (/_flat$/.test(type) ? '-flat' : '') : null; }
  /* does a piece stand as it stood when its look was made? */
  function same(a, b) { var d = ((a.rot || 0) - (b.rot || 0)) % 360; return a.type === b.type && Math.abs(a.x - b.x) < 0.3 && Math.abs(a.y - b.y) < 0.3 && Math.abs((a.z || 0) - (b.z || 0)) < 0.3 && (Math.abs(d) < 0.3 || Math.abs(d) > 359.7); }
  /* items: the layout's pieces. o.stops: { zone: [x, y, lookX, lookY, tip] } standing spots that suit this layout.
     o.place: a cold start (the rooms are not on show yet): the visitor is stood at o.start, [x, y, lookX, lookY, tip],
     or, without one, moved off any piece at once instead of being walked out. o.look: the look made for this layout
     (world.fetchLook), whose light goes on the rooms; the one on show is kept without it. */
  function apply(items, o) {
    if (!init()) return false;
    try { return put(items, o); }
    catch (e) { try { release(); } catch (e2) {} throw e; }           /* never leave half a room of furniture behind */
  }
  function put(items, o) {
    opts = o || {};
    var w = walk();
    clear();
    if (!cur) cur = [];                                /* from here on there is something to release, should a step below fail */
    pictures();                                        /* first: a painting whose picture could not be drawn is marked there, and left out here */
    cur = items = (items || []).filter(function (it) { var d = it && C.ITEMS[it.type]; return d && !d.unseen && isFinite(it.x) && isFinite(it.y); });
    if (opts.look) world.showLook(opts.look);
    var made = {}; ((world.look && world.look.items) || []).forEach(function (b) { made[b.id] = b; });
    var there = {}; items.forEach(function (it) { if (made[it.id] && same(it, made[it.id])) there[it.id] = 1; });
    world.furnish(function (id) { return there[id]; });
    items.forEach(function (it) { if (!there[it.id]) buildItem(it); });
    refreshNav(items);
    nav._near = nearAny; nav.goTo = goTo;
    stops(opts.stops);
    if (opts.place && opts.start) begin(opts.start); else onward(w, opts.place);
    opts.place = false;
    world.queueProbes();
    wt.invalidate(6);
    drawFlips();
    return true;
  }
  /* take the furniture out and hand the engine back exactly what it started with */
  function release() {
    if (!world || !cur) return;
    var w = walk(), k;
    clear();
    for (k in shadowTex) shadowTex[k].dispose();
    shadowTex = {};
    world.furnish(null); world.dropFurniture();                   /* the look's pieces, and every material made for furniture */
    if (window.SSDecor) window.SSDecor.release(world);            /* the décor's pictures go with it */
    styleHooks('release');                                        /* and the interior styles' */
    for (k in FINISH) if (world.tex[FINISH[k].tex]) { world.tex[FINISH[k].tex].dispose(); delete world.tex[FINISH[k].tex]; }   /* and the finishes' */
    nav.solids = base.solids; nav.boxes = base.boxes; man.colliders = base.colliders; nav.free.set(base.free);
    man.zones.forEach(function (z, j) { z.view = base.views[j]; });
    delete nav._near; delete nav.goTo;
    cancelAnimationFrame(tipRaf);
    furnBoxes = []; cur = null; opts = {}; tips = {};
    drawFlips();
    onward(w);
    world.queueProbes();
    wt.invalidate(6);
  }

  /* ---------------------------------------------------------------- start */
  function init() {
    if (world) return true;
    var w = window.__wt;
    if (!(w && w.ready && w.K)) return false;           /* engine not up yet, or without the hook: leave the walkthrough as it is */
    wt = w; world = wt.world; nav = wt.nav; man = wt.man; K = wt.K; FF = man.FF;
    base = { colliders: man.colliders, boxes: nav.boxes, solids: nav.solids, free: nav.free.slice(), views: man.zones.map(function (z) { return z.view; }) };
    return true;
  }
  /* finishes the catalog flags but gives only a colour: cowhide (cushions of The Marcos' lounge chair) and cane (the
     dining chairs' backs). Each is a small picture drawn here once, repeated across the face (furn.js lays texture
     coordinates in the piece's inches, so `tile` is the picture's size in inches), and shown at its own colours */
  var FINISH = {
    cowhide: { tex: 'fin_cowhide', px: 512, tile: 30, draw: drawCowhide },
    cane: { tex: 'fin_cane', px: 128, tile: 1, draw: drawCane }
  };
  function lcg(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* a cream hide with five irregular caramel patches over about half of it (ragged outlines: a sum of
     waves of falling size round each centre, the edges softened); every patch is also drawn at its eight
     neighbours' offsets, so the picture repeats without a seam */
  function drawCowhide(g, n) {
    var r = lcg(4021), i, k, ox, oy, h;
    g.fillStyle = '#d2c7ba'; g.fillRect(0, 0, n, n);
    var spots = [[0.21, 0.27, 0.215, 1.2], [0.71, 0.17, 0.17, 0.9], [0.56, 0.65, 0.235, 1.25], [0.12, 0.8, 0.15, 1.0], [0.92, 0.58, 0.13, 0.8]];
    spots.forEach(function (sp, j) {
      var pts = [], m = 64, amp = [], ph = [];
      for (h = 2; h <= 9; h++) { amp.push((0.3 / Math.pow(h, 0.9)) * (0.6 + r() * 0.8)); ph.push(r() * 6.283); }
      for (i = 0; i < m; i++) {
        var t = i / m * Math.PI * 2, f = 1;
        for (h = 2; h <= 9; h++) f += amp[h - 2] * Math.sin(h * t + ph[h - 2]);
        var rr = sp[2] * n * Math.max(0.35, f);
        pts.push([Math.cos(t) * rr * sp[3], Math.sin(t) * rr / sp[3]]);
      }
      var col = ['#985121', '#9c5626', '#93501f', '#a05a2a', '#9a5423'][j];
      g.save(); g.shadowColor = col; g.shadowBlur = n / 170; g.fillStyle = col;
      for (ox = -1; ox <= 1; ox++) for (oy = -1; oy <= 1; oy++) {
        var cx = (sp[0] + ox) * n, cy = (sp[1] + oy) * n;
        g.beginPath();
        for (k = 0; k <= m; k++) {                                     /* a smooth closed outline through the midpoints */
          var a = pts[k % m], b = pts[(k + 1) % m], mx = cx + (a[0] + b[0]) / 2, my = cy + (a[1] + b[1]) / 2;
          if (k === 0) g.moveTo(mx, my); else g.quadraticCurveTo(cx + a[0], cy + a[1], mx, my);
        }
        g.closePath(); g.fill();
      }
      g.restore();
    });
    for (i = 0; i < n * n / 18; i++) {                                 /* the hair: fine short strokes, light and dark */
      g.fillStyle = r() > 0.5 ? 'rgba(255,248,236,.06)' : 'rgba(60,30,10,.06)';
      g.fillRect(r() * n, r() * n, 1, 3);
    }
  }
  /* rattan cane, an inch square: golden strands across and up at a half-inch pitch and two diagonals that cut the
     corners of each square, with the darker openings of woven cane between them */
  function drawCane(g, n) {
    var p = n / 2, w = n * 0.07, i, c;
    g.fillStyle = '#7d5a2b'; g.fillRect(0, 0, n, n);
    g.lineCap = 'butt';
    g.strokeStyle = '#c9a05a'; g.lineWidth = w;
    for (i = 0; i <= 2; i++) {
      g.beginPath(); g.moveTo(0, i * p); g.lineTo(n, i * p); g.stroke();
      g.beginPath(); g.moveTo(i * p, 0); g.lineTo(i * p, n); g.stroke();
    }
    g.strokeStyle = '#d2aa63'; g.lineWidth = w * 0.9;
    for (i = -4; i <= 4; i++) {
      c = i * p + p / 2;
      g.beginPath(); g.moveTo(c - n, -n); g.lineTo(c + 2 * n, 2 * n); g.stroke();      /* x - y = c */
      g.beginPath(); g.moveTo(c + n, -n); g.lineTo(c - 2 * n, 2 * n); g.stroke();      /* x + y = c */
    }
  }
  function finishes() {
    if (!world.tex || !K.CanvasTex) return;
    var like = world.tex.walnut || null;
    for (var k in FINISH) {
      var f = FINISH[k]; if (world.tex[f.tex]) continue;
      var cv = document.createElement('canvas'); cv.width = cv.height = f.px;
      var g = cv.getContext('2d'); if (!g) continue;                  /* no 2D canvas: that finish stays its plain colour */
      f.draw(g, f.px);
      var t = new K.CanvasTex(cv);
      if (like) t.colorSpace = like.colorSpace;
      t.wrapS = t.wrapT = 1000;                                        /* repeat */
      t.anisotropy = world.maxAniso || 1;
      t.repeat.set(1 / f.tile, 1 / f.tile);
      t.needsUpdate = true;
      world.tex[f.tex] = t;
    }
  }
  /* the pictures on the furniture, drawn once and kept in the engine's texture table, where the look's materials find them
     by name. The décor never takes the furniture down with it: if its pictures cannot be made, the furniture still goes in */
  function pictures() {
    try { if (window.SSDecor) window.SSDecor.textures(world, K); } catch (e) { console.error(e); }
    styleHooks('textures', K);
    try { finishes(); } catch (e) { console.error(e); }
  }
  /* (site) the interior styles (walkthrough/styles/<style>.js) draw their pictures as the décor does: each registers
     window.SSStyleHooks[<style>] = { textures: function (world, K) {...}, release: function (world) {...} }, and is
     called here beside SSDecor, inside a try, so a style's pictures can never take the furniture down */
  function styleHooks(what, K) {
    var H = window.SSStyleHooks || {};
    for (var id in H) {
      if (!H[id] || typeof H[id][what] !== 'function') continue;
      try { H[id][what](world, K); } catch (e) { console.error(e); }
    }
  }
  window.__furn = {
    apply: apply, clear: release, flip: flipItem, T: T,
    on: function () { return !!cur; },
    items: function () { return cur; }
  };
})();
