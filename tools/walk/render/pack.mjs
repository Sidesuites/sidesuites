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
import { packAtlas } from './scene.mjs';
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
export function packShell(unit, out) {
  const S = loadShell(unit), atlas = packAtlas(S), P = [], N = [], U = [], L = [], I = [], parts = [];
  for (const b of S.batches) { if (b.mode !== 'lm') continue; const v0 = P.length / 3; parts.push({ mat: b.mat, zone: b.zone, i0: I.length, ni: b.ni, v0, nv: b.nv }); P.push(...b.pos); N.push(...b.nrm); U.push(...b.uv); for (let i = 0; i < b.nv; i++) L.push(b.lm[i * 2] / atlas.W, b.lm[i * 2 + 1] / atlas.H); for (const i of b.idx) I.push(i + v0); }
  const nv = P.length / 3, nrm = new Int16Array(nv * 4), lm = new Uint16Array(L.map((x) => Math.round(x * 65535)));
  for (let i = 0; i < nv; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) nrm[i * 4 + k] = Math.round(N[i * 3 + k] / l * 32767); }
  const n = file({ unit, atlas: [atlas.W, atlas.H], nv, ni: I.length, parts }, [{ name: 'pos', data: new Float32Array(P), count: nv, size: 12, mode: 'ATTRIBUTES' }, { name: 'nrm', data: nrm, count: nv, size: 8, mode: 'ATTRIBUTES' }, { name: 'uv', data: new Float32Array(U), count: nv, size: 8, mode: 'ATTRIBUTES' }, { name: 'lm', data: lm, count: nv, size: 4, mode: 'ATTRIBUTES' }, { name: 'idx', data: new Uint32Array(I), count: I.length, size: 4, mode: 'INDICES' }], path.join(out, 'shell.bin'));
  console.log(`${unit} shell: ${nv} points, ${I.length / 3} triangles, ${(n / 1024).toFixed(0)} KB`);
}

/* the grid of light at standing height: cells that stand in a wall or a wardrobe know nothing, and take what is beside them;
   then a little blur, within each room, so that the page's exposure follows it without steps */
function calmField(F, back, J) {
  const { nx, ny, cell } = J.field, man = loadShell(J.unit).man, n = nx * ny, zone = Array.from({ length: n }, (_, i) => zoneAt(man, ((i % nx) + 0.5) * cell, (Math.floor(i / nx) + 0.5) * cell)?.name), ok = Array.from({ length: n }, (_, i) => back[i] < 26);
  const near = (i, r, f) => { const x = i % nx, y = (i / nx) | 0; for (let b = Math.max(0, y - r); b <= Math.min(ny - 1, y + r); b++) for (let a = Math.max(0, x - r); a <= Math.min(nx - 1, x + r); a++) f(b * nx + a, (a - x) ** 2 + (b - y) ** 2); };
  for (let pass = 0; pass < 40 && ok.includes(false); pass++) { const next = []; for (let i = 0; i < n; i++) if (!ok[i]) { const s = new Float64Array(6); let w = 0; for (const same of [true, false]) { if (w) break; near(i, 1, (j) => { if (ok[j] && (!same || zone[j] === zone[i])) { w++; for (let k = 0; k < 6; k++) s[k] += F[j * 6 + k]; } }); if (pass < 6) break; } if (w) next.push([i, s, w]); } for (const [i, s, w] of next) { ok[i] = true; for (let k = 0; k < 6; k++) F[i * 6 + k] = s[k] / w; } }
  const out = new Float32Array(F.length); for (let i = 0; i < n; i++) { const s = new Float64Array(6); let w = 0; near(i, 3, (j, d) => { if (zone[j] !== zone[i]) return; const g = Math.exp(-d / 5); w += g; for (let k = 0; k < 6; k++) s[k] += g * Math.log(Math.max(1e-7, F[j * 6 + k])); }); for (let k = 0; k < 6; k++) out[i * 6 + k] = Math.exp(s[k] / w); } return out;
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

/* ------------------------------------------------------------------ everything lit by its points */
export function packLook(dir, out, look, o = {}) {
  const J = JSON.parse(fs.readFileSync(path.join(dir, 'scene.json'))), rd = (n, T) => { const b = fs.readFileSync(path.join(dir, n)); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
  const NV = J.nv, NT = J.nt, bin = fs.readFileSync(path.join(dir, 'scene.bin')), take = (T, n, at) => new T(bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + n * T.BYTES_PER_ELEMENT)); let at = 0; const nx = (T, n) => { const a = take(T, n, at); at += n * T.BYTES_PER_ELEMENT; return a; };
  const pos = nx(Float32Array, NV * 3), nrm = nx(Float32Array, NV * 3); nx(Float32Array, NV * 2); nx(Uint8Array, NV); at += (4 - (NV % 4)) % 4; const idx = nx(Uint32Array, NT * 3), uv = rd('uv.f32', Float32Array);
  const day = rd('v_day.f32', Float32Array), elec = rd('v_elec.f32', Float32Array), dd = rd('v_dday.f32', Float32Array), de = rd('v_delec.f32', Float32Array), back = rd('v_back.u8', Uint8Array);
  const doors = {}, B = { pos: [], nrm: [], uv: [], day: [], elec: [], dir: [], idx: [], alt: [] }, parts = []; let nv = 0, before = 0, after = 0;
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
    let al = null; if (D) { al = { day: new Float32Array(n * 3), elec: new Float32Array(n * 3), dd: new Float32Array(n * 3), de: new Float32Array(n * 3) }; const b2 = new Uint8Array(n); for (let i = 0; i < n; i++) { const q = D.map.get(m.v0 + i); for (let z = 0; z < 3; z++) for (const k of ['day', 'elec', 'dd', 'de']) al[k][i * 3 + z] = D[k][q * 3 + z]; b2[i] = D.back[q] > 90 ? 1 : 0; } heal([al.day, al.elec, al.dd, al.de], b2); }
    { const Pm = pos.subarray(m.v0 * 3, (m.v0 + n) * 3), Nm = nrm.subarray(m.v0 * 3, (m.v0 + n) * 3), k = m.src === 'shell' ? 7 : 3; if (!ext) { calm(n, T, Pm, Nm, [[d0, dd0], [e0, de0]], k); if (al) calm(n, T, Pm, Nm, [[al.day, al.dd], [al.elec, al.de]], k); } }
    /* faces buried in something else are never seen */
    let I = new Uint32Array(T.filter((t) => m.src !== 'furn' || !(hid[t[0]] && hid[t[1]] && hid[t[2]])).flat()); before += I.length / 3; if (!I.length) continue;
    const P = pos.slice(m.v0 * 3, (m.v0 + n) * 3), tex = m.pic ? 2 : 0;
    /* thin it: what counts is the shape, the way it faces and the light on it */
    const K = 5 + tex, A = new Float32Array(n * K); for (let i = 0; i < n; i++) { for (let z = 0; z < 3; z++) A[i * K + z] = nrm[(m.v0 + i) * 3 + z]; A[i * K + 3] = lg(lum(d0, i)); A[i * K + 4] = lg(lum(e0, i)); if (tex) { A[i * K + 5] = uv[(m.v0 + i) * 2] / 40; A[i * K + 6] = uv[(m.v0 + i) * 2 + 1] / 40; } }
    const w = [0.0035, 0.0035, 0.0035, o.light || 0.0052, (o.light || 0.0052) * 0.8, 0.02, 0.02].slice(0, K);
    if (I.length > 36 && !ext && !m.group) { const r = Simp.simplifyWithAttributes(I, P, 3, A, K, w, null, 3, /leaf|blossom/.test(m.mat) ? 0.0006 : o.err || 0.0011, ['ErrorAbsolute']); if (r[0].length >= 3) I = r[0]; }
    after += I.length / 3;
    let um = 0; for (const i of I) um = Math.max(um, Math.abs(uv[(m.v0 + i) * 2]), Math.abs(uv[(m.v0 + i) * 2 + 1])); const uk = m.src === 'shell' && um < 1.99 ? 16384 : Math.min(64, Math.pow(2, Math.floor(Math.log2(32767 / Math.max(um, 1e-6)))));      /* steps per inch; pictures laid 0 to 1 need finer ones */
    const re = Enc.reorderMesh(I, true, false), rm = re[0], cnt = re[1], base = nv, box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; const inv = new Uint32Array(cnt); for (let i = 0; i < rm.length; i++) if (rm[i] !== 0xffffffff) inv[rm[i]] = i;
    const q4 = [0, 0, 0, 0];
    for (let j = 0; j < cnt; j++) {
      const i = inv[j], g = m.v0 + i; for (let z = 0; z < 3; z++) { const v = P[i * 3 + z]; box[z] = Math.min(box[z], v); box[z + 3] = Math.max(box[z + 3], v); B.pos.push(clamp(Math.round((v - ORG[z]) / SCL), 0, 65535)); } B.pos.push(0);
      const l = Math.hypot(nrm[g * 3], nrm[g * 3 + 1], nrm[g * 3 + 2]) || 1; B.nrm.push(nrm[g * 3] / l, nrm[g * 3 + 1] / l, nrm[g * 3 + 2] / l, 0); B.uv.push(i16(uv[g * 2] * uk), i16(uv[g * 2 + 1] * uk));
      rgbe(d0[i * 3], d0[i * 3 + 1], d0[i * 3 + 2], q4, 0); B.day.push(...q4); rgbe(e0[i * 3], e0[i * 3 + 1], e0[i * 3 + 2], q4, 0); B.elec.push(...q4);
      for (const s of [dd0, de0]) for (let z = 0; z < 4; z++) B.dir.push(z < 3 ? s8(s[i * 3 + z]) : 0);
      if (al) { rgbe(al.day[i * 3], al.day[i * 3 + 1], al.day[i * 3 + 2], q4, 0); B.alt.push(...q4); rgbe(al.elec[i * 3], al.elec[i * 3 + 1], al.elec[i * 3 + 2], q4, 0); B.alt.push(...q4); for (const s of [al.dd, al.de]) for (let z = 0; z < 4; z++) B.alt.push(z < 3 ? s8(s[i * 3 + z]) & 255 : 0); }
    }
    parts.push({ src: m.src, mat: m.mat, zone: m.zone, group: m.group || undefined, item: m.item, type: m.type, two: m.two || undefined, lamp: m.lamp, uvk: uk === 64 ? undefined : uk, i0: B.idx.length, ni: I.length, v0: base, nv: cnt, alt: al ? B.alt.length / 16 - cnt : undefined, box: box.map((x) => +x.toFixed(3)) });
    for (const i of I) B.idx.push(i + base); nv += cnt;
  }
  const nr = Enc.encodeFilterOct(new Float32Array(B.nrm), nv, 8, 11), field = fs.readFileSync(path.join(dir, 'field.f32')), F = calmField(new Float32Array(field.buffer.slice(field.byteOffset, field.byteOffset + field.length)), rd('field_back.u8', Uint8Array), J), fl = new Uint8Array(F.length / 6 * 8); for (let i = 0; i < F.length / 6; i++) { rgbe(F[i * 6], F[i * 6 + 1], F[i * 6 + 2], fl, i * 8); rgbe(F[i * 6 + 3], F[i * 6 + 4], F[i * 6 + 5], fl, i * 8 + 4); }
  const st = [{ name: 'pos', data: new Uint16Array(B.pos), size: 8 }, { name: 'nrm', data: nr, size: 8, filter: 'OCTAHEDRAL' }, { name: 'uv', data: new Int16Array(B.uv), size: 4 }, { name: 'day', data: new Uint8Array(B.day), size: 4 }, { name: 'elec', data: new Uint8Array(B.elec), size: 4 }, { name: 'dir', data: new Int8Array(B.dir), size: 8 }].map((s) => ({ ...s, count: nv, mode: 'ATTRIBUTES' }));
  st.push({ name: 'idx', data: new Uint32Array(B.idx), count: B.idx.length, size: 4, mode: 'TRIANGLES' }); if (B.alt.length) st.push({ name: 'alt', data: new Uint8Array(B.alt), count: B.alt.length / 16, size: 16, mode: 'ATTRIBUTES' }); st.push({ name: 'field', data: fl, count: fl.length / 8, size: 8, mode: 'ATTRIBUTES' });
  const n = file({ unit: J.unit, look, org: ORG, scl: SCL, nv, ni: B.idx.length, parts, items: J.items, field: J.field, lamps: J.lamps, mats: J.defs }, st, path.join(out, look + '.bin'));
  const by = {}; for (const s of st) by[s.name] = 0; const h = JSON.parse(fs.readFileSync(path.join(out, look + '.bin')).subarray(8, 8 + fs.readFileSync(path.join(out, look + '.bin')).readUInt32LE(4))); for (const s in h.streams) by[s] = Math.round(h.streams[s].len / 1024);
  console.log(`${J.unit} ${look}: ${before} -> ${after} triangles, ${nv} points, ${parts.length} parts, ${(n / 1024).toFixed(0)} KB`, JSON.stringify(by)); return n;
}
const a = process.argv.slice(2);
if (process.argv[1] && process.argv[1].endsWith('pack.mjs')) { if (a[0] === '--shell') packShell(a[1], a[2]); else packLook(a[0], a[1], a[2]); }
