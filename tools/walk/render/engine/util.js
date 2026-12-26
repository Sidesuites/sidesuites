/* small things shared by the engine: units are the unit's inches (x along, y across, z up from the slab); three.js world
   is (x, z, -y) in metres */
import { Vector3 } from 'three';
export const IN = 0.0254;
export const xyz = (x, y, z, out = new Vector3()) => out.set(x * IN, z * IN, -y * IN);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapPi = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export const lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
/* the packed light of a point: square roots under a shared power of two */
export const unpack = (a, i) => { const k = Math.pow(2, (a[i + 3] / 255) * 20 - 14) / 65025; return [a[i] * a[i] * k, a[i + 1] * a[i + 1] * k, a[i + 2] * a[i + 2] * k]; };
/* the page's own ?v=, so a new release never pairs with an older cached part */
const me = document.currentScript, ver = (/[?&]v=([\w.-]+)/.exec((me && me.src) || '') || [])[1];
export const stamp = (url) => (ver ? url + '?v=' + ver : url);
