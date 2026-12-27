/* The rooms: geometry, materials, light, doors, reflections and the two ways a frame is drawn. While anything moves, a
   frame goes straight to the screen. When it comes to rest, sixteen frames, each shifted by a part of a pixel, are added
   up, which leaves clean edges, soft reflections and smooth shadow edges. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, Group, Mesh, BufferGeometry, BufferAttribute, InterleavedBuffer, InterleavedBufferAttribute, ShaderMaterial, MeshBasicMaterial,
  Vector2, Vector3, Vector4, Matrix4, Matrix3, Color, Box3, Sphere, Raycaster, WebGLRenderTarget, WebGLCubeRenderTarget, CubeCamera, PMREMGenerator, DepthTexture, DataTexture, SphereGeometry, PlaneGeometry,
  HalfFloatType, FloatType, UnsignedIntType, RGBAFormat, LinearFilter, LinearMipmapLinearFilter, NearestFilter, NoColorSpace, SRGBColorSpace, LinearSRGBColorSpace, NoToneMapping, LessEqualCompare, FrontSide, DoubleSide, BackSide, NoBlending, NormalBlending, CustomBlending, AddEquation, ConstantAlphaFactor, OneMinusConstantAlphaFactor, DataUtils, ShaderChunk
} from 'three';
import { IN, xyz, clamp, lum, unpack } from './util.js';
import { VERT, FRAG, FILM } from './glsl.js';
import { SHELL, RELIEF } from './surfaces.js';
import { garden } from './garden.js';

export const LOOK = {
  key: 4.1, bias: 0.985, min: 0.3, max: 160, maxNight: 1500, /* exposure: key / light^bias, within limits; at night the eye opens further */
  ext: 0.22, extMirror: 4, porch: 0.76,                     /* how bright the garden is kept, how much brighter in reflections, and how far the open entry door goes along with it */
  sun: [92, 84, 71], sunShow: 0.17,                         /* the sun's own light (1000 lux), and how much of it the eye is shown */
  night: 4e-4, moon: 85,                                    /* moonlight, as a share of the day's; and from which exposure on the moonlit garden is held back */
  local: 0.20, adapt: 0.72, power: 1.6, sat: 1.30, vivid: 0.95,
  mid: 0.47, meter: 0.6                                     /* the brightness a view is brought toward, and how far */
};
const STILL = 16, V = (x, y, z) => new Vector3(x, y, z);
ShaderChunk.kfilm = FILM.replace(/LOOK_POWER/g, LOOK.power.toFixed(3)).replace(/LOOK_SAT/g, LOOK.sat.toFixed(3)).replace(/LOOK_VIVID/g, LOOK.vivid.toFixed(3));

/* a picture drawn over the whole target */
const quad = (frag, U, o = {}) => { const m = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: frag, depthTest: false, depthWrite: false, ...o })); m.frustumCulled = false; const s = new Scene(); s.add(m); s.mat = m.material; return s; };
const SEE = { nu: 48, nv: 24, lo: Math.log(0.02), hi: Math.log(1.2) };      /* a room's brightness by direction: how finely it is kept, and between which limits */

export class World {
  constructor(canvas, man, shellPack, tex, reliefs, pics, coarse) {
    this.LOOK = LOOK; this.man = man; this.tex = tex; this.rel = reliefs; this.shellPack = shellPack; this.coarse = coarse;
    const r = this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance' });
    r.outputColorSpace = SRGBColorSpace; r.toneMapping = NoToneMapping; r.setClearColor(0x0b0c0d, 1); r.info.autoReset = false;
    this.maxAniso = r.capabilities.getMaxAnisotropy(); for (const t of [...Object.values(tex), ...Object.values(reliefs)]) t.anisotropy = Math.min(this.maxAniso, coarse ? 4 : 16);
    this.half = !!(r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'));
    this.scene = new Scene(); this.scene.matrixWorldAutoUpdate = true; this.over = new Scene();
    this.camera = new PerspectiveCamera(60, 1, 0.045, 900); this.camera.rotation.order = 'YXZ';
    this.dayT = this.dayTarget = this.lightT = this.lightTarget = 1; this.exposure = 1; this.exposureInit = false; this.fixedExposure = 0; this.wb = V(1, 1, 1); this.probeQueue = []; this.mirrorOn = !coarse && this.half; this.mirrorDirty = true; this.sunDirty = true; this.n = 0;
    const u = (v) => ({ value: v });
    this.shared = { uExp: u(1), uWB: u(V(1, 1, 1)), uOut: u(1), uSeed: u(0), uDay: u(V(1, 1, 1)), uElec: u(V(1, 1, 1)), tFld: u(null), uFld: u(new Vector4()), uLvl: u(new Vector4(1, 1, 1, 0)), tDay: u(null), tElec: u(null), tCeil: u(null), tDir: u(null), tSun: u(null), tLeaf: u(null), uSunM: u(new Matrix4()), uSunD: u(V(0, 1, 0)), uSunC: u(V(0, 0, 0)), uSunK: u(V(0, 0, 0)), tMirror: u(null), uMir: u(new Vector4()) };
    this.gain = { one: u(1), ext: u(1) }; this.zones = {}; this.matCache = {}; this.ledMats = []; this.glowMats = []; this.doors = {}; this.floorMeshes = []; this.outer = []; this.furniture = []; this.parts = []; this.look = null; this.helpers = [];
    for (const z of man.zones) this._zone(z.name, z, z.box, z.probe);
    this._zone('ext', null, [-4e4, 4e4, -4e4, 4e4, -4e4, 4e4], [0, 0, 0]);
    this.pmrem = new PMREMGenerator(r); this.cubeRT = new WebGLCubeRenderTarget(256, { type: HalfFloatType, generateMipmaps: false, magFilter: LinearFilter, minFilter: LinearFilter }); this.cubeCam = new CubeCamera(0.03, 900, this.cubeRT);
    if (this.half) for (let f = 0; f < 6; f++) { r.setRenderTarget(this.cubeRT, f); r.setClearColor(0, 1); r.clear(); } r.setRenderTarget(null); r.setClearColor(0x0b0c0d, 1);
    const none = this.half ? null : new WebGLCubeRenderTarget(1); for (const z of man.zones) { this.zones[z.name].rt = none || this.pmrem.fromCubemap(this.cubeRT.texture); this.zones[z.name].u.tEnv.value = this.zones[z.name].rt.texture; }
    const s = man.sun.dir; this.shared.uSunD.value.copy(V(s[0], s[2], -s[1]).normalize());
    this._sun(pics.leaves); this._doors(); this._shell(); this._lining();      /* the sun first: which room it reaches decides how that room's surfaces are made */
    this._still(); this.outside = garden(this, pics); this.ray = new Raycaster();
  }

  /* ---------------------------------------------------------------- rooms, doors, geometry */
  _zone(name, def, b, p) {
    const u = (v) => ({ value: v }), Z = { name, def, rt: null, eCap: 1, eNow: 1, u: { tEnv: u(null), uBoxMin: u(V(b[0] * IN, b[4] * IN, -b[3] * IN)), uBoxMax: u(V(b[1] * IN, b[5] * IN, -b[2] * IN)), uProbe: u(xyz(p[0], p[1], p[2])), uFx: u(new Vector4(def ? 1 : 0, 1, 0, 1)), uLampP: u([0, 1, 2, 3].map(() => new Vector4())), uLampC: u([0, 1, 2, 3].map(() => new Vector4())) } };
    this.zones[name] = Z;
  }
  _doors() {
    for (const [name, d] of Object.entries(this.man.doors)) {
      const g = new Group(); g.name = name; const pivot = d.type === 'hinge' ? xyz(d.pivot[0], d.pivot[1], 0) : V(0, 0, 0); g.position.copy(pivot); this.scene.add(g);
      this.doors[name] = { name, def: d, group: g, pivot, t: 0, target: 0, applied: true, colBuilt: (d.col_built || []).map((c) => [...c]), colAlt: (d.col_alt || []).map((c) => [...c]), uT: { value: 0 }, slide: d.type === 'slide' ? V(d.slide[0] * IN, d.slide[2] * IN, -d.slide[1] * IN) : null, meshes: [] };
    }
  }
  _shell() {
    const S = this.shellPack, D = S.data, A = { position: new BufferAttribute(D.pos, 3), normal: new BufferAttribute(D.nrm, 4, true), uv: new BufferAttribute(D.uv, 2), aLm: new BufferAttribute(D.lm, 2, true) }, I = new BufferAttribute(D.idx, 1);
    for (const p of S.parts) {
      const g = new BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(I); g.setDrawRange(p.i0, p.ni);
      const b = new Box3(); for (let i = p.v0; i < p.v0 + p.nv; i++) b.expandByPoint(V(D.pos[i * 3], D.pos[i * 3 + 1], D.pos[i * 3 + 2])); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new Sphere());
      const m = new Mesh(g, this.material(p.mat, p.zone, 'lm')); m.matrixAutoUpdate = false; m.userData.mat = p.mat; this.scene.add(m); if (p.mat === 'lvp' || p.mat === 'pan') this.floorMeshes.push(m);
    }
  }
  /* Behind the rooms all is dark: two sheets, below the roof and below the floor, and the inner side of the siding, which has its openings
     where they belong. A hairline between two surfaces (the drawing itself leaves one now and then) then shows as a shadow, not as a bright
     thread of garden. */
  _lining() {
    const L = this.man.L, W = this.man.W, e = 6.6, P = [], g = new BufferGeometry(); this.dark = new MeshBasicMaterial({ color: 0, side: BackSide });
    for (const [z, k] of [[117.5, 1], [-1, -1]]) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const c = k > 0 ? [a, b] : [b, a]; P.push((c[0] ? L + e : -e) * IN, z * IN, -(c[1] ? W + e : -e) * IN); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); const m = new Mesh(g, this.dark); m.matrixAutoUpdate = false; m.userData.noSun = true; this.scene.add(m); this.lining = m; this.outer.push(m);
  }
  /* geometry of a look: one set of points shared by all its parts */
  _lookParts(L) {
    const D = L.data, n = L.nv, il = new InterleavedBuffer(D.dir, 8), A = { position: new BufferAttribute(D.pos, 4), normal: new BufferAttribute(D.nrm, 4, true), uv: new BufferAttribute(D.uv, 2), aDay: new BufferAttribute(D.day, 4, true), aElec: new BufferAttribute(D.elec, 4, true), aDd: new InterleavedBufferAttribute(il, 4, 0, true), aDe: new InterleavedBufferAttribute(il, 4, 4, true) }, I = new BufferAttribute(n > 65535 ? D.idx : new Uint16Array(D.idx), 1), out = [];
    const at = new Matrix4().makeScale(L.scl, L.scl, L.scl).setPosition(L.org[0], L.org[1], L.org[2]), inv = 1 / L.scl;
    for (const p of L.parts) {
      const door = p.group && this.doors[p.group], g = new BufferGeometry(), mode = door && p.alt !== undefined ? 'door' : 'pts';
      if (mode === 'door') {                                                                              /* a door carries its own points, with the light of both its positions */
        const cut = (T, a, k) => { const o = new T(p.nv * k); o.set(a.subarray(p.v0 * k, (p.v0 + p.nv) * k)); return o; }, alt = D.alt.slice(p.alt * 16, (p.alt + p.nv) * 16), dir = new InterleavedBuffer(cut(Int8Array, D.dir, 8), 8), a8 = new InterleavedBuffer(alt, 16), as = new InterleavedBuffer(new Int8Array(alt.buffer), 16);
        g.setAttribute('position', new BufferAttribute(cut(Uint16Array, D.pos, 4), 4)); g.setAttribute('normal', new BufferAttribute(cut(Int16Array, D.nrm, 4), 4, true)); g.setAttribute('uv', new BufferAttribute(cut(Int16Array, D.uv, 2), 2)); g.setAttribute('aDay', new BufferAttribute(cut(Uint8Array, D.day, 4), 4, true)); g.setAttribute('aElec', new BufferAttribute(cut(Uint8Array, D.elec, 4), 4, true)); g.setAttribute('aDd', new InterleavedBufferAttribute(dir, 4, 0, true)); g.setAttribute('aDe', new InterleavedBufferAttribute(dir, 4, 4, true));
        g.setAttribute('bDay', new InterleavedBufferAttribute(a8, 4, 0, true)); g.setAttribute('bElec', new InterleavedBufferAttribute(a8, 4, 4, true)); g.setAttribute('bDd', new InterleavedBufferAttribute(as, 4, 8, true)); g.setAttribute('bDe', new InterleavedBufferAttribute(as, 4, 12, true));
        const ix = new Uint32Array(p.ni); for (let i = 0; i < p.ni; i++) ix[i] = D.idx[p.i0 + i] - p.v0; g.setIndex(new BufferAttribute(ix, 1));
      } else { for (const k in A) g.setAttribute(k, A[k]); g.setIndex(I); g.setDrawRange(p.i0, p.ni); }
      const b = new Box3(V((p.box[0] - L.org[0]) * inv, (p.box[1] - L.org[1]) * inv, (p.box[2] - L.org[2]) * inv), V((p.box[3] - L.org[0]) * inv, (p.box[4] - L.org[1]) * inv, (p.box[5] - L.org[2]) * inv)); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new Sphere());
      out.push({ p, g, door, mode, at });
    }
    return out;
  }
  _mount(q, furn, L) {
    const { p, g, door, mode, at } = q, m = new Mesh(g, this.material(p.mat, p.zone, mode, { door: mode === 'door' ? p.group : null, furn: furn ? L.mats[p.mat] : null, lamp: p.lamp, two: p.two, lamps: L.lamps, uvk: p.uvk }));
    m.userData = { mat: p.mat, item: p.item, shell: !furn }; m.matrixAutoUpdate = false; m.matrix.copy(at);
    if (door) { m.matrix.elements[12] -= door.pivot.x; m.matrix.elements[13] -= door.pivot.y; m.matrix.elements[14] -= door.pivot.z; door.group.add(m); door.meshes.push(m); } else this.scene.add(m); if (!furn && p.zone === 'ext') { this.outer.push(m); if (p.mat === 'siding') { const b = new Mesh(g, this.dark); b.matrixAutoUpdate = false; b.userData.noSun = true; m.add(b); } }
    if (m.material.transparent) m.renderOrder = 5; return m;
  }
  /* put a look's rooms on show: its light on the shell, and the small parts lit by it. The furniture waits for furnish() */
  showLook(L) {
    if (this.look === L) return; const s = this.shared; this.furnish(null);
    for (const m of this.parts) m.removeFromParent(); this.parts = []; this.outer = [this.lining]; for (const q of this.pending || []) q.g.dispose(); for (const d in this.doors) this.doors[d].meshes = [];      /* the furniture's shapes go as well, not only those of the rooms */
    this.look = L; s.tDay.value = L.tDay; s.tElec.value = L.tElec; s.tCeil.value = L.tCeil; s.tDir.value = L.tDir; this._field(L);
    this.pending = this._lookParts(L); for (const q of this.pending) if (q.p.src === 'shell' && !(this.outside.length && q.p.zone === 'ext' && /^(grass|ground_far|fence|concrete)$/.test(q.p.mat))) this.parts.push(this._mount(q, false, L));
    this._lamps(false); this.queueProbes(); this.sunDirty = this.mirrorDirty = true; this.applyLighting(0, true); this.restart();
  }
  dropLook(L) { for (const k of ['tDay', 'tElec', 'tCeil', 'tDir']) { L[k].dispose(); const im = L[k].image; if (im && im.close) im.close(); } }
  /* the look's furniture, when `keep` says a piece stands where it was lit; null takes it out */
  furnish(keep) {
    for (const m of this.furniture) m.removeFromParent(); this.furniture = [];
    if (keep && this.look) for (const q of this.pending) if (q.p.src === 'furn' && keep(q.p.item)) this.furniture.push(this._mount(q, true, this.look));
    this._lamps(!!keep); this.sunDirty = this.mirrorDirty = true; this.restart();
  }
  /* every material made for furniture, once its pieces are out of the rooms */
  dropFurniture() { for (const k in this.matCache) if (k[0] === 'f') { const m = this.matCache[k]; m.dispose(); delete this.matCache[k]; this.glowMats = this.glowMats.filter((g) => g.m !== m); this.ledMats = this.ledMats.filter((g) => g.m !== m); } }
  _field(L) {
    const F = L.field, n = F.nx * F.ny, a = L.data.field, day = F.day = new Float32Array(n), el = F.elec = new Float32Array(n), c = [], half = new Uint16Array(n * 4);
    for (let i = 0; i < n; i++) { const d = unpack(a, i * 8), e = unpack(a, i * 8 + 4); c.push([d, e]); day[i] = lum(d); el[i] = lum(e); } F.rgb = c;
    for (let i = 0; i < n; i++) { half[i * 4] = DataUtils.toHalfFloat(day[i]); half[i * 4 + 1] = DataUtils.toHalfFloat(el[i]); half[i * 4 + 3] = DataUtils.toHalfFloat(1); }
    const t = new DataTexture(half, F.nx, F.ny, RGBAFormat, HalfFloatType); t.minFilter = t.magFilter = LinearFilter; t.colorSpace = NoColorSpace; t.needsUpdate = true; if (this.shared.tFld.value) this.shared.tFld.value.dispose(); this.shared.tFld.value = t;
    this.shared.uFld.value.set(1 / (F.nx * F.cell * IN), 1 / (F.ny * F.cell * IN), 7 * IN, this.man.FF * IN); this.field = F;
    for (const k in this.zones) { const z = this.zones[k]; if (!z.def) continue; const b = z.def.box, d = [0, 0, 0], e = [0, 0, 0]; let m = 0; for (let j = 0; j < F.ny; j++) for (let i = 0; i < F.nx; i++) { const x = (i + 0.5) * F.cell, y = (j + 0.5) * F.cell; if (x < b[0] + 6 || x > b[1] - 6 || y < b[2] + 6 || y > b[3] - 6) continue; const q = c[j * F.nx + i]; for (let h = 0; h < 3; h++) { d[h] += q[0][h]; e[h] += q[1][h]; } m++; } z.Cday = d.map((x) => x / m); z.Celec = e.map((x) => x / m); z.Eday = lum(z.Cday); z.Eelec = lum(z.Celec); }
  }
  /* each room's lamps, for their glints: the ceiling's own, and the table and floor lamps of the look */
  _lamps(furnished) {
    this.lamps = this.man.lights.filter((l) => !l.ext).map((l) => ({ zone: l.zone, p: xyz(l.pos[0], l.pos[1], l.pos[2]), r: l.r * IN, c: l.color, i: l.lm / 1000 / Math.PI * (l.wide ? 0.5 : 1) }));
    if (furnished && this.look) for (const l of this.look.lamps) if (l.lm > 60) this.lamps.push({ zone: l.zone, p: V(l.p[0], l.p[1], l.p[2]), r: Math.sqrt(l.area / 12.6), c: l.c, i: l.lm / 1000 / 12.6 });
    for (const k in this.zones) { const z = this.zones[k], own = this.lamps.filter((l) => l.zone === k).sort((a, b) => b.i - a.i); for (let i = 0; i < 4; i++) { const l = own[i], P = z.u.uLampP.value[i], C = z.u.uLampC.value[i]; if (l) { P.set(l.p.x, l.p.y, l.p.z, l.r); const y = lum(l.c); C.set(l.c[0] / y * l.i, l.c[1] / y * l.i, l.c[2] / y * l.i, l.i); C.k = C.clone(); } else { C.set(0, 0, 0, 0); C.k = null; } } }
  }

  /* ---------------------------------------------------------------- materials */
  material(name, zone, mode, o = {}) {
    const furn = o.furn, md = furn || this.man.materials[name] || {}, X = furn ? {} : SHELL[name] || {}, lamp = o.lamp !== undefined && furn, Z = this.zones[zone] || this.zones.ext, ext = Z === this.zones.ext;
    const key = [furn ? 'f' : 's', name, Z.name, mode, o.door || '', lamp ? o.lamp : '', o.two ? 2 : '', o.uvk || ''].join('|'); if (this.matCache[key]) return this.matCache[key];
    const kind = furn ? md.k : md.kind, c = new Color(X.c || (furn ? md.c : md.color) || '#cccccc'), rough = X.r !== undefined ? X.r : furn ? md.r : md.rough, metal = furn ? md.m : md.metal, env = X.e !== undefined ? X.e : 1, d = {}, s = this.shared, z = Z.u, u = (v) => ({ value: v });
    const U = { uExp: s.uExp, uWB: s.uWB, uOut: s.uOut, uSeed: s.uSeed, uDay: s.uDay, uElec: s.uElec, tFld: s.tFld, uFld: s.uFld, uLvl: s.uLvl, uFx: z.uFx, uCol: u(c), uRME: u(V(rough === undefined ? 0.6 : rough, metal || 0, env)), uUvK: u(mode === 'lm' ? 1 : 1 / (o.uvk || 64)), uGain: ext ? this.gain.ext : o.door === 'door1' ? this._porch() : this.gain.one };
    if (mode === 'lm') { d.LM = 1; for (const k of ['tDay', 'tElec', 'tCeil', 'tDir']) U[k] = s[k]; } else if (mode === 'door') { d.DOOR = 1; U.uDoorT = this.doors[o.door].uT; }
    /* the picture on it: a file of the shell's, or one that the furniture code draws */
    const pic = furn ? this.tex[md.map] || this.tex[md.fin] : this.tex[X.map || md.map];
    if (pic) { d.MAP = 1; U.tMap = u(pic); const M = new Matrix3(); if (furn) { pic.updateMatrix(); M.copy(pic.matrix); } else { const t = X.map ? X.tile : Array.isArray(md.tile) ? md.tile : [md.tile || 1, md.tile || 1]; M.set(1 / t[0], 0, 0, 0, 1 / t[1], 0, 0, 0, 1); } U.uMapM = u(M); c.set(furn && (md.fin || md.map) ? (md.fin ? '#ffffff' : md.pc || md.c || '#ffffff') : '#ffffff'); }
    const rel = X.tex || md.tex, R = rel && this.rel[rel];
    if (R) { d.SURF = 1; const t = X.stile || md.tile || [12, 12], K = furn ? RELIEF[rel] || [1, 0.3, 0] : [X.n, X.tone, X.rv || 0]; U.tSurf = u(R); U.uSurf = u(new Vector4(1 / t[0], 1 / t[1], K[0] * (furn && md.n !== undefined ? md.n : 1), K[1] * (pic && furn ? 0.6 : 1) * (furn && md.tn !== undefined ? md.tn : 1))); U.uSurf2 = u(new Vector2(K[2] * (furn && rel === 'wood' && md.n !== undefined ? md.n : 1), md.sh || 0));      /* under a polish the grain shows in the colour only */
      if (md.sh) d.SHEEN = 1; if (furn && rel === 'velvet') d.NAP = 1; }
    if (!ext && env > 0) { d.ENV = 1; U.tEnv = z.tEnv; U.uBoxMin = z.uBoxMin; U.uBoxMax = z.uBoxMax; U.uProbe = z.uProbe; U.uFx = z.uFx; if (mode === 'lm') for (const q of Object.values(this.zones)) if (q.def && Z.def) for (const [k, on] of [['A', q.def.box[1] === Z.def.box[0]], ['B', q.def.box[0] === Z.def.box[1]]]) if (on) { d['NEXT' + k] = 1; for (const n of ['tEnv', 'uBoxMin', 'uBoxMax', 'uProbe', 'uFx']) U[n + k] = q.u[n]; } if (rough < 0.8) { d.LAMPS = Z.name === 'liv' || Z.name === 'bed' ? 4 : 2; U.uLampP = z.uLampP; U.uLampC = z.uLampC; } }
    if (Z.name === this.sunZone) { d.SUN = 1; for (const k of ['tSun', 'tLeaf', 'uSunM', 'uSunD', 'uSunC', 'uSunK']) U[k] = s[k]; }
    if (X.mirror) { d.MIRROR = 1; U.tMirror = s.tMirror; U.uMir = s.uMir; }
    if (kind === 'led' || kind === 'glow' || lamp) { d.GLOW = 1; U.uGlow = u(V(0, 0, 0)); }
    if (kind === 'glass') { d.GLASS = 1; if (!d.ENV) { d.ENV = 1; U.tEnv = z.tEnv; U.uBoxMin = z.uBoxMin; U.uBoxMax = z.uBoxMax; U.uProbe = z.uProbe; } }
    if (kind !== 'glass' && !(pic && md.a < 1)) d.HEIGHT = 1;      /* what a floor reflection needs to know: how high the thing it shows stands */
    const two = o.two || md.tw; if (two) d.TWO = 1;
    const m = new ShaderMaterial({ name: key, defines: d, uniforms: U, vertexShader: VERT, fragmentShader: FRAG, side: two ? DoubleSide : FrontSide, transparent: !!(kind === 'glass' || (pic && md.a < 1)), depthWrite: kind !== 'glass', blending: kind === 'glass' || (pic && md.a < 1) ? NormalBlending : NoBlending });
    if (kind === 'led') this.ledMats.push({ m, zone: Z.name }); else if (lamp) { const l = o.lamps[o.lamp], y = lum(l.c), k = l.lm / 1000 / Math.PI / l.area / y; this.glowMats.push({ m, k: V(l.c[0] * k, l.c[1] * k, l.c[2] * k), lit: true }); } else if (kind === 'glow') this.glowMats.push({ m, k: V(c.r, c.g, c.b).multiplyScalar(0.12), lit: false });
    return (this.matCache[key] = m);
  }

  /* ---------------------------------------------------------------- the sun */
  _sun(leaves) {
    if (!leaves) { leaves = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); leaves.needsUpdate = true; } this.shared.tLeaf.value = leaves;      /* the shade a palm throws on the window */
    /* the rear window, the only one the sun comes through */
    let W = null; for (const z of this.man.zones) if (!W || z.box[1] > W.box[1]) W = z; this.sunZone = W.name; const S = this.shared, d = S.uSunD.value;
    const x = (W.box[1] + 2.6) * IN, c = V(x, 58.7 * IN, -67.9 * IN), hw = 26.65 * IN, hh = 20.65 * IN, cam = this.sunCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), up = V(0, 1, 0), near = 7, far = 5.2;
    cam.position.copy(c).addScaledVector(d, near); cam.up.copy(up); cam.lookAt(c); cam.updateMatrixWorld(); const right = V(1, 0, 0).applyQuaternion(cam.quaternion), top = V(0, 1, 0).applyQuaternion(cam.quaternion); let ex = 0, ey = 0;
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const p = V(0, b * hh, a * hw); ex = Math.max(ex, Math.abs(p.dot(right))); ey = Math.max(ey, Math.abs(p.dot(top))); }
    ex += 0.06; ey += 0.06; cam.left = -ex; cam.right = ex; cam.top = ey; cam.bottom = -ey; cam.near = 0; cam.far = near + far; cam.updateProjectionMatrix();
    const n = this.coarse ? 1024 : 2048, t = this.sunRT = new WebGLRenderTarget(n, n, { depthBuffer: true }); t.depthTexture = new DepthTexture(n, n, UnsignedIntType); t.depthTexture.compareFunction = LessEqualCompare; t.depthTexture.magFilter = t.depthTexture.minFilter = LinearFilter; S.tSun.value = t.depthTexture;
    S.uSunM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const ext = Math.min(ex, ey) * 2, range = near + far; S.uSunK.value.set(0.0047 * range / ext, 1.2 / n, near / range); this.sunMat = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide });
  }
  _drawSun() {
    const r = this.renderer, hid = []; this.scene.traverse((o) => { if (o.isMesh && o.visible && (o.material.transparent || o.userData.noSun || (o.userData.shell && /ground|grass|glass/.test(o.userData.mat || '')))) { o.visible = false; hid.push(o); } });
    this.scene.overrideMaterial = this.sunMat; r.setRenderTarget(this.sunRT); r.clear(); r.render(this.scene, this.sunCam); r.setRenderTarget(null); this.scene.overrideMaterial = null; for (const o of hid) o.visible = true; this.sunDirty = false;
  }

  /* ---------------------------------------------------------------- light levels */
  setDay(on) { this.dayTarget = on ? 1 : 0; } setLights(on) { this.lightTarget = on ? 1 : 0; }
  get transitioning() { return this.dayT !== this.dayTarget || this.lightT !== this.lightTarget; }
  applyLighting(dt, force) {
    const to = (v, t, k) => (v < t ? Math.min(t, v + dt * k) : Math.max(t, v - dt * k)), was = this.transitioning; this.dayT = to(this.dayT, this.dayTarget, 1 / 1.6); this.lightT = to(this.lightT, this.lightTarget, 1 / 0.35); if (!was && !force) return false;
    const n = 1 - this.dayT, a = Math.pow(LOOK.night, n), s = this.shared, e = this.lightT; s.uDay.value.set(a * (1 - 0.56 * n), a * (1 - 0.32 * n), a); s.uElec.value.setScalar(e); s.uLvl.value.x = a; s.uLvl.value.y = e;
    for (const k in this.zones) { const z = this.zones[k]; if (!z.def || z.Eday === undefined) continue; z.eNow = z.Eday * a + z.Eelec * e; z.u.uFx.value.y = Math.max(1e-6, 0.5 * z.eNow); z.u.uFx.value.x = this.capturing || !this.half ? 0 : Math.min(4, z.eNow / z.eCap); for (const C of z.u.uLampC.value) if (C.k) C.set(C.k.x * e, C.k.y * e, C.k.z * e, C.k.w * e); }
    const led = {}; for (const l of this.man.lights) { const r = l.r * IN; led[l.zone] = l.lm / 1000 / Math.PI / (l.wide ? 2 * Math.PI * r * 2.9 * IN + Math.PI * r * r : Math.PI * r * r); }
    for (const { m, zone } of this.ledMats) { const v = Math.min(60, led[zone] || 20) * e; m.uniforms.uGlow.value.set(v, v * 0.86, v * 0.68); } for (const g of this.glowMats) g.m.uniforms.uGlow.value.copy(g.k).multiplyScalar(g.lit ? e : 0.2 + this.dayT * 0.8);
    this.mirrorDirty = true; if (was && !this.transitioning) this.queueProbes(); this.restart(); return true;
  }
  levelAt(x, y) { const F = this.field, u = clamp(x / F.cell - 0.5, 0, F.nx - 1.001), v = clamp(y / F.cell - 0.5, 0, F.ny - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * F.nx + i, L = this.shared.uLvl.value, f = (A) => (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + F.nx] * (1 - a) + A[k + F.nx + 1] * a) * b; return f(F.day) * L.x + f(F.elec) * L.y; }
  /* what the eye settles on: the light along a fan of lines ahead, as far as the walls and closed doors let it see */
  levelSeen(x, y, yaw) {
    if (!this.walls) { const m = this.man, n = (this.wnx = Math.ceil(m.L / 2)), h = Math.ceil(m.W / 2), w = (this.walls = new Uint8Array(n * h)); for (const c of m.colliders) if (!c.tag && !c.furn && c.z1 > m.FF + 78 && c.z0 < m.FF + 50) for (let j = Math.max(0, Math.floor(c.y0 / 2)); j < Math.min(h, Math.ceil(c.y1 / 2)); j++) for (let i = Math.max(0, Math.floor(c.x0 / 2)); i < Math.min(n, Math.ceil(c.x1 / 2)); i++) w[j * n + i] = 1; }
    const shut = this.doorColliders(false).filter((o) => o.closed).map((o) => o.c), W = this.wnx, H = this.walls.length / W; let s = 0, k = 0;
    for (let i = -3; i <= 3; i++) { const c = Math.cos(yaw + i * 0.2), n = Math.sin(yaw + i * 0.2); for (let t = 0; t <= 240; t += 4) { const X = x + c * t, Y = y + n * t, a = Math.floor(X / 2), b = Math.floor(Y / 2); if (a < 0 || b < 0 || a >= W || b >= H || (t > 8 && (this.walls[b * W + a] || shut.some((q) => X > q[0] - 1 && X < q[1] + 1 && Y > q[2] - 1 && Y < q[3] + 1)))) break; const g = 1 / (1 + t / 130); s += Math.log(Math.max(1e-7, this.levelAt(X, Y))) * g; k += g; } }
    return Math.exp(s / k);
  }
  get most() { return LOOK.max * Math.pow(LOOK.maxNight / LOOK.max, 1 - this.dayT); }
  _want(e) { return clamp(LOOK.key / Math.pow(Math.max(e, 1e-6), LOOK.bias), LOOK.min, this.most); }
  updateExposure(dt, e, zone, see = 0) {
    if (this.fixedExposure) { this.exposure = this.fixedExposure; this.wb.set(1, 1, 1); this._gains(); return false; }
    let want = this._want(e); if (see) want *= clamp(Math.pow(LOOK.mid / (see * want), LOOK.meter), 0.6, 2.6); want = clamp(want, LOOK.min, this.most); const z = this.zones[zone], w = V(1, 1, 1);      /* half by the light in the rooms ahead, half by how bright the view itself is */
    if (z && z.Cday) { const c = this.shared.uDay.value, h = this.lightT; w.set(z.Cday[0] * c.x + z.Celec[0] * h, z.Cday[1] * c.y + z.Celec[1] * h, z.Cday[2] * c.z + z.Celec[2] * h); const p = LOOK.adapt * Math.max(this.dayT, this.lightT), lg = [w.x, w.y, w.z].map((v) => Math.log(Math.max(v, 1e-9))), warm = (lg[0] - lg[2]) / 2, green = lg[1] - (lg[0] + lg[2]) / 2; w.set(Math.exp(-p * warm), Math.exp(-0.95 * green), Math.exp(p * warm));      /* warm and cool light keep some of their colour, a green cast keeps none */ w.multiplyScalar(1 / (w.x * 0.2126 + w.y * 0.7152 + w.z * 0.0722)); w.x *= 1.02; w.z *= 0.965; }
    if (!this.exposureInit) { this.exposure = want; this.wb.copy(w); this.exposureInit = true; }
    const k = 1 - Math.exp(-dt / (want < this.exposure * 0.5 ? 0.14 : 0.45)), was = this.exposure;      /* an eye takes to sudden light much faster than to the dark */
    this.wb.lerp(w, k); this.exposure = Math.exp(Math.log(was) + (Math.log(want) - Math.log(was)) * k); if (Math.abs(this.exposure - want) < want * 0.004) this.exposure = want; this._gains(); return Math.abs(was - this.exposure) > 1e-5 * was;
  }
  /* the entry door swings out into the daylight: as it opens, its brightness goes over from that of the rooms to nearly that of the garden */
  _porch() { const g = this.gain, t = this.doors.door1.uT; return { get value() { return g.one.value * Math.pow(g.ext.value / g.one.value, LOOK.porch * t.value); } }; }
  _gains() {
    const s = this.shared; s.uExp.value = this.exposure; s.uWB.value.copy(this.wb); s.uLvl.value.z = Math.pow(LOOK.key / this.exposure, 1 / LOOK.bias); s.uLvl.value.w = this.fixedExposure ? 0 : LOOK.local;
    const e = this._garden(LOOK.ext, this.exposure); this.extShow = e; this.gain.ext.value = e; this._sunFor(this.exposure);
  }
  /* how much of the garden's light is shown to an eye set to `exposure`: a room by day is far darker than what its window shows, and a moonlit one too */
  _garden(ext, exposure) { return Math.pow(Math.min(1, ext / exposure), this.dayT) * Math.pow(Math.min(1, LOOK.moon / exposure), 1 - this.dayT); }
  /* the sun's patch as an eye set to `exposure` shows it: held back where the room is dim, or it would burn out */
  _sunFor(exposure) { const k = LOOK.sunShow * this.dayT * this.dayT * Math.min(1, 2.6 / exposure); this.shared.uSunC.value.set(LOOK.sun[0] * k, LOOK.sun[1] * k, LOOK.sun[2] * k); }

  /* ---------------------------------------------------------------- reflections */
  queueProbes(names) { for (const n of names || Object.keys(this.zones)) if (this.zones[n] && this.zones[n].def && !this.probeQueue.includes(n)) this.probeQueue.push(n); }
  captureNext() { const n = this.probeQueue.shift(); if (n) this.captureProbes([n]); return this.probeQueue.length; }
  captureProbes(names) {
    const r = this.renderer, s = this.shared, hid = []; if (this.sunDirty) this._drawSun();
    if (!this.half) { this.probeQueue.length = 0; r.setRenderTarget(null); this.applyLighting(0, true); this._gains(); return; }      /* a machine that cannot keep fine shades of light does without reflections; steel shows grey there */
    this.capturing = true; this.applyLighting(0, true); s.uOut.value = -1; const mir = s.uMir.value.w; s.uMir.value.w = 0;
    for (const o of this.helpers) if (o.visible) { o.visible = false; hid.push(o); } for (const { m } of this.ledMats) { m.uniforms.uGlow.value.multiplyScalar(0.02); }           /* lamps draw their own glints */
    for (const n of names || Object.keys(this.zones)) {
      const z = this.zones[n]; if (!z || !z.def) continue; const x = this._want(z.eNow || 1); this.gain.ext.value = this._garden(LOOK.extMirror * LOOK.ext, x); this._sunFor(x);
      this.cubeCam.position.copy(z.u.uProbe.value); this.cubeCam.update(r, this.scene); this.pmrem.fromCubemap(this.cubeRT.texture, z.rt); z.eCap = Math.max(1e-6, z.eNow); this._see(z, x);
    }
    for (const o of hid) o.visible = true; if (!names) this.probeQueue.length = 0; this.capturing = false; s.uOut.value = 1; s.uMir.value.w = mir; r.setRenderTarget(null); this.applyLighting(0, true); this._gains(); this.mirrorDirty = true; this.restart();
  }
  /* how bright the room is in every direction from its middle, read back small: what a camera's meter would go by.
     Windows and lamps do not count (they are left without alpha): it is the room that should come out right */
  _see(z, x) {
    const r = this.renderer, { nu, nv } = SEE; if (!this.seeQ) {
      this.seeRT = new WebGLRenderTarget(nu, nv, { depthBuffer: false, magFilter: NearestFilter, minFilter: NearestFilter }); this.seeCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.seeQ = quad('uniform samplerCube t; uniform vec3 k; varying vec2 vU; void main(){ float s = 0.0, n = 0.0; for ( int i = 0; i < 16; i++ ) { vec2 q = ( floor( vU * vec2( ' + nu + '.0, ' + nv + '.0 ) ) + ( vec2( mod( float( i ), 4.0 ), floor( float( i ) / 4.0 ) ) + 0.5 ) / 4.0 ) / vec2( ' + nu + '.0, ' + nv + '.0 ); float a = q.x * 6.2831853, e = ( q.y - 0.5 ) * 3.14159265; vec4 q4 = textureCube( t, vec3( cos( a ) * cos( e ), sin( e ), - sin( a ) * cos( e ) ) ); float w = step( 0.5, q4.a ); n += w; s += w * clamp( log( max( dot( q4.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) * k.x, 1e-9 ) ), k.y, k.z ); } gl_FragColor = vec4( ( s / max( n, 1.0 ) - k.y ) / ( k.z - k.y ), n / 16.0, 0.0, 1.0 ); }', { t: { value: null }, k: { value: V(1, SEE.lo, SEE.hi) } }, { blending: NoBlending });
    }
    const px = new Uint8Array(nu * nv * 4), m = this.seeQ.mat.uniforms; m.t.value = this.cubeRT.texture; m.k.value.x = x; r.setRenderTarget(this.seeRT); r.render(this.seeQ, this.seeCam); r.readRenderTargetPixels(this.seeRT, 0, 0, nu, nv, px); r.setRenderTarget(null);
    const n = nu * nv, A = (z.seen = new Float32Array(n)), B = (z.part = new Float32Array(n)); for (let i = 0; i < n; i++) { B[i] = px[i * 4 + 1] / 255; A[i] = B[i] * (SEE.lo + px[i * 4] / 255 * (SEE.hi - SEE.lo)); } z.xCap = x;
  }
  /* the mean brightness of the view from where one stands, in the room's own picture straightened for its walls; 0 if there is none */
  viewLevel(zone, x, y, h, yaw, pitch) {
    const z = this.zones[zone]; if (!z || !z.seen) return 0; const { nu, nv } = SEE, b = z.def.box, c = z.def.probe, p = [clamp(x, b[0] + 1, b[1] - 1), clamp(y, b[2] + 1, b[3] - 1), clamp(h, b[4] + 1, b[5] - 1)], ty = Math.tan(this.camera.fov * Math.PI / 360), tx = ty * this.camera.aspect, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch); let s = 0, n = 0;
    for (let j = -3; j <= 3; j++) for (let i = -5; i <= 5; i++) {
      const u = i / 5.5 * tx, v = j / 3.5 * ty, f = cp - v * sp, d = [cy * f + sy * u, sy * f - cy * u, sp + v * cp]; let t = 1e9; for (let k = 0; k < 3; k++) if (Math.abs(d[k]) > 1e-6) t = Math.min(t, ((d[k] > 0 ? b[k * 2 + 1] : b[k * 2]) - p[k]) / d[k]);
      const q = [p[0] + d[0] * t - c[0], p[1] + d[1] * t - c[1], p[2] + d[2] * t - c[2]], a = Math.atan2(q[1], q[0]) / (2 * Math.PI) + 1, e = Math.atan2(q[2], Math.hypot(q[0], q[1])) / Math.PI + 0.5, w = 1 - 0.5 * Math.max(Math.abs(i) / 5, Math.abs(j) / 3);
      const U = (a % 1) * nu - 0.5, W = clamp(e * nv - 0.5, 0, nv - 1.001), iu = Math.floor(U), iv = Math.floor(W), fu = U - iu, fv = W - iv, g = (M) => { const at = (A, B) => M[B * nu + ((A + nu) % nu)]; return (at(iu, iv) * (1 - fu) + at(iu + 1, iv) * fu) * (1 - fv) + (at(iu, iv + 1) * (1 - fu) + at(iu + 1, iv + 1) * fu) * fv; }; s += w * g(z.seen); n += w * g(z.part);
    }
    return n < 1 ? 0 : Math.exp(s / n) / z.xCap * (z.eNow / z.eCap);
  }
  /* the room upside down, for the floor: the same view mirrored in it, with the height of what is seen kept beside its colour */
  _drawMirror() {
    const r = this.renderer, s = this.shared, w = Math.max(2, this.size.x >> 1), h = Math.max(2, this.size.y >> 1), y = this.man.FF * IN, seen = this.mirrorOn && this.camera.position.y > y;
    if (!seen) { s.uMir.value.w = 0; return; }
    if (!this.mirRT) { this.mirRT = new WebGLRenderTarget(w, h, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, depthBuffer: true }); this.mirCam = new PerspectiveCamera(); this.mirCam.matrixAutoUpdate = this.mirCam.matrixWorldAutoUpdate = false; s.tMirror.value = this.mirRT.texture; }
    if (this.mirRT.width !== w || this.mirRT.height !== h) this.mirRT.setSize(w, h);
    const c = this.mirCam, m = this.camera, F = new Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1); m.updateMatrixWorld(); c.matrixWorld.multiplyMatrices(F, m.matrixWorld); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.makeScale(-1, 1, 1).multiply(m.projectionMatrix); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    /* nothing below the floor: the near side of the view is laid along it */
    const P = c.projectionMatrix, n = new Vector4(0, 1, 0, -(y + 0.004)).applyMatrix4(new Matrix4().copy(c.matrixWorld).transpose()), k = n.clone().applyMatrix4(new Matrix4().copy(c.projectionMatrixInverse).transpose()), q = new Vector4(Math.sign(k.x), Math.sign(k.y), 1, 1).applyMatrix4(c.projectionMatrixInverse), e = P.elements; n.multiplyScalar(2 / n.dot(q)); e[2] = n.x - e[3]; e[6] = n.y - e[7]; e[10] = n.z - e[11]; e[14] = n.w - e[15];
    /* nor the outside of the house, which would show under the foot of a wall */
    const hid = []; for (const o of [...this.floorMeshes, ...this.outer, ...this.helpers]) if (o.visible) { o.visible = false; hid.push(o); } s.uOut.value = 0; const g = this.gain.ext.value; this.gain.ext.value = Math.min(1, g * Math.pow(LOOK.extMirror, this.dayT)); s.uMir.value.w = 0; r.setRenderTarget(this.mirRT); r.setClearColor(0, 0); r.clear(); r.render(this.scene, c); r.setRenderTarget(null); r.setClearColor(0x0b0c0d, 1);
    for (const o of hid) o.visible = true; s.uOut.value = 1; this.gain.ext.value = g; s.uMir.value.set(1 / this.size.x, 1 / this.size.y, m.projectionMatrix.elements[5] * 0.5, 1);
  }

  /* ---------------------------------------------------------------- doors */
  doorColliders(openOnly) { const out = []; for (const n in this.doors) { const d = this.doors[n]; for (const c of d.target < 0.5 ? d.colBuilt : d.colAlt) out.push({ c, door: d, closed: this.isClosed(d) }); } return openOnly ? out.filter((o) => !o.closed) : out; }
  isClosed(d) { return (d.def.built === 'closed') === d.target < 0.5; } toggleDoor(d) { d.target = d.target < 0.5 ? 1 : 0; } setDoorOpen(d, open) { if (this.isClosed(d) === open) this.toggleDoor(d); }
  updateDoors(dt) {
    let moved = false;
    for (const n in this.doors) { const d = this.doors[n]; if (d.t === d.target && d.applied) continue; const k = 1 / (d.def.type === 'hinge' ? 1 : 1.2); d.t = d.t < d.target ? Math.min(d.target, d.t + dt * k) : Math.max(d.target, d.t - dt * k); const e = d.t * d.t * (3 - 2 * d.t); if (d.def.type === 'hinge') d.group.rotation.y = d.def.angle * e; else d.group.position.copy(d.slide).multiplyScalar(e); d.uT.value = e; d.applied = true; moved = true; this.mirrorDirty = true; if (d.t === d.target) { this.queueProbes([d.def.zone, ...(d.name === 'door2' ? ['bath'] : d.name === 'door3' ? ['liv'] : [])]); this.sunDirty = true; } }
    return moved;
  }
  /* what is under a point of the screen (-1..1): a door, or a spot on the floor */
  pick(x, y) {
    this.ray.setFromCamera(new Vector2(x, y), this.camera); let hit = null; const o = this.ray.ray.origin, d = this.ray.ray.direction, fy = this.man.FF * IN;
    for (const n in this.doors) { const door = this.doors[n], h = this._rayDoor(door); if (h && (!hit || h.distance < hit.dist)) hit = { type: 'door', door, dist: h.distance, point: h.point }; }
    if (d.y < -1e-4) { const t = (fy - o.y) / d.y, p = o.clone().addScaledVector(d, t); if (!hit || t < hit.dist - 0.05) return { type: 'floor', x: p.x / IN, y: -p.z / IN, dist: t, door: hit }; } return hit;
  }
  _rayDoor(door) {                                          /* the door's leaf as a box, in its own frame */
    const c = door.colBuilt[0]; if (!c) return null; const g = door.group; g.updateMatrixWorld(); const inv = new Matrix4().copy(g.matrixWorld).invert(), r = this.ray.ray.clone().applyMatrix4(inv), FF = this.man.FF, a = xyz(c[0], c[3], FF).sub(door.pivot), b = xyz(c[1], c[2], FF + 81).sub(door.pivot), p = r.intersectBox(new Box3(a.clone().min(b), a.clone().max(b)), V(0, 0, 0)); if (!p) return null; p.applyMatrix4(g.matrixWorld); return { point: p, distance: p.distanceTo(this.ray.ray.origin) };
  }

  /* ---------------------------------------------------------------- frames */
  resize(w, h, dpr) { const r = this.renderer; r.setPixelRatio(dpr); r.setSize(w, h, false); this.size = r.getDrawingBufferSize(new Vector2()); const a = w / h; this.camera.aspect = a; this.camera.fov = clamp((2 * Math.atan(Math.tan(92 * Math.PI / 360) / a) * 180) / Math.PI, 50, 78); this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); for (const t of [this.stRT, this.sumRT]) if (t) t.setSize(this.size.x, this.size.y); this.mirrorDirty = true; this.restart(); }
  setPose(x, y, z, yaw, pitch) { const c = this.camera, p = xyz(x, y, z); if (!p.equals(c.position) || c.rotation.x !== pitch || c.rotation.y !== yaw - Math.PI / 2) { c.position.copy(p); c.rotation.set(pitch, yaw - Math.PI / 2, 0, 'YXZ'); this.mirrorDirty = true; this.restart(); } }
  restart() { this.n = 0; }
  render(cam) {
    const r = this.renderer, c = cam || this.camera; r.info.reset(); if (this.sunDirty) this._drawSun(); if (!cam && (this.mirrorDirty || !this.mirRT)) { this._drawMirror(); this.mirrorDirty = false; }
    this.camera.clearViewOffset(); this.shared.uOut.value = 1; this.shared.uSeed.value = 0; r.setRenderTarget(null); r.autoClear = true; r.render(this.scene, c); this._overlay(c); this.n = 0;
  }
  _overlay(c) { if (!this.over.children.some((o) => o.visible)) return; const r = this.renderer; r.autoClear = false; r.render(this.over, c); r.autoClear = true; }
  _still() {
    this.addQ = quad('uniform sampler2D t; varying vec2 vU; void main(){ gl_FragColor = vec4( texture2D( t, vU ).rgb, 1.0 ); }', { t: { value: null } }, { blending: CustomBlending, blendEquation: AddEquation, blendSrc: ConstantAlphaFactor, blendDst: OneMinusConstantAlphaFactor, transparent: true });
    this.outQ = quad('uniform sampler2D t; uniform float s; varying vec2 vU; void main(){ vec3 c = pow( max( texture2D( t, vU ).rgb, vec3( 0.0 ) ), vec3( 1.0 / 2.2 ) ); float n = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ); gl_FragColor = vec4( c + ( n - 0.5 ) / 255.0, 1.0 ); }', { t: { value: null }, s: { value: 0 } }, { blending: NoBlending });
    this.quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  get resting() { return this.n >= STILL; }
  /* one more of the sixteen; the picture on the screen changes from the fourth on */
  refine() {
    if (!this.half || this.n >= STILL) return false; const r = this.renderer; r.info.reset(); const W = this.size.x, H = this.size.y, s = this.shared;
    if (!this.stRT) { const o = { type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter }; this.stRT = new WebGLRenderTarget(W, H, { ...o, depthBuffer: true }); this.sumRT = new WebGLRenderTarget(W, H, { ...o, depthBuffer: false }); }
    if (this.sunDirty) this._drawSun(); if (this.mirrorDirty) { this._drawMirror(); this.mirrorDirty = false; }
    const k = this.n++, hal = (i, b) => { let f = 1, v = 0; while (i > 0) { f /= b; v += f * (i % b); i = Math.floor(i / b); } return v; }; this.camera.setViewOffset(W, H, hal(k + 1, 2) - 0.5, hal(k + 1, 3) - 0.5, W, H); s.uOut.value = 2; s.uSeed.value = hal(k, 2);
    r.setRenderTarget(this.stRT); r.clear(); r.render(this.scene, this.camera); this.camera.clearViewOffset(); s.uOut.value = 1; s.uSeed.value = 0; this.addQ.mat.uniforms.t.value = this.stRT.texture; this.addQ.mat.blendAlpha = 1 / (k + 1); r.setRenderTarget(this.sumRT); r.autoClear = false; r.render(this.addQ, this.quadCam); r.autoClear = true; r.setRenderTarget(null); if (this.n >= 4) this.present(); return true;
  }
  present() { const r = this.renderer; this.outQ.mat.uniforms.t.value = this.sumRT.texture; r.render(this.outQ, this.quadCam); this._overlay(this.camera); }
}
