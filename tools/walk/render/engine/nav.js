/* Walking: where a visitor stands and looks, what is in the way, and the shortest free path to a spot. Inches. */
import { clamp, wrapPi } from './util.js';

export class Nav {
  constructor(man, world) {
    this.man = man; this.world = world; this.FF = man.FF; this.r = 8.5; this.eye = 63;
    const FF = man.FF, box = (c) => [c.x0, c.x1, c.y0, c.y1, c.z0, c.z1];
    this.solids = man.colliders.filter((c) => !c.tag).map(box);
    this.boxes = man.colliders.filter((c) => c.tag !== 'landing').map(box).filter((b) => b[5] > FF + 10 && b[4] < FF + 60);
    this.x = man.start[0]; this.y = man.start[1]; this.yaw = Math.atan2(man.start[3] - man.start[1], man.start[2] - man.start[0]); this.pitch = -0.04;
    this.path = null; this.pi = 0; this.speed = 0; this.lookAt = null; this.onArrive = null; this.userLookUntil = 0; this.turning = false;
    /* the floor in 2 in cells: free when a visitor fits, with every door open */
    const g = (this.g = 2); this.nx = Math.ceil(man.L / g); this.ny = Math.ceil(man.W / g); const open = [];
    for (const n in world.doors) { const d = world.doors[n]; for (const c of d.def.built === 'open' ? d.colBuilt : d.colAlt) open.push([c[0], c[1], c[2], c[3]]); }
    this.free = new Uint8Array(this.nx * this.ny);
    for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) { const x = (i + 0.5) * g, y = (j + 0.5) * g; this.free[j * this.nx + i] = this.boxes.some((b) => this._hit(x, y, b, this.r + 0.6)) || open.some((b) => this._hit(x, y, b, this.r + 0.6)) ? 0 : 1; }
  }
  _hit(x, y, b, r) { const dx = x - clamp(x, b[0], b[1]), dy = y - clamp(y, b[2], b[3]); return dx * dx + dy * dy < r * r; }
  blocked(x, y) { for (const b of this.boxes) if (this._hit(x, y, b, this.r)) return true; for (const d of this.world.doorColliders(false)) if (this._hit(x, y, d.c, this.r)) return true; return false; }
  doorWouldHit(d) { for (const c of d.target < 0.5 ? d.colAlt : d.colBuilt) if (this._hit(this.x, this.y, c, this.r + 1.5)) return true; return false; }
  /* is the straight line from a to b cut by a wall, a cabinet or a door? */
  occluded(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], cut = (s) => {
      let t0 = 0, t1 = 0.985; for (let k = 0; k < 3; k++) { const lo = s[k * 2], hi = s[k * 2 + 1]; if (Math.abs(d[k]) < 1e-9) { if (a[k] < lo || a[k] > hi) return false; continue; } let p = (lo - a[k]) / d[k], q = (hi - a[k]) / d[k]; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 > t1) return false; } return true; };
    for (const s of this.solids) if (cut(s)) return true; for (const o of this.world.doorColliders(false)) if (cut([o.c[0], o.c[1], o.c[2], o.c[3], this.FF, this.FF + 82])) return true; return false;
  }
  zoneAt(x = this.x, y = this.y) { let best = null, bd = 1e9; for (const z of this.man.zones) { const b = z.box, dx = x - clamp(x, b[0], b[1]), dy = y - clamp(y, b[2], b[3]), d = dx * dx + dy * dy; if (d < bd - 1e-6 || (d < 1e-6 && z.name === 'bath')) { bd = d; best = z; } } return best; }
  tryMove(dx, dy) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 1.5)); let moved = false; if (this.blocked(this.x, this.y)) { this.x += dx; this.y += dy; return true; }
    for (let i = 0; i < n; i++) { const x = this.x + dx / n, y = this.y + dy / n; if (!this.blocked(x, y)) { this.x = x; this.y = y; moved = true; } else if (!this.blocked(x, this.y)) { this.x = x; moved = true; } else if (!this.blocked(this.x, y)) { this.y = y; moved = true; } else break; } return moved;
  }
  _cell(x, y) { return clamp(Math.floor(y / this.g), 0, this.ny - 1) * this.nx + clamp(Math.floor(x / this.g), 0, this.nx - 1); }
  _near(x, y) {
    const c = this._cell(x, y); if (this.free[c]) return c; const i0 = c % this.nx, j0 = (c / this.nx) | 0; let best = -1, bd = 1e9;
    for (let r = 1; r < 30 && best < 0; r++) for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { if (i < 0 || j < 0 || i >= this.nx || j >= this.ny || Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || !this.free[j * this.nx + i]) continue; const d = Math.hypot((i + 0.5) * this.g - x, (j + 0.5) * this.g - y); if (d < bd) { bd = d; best = j * this.nx + i; } } return best;
  }
  _clear(x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; if (!this.free[this._cell(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)]) return false; } return true; }
  /* A* over the cells, then pulled straight */
  plan(x, y) {
    const nx = this.nx, ny = this.ny, g = this.g, a = this._near(this.x, this.y), b = this._near(x, y); if (a < 0 || b < 0) return null;
    const n = nx * ny, cost = new Float32Array(n).fill(1e9), from = new Int32Array(n).fill(-1), done = new Uint8Array(n), heap = [], h = (c) => { const dx = Math.abs((c % nx) - (b % nx)), dy = Math.abs(((c / nx) | 0) - ((b / nx) | 0)); return Math.max(dx, dy) + 0.4142 * Math.min(dx, dy); };
    const push = (c, f) => { heap.push([f, c]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    cost[a] = 0; push(a, h(a)); let found = false;
    while (heap.length) { const c = pop()[1]; if (done[c]) continue; done[c] = 1; if (c === b) { found = true; break; } const i = c % nx, j = (c / nx) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const X = i + di, Y = j + dj; if (X < 0 || Y < 0 || X >= nx || Y >= ny) continue; const k = Y * nx + X; if (!this.free[k] || done[k] || (di && dj && (!this.free[j * nx + X] || !this.free[Y * nx + i]))) continue; const v = cost[c] + (di && dj ? 1.4142 : 1); if (v < cost[k]) { cost[k] = v; from[k] = c; push(k, v + h(k)); } } }
    if (!found) return null; const P = []; for (let c = b; c >= 0; c = from[c]) P.push([((c % nx) + 0.5) * g, (((c / nx) | 0) + 0.5) * g]); P.reverse(); P[0] = [this.x, this.y]; if (this.free[this._cell(x, y)]) P[P.length - 1] = [x, y];
    const out = [P[0]]; let i = 0; while (i < P.length - 1) { let j = P.length - 1; while (j > i + 1 && !this._clear(P[i][0], P[i][1], P[j][0], P[j][1])) j--; out.push(P[j]); i = j; } return out;
  }
  goTo(x, y, look = null, then = null) {
    const p = this.plan(x, y); if (!p) return false; this.path = p; this.pi = 1; this.lookAt = look; this.onArrive = then; this.turning = false;
    if (p.length < 2 || Math.hypot(p[p.length - 1][0] - this.x, p[p.length - 1][1] - this.y) < 1) { this.path = null; this.turning = !!look; if (!look && then) then(); } return true;
  }
  cancel() { this.path = null; this.turning = false; this.speed = 0; this.onArrive = null; }
  get busy() { return !!this.path || this.turning; }
  _remaining() { let d = Math.hypot(this.path[this.pi][0] - this.x, this.path[this.pi][1] - this.y); for (let i = this.pi; i < this.path.length - 1; i++) d += Math.hypot(this.path[i + 1][0] - this.path[i][0], this.path[i + 1][1] - this.path[i][1]); return d; }
  _ahead(d) { let x = this.x, y = this.y; for (let i = this.pi; i < this.path.length; i++) { const p = this.path[i], l = Math.hypot(p[0] - x, p[1] - y); if (l >= d) return [x + ((p[0] - x) * d) / l, y + ((p[1] - y) * d) / l]; d -= l; x = p[0]; y = p[1]; } return [x, y]; }
  update(dt, now, fast) {
    if (this.path) {
      /* a closed door on the way opens, and the visitor waits for it */
      const f = this._ahead(34); let wait = false;
      for (const n in this.world.doors) { const d = this.world.doors[n]; for (const c of d.def.built === 'closed' ? d.colBuilt : d.colAlt) { let on = false; for (let i = 0; i <= 8 && !on; i++) { const t = i / 8; on = this._hit(this.x + (f[0] - this.x) * t, this.y + (f[1] - this.y) * t, c, this.r + 1); } if (on) { if (this.world.isClosed(d)) this.world.setDoorOpen(d, true); if (d.t !== d.target) wait = true; } } }
      const left = this._remaining(), top = fast ? 96 : 58, acc = 150; this.speed = wait ? Math.max(0, this.speed - acc * 2 * dt) : Math.min(top, this.speed + acc * dt, Math.sqrt(2 * acc * Math.max(left, 0.02)) + 4);
      let go = this.speed * dt;
      while (go > 1e-6 && this.path) { const p = this.path[this.pi], dx = p[0] - this.x, dy = p[1] - this.y, l = Math.hypot(dx, dy); if (l <= go + 1e-6) { this.x = p[0]; this.y = p[1]; go -= l; this.pi++; if (this.pi >= this.path.length) { this.path = null; this.speed = 0; this.turning = !!this.lookAt; if (!this.turning && this.onArrive) { const cb = this.onArrive; this.onArrive = null; cb(); } } } else { this.x += (dx / l) * go; this.y += (dy / l) * go; go = 0; } }
      if (now > this.userLookUntil) { let a; if (this.path) { const p = left < 30 && this.lookAt ? this.lookAt : this._ahead(40); a = Math.atan2(p[1] - this.y, p[0] - this.x); } else if (this.lookAt) a = Math.atan2(this.lookAt[1] - this.y, this.lookAt[0] - this.x); if (a !== undefined) this._turn(a, dt); this.pitch += (-0.04 - this.pitch) * (1 - Math.exp(-dt * 2.5)); }
      return true;
    }
    if (this.turning && this.lookAt) {
      if (now <= this.userLookUntil) { this.turning = false; this.onArrive = null; return false; }
      const left = this._turn(Math.atan2(this.lookAt[1] - this.y, this.lookAt[0] - this.x), dt); this.pitch += (-0.04 - this.pitch) * (1 - Math.exp(-dt * 2.5));
      if (Math.abs(left) < 0.004) { this.turning = false; if (this.onArrive) { const cb = this.onArrive; this.onArrive = null; cb(); } } return true;
    }
    return false;
  }
  _turn(a, dt) { const d = wrapPi(a - this.yaw), m = 2.6 * dt, s = clamp(d * (1 - Math.exp(-dt * 5.5)), -m, m); this.yaw = wrapPi(this.yaw + s); return d - s; }
}
