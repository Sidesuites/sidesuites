/* High-detail furniture meshes, made from the catalogue's own part lists (box, ext, lathe, leg, tube, ball, blob, shell,
   loft). Same pieces, same sizes and positions as catalog.js draws them; what is added is what makes a thing look made:
   eased edges that catch the light, cushions with a crown, seams and piping, cloth that is not perfectly flat, grain that
   runs along each board, and enough points to carry baked light.
   buildPiece(C, type) -> [{ mat, glow, two, pos, nrm, uv, idx }] in the piece's own frame (inches). uv is in inches too:
   v along the grain (or the long way of the part), u across it. */
import Delaunator from 'delaunator';
import { finishOf } from './finish.mjs';
import { plantOf } from './plants.mjs';
import { beddingOf } from './bedding.mjs';
import { upholsterOf } from './upholstery.mjs';

export const STEP = 0.95;                               /* the spacing of points on a face, inches */
const D2R = Math.PI / 180;

/* ------------------------------------------------------------------ small maths */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.sqrt(dot(a, a)), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function hash(...k) { let h = 2166136261; for (const v of k) { const s = String(v); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } } return (h >>> 0) / 4294967296; }
export function rng(seed) { let s = (seed * 4294967296) >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return ((s ^ (s >>> 15)) >>> 0) / 4294967296; }; }
/* smooth value noise in 3D, -1..1 */
function vh(i, j, k) { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1; }
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * t * (t * (t * 6 - 15) + 10), u = f(x - i), v = f(y - j), w = f(z - k);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(vh(i, j, k), vh(i + 1, j, k), u), L(vh(i, j + 1, k), vh(i + 1, j + 1, k), u), v), L(L(vh(i, j, k + 1), vh(i + 1, j, k + 1), u), L(vh(i, j + 1, k + 1), vh(i + 1, j + 1, k + 1), u), v), w);
}
export const fbm = (x, y, z, o = 3) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z); t += a; x = x * 2.03 + 11.3; y = y * 2.03 + 5.1; z = z * 2.03 + 7.7; a *= 0.5; } return s / t; };

/* ------------------------------------------------------------------ mesh buffers */
export class Mesh {
  constructor(mat, o = {}) { this.mat = mat; this.glow = !!o.glow; this.two = !!o.two; this.pos = []; this.nrm = []; this.uv = []; this.idx = []; }
  v(p, n, t) { this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.uv.push(t[0], t[1]); return this.pos.length / 3 - 1; }
  tri(a, b, c) {                                         /* wound to agree with the points' own normals */
    const P = this.pos, N = this.nrm, g = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]];
    const c0 = cross(sub(g(P, b), g(P, a)), sub(g(P, c), g(P, a)));
    if (dot(c0, c0) < 1e-14) return;
    const n = add(add(g(N, a), g(N, b)), g(N, c));
    if (dot(c0, n) >= 0) this.idx.push(a, b, c); else this.idx.push(a, c, b);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
}
/* a sheet of points P[i][j] (nu x nv): normals from its own slope, pointing away from `inside` or as `out` says */
export function sheet(M, P, UV, o = {}) {
  const nu = P.length, nv = P[0].length, ids = [], wrapU = !!o.wrapU, wrapV = !!o.wrapV;
  const at = (i, j) => P[wrapU ? (i + nu - 1) % (nu - 1) : clamp(i, 0, nu - 1)][wrapV ? (j + nv - 1) % (nv - 1) : clamp(j, 0, nv - 1)];
  const N = [];
  let flip = 0;
  for (let i = 0; i < nu; i++) { N.push([]); for (let j = 0; j < nv; j++) {
    let du = sub(at(i + 1, j), at(i - 1, j)), dv = sub(at(i, j + 1), at(i, j - 1));
    if (len(du) < 1e-7) du = sub(at(i + 1, (j + 1) % nv), at(i - 1, (j + 1) % nv));
    if (len(dv) < 1e-7) dv = sub(at((i + 1) % nu, j + 1), at((i + 1) % nu, j - 1));
    const w = cross(du, dv), n = unit(w); N[i].push(len(w) > 1e-12 ? n : null); if (!N[i][j]) continue;      /* a row drawn together to a point has no slope of its own */
    if (o.normal) flip += dot(n, o.normal(i, j)); else if (o.center) flip += dot(n, sub(P[i][j], o.center));
  } }
  const s = flip < 0 ? -1 : 1;
  for (let i = 0; i < nu; i++) { ids.push([]); for (let j = 0; j < nv; j++) ids[i].push(M.v(P[i][j], N[i][j] ? mul(N[i][j], s) : unit(o.normal ? o.normal(i, j) : o.center ? sub(P[i][j], o.center) : [0, 0, 1]), UV[i][j])); }
  for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) {
    /* split each cell along its shorter diagonal */
    const a = ids[i][j], b = ids[i + 1][j], c = ids[i + 1][j + 1], d = ids[i][j + 1];
    if (len(sub(P[i][j], P[i + 1][j + 1])) <= len(sub(P[i + 1][j], P[i][j + 1]))) { M.tri(a, b, c); M.tri(a, c, d); } else { M.tri(a, b, d); M.tri(b, c, d); }
  }
  return ids;
}

/* where the points go along an axis of half-length h with an eased edge r */
function axis(h, r, step, ns = 3) {
  const a = [];
  if (r <= 1e-6) a.push(-h, h);
  else { for (let i = 0; i <= ns; i++) a.push(-h + r * (i / ns)); if (h - r > -h + r + 1e-6) a.push(h - r); for (let i = 1; i <= ns; i++) a.push(h - r + r * (i / ns)); }
  const out = [a[0]];
  for (let i = 1; i < a.length; i++) { const g = a[i] - out[out.length - 1]; if (g <= 1e-6) continue; const n = Math.max(1, Math.ceil(g / step)), s = out[out.length - 1]; for (let k = 1; k <= n; k++) out.push(s + g * k / n); }
  return out;
}
function turn(p) {
  const rx = (p.rx || 0) * D2R, rz = (p.rz || 0) * D2R, cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
  return (v) => { const x = v[0], y = v[1] * cx - v[2] * sx, z = v[1] * sx + v[2] * cx; return [x * cz - y * sz, x * sz + y * cz, z]; };
}

/* ------------------------------------------------------------------ box */
function box(get, p, F, seed) {
  const h = [p.s[0] / 2, p.s[1] / 2, p.s[2] / 2], mn = Math.min(...h), R = turn(p), c = p.c;
  const soft = F.soft && (p.bevel || 0) >= 0.35 && mn > 0.45;
  let r = Math.min(p.bevel || 0, mn);
  if (r < 0.02) r = Math.min(F.ease, mn * 0.5);                       /* a sharp corner is eased a little, as a real one is */
  const M = get(p.mat, p), lg = h.indexOf(Math.max(...h)), jit = [hash(seed, 'u') * 61, hash(seed, 'v') * 83];
  const crown = soft && p.flat ? [0, 0, 0] : soft ? [0, 1, 2].map((k) => { const a = Math.min(h[(k + 1) % 3], h[(k + 2) % 3]); return clamp(a * F.crown, 0, 0.75) * (h[k] < 0.9 ? 0.35 : 1); }) : null;
  const ns = r > 0.3 ? 5 : r > 0.1 ? 3 : 2;
  for (let k = 0; k < 3; k++) for (let sg = -1; sg <= 1; sg += 2) {
    const i = (k + 1) % 3, j = (k + 2) % 3, U = axis(h[i], r, F.step, ns), V = axis(h[j], r, F.step, ns), P = [], T = [], NN = [];
    for (let a = 0; a < U.length; a++) { P.push([]); T.push([]); NN.push([]); for (let b = 0; b < V.length; b++) {
      const pt = [0, 0, 0]; pt[k] = sg * h[k]; pt[i] = U[a]; pt[j] = V[b];
      const q = pt.map((x, m) => clamp(x, -(h[m] - r), h[m] - r)), d = sub(pt, q), n = unit(len(d) > 1e-9 ? d : [k === 0 ? sg : 0, k === 1 ? sg : 0, k === 2 ? sg : 0]);
      let pos = add(q, mul(n, r));
      if (soft) {
        const uu = U[a] / h[i], vv = V[b] / h[j], e = (1 - Math.pow(Math.abs(uu), 3.2)) * (1 - Math.pow(Math.abs(vv), 3.2));
        const w = F.wrinkle * fbm(pos[0] * 0.21 + seed * 40, pos[1] * 0.21, pos[2] * 0.21, 3) * (0.35 + 0.65 * Math.min(1, 1.6 * e));
        pos = add(pos, mul(n, crown[k] * e + w));
      }
      /* texture: v along the longest way of the part, u across */
      let t;
      if (k !== lg) { const o = 3 - k - lg; t = [pt[o] + (k + sg) * 17.3, pt[lg]]; } else if (Math.min(h[i], h[j]) > 2.2) { const l = h[i] >= h[j] ? i : j, o = 3 - k - l; t = [pt[o] + sg * 29.1, pt[l]]; } else t = [pt[i], pt[j] * F.endGrain];      /* a wide panel is veneered along its length; only a post shows its end */
      const W = R(pos); P[a].push(add(W, c)); T[a].push([t[0] + jit[0], t[1] + jit[1]]); NN[a].push(R(n));
    } }
    if (soft) sheet(M, P, T, { normal: (a, b) => NN[a][b] });
    else {
      const ids = P.map((row, a) => row.map((q, b) => M.v(q, NN[a][b], T[a][b])));
      for (let a = 0; a < U.length - 1; a++) for (let b = 0; b < V.length - 1; b++) M.quad(ids[a][b], ids[a + 1][b], ids[a + 1][b + 1], ids[a][b + 1]);
    }
  }
  if (soft && F.piping && !p.noPipe) piping(M, p, h, r, R, c, F, jit);
}
/* a welt sewn round the two big faces of a cushion */
function piping(M, p, h, r, R, c, F, jit) {
  const k = h.indexOf(Math.min(...h)), i = (k + 1) % 3, j = (k + 2) % 3;
  if (h[i] < 4 || h[j] < 4 || h[k] < 1.1) return;
  const rr = F.piping, q = r * (1 - Math.SQRT1_2);
  for (const sg of [-1, 1]) {
    const loop = [], a = h[i] - q, b = h[j] - q, cr = Math.max(0.25, r * 0.75), n = 6;
    for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let s = 0; s <= n; s++) { const t = (a0 + 90 * s / n) * D2R; loop.push([sx * (a - cr) + cr * Math.cos(t), sy * (b - cr) + cr * Math.sin(t)]); }
    const path = loop.map((L) => { const v = [0, 0, 0]; v[k] = sg * (h[k] - q); v[i] = L[0]; v[j] = L[1]; return add(R(v), c); });
    ring(M, path, rr, 7, true, F.step * 1.3, jit);
  }
}
/* a round cord along a path */
export function ring(M, path, r, seg, closed, step, jit = [0, 0], radius) {
  const fine = []; const n = path.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) { const a = path[i], b = path[(i + 1) % n], L = len(sub(b, a)), k = Math.max(1, Math.ceil(L / step)); for (let s = 0; s < k; s++) fine.push(add(a, mul(sub(b, a), s / k))); }
  fine.push(closed ? path[0] : path[n - 1]);
  const P = [], T = [], N = fine.length; let U0 = null, L = 0;
  for (let i = 0; i < N; i++) {
    const A = closed ? fine[(i + N - 2) % (N - 1)] : fine[Math.max(0, i - 1)], B = closed ? fine[(i + 1) % (N - 1)] : fine[Math.min(N - 1, i + 1)], t = unit(sub(B, A));
    if (!U0) U0 = Math.abs(t[2]) < 0.9 ? unit(cross(t, [0, 0, 1])) : unit(cross(t, [1, 0, 0])); else U0 = unit(sub(U0, mul(t, dot(U0, t))));
    const W = cross(t, U0), row = [], tr = []; if (i) L += len(sub(fine[i], fine[i - 1]));
    const rad = radius ? radius(i / (N - 1)) : r;
    for (let k = 0; k <= seg; k++) { const a = 2 * Math.PI * k / seg; row.push(add(fine[i], add(mul(U0, Math.cos(a) * rad), mul(W, Math.sin(a) * rad)))); tr.push([jit[0] + k / seg * 2 * Math.PI * rad, jit[1] + L]); }
    P.push(row); T.push(tr);
  }
  sheet(M, P, T, { wrapV: true, wrapU: closed, normal: (i, k) => sub(P[i][k], fine[i]) });
  return { fine, P };
}

/* ------------------------------------------------------------------ flat shapes */
const area2 = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; };
const perim = (P) => { let s = 0; for (let i = 0; i < P.length; i++) s += dist2(P[i], P[(i + 1) % P.length]); return s; };
function inside(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function dSeg(P, x, y) { let d = 1e9; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y)); } return d; }
export function split(P, s) { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = Math.max(1, Math.ceil(dist2(a, b) / s - 1e-6)); for (let k = 0; k < n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return out; }
/* points and triangles that fill a polygon (with an optional hole), the outline's own points first */
export function fill(poly, hole, step, extra = []) {
  const pts = poly.map((q) => q.slice()), nO = pts.length, cell = new Map(), key = (x, y) => Math.floor(x / step) + ',' + Math.floor(y / step);
  if (hole) hole.forEach((q) => pts.push(q.slice()));
  for (const q of extra) { let ok = true; for (let a = -1; a < 2 && ok; a++) for (let b = -1; b < 2 && ok; b++) for (const e of cell.get(key(q[0] + a * step, q[1] + b * step)) || []) if (dist2(e, q) < step * 0.5) { ok = false; break; } if (!ok) continue; const k = key(q[0], q[1]); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(q); pts.push(q.slice()); }
  const taken = (x, y) => { if (!cell.size) return false; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const e of cell.get(key(x + a * step, y + b * step)) || []) if (Math.hypot(e[0] - x, e[1] - y) < step * 0.62) return true; return false; };
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; poly.forEach((q) => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
  const dy = step * 0.866; let row = 0;
  for (let y = y0 + dy * 0.5; y < y1; y += dy, row++) for (let x = x0 + (row % 2 ? step * 0.5 : step * 0.25); x < x1; x += step) {
    if (!inside(poly, x, y) || (hole && inside(hole, x, y))) continue;
    if (dSeg(poly, x, y) < step * 0.52 || (hole && dSeg(hole, x, y) < step * 0.52) || taken(x, y)) continue;
    pts.push([x + (hash(row, x.toFixed(2)) - 0.5) * 1e-3, y]);
  }
  const del = Delaunator.from(pts), T = [];
  let A = 0;
  for (let t = 0; t < del.triangles.length; t += 3) {
    const a = del.triangles[t], b = del.triangles[t + 1], c = del.triangles[t + 2], P = pts[a], Q = pts[b], R = pts[c], ar = Math.abs((Q[0] - P[0]) * (R[1] - P[1]) - (Q[1] - P[1]) * (R[0] - P[0])) / 2;
    if (ar < 1e-7) continue;
    const gx = (P[0] + Q[0] + R[0]) / 3, gy = (P[1] + Q[1] + R[1]) / 3;
    if (!inside(poly, gx, gy) || (hole && inside(hole, gx, gy))) continue;
    T.push([a, b, c]); A += ar;
  }
  const want = (Math.abs(area2(poly)) - (hole ? Math.abs(area2(hole)) : 0)) / 2;
  return { pts, tris: T, nO, ok: Math.abs(A - want) <= want * 0.012 + 1e-4 };
}

/* ------------------------------------------------------------------ ext: an outline pushed through a thickness */
/* an outline whose corners the catalogue calls smooth is a curve through them; a straight run stays straight */
function curveOutline(P, lim) {
  const n = P.length, dir = P.map((a, i) => { const b = P[(i + 1) % n], l = dist2(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; });
  const T = P.map((_, i) => { const u = dir[(i + n - 1) % n], v = dir[i], c = u[0] * v[0] + u[1] * v[1]; if (c < lim) return null; if (u[2] > v[2] * 2.6) return [u[0], u[1]]; if (v[2] > u[2] * 2.6) return [v[0], v[1]]; const m = [u[0] / u[2] + v[0] / v[2], u[1] / u[2] + v[1] / v[2]], l = Math.hypot(...m) || 1; return [m[0] / l, m[1] / l]; }), out = [];
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], [dx, dy, l] = dir[i], ta0 = T[i], tb0 = T[(i + 1) % n]; out.push(a); if (l < 0.25 || (!ta0 && !tb0)) continue; const flip = (t) => { const k = 2 * (t[0] * dx + t[1] * dy); return [k * dx - t[0], k * dy - t[1]]; }, ta = ta0 || flip(tb0), tb = tb0 || flip(ta0); if (Math.abs(ta[0] * dy - ta[1] * dx) < 0.004 && Math.abs(tb[0] * dy - tb[1] * dx) < 0.004) continue;
    const k = clamp(Math.ceil(l / 0.5), 3, 8); for (let q = 1; q < k; q++) { const t = q / k, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((z) => a[z] * (2 * t3 - 3 * t2 + 1) + ta[z] * l * (t3 - 2 * t2 + t) + b[z] * (3 * t2 - 2 * t3) + tb[z] * l * (t3 - t2))); } }
  return out;
}
function ext(get, p, F, seed) {
  let pts = p.pts.map((q) => [q[0], q[1]]);
  if (area2(pts) < 0) pts.reverse();
  if (p.smooth !== 0) pts = curveOutline(pts, Math.cos((p.smooth === undefined ? 40 : p.smooth) * D2R));
  const a0 = p.a0, a1 = p.a1, th = a1 - a0, wd = 2 * Math.abs(area2(pts) / 2) / perim(pts);
  let hole = null; if (p.hole) { hole = p.hole.map((q) => [q[0], q[1]]); if (area2(hole) < 0) hole.reverse(); }
  const feat = hole ? Math.min(wd, 3) : wd, st = clamp(feat * 0.9, 0.1, F.step);
  pts = pts.filter((q, i) => dist2(q, pts[(i + 1) % pts.length]) > 1e-4);
  pts = split(pts, st);
  let r = Math.min(p.bevel || 0, th / 2 - 1e-4);
  if (r < 0.02) r = Math.min(F.ease, th * 0.25, wd * 0.25);
  const n = pts.length, G = get(p.mat, p), GS = p.sideMat ? get(p.sideMat, p) : G, sm = Math.cos((p.smooth === undefined ? 40 : p.smooth) * D2R);
  const rz = (p.rz || 0) * D2R, cz = Math.cos(rz), sz = Math.sin(rz), c = p.c || [0, 0, 0], plane = p.plane || 'xy', jit = [hash(seed, 'u') * 61, hash(seed, 'v') * 83];
  const mapN = (u, v, w) => { let x, y, z; if (plane === 'xy') { x = u; y = v; z = w; } else if (plane === 'yz') { y = u; z = v; x = w; } else { x = u; z = v; y = w; } return [x * cz - y * sz, x * sz + y * cz, z]; };
  const map = (u, v, w) => add(mapN(u, v, w), c);
  /* p.warp bends the solid (padding between buttons, a moulded shell); cloth and leather are never quite flat either */
  const nz = F.soft && wd > 2.5 && !p.warp ? F.wrinkle * 0.9 : 0, W = p.warp || (nz ? (u, v, w) => { const o = [u, v, w].map((x) => x * 0.19 + seed * 23); return [u + nz * noise3(o[0], o[1], o[2]), v + nz * noise3(o[1] + 9.1, o[2], o[0]), w + nz * noise3(o[2] + 4.7, o[0], o[1])]; } : null);
  const put = (m, u, v, w, a, b, d, t) => { if (!W) return m.v(map(u, v, w), mapN(a, b, d), t); const e = 0.03, D = (q, r) => mul(sub(q, r), 0.5 / e), X = D(W(u + e, v, w), W(u - e, v, w)), Y = D(W(u, v + e, w), W(u, v - e, w)), Z = D(W(u, v, w + e), W(u, v, w - e)), n = unit(add(add(mul(cross(Y, Z), a), mul(cross(Z, X), b)), mul(cross(X, Y), d))); return m.v(map(...W(u, v, w)), mapN(...n), t); };
  const en = [], vn = [], hard = [], mit = [];
  for (let i = 0; i < n; i++) { const A = pts[i], B = pts[(i + 1) % n], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1; en.push([dy / l, -dx / l]); }
  for (let i = 0; i < n; i++) { const e0 = en[(i + n - 1) % n], e1 = en[i], dd = e0[0] * e1[0] + e0[1] * e1[1], sx = e0[0] + e1[0], sy = e0[1] + e1[1], sl = Math.hypot(sx, sy) || 1, km = 1 / Math.max(0.35, 1 + dd); hard.push(dd < sm); vn.push([sx / sl, sy / sl]); mit.push([sx * km, sy * km]); }
  const inset = (d) => pts.map((q, j) => [q[0] - mit[j][0] * d, q[1] - mit[j][1] * d]);
  const K = r > 0.12 ? 4 : 2, L = [];
  for (let k = 0; k <= K; k++) { const ph = Math.PI / 2 * (1 - k / K); L.push({ w: a0 + r - r * Math.sin(ph), d: r - r * Math.cos(ph), nr: Math.cos(ph), nw: -Math.sin(ph) }); }
  const span = th - 2 * r, cnt = Math.max(1, Math.ceil(span / F.step));
  for (let k = 1; k < cnt; k++) L.push({ w: a0 + r + span * k / cnt, d: 0, nr: 1, nw: 0 });
  for (let k = 0; k <= K; k++) { const ph = Math.PI / 2 * k / K; L.push({ w: a1 - r + r * Math.sin(ph), d: r - r * Math.cos(ph), nr: Math.cos(ph), nw: Math.sin(ph) }); }
  const out = L.map((q) => inset(q.d)), S = [0]; for (let i = 0; i < n; i++) S.push(S[i] + dist2(pts[i], pts[(i + 1) % n]));
  const along = S[n] > th;                              /* grain follows the longer way of the side */
  const tuv = (s, w) => (along ? [w + jit[0], s + jit[1]] : [s + jit[0], w + jit[1]]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, nA = hard[i] ? en[i] : vn[i], nB = hard[j] ? en[i] : vn[j];
    let pa = null, pb = null;
    for (let k = 0; k < L.length; k++) {
      const q = L[k], va = put(GS, out[k][i][0], out[k][i][1], q.w, nA[0] * q.nr, nA[1] * q.nr, q.nw, tuv(S[i], q.w)), vb = put(GS, out[k][j][0], out[k][j][1], q.w, nB[0] * q.nr, nB[1] * q.nr, q.nw, tuv(S[i + 1], q.w));
      if (k) GS.quad(pa, pb, vb, va); pa = va; pb = vb;
    }
  }
  /* the two faces */
  const cap = inset(r); let H = hole ? split(hole, st) : null;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; cap.forEach((q) => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
  const vU = x1 - x0 >= y1 - y0, fl = fill(cap, H, p.fine || F.step, p.extra);
  if (H) for (let i = 0; i < H.length; i++) {
    const A = H[i], B = H[(i + 1) % H.length], hx = B[0] - A[0], hy = B[1] - A[1], hl = Math.hypot(hx, hy) || 1, hn = [-hy / hl, hx / hl], ks = Math.max(1, Math.ceil(th / F.step));
    for (let k = 0; k < ks; k++) { const w0 = a0 + th * k / ks, w1 = a0 + th * (k + 1) / ks; G.quad(G.v(map(A[0], A[1], w0), mapN(hn[0], hn[1], 0), [w0, i]), G.v(map(B[0], B[1], w0), mapN(hn[0], hn[1], 0), [w0, i + 1]), G.v(map(B[0], B[1], w1), mapN(hn[0], hn[1], 0), [w1, i + 1]), G.v(map(A[0], A[1], w1), mapN(hn[0], hn[1], 0), [w1, i])); }
  }
  for (const [w, s] of [[a0, -1], [a1, 1]]) {
    const ids = fl.pts.map((q) => put(G, q[0], q[1], w, 0, 0, s, vU ? [q[1] + jit[0] + s * 9, q[0] + jit[1]] : [q[0] + jit[0] + s * 9, q[1] + jit[1]]));
    for (const t of fl.tris) G.tri(ids[t[0]], ids[t[1]], ids[t[2]]);
  }
  /* a cord sewn round the front of a facing */
  if (p.welt) { const o = inset(r * 0.3); ring(G, o.map((q) => { const z = [q[0], q[1], a0 + r * 0.3]; return map(...(W ? W(...z) : z)); }), p.welt, 7, true, F.step * 1.2, jit); }
  return fl.ok;
}

/* ------------------------------------------------------------------ turned, round and swept parts */
function easeProfile(pr, r) {                            /* hard corners of a turned profile, rounded a little */
  const out = [pr[0]];
  for (let i = 1; i < pr.length - 1; i++) {
    const A = pr[i - 1], B = pr[i], C = pr[i + 1], la = dist2(A, B), lb = dist2(B, C); if (la < 1e-6 || lb < 1e-6) continue;
    const u = [(A[0] - B[0]) / la, (A[1] - B[1]) / la], v = [(C[0] - B[0]) / lb, (C[1] - B[1]) / lb], cs = u[0] * v[0] + u[1] * v[1];
    if (cs < -0.82) { out.push(B); continue; }
    const d = Math.min(r, la * 0.4, lb * 0.4), a = [B[0] + u[0] * d, B[1] + u[1] * d], b = [B[0] + v[0] * d, B[1] + v[1] * d];
    for (let k = 0; k <= 3; k++) { const t = k / 3, w0 = (1 - t) * (1 - t), w1 = 2 * t * (1 - t), w2 = t * t; out.push([a[0] * w0 + B[0] * w1 + b[0] * w2, a[1] * w0 + B[1] * w1 + b[1] * w2]); }
  }
  out.push(pr[pr.length - 1]); return out;
}
/* a profile the catalogue calls smooth is a curve through its points, not straight cuts between them */
function curveProfile(pr) {
  const n = pr.length, T = pr.map((b, i) => { const a = pr[i - 1], c = pr[i + 1]; if (!a || !c) return null; const la = dist2(a, b), lb = dist2(b, c); if (la < 1e-6 || lb < 1e-6) return null; const u = [(b[0] - a[0]) / la, (b[1] - a[1]) / la], v = [(c[0] - b[0]) / lb, (c[1] - b[1]) / lb]; if (u[0] * v[0] + u[1] * v[1] < 0.62) return null; const m = [u[0] * lb + v[0] * la, u[1] * lb + v[1] * la], l = Math.hypot(...m) || 1; return [m[0] / l, m[1] / l]; }), out = [pr[0]];
  for (let i = 0; i < n - 1; i++) {
    const a = pr[i], b = pr[i + 1], l = dist2(a, b); if (l < 0.2 || (!T[i] && !T[i + 1])) { out.push(b); continue; }
    const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], flip = (t) => { const k = 2 * (t[0] * d[0] + t[1] * d[1]); return [k * d[0] - t[0], k * d[1] - t[1]]; }, ta = T[i] || flip(T[i + 1]), tb = T[i + 1] || flip(T[i]), k = Math.min(12, Math.max(2, Math.ceil(l / 0.45)));
    for (let q = 1; q <= k; q++) { const t = q / k, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((z) => Math.max(z ? -1e9 : 0, a[z] * (2 * t3 - 3 * t2 + 1) + ta[z] * l * (t3 - 2 * t2 + t) + b[z] * (3 * t2 - 2 * t3) + tb[z] * l * (t3 - t2)))); }
  }
  return out;
}
function lathe(get, p, F, seed) {
  const M = get(p.mat, p), src = easeProfile(p.smooth ? curveProfile(p.profile) : p.profile, Math.min(F.ease * 1.5, 0.12)), mx = Math.max(...src.map((q) => q[0])), seg = clamp(Math.round(2 * Math.PI * mx / (F.step * 0.8)), mx > 1.2 ? 32 : 16, 84), jit = [hash(seed, 'u') * 61, hash(seed, 'v') * 83];
  /* runs of the profile that turn gently are one smooth surface; a sharp turn starts a new one */
  const runs = [[src[0]]];
  for (let i = 1; i < src.length; i++) {
    const cur = runs[runs.length - 1]; cur.push(src[i]);
    if (i < src.length - 1) { const a = src[i - 1], b = src[i], c = src[i + 1], la = dist2(a, b) || 1, lb = dist2(b, c) || 1, cs = ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / la / lb; if (!p.smooth && cs < 0.55) runs.push([src[i]]); }
  }
  let L = 0;
  for (const run of runs) {
    const pr = [run[0]];
    for (let i = 1; i < run.length; i++) { const n = Math.max(1, Math.ceil(dist2(run[i], run[i - 1]) / F.step)); for (let k = 1; k <= n; k++) pr.push([lerp(run[i - 1][0], run[i][0], k / n), lerp(run[i - 1][1], run[i][1], k / n)]); }
    if (pr.length < 2 || pr.every((q) => q[0] < 1e-5)) continue;
    const P = [], T = [], nn = [];
    for (let i = 0; i < pr.length; i++) {
      const a = pr[Math.max(0, i - 1)], b = pr[Math.min(pr.length - 1, i + 1)], l = dist2(a, b) || 1, n2 = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; if (i) L += dist2(pr[i], pr[i - 1]);
      const flat = Math.abs(n2[1]) > 0.8, row = [], tr = [], nr = [];
      for (let s = 0; s <= seg; s++) { const t = 2 * Math.PI * s / seg, ca = Math.cos(t), sa = Math.sin(t); row.push([p.x + pr[i][0] * ca, p.y + pr[i][0] * sa, pr[i][1]]); tr.push(flat ? [pr[i][0] * ca + jit[0], pr[i][0] * sa + jit[1]] : [s / seg * 2 * Math.PI * mx + jit[0], L + jit[1]]); nr.push([n2[0] * ca, n2[0] * sa, n2[1]]); }
      P.push(row); T.push(tr); nn.push(nr);
    }
    const ids = P.map((row, i) => row.map((q, s) => M.v(q, nn[i][s], T[i][s])));
    for (let i = 0; i < P.length - 1; i++) for (let s = 0; s < seg; s++) M.quad(ids[i][s], ids[i][s + 1], ids[i + 1][s + 1], ids[i + 1][s]);
  }
}
function capRing(M, c, ringPts, n, jit) { const k = n.map(Math.abs), z = k.indexOf(Math.max(...k)), [a, b] = [0, 1, 2].filter((i) => i !== z), ids = ringPts.map((q) => M.v(q, n, [q[a] + jit[0], q[b] + jit[1]])), m = M.v(c, n, [c[a] + jit[0], c[b] + jit[1]]); for (let i = 0; i < ids.length - 1; i++) M.tri(m, ids[i], ids[i + 1]); }
function leg(get, p, F, seed) {
  const M = get(p.mat, p), b = p.b, t = p.tp, ax = unit(sub(t, b)), jit = [hash(seed, 'u') * 61, hash(seed, 'v') * 83], seg = clamp(Math.round(2 * Math.PI * Math.max(p.rb, p.rt) / 0.35), 12, 40);
  /* the catalogue cuts a leg level at both ends whatever its lean, so its rings stay level here too */
  const L = len(sub(t, b)), n = Math.max(2, Math.ceil(L / (F.step * 1.2))), P = [], T = [], e = Math.min(0.08, p.rb * 0.3, p.rt * 0.3), stops = [];
  stops.push([0, -e], [e / L, 0]); for (let i = 1; i < n; i++) stops.push([i / n, 0]); stops.push([1 - e / L, 0], [1, -e]);
  for (const [k, dr] of stops) { const c = add(b, mul(sub(t, b), k)), r = lerp(p.rb, p.rt, k) + dr, row = [], tr = []; for (let s = 0; s <= seg; s++) { const a = 2 * Math.PI * s / seg; row.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a), c[2]]); tr.push([s / seg * 2 * Math.PI * p.rt + jit[0], k * L + jit[1]]); } P.push(row); T.push(tr); }
  sheet(M, P, T, { wrapV: true, normal: (i, s) => { const c = add(b, mul(sub(t, b), stops[i][0])); return sub(P[i][s], c); } });
  capRing(M, b, P[0], [0, 0, t[2] > b[2] ? -1 : 1], jit); capRing(M, t, P[P.length - 1], [0, 0, t[2] > b[2] ? 1 : -1], jit);
}
function tube(get, p, F, seed) {
  const M = get(p.mat, p), pts = p.pts, f = p.fillet || 0, jit = [hash(seed, 'u') * 61, hash(seed, 'v') * 83]; let path = [];
  if (f > 0 && pts.length > 2) {
    path.push(pts[0]);
    for (let i = 1; i < pts.length - 1; i++) {
      const A = pts[i - 1], B = pts[i], C = pts[i + 1], u = unit(sub(A, B)), v = unit(sub(C, B)), ang = Math.acos(clamp(dot(u, v), -1, 1)), d = Math.min(f / Math.tan(ang / 2), 0.45 * len(sub(A, B)), 0.45 * len(sub(C, B))), P0 = add(B, mul(u, d)), P2 = add(B, mul(v, d));
      for (let k = 0; k <= 10; k++) { const t = k / 10, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t; path.push([0, 1, 2].map((m) => P0[m] * a + B[m] * b + P2[m] * c)); }
    }
    path.push(pts[pts.length - 1]);
  } else path = pts.slice();
  path = path.filter((q, i) => !i || len(sub(q, path[i - 1])) > 1e-5); if (path.length < 2) return;
  const closed = len(sub(path[0], path[path.length - 1])) < 1e-4; if (closed) path.pop();
  if (F.soft && p.r > 2.2 && !closed && path.length === 2) {
    const L = len(sub(path[1], path[0])), d = unit(sub(path[1], path[0])), e = 0.55, S = []; for (let i = 0; i <= 5; i++) { const a = Math.PI / 2 * i / 5; S.push([e - e * Math.cos(a), p.r - e + e * Math.sin(a)]); } const n = Math.ceil((L - 2 * e) / F.step); for (let i = 1; i < n; i++) S.push([e + (L - 2 * e) * i / n, p.r]); for (let i = 5; i >= 0; i--) S.push([L - S[i][0], S[i][1]]);
    const u = Math.abs(d[2]) < 0.9 ? unit(cross(d, [0, 0, 1])) : [1, 0, 0], v = cross(d, u), sg = clamp(Math.round(2 * Math.PI * p.r / 0.9), 20, 40), P = [], T = [], N = []; let run = 0;
    S.forEach(([t, r], i) => { if (i) run += Math.hypot(t - S[i - 1][0], r - S[i - 1][1]); const row = [], tr = [], nr = []; for (let k = 0; k <= sg; k++) { const a = 2 * Math.PI * k / sg, o = add(mul(u, Math.cos(a)), mul(v, Math.sin(a))), q = add(path[0], mul(d, t)), z = r + F.wrinkle * 0.9 * noise3(q[0] * 0.2 + Math.cos(a) + seed * 9, q[1] * 0.2 + Math.sin(a), q[2] * 0.2) * Math.min(1, (r - p.r + e) / e); row.push(add(q, mul(o, z))); tr.push([jit[0] + a * p.r, jit[1] + run]); nr.push(o); } P.push(row); T.push(tr); N.push(nr); });
    sheet(M, P, T, { wrapV: true, normal: (i, k) => N[i][k] }); capRing(M, path[0], P[0], mul(d, -1), jit); capRing(M, path[1], P[P.length - 1], d, jit);
    if (F.piping) for (const i of [3, S.length - 4]) ring(M, P[i].slice(0, sg), F.piping, 7, true, F.step, jit); return;
  }
  const seg = clamp(Math.round(2 * Math.PI * p.r / 0.3), p.r < 0.12 ? 6 : 10, 28), o = ring(M, path, p.r, seg, closed, Math.max(0.5, Math.min(F.step * 1.6, p.r * 6)), jit);
  if (!closed) { const n = o.fine.length; capRing(M, o.fine[0], o.P[0], unit(sub(o.fine[0], o.fine[1])), jit); capRing(M, o.fine[n - 1], o.P[n - 1], unit(sub(o.fine[n - 1], o.fine[n - 2])), jit); }
}
function ball(get, p, F, seed) {
  const M = get(p.mat, p), c = p.c, r = p.r, R = Math.max(...r), seg = clamp(Math.round(2 * Math.PI * R / 0.32), 10, 72), lat = Math.max(6, seg >> 1), P = [], T = [], jit = [hash(seed, 'u') * 61, hash(seed, 'v') * 83];
  for (let i = 0; i <= lat; i++) { const ph = -Math.PI / 2 + Math.PI * i / lat, row = [], tr = []; for (let s = 0; s <= seg; s++) { const a = 2 * Math.PI * s / seg; row.push([c[0] + r[0] * Math.cos(ph) * Math.cos(a), c[1] + r[1] * Math.cos(ph) * Math.sin(a), c[2] + r[2] * Math.sin(ph)]); tr.push([s / seg * 2 * Math.PI * R + jit[0], (ph + 1.6) * R + jit[1]]); } P.push(row); T.push(tr); }
  const ids = P.map((row, i) => row.map((q, s) => M.v(q, unit([(q[0] - c[0]) / r[0] / r[0], (q[1] - c[1]) / r[1] / r[1], (q[2] - c[2]) / r[2] / r[2]]), T[i][s])));
  for (let i = 0; i < lat; i++) for (let s = 0; s < seg; s++) M.quad(ids[i][s], ids[i][s + 1], ids[i + 1][s + 1], ids[i + 1][s]);
}
function sup(th, e) { const c = Math.cos(th), s = Math.sin(th), k = Math.pow(Math.pow(Math.abs(c), 2 / e) + Math.pow(Math.abs(s), 2 / e), -e / 2); return [c * k, s * k]; }
/* a cushion or a rounded lump: six grids that meet along the edges of a box and are drawn in to the rounded shape, so that
   no face has a pole in its middle and the cloth lies along each face. d, any direction, lands on the surface at S(d). */
function blob(get, p, F, seed) {
  const M = get(p.mat, p), h = [p.s[0] / 2, p.s[1] / 2, p.s[2] / 2], e1 = (p.e && p.e[0]) || 0.6, e2 = (p.e && p.e[1]) || 0.5, n1 = 2 / e1, n2 = 2 / e2, R = turn(p), jit = [hash(seed, 'u') * 61, hash(seed, 'v') * 83];
  const mx = Math.max(...h), small = mx < 2.2, thin = h.indexOf(Math.min(...h)), soft = F.soft && !small, w = soft ? F.wrinkle * 1.5 : F.organic && !small ? 0.06 * mx : 0, step = small ? Math.max(0.16, mx / 7) : F.step;
  const S = (d) => { const t = Math.pow(Math.pow(Math.pow(Math.abs(d[0]), n2) + Math.pow(Math.abs(d[1]), n2), n1 / n2) + Math.pow(Math.abs(d[2]), n1), -1 / n1); return [h[0] * d[0] * t, h[1] * d[1] * t, h[2] * d[2] * t]; };
  /* cloth is not quite even: a slow swell from being sat on, and finer creases over it */
  const G = (d) => { let q = S(d); if (w) { const n = unit([q[0] / h[0] / h[0], q[1] / h[1] / h[1], q[2] / h[2] / h[2]]); q = add(q, mul(n, w * fbm(q[0] * 0.24 + seed * 31, q[1] * 0.24, q[2] * 0.24, 3) + (soft ? w * 1.3 * noise3(q[0] * 0.085 + seed * 57, q[1] * 0.085, q[2] * 0.085) : 0))); } return q; };
  /* along each axis, closer together toward the edges, where the surface turns */
  const A = h.map((v) => { const n = clamp(Math.round(2 * v * 1.12 / step), small ? 5 : 7, 44); return Array.from({ length: n + 1 }, (_, i) => { const s = i / n * 2 - 1; return 0.5 * s + 0.5 * (1.5 * s - 0.5 * s * s * s); }); });
  for (let k = 0; k < 3; k++) for (const sg of [-1, 1]) {
    /* across: x where the face has it; along: the other way */
    const [i, j] = k === 0 ? [1, 2] : k === 1 ? [0, 2] : [0, 1], U = A[i], V = A[j], D = (u, v) => { const d = [0, 0, 0]; d[k] = sg; d[i] = u; d[j] = v; return d; }, P = U.map((u) => V.map((v) => G(D(u, v)))), E = 0.012;
    const run = (get2, n) => { const m = n >> 1, L = [0]; for (let q = 1; q < n; q++) L.push(L[q - 1] + len(sub(get2(q), get2(q - 1)))); const mid = n % 2 ? L[m] : (L[m - 1] + L[m]) / 2; return L.map((x) => x - mid); };
    const along = V.map((_, b) => run((q) => P[q][b], U.length)), up = U.map((_, a) => run((q) => P[a][q], V.length));
    const ids = P.map((row, a) => row.map((q, b) => { const du = sub(G(D(U[a] + E, V[b])), G(D(U[a] - E, V[b]))), dv = sub(G(D(U[a], V[b] + E)), G(D(U[a], V[b] - E))); let n = unit(cross(du, dv)); if (dot(n, [q[0] / h[0] / h[0], q[1] / h[1] / h[1], q[2] / h[2] / h[2]]) < 0) n = mul(n, -1); return M.v(add(R(q), p.c), R(n), [along[b][a] + jit[0] + (k * 2 + sg) * 17.3, up[a][b] + jit[1]]); }));
    for (let a = 0; a < U.length - 1; a++) for (let b = 0; b < V.length - 1; b++) { const q = [ids[a][b], ids[a + 1][b], ids[a + 1][b + 1], ids[a][b + 1]]; if (len(sub(P[a][b], P[a + 1][b + 1])) <= len(sub(P[a + 1][b], P[a][b + 1]))) { M.tri(q[0], q[1], q[2]); M.tri(q[0], q[2], q[3]); } else { M.tri(q[0], q[1], q[3]); M.tri(q[1], q[2], q[3]); } }
  }
  /* the welt: round both faces of a boxed cushion, round the middle of a thin or a plump one */
  const [i, j] = [0, 1, 2].filter((q) => q !== thin); if (!soft || !F.piping || h[i] < 4 || h[j] < 4 || h[thin] > 0.6 * Math.min(h[i], h[j])) return;
  const boxed = e1 < 0.42 && h[thin] >= 1.9, r = F.piping * (boxed ? 1 : 0.85), N = Math.round(2 * (h[i] + h[j]) / (F.step * 1.1));
  for (const at of boxed ? [-1, 1] : [0]) {
    /* points where the cord turns, few where it runs straight */
    const all = [], Q = N * 8, path = []; for (let q = 0; q < Q; q++) { const t = q / Q * 4, side = Math.floor(t), f = (t - side) * 2 - 1, u = [[1, f], [-f, 1], [-1, -f], [f, -1]][side], d = [0, 0, 0]; d[i] = u[0]; d[j] = u[1]; d[thin] = at * 0.97; const v = G(d), o = unit([v[0] / h[0] / h[0], v[1] / h[1] / h[1], v[2] / h[2] / h[2]]); all.push(add(v, mul(o, r * 0.35))); }
    let last = 0, dir = null; for (let q = 0; q < Q; q++) { const e = unit(sub(all[(q + 1) % Q], all[q])); if (!dir || dot(e, dir) < 0.982 || len(sub(all[q], all[last])) > F.step * 1.15) { path.push(add(R(all[q]), p.c)); last = q; dir = e; } }
    ring(M, path, r, 7, true, F.step * 1.2, jit);
  }
}

/* ------------------------------------------------------------------ shells and lofts (chairs, sofas) */
const crP = (P, i, t) => { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[Math.min(P.length - 1, i + 1)], p3 = P[Math.min(P.length - 1, i + 2)]; return p1.map((_, k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t)); };
export function resample(P, n) {
  const fine = [], L = [0], out = []; for (let i = 0; i < P.length - 1; i++) for (let s = 0; s < 8; s++) fine.push(crP(P, i, s / 8)); fine.push(P[P.length - 1].slice());
  for (let i = 1; i < fine.length; i++) L.push(L[i - 1] + dist2(fine[i], fine[i - 1]));
  let j = 0; for (let i = 0; i <= n; i++) { const t = L[L.length - 1] * i / n; while (j < L.length - 2 && L[j + 1] < t) j++; const f = (t - L[j]) / Math.max(1e-9, L[j + 1] - L[j]); out.push([lerp(fine[j][0], fine[j + 1][0], f), lerp(fine[j][1], fine[j + 1][1], f)]); }
  return out;
}
const frames = (R) => R.map((p, i) => { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], ty = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(ty, tz) || 1; return { p, n: [-tz / l, ty / l] }; });
function shell(get, p, F, seed) {
  const M = get(p.mat, p), Fr = frames(resample(p.path, 240)), tot = p.path.reduce((s, q, i) => (i ? s + dist2(q, p.path[i - 1]) : 0), 0), rows = clamp(Math.round(tot / F.step * 1.5), 18, 72), hw = p.hw, th = p.th, pw = p.pw || 2.6, e = 2 / pw, dish = p.dish || 0, x0 = p.x0 || 0, taper = p.taper === undefined ? 0.55 : p.taper;
  const seg = clamp(Math.round(4 * hw / F.step), 24, 88), Fp = [], S = [0], jit = [hash(seed, 'u') * 61, hash(seed, 'v') * 83], soft = F.soft && th > 1;
  for (const k of new Set(Array.from({ length: rows + 1 }, (_, i) => Math.round(240 * (0.5 - 0.5 * Math.cos(Math.PI * i / rows)))))) Fp.push(Fr[k]); const nv = Fp.length - 1;
  for (let i = 1; i <= nv; i++) S.push(S[i - 1] + dist2(Fp[i].p, Fp[i - 1].p));
  const total = S[nv], r = Math.min(p.r === undefined ? hw * 0.35 : p.r, hw * 0.98, total / 2), P = [], T = [];
  for (let i = 0; i <= nv; i++) {
    const de = Math.min(S[i], total - S[i]); let w = de >= r ? hw : hw - r + Math.sqrt(Math.max(0, r * r - (r - de) * (r - de))); w = Math.max(w, hw * 0.08);
    const tk = th / 2 * (taper + (1 - taper) * Math.sqrt(Math.min(1, de / Math.max(1e-6, r)))), row = [], tr = [];
    for (let k = 0; k <= seg; k++) {
      const q = sup(2 * Math.PI * k / seg, e); let off = tk * q[1] + dish * q[0] * q[0];
      if (soft) off += F.wrinkle * 0.9 * fbm(w * q[0] * 0.3 + seed * 17, S[i] * 0.3, Math.sign(q[1]) * 3, 3) * Math.sign(q[1]) * Math.min(1, Math.abs(q[1]) * 2);
      row.push([x0 + w * q[0], Fp[i].p[0] + Fp[i].n[0] * off, Fp[i].p[1] + Fp[i].n[1] * off]); tr.push([w * q[0] + jit[0] + (q[1] < 0 ? 40 : 0), S[i] + jit[1]]);
    }
    P.push(row); T.push(tr);
  }
  const cen = (i) => [x0, Fp[i].p[0], Fp[i].p[1]];
  sheet(M, P, T, { wrapV: true, normal: (i, k) => sub(P[i][k], add(cen(i), [0, Fp[i].n[0] * dish * Math.pow((P[i][k][0] - x0) / hw, 2), Fp[i].n[1] * dish * Math.pow((P[i][k][0] - x0) / hw, 2)])) });
  for (const i of [0, nv]) { const d = unit(sub(cen(i), cen(i ? nv - 1 : 1))); capRing(M, P[i].reduce((s, q) => add(s, mul(q, 1 / P[i].length)), [0, 0, 0]), P[i], d, jit); }
  if (soft && F.piping && hw > 5) for (const sd of [1]) { const path = []; for (let i = 0; i <= nv; i++) path.push(P[i][0]); for (let i = nv; i >= 0; i--) path.push(P[i][seg >> 1]); ring(M, path.filter((q, i) => !i || len(sub(q, path[i - 1])) > 0.05), F.piping * sd, 7, true, F.step * 1.4, jit); }
}
export function loopPts(P, n) {
  const m = P.length, fine = [], L = [0], out = [];
  for (let i = 0; i < m; i++) for (let s = 0; s < 8; s++) { const p0 = P[(i + m - 1) % m], p1 = P[i], p2 = P[(i + 1) % m], p3 = P[(i + 2) % m], t = s / 8; fine.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t))); }
  fine.push(fine[0]); for (let i = 1; i < fine.length; i++) L.push(L[i - 1] + dist2(fine[i], fine[i - 1]));
  let j = 0; for (let i = 0; i < n; i++) { const t = L[L.length - 1] * i / n; while (j < L.length - 2 && L[j + 1] < t) j++; const f = (t - L[j]) / Math.max(1e-9, L[j + 1] - L[j]); out.push([lerp(fine[j][0], fine[j + 1][0], f), lerp(fine[j][1], fine[j + 1][1], f)]); }
  return out;
}
function closestOn(L, q) { let best = null, bd = 1e18; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), c = [a[0] + dx * t, a[1] + dy * t], d = (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2; if (d < bd) { bd = d; best = c; } } return best; }
function loft(get, p, F, seed) {
  const n = 180, nu = 110, M = get(p.mat, p), P2 = loopPts(p.prof, n), pw = p.pw || 3.2, hwf = p.hw, sx = p.seamsX || [], sd = p.seamDepth || 0.1, ss = p.seamSig || 0.9, cr = p.creases || [], jit = [hash(seed, 'u') * 61, hash(seed, 'v') * 83];
  const A = P2.map((q) => closestOn(p.skel, q)), CF = P2.map((q) => { let f = 0; for (const c of cr) { const d = Math.hypot(q[0] - c[0], q[1] - c[1]) / c[3]; f = Math.max(f, c[2] * Math.exp(-d * d)); } return f; });
  const fe = 0.07, ue = Math.pow(1 - Math.pow(fe, pw), 1 / pw), US = [-ue]; for (let i = 1; i < nu; i++) US.push(-Math.cos(Math.PI * i / nu)); US.push(ue);
  const P = [], T = []; let S = [0]; for (let j = 1; j <= n; j++) S.push(S[j - 1] + dist2(P2[j % n], P2[j - 1]));
  for (const u of US) {
    const f = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), pw)), 1 / pw), row = [], tr = [];
    for (let jj = 0; jj <= n; jj++) {
      const j = jj % n, ze = A[j][1] + (P2[j][1] - A[j][1]) * f, t = clamp((ze - hwf[0]) / (hwf[2] - hwf[0]), 0, 1), x = (hwf[1] + (hwf[3] - hwf[1]) * t) * u; let g = 0;
      for (const s of sx) { const d = (x - s) / ss; g = Math.max(g, sd * Math.exp(-d * d)); }
      const wr = F.soft ? F.wrinkle * 0.05 * fbm(x * 0.3 + seed, P2[j][0] * 0.3, P2[j][1] * 0.3, 3) : 0, sc = f * (1 - g) * (1 - CF[j]) + wr;
      row.push([x, A[j][0] + (P2[j][0] - A[j][0]) * sc, A[j][1] + (P2[j][1] - A[j][1]) * sc]); tr.push([x + jit[0], S[jj] + jit[1]]);
    }
    P.push(row); T.push(tr);
  }
  sheet(M, P, T, { wrapV: true, normal: (i, jj) => { const j = jj % n; return sub(P[i][jj], [P[i][jj][0] * 0.9, A[j][0], A[j][1]]); } });
  for (const i of [0, P.length - 1]) { const poly = P[i].slice(0, n).map((q) => [q[1], q[2]]), x = P[i][0][0], ccw = area2(poly) > 0, pp = ccw ? poly : poly.slice().reverse(), fl = fill(pp, null, F.step), ids = fl.pts.map((q) => M.v([x, q[0], q[1]], [i ? 1 : -1, 0, 0], [q[0] + jit[0], q[1] + jit[1]])); for (const t of fl.tris) M.tri(ids[t[0]], ids[t[1]], ids[t[2]]); }
}

/* ------------------------------------------------------------------ anything drawn by hand (the décor): cut finer, kept as it is */
export function refine(g, step) {
  const M = new Mesh(g.mat, { glow: g.glow }), P = g.pos, N = g.nrm, V = [];
  for (let i = 0; i < P.length / 3; i++) { const lx = P[i * 3], ly = P[i * 3 + 1], lz = P[i * 3 + 2], nz = N[i * 3 + 2]; V.push({ p: [lx, ly, lz], n: [N[i * 3], N[i * 3 + 1], nz], t: Math.abs(nz) > 0.7 ? [ly, lx] : [lx + ly, lz] }); }
  let T = []; for (let i = 0; i < g.idx.length; i += 3) T.push([g.idx[i], g.idx[i + 1], g.idx[i + 2]]);
  for (let pass = 0; pass < 9; pass++) {
    const mid = new Map(), nt = []; let any = false;
    const m = (a, b) => { if (len(sub(V[a].p, V[b].p)) <= step) return -1; const k = a < b ? a + '_' + b : b + '_' + a; if (mid.has(k)) return mid.get(k); any = true; const A = V[a], B = V[b], h = (x, y) => x.map((v, i) => (v + y[i]) / 2); V.push({ p: h(A.p, B.p), n: unit(h(A.n, B.n)), t: h(A.t, B.t) }); mid.set(k, V.length - 1); return V.length - 1; };
    for (const [a, b, c] of T) {
      const x = m(a, b), y = m(b, c), z = m(c, a), n = (x >= 0) + (y >= 0) + (z >= 0);
      if (!n) nt.push([a, b, c]); else if (n === 3) nt.push([a, x, z], [x, b, y], [z, y, c], [x, y, z]);
      else if (n === 1) { if (x >= 0) nt.push([a, x, c], [x, b, c]); else if (y >= 0) nt.push([b, y, a], [y, c, a]); else nt.push([c, z, b], [z, a, b]); }
      else if (x < 0) nt.push([c, z, y], [z, a, b], [z, b, y]); else if (y < 0) nt.push([a, x, z], [x, b, c], [x, c, z]); else nt.push([b, y, x], [y, c, a], [y, a, x]);
    }
    T = nt; if (!any) break;
  }
  for (const v of V) M.v(v.p, v.n, v.t); for (const t of T) M.idx.push(...t); return M;
}

/* a button sewn through a cushion draws the padding in round it; gives the button where it then sits */
function pressIn(out, b) {
  let best = 3, n = null, up0 = 0; const c = b.c; for (const g of out) { const P = g.pos; for (let i = 0; i < P.length; i += 3) { const r = [P[i] - c[0], P[i + 1] - c[1], P[i + 2] - c[2]], d = len(r); if (d < best) { best = d; n = [g.nrm[i], g.nrm[i + 1], g.nrm[i + 2]]; up0 = dot(r, n); } } } if (!n) return b;
  const R = 1.7, D = 0.42; for (const g of out) { const P = g.pos, N = g.nrm; for (let i = 0; i < P.length; i += 3) { const r = [P[i] - c[0], P[i + 1] - c[1], P[i + 2] - c[2]], up = dot(r, n); if (Math.abs(up - up0) > 1.2) continue; const t = sub(r, mul(n, up)), d2 = dot(t, t); if (d2 > R * R * 5 || N[i] * n[0] + N[i + 1] * n[1] + N[i + 2] * n[2] < 0.3) continue; const k = D * Math.exp(-d2 / R / R), m = unit(sub([N[i], N[i + 1], N[i + 2]], mul(t, 2 * k / R / R))); for (let z = 0; z < 3; z++) { P[i + z] -= n[z] * k; N[i + z] = m[z]; } } }
  return { ...b, c: add(c, mul(n, up0 - D * 0.85)) };
}

/* ------------------------------------------------------------------ a whole piece */
const cache = new WeakMap();
export function buildPiece(C, type, log) {
  let mine = cache.get(C); if (!mine) cache.set(C, (mine = {})); if (mine[type]) return mine[type];
  const it = C.ITEMS[type], by = new Map(), out = [];
  const get = (mat, p) => { const F = finishOf(C, mat), k = mat + (p.glow ? '|g' : '') + (F.two ? '|2' : ''); if (!by.has(k)) { const m = new Mesh(mat, { glow: p.glow || (C.MATS[mat] || {}).kind === 'glow', two: F.two }); by.set(k, m); out.push(m); } return by.get(k); };
  if (!it.parts) C.buildMesh(type).groups.forEach((g) => out.push(refine(g, STEP)));
  else {
    let parts = it.parts.map((p, i) => ({ ...p, _i: i }));
    parts = plantOf(C, type, parts, get, Mesh) || parts;             /* leaves and stems drawn as a plant grows */
    parts = beddingOf(C, type, parts, get, Mesh) || parts;           /* duvets, sheets, pillows and throws as cloth */
    const up = upholsterOf(C, type, parts);                          /* buttons and folds, moulded shells, rolled arms */
    const make = (p) => {
      const F = finishOf(C, p.mat), seed = hash(type, p._i);
      if (p.t === 'box') box(get, p, F, seed); else if (p.t === 'ext') { if (!ext(get, p, F, seed) && log) log(type + ' part ' + p._i + ': outline filled with a small area error'); }
      else if (p.t === 'lathe') lathe(get, p, F, seed); else if (p.t === 'leg') leg(get, p, F, seed); else if (p.t === 'tube') tube(get, p, F, seed);
      else if (p.t === 'ball') ball(get, p, F, seed); else if (p.t === 'blob') blob(get, p, F, seed); else if (p.t === 'shell') shell(get, p, F, seed); else if (p.t === 'loft') loft(get, p, F, seed);
    };
    up.parts.forEach(make); for (const b of up.buttons) make(pressIn(out, b));
    if (it.fit) {
      const b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (const g of out) for (let i = 0; i < g.pos.length; i += 3) for (let k = 0; k < 3; k++) { b[k * 2] = Math.min(b[k * 2], g.pos[i + k]); b[k * 2 + 1] = Math.max(b[k * 2 + 1], g.pos[i + k]); }
      const kx = it.w / (b[1] - b[0]), ky = it.d / (b[3] - b[2]), kz = it.h / b[5], mx = (b[0] + b[1]) / 2, my = (b[2] + b[3]) / 2;
      for (const g of out) for (let i = 0; i < g.pos.length; i += 3) { g.pos[i] = (g.pos[i] - mx) * kx; g.pos[i + 1] = (g.pos[i + 1] - my) * ky; g.pos[i + 2] *= kz; const n = unit([g.nrm[i] / kx, g.nrm[i + 1] / ky, g.nrm[i + 2] / kz]); g.nrm[i] = n[0]; g.nrm[i + 1] = n[1]; g.nrm[i + 2] = n[2]; }
    }
  }
  return (mine[type] = out.filter((m) => m.idx.length));
}
