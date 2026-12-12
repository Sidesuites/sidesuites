// The photo-real view: one of the 15 colorway renders, repainted in the visitor's colors, in the browser, in a moment.
//
// img/colorways/masks/cw{n}-{angle}.png (from tools/colorways/make_masks.py) holds, for each render, one grayscale strip
// per part, stacked: how much of each pixel is that part. design/real.json holds what each of the six colors looks like
// on each part from each camera (the median Oklab of the part in the render that wears it; the one color a part never
// wears in the five renders is estimated from its swatch). A pixel keeps its own light, grain and reflections:
//   a part painted a strong color: q, how much of that color the pixel carries (its chroma along the color's, as a
//     share of the color's own: less in shade or a pale highlight), takes the old color out, and q̄, the same over
//     the 9 x 9 pixels around it inside the part, puts the new color and its light in, so the paint's grain does not
//     show as blotches; but not across a real change (a shadow line, a bevel): where q differs from q̄ by more than
//     0.15 it moves to the pixel's own q, all of it by 0.35:
//       L' = L + q̄·(Lt − Ls)   ab' = (ab − q·ab_s)·k + q̄·ab_t
//     k shrinks what is left of the pixel's color once the old color is out (the paint's own small shifts of hue,
//     the warm light a fabric throws on its shaded side) as the new color is less colorful than the old, by how much
//     of the pixel is the part, not by how lit it is: white keeps none of it, so a shaded underside stays a neutral
//     shade of the new color.
//     At the mask's edge both are the pixel's share of the part: for the awning and the door, the share the mask
//     holds (read offline: from the colors on either side for the awning, from the door's fitted outline for the
//     door) times the part's shade beside it; for the walls and the roof, q, and nothing for a neighbor of another hue
//   a white or pale part (no color to measure q by): L' = L · Lt/Ls (a little more relief when it goes dark)
//     and ab' = ab + (ab_t − ab_s) · L/Ls
// weighted by the mask; a lightened pixel rolls off softly below white instead of clipping.
//
// The render it starts from: the colorway itself when the design is one; else the colorway with the same walls (the
// walls are most of the picture, so the yard and the light stay the same while the door, roof and awning change); for
// red walls, which no render has, the one whose walls are nearest without being lighter.
import { PRESETS, PART_IDS } from './data.js';

export const ANGLES = ['front', 'aerial', 'back'];
const V = () => document.documentElement.dataset.v || '1';

let table = null, tableP = null;
function loadTable() {
  if (!tableP) {
    tableP = fetch('/design/real.json?v=' + V()).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(j => (table = j), e => { tableP = null; throw e; });
  }
  return tableP;
}

export function baseFor(s) {
  const exact = PRESETS.find(p => PART_IDS.every(id => p[id] === s[id]));
  if (exact) return exact.n;
  const same = PRESETS.find(p => p.walls === s.walls);
  if (same) return same.n;
  const look = table.look.front.walls, t = look[s.walls];
  let best = PRESETS[0].n, bd = Infinity;
  PRESETS.forEach(p => {
    const a = look[p.walls], up = Math.max(0, t[0] - a[0]);     // lightening a darker render washes it out
    const d = (a[0] - t[0]) ** 2 + (a[1] - t[1]) ** 2 + (a[2] - t[2]) ** 2 + 2 * up * up;
    if (d < bd) { bd = d; best = p.n; }
  });
  return best;
}

// sRGB <-> linear
const TO_LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const v = i / 255; TO_LIN[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
const LUT_N = 8192, TO_SRGB = new Uint8ClampedArray(LUT_N + 1);
for (let i = 0; i <= LUT_N; i++) { const v = i / LUT_N; TO_SRGB[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); }
const enc = v => TO_SRGB[v <= 0 ? 0 : v >= 1 ? LUT_N : (v * LUT_N + 0.5) | 0];

function loadImg(src) {
  return new Promise((res, rej) => {
    const i = new Image(); i.decoding = 'async';
    i.onload = () => res(i); i.onerror = () => rej(new Error('image ' + src)); i.src = src;
  });
}
export const photoSrc = (n, angle, w) => '/img/colorways/colorway-' + n + '-' + angle + '-' + w + '.jpg';

// one render made ready to repaint: its pixels, and for the pixels any part covers, their Oklab and part weights
function prepare(n, angle, w) {
  return Promise.all([loadImg(photoSrc(n, angle, w)), loadImg('/img/colorways/masks/cw' + n + '-' + angle + '.png?v=' + V())]).then(([img, mask]) => {
    const W = img.naturalWidth, H = img.naturalHeight, parts = table.parts[angle], N = W * H;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const src = g.getImageData(0, 0, W, H);
    const sh = mask.naturalHeight / parts.length;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const full = parts.map((p, j) => {
      g.clearRect(0, 0, W, H);
      g.drawImage(mask, 0, j * sh, mask.naturalWidth, sh, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H).data, m = new Uint8Array(N);
      for (let i = 0, k = 0; i < N; i++, k += 4) m[i] = d[k];
      return m;
    });
    let M = 0;
    for (let i = 0; i < N; i++) { for (let j = 0; j < parts.length; j++) if (full[j][i]) { M++; break; } }
    const idx = new Int32Array(M), L = new Float32Array(M), A = new Float32Array(M), B = new Float32Array(M);
    const wts = parts.map(() => new Float32Array(M)), wl = parts.map(() => null), sd = src.data;
    // how much of each pixel is the part (all of it inside; its share at the edge), apart from how lit it is
    const shr = parts.map(() => null);
    const pre = PRESETS[n - 1], look = table.look[angle];
    const srcLook = parts.map(p => look[p][pre[p]]);
    const strong = srcLook.map(sl => Math.hypot(sl[1], sl[2]) / sl[0] > 0.06);
    const matted = parts.map(p => p === 'awning' || p === 'door');
    // a pixel at the mask's edge (the mask is not solid 2 px around it)
    const edge = (m, i) => { const x = i % W; return m[i] < 255 || x < 2 || x >= W - 2 || i < 2 * W || i >= N - 2 * W ||
      m[i - 2] < 255 || m[i + 2] < 255 || m[i - 2 * W] < 255 || m[i + 2 * W] < 255; };
    // q of each pixel of a strongly colored part, over the whole picture (-1: not the part's)
    const Q = parts.map((p, j) => strong[j] ? new Float32Array(N).fill(-1) : null);
    for (let i = 0, m = 0; i < N; i++) {
      let any = false;
      for (let j = 0; j < parts.length; j++) if (full[j][i]) { any = true; break; }
      if (!any) continue;
      const k = i * 4, r = TO_LIN[sd[k]], gg = TO_LIN[sd[k + 1]], b = TO_LIN[sd[k + 2]];
      const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * gg + 0.0514459929 * b);
      const mm = Math.cbrt(0.2119034982 * r + 0.6806995451 * gg + 0.1073969566 * b);
      const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * gg + 0.6299787005 * b);
      const Lp = 0.2104542553 * l + 0.7936177850 * mm - 0.0040720468 * s;
      const ap = 1.9779984951 * l - 2.4285922050 * mm + 0.4505937099 * s;
      const bp = 0.0259040371 * l + 0.7827717662 * mm - 0.8086757660 * s;
      idx[m] = i; L[m] = Lp; A[m] = ap; B[m] = bp;
      for (let j = 0; j < parts.length; j++) {
        const f = full[j][i];
        if (f && strong[j]) {
          // q: how much of the part's color the pixel carries
          const sl = srcLook[j], cs = Math.hypot(sl[1], sl[2]);
          const par = (ap * sl[1] + bp * sl[2]) / cs;
          let q = Math.min(1.3, Math.max(0, par / cs));
          // at the mask's edge the weight is the share of the part in the pixel. The awning's and the door's masks
          // hold it (tools/colorways/masks/fix.py reads it from the colors on either side of the edge); for the walls
          // and the roof it is q, bounded by the mask (half its reach counts as all of it): a neighbor of another
          // hue is not the part, even a near one, nor one of the same hue but far more colorful (the sky over a
          // blue roof)
          if (edge(full[j], i)) {
            if (matted[j]) q = f / 255;                         // the awning's and door's masks hold that share already
            else if (q > 0) {
              const perp = Math.abs(ap * sl[2] - bp * sl[1]) / cs, r = par / cs;
              q = (r > 1.2 ? Math.max(0, 1 - (r - 1.2) / 0.4) : Math.min(1, r)) *
                Math.min(1, Math.max(0, 1 - (perp / par - 0.3) / 0.3)) * Math.min(1, 2 * f / 255);
            }
            Q[j][i] = -2 - q;                                    // an edge pixel keeps its own weight
            wts[j][m] = 1;
            continue;
          }
          Q[j][i] = q;
        }
        wts[j][m] = f / 255;
      }
      m++;
    }
    // inside a part, q is taken over the pixels around it (9 x 9): the grain of a pale or dusty color is not shade,
    // and a color moved far (slate blue to white) would show it as blotches
    const R = 4, tmpS = new Float32Array(N), tmpC = new Uint8Array(N), qm = new Float32Array(N);
    Q.forEach((q, j) => {
      if (!q) return;
      for (let y = 0; y < H; y++) {                              // across: running sums of the inside pixels
        let s = 0, c = 0; const o = y * W;
        for (let x = -R; x < W; x++) {
          const a = x + R; if (a < W) { const v = q[o + a]; if (v >= 0) { s += v; c++; } }
          const d = x - R - 1; if (d >= 0) { const v = q[o + d]; if (v >= 0) { s -= v; c--; } }
          if (x >= 0) { tmpS[o + x] = s; tmpC[o + x] = c; }
        }
      }
      for (let x = 0; x < W; x++) {                              // then down, and the mean
        let s = 0, c = 0;
        for (let y = -R; y < H; y++) {
          const a = y + R; if (a < H) { s += tmpS[a * W + x]; c += tmpC[a * W + x]; }
          const d = y - R - 1; if (d >= 0) { s -= tmpS[d * W + x]; c -= tmpC[d * W + x]; }
          if (y >= 0) { const i = y * W + x; qm[i] = c > 0 ? s / c : -1; }
        }
      }
      const wo = wts[j], wn = wl[j] = new Float32Array(M), ws = shr[j] = new Uint8Array(M);
      for (let m = 0; m < M; m++) {
        const i = idx[m], v = q[i];
        if (v === -1) continue;
        if (v <= -2) {
          // an edge pixel: its share of the part, times the part's shade next to it (a share of the fabric in shade
          // carries a share of the shaded color, not of the color in the sun)
          const e = -2 - v, sh = qm[i] >= 0 ? qm[i] : 1;
          wo[m] = wn[m] = matted[j] ? e * sh : e;
          ws[m] = Math.round(Math.min(1, e) * 255);
        } else {
          // inside: the mean, but not across a real change (a shadow line, a bevel, the lock's plate): where the pixel
          // differs much from the mean, its own share
          const qb = qm[i], t = Math.min(1, Math.max(0, (Math.abs(v - qb) - 0.15) / 0.2));
          wo[m] = v; wn[m] = qb + t * (v - qb); ws[m] = 255;
        }
      }
    });
    return { n, angle, w, W, H, src, idx, L, A, B, wts, wl, shr, parts, srcLook, strong };
  });
}

// the bases kept ready (a 2000px one is about 25 MB of arrays): the last three
const cache = new Map();
function getBase(n, angle, w) {
  const key = n + '-' + angle + '-' + w;
  let p = cache.get(key);
  if (p) { cache.delete(key); cache.set(key, p); return p; }
  p = prepare(n, angle, w).then(b => { p.done = true; return b; }, e => { cache.delete(key); throw e; });
  cache.set(key, p);
  while (cache.size > 3) cache.delete(cache.keys().next().value);
  return p;
}

// repaint a base in the colors of s, into out (an ImageData of the base's size)
function paintBase(base, s, out) {
  const look = table.look[base.angle], o = out.data;
  o.set(base.src.data);
  const act = [];
  base.parts.forEach((p, j) => {
    const sl = base.srcLook[j], tl = look[p][s[p]];
    if (!tl || (tl[0] === sl[0] && tl[1] === sl[1] && tl[2] === sl[2])) return;
    act.push({ w: base.wts[j], wl: base.wl[j], ws: base.shr[j], strong: base.strong[j], dl: tl[0] - sl[0], rl: tl[0] / sl[0] - 1, lt: tl[0],
      dark: tl[0] < sl[0], da: tl[1] - sl[1], db: tl[2] - sl[2], sa: sl[1], sb: sl[2], ta: tl[1], tb: tl[2], inv: 1 / sl[0],
      kc: 1 - Math.min(1, Math.hypot(tl[1], tl[2]) / Math.max(1e-6, Math.hypot(sl[1], sl[2]))) });
  });
  if (!act.length) return;
  const { idx, L, A, B } = base, M = idx.length, na = act.length;
  for (let m = 0; m < M; m++) {
    const L0 = L[m]; let l = L0, a = A[m], b = B[m], hit = false;
    for (let q = 0; q < na; q++) {
      const P = act[q], w = P.w[m];
      if (P.strong) {
        const v = P.wl[m];
        if (w === 0 && v === 0) continue;
        hit = true;
        // what is left of the pixel's color once the old color is out (the paint's own small shifts of hue, the warm
        // light a colored fabric throws on its own shaded side) shrinks as the new color is less colorful than the
        // old, by how much of the pixel is the part (not by how lit it is): white keeps none of it
        const k = 1 - P.ws[m] * (1 / 255) * P.kc;
        l += v * P.dl; a = (a - w * P.sa) * k + v * P.ta; b = (b - w * P.sb) * k + v * P.tb;
        continue;
      }
      if (w === 0) continue;
      hit = true;
      const r = L0 * P.inv;
      l += w * (P.dark ? P.lt * r * Math.sqrt(r) - L0 : L0 * P.rl);   // going dark: Lt·r^1.5, a little more relief
      const f = w * Math.min(r, 1.1);
      a += P.da * f; b += P.db * f;
    }
    if (!hit) continue;
    if (l > 0.9 && l > L0) l = 0.9 + 0.1 * Math.tanh((l - 0.9) / 0.1);   // roll off below white
    const l_ = l + 0.3963377774 * a + 0.2158037573 * b, m_ = l - 0.1055613458 * a - 0.0638541728 * b, s_ = l - 0.0894841775 * a - 1.2914855480 * b;
    const L3 = l_ * l_ * l_, M3 = m_ * m_ * m_, S3 = s_ * s_ * s_;
    const k = idx[m] * 4;
    o[k] = enc(4.0767416621 * L3 - 3.3077115913 * M3 + 0.2309699292 * S3);
    o[k + 1] = enc(-1.2684380046 * L3 + 2.6097574011 * M3 - 0.3413193965 * S3);
    o[k + 2] = enc(-0.0041960863 * L3 - 0.7034186147 * M3 + 1.7076147010 * S3);
  }
}

// a base already prepared: repainting it takes a few tens of milliseconds
const isReady = (n, angle, w) => { const p = cache.get(n + '-' + angle + '-' + w); return !!(p && p.done); };

// The view: draws into canvas the design s from angle, at width w (1440 or 2000). One job paints at a time and only the
// latest request waits behind it, so the picture always ends on the last design asked for. onState('busy' | 'ready' |
// 'error', job) tells the page what it is doing; 'ready' also comes when the picture asked for is already there.
// A soft request (a hover preview) paints only a render that is ready; one that would load a new render waits a
// moment, so moving the mouse along the walls row loads nothing the visitor does not stop on.
export function createReal(canvas, onState) {
  const ctx = canvas.getContext('2d');
  let want = null, painting = false, shown = '', out = null, softTimer = 0;
  const keyOf = j => PART_IDS.map(id => j.s[id]).join('-') + '|' + j.angle + '|' + j.w;
  function request(s, angle, w, soft) {
    clearTimeout(softTimer);
    const job = { s: Object.assign({}, s), angle, w };
    if (soft && keyOf(job) !== shown && !(table && isReady(baseFor(job.s), angle, w))) {
      softTimer = setTimeout(() => request(s, angle, w), 350);
      return;
    }
    want = job;
    run();
  }
  function run() {
    if (painting || !want) return;
    const job = want; want = null;
    const key = keyOf(job);
    if (key === shown) { onState('ready', job); run(); return; }
    painting = true;
    const slow = setTimeout(() => onState('busy', job), 120);
    loadTable().then(() => getBase(baseFor(job.s), job.angle, job.w)).then(base => {
      if (!out || out.width !== base.W || out.height !== base.H) out = new ImageData(base.W, base.H);
      paintBase(base, job.s, out);
      if (canvas.width !== base.W || canvas.height !== base.H) { canvas.width = base.W; canvas.height = base.H; }
      ctx.putImageData(out, 0, 0);
      shown = key; onState('ready', job);
    }, () => { onState('error', job); }).then(() => {
      clearTimeout(slow); painting = false;
      // the next job starts on the next frame, so the browser shows this picture first
      if (want) requestAnimationFrame(run);
    });
  }
  return {
    request,
    // a copy to keep: the picture as shown, with the render credit in its corner
    blob(credit) {
      return new Promise(res => {
        const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
        const g = c.getContext('2d'); g.drawImage(canvas, 0, 0);
        if (credit) {
          const fs = Math.round(c.width / 110);
          g.font = '500 ' + fs + 'px "Hanken Grotesk", system-ui, sans-serif'; g.textBaseline = 'bottom';
          g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = fs * 0.5; g.fillStyle = 'rgba(255,255,255,.85)';
          g.fillText(credit, fs * 1.3, c.height - fs * 1.1);
        }
        try { c.toBlob(b => res(b), 'image/jpeg', 0.92); } catch (e) { res(null); }
      });
    },
    // a picture is on the canvas (after a failed load it is still the one before)
    ready: () => !!shown
  };
}
