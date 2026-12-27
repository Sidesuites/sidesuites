/* Beds made up with cloth. The catalogue draws mattress, duvet, sheet, pillows and throw as rounded boxes; here the same
   pieces, in the same places, are cloth that has been let fall: a sheet of small weights joined by threads that do not
   stretch, dropped on the mattress until it lies still (duvets, throws), or two sheets sewn round the edge and filled
   (pillows, cushions).
   beddingOf(C, type, parts, get) -> the parts still to be drawn the ordinary way, or null when the piece is no bed */
import { sheet, hash, rng, noise3, fbm } from './mesher.mjs';

const D2R = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------------ cloth: points, threads, and what they rest on */
class Cloth {
  constructor() { this.x = []; this.w = []; this.C = []; }
  add(x, y, z, w = 1) { this.x.push(x, y, z); this.w.push(w); return this.w.length - 1; }
  tie(a, b, k = 1, len) { const X = this.x; this.C.push(a, b, len ?? Math.hypot(X[a * 3] - X[b * 3], X[a * 3 + 1] - X[b * 3 + 1], X[a * 3 + 2] - X[b * 3 + 2]), k); }
  /* step: position-based dynamics. `push` moves a point out of whatever it is inside and says how much it drags there */
  run(steps, o) {
    const n = this.w.length, x = Float64Array.from(this.x), p = Float64Array.from(x), C = Float64Array.from(this.C), W = this.w, m = C.length / 4, damp = o.damp ?? 0.985, it = o.iters || 8, g = o.gravity ?? 0.035;
    for (let s = 0; s < steps; s++) {
      const f = s / steps;
      for (let i = 0; i < n; i++) { if (!W[i]) continue; const k = i * 3; for (let a = 0; a < 3; a++) { const v = (x[k + a] - p[k + a]) * damp; p[k + a] = x[k + a]; x[k + a] += clamp(v, -0.45, 0.45); } x[k + 2] -= g; }
      if (o.force) o.force(x, f, s);
      for (let q = 0; q < it; q++) {
        const rev = (q + s) & 1;
        for (let c0 = 0; c0 < m; c0++) { const c = (rev ? m - 1 - c0 : c0) * 4, a = C[c] * 3, b = C[c + 1] * 3, dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, wa = W[C[c]], wb = W[C[c + 1]], ws = wa + wb; if (!ws) continue; let k = C[c + 3]; if (k < 0) { if (l >= C[c + 2]) continue; k = -k; } const e = (l - C[c + 2]) / l / ws * k; x[a] += dx * e * wa; x[a + 1] += dy * e * wa; x[a + 2] += dz * e * wa; x[b] -= dx * e * wb; x[b + 1] -= dy * e * wb; x[b + 2] -= dz * e * wb; }
        if (o.push) for (let i = 0; i < n; i++) if (W[i]) o.push(x, p, i, f);
      }
    }
    this.x = Array.from(x); return this;
  }
}
/* out of a box with rounded edges (r), grown by t; friction mu */
function rub(x, p, k, nx, ny, nz, mu) { const vx = x[k] - p[k], vy = x[k + 1] - p[k + 1], vz = x[k + 2] - p[k + 2], vn = vx * nx + vy * ny + vz * nz; x[k] -= (vx - nx * vn) * mu; x[k + 1] -= (vy - ny * vn) * mu; x[k + 2] -= (vz - nz * vn) * mu; return true; }
function boxPush(b, t, mu) {
  const r = b.r, hx = b.h[0] - r, hy = b.h[1] - r, hz = b.h[2] - r, R = r + t, [cx, cy, cz] = b.c, bx = b.h[0] + t, by = b.h[1] + t, bz = b.h[2] + t;
  return (x, p, i) => {
    const k = i * 3, qx = x[k] - cx, qy = x[k + 1] - cy, qz = x[k + 2] - cz; if (qx > bx || qx < -bx || qy > by || qy < -by || qz > bz || qz < -bz) return false;
    let nx = qx - (qx < -hx ? -hx : qx > hx ? hx : qx), ny = qy - (qy < -hy ? -hy : qy > hy ? hy : qy), nz = qz - (qz < -hz ? -hz : qz > hz ? hz : qz), l = nx * nx + ny * ny + nz * nz, e;
    if (l > 1e-18) { l = Math.sqrt(l); if (l >= R) return false; nx /= l; ny /= l; nz /= l; e = R - l; }
    else { const sx = hx - Math.abs(qx), sy = hy - Math.abs(qy), sz = (hz - Math.abs(qz)) * 0.5; nx = ny = nz = 0; if (sz < sx && sz < sy) { nz = 1; e = hz - qz + R; } else if (sx <= sy) { nx = qx < 0 ? -1 : 1; e = sx + R; } else { ny = qy < 0 ? -1 : 1; e = sy + R; } }      /* deep inside: up if it can, else out at the nearest side */
    x[k] += nx * e; x[k + 1] += ny * e; x[k + 2] += nz * e; return rub(x, p, k, nx, ny, nz, mu);
  };
}
/* off the face of a cloth that already lies there: each point keeps track of the nearest point of that cloth as it moves */
function clothPush(G, t, mu) {
  const nu = G.length, nv = G[0].length, N = faces(G), q = new Float64Array(nu * nv * 3), m = new Float64Array(nu * nv * 3), near = []; G.forEach((r, i) => r.forEach((p, j) => { for (let a = 0; a < 3; a++) { q[(i * nv + j) * 3 + a] = p[a]; m[(i * nv + j) * 3 + a] = N[i][j][a]; } }));
  return (x, p, i) => {
    const k = i * 3, X = x[k], Y = x[k + 1], Z = x[k + 2], far = (c) => (q[c * 3] - X) ** 2 + (q[c * 3 + 1] - Y) ** 2 + (q[c * 3 + 2] - Z) ** 2; let c = near[i], d;
    if (c === undefined) { d = 1e9; for (let e = 0; e < nu * nv; e++) { const f = far(e); if (f < d) { d = f; c = e; } } } else d = far(c);
    for (let hop = 0; hop < 4; hop++) { const u = (c / nv) | 0, v = c % nv; let b = c; for (let a = Math.max(0, u - 1); a <= Math.min(nu - 1, u + 1); a++) for (let w = Math.max(0, v - 1); w <= Math.min(nv - 1, v + 1); w++) { const e = a * nv + w, f = far(e); if (f < d) { d = f; b = e; } } if (b === c) break; c = b; }
    near[i] = c; if (d > 2.6) return false; c *= 3; const nx = m[c], ny = m[c + 1], nz = m[c + 2], h = (X - q[c]) * nx + (Y - q[c + 1]) * ny + (Z - q[c + 2]) * nz; if (h >= t) return false;
    x[k] += nx * (t - h); x[k + 1] += ny * (t - h); x[k + 2] += nz * (t - h); return rub(x, p, k, nx, ny, nz, mu);
  };
}
function faces(G) {
  const nu = G.length, nv = G[0].length; return G.map((r, i) => r.map((_, j) => { const a = G[Math.min(nu - 1, i + 1)][j], b = G[Math.max(0, i - 1)][j], c = G[i][Math.max(0, j - 1)], d = G[i][Math.min(nv - 1, j + 1)], u = a.map((v, k) => v - b[k]), w = c.map((v, k) => v - d[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; return n.map((v) => v / l); }));
}

/* a grid of cloth, nu x nv points, with threads along, across, slantwise, and stiffer ones that resist bending */
function weave(K, nu, nv, at, o = {}) {
  const id = []; for (let i = 0; i < nu; i++) { id.push([]); for (let j = 0; j < nv; j++) id[i].push(K.add(...at(i, j))); }
  const rest = o.rest || ((i, j, a, b) => undefined), T = (a, b, c, d, k) => { if (c < 0 || d < 0 || c >= nu || d >= nv) return; K.tie(id[a][b], id[c][d], k, rest(a, b, c, d)); };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { T(i, j, i + 1, j, 1); T(i, j, i, j + 1, 1); T(i, j, i + 1, j + 1, o.shear ?? 0.35); T(i, j, i + 1, j - 1, o.shear ?? 0.35); T(i, j, i + 2, j, o.bend ?? 0.12); T(i, j, i, j + 2, o.bend ?? 0.12); }
  return id;
}

/* the soft ridges a cover keeps when it has been smoothed by hand: long, wandering, running mostly up the bed and off to its corners */
const ridge = (x) => Math.pow(1 - Math.min(1, Math.abs(x) * 1.5), 3);
function creases(u, v, s) {
  const a = noise3(u * 0.045 + s, v * 0.045, 4.2) * 4.5, b = noise3(u * 0.05, v * 0.05 + s, 8.8) * 4.5, k = 0.5 + 0.5 * noise3(u * 0.05 + 9, v * 0.04 + s, 2.9), rot = (g) => [u * Math.cos(g) - v * Math.sin(g), u * Math.sin(g) + v * Math.cos(g)];
  const p = rot(0.42), q = rot(-0.5), m = rot(1.35);
  return ridge(noise3((p[0] + a) * 0.15, p[1] * 0.032 + s, 1.1)) * k * 1.0 + ridge(noise3((q[0] + b) * 0.17 + 40, q[1] * 0.036 + s, 5.5)) * (1 - k) * 0.9 + ridge(noise3((m[0] + a) * 0.12 + 80, m[1] * 0.04 + s, 6.6)) * 0.45 * k + 0.55 * fbm(u * 0.085 + s, v * 0.085, 0.7, 2);
}

/* ------------------------------------------------------------------ a cover: duvet, folded sheet or throw, let fall over what is under it */
/* o: x0..x1, y0..y1 the part of the bed top it covers; side, foot: how far it hangs there; top: how thick it lies;
   under: boxes it rests on; seed; loose: how much more cloth than it needs, which is what makes the creases */
function cover(M, o) {
  const s = o.step || 0.92, loose = 1 + (o.loose ?? 0.018), W = (o.x1 - o.x0) + 2 * o.side, L = (o.y1 - o.y0) + (o.foot || 0), nu = Math.round(W / s) + 1, nv = Math.round(L / s) + 1, su = W / (nu - 1), sv = L / (nv - 1), z = o.z + 1.2, cx = (o.x0 + o.x1) / 2, sd = o.seed * 40;
  const K = new Cloth(), th = o.th ?? 0.35, y0 = o.y1 - L;
  /* it starts flat just above the bed, a little rumpled */
  const flat = (i, j) => { let x = i * su - W / 2, y = j * sv; const hx = Math.abs(x) - (W / 2 - o.side), hy = y - (L - (o.foot || 0)); if (hx > 0 && hy > 0 && o.side > 1 && o.foot > 1) { const a = hx / o.side, b = hy / o.foot; x = Math.sign(x) * (W / 2 - o.side + o.side * a * Math.sqrt(1 - b * b / 2) * 0.96); y = L - o.foot + o.foot * b * Math.sqrt(1 - a * a / 2) * 0.96; } return [cx + x, o.y1 - y]; };
  const rum = (x, y) => (o.rum ?? 0.55) * fbm(x * 0.09 + sd, y * 0.09, 3.1, 3), id = weave(K, nu, nv, (i, j) => { const [x, y] = flat(i, j); return [x, y, z + rum(x, y), 1]; }, { rest: (a, b, c, d) => { const f = flat(a, b), g = flat(c, d); return Math.hypot(f[0] - g[0], f[1] - g[1]) * (Math.abs(a - c) + Math.abs(b - d) > 1 && (a === c || b === d) ? loose * 0.997 : loose * (1 + 0.012 * noise3((a + c) * 0.11 + sd, (b + d) * 0.11, 7.7))); }, bend: o.bend ?? 0.10, shear: 0.25 });
  const P = [...o.under.map((b) => boxPush(b, th, 0.35)), ...(o.on || []).map((G) => clothPush(G, th * 0.75 + 0.12, 0.4))], fl = o.floor ?? -1e9;
  K.run(o.steps || 260, { iters: 7, gravity: 0.045, damp: 0.965, push: (x, p, i) => { for (const f of P) f(x, p, i); if (x[i * 3 + 2] < fl) x[i * 3 + 2] = fl; } });
  /* the puff of the filling and the rolled hem: thick in the middle, thin at the seam */
  const X = K.x, pt = (i, j) => { const k = id[i][j] * 3; return [X[k], X[k + 1], X[k + 2]]; }, puff = o.puff ?? 0, G = [], NN = [];
  const nrm = (i, j) => { const a = pt(Math.min(nu - 1, i + 1), j), b = pt(Math.max(0, i - 1), j), c = pt(i, Math.max(0, j - 1)), d = pt(i, Math.min(nv - 1, j + 1)), u = a.map((v, k) => v - b[k]), w = c.map((v, k) => v - d[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; return n.map((v) => v / l); };
  for (let i = 0; i < nu; i++) { G.push([]); NN.push([]); for (let j = 0; j < nv; j++) { const e = Math.min(i * su, (nu - 1 - i) * su, j * sv, (nv - 1 - j) * sv), n = nrm(i, j), p = pt(i, j), h = th * 0.6 + puff * smooth(0, 4.5, e) * (0.82 + 0.36 * fbm(p[0] * 0.13 + sd, p[1] * 0.13, 1.5, 2)) + (o.crease ?? 0.3) * Math.max(0, 0.35 + creases(i * su, j * sv, sd)) * smooth(0, 3, e); G[i].push(p.map((v, k) => v + n[k] * h)); NN[i].push(n); } }
  const uv = (i, j, q = 0) => [i * su + q * 60 + sd, j * sv];
  sheet(M, G, G.map((r, i) => r.map((_, j) => uv(i, j))), { normal: (i, j) => NN[i][j] });
  /* the hem: round the edge and a little way back underneath */
  const loop = []; for (let i = 0; i < nu; i++) loop.push([i, 0]); for (let j = 1; j < nv; j++) loop.push([nu - 1, j]); for (let i = nu - 2; i >= 0; i--) loop.push([i, nv - 1]); for (let j = nv - 2; j >= 0; j--) loop.push([0, j]);
  const hem = o.hem ?? 0.22, H = [], U = [], ON = []; let run = 0;
  loop.forEach(([i, j], q) => {
    const a = G[i][j], n = NN[i][j], ii = clamp(i, 1, nu - 2), jj = clamp(j, 1, nv - 2), b = G[ii][jj], d = b.map((v, k) => a[k] - v), dn = d[0] * n[0] + d[1] * n[1] + d[2] * n[2], t = d.map((v, k) => v - n[k] * dn), l = Math.hypot(...t) || 1, u = t.map((v) => v / l), row = [], tr = [], nr = []; if (q) run += Math.hypot(...a.map((v, k) => v - G[loop[q - 1][0]][loop[q - 1][1]][k]));
    for (let k = 0; k <= 4; k++) { const f = Math.PI * k / 4; row.push(a.map((v, z) => v + u[z] * hem * Math.sin(f) + n[z] * hem * (Math.cos(f) - 1))); nr.push(u.map((v, z) => v * Math.sin(f) + n[z] * Math.cos(f))); tr.push([k * 0.3, run]); }
    row.push(a.map((v, z) => v - u[z] * 1.6 - n[z] * hem * 2)); nr.push(n.map((v) => -v)); tr.push([2.4, run]); H.push(row); U.push(tr); ON.push(nr);
  });
  sheet(M, H, U, { normal: (i, j) => ON[i][j] });
  if (o.stitch) o.stitch(G, NN, su, sv);
  return { G, NN, nu, nv, su, sv };
}

/* ------------------------------------------------------------------ a pillow or cushion: two sheets sewn round the edge and filled */
const filled = new Map();
function fillPillow(w, h, t, seed, o = {}) {
  const key = [w, h, t, seed, JSON.stringify(o)].join(); if (filled.has(key)) return filled.get(key);
  const s = o.step || Math.max(0.62, Math.max(w, h) / 34), cut = 1.075 + 0.35 * t / (w + h), W = w * cut, H = h * cut, nu = Math.round(W / s) + 1, nv = Math.round(H / s) + 1, su = W / (nu - 1), sv = H / (nv - 1), K = new Cloth(), sd = seed * 50, ear = o.ear ?? 0.6;
  /* a cover with its corners cut round: the last `round` of each corner is drawn in to a quarter circle */
  const R = o.round || 0, corner = (u, v, r, q) => { const a = (Math.abs(u) - 1 + r) / r, b = (Math.abs(v) - 1 + q) / q; if (!r || a <= 0 || b <= 0) return [u, v]; return [Math.sign(u) * (1 - r + r * a * Math.sqrt(1 - b * b / 2)), Math.sign(v) * (1 - q + q * b * Math.sqrt(1 - a * a / 2))]; };
  const side = [1, -1].map((g) => weave(K, nu, nv, (i, j) => { const [u, v] = corner(i / (nu - 1) * 2 - 1, j / (nv - 1) * 2 - 1, 2 * R / w, 2 * R / h), c = 1 - 0.095 * u * u * v * v * ear, bow = o.bow ?? 0.045; return [u * W / 2 * c * (1 + bow * (1 - v * v)), v * H / 2 * c * (1 + bow * (1 - u * u)), g * (0.25 * t * (1 - u ** 4) * (1 - v ** 4) + 0.02) + 0.25 * noise3(i * 0.16 + sd, j * 0.16, g * 3) * (1 - u ** 8) * (1 - v ** 8), 1]; }, { bend: o.bend ?? 0.10, shear: 0.25 }));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) if (i === 0 || j === 0 || i === nu - 1 || j === nv - 1) K.tie(side[0][i][j], side[1][i][j], 1, 0.03);
  /* four layers of cloth and a cord meet in the seam: it bends in one long bow, not in waves */
  if (o.seam) for (const E of [side[0].map((r) => r[0]), side[0].map((r) => r[nv - 1]), side[0][0], side[0][nu - 1]]) for (const n of [2, 4, 7, 12]) for (let i = 0; i + n < E.length; i++) K.tie(E[i], E[i + n], o.seam);
  const tris = []; for (const [q, g] of [[side[0], 1], [side[1], -1]]) for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = q[i][j], b = q[i + 1][j], c = q[i + 1][j + 1], d = q[i][j + 1]; if (g > 0) tris.push(a, b, c, a, c, d); else tris.push(a, c, b, a, d, c); }
  const vol = (x) => { let v = 0; for (let k = 0; k < tris.length; k += 3) { const a = tris[k] * 3, b = tris[k + 1] * 3, c = tris[k + 2] * 3; v += x[a] * (x[b + 1] * x[c + 2] - x[b + 2] * x[c + 1]) - x[a + 1] * (x[b] * x[c + 2] - x[b + 2] * x[c]) + x[a + 2] * (x[b] * x[c + 1] - x[b + 1] * x[c]); } return v / 6; }, want = w * h * t * (o.full ?? 0.52), N = new Float64Array(K.w.length * 3);
  let pr = 0;
  K.run(o.steps || 240, { iters: 9, gravity: 0, damp: 0.94, force: (x, f, st) => {
    if (st % 3 === 0) pr = clamp(pr + (want - vol(x)) / want * 0.05, 0, 0.24); N.fill(0); for (let k = 0; k < tris.length; k += 3) { const a = tris[k] * 3, b = tris[k + 1] * 3, c = tris[k + 2] * 3, u = [x[b] - x[a], x[b + 1] - x[a + 1], x[b + 2] - x[a + 2]], v = [x[c] - x[a], x[c + 1] - x[a + 1], x[c + 2] - x[a + 2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [a, b, c]) for (let z = 0; z < 3; z++) N[q + z] += n[z]; }
    const k = pr / (su * sv * 3); for (let i = 0; i < N.length; i++) x[i] += N[i] * k;
    if (o.lie && f > 0.25) { const flat = -t * 0.40; for (let i = 0; i < x.length; i += 3) if (x[i + 2] < flat) x[i + 2] = lerp(x[i + 2], flat, 0.5); }        /* the side it lies on goes flat */
    if (o.dent && f > 0.3) for (let i = 0; i < x.length; i += 3) { const d = Math.hypot((x[i] - o.dent[0] * w) / (w * 0.24), (x[i + 1] - o.dent[1] * h) / (h * 0.36)); if (d < 1 && x[i + 2] > 0) { const lim = t * (0.5 - o.dent[2] * (1 - d * d) * (1 - d * d)); if (x[i + 2] > lim) x[i + 2] = lerp(x[i + 2], lim, 0.25); } }
  } });
  const X = K.x, b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < X.length; i++) { const a = i % 3; b[a * 2] = Math.min(b[a * 2], X[i]); b[a * 2 + 1] = Math.max(b[a * 2 + 1], X[i]); }
  const k = [w / (b[1] - b[0]), h / (b[3] - b[2]), t / (b[5] - b[4])], out = side.map((q) => q.map((r) => r.map((i) => [(X[i * 3] - (b[0] + b[1]) / 2) * k[0], (X[i * 3 + 1] - (b[2] + b[3]) / 2) * k[1], (X[i * 3 + 2] - (b[4] + b[5]) / 2) * k[2]])));
  const r = { side: out, nu, nv, su, sv }; filled.set(key, r); return r;
}
/* put one down: place(p) takes a point of the pillow to where it goes */
function pillow(M, F, place, turnN, o = {}) {
  const { side, nu, nv, su, sv } = F, j0 = (o.seed || 0) * 60;
  side.forEach((q, g) => sheet(M, q.map((r) => r.map(place)), q.map((r, i) => r.map((_, j) => [i * su + j0 + g * 33, j * sv + j0])), { normal: (i, j) => turnN([q[i][j][0] * 0.02, q[i][j][1] * 0.02, g ? -1 : 1]) }));
  /* the seam: a thin flange or cord round the edge */
  const a = side[0], loop = []; for (let i = 0; i < nu; i++) loop.push([i, 0]); for (let j = 1; j < nv; j++) loop.push([nu - 1, j]); for (let i = nu - 2; i >= 0; i--) loop.push([i, nv - 1]); for (let j = nv - 2; j >= 0; j--) loop.push([0, j]);
  const r = o.cord ?? 0.10, P = [], T = [], NN = []; let run = 0;
  loop.forEach(([i, j], k) => { const p = a[i][j], q = side[1][i][j], c = p.map((v, z) => (v + q[z]) / 2), l = Math.hypot(c[0], c[1]) || 1, m = Math.max(0.2, Math.hypot(c[0] * nv, c[1] * nu)), u = [c[0] * nv / m, c[1] * nu / m, 0]; void l; if (k) { const b = loop[k - 1]; run += Math.hypot(p[0] - a[b[0]][b[1]][0], p[1] - a[b[0]][b[1]][1], p[2] - a[b[0]][b[1]][2]); } const row = [], tr = [], nr = []; for (let s = 0; s <= 6; s++) { const f = 2 * Math.PI * s / 6, n = [u[0] * Math.cos(f), u[1] * Math.cos(f), Math.sin(f)]; row.push(place(c.map((v, z) => v + u[z] * r * 0.5 + n[z] * r))); tr.push([s * 0.1, run]); nr.push(turnN(n)); } P.push(row); T.push(tr); NN.push(nr); });
  sheet(M, P, T, { wrapV: true, wrapU: true, normal: (i, j) => NN[i][j] });
}
const turner = (rx, rz) => { const cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz); return (v) => { const y = v[1] * cx - v[2] * sx, z = v[1] * sx + v[2] * cx; return [v[0] * cz - y * sz, v[0] * sz + y * cz, z]; }; };
/* a pillow lying down (or leaning), or a cushion standing up, where the catalogue has one */
function lay(M, p, i, o = {}) {
  const up = p.s[2] > p.s[1] * 1.25, w = p.s[0], h = up ? p.s[2] : p.s[1], t = up ? p.s[1] : p.s[2], sd = hash('pillow', i, w), R = rng(sd), F = fillPillow(w, h, t, sd, { ear: up ? 0.4 : 0.5, round: up ? Math.min(2.4, 0.15 * Math.min(w, h)) : 0, full: up ? 0.50 : 0.60, bend: up ? 0.12 : 0.10, lie: !up, seam: up ? 1 : 0, bow: up ? 0.03 : 0.05, dent: up ? null : [(R() - 0.5) * 0.18, 0.02 + (R() - 0.5) * 0.12, 0.04 + 0.07 * R()], ...o }), rx = (p.rx || 0) * D2R + (up ? Math.PI / 2 : 0), A = turner(rx, ((p.rz || 0) + (R() - 0.5) * (up ? 5 : 4)) * D2R);
  pillow(M, F, (q) => { const v = A(q); return [v[0] + p.c[0], v[1] + p.c[1], v[2] + p.c[2] + (o.dz || 0)]; }, A, { seed: sd, cord: o.cord });
}

/* ------------------------------------------------------------------ the beds */
const B = (p, r) => ({ c: p.c, h: [p.s[0] / 2, p.s[1] / 2, p.s[2] / 2], r: Math.min(r ?? p.bevel ?? 0.2, p.s[0] / 2, p.s[1] / 2, p.s[2] / 2) });
/* what each bed is made up with: part numbers of the mattress, the cover, the turned-down sheet, the throw and the pillows;
   side, foot: how far the cover hangs; keep: parts that go because the cloth now does their work */
const BEDS = {
  bamboo: { matt: 24, duvet: 25, cuff: 26, pillows: [27, 28], side: 5.2, foot: 4.8, puff: 0.85, crease: 0.46 },
  beddesk: { matt: 14, duvet: 15, cuff: 16, pillows: [17], side: 0.9, foot: 0.4, puff: 0.8, crease: 0.44 },
  brutalist_bed_box: { matt: 3, duvet: 4, cuff: 5, throws: [6], pillows: [7, 8], stand: [9], side: 2.6, foot: 2.6, puff: 1.0, crease: 0.5 },
  cabin_bed_queen: { matt: 28, duvet: 29, cuff: 33, throws: [37], pillows: [34, 35], stand: [36], side: 7.6, foot: 1.7, puff: 0.55, crease: 0.42, drop: [30, 31, 32, 38, 39] },
  japanese_platform_bed: { matt: 21, duvet: 22, cuff: 26, throws: [27], pillows: [30, 31], side: 5.6, foot: 5.6, puff: 0.25, crease: 0.24, drop: [23, 24, 25, 28, 29] },
  midcentury_bed_queen: { matt: 83, duvet: 84, cuff: 88, throws: [89], pillows: [92, 93], stand: [94], side: 7.2, foot: 7.2, puff: 0.4, crease: 0.32, drop: [85, 86, 87, 90, 91] },
  swedish_bed_pine: { matt: 10, duvet: 11, cuff: 12, throws: [14], pillows: [15, 17], small: [16, 18], lean: { dy: -3.4, dz: 2.1, rx: 27 }, side: 5.8, foot: 5.2, puff: 0.8, crease: 0.46, drop: [13] },
  victorian_bed_iron: { matt: 42, duvet: 43, cuff: 44, throws: [45], pillows: [48, 49], stand: [50], side: 8.6, foot: 1.2, puff: 0.5, crease: 0.4, drop: [46, 47] }
};
/* loose cushions on sofas */
const THROWN = { brutalist_sofa_block: [14], victorian_sofa_camelback: [61, 62] };
export function beddingOf(C, type, parts, get) {
  const d = BEDS[type]; if (!d) { const own = THROWN[type]; if (!own) return null; const mine = parts.filter((p) => own.includes(p._i)); mine.forEach((p) => lay(get(p.mat, {}), p, p._i)); return parts.filter((p) => !mine.includes(p)); }
  const P = (i) => parts.find((p) => p._i === i), gone = new Set([d.duvet, d.cuff, ...(d.throws || []), ...d.pillows, ...(d.stand || []), ...(d.small || []), ...(d.drop || [])]), m = P(d.matt), v = P(d.duvet), u = P(d.cuff), M = B(m, 1.7), top = m.c[2] + m.s[2] / 2, sd = hash(type), mx = m.c[0], half = m.s[0] / 2;
  /* the frame round the mattress, so that what hangs falls outside it or stops on it */
  const rails = parts.filter((p) => p.t === 'box' && !gone.has(p._i) && p !== m && p.c[2] + p.s[2] / 2 > m.c[2] - m.s[2] / 2 - 0.5 && p.c[2] - p.s[2] / 2 < top && Math.max(p.s[0], p.s[1]) > 10).map((p) => B(p, 0.2));
  const y1 = v.c[1] + v.s[1] / 2, foot = m.c[1] - m.s[1] / 2;
  m.flat = true; const dv = cover(get(v.mat, {}), { x0: mx - half, x1: mx + half, y0: foot, y1, side: d.side, foot: d.foot, z: top, under: [M, ...rails], seed: sd, puff: d.puff, th: 0.32, hem: 0.24, loose: 0.026, rum: 0.7, crease: d.crease, bend: d.puff > 0.6 ? 0.16 : 0.09 });
  const lift = d.puff + 1.2;
  /* the sheet, turned down over the head of the duvet: a soft double fold */
  const cy = u.c[1], cw = u.s[1]; cover(get(u.mat, {}), { x0: mx - half, x1: mx + half, y0: cy - cw / 2, y1: cy + cw / 2, side: Math.max(0.9, d.side - 0.5), foot: 0, z: top + lift, under: [M, ...rails], on: [dv.G], seed: sd + 0.31, puff: 0.42, th: 0.30, hem: 0.34, loose: 0.03, rum: 0.35, crease: 0.16, step: 0.85, bend: 0.12 });
  for (const i of d.throws || []) { const t = P(i); cover(get(t.mat, {}), { x0: mx - half, x1: mx + half, y0: Math.max(t.c[1] - t.s[1] / 2, foot + 0.6), y1: t.c[1] + t.s[1] / 2, side: Math.max(0.9, d.side - 0.9), foot: 0, z: top + lift, under: [M, ...rails], on: [dv.G], seed: sd + 0.57, puff: 0.10, th: 0.32, hem: 0.14, loose: 0.03, rum: 0.6, crease: 0.26, step: 0.9, bend: 0.07 }); }
  /* pillows rest on the sheet; the catalogue floats some a little */
  d.pillows.forEach((i) => { const p = P(i), low = p.c[2] - (Math.abs(Math.sin((p.rx || 0) * D2R)) * p.s[1] + Math.cos((p.rx || 0) * D2R) * p.s[2]) / 2; lay(get(p.mat, {}), p, i, { dz: clamp(top + 0.05 - low, -1.6, 1.6) }); });
  for (const i of d.stand || []) { const p = P(i); lay(get(p.mat, {}), p, i, {}); }
  /* small ones lean on the pillows behind them */
  for (const i of d.small || []) { const p = P(i), l = d.lean; lay(get(p.mat, {}), { ...p, c: [p.c[0], p.c[1] + l.dy, p.c[2] + l.dz], rx: l.rx }, i, { ear: 0.4, round: 1.6, full: 0.5, bend: 0.12, lie: false, seam: 1, bow: 0.03, dent: null }); }
  return parts.filter((p) => !gone.has(p._i));
}
