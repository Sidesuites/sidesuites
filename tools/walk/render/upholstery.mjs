/* Upholstery and moulded shells as they are made. The catalogue draws a buttoned back as a flat face with beads and thin
   cords laid on it, a moulded shell as ten flat slices, a rolled arm as a tube on a box. Here buttons pull the padding in
   and folds run between them, a shell is one curved sheet, an arm is one piece with a facing sewn on its front.
   Positions and sizes stay as they are in the catalogue. */
import { finishOf } from './finish.mjs';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const toSeg = (s, x, y) => { const dx = s[2] - s[0], dy = s[3] - s[1], t = clamp(((x - s[0]) * dx + (y - s[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(s[0] + dx * t - x, s[1] + dy * t - y); };
const isIn = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
/* outlines drawn with a few straight cuts where the real thing is carved or sewn in a curve: up to what angle a corner is one */
const CURVED = { victorian_chair_dining: 78, victorian_chair_wingback: 62, victorian_chair_wingback_floral: 62 };
/* lines the catalogue lays on a cushion to stand for a seam, now that the cushion has its own */
const DROP = { midcentury_lounge_chair: [24] };

/* a buttoned back: diamonds of padding between the folds, folds running on to the edge from the outer buttons */
function tuft(e, B, S) {
  const P = e.pts, near = (x, y) => { let d = 1e9; for (let i = 0; i < P.length; i++) d = Math.min(d, toSeg([...P[i], ...P[(i + 1) % P.length]], x, y)); return d; };
  const lines = S.slice(), reach = (b, dx, dy) => { let t = 0.5; while (t < 40 && isIn(P, b[0] + dx * t, b[1] + dy * t)) t += 0.25; return t; };
  for (const b of B) { const to = S.map((s) => (Math.hypot(s[0] - b[0], s[1] - b[1]) < 0.4 ? [s[2] - b[0], s[3] - b[1]] : Math.hypot(s[2] - b[0], s[3] - b[1]) < 0.4 ? [s[0] - b[0], s[1] - b[1]] : null)).filter(Boolean);
    for (const dy of [1, -1]) if (!to.some((t) => t[1] * dy > 0)) lines.push([b[0], b[1], b[0], b[1] + dy * reach(b, 0, dy)]); }
  const gap = Math.min(...B.flatMap((a, i) => B.slice(i + 1).map((b) => Math.hypot(a[0] - b[0], a[1] - b[1])))), R = gap * 0.40, puff = gap * 0.135, pull = gap * 0.075;
  const rise = (x, y) => { const edge = smooth(0, 2.4, near(x, y)); if (!edge) return 0; let l = 1e9, k = 1e9; for (const s of lines) l = Math.min(l, toSeg(s, x, y)); for (const b of B) k = Math.min(k, Math.hypot(b[0] - x, b[1] - y));
    const t = Math.min(1, l / R), pad = Math.pow(Math.sin(Math.PI / 2 * t), 0.85); return edge * (0.12 + puff * pad - pull * Math.exp(-((k / 1.15) ** 2)) * 1.6); };
  const extra = B.map((b) => b.slice()); for (const s of lines) { const L = Math.hypot(s[2] - s[0], s[3] - s[1]), n = Math.round(L / 0.55); for (let i = 1; i < n; i++) extra.push([s[0] + (s[2] - s[0]) * i / n, s[1] + (s[3] - s[1]) * i / n]); }
  e.fine = 0.62; e.extra = extra.filter((q) => isIn(P, q[0], q[1]) && near(q[0], q[1]) > 0.7); e.warp = (u, v, w) => [u, v, w - rise(u, v) * clamp((e.a1 - w) / (e.a1 - e.a0), 0, 1)]; return rise;
}

/* a shell cut into slices along x, each with its own outline: one solid whose outline changes smoothly */
function sheetOf(run) {
  const n = run.length, m = n >> 1, base = run[m].pts, mids = run.map((p) => (p.a0 + p.a1) / 2), N = base.length;
  /* each slice's outline as the middle one moved, turned and stretched: least squares */
  const fit = run.map((p) => { const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [[0, 0], [0, 0], [0, 0]]; for (let i = 0; i < N; i++) { const r = [base[i][0], base[i][1], 1]; for (let a = 0; a < 3; a++) { for (let c = 0; c < 3; c++) A[a][c] += r[a] * r[c]; b[a][0] += r[a] * p.pts[i][0]; b[a][1] += r[a] * p.pts[i][1]; } }
    for (let c = 0; c < 3; c++) { let q = c; for (let r = c + 1; r < 3; r++) if (Math.abs(A[r][c]) > Math.abs(A[q][c])) q = r; [A[c], A[q]] = [A[q], A[c]]; [b[c], b[q]] = [b[q], b[c]]; for (let r = 0; r < 3; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 3; k++) A[r][k] -= f * A[c][k]; b[r][0] -= f * b[c][0]; b[r][1] -= f * b[c][1]; } }
    return [0, 1, 2].flatMap((c) => [b[c][0] / A[c][c], b[c][1] / A[c][c]]); });
  const at = (x) => { let i = 0; while (i < n - 2 && x > mids[i + 1]) i++; const t = (x - mids[i]) / (mids[i + 1] - mids[i]), F = (k) => fit[clamp(k, 0, n - 1)], p0 = i > 0 ? F(i - 1) : F(0).map((v, k) => 2 * v - F(1)[k]), p1 = F(i), p2 = F(i + 1), p3 = i + 2 < n ? F(i + 2) : F(n - 1).map((v, k) => 2 * v - F(n - 2)[k]);
    if (t < 0) return p1.map((v, k) => v + (p2[k] - p0[k]) / 2 * t + (p0[k] - 2 * v + p2[k]) / 2 * t * t); if (t > 1) { const s = t - 1; return p2.map((v, k) => v + (p3[k] - p1[k]) / 2 * s + (p1[k] - 2 * v + p3[k]) / 2 * s * s); }
    return p1.map((v, k) => 0.5 * (2 * v + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * v + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * v - 3 * p2[k] + p3[k]) * t * t * t)); };
  return { ...run[m], a0: run[0].a0, a1: run[n - 1].a1, bevel: 0.14, icon: true, warp: (u, v, w) => { const f = at(w); return [f[0] * u + f[2] * v + f[4], f[1] * u + f[3] * v + f[5], w]; } };
}

/* parts in, parts out; `buttons` are handed back to be set in once the padding is there */
export function upholsterOf(C, type, parts) {
  const soft = (m) => finishOf(C, m).soft, gone = new Set(), add = [], buttons = [];
  if (CURVED[type]) for (const p of parts) if (p.t === 'ext' && p.smooth === undefined) p.smooth = CURVED[type];
  if (DROP[type]) parts = parts.filter((p) => !DROP[type].includes(p._i));
  /* slices */
  for (let i = 0; i < parts.length;) { let j = i + 1; const a = parts[i]; if (a.t === 'ext' && !a.hole) while (j < parts.length && parts[j].t === 'ext' && parts[j].mat === a.mat && (parts[j].plane || 'xy') === (a.plane || 'xy') && parts[j].pts.length === a.pts.length && Math.abs(parts[j].a0 - parts[j - 1].a1) < 0.08 && Math.abs(parts[j].a0 - parts[j - 1].a0) > 1e-3) j++;      /* one on top of the other, not a row of dots */ if (j - i >= 5) { const run = parts.slice(i, j); run.forEach((p) => gone.add(p)); add.push(sheetOf(run)); } i = j; }
  /* a tube lying along a box of its own width is a rolled arm */
  for (const t of parts) { if (t.t !== 'tube' || t.r < 2.2 || !soft(t.mat) || t.pts.length !== 2 || Math.abs(t.pts[0][0] - t.pts[1][0]) > 0.01 || Math.abs(t.pts[0][2] - t.pts[1][2]) > 0.01) continue;
    const x = t.pts[0][0], z = t.pts[0][2], b = parts.find((p) => p.t === 'box' && p.mat === t.mat && Math.abs(p.c[0] - x) < 0.3 && Math.abs(p.s[0] / 2 - t.r) < 0.4 && Math.abs(p.c[2] + p.s[2] / 2 - z) < 0.6); if (!b) continue;
    const y0 = b.c[1] - b.s[1] / 2, y1 = b.c[1] + b.s[1] / 2, z0 = b.c[2] - b.s[2] / 2, stone = (r, lo) => { const o = [[-r, lo], [r, lo]]; for (let k = 0; k <= 16; k++) { const a = Math.PI * k / 16; o.push([r * Math.cos(a), z + r * Math.sin(a)]); } return o; };
    gone.add(t); gone.add(b); add.push({ t: 'ext', mat: t.mat, pts: stone(t.r, z0), a0: y0, a1: y1, plane: 'xz', c: [x, 0, 0], bevel: 0.75, _i: t._i });
    const f = parts.find((p) => p.t === 'box' && Math.abs(p.c[0] - x) < 0.6 && p.s[1] < 0.8 && Math.abs(p.c[1] - y0) < 0.6 && p.s[2] > 8); if (f) { gone.add(f); const r = t.r - 0.95; add.push({ t: 'ext', mat: f.mat, pts: stone(r, Math.max(z0 + 0.6, f.c[2] - f.s[2] / 2)), a0: y0 - 0.32, a1: y0 + 0.2, plane: 'xz', c: [x, 0, 0], bevel: 0.24, welt: 0.14, _i: f._i }); } }
  /* buttons, and the cords between them */
  const B = parts.filter((p) => p.t === 'ball' && Math.max(...p.r) < 0.75 && soft(p.mat)), cords = parts.filter((p) => p.t === 'tube' && p.r < 0.2 && p.pts.length === 2 && soft(p.mat));
  for (const e of parts) { if (e.t !== 'ext' || (e.plane || 'xy') !== 'xz' || !soft(e.mat) || e.rz || e.hole) continue; const c = e.c || [0, 0, 0], mine = B.filter((b) => !gone.has(b) && Math.abs(b.c[1] - c[1] - e.a0) < 0.6 && isIn(e.pts, b.c[0] - c[0], b.c[2] - c[2])); if (mine.length < 5) continue;
    const own = cords.filter((s) => s.pts.every((q) => Math.abs(q[1] - c[1] - e.a0) < 0.6 && isIn(e.pts, q[0] - c[0], q[2] - c[2]))), rise = tuft(e, mine.map((b) => [b.c[0] - c[0], b.c[2] - c[2]]), own.map((s) => [s.pts[0][0] - c[0], s.pts[0][2] - c[2], s.pts[1][0] - c[0], s.pts[1][2] - c[2]])); own.forEach((s) => gone.add(s)); mine.forEach((b) => { b.c = [b.c[0], c[1] + e.a0 - rise(b.c[0] - c[0], b.c[2] - c[2]) + 0.05, b.c[2]]; b.set = true; }); }
  for (const b of B) if (!gone.has(b) && !b.set) { gone.add(b); buttons.push(b); }
  return { parts: [...parts.filter((p) => !gone.has(p)), ...add], buttons };
}
