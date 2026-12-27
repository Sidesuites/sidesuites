/* Shared by the walkthrough's render tools: reads a unit's shell (unit.json + geo.json), runs the furniture catalogue
   and the interior styles in a vm, and returns what stands where. Node 20+, no packages.
   Units: inches in the unit's own frame (x along the length, y across, z up); the engine's world is (x, z, -y) in metres. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const IN = 0.0254;
export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const WALK = path.resolve(HERE, '../../../walkthrough');
export const UNITS = ['one-bedroom', 'studio'];
export const STYLES = ['default', 'brutalist', 'cabin', 'japanese', 'midcentury', 'swedish', 'victorian'];

/* the shell, as typed arrays per batch */
export function loadShell(unit) {
  const dir = path.join(WALK, unit);
  const man = JSON.parse(fs.readFileSync(path.join(dir, 'unit.json'), 'utf8'));
  const raw = Buffer.from(JSON.parse(fs.readFileSync(path.join(dir, 'geo.json'), 'utf8')).b64, 'base64');
  const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  const F = (o, n) => (o === undefined ? null : new Float32Array(ab.slice(o, o + n * 4)));
  const batches = man.batches.map((b, i) => ({
    i, mat: b.mat, zone: b.zone, mode: b.mode, group: b.group || '', nv: b.nv, ni: b.ni,
    pos: F(b.pos, b.nv * 3), nrm: F(b.nrm, b.nv * 3), uv: F(b.uv, b.nv * 2), uv2: b.mode === 'lm' ? F(b.uv2, b.nv * 2) : null,
    idx: new Uint32Array(ab.slice(b.idx, b.idx + b.ni * 4)), relit: b.cday2 !== undefined
  }));
  return { unit, man, batches };
}

/* the catalogue with the décor and, for a style, its pieces: the same files the page loads */
export function loadCatalog(style) {
  style = String(style || 'default').replace(/-flat$/, '');
  const win = { console, Math };
  win.window = win;
  win.document = { createElement: () => ({ getContext: () => null, style: {} }) };
  const ctx = vm.createContext(win);
  const files = ['catalog.js', 'decor.js'].concat(style && style !== 'default' && style !== 'empty' ? ['styles/' + style + '.js'] : []);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(WALK, f), 'utf8'), ctx, { filename: f });
  return ctx;
}

/* the pieces of a layout, as walk.js hands them to the furniture code; "<style>-flat" is the same with its folding piece
   folded flat, as the button on it does (furn.js, flipItem) */
export function layoutOf(unit, look, ctx) {
  const flat = /-flat$/.test(look), style = look.replace(/-flat$/, '');
  if (style === 'empty') return { items: [], stops: {}, start: null };
  const f = path.join(WALK, unit, style === 'default' ? 'layout.json' : 'styles/' + style + '.json');
  const L = JSON.parse(fs.readFileSync(f, 'utf8'));
  let items = L.items.map((o) => ({ ...o }));
  if (style === 'default') items = items.concat(ctx.SSDecor.items(unit, L.items).map((o) => ({ ...o })));
  const C = ctx.SSCatalog; items = items.filter((it) => C.ITEMS[it.type]);
  if (flat) for (const it of items) { const d = C.ITEMS[it.type]; if (d.toggle) { const q = C.rot(0, d.shift || 0, it.rot || 0); it.type = d.toggle; it.x += q[0]; it.y += q[1]; } }
  return { items, stops: L.stops, start: L.start };
}

export const srgb2lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const lin2srgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
export function hexLin(h) {
  const n = parseInt(h.slice(1), 16);
  return [srgb2lin(((n >> 16) & 255) / 255), srgb2lin(((n >> 8) & 255) / 255), srgb2lin((n & 255) / 255)];
}
export const zoneAt = (man, x, y) => {
  let best = null, bd = 1e9;
  for (const z of man.zones) {
    const b = z.box, dx = x - Math.min(b[1], Math.max(b[0], x)), dy = y - Math.min(b[3], Math.max(b[2], y)), d = dx * dx + dy * dy;
    if (d < bd - 1e-6 || (d < 1e-6 && z.name === 'bath')) { bd = d; best = z; }
  }
  return best;
};
