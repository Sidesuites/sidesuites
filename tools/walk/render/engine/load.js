/* Everything the rooms are made of, fetched and unpacked. A "look" is one interior (or the empty rooms) with its own baked
   light: <look>.bin (furniture and small parts, lit by their points), and four small pictures (the light on walls, floors
   and ceilings by day and by lamp, its slowly varying ceiling, and the way it comes). */
import { Texture, NoColorSpace, SRGBColorSpace, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ClampToEdgeWrapping, DataTexture, RGBAFormat, UnsignedByteType } from 'three';
import { MeshoptDecoder } from 'meshoptimizer/meshopt_decoder.module.js';
import { inflateSync } from 'fflate';
import { stamp } from './util.js';

const TYPE = { pos: Uint16Array, nrm: Int16Array, uv: Int16Array, day: Uint8Array, elec: Uint8Array, dir: Int8Array, idx: Uint32Array, alt: Uint8Array, field: Uint8Array, lm: Uint16Array };
export async function get(url, opt) { const r = await fetch(stamp(url), opt); if (!r.ok) throw new Error(url + ' ' + r.status); return r; }

/* one of our packed files: header, then streams */
export async function pack(url, types) {
  const [buf] = await Promise.all([get(url).then((r) => r.arrayBuffer()), MeshoptDecoder.ready]), n = new DataView(buf).getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), body = inflateSync(new Uint8Array(buf, 8 + n)), out = {};
  for (const k in head.streams) {
    const s = head.streams[k], T = (types && types[k]) || TYPE[k], raw = new Uint8Array(s.count * s.size);
    if (s.mode === 'raw') raw.set(body.subarray(s.at, s.at + s.len)); else MeshoptDecoder.decodeGltfBuffer(raw, s.count, s.size, body.subarray(s.at, s.at + s.len), s.mode, s.filter);
    out[k] = new T(raw.buffer);
  }
  head.data = out; return head;
}
async function bitmap(url, flip) { return createImageBitmap(await (await get(url)).blob(), { imageOrientation: flip ? 'flipY' : 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
/* a picture that repeats across a surface */
export async function picture(url, srgb, aniso) {
  const t = new Texture(await bitmap(url, true)); t.flipY = false; t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = aniso; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.needsUpdate = true; return t;
}
/* baked light, read as it is */
async function light(url) { const t = new Texture(await bitmap(url, false)); t.flipY = false; t.colorSpace = NoColorSpace; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.minFilter = t.magFilter = LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; }

/* a surface's fine relief: a grey picture with the height on the left half and the tone on the right, turned here into
   what the shader reads (slope in red and green, tone in blue, roughness change in alpha) */
export async function relief(url, aniso) {
  const im = await bitmap(url, true), w = im.width / 2, h = im.height, cv = document.createElement('canvas'); cv.width = im.width; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, h).data, W = im.width, o = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) { const yu = ((y + h - 1) % h) * W, yd = ((y + 1) % h) * W, y0 = y * W; for (let x = 0; x < w; x++) {
    const l = d[(y0 + ((x + w - 1) % w)) * 4], r = d[(y0 + ((x + 1) % w)) * 4], u = d[(yu + x) * 4], n = d[(yd + x) * 4], k = (y * w + x) * 4, t = d[(y0 + w + x) * 4], c = d[(y0 + x) * 4];
    o[k] = Math.max(0, Math.min(255, 127.5 - (r - l) * 0.5 + 0.5)); o[k + 1] = Math.max(0, Math.min(255, 127.5 - (n - u) * 0.5 + 0.5)); o[k + 2] = t; o[k + 3] = c; } }
  const t = new DataTexture(o, w, h, RGBAFormat, UnsignedByteType); t.colorSpace = NoColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; if (im.close) im.close(); return t;
}
export async function look(base, id, step = (p) => p) {
  const u = base + 'baked/' + id, L = await Promise.all([step(pack(u + '.bin')), step(light(u + '-day.webp')), step(light(u + '-elec.webp')), step(light(u + '-m.webp')), step(light(u + '-dir.webp'))]);
  return Object.assign(L[0], { id, tDay: L[1], tElec: L[2], tCeil: L[3], tDir: L[4] });
}
export const shell = (base) => pack(base + 'baked/shell.bin', { pos: Float32Array, uv: Float32Array, lm: Uint16Array, nrm: Int16Array });
