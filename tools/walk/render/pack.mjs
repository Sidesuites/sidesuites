/* Turns a baked scene into what the page loads: the furniture and the small parts of the rooms, thinned where neither
   their shape nor the light on them needs the points, and compressed.
     node pack.mjs <bakeDir> <outDir> <look>      -> <look>.bin
     node pack.mjs --shell <unit> <outDir>        -> shell.bin (walls, floors and ceilings; the same for every look)
   File: "SSW1", header length, header (JSON), then the streams, each compressed by meshoptimizer, deflated together. */
import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'fflate';
import { MeshoptSimplifier as Simp, MeshoptEncoder as Enc } from 'meshoptimizer';
import { IN, loadShell, zoneAt } from './lib.mjs';
import { packAtlas, mend } from './scene.mjs';
await Simp.ready; await Enc.ready;

export const ORG = [-1, -0.5, -4.5], SCL = 16 / 65535;                      /* where whole numbers start, and what one is worth (m) */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), u8 = (x) => clamp(Math.round(x), 0, 255), i16 = (x) => clamp(Math.round(x), -32768, 32767);
const s8 = (x) => clamp(Math.round(clamp(x, -1, 1) * 15.75) * 8, -120, 120);              /* the way light comes, in steps of 1/16 */
/* light: the square root of each colour's share, under a shared power of two (log2 from -14 to 6) */
export function rgbe(r, g, b, out, o) { const m = Math.max(r, g, b, 1e-7), e = clamp(Math.ceil((Math.log2(m) + 14) / 20 * 255), 0, 255), k = Math.pow(2, e / 255 * 20 - 14); out[o] = u8(Math.sqrt(Math.max(0, r) / k) * 255); out[o + 1] = u8(Math.sqrt(Math.max(0, g) / k) * 255); out[o + 2] = u8(Math.sqrt(Math.max(0, b) / k) * 255); out[o + 3] = e; }
function file(head, streams, name) {
  const bufs = []; let at = 0; head.streams = {};
  for (const s of streams) {
    const src = new Uint8Array(s.data.buffer, s.data.byteOffset, s.data.byteLength), enc = s.mode === 'raw' ? src : Enc.encodeGltfBuffer(src, s.count, s.size, s.mode, 0);
    head.streams[s.name] = { at, len: enc.length, count: s.count, size: s.size, mode: s.mode, filter: s.filter }; bufs.push(Buffer.from(enc)); at += enc.length; const pad = (4 - (at % 4)) % 4; if (pad) { bufs.push(Buffer.alloc(pad)); at += pad; }
  }
  let j = Buffer.from(JSON.stringify(head)); if (j.length % 4) j = Buffer.concat([j, Buffer.alloc(4 - (j.length % 4), 32)]);
  const h = Buffer.alloc(8); h.write('SSW1', 0); h.writeUInt32LE(j.length, 4);
  fs.mkdirSync(path.dirname(name), { recursive: true }); fs.writeFileSync(name, Buffer.concat([h, j, deflateSync(Buffer.concat(bufs), { level: 9 })])); return fs.statSync(name).size;
}

/* ------------------------------------------------------------------ the shell's big flat pieces */
/* The model's walls, floors and ceilings are cut into pieces whose seams do not all meet: hairline slivers, and corners
   that end half way along a neighbour's edge. Drawn, they let specks of daylight through. Here corners are
   set on a grid of a fortieth of an inch, slivers go, and an edge with somebody's corner on it is divided there. */
export function seal(S) {
  const GRID = 0.025, NEAR = 0.024, ON = 0.006, C = 4, pts = [], was = [], fine = new Map(), wide = new Map(), cellOf = (p, c) => p.map((v) => Math.floor(v / c)), put = (m, k, v) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); }, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const weld = (p) => { const g = p.map((v) => Math.round(v / GRID)), k = g.join(); let i = fine.get(k); if (i === undefined) { i = pts.length; pts.push(g.map((v) => v * GRID)); was.push(p); fine.set(k, i); put(wide, cellOf(pts[i], C).join(), i); } return i; };
  const L = S.batches.filter((b) => b.mode === 'lm'), ids = L.map((b) => Uint32Array.from({ length: b.nv }, (_, i) => weld([0, 1, 2].map((k) => b.pos[i * 3 + k] / IN))));
  /* how far a corner is from an edge: as the model has it, or on the grid, whichever is closer */
  const off = (Q, a, b, i) => { const A = Q[a], B = Q[b], p = Q[i], l2 = dist(A, B) ** 2, u = ((p[0] - A[0]) * (B[0] - A[0]) + (p[1] - A[1]) * (B[1] - A[1]) + (p[2] - A[2]) * (B[2] - A[2])) / l2; return dist(p, A.map((v, q) => v + (B[q] - v) * u)); };
  const onEdge = (a, b) => { const A = pts[a], B = pts[b], l = dist(A, B), hit = [], tried = new Set(); if (l < 0.05) return hit; const n = Math.ceil(l / C) + 1;
    for (let s = 0; s <= n; s++) { const c = cellOf(A.map((v, k) => v + (B[k] - v) * s / n), C); for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) { const k = `${c[0] + x},${c[1] + y},${c[2] + z}`; if (tried.has(k)) continue; tried.add(k); for (const i of wide.get(k) || []) { if (i === a || i === b) continue; const p = pts[i], u = ((p[0] - A[0]) * (B[0] - A[0]) + (p[1] - A[1]) * (B[1] - A[1]) + (p[2] - A[2]) * (B[2] - A[2])) / l / l; if (u * l < NEAR || (1 - u) * l < NEAR) continue; if (Math.min(off(pts, a, b, i), off(was, a, b, i)) < ON) hit.push([i, u]); } } }
    return hit.sort((p, q) => p[1] - q[1]); };
  const memo = new Map(), on = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (!memo.has(k)) memo.set(k, a < b ? onEdge(a, b) : onEdge(b, a)); return memo.get(k); };
  const edge = (a, b, used) => { const h = on(a, b).filter((e) => !used.includes(e[0])), m = h[h.length >> 1]; return m ? [m[0], a < b ? m[1] : 1 - m[1]] : null; };
  /* a sliver may go only where its third corner divides the long edge, so that the neighbour closes the gap: the same test for both */
  const thin = (t) => [0, 1, 2].some((k) => on(t[k].id, t[(k + 1) % 3].id).some((e) => e[0] === t[(k + 2) % 3].id));
  let cut = 0, gone = 0, skirt = 0;
  L.forEach((b, q) => {
    const at = (i) => ({ id: ids[q][i], n: [0, 1, 2].map((k) => b.nrm[i * 3 + k]), u: [0, 1].map((k) => b.uv[i * 2 + k]), l: [0, 1].map((k) => b.lm[i * 2 + k]) }), mix = (a, c, id, t) => ({ id, n: a.n.map((v, k) => v + (c.n[k] - v) * t), u: a.u.map((v, k) => v + (c.u[k] - v) * t), l: a.l.map((v, k) => v + (c.l[k] - v) * t) });
    const V = [], T = [], seen = new Map(), out = (v) => { const k = [v.id, ...v.n.map((x) => x.toFixed(3)), ...v.u.map((x) => x.toFixed(4)), ...v.l.map((x) => x.toFixed(2))].join(); let i = seen.get(k); if (i === undefined) { i = V.length; V.push(v); seen.set(k, i); } return i; };
    /* `used`: a corner divides a piece once, so that needles cannot go back and forth between two of them */
    const add = (t, used) => { if (t[0].id === t[1].id || t[1].id === t[2].id || t[2].id === t[0].id || thin(t)) { gone++; return; } for (let k = 0; k < 3; k++) { const a = t[k], c = t[(k + 1) % 3], o = t[(k + 2) % 3], h = edge(a.id, c.id, used); if (!h) continue; const m = mix(a, c, h[0], h[1]), u = [...used, m.id]; cut++; add([a, m, o], u); add([m, c, o], u); return; } T.push(...t.map(out)); };
    for (let t = 0; t < b.ni; t += 3) { const v = [at(b.idx[t]), at(b.idx[t + 1]), at(b.idx[t + 2])]; add(v, v.map((q) => q.id)); }
    Object.assign(b, { nv: V.length, ni: T.length, pos: Float32Array.from(V.flatMap((v) => pts[v.id].map((x) => x * IN))), nrm: Float32Array.from(V.flatMap((v) => v.n)), uv: Float32Array.from(V.flatMap((v) => v.u)), lm: Float32Array.from(V.flatMap((v) => v.l)), idx: Uint32Array.from(T) }); b.ids = V.map((v) => v.id);
  });
  /* the curved felt and the flat walls at its ends follow the same curve in different steps, up to 0.03 in apart: a strip runs on from the
     felt's end 0.15 in into the wall (moving the felt's own corners would part it from the panel below and the ceiling above) */
  const uses = new Map(), name = (a, b) => (a < b ? a + '_' + b : b + '_' + a); for (const b of L) for (let t = 0; t < b.ni; t++) { const n = t % 3 === 2 ? t - 2 : t + 1, k = name(b.ids[b.idx[t]], b.ids[b.idx[n]]); uses.set(k, (uses.get(k) || 0) + 1); }
  for (const b of L) {
    if (/felt/.test(b.mat)) {
      const pos = [...b.pos], nrm = [...b.nrm], uv = [...b.uv], lm = [...b.lm], idx = [...b.idx], end = new Map();
      const on = (v, d) => { let e = end.get(v); if (e === undefined) { e = pos.length / 3; end.set(v, e); pos.push(b.pos[v * 3] + d * 0.15 * IN, b.pos[v * 3 + 1], b.pos[v * 3 + 2]); nrm.push(b.nrm[v * 3], b.nrm[v * 3 + 1], b.nrm[v * 3 + 2]); uv.push(b.uv[v * 2], b.uv[v * 2 + 1]); lm.push(b.lm[v * 2], b.lm[v * 2 + 1]); } return e; };
      for (let t = 0; t < b.ni; t++) {
        const n = t % 3 === 2 ? t - 2 : t + 1, o = t - (t % 3) + ((t % 3) + 2) % 3, [i, j, k] = [b.idx[t], b.idx[n], b.idx[o]], x = pts[b.ids[i]][0], d = x - pts[b.ids[k]][0];
        if (uses.get(name(b.ids[i], b.ids[j])) !== 1 || Math.abs(x - pts[b.ids[j]][0]) > 0.001 || Math.abs(d) < 0.3) continue;
        const p = on(i, Math.sign(d)), q = on(j, Math.sign(d)); idx.push(j, i, p, j, p, q); skirt++;
      }
      Object.assign(b, { nv: pos.length / 3, ni: idx.length, pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), uv: Float32Array.from(uv), lm: Float32Array.from(lm), idx: Uint32Array.from(idx) });
    }
    delete b.ids;
  }
  return { cut, gone, skirt };
}

export function packShell(unit, out) {
  const S = mend(loadShell(unit)), atlas = packAtlas(S), mended = seal(S), P = [], N = [], U = [], L = [], I = [], parts = [];
  for (const b of S.batches) { if (b.mode !== 'lm') continue; const v0 = P.length / 3; parts.push({ mat: b.mat, zone: b.zone, i0: I.length, ni: b.ni, v0, nv: b.nv }); P.push(...b.pos); N.push(...b.nrm); U.push(...b.uv); for (let i = 0; i < b.nv; i++) L.push(b.lm[i * 2] / atlas.W, b.lm[i * 2 + 1] / atlas.H); for (const i of b.idx) I.push(i + v0); }
  const nv = P.length / 3, nrm = new Int16Array(nv * 4), lm = new Uint16Array(L.map((x) => Math.round(x * 65535)));
  for (let i = 0; i < nv; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) nrm[i * 4 + k] = Math.round(N[i * 3 + k] / l * 32767); }
  const n = file({ unit, atlas: [atlas.W, atlas.H], nv, ni: I.length, parts }, [{ name: 'pos', data: new Float32Array(P), count: nv, size: 12, mode: 'ATTRIBUTES' }, { name: 'nrm', data: nrm, count: nv, size: 8, mode: 'ATTRIBUTES' }, { name: 'uv', data: new Float32Array(U), count: nv, size: 8, mode: 'ATTRIBUTES' }, { name: 'lm', data: lm, count: nv, size: 4, mode: 'ATTRIBUTES' }, { name: 'idx', data: new Uint32Array(I), count: I.length, size: 4, mode: 'INDICES' }], path.join(out, 'shell.bin'));
  console.log(`${unit} shell: ${nv} points, ${I.length / 3} triangles, ${(n / 1024).toFixed(0)} KB; ${mended.gone} slivers dropped, ${mended.cut} edges divided, ${mended.skirt} strips run from the felt into the walls`);
}

/* the grid of light at standing height, which the page's eye adapts to. A cell inside a wardrobe, or in the gap behind one,
   says nothing about how bright the room looks there: it takes what is beside it. Then a little blur, within each room,
   so that the exposure follows the light without steps */
function calmField(F, back, J) {
  const { nx, ny, cell } = J.field, man = loadShell(J.unit).man, n = nx * ny, zone = Array.from({ length: n }, (_, i) => zoneAt(man, ((i % nx) + 0.5) * cell, (Math.floor(i / nx) + 0.5) * cell)?.name), lum = (i, o) => F[i * 6 + o] * 0.2126 + F[i * 6 + o + 1] * 0.7152 + F[i * 6 + o + 2] * 0.0722;
  const near = (i, r, f) => { const x = i % nx, y = (i / nx) | 0; for (let b = Math.max(0, y - r); b <= Math.min(ny - 1, y + r); b++) for (let a = Math.max(0, x - r); a <= Math.min(nx - 1, x + r); a++) f(b * nx + a, (a - x) ** 2 + (b - y) ** 2); };
  const open = Array.from({ length: n }, (_, i) => back[i] < 26), ok = open.map((o, i) => { if (!o) return false; return [0, 3].every((k) => { const v = []; near(i, 4, (j) => { if (open[j] && zone[j] === zone[i]) v.push(lum(j, k)); }); v.sort((p, q) => p - q); return lum(i, k) >= 0.45 * v[Math.floor(v.length * 0.6)]; }); });
  for (let pass = 0; pass < 60 && ok.includes(false); pass++) { const next = []; for (let i = 0; i < n; i++) if (!ok[i]) { const s = new Float64Array(6); let w = 0; for (const same of [true, false]) { if (w) break; near(i, 1, (j) => { if (ok[j] && (!same || zone[j] === zone[i])) { w++; for (let k = 0; k < 6; k++) s[k] += F[j * 6 + k]; } }); if (pass < 12) break; } if (w) next.push([i, s, w]); } for (const [i, s, w] of next) { ok[i] = true; for (let k = 0; k < 6; k++) F[i * 6 + k] = s[k] / w; } }
  const out = new Float32Array(F.length); for (let i = 0; i < n; i++) { const s = new Float64Array(6); let w = 0; near(i, 5, (j, d) => { if (zone[j] !== zone[i]) return; const g = Math.exp(-d / 10); w += g; for (let k = 0; k < 6; k++) s[k] += g * Math.log(Math.max(1e-7, F[j * 6 + k])); }); for (let k = 0; k < 6; k++) out[i * 6 + k] = Math.exp(s[k] / w); } return out;
}
/* light on points comes out a little uneven, each point having looked round on its own. A point that stands out from all
   its neighbours is a stray and takes their light; then, along a surface, the light is evened out;
   not across an edge or a fold, and not where the light itself changes quickly (the edge of a shadow) */
function calm(n, T, P, N, sets, passes) {
  const key = new Map(), rep = new Uint32Array(n), nb = [], q = (v, s) => Math.round(v * s); let m = 0;
  for (let i = 0; i < n; i++) { const k = q(P[i * 3], 2500) + ',' + q(P[i * 3 + 1], 2500) + ',' + q(P[i * 3 + 2], 2500) + ',' + q(N[i * 3], 5) + ',' + q(N[i * 3 + 1], 5) + ',' + q(N[i * 3 + 2], 5); let r = key.get(k); if (r === undefined) { r = m++; key.set(k, r); nb.push([]); } rep[i] = r; }
  const nor = new Float32Array(m * 3), cnt = new Float32Array(m); for (let i = 0; i < n; i++) { cnt[rep[i]]++; for (let z = 0; z < 3; z++) nor[rep[i] * 3 + z] += N[i * 3 + z]; } for (let i = 0; i < m; i++) { const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let z = 0; z < 3; z++) nor[i * 3 + z] /= l; }
  for (const t of T) for (let k = 0; k < 3; k++) { const a = rep[t[k]], b = rep[t[(k + 1) % 3]]; if (a === b) continue; const c = nor[a * 3] * nor[b * 3] + nor[a * 3 + 1] * nor[b * 3 + 1] + nor[a * 3 + 2] * nor[b * 3 + 2]; if (c < 0.7) continue; const w = Math.pow(c, 10); if (!nb[a].some((e) => e[0] === b)) { nb[a].push([b, w]); nb[b].push([a, w]); } }
  for (const [L, D] of sets) {
    let A = new Float64Array(m * 6); for (let i = 0; i < n; i++) for (let z = 0; z < 3; z++) { A[rep[i] * 6 + z] += L[i * 3 + z] / cnt[rep[i]]; A[rep[i] * 6 + 3 + z] += D[i * 3 + z] / cnt[rep[i]]; }
    const lv = new Float64Array(m);
    { const B = A.slice(); for (let i = 0; i < m; i++) lv[i] = Math.log2(Math.max(2e-5, A[i * 6] * 0.2126 + A[i * 6 + 1] * 0.7152 + A[i * 6 + 2] * 0.0722));
      for (let i = 0; i < m; i++) { if (nb[i].length < 4) continue; const o = nb[i].map(([j]) => lv[j]).sort((a, b) => a - b), q = o.length, mid = (o[(q - 1) >> 1] + o[q >> 1]) / 2, wide = o[Math.ceil(q * 0.75) - 1] - o[Math.floor(q * 0.25)]; if (Math.abs(lv[i] - mid) < 0.2 + wide) continue; let w = 0; for (let z = 0; z < 6; z++) B[i * 6 + z] = 0; for (const [j, g] of nb[i]) if (Math.abs(lv[j] - mid) <= 0.2 + wide) { w += g; for (let z = 0; z < 6; z++) B[i * 6 + z] += A[j * 6 + z] * g; } for (let z = 0; z < 6; z++) B[i * 6 + z] = w ? B[i * 6 + z] / w : A[i * 6 + z]; }
      A = B; }
    for (let p = 0; p < passes; p++) { for (let i = 0; i < m; i++) lv[i] = Math.log2(Math.max(2e-5, A[i * 6] * 0.2126 + A[i * 6 + 1] * 0.7152 + A[i * 6 + 2] * 0.0722)); const B = new Float64Array(m * 6); for (let i = 0; i < m; i++) { let w = 1; for (let z = 0; z < 6; z++) B[i * 6 + z] = A[i * 6 + z]; for (const [j, g] of nb[i]) { const d = lv[i] - lv[j], e = g * Math.exp(-d * d / (p < 2 ? 0.5 : 0.2)); w += e; for (let z = 0; z < 6; z++) B[i * 6 + z] += A[j * 6 + z] * e; } for (let z = 0; z < 6; z++) B[i * 6 + z] /= w; } A = B; }
    for (let i = 0; i < n; i++) for (let z = 0; z < 3; z++) { L[i * 3 + z] = A[rep[i] * 6 + z]; D[i * 3 + z] = A[rep[i] * 6 + 3 + z]; }
  }
}

/* The light between three points is blended, so where a shadow crosses a flat face the way the face is cut into triangles shows: edges
   that run across the shadow's border make teeth of it. Each pair of flat triangles can be cut in two ways. Where points were left out
   between its corners (`seen`: the points there were at first) this takes the one that comes closer to the light on those: a narrow
   bright line, as in the gap between two cabinet doors, must not be cut across. Elsewhere it takes the one whose edge joins the points
   that are lit more alike (a short edge counts less than a long one). This goes on until nothing changes; the points stay where they are. */
function turn(I, P, N, U, sets, seen) {
  const m = I.length / 3, T = Uint32Array.from(I), n = P.length / 3, E = new Map(), key = (a, b) => (a < b ? a * n + b : b * n + a), sub = (a, b) => [P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const G = sets.map(([L, x]) => Float32Array.from({ length: n }, (_, i) => Math.log2(1 + 4 * x * Math.max(0, L[i * 3] * 0.2126 + L[i * 3 + 1] * 0.7152 + L[i * 3 + 2] * 0.0722)))), far = (a, b) => { let s = 0; for (const g of G) s += Math.abs(g[a] - g[b]); return s * Math.hypot(...sub(a, b)) / IN; };
  for (let t = 0; t < m; t++) for (let k = 0; k < 3; k++) { const q = key(T[t * 3 + k], T[t * 3 + (k + 1) % 3]), e = E.get(q); if (e) e.push(t); else E.set(q, [t]); }
  const swap = (q, was, now) => { const e = E.get(q); e[e.indexOf(was)] = now; }; let turned = 0;
  const C = 1.5 * IN, cell = new Map(), hash = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512; for (const i of seen) { const k = hash(...[0, 1, 2].map((z) => Math.floor(P[i * 3 + z] / C))), l = cell.get(k); if (l) l.push(i); else cell.set(k, [i]); }
  const age = new Uint16Array(m), done = new Map();
  /* how far the light in a triangle is from what the points between its corners had; ins: weights of the corners at such a point, or null */
  const ins = (i, a, b, c, w) => { const p = sub(i, a), u = sub(b, a), v = sub(c, a), D = dot(cross(u, v), w); if (D < 1e-12) return null; const y = dot(cross(p, v), w) / D, z = dot(cross(u, p), w) / D; return y < -1e-4 || z < -1e-4 || y + z > 1.0001 ? null : [1 - y - z, y, z]; }, slip = (i, t, k) => { let s = 0; for (const g of G) s += Math.abs(g[i] - g[t[0]] * k[0] - g[t[1]] * k[1] - g[t[2]] * k[2]); return s; };
  /* the light by both cuts against those points: [as it is, turned], or null where there are none */
  const truth = (a, b, c, d, w) => {
    const V = [a, b, c, d], lo = [0, 1, 2].map((z) => Math.floor((Math.min(...V.map((i) => P[i * 3 + z])) - 1e-5) / C)), hi = [0, 1, 2].map((z) => Math.floor((Math.max(...V.map((i) => P[i * 3 + z])) + 1e-5) / C)); let was = 0, now = 0, n = 0;
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) for (const i of cell.get(hash(x, y, z)) || []) {
      if (i === a || i === b || i === c || i === d || Math.abs(dot(sub(i, a), w)) > 0.01 * IN || N[i * 3] * w[0] + N[i * 3 + 1] * w[1] + N[i * 3 + 2] * w[2] < 0.98) continue;
      const k1 = ins(i, a, b, c, w), k2 = k1 ? null : ins(i, a, d, b, w); if (!k1 && !k2) continue; const k3 = ins(i, a, d, c, w), k4 = k3 ? null : ins(i, d, b, c, w); if (!k3 && !k4) continue;
      was += k1 ? slip(i, [a, b, c], k1) : slip(i, [a, d, b], k2); now += k3 ? slip(i, [a, d, c], k3) : slip(i, [d, b, c], k4); n++;
    }
    return n ? [was, now] : null;
  };
  for (let pass = 0; pass < 12; pass++) {
    let any = 0;
    for (const [q, e] of [...E]) {
      if (e.length !== 2 || E.get(q) !== e) continue; const [t, s] = e, k = [0, 1, 2].find((k) => key(T[t * 3 + k], T[t * 3 + (k + 1) % 3]) === q), a = T[t * 3 + k], b = T[t * 3 + (k + 1) % 3], c = T[t * 3 + (k + 2) % 3], j = [0, 1, 2].find((k) => T[s * 3 + k] === b && T[s * 3 + (k + 1) % 3] === a); if (j === undefined) continue; const d = T[s * 3 + (j + 2) % 3];
      if (c === d || E.has(key(c, d))) continue; const mark = age[t] * 65536 + age[s]; if (done.get(q) === mark) continue; done.set(q, mark);      /* looked at already, and nothing has moved since */
      const ab = sub(b, a), ac = sub(c, a), ad = sub(d, a), f = cross(ab, ac), g = cross(ad, ab), lf = Math.hypot(...f), lg = Math.hypot(...g); if (lf < 1e-9 || lg < 1e-9 || dot(f, g) < 0.99995 * lf * lg) continue; const w = f.map((v) => v / lf);
      if ([a, b, c, d].some((i) => N[i * 3] * w[0] + N[i * 3 + 1] * w[1] + N[i * 3 + 2] * w[2] < 0.995)) continue;
      /* how flat the triangles are, before and after: the four corners must bulge, and no needles */
      const cd = sub(d, c), h1 = dot(cross(ad, ac), w), h2 = dot(cross(sub(b, d), sub(c, d)), w), long = (...v) => Math.max(...v.map((x) => Math.hypot(...x))), old = Math.min(lf / long(ab, ac, sub(c, b)), lg / long(ab, ad, sub(d, b))), nw = Math.min(h1 / long(cd, ac, ad), h2 / long(cd, sub(c, b), sub(d, b))); if (h1 <= 0 || h2 <= 0 || nw < Math.min(old * 0.5, 0.012)) continue;
      const uu = dot(ab, ab), uv = dot(ab, ac), vv = dot(ac, ac), wu = dot(ad, ab), wv = dot(ad, ac), D = uv * uv - uu * vv, x = (uv * wv - vv * wu) / D, y = (uv * wu - uu * wv) / D; if ([0, 1].some((z) => Math.abs(U[a * 2 + z] + x * (U[b * 2 + z] - U[a * 2 + z]) + y * (U[c * 2 + z] - U[a * 2 + z]) - U[d * 2 + z]) > 0.03)) continue;
      const v = truth(a, b, c, d, w); if (v ? v[1] > v[0] * 0.97 - 0.05 : far(c, d) > far(a, b) * 0.93 - 0.06) continue;
      T.set([a, d, c], t * 3); T.set([d, b, c], s * 3); age[t]++; age[s]++; E.delete(q); E.set(key(c, d), [t, s]); swap(key(a, d), s, t); swap(key(b, c), t, s); any++;
    }
    turned += any; if (!any) break;
  }
  return [T, turned];
}

/* Flat pieces laid side by side (the stiles and rails of a door) have their points at different heights along the seam, so the light
   breaks there. Where a point of one lies on the edge of the other and is lit otherwise than the edge would have it, the edge takes it in.
   Gives the triangles, and for each new point: the point whose place and light it has, and where on which edge it sits. */
function zip(I, P, N, sets) {
  const n = P.length / 3, C = 1.5 * IN, G = sets.map(([L, x]) => Float32Array.from({ length: n }, (_, i) => Math.log2(1 + 4 * x * Math.max(0, L[i * 3] * 0.2126 + L[i * 3 + 1] * 0.7152 + L[i * 3 + 2] * 0.0722)))), at = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  const cell = new Map(), seen = new Set(); for (const i of I) { if (seen.has(i)) continue; seen.add(i); const k = at(i).map((v) => Math.floor(v / C)).join(), c = cell.get(k); if (c) c.push(i); else cell.set(k, [i]); }
  const uses = new Map(), name = (a, b) => (a < b ? a + '_' + b : b + '_' + a); for (let t = 0; t < I.length; t++) { const k = name(I[t], I[t % 3 === 2 ? t - 2 : t + 1]); uses.set(k, (uses.get(k) || 0) + 1); }
  const more = [], out = [], V = (i) => (i < n ? { p: at(i), g: G.map((g) => g[i]), w: [i, i, 0] } : more[i - n]);
  /* the point on an edge that differs most from what the edge says there */
  const odd = (a, b, nm) => { const A = V(a), B = V(b), d = B.p.map((v, k) => v - A.p[k]), l = Math.hypot(...d); if (l < 0.5 * IN) return null; let best = null, most = 0.35; const lo = A.p.map((v, k) => Math.floor((Math.min(v, B.p[k]) - 0.001) / C)), hi = A.p.map((v, k) => Math.floor((Math.max(v, B.p[k]) + 0.001) / C));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) for (const i of cell.get(`${x},${y},${z}`) || []) { const q = at(i).map((v, k) => v - A.p[k]), t = (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (l * l); if (t * l < 0.1 * IN || (1 - t) * l < 0.1 * IN || Math.hypot(...q.map((v, k) => v - d[k] * t)) > 0.012 * IN || N[i * 3] * nm[0] + N[i * 3 + 1] * nm[1] + N[i * 3 + 2] * nm[2] < 0.99) continue; let e = 0; G.forEach((g, k) => { e += Math.abs(g[i] - A.g[k] - (B.g[k] - A.g[k]) * t); }); if (e > most) { most = e; best = [i, t]; } }
    return best; };
  const split = (t, open, depth) => { const nm = [0, 1, 2].map((k) => N[(t[0] < n ? t[0] : more[t[0] - n].w[0]) * 3 + k]); if (depth < 6) for (let k = 0; k < 3; k++) { if (!open[k]) continue; const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], o = odd(a, b, nm); if (!o) continue; const e = n + more.length; more.push({ p: at(o[0]), g: G.map((g) => g[o[0]]), w: [a, b, o[1]], from: o[0] }); split([a, e, c], [true, false, open[(k + 2) % 3]], depth + 1); split([e, b, c], [true, open[(k + 1) % 3], false], depth + 1); return; } out.push(...t); };
  for (let t = 0; t < I.length; t += 3) split([I[t], I[t + 1], I[t + 2]], [0, 1, 2].map((k) => uses.get(name(I[t + k], I[t + (k + 1) % 3])) === 1), 0);
  return [Uint32Array.from(out), more];
}

/* ------------------------------------------------------------------ everything lit by its points */
/* The inch of the entry door's frame that the shut leaf covers. The light is worked out with that door shut, so points there see
   only a slit of daylight; when the door opens it would show. They take the light of the frame beside them, evened along it. */
function beside(J, rd, pos, idx, lm) {
  const IN = 0.0254, W = J.atlas.W, ok = rd('lm_mask.u8', Uint8Array), maps = ['lm_day.f32', 'lm_elec.f32', 'lm_dday.f32', 'lm_delec.f32'].map((n) => rd(n, Float32Array)), T = [];
  for (const m of J.meshes) if (m.src === 'shell' && m.mat === 'butter' && m.zone === 'kit' && m.mode === 'lm') for (let t = m.i0; t < m.i0 + m.ni; t += 3) T.push([idx[t], idx[t + 1], idx[t + 2]]);
  const at = (p) => { for (const t of T) { const [a, b, c] = t.map((i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]), u = b.map((v, k) => v - a[k]), v = c.map((x, k) => x - a[k]), w = p.map((x, k) => x - a[k]), dot = (q, r) => q[0] * r[0] + q[1] * r[1] + q[2] * r[2], uu = dot(u, u), uv = dot(u, v), vv = dot(v, v), wu = dot(w, u), wv = dot(w, v), D = uv * uv - uu * vv; if (Math.abs(D) < 1e-14) continue;
    const s = (uv * wv - vv * wu) / D, r = (uv * wu - uu * wv) / D; if (s < -1e-3 || r < -1e-3 || s + r > 1.001 || Math.hypot(...w.map((x, k) => x - s * u[k] - r * v[k])) > 0.002) continue;
    const x = Math.floor((lm[t[0] * 2] * (1 - s - r) + lm[t[1] * 2] * s + lm[t[2] * 2] * r)), y = Math.floor((lm[t[0] * 2 + 1] * (1 - s - r) + lm[t[1] * 2 + 1] * s + lm[t[2] * 2 + 1] * r)), n = y * W + x; return ok[n] === 2 ? n : -1; } return -1; };
  return (g, up) => { const s = new Float64Array(12); let c = 0; for (let a = -4; a <= 4; a += 0.25) for (const x of [-4.6, -4.3, -4]) { const n = at([x * IN, pos[g * 3 + 1] + (up ? 0 : a * IN), pos[g * 3 + 2] + (up ? a * IN : 0)]); if (n < 0) continue; c++; maps.forEach((A, j) => { for (let z = 0; z < 3; z++) s[j * 3 + z] += A[n * 3 + z]; }); } return c ? s.map((v) => v / c) : null; };
}
export function packLook(dir, out, look, o = {}) {
  const J = JSON.parse(fs.readFileSync(path.join(dir, 'scene.json'))), rd = (n, T) => { const b = fs.readFileSync(path.join(dir, n)); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
  const NV = J.nv, NT = J.nt, bin = fs.readFileSync(path.join(dir, 'scene.bin')), take = (T, n, at) => new T(bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + n * T.BYTES_PER_ELEMENT)); let at = 0; const nx = (T, n) => { const a = take(T, n, at); at += n * T.BYTES_PER_ELEMENT; return a; };
  const pos = nx(Float32Array, NV * 3), nrm = nx(Float32Array, NV * 3); const lm = nx(Float32Array, NV * 2); nx(Uint8Array, NV); at += (4 - (NV % 4)) % 4; const idx = nx(Uint32Array, NT * 3), uv = rd('uv.f32', Float32Array);
  const day = rd('v_day.f32', Float32Array), elec = rd('v_elec.f32', Float32Array), dd = rd('v_dday.f32', Float32Array), de = rd('v_delec.f32', Float32Array), back = rd('v_back.u8', Uint8Array);
  const doors = {}, B = { pos: [], nrm: [], uv: [], day: [], elec: [], dir: [], idx: [], alt: [] }, parts = []; let nv = 0, before = 0, after = 0, turned = 0, shared = 0;
  for (const n of J.doors || []) { const f = rd(`door_${n.name}.f32`, Float32Array), m = n.count; doors[n.name] = { map: new Map(n.verts.flatMap(([a, c], q) => { let base = 0; for (let k = 0; k < q; k++) base += n.verts[k][1]; return Array.from({ length: c }, (_, i) => [a + i, base + i]); })), day: f.subarray(0, m * 3), elec: f.subarray(m * 3, m * 6), dd: f.subarray(m * 6, m * 9), de: f.subarray(m * 9, m * 12), back: f.subarray(m * 12, m * 13) }; }
  const lum = (a, i) => a[i * 3] * 0.2126 + a[i * 3 + 1] * 0.7152 + a[i * 3 + 2] * 0.0722, lg = (x) => Math.log2(Math.max(x, 2e-4));
  for (const m of J.meshes) {
    if (m.mode !== 'vtx') continue;
    const n = m.nv, D = m.group && doors[m.group], ext = m.zone === 'ext' && m.src === 'shell';
    /* light on points that sit inside something else comes from their neighbours along the surface */
    const T = []; for (let i = m.i0; i < m.i0 + m.ni; i += 3) T.push([idx[i] - m.v0, idx[i + 1] - m.v0, idx[i + 2] - m.v0]);
    const heal = (arrs, bad) => { for (let pass = 0; pass < 14; pass++) { const acc = arrs.map(() => new Float64Array(n * 3)), c = new Float64Array(n); let left = 0; for (const t of T) for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; for (const [p, q] of [[a, b], [b, a]]) if (bad[p] && !bad[q]) { c[p]++; arrs.forEach((A, j) => { for (let z = 0; z < 3; z++) acc[j][p * 3 + z] += A[q * 3 + z]; }); } } for (let i = 0; i < n; i++) if (bad[i]) { if (c[i]) { arrs.forEach((A, j) => { for (let z = 0; z < 3; z++) A[i * 3 + z] = acc[j][i * 3 + z] / c[i]; }); bad[i] = 0; } else left++; } if (!left) break; } };
    const cut = (A) => A.slice(m.v0 * 3, (m.v0 + n) * 3), d0 = cut(day), e0 = cut(elec), dd0 = cut(dd), de0 = cut(de), bad = Uint8Array.from({ length: n }, (_, i) => (back[m.v0 + i] > 90 ? 1 : 0)), hid = Uint8Array.from({ length: n }, (_, i) => (back[m.v0 + i] > 235 ? 1 : 0));
    heal([d0, e0, dd0, de0], bad.slice());
    if (m.src === 'shell' && m.mat === 'butter' && m.zone === 'kit' && !m.group) { let get = null; for (let i = 0; i < n; i++) { const g = m.v0 + i, x = pos[g * 3] / 0.0254; if (x < -6.72 || x > -5.69) continue; get = get || beside(J, rd, pos, idx, lm); const v = get(g, Math.abs(nrm[g * 3 + 1]) > 0.5); if (v) [d0, e0, dd0, de0].forEach((A, j) => { for (let z = 0; z < 3; z++) A[i * 3 + z] = v[j * 3 + z]; }); } }
    let al = null; if (D) { al = { day: new Float32Array(n * 3), elec: new Float32Array(n * 3), dd: new Float32Array(n * 3), de: new Float32Array(n * 3) }; const b2 = new Uint8Array(n); for (let i = 0; i < n; i++) { const q = D.map.get(m.v0 + i); for (let z = 0; z < 3; z++) for (const k of ['day', 'elec', 'dd', 'de']) al[k][i * 3 + z] = D[k][q * 3 + z]; b2[i] = D.back[q] > 90 ? 1 : 0; } heal([al.day, al.elec, al.dd, al.de], b2); }
    { const Pm = pos.subarray(m.v0 * 3, (m.v0 + n) * 3), Nm = nrm.subarray(m.v0 * 3, (m.v0 + n) * 3), k = m.src === 'shell' ? 7 : 3; if (!ext) { calm(n, T, Pm, Nm, [[d0, dd0], [e0, de0]], k); if (al) calm(n, T, Pm, Nm, [[al.day, al.dd], [al.elec, al.de]], k); } }
    /* faces buried in something else are never seen; those right beside an open one stay, since three covered corners
       (where two strips cross, say) do not make the middle covered */
    const spot = new Map(), at3 = (i) => { const g = (m.v0 + i) * 3, k = `${Math.round(pos[g] * 2e4)},${Math.round(pos[g + 1] * 2e4)},${Math.round(pos[g + 2] * 2e4)}`; let v = spot.get(k); if (v === undefined) spot.set(k, (v = spot.size)); return v; }, S3 = Uint32Array.from({ length: n }, (_, i) => at3(i)), rim = new Uint8Array(spot.size); for (const t of T) if (!(hid[t[0]] && hid[t[1]] && hid[t[2]])) for (const i of t) rim[S3[i]] = 1;
    let I = new Uint32Array(T.filter((t) => m.src !== 'furn' || !(hid[t[0]] && hid[t[1]] && hid[t[2]]) || rim[S3[t[0]]] || rim[S3[t[1]]] || rim[S3[t[2]]]).flat()); before += I.length / 3; if (!I.length) continue;
    const P = pos.slice(m.v0 * 3, (m.v0 + n) * 3), tex = m.pic ? 2 : 0, all = new Set(I.filter((i) => !bad[i]));
    /* thin it: what counts is the shape, the way it faces and the light on it */
    const K = 5 + tex, A = new Float32Array(n * K); for (let i = 0; i < n; i++) { for (let z = 0; z < 3; z++) A[i * K + z] = nrm[(m.v0 + i) * 3 + z]; A[i * K + 3] = lg(lum(d0, i)); A[i * K + 4] = lg(lum(e0, i)); if (tex) { A[i * K + 5] = uv[(m.v0 + i) * 2] / 40; A[i * K + 6] = uv[(m.v0 + i) * 2 + 1] / 40; } }
    /* a flat face must not borrow the direction of its rounded edge (weight 0.1), nor a shadow be smeared (0.015 a stop);
       polished metal mirrors the room and shows every slip as teeth, so it is kept closer still */
    const md = m.src === 'furn' ? J.defs[m.mat] || {} : {}, shiny = md.m > 0.5 && md.r < 0.4, wn = shiny ? 0.3 : 0.1, wl = o.light || 0.015;
    const w = [wn, wn, wn, wl, wl * 0.8, 0.1, 0.1].slice(0, K);
    if (I.length > 36 && !ext && !m.group) { const r = Simp.simplifyWithAttributes(I, P, 3, A, K, w, null, 3, shiny ? 0.0005 : /leaf|blossom/.test(m.mat) ? 0.0006 : o.err || 0.0012, ['ErrorAbsolute']); if (r[0].length >= 3) I = r[0]; }
    /* the entry door's seal kept a hair's breadth clear of the frame while its light was worked out; now it reaches into it, or the day shows there as a bright thread */
    if (m.src === 'shell' && m.mat === 'grille_dark' && m.zone === 'kit') for (let i = 0; i < n; i++) if (Math.abs(P[i * 3] / IN + 6.72) < 0.02) { const h = P[i * 3 + 1] / IN, y = -P[i * 3 + 2] / IN; P[i * 3 + 1] = (h > 81.9 ? 82.06 : h < 0.85 ? 0.7 : h) * IN; P[i * 3 + 2] = -(y < 68.8 ? 68.69 : y > 103.2 ? 103.31 : y) * IN; }
    const own = { P, N: nrm.slice(m.v0 * 3, (m.v0 + n) * 3), U: uv.slice(m.v0 * 2, (m.v0 + n) * 2), d0, e0, dd0, de0, ...(al || {}) };
    if (!ext) {
      const lit = () => [[own.d0, 7], [own.e0, 130], ...(al ? [[own.day, 7], [own.elec, 130]] : [])], [z, more] = zip(I, own.P, own.N, lit()); I = z; shared += more.length;
      if (more.length) for (const k in own) { const c = k === 'U' ? 2 : 3, A = own[k], B = new Float32Array(A.length + more.length * c); B.set(A); more.forEach(({ w: [a, b, t], from }, i) => { for (let z = 0; z < c; z++) B[A.length + i * c + z] = k === 'N' || k === 'U' ? B[a * c + z] + (B[b * c + z] - B[a * c + z]) * t : A[from * c + z]; }); own[k] = B; }
      const [t, c] = turn(I, own.P, own.N, own.U, lit(), all); I = t; turned += c;
    }
    after += I.length / 3;
    let um = 0; for (const i of I) um = Math.max(um, Math.abs(own.U[i * 2]), Math.abs(own.U[i * 2 + 1])); const uk = m.src === 'shell' && um < 1.99 ? 16384 : Math.min(64, Math.pow(2, Math.floor(Math.log2(32767 / Math.max(um, 1e-6)))));      /* steps per inch; pictures laid 0 to 1 need finer ones */
    const re = Enc.reorderMesh(I, true, false), rm = re[0], cnt = re[1], base = nv, box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; const inv = new Uint32Array(cnt); for (let i = 0; i < rm.length; i++) if (rm[i] !== 0xffffffff) inv[rm[i]] = i;
    const q4 = [0, 0, 0, 0];
    for (let j = 0; j < cnt; j++) {
      const i = inv[j], N = own.N, U = own.U; for (let z = 0; z < 3; z++) { const v = own.P[i * 3 + z]; box[z] = Math.min(box[z], v); box[z + 3] = Math.max(box[z + 3], v); B.pos.push(clamp(Math.round((v - ORG[z]) / SCL), 0, 65535)); } B.pos.push(0);
      const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; B.nrm.push(N[i * 3] / l, N[i * 3 + 1] / l, N[i * 3 + 2] / l, 0); B.uv.push(i16(U[i * 2] * uk), i16(U[i * 2 + 1] * uk));
      const lit = (A) => { rgbe(A[i * 3], A[i * 3 + 1], A[i * 3 + 2], q4, 0); return q4; }; B.day.push(...lit(own.d0)); B.elec.push(...lit(own.e0));
      for (const s of [own.dd0, own.de0]) for (let z = 0; z < 4; z++) B.dir.push(z < 3 ? s8(s[i * 3 + z]) : 0);
      if (al) { B.alt.push(...lit(own.day)); B.alt.push(...lit(own.elec)); for (const s of [own.dd, own.de]) for (let z = 0; z < 4; z++) B.alt.push(z < 3 ? s8(s[i * 3 + z]) & 255 : 0); }
    }
    parts.push({ src: m.src, mat: m.mat, zone: m.zone, group: m.group || undefined, item: m.item, type: m.type, two: m.two || undefined, lamp: m.lamp, uvk: uk === 64 ? undefined : uk, i0: B.idx.length, ni: I.length, v0: base, nv: cnt, alt: al ? B.alt.length / 16 - cnt : undefined, box: box.map((x) => +x.toFixed(3)) });
    for (const i of I) B.idx.push(i + base); nv += cnt;
  }
  const nr = Enc.encodeFilterOct(new Float32Array(B.nrm), nv, 8, 11), field = fs.readFileSync(path.join(dir, 'field.f32')), F = calmField(new Float32Array(field.buffer.slice(field.byteOffset, field.byteOffset + field.length)), rd('field_back.u8', Uint8Array), J), fl = new Uint8Array(F.length / 6 * 8); for (let i = 0; i < F.length / 6; i++) { rgbe(F[i * 6], F[i * 6 + 1], F[i * 6 + 2], fl, i * 8); rgbe(F[i * 6 + 3], F[i * 6 + 4], F[i * 6 + 5], fl, i * 8 + 4); }
  const st = [{ name: 'pos', data: new Uint16Array(B.pos), size: 8 }, { name: 'nrm', data: nr, size: 8, filter: 'OCTAHEDRAL' }, { name: 'uv', data: new Int16Array(B.uv), size: 4 }, { name: 'day', data: new Uint8Array(B.day), size: 4 }, { name: 'elec', data: new Uint8Array(B.elec), size: 4 }, { name: 'dir', data: new Int8Array(B.dir), size: 8 }].map((s) => ({ ...s, count: nv, mode: 'ATTRIBUTES' }));
  st.push({ name: 'idx', data: new Uint32Array(B.idx), count: B.idx.length, size: 4, mode: 'TRIANGLES' }); if (B.alt.length) st.push({ name: 'alt', data: new Uint8Array(B.alt), count: B.alt.length / 16, size: 16, mode: 'ATTRIBUTES' }); st.push({ name: 'field', data: fl, count: fl.length / 8, size: 8, mode: 'ATTRIBUTES' });
  const n = file({ unit: J.unit, look, org: ORG, scl: SCL, nv, ni: B.idx.length, parts, items: J.items, field: J.field, lamps: J.lamps, mats: J.defs }, st, path.join(out, look + '.bin'));
  const by = {}; for (const s of st) by[s.name] = 0; const h = JSON.parse(fs.readFileSync(path.join(out, look + '.bin')).subarray(8, 8 + fs.readFileSync(path.join(out, look + '.bin')).readUInt32LE(4))); for (const s in h.streams) by[s] = Math.round(h.streams[s].len / 1024);
  console.log(`${J.unit} ${look}: ${before} -> ${after} triangles (${shared} seam points shared, ${turned} edges turned along the light), ${nv} points, ${parts.length} parts, ${(n / 1024).toFixed(0)} KB`, JSON.stringify(by)); return n;
}
const a = process.argv.slice(2);
if (process.argv[1] && process.argv[1].endsWith('pack.mjs')) { if (a[0] === '--shell') packShell(a[1], a[2]); else packLook(a[0], a[1], a[2]); }
