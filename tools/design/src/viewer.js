// The 3D view of the unit: the scene, its four paintable parts, and a camera that orbits the unit.
// The model data (design/unit.json) is the one-bedroom unit without a porch, with the BBQ-2 grill station and the
// CW-1 roof and windows, in a stand-in fenced yard. Units are metres; the door end faces -x, the grill side -z.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, Mesh, BufferGeometry, BufferAttribute,
  MeshStandardMaterial, MeshBasicMaterial, SphereGeometry, CircleGeometry, PlaneGeometry,
  DirectionalLight, PMREMGenerator, CanvasTexture, RepeatWrapping, SRGBColorSpace,
  NeutralToneMapping, PCFShadowMap, BackSide, DoubleSide, Vector3, Vector2, Raycaster, Plane
} from 'three';
import { PARTS } from './data.js';

const RAD = Math.PI / 180;
const TAU = Math.PI * 2;
export const CENTER = new Vector3(5.64, 1.3, -1.68);             // the middle of the unit: the camera orbits it
const HOUSE = { min: [-0.36, -0.32, -3.69], max: [11.63, 3.34, 0.53] };   // walls, roof overhang, A/C unit
const GRILL = { min: [2.44, -0.32, -5.18], max: [4.88, 2.41, -3.5] };     // the awning out over the grill station
const KEEP_OUT = 0.6;                                             // the camera stays this far off the unit
const TGT_MIN = new Vector3(-1.4, 0.2, -5.6), TGT_MAX = new Vector3(13, 3.4, 1.5);

// Named views: azimuth (180 = the door end, 270 = the grill side, 0 = the back end, 90 = the A/C side), elevation, and
// how much of the frame the unit fills. The camera distance is worked out for the canvas's own shape.
export const VIEWS = {
  front:  { az: 180, el: 3,  fill: 0.6 },
  corner: { az: 222, el: 11, fill: 0.84 },
  grill:  { az: 270, el: 7,  fill: 0.86 },
  back:   { az: 0,   el: 4,  fill: 0.6 },
  ac:     { az: 90,  el: 7,  fill: 0.86 },
  above:  { az: 212, el: 44, fill: 0.84 }
};

function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function buf(b64) { const bin = atob(b64), n = bin.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
const wrapPi = a => ((a % TAU) + TAU + Math.PI) % TAU - Math.PI;   // to -π..π
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// opts.coop: the viewer sits inside another page (the home's embed), so it shares the page's gestures. The scroll wheel
// zooms only once the model has been pressed (or with Ctrl or Cmd, or a trackpad pinch), else it scrolls the page; a
// one-finger drag turns the model around but never tilts it, so a vertical swipe stays the page's (touch-action: pan-y).
export function createViewer(canvas, D, hooks, opts) {
  hooks = hooks || {}; opts = opts || {};
  const coop = !!opts.coop; let engaged = false;
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;      // keeps the hue and saturation of the paint colors, only rolls off highlights
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const GRADE = D.grade;
  const scene = new Scene();
  scene.fog = new Fog(new Color('#dfe9f2'), 90, 330);
  const cam = new PerspectiveCamera(35, 1, 0.1, 2400);
  const probe = new PerspectiveCamera(35, 1, 0.1, 2400);   // for framing sums

  // ------------------------------------------------------------ sky, light, surroundings
  function dome(radius, stops, below) {
    const g = new SphereGeometry(radius, 40, 24), pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    const cs = stops.map(s => [s[0], new Color(s[1])]), cb = new Color(below), c = new Color();
    for (let i = 0; i < pos.count; i++) {
      const t = pos.getY(i) / radius;
      if (t <= 0) c.copy(cb).lerp(cs[0][1], Math.max(0, 1 + t * 12));
      else { let k = 0; while (k < cs.length - 2 && t > cs[k + 1][0]) k++; const a = cs[k], b = cs[k + 1]; c.copy(a[1]).lerp(b[1], Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])))); }
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new BufferAttribute(col, 3));
    return new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false, toneMapped: false }));
  }
  const sky = dome(900, [[0, '#dfe9f2'], [0.14, '#b4cfea'], [0.6, '#5d8fd0'], [1, '#4f84c9']], '#dfe9f2');
  sky.position.copy(CENTER); sky.renderOrder = -1; scene.add(sky);
  const envScene = new Scene(); envScene.add(dome(50, [[0, '#f3f5f6'], [0.25, '#dbe4ec'], [1, '#bccbd9']], '#6f775f'));
  function makeEnvironment() {
    const old = scene.environment, pm = new PMREMGenerator(renderer);
    scene.environment = pm.fromScene(envScene, 0.03).texture; pm.dispose();
    if (old) old.dispose();
  }
  makeEnvironment();
  // a phone can drop the GPU context (a tab in the background, a GPU restart). three.js restores the context, but the
  // environment light was drawn into a texture that is gone, and a still scene would not draw again by itself.
  canvas.addEventListener('webglcontextrestored', () => { makeEnvironment(); dirty = true; });
  const sun = new DirectionalLight(new Color(1, 0.975, 0.94), 2.45);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -13; sc.right = 13; sc.top = 13; sc.bottom = -13; sc.near = 2; sc.far = 90; sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  sun.target.position.copy(CENTER); scene.add(sun); scene.add(sun.target);

  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  function woodTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), r = rnd(7);
    x.fillStyle = D.wood[0]; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 420; i++) {
      const px = r() * 512, w = 0.6 + r() * 3.2, dark = r() < 0.55;
      x.strokeStyle = dark ? D.wood[1] : D.wood[2]; x.globalAlpha = 0.10 + r() * 0.34; x.lineWidth = w;
      const amp = r() * 5, ph = r() * 6.28, f = 1 + Math.floor(r() * 2);
      x.beginPath();
      for (let y = 0; y <= 512; y += 16) { const xx = px + Math.sin(ph + y / 512 * TAU * f) * amp; if (y === 0) x.moveTo(xx, y); else x.lineTo(xx, y); }
      x.stroke();
    }
    x.globalAlpha = 1;
    const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = aniso;
    return t;
  }
  function lawnTexture() {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), r = rnd(3);
    x.fillStyle = '#5b8232'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 46; i++) {
      const px = r() * S, py = r() * S, rad = 40 + r() * 90, tone = r() < 0.5 ? '79,116,42' : '103,146,58', al = 0.10 + r() * 0.14;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const g = x.createRadialGradient(px + a * S, py + b * S, 0, px + a * S, py + b * S, rad);
        g.addColorStop(0, 'rgba(' + tone + ',' + al + ')'); g.addColorStop(1, 'rgba(' + tone + ',0)');
        x.fillStyle = g; x.fillRect(px + a * S - rad, py + b * S - rad, rad * 2, rad * 2);
      }
    }
    const tones = ['#557e2b', '#6a9537', '#4f7628', '#74a03f', '#5a8530'];
    for (let i = 0; i < 16000; i++) { x.fillStyle = tones[Math.floor(r() * tones.length)]; x.globalAlpha = 0.14 + r() * 0.26; x.fillRect(r() * S, r() * S, 1 + r() * 1.6, 1.5 + r() * 3); }
    x.globalAlpha = 1;
    const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(72, 72); t.colorSpace = SRGBColorSpace; t.anisotropy = aniso;
    return t;
  }
  const woodTex = woodTexture();

  // ------------------------------------------------------------ materials: one per name; the yard's four sides get their own so they can fade
  const MATS = {};
  const SIDES = { W: { a: 1, mats: [], objs: [] }, E: { a: 1, mats: [], objs: [] }, A: { a: 1, mats: [], objs: [] }, B: { a: 1, mats: [], objs: [] } };
  function material(name, tag) {
    const key = tag ? name + '@' + tag : name;
    if (MATS[key]) return MATS[key];
    const d = D.mats[name] || ['#b0b0b0', 0.5, 0];
    const m = new MeshStandardMaterial({ color: new Color(d[0]), roughness: d[1], metalness: d[2] });
    if (name === 'BLDG_wood_v' || name === 'BLDG_wood_h') { m.color.set(0xffffff); m.map = woodTex; m.roughness = 0.74; m.metalness = 0; }
    if (name === 'BLDG_glow') { m.emissive = new Color('#fff1cf'); m.emissiveIntensity = 0.9; }
    if (name === 'BLDG_roof') { m.roughness = 0.46; m.metalness = 0; }          // factory paint finish: a coating, not bare metal
    if (name === 'BLDG_glass') m.envMapIntensity = 1.5;
    if (name === 'ENV_palm_leaf' || name === 'ENV_agave' || name.indexOf('ENV_succulent') === 0) m.side = DoubleSide;
    if (name.indexOf('ENV_') === 0) m.envMapIntensity = 0.75;
    if (tag) SIDES[tag].mats.push(m);
    MATS[key] = m;
    return m;
  }

  // ------------------------------------------------------------ geometry
  // boxes: 6 floats each (xmin, ymin, zmin, xmax, ymax, zmax). wood = 'v' (grain up the board) or 'h' (grain along it).
  const FACES = [
    [1, 0, 0, [1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 1]], [-1, 0, 0, [0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0]],
    [0, 1, 0, [0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 0]], [0, -1, 0, [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1]],
    [0, 0, 1, [0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1]], [0, 0, -1, [1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0]]
  ];
  function boxGeometry(arr, list, wood) {
    const n = list.length, P = new Float32Array(n * 72), N = new Float32Array(n * 72), U = wood ? new Float32Array(n * 48) : null;
    const I = n * 24 > 65535 ? new Uint32Array(n * 36) : new Uint16Array(n * 36), r = rnd(11);
    for (let b = 0; b < n; b++) {
      const o = list[b] * 6, mn = [arr[o], arr[o + 1], arr[o + 2]], mx = [arr[o + 3], arr[o + 4], arr[o + 5]], off = r();
      const grain = wood === 'v' ? 1 : (mx[0] - mn[0] >= mx[2] - mn[2] ? 0 : 2);
      for (let f = 0; f < 6; f++) {
        const F = FACES[f], na = F[0] ? 0 : (F[1] ? 1 : 2);
        for (let v = 0; v < 4; v++) {
          const k = (b * 24 + f * 4 + v) * 3, p = [F[3][v * 3] ? mx[0] : mn[0], F[3][v * 3 + 1] ? mx[1] : mn[1], F[3][v * 3 + 2] ? mx[2] : mn[2]];
          P[k] = p[0]; P[k + 1] = p[1]; P[k + 2] = p[2]; N[k] = F[0]; N[k + 1] = F[1]; N[k + 2] = F[2];
          if (U) {
            const u2 = (b * 24 + f * 4 + v) * 2, cross = [0, 1, 2].filter(a => a !== na && a !== grain);
            if (na === grain) { U[u2] = p[cross[0]] / 0.9 + off; U[u2 + 1] = p[cross[1]] / 0.9; }
            else { U[u2] = p[cross[0]] / 0.9 + off; U[u2 + 1] = p[grain] / 3.0; }
          }
        }
        const i0 = b * 36 + f * 6, v0 = b * 24 + f * 4;
        I[i0] = v0; I[i0 + 1] = v0 + 1; I[i0 + 2] = v0 + 2; I[i0 + 3] = v0; I[i0 + 4] = v0 + 2; I[i0 + 5] = v0 + 3;
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('normal', new BufferAttribute(N, 3));
    if (U) g.setAttribute('uv', new BufferAttribute(U, 2));
    g.setIndex(new BufferAttribute(I, 1));
    return g;
  }
  const solid = name => name.indexOf('BLDG_') === 0 || name.indexOf('BBQ_') === 0;
  function shadowRole(name) {
    if (solid(name)) return [true, true];
    if (name === 'ENV_wood' || name === 'ENV_gravel' || name === 'ENV_agave' || name === 'ENV_rock' || name.indexOf('ENV_succulent') === 0) return [true, true];
    return [false, false];
  }
  const pickables = [];
  function add(geo, name, tag) {
    const m = new Mesh(geo, material(name, tag)), s = shadowRole(name);
    m.castShadow = s[0]; m.receiveShadow = s[1];
    m.userData.mat = name;
    if (tag) SIDES[tag].objs.push(m);
    if (solid(name)) pickables.push(m);
    scene.add(m);
    return m;
  }
  const LOT = D.lot;
  Object.keys(D.boxes).forEach(name => {
    const arr = new Float32Array(buf(D.boxes[name].f32)), n = D.boxes[name].n;
    if (name === 'ENV_fence') {
      const bySide = { W: [], E: [], A: [], B: [] };
      for (let i = 0; i < n; i++) {
        const cx = (arr[i * 6] + arr[i * 6 + 3]) / 2, cz = (arr[i * 6 + 2] + arr[i * 6 + 5]) / 2;
        const d = { W: Math.abs(cx - LOT.xW), E: Math.abs(LOT.xE - cx), A: Math.abs(LOT.zA - cz), B: Math.abs(cz - LOT.zB) };
        let best = 'W'; for (const k in d) if (d[k] < d[best]) best = k;
        bySide[best].push(i);
      }
      Object.keys(bySide).forEach(t => { if (bySide[t].length) add(boxGeometry(arr, bySide[t], null), name, t); });
      return;
    }
    const all = []; for (let i = 0; i < n; i++) all.push(i);
    add(boxGeometry(arr, all, name === 'BLDG_wood_v' ? 'v' : name === 'BLDG_wood_h' ? 'h' : null), name, null);
  });
  D.meshes.forEach(ms => {
    const q = new Uint16Array(buf(ms.pos)), P = new Float32Array(ms.nv * 3);
    for (let i = 0; i < ms.nv; i++) for (let a = 0; a < 3; a++) P[i * 3 + a] = ms.min[a] + q[i * 3 + a] * ms.sc[a];
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(P, 3));
    g.setAttribute('normal', new BufferAttribute(new Int8Array(buf(ms.nrm)), 3, true));
    g.setIndex(new BufferAttribute(ms.i32 ? new Uint32Array(buf(ms.idx)) : new Uint16Array(buf(ms.idx)), 1));
    const parts = ms.mat.split('@');
    add(g, parts[0], parts[1] || null);
  });
  // the lawn
  const ground = (() => {
    const g = new CircleGeometry(420, 72); g.rotateX(-Math.PI / 2);
    const m = new Mesh(g, new MeshStandardMaterial({ color: 0xffffff, map: lawnTexture(), roughness: 1, metalness: 0, envMapIntensity: 0.75 }));
    m.position.set(CENTER.x, GRADE, CENTER.z); m.receiveShadow = true; scene.add(m);
    return m;
  })();
  // soft contact shade under the unit and the grill pad, so it sits on the grass from every side the sun is not on
  (() => {
    const X0 = -2.6, X1 = 13.9, Z0 = -7.4, Z1 = 2.7, S = 256, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), u = v => (v - X0) / (X1 - X0) * S, w = v => (v - Z0) / (Z1 - Z0) * S;
    const rects = [[-0.2, -3.56, 11.47, 0.2], [2.44, -4.9, 4.88, -3.53]];
    for (let k = 14; k >= 0; k--) {
      const grow = k * 0.11;
      x.fillStyle = 'rgba(0,0,0,' + (0.075 * (1 - k / 15)).toFixed(3) + ')';
      rects.forEach(r => { x.beginPath(); x.roundRect ? x.roundRect(u(r[0] - grow), w(r[1] - grow), u(r[2] + grow) - u(r[0] - grow), w(r[3] + grow) - w(r[1] - grow), grow * 12) : x.rect(u(r[0] - grow), w(r[1] - grow), u(r[2] + grow) - u(r[0] - grow), w(r[3] + grow) - w(r[1] - grow)); x.fill(); });
    }
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
    const g = new PlaneGeometry(X1 - X0, Z1 - Z0); g.rotateX(-Math.PI / 2);
    const m = new Mesh(g, new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.position.set((X0 + X1) / 2, GRADE + 0.004, (Z0 + Z1) / 2); m.renderOrder = 1; scene.add(m);
  })();
  // a far hedge line, so the yard does not sit in an empty field
  (() => {
    const seg = 720, R = 75, P = new Float32Array((seg + 1) * 6), C = new Float32Array((seg + 1) * 6), I = [], r = rnd(5);
    const haze = new Color('#dfe9f2'), lo = new Color('#2c4724').lerp(haze, 0.12), hi = new Color('#3f632e').lerp(haze, 0.18), ph = [r() * 6.3, r() * 6.3, r() * 6.3];
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * TAU, x = CENTER.x + R * Math.cos(a), z = CENTER.z + R * Math.sin(a);
      const h = 4.6 + 0.4 * Math.sin(a * 7 + ph[0]) + 0.3 * Math.abs(Math.sin(a * 19 + ph[1])) + 0.15 * Math.sin(a * 43 + ph[2]);
      P.set([x, GRADE - 0.5, z, x, GRADE + h, z], i * 6); C.set([lo.r, lo.g, lo.b, hi.r, hi.g, hi.b], i * 6);
      if (i < seg) { const k = i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('color', new BufferAttribute(C, 3)); g.setIndex(I);
    scene.add(new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })));
  })();

  // ------------------------------------------------------------ the four parts: color glides and a highlight pulse
  const ACCENT = new Color('#F2D479');
  const partMats = {}, anims = {}, pulses = {};
  PARTS.forEach(p => { partMats[p.id] = p.mats.map(n => MATS[n]).filter(Boolean); });
  const matToPart = {};
  PARTS.forEach(p => p.mats.forEach(n => { matToPart[n] = p.id; }));
  function setColor(partId, hex, dur) {
    const to = new Color(hex), ms = partMats[partId]; if (!ms || !ms.length) return;
    if (!dur || reduceMotion) { ms.forEach(m => m.color.copy(to)); delete anims[partId]; dirty = true; return; }
    anims[partId] = { from: ms[0].color.clone(), to, t: 0, dur };
    dirty = true;
  }
  function pulse(partId) { if (partMats[partId]) { pulses[partId] = 0; dirty = true; } }

  // ------------------------------------------------------------ camera: orbit about a target that zooms toward what is under the pointer
  const cur = { az: VIEWS.front.az * RAD, el: VIEWS.front.el * RAD, r: 20 }, goal = { az: cur.az, el: cur.el, r: 20 };
  const tgt = CENTER.clone(), tgtGoal = CENTER.clone();
  let tween = null, vAz = 0, vEl = 0, dragging = false, viewName = 'front', viewScale = 1, fitScale = 1, lastUser = 0;

  const corners = [];
  [HOUSE, GRILL].forEach(b => { for (let i = 0; i < 8; i++) corners.push(new Vector3(i & 1 ? b.max[0] : b.min[0], i & 2 ? b.max[1] : b.min[1], i & 4 ? b.max[2] : b.min[2])); });
  const keepOut = [HOUSE, GRILL].map(b => ({ min: b.min.map(v => v - KEEP_OUT), max: b.max.map(v => v + KEEP_OUT) }));
  keepOut.forEach(b => { b.min[1] = -50; });
  const tmp = new Vector3(), tmp2 = new Vector3();
  function placeCam(c, az, el, r, target) {
    const ce = Math.cos(el);
    c.position.set(target.x + r * ce * Math.cos(az), target.y + r * Math.sin(el), target.z + r * ce * Math.sin(az));
    c.lookAt(target);
  }
  function extent(az, el, r, target) {
    placeCam(probe, az, el, r, target); probe.updateMatrixWorld(); probe.matrixWorldInverse.copy(probe.matrixWorld).invert();
    let m = 0;
    for (const p of corners) {
      tmp.copy(p).applyMatrix4(probe.matrixWorldInverse); if (tmp.z > -0.05) return Infinity;
      tmp.copy(p).project(probe); m = Math.max(m, Math.abs(tmp.x), Math.abs(tmp.y));
    }
    return m;
  }
  // the straight-on views leave room around the unit on a wide canvas; a tall or square one (a phone) frames it closer
  function fillFor(f) { const k = Math.min(0.5, Math.max(0, (1.3 - cam.aspect) / 0.8)); return f < 0.7 ? f + (0.78 - f) * k * 2 : f; }
  function fitR(az, el, fill, target) {
    fill = fillFor(fill);
    probe.aspect = cam.aspect; probe.fov = cam.fov; probe.updateProjectionMatrix();
    let lo = 1, hi = 400;
    for (let i = 0; i < 26; i++) { const mid = (lo + hi) / 2; if (extent(az, el, mid, target || CENTER) > fill) lo = mid; else hi = mid; }
    return hi;
  }
  let R_FAR = 60;
  // the distance along the view direction at which the camera is clear of the unit
  function clearR(target, az, el, r) {
    const ce = Math.cos(el), d = [ce * Math.cos(az), Math.sin(el), ce * Math.sin(az)], o = [target.x, target.y, target.z];
    for (let pass = 0; pass < 2; pass++) {
      for (const b of keepOut) {
        let t0 = -Infinity, t1 = Infinity;
        for (let a = 0; a < 3; a++) {
          if (Math.abs(d[a]) < 1e-9) { if (o[a] < b.min[a] || o[a] > b.max[a]) { t0 = Infinity; break; } continue; }
          let ta = (b.min[a] - o[a]) / d[a], tb = (b.max[a] - o[a]) / d[a]; if (ta > tb) { const s = ta; ta = tb; tb = s; }
          t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
        }
        if (t0 <= t1 && r >= t0 && r <= t1) r = t1 + 0.05;
      }
    }
    return r;
  }
  function clampGoal() {
    tgtGoal.clamp(TGT_MIN, TGT_MAX);
    const camFloor = GRADE + 0.45;
    goal.r = Math.min(R_FAR, Math.max(1.2, goal.r));
    goal.el = Math.min(85 * RAD, Math.max(-12 * RAD, goal.el));
    const sinMin = (camFloor - tgtGoal.y) / goal.r;
    if (sinMin > -1) goal.el = Math.max(goal.el, Math.asin(Math.min(0.99, sinMin)));
    goal.r = Math.min(R_FAR * 1.05, clearR(tgtGoal, goal.az, goal.el, goal.r));
  }
  function userMoved() {
    lastUser = performance.now();
    if (tween) tween = null;
    if (viewName) { viewName = null; if (hooks.onView) hooks.onView(null); }
    if (hooks.onInteract) hooks.onInteract();
  }
  function goView(name, opts) {
    opts = opts || {};
    const v = typeof name === 'string' ? VIEWS[name] : name; if (!v) return;
    const az = v.az * RAD, el = v.el * RAD, r = fitR(az, el, v.fill) * (opts.rScale || 1);
    const to = { az: cur.az + wrapPi(az - cur.az), el, r, tgt: CENTER.clone() };
    vAz = vEl = 0;
    viewName = typeof name === 'string' ? name : null; viewScale = opts.rScale || 1;
    if (hooks.onView) hooks.onView(viewName);
    const dur = opts.duration != null ? opts.duration : 0.95;
    if (reduceMotion || dur <= 0) {
      goal.az = cur.az = to.az; goal.el = cur.el = to.el; goal.r = cur.r = to.r; tgtGoal.copy(to.tgt); tgt.copy(to.tgt); tween = null; dirty = true; return;
    }
    tween = { t: 0, dur, from: { az: cur.az, el: cur.el, r: cur.r, tgt: tgt.clone() }, to, view: v, rScale: opts.rScale || 1 };
  }
  function setPose(p) {   // jump, no glide (the intro's start)
    cur.az = goal.az = p.az * RAD; cur.el = goal.el = p.el * RAD; cur.r = goal.r = p.r; tgt.copy(CENTER); tgtGoal.copy(CENTER); dirty = true;
  }

  // what is under a point of the canvas
  const ray = new Raycaster(), ndc = new Vector2(), groundPlane = new Plane(new Vector3(0, 1, 0), -GRADE);
  function setNdc(cx, cy) {
    const rc = canvas.getBoundingClientRect();
    ndc.set(((cx - rc.left) / rc.width) * 2 - 1, -((cy - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
  }
  function pick(cx, cy) {
    setNdc(cx, cy);
    const hits = ray.intersectObjects(pickables, false);
    if (!hits.length) return null;
    const h = hits[0], mat = h.object.userData.mat;
    return { mat, part: matToPart[mat] || null, point: h.point.clone() };
  }
  function pointAt(cx, cy) {
    const h = pick(cx, cy); if (h) return h.point;
    const p = new Vector3(); if (ray.ray.intersectPlane(groundPlane, p) && p.distanceTo(CENTER) < 40) return p;
    return null;
  }
  // zoom by f about the point under (cx, cy): the point stays put on the screen while zooming in; zooming out drifts back to the middle
  function zoomAt(f, cx, cy) {
    userMoved();
    const before = goal.r, wanted = Math.min(R_FAR, Math.max(1.2, before * f)), k = wanted / before;
    if (k < 1 && cx != null) {
      const p = pointAt(cx, cy);
      if (p) tgtGoal.sub(p).multiplyScalar(k).add(p);
    } else if (k > 1) {
      tgtGoal.lerp(CENTER, Math.min(1, (k - 1) * 2.4));
    }
    goal.r = wanted; clampGoal(); dirty = true;
  }
  function flyTo(cx, cy) {
    const p = pointAt(cx, cy), was = viewName; userMoved();
    if (!p) { goView(was || 'corner'); return; }      // the sky: back to the whole unit
    const to = { az: cur.az, el: cur.el, r: Math.max(3, cur.r * 0.42), tgt: p.clamp(TGT_MIN, TGT_MAX) };
    if (reduceMotion) { goal.r = cur.r = to.r; tgtGoal.copy(to.tgt); tgt.copy(to.tgt); clampGoal(); cur.r = goal.r; dirty = true; return; }
    tween = { t: 0, dur: 0.8, from: { az: cur.az, el: cur.el, r: cur.r, tgt: tgt.clone() }, to };
  }

  // ------------------------------------------------------------ input
  const ptrs = new Map();
  let down = null, pinchD = 0, lastTap = null, samples = [];
  const ROT = 0.0062;
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button > 0 && e.pointerType === 'mouse') return;
    try { canvas.setPointerCapture(e.pointerId); } catch (er) { /* the browser refused: drags still work inside the canvas */ }
    if (e.pointerType === 'mouse') engaged = true;   // a finger's tap must not make a later trackpad scroll zoom
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) { down = { x: e.clientX, y: e.clientY, t: performance.now(), type: e.pointerType, moved: false }; samples = []; }
    else { down && (down.moved = true); pinchD = 0; }
    vAz = vEl = 0; tween = null;
    if (hooks.onHover) hooks.onHover(null);
  });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') { hoverAt = { x: e.clientX, y: e.clientY }; hoverDirty = true; } return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1) {
      if (down && !down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4) return;
      if (down && !down.moved) { down.moved = true; dragging = true; canvas.classList.add('is-dragging'); }
      userMoved();
      const tilt = coop && down && down.type === 'touch' ? 0 : dy * ROT * 0.8;
      goal.az += dx * ROT; goal.el += tilt;
      // turning recentres a zoomed-in view on the unit, so the camera circles the unit and not a far corner of it
      const off = tgtGoal.distanceTo(CENTER); if (off > 0.01) tgtGoal.lerp(CENTER, Math.min(1, (Math.abs(dx) + Math.abs(dy)) * 0.0035));
      const now = performance.now(); samples.push({ t: now, az: dx * ROT, el: tilt }); while (samples.length && now - samples[0].t > 90) samples.shift();
      clampGoal(); dirty = true;
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], dist = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (pinchD) zoomAt(pinchD / dist, mx, my);
      pinchD = dist; dragging = true;
    }
  });
  function up(e) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (ptrs.size === 0) {
      dragging = false; canvas.classList.remove('is-dragging');
      const now = performance.now();
      if (down && down.moved) {
        while (samples.length && now - samples[0].t > 90) samples.shift();
        if (samples.length > 1 && !reduceMotion) {
          const span = Math.max(16, now - samples[0].t) / 1000; let sa = 0, se = 0; samples.forEach(s => { sa += s.az; se += s.el; });
          vAz = Math.max(-6, Math.min(6, sa / span)); vEl = Math.max(-4, Math.min(4, se / span));
        }
      } else if (down && now - down.t < 500 && e.type === 'pointerup') {
        const touch = down.type !== 'mouse';
        if (touch && lastTap && now - lastTap.t < 320 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) { flyTo(e.clientX, e.clientY); lastTap = null; }
        else {
          lastTap = { t: now, x: e.clientX, y: e.clientY };
          const h = pick(e.clientX, e.clientY);
          if (hooks.onClick) hooks.onClick(h, e.clientX, e.clientY, touch);
        }
      }
      down = null;
    } else pinchD = 0;
  }
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !ptrs.size) { engaged = false; hoverAt = null; if (hooks.onHover) hooks.onHover(null); } });
  canvas.addEventListener('dblclick', e => { e.preventDefault(); flyTo(e.clientX, e.clientY); });
  canvas.addEventListener('wheel', e => {
    if (coop && !engaged && !e.ctrlKey && !e.metaKey) { if (hooks.onWheelIgnored) hooks.onWheelIgnored(); return; }   // the page scrolls
    e.preventDefault();
    let dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    dy = Math.max(-240, Math.min(240, dy));
    zoomAt(Math.exp(dy * (e.ctrlKey ? 0.011 : 0.0014)), e.clientX, e.clientY);
  }, { passive: false });
  canvas.addEventListener('keydown', e => {
    const k = e.key; let used = true;
    if (k === 'ArrowLeft') goal.az -= 12 * RAD; else if (k === 'ArrowRight') goal.az += 12 * RAD;
    else if (k === 'ArrowUp') goal.el += 6 * RAD; else if (k === 'ArrowDown') goal.el -= 6 * RAD;
    else if (k === '+' || k === '=') { zoomAt(0.85); return e.preventDefault(); }
    else if (k === '-' || k === '_') { zoomAt(1 / 0.85); return e.preventDefault(); }
    else if (k === 'Home' || k === '0') { goView('front'); return e.preventDefault(); }
    else used = false;
    if (used) { e.preventDefault(); userMoved(); clampGoal(); dirty = true; }
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  // hover: one pick a frame at most
  let hoverAt = null, hoverDirty = false, hoverKey = '';
  function doHover() {
    hoverDirty = false;
    if (!hoverAt || dragging || ptrs.size) return;
    const h = pick(hoverAt.x, hoverAt.y);
    const key = h ? h.mat : '';
    canvas.classList.toggle('is-part', !!(h && h.part));
    if (hooks.onHover) hooks.onHover(h, hoverAt.x, hoverAt.y);
    if (h && h.part && key !== hoverKey) pulse(h.part);
    hoverKey = key;
  }

  // ------------------------------------------------------------ is a part in view from where the camera is?
  function sees(partId, az, el, r) {
    const closeIn = r < fitR(az, el, 0.84) * 0.5 || tgt.distanceTo(CENTER) > 2.2;
    if (closeIn) return false;
    if (partId === 'door') return Math.cos(az - Math.PI) > 0.42 && el < 62 * RAD;
    if (partId === 'awning') return Math.cos(az - 1.5 * Math.PI) > 0.3 && el < 75 * RAD;
    if (partId === 'roof') return el > 16 * RAD;
    return el < 72 * RAD;
  }
  // after a pick, glide to a view that shows the part(s) unless the visitor is steering or can already see them
  function reveal(ids) {
    if (dragging || performance.now() - lastUser < 700) return;
    const az = cur.az, el = cur.el, r = cur.r;
    const seen = ids.filter(id => sees(id, az, el, r)).length;
    if (ids.length > 1 ? seen >= 3 : seen === 1) return;
    if (ids.length === 1 && ids[0] === 'roof') { goView({ az: az / RAD, el: 32, fill: 0.84 }); return; }
    goView('corner');
  }

  // ------------------------------------------------------------ the yard's near side clears away when the camera is outside its fence line
  function fadeSides(dt) {
    const p = cam.position, m = 1.4, want = { W: p.x > LOT.xW + m, E: p.x < LOT.xE - m, A: p.z < LOT.zA - m, B: p.z > LOT.zB + m };
    let moving = false;
    Object.keys(SIDES).forEach(t => {
      const s = SIDES[t], g = want[t] ? 1 : 0; if (s.a === g) return;
      s.a += (g > s.a ? 1 : -1) * Math.min(Math.abs(g - s.a), dt * 5); moving = true;
      const op = s.a, vis = op > 0.01, tr = op < 0.995;
      s.mats.forEach(m => { if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = op; });
      s.objs.forEach(o => { o.visible = vis; });
    });
    return moving;
  }

  // ------------------------------------------------------------ size and frame loop
  let W = 0, H = 0;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    if (w === W && h === H) return;
    W = w; H = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    const f = fitR(VIEWS.corner.az * RAD, VIEWS.corner.el * RAD, VIEWS.corner.fill);
    R_FAR = Math.min(90, f * 2.7);
    const k = fitScale !== 1 ? f / fitScale : 1;
    fitScale = f;
    // a phone turned on its side: the straight-on views frame differently on a wide canvas than on a tall one (fillFor),
    // so a named view is framed again, a glide is aimed at its view's new framing, and a free view keeps its ratio
    if (tween) {
      tween.from.r *= k;
      tween.to.r = tween.view ? fitR(tween.view.az * RAD, tween.view.el * RAD, tween.view.fill) * tween.rScale : tween.to.r * k;
      cur.r *= k; goal.r *= k;
    } else if (viewName && VIEWS[viewName]) {
      const v = VIEWS[viewName];
      cur.r = goal.r = fitR(v.az * RAD, v.el * RAD, v.fill) * viewScale;
    } else { cur.r *= k; goal.r *= k; }
    dirty = true;
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas); else window.addEventListener('resize', resize);

  let dirty = true, last = 0, first = true, running = true, wasMoving = false;
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (!W) resize();
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / tween.dur); const e = ease(tween.t), f = tween.from, t = tween.to;
      goal.az = f.az + (t.az - f.az) * e; goal.el = f.el + (t.el - f.el) * e;
      goal.r = Math.exp(Math.log(f.r) + (Math.log(t.r) - Math.log(f.r)) * e);
      tgtGoal.lerpVectors(f.tgt, t.tgt, e);
      if (tween.t >= 1) tween = null;
      clampGoal();
    } else if (!dragging && (Math.abs(vAz) > 0.002 || Math.abs(vEl) > 0.002)) {
      goal.az += vAz * dt; goal.el += vEl * dt; const d = Math.exp(-dt * 3.6); vAz *= d; vEl *= d; clampGoal();
    }
    const k = 1 - Math.exp(-dt * (dragging ? 24 : tween ? 16 : 9));
    const dAz = goal.az - cur.az, dEl = goal.el - cur.el, dR = Math.log(goal.r / cur.r);
    const moving = Math.abs(dAz) > 1e-5 || Math.abs(dEl) > 1e-5 || Math.abs(dR) > 1e-5 || tgt.distanceToSquared(tgtGoal) > 1e-9;
    if (moving) {
      cur.az += dAz * k; cur.el += dEl * k; cur.r = cur.r * Math.exp(dR * k); tgt.lerp(tgtGoal, k);
      dirty = true;
    } else if (wasMoving) { cur.az = goal.az; cur.el = goal.el; cur.r = goal.r; tgt.copy(tgtGoal); }
    wasMoving = moving;
    // colors and pulses
    for (const id in anims) {
      const a = anims[id]; a.t = Math.min(1, a.t + dt / a.dur); const e = ease(a.t);
      partMats[id].forEach(m => m.color.lerpColors(a.from, a.to, e));
      if (a.t >= 1) delete anims[id];
      dirty = true;
    }
    for (const id in pulses) {
      pulses[id] += dt / 0.75; const t = pulses[id], s = t >= 1 ? 0 : Math.sin(Math.PI * t) * 0.32;
      partMats[id].forEach(m => { m.emissive.copy(ACCENT); m.emissiveIntensity = s; });
      if (t >= 1) delete pulses[id];
      dirty = true;
    }
    if (dirty) {
      placeCam(cam, cur.az, cur.el, cur.r, tgt);
      cam.near = Math.min(0.5, Math.max(0.06, cur.r * 0.02)); cam.updateProjectionMatrix();
      const sa = cur.az + 42 * RAD, se = 50 * RAD;     // the light turns with the camera, like a turntable
      sun.position.set(CENTER.x + 40 * Math.cos(se) * Math.cos(sa), CENTER.y + 40 * Math.sin(se), CENTER.z + 40 * Math.cos(se) * Math.sin(sa));
    }
    if (fadeSides(dt)) dirty = true;
    if (hoverDirty) doHover();
    if (dirty) {
      dirty = false;
      renderer.render(scene, cam);
      if (first) { first = false; if (hooks.onFirstFrame) hooks.onFirstFrame(); }
    }
  }

  return {
    start(intro) {
      resize();
      if (intro && !reduceMotion) {
        const r = fitR(VIEWS.front.az * RAD, VIEWS.front.el * RAD, VIEWS.front.fill);
        setPose({ az: 203, el: 17, r: r * 1.55 });
        viewName = 'front';
        requestAnimationFrame(() => goView('front', { duration: 1.9 }));
      } else goView('front', { duration: 0 });
      requestAnimationFrame(frame);
    },
    setColor, pulse, goView, reveal,
    zoom(f) { const rc = canvas.getBoundingClientRect(); zoomAt(f, rc.left + rc.width / 2, rc.top + rc.height / 2); },
    view: () => viewName,
    pose: () => ({ az: ((cur.az / RAD) % 360 + 360) % 360, el: cur.el / RAD }),
    sees: id => sees(id, cur.az, cur.el, cur.r),
    // a picture of the view as it is now
    snapshot() {
      return new Promise(res => {
        placeCam(cam, cur.az, cur.el, cur.r, tgt); renderer.render(scene, cam);
        try { canvas.toBlob(b => res(b), 'image/png'); } catch (e) { res(null); }
      });
    },
    debug: { cur, goal, tgt, cam, fitR, renderer }
  };
}
