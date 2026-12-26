/* House plants, drawn the way they grow. The catalogue marks where each plant stands, how tall it is and where its leaves
   go, as simple balls and discs; here the same plants get stems that taper, leaves with a midrib, a fold and a droop, set
   round the stem as that species sets them. Pots and soil are left as the catalogue has them.
   plantOf(C, type, parts, get) -> the parts still to be drawn the ordinary way, or null when the piece is no plant */
import { sheet, ring, hash, rng, noise3 } from './mesher.mjs';

const D2R = Math.PI / 180, GOLD = 137.508 * D2R;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, t) => a + (b - a) * t, mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const Z = [0, 0, 1], off = (v, d) => { const p = sub(v, mul(d, dot(v, d))); return len(p) > 1e-5 ? unit(p) : unit(cross(d, [0.3, 0.9, 0.1])); };
const spin = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), q = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + q[0] * s + k[0] * d, v[1] * c + q[1] * s + k[1] * d, v[2] * c + q[2] * s + k[2] * d]; };
const table = (T) => (t) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < t) i++; const f = Math.min(1, Math.max(0, (t - T[i][0]) / (T[i + 1][0] - T[i][0]))); return lerp(T[i][1], T[i + 1][1], f * f * (3 - 2 * f) * 0.4 + f * 0.6); };

/* the finish of a leaf: which vein picture, how much light comes through it (trans), from how far behind it (back, in) */
const FIN = { tex: 'leaf', tile: [6, 6], nrm: 1, soft: false, crown: 0, wrinkle: 0, piping: 0, ease: 0.045, endGrain: 0.35, step: 0.95, two: false, organic: true, sheen: 0, coat: 0, trans: 0.16, back: 0.03 };
function mat(C, name, from, over, fin) { if (!C.MATS[name]) { C.MATS[name] = { ...C.MATS[from], ...over }; Object.defineProperty(C.MATS[name], '_fin', { value: { ...FIN, ...fin }, enumerable: false }); } return name; }

/* a smooth line through a few points */
function curve(pts, n = 24) {
  const out = [], m = pts.length - 1; if (m < 1) return pts.slice();
  for (let i = 0; i < m; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(m, i + 2)], k = Math.ceil(n / m); for (let s = 0; s < k; s++) { const t = s / k; out.push([0, 1, 2].map((a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t * t * t))); } }
  out.push(pts[m].slice()); return out;
}
const along = (P, t) => { const x = Math.min(P.length - 1.0001, Math.max(0, t * (P.length - 1))), i = Math.floor(x); return { p: mix(P[i], P[i + 1], x - i), d: unit(sub(P[Math.min(P.length - 1, i + 2)], P[Math.max(0, i - 1)])) }; };
const longOf = (P) => { let s = 0; for (let i = 1; i < P.length; i++) s += len(sub(P[i], P[i - 1])); return s; };
/* a stem: thick at the foot, thin at the end, not quite round */
function stem(M, pts, r0, r1, o = {}) { const P = o.raw ? pts : curve(pts, o.n || 20), k = o.knob || 0, s = hash(pts[0].join(), pts.length); ring(M, P, r0, o.seg || (r0 > 0.35 ? 10 : r0 > 0.12 ? 7 : 5), false, o.step || Math.max(0.5, Math.min(1.6, r0 * 5)), [s * 9, s * 7], (t) => lerp(r0, r1, Math.pow(t, o.pow || 0.8)) * (1 + k * noise3(t * 14 + s * 50, s * 9, 2.2))); return P; }

/* a broad leaf: its upper side in T, its underside (paler, matt) in U. b: where the blade starts, d: the way it points, up:
   the way its face looks; fold: how far the halves are raised from the midrib, droop and curl: how far it bends down along
   its length and at its edges */
function leaf(T, U, b, d, up, L, W, o = {}) {
  const w = o.w, nl = o.nl || 9, nw = o.nw || 2, P = [], Q = [], UV = [], NN = [], fold = (o.fold ?? 14) * D2R, droop = (o.droop ?? 25) * D2R, tw = (o.twist || 0) * D2R, wave = o.wave || 0, ph = (o.seed || 0) * 40, th = o.th || 0.028;
  let D = unit(d), N = off(up, D), p = b;
  const at = (i) => 1 - Math.pow(1 - i / nl, 1.42);      /* closer together toward the tip, where the outline turns fastest */
  for (let i = 0; i <= nl; i++) {
    const t = at(i), dt = i < nl ? at(i + 1) - t : 0, hw = w(t) * W / 2, S = cross(D, N), a = [], c = [], u = [], n = [];
    for (let j = -nw; j <= nw; j++) { const q = j / nw, e = Math.abs(q), lift = hw * (e * Math.tan(fold) - (o.curl || 0) * e * e) + wave * e * e * Math.sin(ph + t * 11 + (q > 0 ? 1.7 : 0)) * W * Math.sin(Math.PI * Math.min(1, t * 1.1)), x = add(add(p, mul(S, q * hw)), mul(N, lift)); a.push(x); c.push(sub(x, mul(N, th))); u.push([(0.5 + 0.5 * q * w(t)) * 6, t * 6]); n.push(N); }
    P.push(a); Q.push(c); UV.push(u); NN.push(n);
    p = add(p, mul(D, L * dt)); const k = droop * (0.4 + 1.2 * t) * dt; D = unit(add(mul(D, Math.cos(k)), mul(N, -Math.sin(k)))); N = off(N, D); if (tw) N = spin(N, D, tw * dt);
  }
  sheet(T, P, UV, { normal: (i, j) => NN[i][j] }); if (U) sheet(U, Q, UV, { normal: (i, j) => mul(NN[i][j], -1) });
}
/* a small leaf: eight points, seen from both sides */
function small(M, b, d, up, L, W, o = {}) {
  const D = unit(d), N = off(up, D), S = cross(D, N), f = (o.fold ?? 18) * D2R, g = o.droop ?? 0.12, ids = [], wd = o.wide || [0.92, 0.86], ts = o.at || [0.3, 0.68];
  const put = (t, q, w) => { const x = q * w * W / 2; ids.push(M.v(add(add(add(b, mul(D, L * t)), mul(S, x)), mul(N, Math.abs(x) * Math.tan(f) - g * L * t * t)), unit(add(add(N, mul(S, -q * Math.sin(f))), mul(D, 2 * g * t))), [(0.5 + 0.5 * q * w) * 6, t * 6])); };
  put(0, 0, 0); for (let k = 0; k < 2; k++) for (const q of [-1, 0, 1]) put(ts[k], q, wd[k]); put(1, 0, 0);
  const [a, b0, b1, b2, c0, c1, c2, e] = ids; M.tri(a, b0, b1); M.tri(a, b1, b2); M.quad(b0, b1, c1, c0); M.quad(b1, b2, c2, c1); M.tri(c0, c1, e); M.tri(c1, c2, e);
}

/* soil or moss as a loose heap that stands a little above the pot's inner floor (the catalogue's flat disc can lie under it) */
function heap(parts, get) {
  const out = []; let pot = null;
  for (const p of parts) {
    if (!/soil|moss/.test(p.mat) || !(p.t === 'lathe' || p.t === 'box')) { if (!pot && (p.t === 'lathe' || p.t === 'box')) pot = p; out.push(p); continue; }
    const box = p.t === 'box', c = box ? p.c : [p.x || 0, p.y || 0, 0], a = box ? p.s[0] / 2 : Math.max(...p.profile.map((q) => q[0])), b = box ? p.s[1] / 2 : a, floor = !pot ? -1e9 : pot.t === 'box' ? pot.c[2] + pot.s[2] / 2 : pot.profile[pot.profile.length - 1][1], top = Math.max(box ? p.c[2] + p.s[2] / 2 : Math.max(...p.profile.map((q) => q[1])), floor) + 0.06, sd = hash('soil', a, b), M = get(p.mat, {}), n = Math.max(7, Math.round(Math.max(a, b) / 0.42)), m = Math.max(24, Math.round(2 * Math.PI * Math.max(a, b) / 0.55)), P = [], T = [];
    for (let i = 0; i <= n; i++) { const r = i / n, row = [], tr = []; for (let j = 0; j <= m; j++) { const f = 2 * Math.PI * (j % m) / m, e = box ? 0.28 : 1, x = Math.sign(Math.cos(f)) * Math.pow(Math.abs(Math.cos(f)), e) * a * r, y = Math.sign(Math.sin(f)) * Math.pow(Math.abs(Math.sin(f)), e) * b * r, g = 1 - r ** 5; row.push([c[0] + x, c[1] + y, top + (Math.min(a, b) * 0.055 * (1 - r * r) + 0.17 * (noise3(x * 0.85 + sd * 30, y * 0.85, 2.2) + 0.6 * noise3(x * 2.1, y * 2.1 + sd * 30, 5.5)) + 0.1) * g]); tr.push([x + sd * 20, y + sd * 20]); } P.push(row); T.push(tr); }
    sheet(M, P, T, { wrapV: true, normal: () => Z });
  }
  return out;
}

/* ------------------------------------------------------------------ the species */
const OBOVATE = table([[0, 0.06], [0.07, 0.30], [0.2, 0.60], [0.36, 0.84], [0.5, 0.96], [0.63, 1], [0.76, 0.93], [0.87, 0.71], [0.95, 0.42], [1, 0.05]]);
const FIDDLE = table([[0, 0.10], [0.05, 0.38], [0.16, 0.60], [0.3, 0.66], [0.42, 0.68], [0.56, 0.86], [0.7, 1], [0.82, 0.96], [0.92, 0.68], [1, 0.08]]);
const LANCE = table([[0, 0.12], [0.12, 0.62], [0.32, 1], [0.55, 0.9], [0.8, 0.5], [1, 0.03]]);

/* a rubber plant: big glossy leaves in a spiral, the young ones upright and pale at the tip */
function rubber(C, parts, get) {
  const tops = ['#27431f', '#2f5025', '#3a5e2b', '#5c8040'].map((color, i) => get(mat(C, 'leaf_green_' + 'abcd'[i], 'leaf_green', { color, rough: 0.33, env: 0.5 }, { nrm: 0.8 }), {})), und = get(mat(C, 'leaf_green_under', 'leaf_green', { color: '#6c8250', rough: 0.62, env: 0.1 }, { nrm: 0.9, trans: 0.3 }), {}), bark = get('bark', {}), pet = get(mat(C, 'leaf_green_stalk', 'leaf_green', { color: '#5d7a3a', rough: 0.55, env: 0.1 }, { tex: null, trans: 0 }), {});
  const tubes = parts.filter((p) => p.t === 'tube'), R = rng(0.371); let k = 0;
  const grow = (pts, r0, from, big) => {
    const P = stem(bark, pts, r0, r0 * 0.42, { knob: 0.10, n: 28 }), Lg = longOf(P), n = Math.max(6, Math.round(Lg * (1 - from) / 1.02));
    for (let i = 0; i <= n; i++) {
      const s = i / n, q = along(P, lerp(from, 1, s)), az = (k++) * GOLD + R() * 0.35, e0 = off([Math.cos(az), Math.sin(az), 0], q.d), last = Math.max(0, i - n + 3) / 3, el = lerp(4, 46, s) + 30 * last + (R() - 0.5) * 16;
      const d = unit(add(mul(e0, Math.cos(el * D2R)), mul(unit(add(mul(q.d, 0.5), mul(Z, 0.5))), Math.sin(el * D2R)))), L = big * lerp(1, 0.78, s) * (1 - 0.34 * last) * (0.88 + 0.24 * R()), a = lerp(1.15, 0.6, s), j = add(q.p, mul(unit(add(d, mul(Z, 0.35))), a)), up = unit(add(mul(Z, 0.85), mul(e0, -0.18 + 0.36 * R())));
      stem(pet, [q.p, add(mix(q.p, j, 0.6), [0, 0, 0.08]), j], 0.095, 0.075, { seg: 6, n: 4 });
      leaf(last > 0.6 ? tops[3] : tops[Math.floor(R() * 2.99)], und, j, unit(add(d, mul(Z, 0.05))), up, L, L * (0.50 + 0.07 * R()), { w: OBOVATE, fold: 16 + 14 * last, droop: lerp(44, 20, s) * (0.7 + 0.6 * R()), curl: 0.10, wave: 0.012, twist: (R() - 0.5) * 22, seed: R(), nl: 8 });
    }
  };
  grow(tubes[0].pts, 0.42, 0.30, 7.6); grow(tubes[1].pts, 0.36, 0.26, 7.3);
  grow([[-1.9, 0.8, 27.5], [-4.2, -0.9, 31], [-5.7, -2.2, 35.5]], 0.24, 0.26, 6.6); grow([[2.5, -0.95, 27], [4.6, -2.2, 29.5], [5.6, -3.4, 33]], 0.22, 0.22, 6.4);
  return parts.filter((p) => p.t === 'lathe');
}

/* a fiddle-leaf fig, each leaf where the catalogue has it */
function fig(C, parts, get) {
  const tops = ['#36592a', '#41682f', '#4c7435'].map((color, i) => get(mat(C, 'cabin_leaf_' + 'abc'[i], 'cabin_leaf', { color, rough: 0.42, env: 0.35 }, { nrm: 1.15 }), {})), und = get(mat(C, 'cabin_leaf_under', 'cabin_leaf', { color: '#7f9861', rough: 0.7, env: 0.05 }, { nrm: 1.2, trans: 0.3 }), {}), bark = get('cabin_stem', {}), pet = get(mat(C, 'cabin_leaf_stalk', 'cabin_leaf', { color: '#69803f', rough: 0.6, env: 0.05 }, { tex: null, trans: 0 }), {});
  const S = parts.filter((p) => p.t === 'tube').map((p) => stem(bark, p.pts, 0.5, 0.26, { knob: 0.1 }));
  parts.filter((p) => p.t === 'blob').forEach((p, i) => {
    const R = rng(hash('fig', i)), rx = p.rx * D2R, rz = p.rz * D2R, d = [Math.sin(rx) * Math.sin(rz), -Math.sin(rx) * Math.cos(rz), Math.cos(rx)], L = p.s[2] * 1.02, b = sub(p.c, mul(d, L / 2)); let best = null, bd = 1e9; for (const P of S) for (const q of P) { const e = len(sub(q, add(b, [0, 0, -1]))); if (e < bd) { bd = e; best = q; } }
    if (bd > 0.7) stem(pet, [best, add(mix(best, b, 0.55), [0, 0, 0.25]), b], 0.10, 0.075, { seg: 6, n: 5 });
    leaf(tops[Math.floor(R() * 2.99)], und, b, unit(add(d, [0, 0, 0.12])), unit(add(Z, mul([Math.cos(i), Math.sin(i), 0], 0.18))), L, p.s[0] * 1.02, { w: FIDDLE, fold: 10, droop: 34 + 26 * R(), curl: 0.14, wave: 0.032, twist: (R() - 0.5) * 26, seed: R(), nl: 9 });
  });
  return parts.filter((p) => p.t === 'lathe');
}

/* an olive tree: thin twigs, narrow leaves in pairs, dark above and silver below */
function olive(C, parts, get, o) {
  const leafs = o.mats.map(([n, from, color]) => get(mat(C, n, from, { color, rough: 0.62, env: 0.12 }, { tex: 'leaflet', two: true, trans: 0.55 }), {})), bark = get(o.bark, {}), tubes = parts.filter((p) => p.t === 'tube'), R = rng(hash(o.bark)), trunk = stem(bark, tubes[0].pts, o.r, o.r * 0.62, { knob: 0.22, n: 26, step: 0.9 });
  for (const t of tubes.slice(1)) {
    const P = stem(bark, t.pts, o.r * 0.5, o.r * 0.16, { knob: 0.16, n: 20 }), out = unit([t.pts[2][0] - t.pts[0][0], t.pts[2][1] - t.pts[0][1], 0]);
    for (let i = 0; i < o.twigs; i++) {
      const s = lerp(0.36, 1, (i + 0.5 * R()) / (o.twigs - 1)), q = along(P, Math.min(1, s)), az = i * GOLD + R(), r = off([Math.cos(az), Math.sin(az), 0], q.d), L = lerp(o.long[1], o.long[0], s) * (0.75 + 0.5 * R()), d = unit(add(add(mul(r, 0.95), mul(q.d, 0.55)), add(mul(out, 0.18), mul(Z, 0.28)))), a = add(q.p, mul(d, L * 0.5)), e = add(add(q.p, mul(d, L)), [0, 0, -L * (0.10 + 0.22 * R())]), T = stem(bark, [q.p, add(a, [0, 0, L * 0.05]), e], 0.075, 0.03, { seg: 4, n: 8, step: 1.4 });
      const n = Math.max(4, Math.round(L / o.gap)); let side = R() * 6;
      for (let j = 0; j <= n; j++) { const c = along(T, 0.12 + 0.88 * j / n); side += Math.PI / 2 + (R() - 0.5) * 0.5; const e0 = off(Z, c.d), x = spin(e0, c.d, side);
        for (const g of j === n ? [0] : [1, -1]) { const w = unit(add(mul(x, g * 0.8), mul(c.d, j === n ? 1 : 0.68 + 0.3 * R()))), l = o.leaf[0] * (0.72 + 0.5 * R()) * (j === n ? 0.85 : 1); small(leafs[Math.floor(Math.pow(R(), 1.25) * leafs.length)], c.p, w, unit(add(Z, mul(x, (R() - 0.5) * 1.1))), l, o.leaf[1] * (0.85 + 0.3 * R()), { fold: 16, droop: 0.05 + 0.13 * R() }); } }
    }
  }
  return parts.filter((p) => p.t !== 'tube' && !/leaf/.test(p.mat));
}

/* a snake plant: stiff blades, each a shallow channel with a yellow margin, following the catalogue's own outlines */
function snake(C, parts, get) {
  const body = get(mat(C, 'midcentury_leaf_blade', 'midcentury_leaf', { color: '#55714a', rough: 0.46, env: 0.3 }, { tex: 'blade', trans: 0, nrm: 0.8 }), {}), edge = get(mat(C, 'midcentury_leaf_rim', 'midcentury_leaf_edge', { color: '#b7ae62', rough: 0.5 }, { tex: null, trans: 0 }), {});
  parts.filter((p) => p.t === 'ext' && /leaf/.test(p.mat)).forEach((p, i) => {
    const n = p.pts.length, m = n / 2, c = p.c || [0, 0, 0], a = (p.rz || 0) * D2R, ca = Math.cos(a), sa = Math.sin(a), map = (u, w, v) => [u * ca - w * sa + c[0], u * sa + w * ca + c[1], v + c[2]], R = rng(hash('snake', i)), tw = (R() - 0.5) * 1.1, bend = (R() - 0.5) * 2.2;
    const rows = []; for (let k = 0; k < m; k++) { const l = p.pts[k], r = p.pts[n - 1 - k]; rows.push([(l[0] + r[0]) / 2, Math.max(0.03, (r[0] - l[0]) / 2) * 1.06, (l[1] + r[1]) / 2]); }
    const nl = 16, at = (t) => { const x = Math.min(m - 1.001, t * (m - 1)), k = Math.floor(x), f = x - k; return rows[k].map((v, q) => lerp(v, rows[k + 1][q], f)); }, build = (M, js, th, sg, rim) => { const P = [], T = [], N = []; for (let k = 0; k <= nl; k++) { const t = k / nl, [u, hw, v] = at(t), g = tw * t, cg = Math.cos(g), sg2 = Math.sin(g), y0 = bend * t * t, a2 = [], b2 = [], n2 = []; for (const j of js) { const q = j, dep = hw * 0.34 * (1 - q * q) * (0.55 + 0.45 * (1 - t)), x = q * hw, y = -dep + sg * th * (rim ? 1.25 : 1); a2.push(map(u + x * cg - y * sg2, y0 + x * sg2 + y * cg, v)); b2.push([(0.5 + 0.5 * q) * 6, v * 0.5]); const nx = -0.68 * q * (0.55 + 0.45 * (1 - t)); n2.push([(nx * cg - sg2) * sg * ca - (nx * sg2 + cg) * sg * sa, (nx * cg - sg2) * sg * sa + (nx * sg2 + cg) * sg * ca, 0]); } P.push(a2); T.push(b2); N.push(n2); } sheet(M, P, T, { normal: (x, y) => N[x][y] }); };
    for (const sg of [1, -1]) { build(body, [-0.93, -0.5, 0, 0.5, 0.93], 0.07, sg); for (const q of [-1, 1]) build(edge, [q * 0.90, q * 0.97, q], 0.065, sg, true); }
    /* the thin outer edge */
    for (const q of [-1, 1]) { const P = [], T = []; for (let k = 0; k <= nl; k++) { const t = k / nl, [u, hw, v] = at(t), g = tw * t, cg = Math.cos(g), s2 = Math.sin(g), y0 = bend * t * t, x = q * hw, a2 = []; for (const y of [-0.08, 0.08]) a2.push(map(u + x * cg - y * s2, y0 + x * s2 + y * cg, v)); P.push(a2); T.push([[0, v], [0.2, v]]); } sheet(edge, P, T, { normal: () => [q * ca, q * sa, 0] }); }
  });
  return parts.filter((p) => !/leaf/.test(p.mat));
}

/* a parlour palm: the catalogue's canes and arching fronds, with twice the leaflets, each folded and hanging a little */
function palm(C, parts, get) {
  const tones = ['#2c5220', '#37622a', '#467433'].map((color, i) => get(mat(C, 'victorian_leaf_' + 'abc'[i], 'victorian_leaf', { color, rough: 0.45, env: 0.25 }, { tex: 'leaflet', two: true, trans: 0.4 }), {})), cane = get('victorian_cane_stem', {}), R = rng(0.77);
  let prev = [null, null], line = null; const flush = () => { if (line && line.length > 1) stem(cane, curve(line, 24), 0.11, 0.035, { seg: 5, raw: true, step: 1.2 }); line = null; };
  const blade = (b, d, L, s) => { const M = tones[Math.floor(R() * 2.99)], n = 5, W = 0.66 * (0.9 + 0.2 * R()), P = [], T = []; let D = unit(d), N = off(Z, D), p = b; const w = LANCE, dr = 0.55 + 0.4 * R(); for (let i = 0; i <= n; i++) { const t = i / n, S = cross(D, N), h = w(t) * W / 2, a = []; for (const q of [-1, 0, 1]) a.push(add(add(p, mul(S, q * h)), mul(N, Math.abs(q) * h * 0.42))); P.push(a); T.push([-1, 0, 1].map((q) => [(0.5 + 0.5 * q * w(t)) * 6, t * 6])); p = add(p, mul(D, L / n)); D = unit(add(D, [0, 0, -dr * (0.5 + t) / n])); N = off(N, D); } sheet(M, P, T, { normal: () => N }); };
  let node = null, last = null, sideN = 0;
  for (const p of parts) {
    if (p.t === 'tube') { const thick = p.r > 0.15; if (thick) { flush(); stem(cane, p.pts, p.r * 1.15, p.r * 0.8, { knob: 0.12, seg: 8 }); prev = [null, null]; node = null; continue; } if (!line || len(sub(line[line.length - 1], p.pts[0])) > 0.05) { flush(); line = [p.pts[0]]; prev = [null, null]; } line.push(p.pts[1]); node = p.pts[1]; last = p.pts[0]; sideN = 0; }
    else if (p.t === 'blob' && node) {
      const rx = p.rx * D2R, rz = p.rz * D2R, d = [-Math.cos(rx) * Math.sin(rz), Math.cos(rx) * Math.cos(rz), Math.sin(rx)], L = p.s[1] * 1.08, s = sideN++ & 1, q = prev[s];
      blade(node, d, L * (0.92 + 0.16 * R()), s); if (q) blade(mix(last, node, 0.5), unit(add(d, q.d)), (L + q.L) / 2 * (0.92 + 0.16 * R()), s); prev[s] = { d, L };
    }
  }
  flush(); return parts.filter((p) => p.t !== 'tube' && !/leaf/.test(p.mat));
}

/* a bonsai: each cushion of green is many small leaves over a dark core, thickest on top */
function bonsai(C, parts, get) {
  const L = ['#36502b', '#456236', '#587844', '#6d8c50'].map((color, i) => get(mat(C, 'japanese_leaf_' + 'abcd'[i], 'japanese_leaf', { color, rough: 0.6, env: 0.1 }, { tex: null, two: true, trans: 0.4 }), {})), core = mat(C, 'japanese_leaf_core', 'japanese_leaf', { color: '#1f2c18', rough: 0.95, env: 0 }, { tex: null, trans: 0, organic: false });
  const bark = get('japanese_bark', {}), tubes = parts.filter((p) => p.t === 'tube'), keep = parts.filter((p) => p.t === 'box' || p.t === 'ball'), pads = parts.filter((p) => p.t === 'blob' && p.mat === 'japanese_leaf');
  tubes.forEach((t, i) => stem(bark, t.pts, t.r * (i ? 1.1 : 1.35), t.r * (i ? 0.5 : 0.42), { knob: 0.26, n: 30, step: 0.4, seg: i ? 8 : 14, pow: 0.7 }));
  const inner = get(core, {});
  pads.forEach((p, i) => {
    const R = rng(hash('pad', i)), [a, b, h] = p.s.map((x) => x / 2), lump = (d) => 1 + 0.17 * noise3(d[0] * 2.4 + i * 5, d[1] * 2.4, d[2] * 2.4 + 3) + 0.08 * noise3(d[0] * 5.5, d[1] * 5.5 + i * 7, d[2] * 5.5), at = (d, k) => { const g = lump(d) * k; return [p.c[0] + d[0] * a * g, p.c[1] + d[1] * b * g, p.c[2] - h * 0.25 + d[2] * h * g * (d[2] < 0 ? 0.55 : 1.22)]; };
    const P = [], T = []; for (let u = 0; u <= 12; u++) { const v = Math.PI * u / 12, row = [], tr = []; for (let j = 0; j <= 22; j++) { const f = 2 * Math.PI * (j % 22) / 22, d = [Math.cos(f) * Math.sin(v), Math.sin(f) * Math.sin(v), Math.cos(v)]; row.push(at(d, 0.88)); tr.push([f, v]); } P.push(row); T.push(tr); } sheet(inner, P, T, { wrapV: true, normal: (u, j) => { const q = P[u][j]; return [(q[0] - p.c[0]) / a, (q[1] - p.c[1]) / b, (q[2] - p.c[2]) / h]; } });
    const n = Math.round(62 * a * b / 6);
    for (let k = 0; k < n; k++) {
      const v = 1 - 1.55 * Math.pow((k + 0.5) / n, 1.08), f = k * GOLD, s = Math.sqrt(Math.max(0, 1 - v * v)), dir = [Math.cos(f) * s, Math.sin(f) * s, v], o = at(dir, 0.90), nrm = unit([dir[0] / a, dir[1] / b, dir[2] / h + 0.3 / h]), e = off([Math.cos(k * 1.7), Math.sin(k * 1.7), R() - 0.3], nrm), shade = (R() - 0.5) * 1.3;
      for (let q = 0; q < 9; q++) {        /* one tuft: leaves standing out round a point, the inner ones upright */
        const y = q / 9, t = spin(e, nrm, q * 2.4 + R()), d = unit(add(mul(t, 0.35 + 0.85 * y), mul(nrm, 1.15 - 0.75 * y))), l = 0.27 + 0.13 * R(), w = l * 0.30, S = unit(cross(d, nrm)), N0 = unit(cross(S, d)), up = unit(add(dot(N0, nrm) < 0 ? mul(N0, -1) : N0, mul(nrm, 0.7))), g = add(o, add(mul(t, 0.05 + 0.13 * y), mul(nrm, 0.10 * (1 - y)))), m = add(g, mul(d, l * 0.55)), M = L[Math.min(3, Math.max(0, Math.floor(1.0 + v * 1.5 + shade + (R() - 0.5) * 0.9 + (1 - y) * 0.5)))];
        M.quad(M.v(g, up, [3, 0]), M.v(add(m, mul(S, w)), up, [6, 3]), M.v(add(g, mul(d, l)), up, [3, 6]), M.v(sub(m, mul(S, w)), up, [0, 3]));
      }
    }
  });
  return keep;
}

/* cherry blossom on a bare branch */
function blossom(C, parts, get) {
  const B = get(mat(C, 'japanese_blossom_petal', 'japanese_blossom', { color: '#f4dcdc', rough: 0.7 }, { tex: null, two: true, trans: 0.6 }), {}), H = get(mat(C, 'japanese_blossom_heart', 'japanese_blossom', { color: '#b9606a', rough: 0.8 }, { tex: null, trans: 0 }), {}), bark = get('japanese_branch', {}), R = rng(0.23);
  for (const p of parts) if (p.t === 'tube') stem(bark, p.pts, p.r * 1.2, p.r * 0.45, { knob: 0.35, step: 0.25, n: 24, seg: 6 });
  const flower = (c, n, r) => { const e = off([1, 0.2, 0.1], n), f = R() * 6; for (let k = 0; k < 5; k++) { const d = spin(e, n, f + k * 2 * Math.PI / 5); small(B, add(c, mul(d, r * 0.08)), unit(add(d, mul(n, 0.35))), unit(sub(n, mul(d, 0.3))), r, r * 0.98, { fold: 12, droop: -0.12, wide: [0.75, 1], at: [0.35, 0.78] }); } for (let k = 0; k < 6; k++) { const d = unit(add(mul(spin(e, n, k * 1.05 + f), 0.35), n)); small(H, c, d, e, r * 0.42, r * 0.07, {}); } };
  for (const p of parts) if (p.t === 'ball') { const n = unit([R() - 0.5, R() - 0.8, 0.35 + R() * 0.8]); flower(p.c, n, p.r[0] * 1.55); if (R() < 0.6) { const c = add(p.c, [(R() - 0.5) * 0.9, (R() - 0.5) * 0.5, (R() - 0.2) * 0.7]); flower(c, unit([R() - 0.5, R() - 0.6, 0.6]), p.r[0] * (R() < 0.4 ? 0.7 : 1.35)); } }
  return parts.filter((p) => p.t === 'lathe');
}

/* eucalyptus in a vase: round leaves in pairs, blue-green */
function gum(C, parts, get) {
  const L = ['#71876f', '#84997f', '#9aab91'].map((color, i) => get(mat(C, 'swedish_leaf_gum' + i, 'swedish_leaf', { color, rough: 0.7, env: 0.08 }, { tex: 'leaflet', two: true, trans: 0.4, nrm: 0.6 }), {})), twig = get('swedish_twig', {}), R = rng(0.51);
  for (const p of parts) if (p.t === 'tube') { const q = p.pts[2], d = unit(sub(q, p.pts[1])), T = stem(twig, [...p.pts, add(q, add(mul(d, 1.6), [0, 0, -0.2]))], 0.10, 0.04, { seg: 5, n: 22 }), Lg = longOf(T), n = Math.round(Lg * 0.62 / 0.95); let a = R() * 6;
    for (let j = 0; j <= n; j++) { const s = j / n, c = along(T, lerp(0.38, 1, s)); a += Math.PI / 2 + (R() - 0.5) * 0.5; const x = spin(off(Z, c.d), c.d, a), l = lerp(1.35, 0.72, s) * (0.85 + 0.3 * R()); for (const g of j === n ? [0] : [1, -1]) small(L[Math.floor(R() * 2.99)], c.p, unit(add(mul(x, g), mul(c.d, 0.45))), unit(add(Z, mul(c.d, 0.6))), l, l * 0.92, { fold: 9, droop: 0.10, wide: [0.95, 0.94], at: [0.26, 0.74] }); } }
  return parts.filter((p) => p.t === 'lathe');
}

export function plantOf(C, type, parts, get) { const kind = species(C, type, parts, get); return kind && heap(kind, get); }
function species(C, type, parts, get) {
  if (type === 'planter') return rubber(C, parts, get);
  if (type === 'cabin_plant_fig') return fig(C, parts, get);
  if (type === 'brutalist_plant_olive') return olive(C, parts, get, { bark: 'brutalist_bark', r: 0.8, twigs: 20, long: [4.6, 8.4], gap: 0.76, leaf: [2.3, 0.50], mats: [['brutalist_leaf_a', 'brutalist_leaf', '#56643f'], ['brutalist_leaf_b', 'brutalist_leaf', '#6b7951'], ['brutalist_leaf_c', 'brutalist_leaf', '#8f9b7c']] });
  if (type === 'swedish_olive_tree') return olive(C, parts, get, { bark: 'swedish_bark', r: 0.62, twigs: 15, long: [3.8, 6.8], gap: 0.74, leaf: [2.1, 0.46], mats: [['swedish_leaf_a', 'swedish_leaf', '#5e6b45'], ['swedish_leaf_b', 'swedish_leaf', '#75815b'], ['swedish_leaf_c', 'swedish_leaf', '#98a385']] });
  if (type === 'midcentury_plant_snake') return snake(C, parts, get);
  if (type === 'victorian_palm_parlor') return palm(C, parts, get);
  if (type === 'japanese_bonsai') return bonsai(C, parts, get);
  if (type === 'japanese_vase') return blossom(C, parts, get);
  if (type === 'swedish_vase') return gum(C, parts, get);
  return null;
}
