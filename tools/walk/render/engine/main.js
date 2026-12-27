/* Sidesuites 3D walkthrough: start-up, controls, the little plan and the electrical markers. Built by esbuild into
   walkthrough/app.js (see ../README.md); the rooms are drawn by world.js and walked by nav.js. */
import { Mesh, BufferGeometry, BufferAttribute, Group, Vector3, Color, MeshBasicMaterial, CanvasTexture, PerspectiveCamera, RingGeometry, CircleGeometry, AdditiveBlending } from 'three';
import { IN, xyz, clamp } from './util.js';
import { get, look, shell, picture, relief } from './load.js';
import { SHELL } from './surfaces.js';
import { World, LOOK } from './world.js';
import { Nav } from './nav.js';

const $ = (id) => document.getElementById(id), TEST = !!window.__WT_TEST, TEX = '../tex/';
const DEVICE = { duplex: (h) => ['Outlet', h], gfci: (h) => ['GFCI outlet', h], floor: () => ['Floor outlet', null], smoke: () => ['Smoke alarm', null], panel: () => ['Panel A', null], controller: (h) => ['Thermostat', h] };
const press = (b, on) => b.setAttribute('aria-pressed', on ? 'true' : 'false');

(async function start() {
  const canvas = $('view'), bar = $('loadbar'), coarse = matchMedia('(pointer: coarse)').matches; let man, shellPack, first, tex = {}, rel = {}, pics = {}, world;
  /* what the page was asked for, so that only that interior is fetched: the empty rooms, the owner's furniture, or a style */
  const q = new URLSearchParams(location.search), style = q.get('style'), asked = q.get('furnished') === '0' ? 'empty' : style && /^[a-z][a-z0-9-]{0,31}$/.test(style) && style !== 'sidesuites' ? style : 'default';
  let failed = false;
  try {
    let done = 0, all = 0; const step = (p) => { all++; return p.then((v) => { done++; if (!failed) bar.style.transform = `scaleX(${0.05 + 0.9 * done / all})`; return v; }); };      /* once something failed the bar stays: the page writes its progress over the message */
    const wants = new Set(), reliefs = new Set(); for (const k in SHELL) { if (SHELL[k].map) wants.add(SHELL[k].map); if (SHELL[k].tex) reliefs.add(SHELL[k].tex); }
    const soft = (p, name) => p.catch((e) => { console.warn('surface ' + name + ': ' + e.message); return null; });
    const jobs = [step(get('unit.json').then((r) => r.json()).then((m) => { man = m; })), step(shell('./').then((s) => { shellPack = s; })),
      look('./', asked, step).catch((e) => { if (asked === 'empty') throw e; console.warn('look ' + asked + ': ' + e.message); return look('./', 'empty', step); }).then((l) => { first = l; const m = l.mats || {}, more = new Set(Object.values(m).map((d) => d.tex).filter((t) => t && !reliefs.has(t))); return Promise.all([...more].map((t) => step(soft(relief(TEX + t + '-r.webp', 8), t)).then((v) => { if (v) rel[t] = v; }))); }),
      ...[...wants].map((n) => step(soft(picture(TEX + n + '.webp', true, 16), n)).then((v) => { if (v) tex[n] = v; })), ...[...reliefs].map((n) => step(soft(relief(TEX + n + '-r.webp', 8), n)).then((v) => { if (v) rel[n] = v; })),
      ...['front', 'front-plants', 'rear', 'rear-plants', 'leaves'].map((n) => step(soft(picture('../garden/' + n + '.webp', n !== 'leaves', 8), n)).then((v) => { if (v) pics[n] = v; })),
      ...['cooktop', 'devices'].map((n) => step(soft(picture(TEX + n + '.png', true, 16), n)).then((v) => { if (v) tex[n] = v; }))];
    await Promise.all(jobs);
  } catch (e) { failed = true; $('loadmsg').textContent = 'The model files did not load. Reload the page to try again.'; console.error(e); return; }
  const FF = man.FF; $('unit').textContent = man.title; $('sub').textContent = man.sub.replace(/ x /g, ' × ').replace(' - ', ' · '); await new Promise((r) => requestAnimationFrame(r));
  try { world = new World(canvas, man, shellPack, tex, rel, pics, coarse); world.showLook(first); } catch (e) { $('loadmsg').textContent = '3D graphics could not start in this browser. Try Chrome or Edge with hardware acceleration turned on.'; console.error(e); return; }

  /* other looks, fetched when asked for. The last few are kept (they are large); one asked for again after that comes
     back from the browser's own cache */
  const looks = new Map([[first.id, Promise.resolve(first)]]), KEEP = coarse ? 2 : 4;
  world.fetchLook = (id) => {
    let p = looks.get(id); looks.delete(id);
    if (!p) { p = look('./', id).then(async (l) => { await Promise.all([...new Set(Object.values(l.mats || {}).map((d) => d.tex).filter((t) => t && !rel[t]))].map((t) => relief(TEX + t + '-r.webp', 8).then((v) => { rel[t] = v; }, () => {}))); return l; }); p.catch(() => { if (looks.get(id) === p) looks.delete(id); }); }
    looks.set(id, p); for (const [k, v] of looks) { if (looks.size <= KEEP) break; if (k === id || (world.look && world.look.id === k)) continue; looks.delete(k); v.then((l) => { if (world.look !== l) world.dropLook(l); }, () => {}); }
    return p;
  };

  const nav = new Nav(man, world), keys = new Set(); let draws = 3, last = performance.now(), dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2), slow = 0, moved = false, electrical = false, tour = null, hover = null, dest = null, locked = false, eyeCam = null, wheel = 0, over = false; const vel = { f: 0, s: 0 }, stick = { x: 0, y: 0 };
  const invalidate = (n = 2) => { draws = Math.max(draws, n); };

  /* the ring that shows where a click will take you */
  const ring = new Group(), rm = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, toneMapped: false }), r1 = new Mesh(new RingGeometry(5.2 * IN, 6.4 * IN, 48), rm), r2 = new Mesh(new CircleGeometry(1.1 * IN, 20), rm);
  r1.rotation.x = r2.rotation.x = -Math.PI / 2; ring.add(r1, r2); ring.visible = false; world.over.add(ring);
  const showRing = (x, y) => { xyz(x, y, FF + 0.14, ring.position); ring.visible = true; };
  const size = () => { world.resize(Math.max(2, canvas.clientWidth), Math.max(2, canvas.clientHeight), dpr); invalidate(3); }; new ResizeObserver(size).observe(canvas); size();

  const rooms = $('rooms'); for (const z of man.zones) { const b = document.createElement('button'); b.type = 'button'; b.textContent = z.label; b.dataset.zone = z.name; b.addEventListener('click', () => { endTour(); visit(z); }); rooms.appendChild(b); }
  function walkTo(x, y, look, then) { const ok = nav.goTo(x, y, look, () => { dest = null; ring.visible = false; if (then) then(); }); if (ok && nav.path) { const p = nav.path[nav.path.length - 1]; dest = [p[0], p[1]]; showRing(p[0], p[1]); } else { dest = null; ring.visible = false; } invalidate(); return ok; }
  function visit(z, then) { const v = z.view; walkTo(v[0], v[1], [v[2], v[3]], then); }
  $('bDay').addEventListener('click', () => { const on = world.dayTarget < 0.5; world.setDay(on); press($('bDay'), on); invalidate(); });
  $('bLights').addEventListener('click', () => { const on = world.lightTarget < 0.5; world.setLights(on); press($('bLights'), on); invalidate(); });
  $('bElec').addEventListener('click', () => { electrical = !electrical; press($('bElec'), electrical); $('markers').hidden = !electrical; $('legend').hidden = !electrical; invalidate(); });
  $('bTour').addEventListener('click', () => { if (tour) endTour(); else startTour(); });
  $('bHelp').addEventListener('click', () => { const h = $('help'); h.hidden = !h.hidden; h.dataset.keep = h.hidden ? '' : '1'; press($('bHelp'), !h.hidden); });
  const full = $('bFull'); if (!document.fullscreenEnabled) full.hidden = true; full.addEventListener('click', () => { try { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch { /* not allowed here */ } });
  const bLook = $('bLook'); if (!('requestPointerLock' in canvas) || coarse) bLook.hidden = true; bLook.addEventListener('click', () => { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* not allowed here */ } });
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; press(bLook, locked); if (locked) flash('Mouse look is on. Click to walk or use a door. Press Esc to release.'); document.body.classList.toggle('locked', locked); hover = null; ring.visible = !!dest; tip(null); invalidate(); });
  function startTour() { const stops = ['kit', 'hall', 'liv', 'bath', 'bed'].map((n) => man.zones.find((z) => z.name === n)).filter(Boolean); tour = { i: 0, timer: 0 }; press($('bTour'), true); $('bTour').textContent = 'Stop tour'; const next = () => { if (!tour) return; if (tour.i >= stops.length) { visit(man.zones[0], endTour); return; } visit(stops[tour.i++], () => { if (tour) tour.timer = setTimeout(next, 2600); }); }; next(); }
  function endTour() { if (!tour) return; clearTimeout(tour.timer); tour = null; press($('bTour'), false); $('bTour').textContent = 'Guided tour'; }
  const used = () => { endTour(); const h = $('help'); if (!h.hidden && !h.dataset.keep) { h.dataset.n = (+h.dataset.n || 0) + 1; if (+h.dataset.n > 6) { h.hidden = true; press($('bHelp'), false); } } };

  /* what a click or a tap means: a door in reach, a free spot on the floor, or as far that way as one can walk */
  const at = (e) => { const b = canvas.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1]; }, eye = () => [nav.x, nav.y, FF + nav.eye], inch = (p) => [p.x / IN, -p.z / IN, p.y / IN];
  function ahead(max) { const d = world.ray.ray.direction; let dx = d.x, dy = -d.z; const l = Math.hypot(dx, dy); if (l < 0.05) return null; dx /= l; dy /= l; let x = nav.x, y = nav.y, go = 0; for (let t = 2; t <= max; t += 2) { const X = nav.x + dx * t, Y = nav.y + dy * t; if (nav.blocked(X, Y)) break; x = X; y = Y; go = t; } return go >= 12 ? { type: 'floor', x, y, dist: go * IN } : null; }
  function aim(x, y) {
    const h = world.pick(x, y), e = eye(), door = (o) => o && o.type === 'door' && o.dist / IN < 190 && !nav.occluded(e, inch(o.point)); if (!h) return ahead(400); if (h.type === 'door') return door(h) ? h : ahead(400);
    const inn = h.x > 0 && h.x < man.L && h.y > 0 && h.y < man.W; return inn && !nav.occluded(e, [h.x, h.y, FF + 0.5]) ? h : door(h.door) ? h.door : ahead(inn ? Math.hypot(h.x - nav.x, h.y - nav.y) : 400);
  }
  const verb = (d) => (world.isClosed(d) ? (d.def.type === 'slide' ? 'Slide open: ' : 'Open: ') : d.def.type === 'slide' ? 'Slide closed: ' : 'Close: ') + d.def.label.toLowerCase();
  function act(h) { if (!h) return; if (h.type === 'door') { if (nav.doorWouldHit(h.door)) { flash('Step clear of the door first'); return; } world.toggleDoor(h.door); invalidate(); } else walkTo(h.x, h.y, null, null); }
  let flashT = 0; function tip(text, x, y) { const t = $('tip'); if (!text) { t.hidden = true; return; } t.textContent = text; t.hidden = false; t.style.transform = `translate(${Math.round(x + 14)}px, ${Math.round(y + 16)}px)`; }
  function flash(text) { const f = $('flash'); f.textContent = text; f.hidden = false; clearTimeout(flashT); flashT = setTimeout(() => { f.hidden = true; }, 2200); }
  let drag = null; const refresh = () => { over = true; };
  canvas.addEventListener('pointerdown', (e) => { if (locked) { used(); act(aim(0, 0)); return; } drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false }; try { canvas.setPointerCapture(e.pointerId); } catch { /* gone already */ } });
  canvas.addEventListener('pointermove', (e) => {
    if (locked) return;
    if (drag && e.pointerId === drag.id) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) { drag.moved = true; used(); canvas.classList.add('drag'); tip(null); } if (drag.moved) { const k = (world.camera.fov * Math.PI) / 180 / canvas.clientHeight; nav.yaw += dx * k; nav.pitch = clamp(nav.pitch + dy * k, -1.25, 1.25); nav.userLookUntil = performance.now() + 1400; invalidate(); } }
    else if (e.pointerType === 'mouse') { const [x, y] = at(e), h = aim(x, y); hover = h; canvas.style.cursor = h ? 'pointer' : ''; const back = () => { ring.visible = !!dest; if (dest) showRing(dest[0], dest[1]); }; if (h && h.type === 'door') { tip(verb(h.door), e.clientX, e.clientY); back(); } else if (h) { tip(null); showRing(h.x, h.y); } else { tip(null); back(); } refresh(); }
  });
  const up = (e) => { if (!drag || e.pointerId !== drag.id) return; const click = !drag.moved && performance.now() - drag.t < 600; drag = null; canvas.classList.remove('drag'); if (click) { used(); const [x, y] = at(e); act(aim(x, y)); } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = null; canvas.classList.remove('drag'); }); canvas.addEventListener('pointerleave', () => { if (!drag) { hover = null; tip(null); ring.visible = !!dest; refresh(); } });
  document.addEventListener('mousemove', (e) => { if (!locked) return; nav.yaw -= e.movementX * 0.0021; nav.pitch = clamp(nav.pitch - e.movementY * 0.0021, -1.25, 1.25); nav.userLookUntil = performance.now() + 1400; invalidate(); });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); used(); nav.cancel(); dest = null; wheel = clamp(wheel - Math.sign(e.deltaY) * 16, -60, 60); invalidate(); }, { passive: false }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  const MOVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  window.addEventListener('keydown', (e) => { if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; if (MOVE.has(e.code)) { keys.add(e.code); e.preventDefault(); used(); invalidate(); } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.add('Shift'); else if (e.code === 'KeyE' || e.code === 'Enter') { if (e.target && e.target.tagName === 'BUTTON') return; used(); const h = aim(0, 0); if (h && h.type === 'door') act(h); } });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.delete('Shift'); }); window.addEventListener('blur', () => keys.clear());
  const pad = $('stick'), knob = $('knob'); if (coarse) pad.hidden = false; let padId = null;
  const push = (e) => { const b = pad.getBoundingClientRect(), r = b.width / 2; let x = (e.clientX - b.left - r) / r, y = (e.clientY - b.top - r) / r; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = -y; knob.style.transform = `translate(${x * r * 0.55}px, ${y * r * 0.55}px)`; invalidate(); };
  pad.addEventListener('pointerdown', (e) => { padId = e.pointerId; try { pad.setPointerCapture(padId); } catch { /* gone already */ } used(); push(e); }); pad.addEventListener('pointermove', (e) => { if (e.pointerId === padId) push(e); }); const padUp = (e) => { if (e.pointerId === padId) { padId = null; stick.x = stick.y = 0; knob.style.transform = ''; } }; pad.addEventListener('pointerup', padUp); pad.addEventListener('pointercancel', padUp);

  /* ---------------------------------------------------------------- the little plan */
  const plan = $('plan'), g = plan.getContext('2d'); let ps = 1, pp = 8; const X = (x) => pp + (x + 7) * ps, Y = (y) => pp + (man.W + 7 - y) * ps;
  function planSize() { const w = plan.clientWidth, k = Math.min(2, window.devicePixelRatio || 1); pp = 9; ps = (w - 2 * pp) / (man.L + 14); const h = Math.round((man.W + 14) * ps + 2 * pp); plan.style.height = h + 'px'; plan.width = Math.round(w * k); plan.height = Math.round(h * k); g.setTransform(k, 0, 0, k, 0, 0); }
  function drawPlan() {
    const w = plan.clientWidth, h = plan.clientHeight, s = ps; g.clearRect(0, 0, w, h); g.fillStyle = '#e9e2d3'; g.fillRect(X(0), Y(man.W), man.L * s, man.W * s); const here = nav.zoneAt(); if (here) { const b = here.box; g.fillStyle = 'rgba(214,168,108,0.34)'; g.fillRect(X(b[0]), Y(b[3]), (b[1] - b[0]) * s, (b[3] - b[2]) * s); }
    for (const c of man.colliders) { if (c.tag) continue; g.fillStyle = c.z1 > FF + 80 ? '#2b2f33' : '#b9b1a1'; g.fillRect(X(c.x0), Y(c.y1), (c.x1 - c.x0) * s, (c.y1 - c.y0) * s); }
    g.fillStyle = '#7d5a43';
    for (const n in world.doors) { const d = world.doors[n], e = d.t * d.t * (3 - 2 * d.t); for (const c of d.colBuilt) { const q4 = [[c[0], c[2]], [c[1], c[2]], [c[1], c[3]], [c[0], c[3]]].map(([x, y]) => { if (d.def.type === 'slide') return [x + d.def.slide[0] * e, y + d.def.slide[1] * e]; const a = d.def.angle * e, dx = x - d.def.pivot[0], dy = y - d.def.pivot[1]; return [d.def.pivot[0] + dx * Math.cos(a) - dy * Math.sin(a), d.def.pivot[1] + dx * Math.sin(a) + dy * Math.cos(a)]; }); g.beginPath(); q4.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.closePath(); g.fill(); g.strokeStyle = '#7d5a43'; g.lineWidth = 1.4; g.stroke(); } }
    g.font = '600 9.5px "Barlow Condensed", "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const z of man.zones) { const b = z.box, x = (b[0] + b[1]) / 2, y = z.name === 'kit' ? 62 : z.name === 'bath' ? 74 : (b[2] + b[3]) / 2; g.fillStyle = z === here ? '#4a3722' : '#6c665b'; g.fillText(z.label.toUpperCase(), X(x), Y(y)); }
    if (electrical) { for (const d of man.devices) { g.fillStyle = d.kind === 'switch' ? '#2c7be5' : d.kind === 'smoke' ? '#c2412d' : d.kind === 'panel' || d.kind === 'controller' ? '#6b46c1' : '#16833f'; g.beginPath(); g.arc(X(d.pos[0]), Y(d.pos[1]), 2.3, 0, 7); g.fill(); } for (const l of man.lights) { g.fillStyle = '#f2a900'; g.strokeStyle = '#7a5600'; g.lineWidth = 0.8; g.beginPath(); g.arc(X(l.pos[0]), Y(l.pos[1]), 3, 0, 7); g.fill(); g.stroke(); } }
    if (dest) { g.strokeStyle = '#b9692d'; g.lineWidth = 1.5; g.beginPath(); g.arc(X(dest[0]), Y(dest[1]), 4, 0, 7); g.stroke(); }
    const x = X(nav.x), y = Y(nav.y), a = -nav.yaw, f = Math.atan(Math.tan((world.camera.fov * Math.PI) / 360) * world.camera.aspect), gr = g.createRadialGradient(x, y, 2, x, y, 46); gr.addColorStop(0, 'rgba(185,105,45,0.55)'); gr.addColorStop(1, 'rgba(185,105,45,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 46, a - f, a + f); g.closePath(); g.fill(); g.fillStyle = '#b9692d'; g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 4.2, 0, 7); g.fill(); g.stroke();
  }
  plan.addEventListener('click', (e) => { const b = plan.getBoundingClientRect(); used(); walkTo((e.clientX - b.left - pp) / ps - 7, man.W + 7 - (e.clientY - b.top - pp) / ps, null, null); }); new ResizeObserver(() => { planSize(); invalidate(); }).observe(plan); planSize();

  /* ---------------------------------------------------------------- outlets, switches and lights */
  const marks = [], markBox = $('markers'), mark = (cls, text, p) => { const el = document.createElement('div'), i = document.createElement('i'), s = document.createElement('span'); el.className = 'mk ' + cls; s.textContent = text; el.append(i, s); markBox.appendChild(el); marks.push({ el, p: [p[0], p[1], p[2]], v: new Vector3() }); };
  for (const d of man.devices) { const h = Math.round(d.pos[2] - FF); if (d.kind === 'switch') mark('sw', (d.gang > 1 ? d.gang + ' switches' : 'Switch') + ' · ' + h + '″', d.pos); else { const [n, k] = (DEVICE[d.kind] || (() => [d.kind, null]))(h); mark(d.kind === 'smoke' ? 'sm' : d.kind === 'panel' || d.kind === 'controller' ? 'pn' : 'out', k !== null ? n + ' · ' + k + '″' : n, d.pos); } }
  for (const l of man.lights) mark('lt', l.ext ? 'Exterior light' : l.wide ? 'Wall light' : 'Ceiling light', l.pos);
  function placeMarks() { const w = canvas.clientWidth, h = canvas.clientHeight, e = eye(); for (const m of marks) { xyz(m.p[0], m.p[1], m.p[2], m.v); const far = m.v.distanceTo(world.camera.position) / IN; m.v.project(world.camera); if (!(m.v.z < 1 && Math.abs(m.v.x) < 1.02 && Math.abs(m.v.y) < 1.02)) { m.el.style.display = 'none'; continue; } const o = nav.occluded(e, [0, 1, 2].map((k) => e[k] + (m.p[k] - e[k]) * 0.97)); m.el.style.display = ''; m.el.classList.toggle('occ', o); m.el.classList.toggle('far', far > 170 || o); m.el.style.transform = `translate(${(((m.v.x + 1) / 2) * w).toFixed(1)}px, ${(((1 - m.v.y) / 2) * h).toFixed(1)}px)`; } }

  /* ---------------------------------------------------------------- the clock */
  let label = '';
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now; let go = false;
    const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) + stick.y, s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), turn = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0) - stick.x * 0.9;
    if (f || s || turn) { if (nav.busy) nav.cancel(); dest = null; if (!hover || hover.type === 'door') ring.visible = false; }
    const k = 1 - Math.exp(-dt * 9); vel.f += (clamp(f, -1, 1) - vel.f) * k; vel.s += (clamp(s, -1, 1) - vel.s) * k; if (Math.abs(vel.f) < 0.004 && !f) vel.f = 0; if (Math.abs(vel.s) < 0.004 && !s) vel.s = 0; if (turn) { nav.yaw += turn * 1.75 * dt; go = true; }
    let df = vel.f * (keys.has('Shift') ? 96 : 58) * dt; const ds = vel.s * 50 * dt; if (wheel) { const w = Math.sign(wheel) * Math.min(Math.abs(wheel), 150 * dt); wheel -= w; df += w; }
    if (df || ds) { const c = Math.cos(nav.yaw), n = Math.sin(nav.yaw); nav.tryMove(c * df + n * ds, n * df - c * ds); go = true; }
    if (nav.update(dt, now, keys.has('Shift'))) go = true; if (world.updateDoors(dt)) go = true; if (world.applyLighting(dt, false)) go = true; const z = nav.zoneAt(); if (world.updateExposure(dt, world.levelSeen(nav.x, nav.y, nav.yaw), z.name, world.viewLevel(z.name, nav.x, nav.y, FF + nav.eye, nav.yaw, nav.pitch))) go = true; if (go) invalidate(2);
    if (draws <= 0) {
      moved = false;                                             /* at rest: a reflection to redo, or one more frame toward the finished picture */
      if (!eyeCam && !document.hidden) { if (world.probeQueue.length && !world.transitioning) { world.captureNext(); invalidate(1); } else if (!world.resting) { world.refine(); over = false; } else if (over && world.half) { world.present(); over = false; } else if (over) invalidate(1); } return;
    }
    draws--; if (world.probeQueue.length && !world.transitioning && !go) { world.captureNext(); invalidate(2); }
    if (!eyeCam) world.setPose(nav.x, nav.y, FF + nav.eye, nav.yaw, nav.pitch); world.render(eyeCam); over = false; drawPlan(); if (electrical) placeMarks();
    if (z && z.label !== label) { label = z.label; $('room').textContent = z.label; for (const b of rooms.children) b.classList.toggle('here', b.dataset.zone === z.name); }
    /* a machine that cannot keep up: give up the floor's live reflection first, then some of the sharpness while moving */
    if (!TEST && moved && go) { slow = dt * 1000 > 34 ? slow + 1 : Math.max(0, slow - 1); if (slow > 24) { slow = 0; if (world.mirrorOn) { world.mirrorOn = false; world.mirrorDirty = true; } else if (dpr > 0.62) { dpr = Math.max(0.62, dpr * 0.84); size(); } } } moved = true;
  }
  /* a phone may take the graphics away while the page is in the background: when they come back, all that was drawn ahead is drawn again */
  canvas.addEventListener('webglcontextrestored', () => { world.sunDirty = world.mirrorDirty = true; world.captureProbes(); world.restart(); invalidate(6); });
  world.captureProbes(); $('load').classList.add('done'); setTimeout(() => { $('load').hidden = true; }, 700); requestAnimationFrame(frame);

  window.__wt = {
    K: { Mesh, Geo: BufferGeometry, Attr: BufferAttribute, Group, V3: Vector3, Color, Basic: MeshBasicMaterial, CanvasTex: CanvasTexture, Cam: PerspectiveCamera, Add: AdditiveBlending }, world, nav, man, LOOK, ready: true, invalidate,
    pose(x, y, yaw, pitch = 0, h = 63) { nav.cancel(); nav.x = x; nav.y = y; nav.yaw = (yaw * Math.PI) / 180; nav.pitch = (pitch * Math.PI) / 180; nav.eye = h; nav.userLookUntil = 0; eyeCam = null; world.fixedExposure = 0; world.exposureInit = false; invalidate(4); },
    state(o) { if ('day' in o) { world.setDay(o.day); press($('bDay'), o.day); } if ('lights' in o) { world.setLights(o.lights); press($('bLights'), o.lights); } if ('electrical' in o && o.electrical !== electrical) $('bElec').click(); if (o.doors) for (const n in o.doors) world.setDoorOpen(world.doors[n], o.doors[n]); this.settle(); },
    settle() { world.dayT = world.dayTarget; world.lightT = world.lightTarget; for (const n in world.doors) { const d = world.doors[n]; d.t = d.target > 0.5 ? 0.999 : 0.001; } world.updateDoors(1); world.applyLighting(0, true); world.captureProbes(); world.exposureInit = false; invalidate(4); },
    /* true once the picture on the screen is the finished one */
    get resting() { return draws <= 0 && !world.probeQueue.length && (world.resting || !world.half); },
    top(v) { const c = new PerspectiveCamera((2 * Math.atan(v.h / 2 / v.f) * 180) / Math.PI, v.w / v.h, v.cut ? (672 - v.cut) * IN : 1, 60);      /* looking straight down, the near side of the view is what cuts the roof off */ xyz(v.x, v.y, FF + 672, c.position); c.up.set(0, 0, -1); c.lookAt(xyz(v.x, v.y, 0)); if (v.ox || v.oy) c.setViewOffset(v.w, v.h, v.ox, v.oy, v.w, v.h); c.updateProjectionMatrix(); c.updateMatrixWorld(); eyeCam = c; world.fixedExposure = v.exposure || 3; invalidate(4); }
  };
})();
