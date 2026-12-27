/* Puts one unit with one interior together for the light baker: the shell (walls, floor, ceilings, fixtures, doors), the
   furniture as high-detail meshes, the lamps and the garden outside.
     node scene.mjs <unit> <style|empty> <outDir>
   writes scene.txt (what is what), scene.bin (the numbers, little-endian) and scene.json (for pack.mjs). World metres,
   (x, z, -y) of the unit's inches. */
import fs from 'node:fs';
import path from 'node:path';
import { IN, loadShell, loadCatalog, layoutOf, hexLin, zoneAt } from './lib.mjs';
import { buildPiece, refine, Mesh } from './mesher.mjs';
import { finishOf, TINT, PICTURE, plainUnder } from './finish.mjs';
import { SHELL_ALBEDO, DENSITY, SOLAR } from './look.mjs';

/* ------------------------------------------------------------------ the shell's lightmap: every flat piece of it, repacked.
   Each piece has blocks of 8 texels to itself, a clear margin of 8 round it: maps.py keeps a brightness ceiling per block,
   and a dark piece must not share one with a bright neighbour */
export function packAtlas(shell, W = 2048, PAD = 8) {
  const aw = shell.man.atlas[0], ah = shell.man.atlas[1], charts = [];
  for (const b of shell.batches) {
    if (b.mode !== 'lm') continue;
    const want = DENSITY[b.mat] || 0.6, P = (i) => [b.pos[i * 3] / IN, b.pos[i * 3 + 1] / IN, b.pos[i * 3 + 2] / IN], sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], cross = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    const union = (n) => { const par = Int32Array.from({ length: n }, (_, i) => i), find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }; return { find, join: (a, c) => { par[find(a)] = find(c); } }; };
    /* pieces that hang together, and whether each lies in one plane */
    const I = union(b.nv); for (let t = 0; t < b.ni; t += 3) { I.join(b.idx[t], b.idx[t + 1]); I.join(b.idx[t], b.idx[t + 2]); }
    const by = new Map(); for (let t = 0; t < b.ni; t += 3) { const r = I.find(b.idx[t]); if (!by.has(r)) by.set(r, { tris: [], vs: new Set() }); const c = by.get(r); c.tris.push(t); for (let k = 0; k < 3; k++) c.vs.add(b.idx[t + k]); }
    const flat = [], bent = [];
    for (const c of by.values()) {
      const i0 = b.idx[c.tris[0]], n = [0, 1, 2].map((k) => b.nrm[i0 * 3 + k]), l = Math.hypot(...n) || 1; c.n = n.map((x) => x / l); c.d = dot(c.n, P(i0)); let ok = true;
      for (const i of c.vs) { const m = [0, 1, 2].map((k) => b.nrm[i * 3 + k]); if (dot(m, c.n) < 0.9995 * Math.hypot(...m) || Math.abs(dot(c.n, P(i)) - c.d) > 0.02) { ok = false; break; } } (ok ? flat : bent).push(c);
    }
    /* flat ones are laid out as they stand in the room, so that every point of the plane has one place however its
       triangles overlap; those of one plane that touch go together */
    for (const c of flat) { const a = Math.abs(c.n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], k = dot(a, c.n), v = sub(a, c.n.map((x) => x * k)), l = Math.hypot(...v); c.v = v.map((x) => x / l); c.u = cross(c.v, c.n); c.L = new Map(); c.box = [1e9, 1e9, -1e9, -1e9]; for (const i of c.vs) { const p = P(i), q = [dot(p, c.u) / want, dot(p, c.v) / want]; c.L.set(i, q); c.box[0] = Math.min(c.box[0], q[0]); c.box[1] = Math.min(c.box[1], q[1]); c.box[2] = Math.max(c.box[2], q[0]); c.box[3] = Math.max(c.box[3], q[1]); } }
    const J = union(flat.length); for (let i = 0; i < flat.length; i++) for (let j = 0; j < i; j++) { const p = flat[i], q = flat[j]; if (dot(p.n, q.n) > 0.9995 && Math.abs(p.d - q.d) < 0.02 && p.box[0] < q.box[2] + 1 && q.box[0] < p.box[2] + 1 && p.box[1] < q.box[3] + 1 && q.box[1] < p.box[3] + 1) J.join(i, j); }
    const G = new Map(); flat.forEach((c, i) => { const r = J.find(i); if (!G.has(r)) G.set(r, new Map()); for (const [v, q] of c.L) G.get(r).set(v, q); });
    const add = (L) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [u, v] of L.values()) { x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); } charts.push({ b, L, x0, y0, w: Math.ceil((x1 - x0 + 1 + 2 * PAD) / 8) * 8, h: Math.ceil((y1 - y0 + 1 + 2 * PAD) / 8) * 8 }); };
    for (const L of G.values()) add(L);
    /* the curved ones keep the way they were unrolled, at the scale we want */
    if (bent.length) {
      const U = (i) => [b.uv2[i * 2] * aw, b.uv2[i * 2 + 1] * ah], Q = union(b.nv), seen = new Map(), vs = []; let as = 0, au = 0;
      for (const c of bent) { for (const i of c.vs) { vs.push(i); const k = Math.round(b.uv2[i * 2] * aw * 16) + '_' + Math.round(b.uv2[i * 2 + 1] * ah * 16); if (seen.has(k)) Q.join(i, seen.get(k)); else seen.set(k, i); } for (const t of c.tris) { const [i, j, k] = [b.idx[t], b.idx[t + 1], b.idx[t + 2]]; Q.join(i, j); Q.join(i, k); const x = cross(sub(P(j), P(i)), sub(P(k), P(i))), [u, v, w] = [U(i), U(j), U(k)]; as += Math.hypot(...x); au += Math.abs((v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])); } }
      const s = Math.sqrt(as / Math.max(au, 1e-9)) / want, H = new Map(); for (const i of vs) { const r = Q.find(i), u = U(i); if (!H.has(r)) H.set(r, new Map()); H.get(r).set(i, [u[0] * s, u[1] * s]); } for (const L of H.values()) add(L);
    }
  }
  for (const c of charts) if (c.w > W || (c.h > c.w && c.h > 200)) { c.rot = true; [c.w, c.h] = [c.h, c.w]; }
  charts.sort((a, b) => b.h - a.h || b.w - a.w);
  const sky = new Int32Array(W); let H = 0;
  for (const c of charts) {
    let bx = 0, by = 1e9; for (let x = 0; x + c.w <= W; x += 8) { let m = 0; for (let k = x; k < x + c.w; k++) { if (sky[k] > m) m = sky[k]; if (m >= by) break; } if (m < by) { by = m; bx = x; } }
    c.x = bx; c.y = by; for (let k = bx; k < bx + c.w; k++) sky[k] = by + c.h; H = Math.max(H, by + c.h);
  }
  H = Math.ceil(H / 8) * 8;
  for (const b of shell.batches) if (b.mode === 'lm') b.lm = new Float32Array(b.nv * 2);
  for (const c of charts) for (const [i, q] of c.L) { let u = q[0] - c.x0 + PAD + 0.5, v = q[1] - c.y0 + PAD + 0.5; if (c.rot) [u, v] = [v, u]; c.b.lm[i * 2] = c.x + u; c.b.lm[i * 2 + 1] = c.y + v; }
  return { W, H, charts: charts.length, rects: charts.map((c) => [c.x, c.y, c.w, c.h]) };
}

/* a shell batch cut finer, so light carried by its points can change across it */
function refineShell(b, step) {
  const V = [], T = []; for (let i = 0; i < b.nv; i++) V.push([...b.pos.slice(i * 3, i * 3 + 3), ...b.nrm.slice(i * 3, i * 3 + 3), ...b.uv.slice(i * 2, i * 2 + 2)]);
  let tr = []; for (let i = 0; i < b.ni; i += 3) tr.push([b.idx[i], b.idx[i + 1], b.idx[i + 2]]);
  const d = (a, c) => Math.hypot(V[a][0] - V[c][0], V[a][1] - V[c][1], V[a][2] - V[c][2]);
  for (let pass = 0; pass < 8; pass++) {
    const mid = new Map(), nt = []; let any = false;
    const m = (a, c) => { if (d(a, c) <= step) return -1; const k = a < c ? a + '_' + c : c + '_' + a; if (mid.has(k)) return mid.get(k); any = true; const v = V[a].map((x, i) => (x + V[c][i]) / 2), l = Math.hypot(v[3], v[4], v[5]) || 1; v[3] /= l; v[4] /= l; v[5] /= l; V.push(v); mid.set(k, V.length - 1); return V.length - 1; };
    for (const [a, c, e] of tr) { const x = m(a, c), y = m(c, e), z = m(e, a), n = (x >= 0) + (y >= 0) + (z >= 0); if (!n) nt.push([a, c, e]); else if (n === 3) nt.push([a, x, z], [x, c, y], [z, y, e], [x, y, z]); else if (n === 1) { if (x >= 0) nt.push([a, x, e], [x, c, e]); else if (y >= 0) nt.push([a, c, y], [a, y, e]); else nt.push([a, c, z], [z, c, e]); } else if (x < 0) nt.push([z, y, e], [a, c, y], [a, y, z]); else if (y < 0) nt.push([a, x, z], [x, c, e], [x, e, z]); else nt.push([x, c, y], [a, x, y], [a, y, e]); }
    tr = nt; if (!any) break;
  }
  for (const t of tr) T.push(...t);
  const nv = V.length, o = { ...b, nv, ni: T.length, pos: new Float32Array(nv * 3), nrm: new Float32Array(nv * 3), uv: new Float32Array(nv * 2), idx: new Uint32Array(T) };
  V.forEach((v, i) => { o.pos.set(v.slice(0, 3), i * 3); o.nrm.set(v.slice(3, 6), i * 3); o.uv.set(v.slice(6, 8), i * 2); });
  return o;
}

/* small repairs, so that no daylight slips in where a house has none: the window reveals face into the opening, the slot
   beside the entry window is panelled, and the entry door shuts against a stop. Nothing moves and no size changes. */
export function mend(shell) {
  const quad = (mat, zone, c, n) => { const p = c.map(([x, y, z]) => [x * IN, z * IN, -y * IN]), m = [n[0], n[2], -n[1]], a = p[1].map((v, k) => v - p[0][k]), b = p[2].map((v, k) => v - p[0][k]), g = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], ok = g[0] * m[0] + g[1] * m[1] + g[2] * m[2] > 0; return { i: -1, mat, zone, mode: 'vtx', group: '', nv: 4, ni: 6, pos: new Float32Array(p.flat()), nrm: new Float32Array([m, m, m, m].flat()), uv: new Float32Array(c.flatMap(([x, y, z]) => (mat === 'walnut' ? [(x + y) / 192, z / 96] : [x + y, z]))), idx: new Uint32Array(ok ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) }; };
  for (const b of shell.batches) {
    /* some faces list their corners the wrong way round for the way they look, and would not be drawn */
    for (let t = 0; t < b.ni; t += 3) { const p = (k) => [0, 1, 2].map((q) => b.pos[b.idx[t + k] * 3 + q]), [A, B, D] = [p(0), p(1), p(2)], u = B.map((v, k) => v - A[k]), w = D.map((v, k) => v - A[k]), g = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; let d = 0; for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) d += g[q] * b.nrm[b.idx[t + k] * 3 + q]; if (d < 0) [b.idx[t + 1], b.idx[t + 2]] = [b.idx[t + 2], b.idx[t + 1]]; }
    /* the linings of the windows look into the opening */
    if (b.mat !== 'trim' && !(b.mat === 'siding' && b.zone !== 'ext')) continue; let y0 = 1e9, y1 = -1e9; for (let i = 0; i < b.nv; i++) { const y = -b.pos[i * 3 + 2] / IN; y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const mid = (y0 + y1) / 2, turn = new Set(); for (let t = 0; t < b.ni; t += 3) { const v = [0, 1, 2].map((k) => b.idx[t + k]), z = Math.max(...v.map((i) => b.pos[i * 3 + 1] / IN)); if (z < 40) continue; const y = v.reduce((s, i) => s - b.pos[i * 3 + 2] / IN / 3, 0), ny = -b.nrm[v[0] * 3 + 2], nz = b.nrm[v[0] * 3 + 1], out = Math.abs(ny) > 0.5 ? ny * (mid - y) < 0 : nz > 0.5; if (!out) continue; v.forEach((i) => turn.add(i)); [b.idx[t + 1], b.idx[t + 2]] = [b.idx[t + 2], b.idx[t + 1]]; }
    for (const i of turn) for (let k = 0; k < 3; k++) b.nrm[i * 3 + k] *= -1;
  }
  /* the smoke detectors were built inside out */
  for (const b of shell.batches) if (b.mat === 'fixture') {
    const C = [], at = (i) => [0, 1, 2].map((k) => b.pos[i * 3 + k]); for (let i = 0; i < b.nv; i++) { const p = at(i); let c = C.find((c) => Math.hypot(...p.map((v, k) => v - c.p[k])) < 8 * IN); if (!c) C.push(c = { p, v: [], lo: [...p], hi: [...p] }); c.v.push(i); p.forEach((v, k) => { c.lo[k] = Math.min(c.lo[k], v); c.hi[k] = Math.max(c.hi[k], v); }); }
    for (const c of C) { const m = c.lo.map((v, k) => (v + c.hi[k]) / 2); let out = 0; for (const i of c.v) out += at(i).reduce((s, v, k) => s + (v - m[k]) * b.nrm[i * 3 + k], 0); if (out > 0) continue; const S = new Set(c.v); for (const i of c.v) for (let k = 0; k < 3; k++) b.nrm[i * 3 + k] *= -1; for (let t = 0; t < b.ni; t += 3) if (S.has(b.idx[t])) [b.idx[t + 1], b.idx[t + 2]] = [b.idx[t + 2], b.idx[t + 1]]; }
  }
  /* the wall under each window is a panel of its own in the model, lit another way and with seams that daylight finds; it, and a
     slot left open beside the entry window, become part of the wall */
  const far = shell.man.L - 0.35, under = (b) => b.mode === 'vtx' && b.mat === 'walnut' && b.ni === 6 && [0, 1, 2, 3].every((i) => { const x = b.pos[i * 3] / IN; return x < 0.5 || Math.abs(x - far) < 0.1; }) && b.nv <= 6;
  shell.batches = shell.batches.filter((b) => !under(b));
  for (const [x, s, rects] of [[0.35, 1, [[4.5, 65, 0.8, 34.3], [64.5, 65, 34.3, 82.8]]], [far, -1, [[38, 98, 0.75, 34.3]]]]) {
    const wall = shell.batches.find((b) => b.mode === 'lm' && b.mat === 'walnut' && Array.from({ length: b.nv }, (_, i) => b.pos[i * 3] / IN).some((v) => Math.abs(v - x) < 0.02)), add = { pos: [], nrm: [], uv: [], uv2: [], idx: [] };
    rects.forEach(([y0, y1, z0, z1], r) => { [[y0, z0], [y1, z0], [y1, z1], [y0, z1]].forEach(([y, z]) => { add.pos.push(x * IN, z * IN, -y * IN); add.nrm.push(s, 0, 0); add.uv.push(s * y, z); add.uv2.push(0, 0); }); const k = wall.nv + r * 4; add.idx.push(...(s > 0 ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2])); });
    for (const n of ['pos', 'nrm', 'uv', 'uv2', 'idx']) if (wall[n]) { const T = wall[n].constructor, was = Array.from(wall[n]).slice(0, n === 'idx' ? wall.ni : wall.nv * (n === 'pos' || n === 'nrm' ? 3 : 2)); wall[n] = T.from([...was, ...add[n]]); }
    wall.nv += rects.length * 4; wall.ni += rects.length * 6;
  }
  /* the dark seal the entry door closes against; it keeps clear of the frame, whose far side is out in the daylight */
  const x = -6.72; for (const [y0, y1, z0, z1] of [[68.78, 103.22, 81.36, 81.96], [68.78, 68.84, 0.8, 81.96], [103.16, 103.22, 0.8, 81.96], [68.78, 103.22, 0.8, 1.33]]) shell.batches.push(quad('grille_dark', 'kit', [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], [1, 0, 0]));
  /* the frame round it runs from the room out into the day: its light picture stops beside the leaf, and what lies behind the leaf
     and outside is lit point by point, or a sliver of daylight would be smeared back into the room */
  const lip = -5.7; for (const b of shell.batches) if (b.mat === 'butter' && b.mode === 'lm' && b.zone === 'kit') for (let i = 0; i < b.nv; i++) if (b.pos[i * 3] < -6.5 * IN) b.pos[i * 3] = lip * IN;
  for (const [a, e] of [[-6.81, -6.73], [-6.71, lip]]) { for (const [y, n] of [[68.75, 1], [103.25, -1]]) shell.batches.push(quad('butter', 'kit', [[a, y, 0.75], [e, y, 0.75], [e, y, 82], [a, y, 82]], [0, n, 0])); shell.batches.push(quad('butter', 'kit', [[a, 68.75, 82], [e, 68.75, 82], [e, 103.25, 82], [a, 103.25, 82]], [0, 0, -1])); }
  /* its panes sit half way through the leaf: the sides of each opening are parted there, or daylight would run round them */
  for (const b of shell.batches) if (b.mat === 'butter' && b.group === 'door1') {
    const V = { pos: [...b.pos.subarray(0, b.nv * 3)], nrm: [...b.nrm.subarray(0, b.nv * 3)], uv: [...b.uv.subarray(0, b.nv * 2)] }, T = []; let nv = b.nv;
    const at = (i) => ({ p: [0, 1, 2].map((k) => V.pos[i * 3 + k]), n: [0, 1, 2].map((k) => V.nrm[i * 3 + k]), u: [0, 1].map((k) => V.uv[i * 2 + k]) }), mix = (a, c, t) => ({ p: a.p.map((v, k) => v + (c.p[k] - v) * t), n: a.n, u: a.u.map((v, k) => v + (c.u[k] - v) * t) });
    const cut = (poly, c, s) => { const o = []; poly.forEach((a, i) => { const e = poly[(i + 1) % poly.length], da = (a.p[0] - c) * s, de = (e.p[0] - c) * s; if (da >= 0) o.push(a); if (da * de < 0) o.push(mix(a, e, da / (da - de))); }); return o; };
    for (let t = 0; t < b.ni; t += 3) {
      const tri = [0, 1, 2].map((k) => at(b.idx[t + k])), n = tri[0].n, y = -tri[0].p[2] / IN, z = tri[0].p[1] / IN;
      const side = Math.abs(n[2]) > 0.5 ? Math.abs(y - 73) < 0.1 || Math.abs(y - 99) < 0.1 : Math.abs(n[1]) > 0.5 && z > 4 && z < 79; if (!side) { T.push(b.idx[t], b.idx[t + 1], b.idx[t + 2]); continue; }
      for (const poly of [cut(tri, -5.50 * IN, 1), cut(tri, -5.94 * IN, -1)]) { if (poly.length < 3) continue; const f = nv; for (const q of poly) { V.pos.push(...q.p); V.nrm.push(...q.n); V.uv.push(...q.u); nv++; } for (let k = 1; k + 1 < poly.length; k++) T.push(f, f + k, f + k + 1); }
    }
    Object.assign(b, { nv, ni: T.length, pos: new Float32Array(V.pos), nrm: new Float32Array(V.nrm), uv: new Float32Array(V.uv), idx: new Uint32Array(T) });
  }
  return shell;
}

export function buildScene(unit, style, log = () => {}) {
  const shell = mend(loadShell(unit)), man = shell.man, FF = man.FF, atlas = packAtlas(shell), meshes = [], mats = new Map(), lights = [];
  const addMat = (key, o) => { if (!mats.has(key)) mats.set(key, { id: mats.size, key, ...o }); return mats.get(key); };
  /* ---- the shell */
  for (const b0 of shell.batches) {
    const m = man.materials[b0.mat], ext = b0.zone === 'ext';
    const alb = SHELL_ALBEDO[b0.mat] || hexLin(m.color).map((c) => c * (m.metal > 0.5 ? 0.85 : 1));
    const kind = m.kind === 'glass' ? 1 : m.kind === 'led' || m.kind === 'glow' ? 2 : m.kind === 'lite' ? 0 : 0;
    const mt = addMat('s:' + b0.mat, { alb, kind, trans: m.kind === 'lite' ? 0.16 : 0, back: m.kind === 'lite' ? 0.45 * IN : 0, care: b0.mat === 'butter' ? 4 : ext ? 0.5 : 2 });      /* frosted panes let the day through; plain painted faces show every unevenness, so they get more care */
    const b = b0.mode === 'lm' || /^(ground_far|grass|fence)$/.test(b0.mat) ? b0 : refineShell(b0, (ext ? 16 : /^(winframe|glass|siding)$/.test(b0.mat) ? 5 : 2.5) * IN);
    meshes.push({ src: 'shell', batch: b0.i, mat: b0.mat, matId: mt.id, zone: b0.zone, group: b0.group, mode: b0.mode, nv: b.nv, pos: b.pos, nrm: b.nrm, uv: b.uv, lm: b0.lm || null, idx: b.idx, ext });
  }
  for (const l of man.lights) lights.push({ type: l.wide ? 'ball' : 'disc', p: [l.pos[0] * IN, l.pos[2] * IN, -l.pos[1] * IN], n: [l.n[0], l.n[2], -l.n[1]], r: l.r * IN, lm: l.lm, c: l.color, ext: l.ext });
  /* ---- the furniture */
  const ctx = loadCatalog(style), C = ctx.SSCatalog, L = layoutOf(unit, style, ctx); for (const k in TINT) if (C.MATS[k]) C.MATS[k].color = TINT[k];
  let em = 0; const lamps = [], defs = {}, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (const it of L.items) {
    const def = C.ITEMS[it.type], a = (it.rot || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), z0 = FF + (it.z || 0), zone = zoneAt(man, it.x, it.y).name;
    const piece = buildPiece(C, it.type, log), glows = [], lit = piece.some((g) => g.glow || C.MATS[g.mat].kind === 'glow');
    for (const g of piece) {
      const md = C.MATS[g.mat], F = finishOf(C, g.mat), pic = !!(md.map || md.cowhide || md.cane), nv = g.pos.length / 3, pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
      for (let i = 0; i < nv; i++) {
        const lx = g.pos[i * 3], ly = g.pos[i * 3 + 1], lz = g.pos[i * 3 + 2], nx = g.nrm[i * 3], ny = g.nrm[i * 3 + 1], nz = g.nrm[i * 3 + 2];
        pos[i * 3] = (it.x + lx * ca - ly * sa) * IN; pos[i * 3 + 1] = (z0 + lz) * IN; pos[i * 3 + 2] = -(it.y + lx * sa + ly * ca) * IN;
        nrm[i * 3] = nx * ca - ny * sa; nrm[i * 3 + 1] = nz; nrm[i * 3 + 2] = -(nx * sa + ny * ca);
        if (pic) {                                         /* a picture lies on a piece exactly as furn.js laid it */
          if (md.cowhide) { const w = ss(0.5, 0.9, Math.abs(nx)); uv[i * 2] = lx + w * ly; uv[i * 2 + 1] = lz + (1 - w) * ly; }
          else if (Math.abs(nz) > 0.7) { uv[i * 2] = ly; uv[i * 2 + 1] = lx; } else { uv[i * 2] = lx + ly; uv[i * 2 + 1] = lz; }
        } else { uv[i * 2] = g.uv[i * 2]; uv[i * 2 + 1] = g.uv[i * 2 + 1]; }
      }
      const kind = md.kind === 'glass' || md.alpha < 1 && md.glassEdge ? 1 : g.glow || md.kind === 'glow' ? 3 : 0;
      const veil = lit && !kind && /shade|linen|silk|paper$/.test(g.mat), mt = addMat('f:' + g.mat + (veil ? ':shade' : ''), { alb: albedoOf(md, g.mat), kind, trans: veil ? 0.42 : F.trans || 0, back: (veil ? (/^cabin_shade/.test(g.mat) ? 0.45 : 0.12) : F.back || 0) * IN, care: F.soft || F.organic ? 1 : 2 });      /* a shade glows with the light inside it */
      const mesh = { src: 'furn', item: it.id, type: it.type, mat: g.mat, matId: mt.id, zone, group: '', mode: 'vtx', nv, pos, nrm, uv, lm: null, idx: new Uint32Array(g.idx), two: g.two, pic, glow: g.glow };
      defs[g.mat] = { c: md.color, pc: md.map ? plainUnder(g.mat) : undefined, r: md.rough, m: md.metal, e: md.env, k: md.kind, a: md.alpha, map: md.map, fin: md.cowhide ? 'fin_cowhide' : md.cane ? 'fin_cane' : undefined, tex: F.tex || undefined, tile: F.tile, n: F.nrm, tn: F.tone === 1 ? undefined : F.tone, sh: F.sheen || undefined, co: F.coat || undefined, tw: F.two || undefined };
      meshes.push(mesh); if (kind === 3) glows.push(mesh);
    }
    if (glows.length) {
      const lm = def.light && def.light.lm ? def.light.lm : /candle/.test(it.type) ? 14 : 380, id = em++;
      for (const g of glows) { g.emitter = id; g.lamp = lamps.length; }
      lights.push({ type: 'mesh', id, lm, c: /candle/.test(it.type) ? [1, 0.62, 0.28] : [1, 0.83, 0.62] });
      let area = 0; const c = [0, 0, 0]; for (const g of glows) for (let i = 0; i < g.idx.length; i += 3) { const p = [0, 1, 2].map((k) => [0, 1, 2].map((z) => g.pos[g.idx[i + k] * 3 + z])), u = [0, 1, 2].map((z) => p[1][z] - p[0][z]), v = [0, 1, 2].map((z) => p[2][z] - p[0][z]), a = 0.5 * Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); area += a; for (let z = 0; z < 3; z++) c[z] += a * (p[0][z] + p[1][z] + p[2][z]) / 3; }
      lamps.push({ item: it.id, zone, lm, c: /candle/.test(it.type) ? [1, 0.62, 0.28] : [1, 0.83, 0.62], p: c.map((x) => +(x / area).toFixed(3)), area: +area.toFixed(5), mats: glows.map((g) => g.mat) });
    }
  }
  return { unit, style, man, shell, atlas, meshes, mats: [...mats.values()], lights, lamps, defs, L, C, ctx };
}
export function albedoOf(md, mat = '') { const p = PICTURE[md.map || (md.cowhide ? 'fin_cowhide' : md.cane ? 'fin_cane' : '')], under = p && md.map ? hexLin(plainUnder(mat) || md.color) : [1, 1, 1], c = p ? p.map((x, i) => x * under[i]) : hexLin(md.fallback || md.color); return c.map((x) => Math.min(0.88, x * (md.metal > 0.5 ? 0.8 : 1))); }

export function writeScene(S, dir) {
  fs.mkdirSync(dir, { recursive: true });
  let nv = 0, ni = 0; for (const m of S.meshes) { m.v0 = nv; m.i0 = ni; nv += m.nv; ni += m.idx.length; }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), lm = new Float32Array(nv * 2).fill(-1), flag = new Uint8Array(nv), idx = new Uint32Array(ni), tm = new Uint16Array(ni / 3), te = new Int16Array(ni / 3).fill(-1);
  for (const m of S.meshes) {
    pos.set(m.pos, m.v0 * 3); nrm.set(m.nrm, m.v0 * 3); if (m.lm) lm.set(m.lm, m.v0 * 2);
    flag.fill(m.mode === 'lm' ? 1 : m.ext ? 3 : 2, m.v0, m.v0 + m.nv);
    for (let i = 0; i < m.idx.length; i++) idx[m.i0 + i] = m.idx[i] + m.v0;
    tm.fill(m.matId, m.i0 / 3, (m.i0 + m.idx.length) / 3); if (m.emitter !== undefined) te.fill(m.emitter, m.i0 / 3, (m.i0 + m.idx.length) / 3);
  }
  const sun = S.man.sun.dir, sl = Math.hypot(...sun), T = [];
  T.push(`atlas ${S.atlas.W} ${S.atlas.H}`, `verts ${nv}`, `tris ${ni / 3}`);
  T.push(`sun ${sun[0] / sl} ${sun[2] / sl} ${-sun[1] / sl} ${SOLAR.sun.join(' ')}`, `sky ${SOLAR.zenith.join(' ')} ${SOLAR.horizon.join(' ')} ${SOLAR.glow}`);
  /* one broken point would spread through every bounce of the light: stop here instead */
  for (const m of S.meshes) for (let i = 0; i < m.nv; i++) if (!(Math.abs(m.pos[i * 3]) + Math.abs(m.pos[i * 3 + 1]) + Math.abs(m.pos[i * 3 + 2]) < 1e3 && Math.hypot(m.nrm[i * 3], m.nrm[i * 3 + 1], m.nrm[i * 3 + 2]) > 0.5)) throw new Error(`${m.src} ${m.type || ''} ${m.mat}: point ${i} has no place or no direction`);
  for (const m of S.mats) T.push(`mat ${m.id} ${m.kind} ${m.alb.map((x) => x.toFixed(4)).join(' ')} ${m.trans} ${m.back} ${m.care || 1} ${m.key}`);
  for (const l of S.lights) T.push(l.type === 'mesh' ? `lmesh ${l.id} ${l.lm} ${l.c.join(' ')}` : `l${l.type} ${l.p.join(' ')} ${l.n.join(' ')} ${l.r} ${l.lm} ${l.c.join(' ')}`);
  for (const m of S.meshes) if (m.src === 'shell' && S.man.materials[m.mat].kind === 'glass') {      /* the windows, as openings to aim at */
    const b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < m.nv; i++) for (let k = 0; k < 3; k++) { b[k * 2] = Math.min(b[k * 2], m.pos[i * 3 + k]); b[k * 2 + 1] = Math.max(b[k * 2 + 1], m.pos[i * 3 + k]); }
    if (m.zone !== 'bath') T.push(`portal ${(b[0] + b[1]) / 2} ${b[2]} ${b[3]} ${b[4]} ${b[5]}`);
  }
  for (const n in S.man.doors) { const d = S.man.doors[n], g = S.meshes.filter((m) => m.group === n); if (!g.length) continue; T.push(d.type === 'hinge' ? `door ${n} hinge ${d.pivot[0] * IN} ${-d.pivot[1] * IN} ${d.angle}` : `door ${n} slide ${d.slide[0] * IN} ${d.slide[2] * IN} ${-d.slide[1] * IN}`); for (const m of g) T.push(`doorpart ${n} ${m.v0} ${m.nv}`); }
  T.push(`field ${Math.ceil(S.man.L / 4)} ${Math.ceil(S.man.W / 4)} ${4 * IN} ${S.man.FF * IN}`);
  for (const z of S.man.zones) T.push(`zone ${z.name} ${z.box.map((x) => x * IN).join(' ')}`);
  fs.writeFileSync(path.join(dir, 'scene.txt'), T.join('\n') + '\n');
  const parts = [pos, nrm, lm, flag, new Uint8Array((4 - (flag.length % 4)) % 4), idx, tm, te];
  fs.writeFileSync(path.join(dir, 'scene.bin'), Buffer.concat(parts.map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))));
  const uv = new Float32Array(nv * 2); for (const m of S.meshes) uv.set(m.uv, m.v0 * 2); fs.writeFileSync(path.join(dir, 'uv.f32'), Buffer.from(uv.buffer));
  const doors = Object.keys(S.man.doors).map((n) => { const v = S.meshes.filter((m) => m.group === n).map((m) => [m.v0, m.nv]); return { name: n, verts: v, count: v.reduce((a, x) => a + x[1], 0) }; }).filter((d) => d.count);
  fs.writeFileSync(path.join(dir, 'scene.json'), JSON.stringify({ unit: S.unit, style: S.style, atlas: S.atlas, nv, nt: ni / 3, doors, items: S.L.items, field: { nx: Math.ceil(S.man.L / 4), ny: Math.ceil(S.man.W / 4), cell: 4 }, lamps: S.lamps, defs: S.defs, meshes: S.meshes.map((m) => ({ src: m.src, batch: m.batch, item: m.item, type: m.type, mat: m.mat, zone: m.zone, group: m.group, mode: m.mode, two: m.two, pic: m.pic, lamp: m.lamp, v0: m.v0, nv: m.nv, i0: m.i0, ni: m.idx.length })) }));
  return { nv, nt: ni / 3 };
}

if (process.argv[1] && process.argv[1].endsWith('scene.mjs')) {
  const [unit, style, dir] = process.argv.slice(2), t0 = Date.now(), S = buildScene(unit, style, (s) => console.log('  !', s)), n = writeScene(S, dir);
  const by = {}; for (const m of S.meshes) if (m.src === 'furn') by[m.type] = (by[m.type] || 0) + m.nv;
  console.log(`${unit} ${style}: ${n.nv} points, ${n.nt} triangles, atlas ${S.atlas.W}x${S.atlas.H} (${S.atlas.charts} charts), ${S.lights.length} lights, ${Date.now() - t0} ms`);
  console.log('  ' + Object.entries(by).sort((a, b) => b[1] - a[1]).map((e) => e.join(':')).join(' '));
}
