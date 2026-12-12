// The photo-real view: one of the 15 colorway renders, repainted in the visitor's colors, in the browser, in a moment.
//
// img/colorways/masks/cw{n}-{angle}.png (from tools/colorways/make_masks.py) holds, for each render, one grayscale strip
// per part, stacked: how much of each pixel is that part. design/real.json holds what each of the six colors looks like
// on each part from each camera (the median Oklab of the part in the render that wears it; the one color a part never
// wears in the five renders is estimated from its swatch). A pixel keeps its own light, grain and reflections and moves
// by the difference between the two looks, in Oklab:
//     L' = L · Lt/Ls      ab' = ab + (ab_t − ab_s) · L/Ls
// weighted by the mask and, when the rendered color is a strong one, by how much of that color the pixel carries, so an
// edge pixel shared with the glass or the wood keeps its share and grows no fringe of the opposite color.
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
    const wts = parts.map(() => new Float32Array(M)), sd = src.data;
    const pre = PRESETS[n - 1], look = table.look[angle];
    const srcLook = parts.map(p => look[p][pre[p]]);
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
        let w = full[j][i] / 255;
        if (w) {
          const sl = srcLook[j], cs = Math.hypot(sl[1], sl[2]);
          if (cs / sl[0] > 0.08) {
            // the share of this pixel that carries the rendered color, from how far it reaches toward that color
            const f = Math.max(Lp / sl[0], 0.2), kk = (ap * sl[1] + bp * sl[2]) / cs / (cs * f);
            w *= Math.min(1, Math.max(0, (kk - 0.1) / 0.8));
          }
        }
        wts[j][m] = w;
      }
      m++;
    }
    return { n, angle, w, W, H, src, idx, L, A, B, wts, parts, srcLook };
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
    act.push({ w: base.wts[j], rl: tl[0] / sl[0] - 1, da: tl[1] - sl[1], db: tl[2] - sl[2], inv: 1 / sl[0] });
  });
  if (!act.length) return;
  const { idx, L, A, B } = base, M = idx.length, na = act.length;
  for (let m = 0; m < M; m++) {
    const L0 = L[m]; let l = L0, a = A[m], b = B[m], hit = false;
    for (let q = 0; q < na; q++) {
      const P = act[q], w = P.w[m];
      if (w === 0) continue;
      const f = L0 * P.inv * w;
      l += w * L0 * P.rl; a += P.da * f; b += P.db * f; hit = true;
    }
    if (!hit) continue;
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
