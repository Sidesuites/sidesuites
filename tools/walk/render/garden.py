"""The garden seen through the windows. Grows the plants, lawn, beds and fence as real shapes, lights them with the same sun
and sky as the rooms, and renders what each window looks out on, once, with Blender's path tracer (the `bpy` module).

    python garden.py <outDir> [front] [rear] [leaves] [--draft] [--seed N]

Each window gives two pictures, both seen from one point just inside it: everything that stands behind the plants (lawn,
stoop, fence, trees, sky), and the plants in the beds on their own, with the gaps between them left clear. The page lays
the first on the ground and the fence, and the second on a curtain where the beds are, so near and far move apart as you
walk. `leaves` is the shadow that a tall palm throws on the rear window.

Across, a picture runs with the sine of the angle from straight ahead; up, with the sine of the height above the horizon.
That gives the middle of the view the most room. Inches of the unit: x along it, y across it, z up."""
import math, os, sys
import numpy as np
import bpy
from PIL import Image

IN = 0.0254
SUN = np.array([0.7, 0.26, 0.665]); SUN /= np.linalg.norm(SUN)
SUNLIGHT = (92.0, 84.0, 71.0); GLOW = 9.0                          # as in look.mjs
ZENITH = np.array([2.3, 5.0, 10.2]); HORIZON = np.array([7.4, 10.4, 13.4])          # a little bluer than what lights the rooms: this is the sky one sees
FULL = 22.0                                                     # the light (1000 cd/m2) that a picture's white stands for
FENCE = dict(x0=-420.0, x1=774.0, y0=-260.0, y1=396.0, bottom=-12.0, top=59.0)
VIEW = {'front': dict(eye=(20.0, 34.5, 64.0), out=-1), 'rear': dict(eye=(424.0, 68.0, 64.0), out=1)}
EL = (-0.866, 0.643); EL_FG = (-0.42, 0.60); AZ_FG = 0.985      # sines: how far down and up each picture reaches
SIZE = (2048, 1216); SIZE_FG = (2048, 832)

A = [a for a in sys.argv[1:]]
DRAFT = '--draft' in A
SHADE = float(os.environ.get('SHADE', 318))                    # where the tall palm stands whose fronds shade the rear window
SEED = int(A[A.index('--seed') + 1]) if '--seed' in A else 7
rng = np.random.default_rng(SEED)
Z = np.array([0.0, 0.0, 1.0])


def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def lerp(a, b, t): return a + (b - a) * t
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


# ---------------------------------------------------------------------------------------------- shapes: points and four-sided faces
class Geo:
    def __init__(self): self.V, self.Q, self.C, self.U, self.n = [], [], [], [], 0
    def add(self, V, Q, C, U):
        V = V.reshape(-1, 3); self.V.append(V); self.Q.append(Q.reshape(-1, 4) + self.n); self.C.append(np.broadcast_to(C, (len(V), 4)) if np.ndim(C) < 2 else C.reshape(-1, 4)); self.U.append(U.reshape(-1, 2)); self.n += len(V); return self
    def done(self): return np.concatenate(self.V), np.concatenate(self.Q), np.concatenate(self.C), np.concatenate(self.U)


def tint(base, n, spread=0.16, warm=0.10):
    """n leaves' colours about one colour: some lighter, some yellower; the fourth number is a leaf's own chance"""
    b = np.asarray(base)[None] * np.exp(rng.normal(0, spread, (n, 1))); w = rng.normal(0, warm, (n, 1)); b = b * np.concatenate([1 + w, 1 + w * 0.3, 1 - w * 0.5], 1); return np.concatenate([np.clip(b, 0.002, 0.8), rng.random((n, 1))], 1)


def ribbons(G, P, S, N, W, C, fold=0.25, flat=False):
    """L blades of K points: P the middle line, S across, N up, W half-widths, C a colour each. Folded along the middle"""
    L, K, _ = P.shape; c, s = math.cos(fold), math.sin(fold); cols = 2 if flat else 3
    a = P - S * (W * c)[..., None] + N * (W * s)[..., None]; b = P + S * (W * c)[..., None] + N * (W * s)[..., None]
    V = np.stack([a, b] if flat else [a, P, b], 2); base = (np.arange(L)[:, None] * K + np.arange(K - 1)[None]) * cols; q = []
    for j in range(cols - 1): q.append(np.stack([base + j, base + j + 1, base + j + 1 + cols, base + j + cols], -1))
    u = np.broadcast_to(np.linspace(-1, 1, cols)[None, None], (L, K, cols)); v = np.broadcast_to(np.linspace(0, 1, K)[None, :, None], (L, K, cols))
    G.add(V, np.stack(q, 2), np.repeat(C[:, None], K * cols, 1), np.stack([u, v], -1)); return G


def frames(P):
    """directions along, across and up a line of points"""
    T = np.gradient(P, axis=-2); T = unit(T); S = np.cross(T, Z); bad = np.linalg.norm(S, axis=-1, keepdims=True) < 1e-3; S = unit(np.where(bad, np.array([1.0, 0, 0]), S)); return T, S, unit(np.cross(S, T))


def bow(p0, az, e0, e1, length, K, power=1.3):
    """a stem that leaves at one height angle and has sunk to another by its tip"""
    t = np.linspace(0, 1, K); e = lerp(e0, e1, t ** power); D = np.stack([np.cos(e) * np.cos(az), np.cos(e) * np.sin(az), np.sin(e)], -1); P = np.concatenate([np.zeros((1, 3)), np.cumsum((D[1:] + D[:-1]) / 2, 0)]) * length / (K - 1); return P + p0


def tube(G, P, R, C, sides=7):
    T, S, U = frames(P); a = np.arange(sides + 1) / sides * 2 * np.pi; ring = S[:, None] * np.cos(a)[None, :, None] + U[:, None] * np.sin(a)[None, :, None]; V = P[:, None] + ring * np.broadcast_to(R, len(P))[:, None, None]; K = len(P); n = sides + 1
    b = (np.arange(K - 1)[:, None] * n + np.arange(sides)[None]); Q = np.stack([b, b + 1, b + 1 + n, b + n], -1); u = np.broadcast_to(a[None] / np.pi - 1, (K, n)); v = np.broadcast_to(np.linspace(0, 1, K)[:, None], (K, n)); G.add(V, Q, np.append(np.asarray(C, float), rng.random()) if len(C) == 3 else C, np.stack([u, v], -1)); return G


def frond(G, P, n, ll, lw, C, start=0.16, a0=1.05, a1=0.45, lift=0.35, droop=0.35, segs=5, env=(0.10, 0.93), jitter=0.07, fold=0.35, narrow=0.6):
    """a feather leaf: n leaflets each side of a stem"""
    T, S, U = frames(P); K = len(P); u = (np.arange(n) + 0.5) / n; t = lerp(start, 1.0, u) * (K - 1); i = np.minimum(t.astype(int), K - 2); f = (t - i)[:, None]; at = lambda A: A[i] * (1 - f) + A[i + 1] * f; p, T1, S1, U1 = at(P), unit(at(T)), unit(at(S)), unit(at(U)); s = np.linspace(0, 1, segs)
    for side in (-1, 1):
        ang = lerp(a0, a1, u) + rng.normal(0, jitter, n); li = lift + rng.normal(0, jitter * 1.6, n); D = unit(T1 * np.cos(ang)[:, None] + (side * S1 * np.cos(li)[:, None] + U1 * np.sin(li)[:, None]) * np.sin(ang)[:, None])
        l = ll * np.sin(np.pi * lerp(env[0], env[1], u)) ** 0.75 * (1 + rng.normal(0, 0.07, n)); dr = droop * (1 + rng.normal(0, 0.25, n)); PP = p[:, None] + D[:, None] * (l[:, None] * s)[..., None]; PP[..., 2] -= (l * dr)[:, None] * s ** 2.2
        TT = unit(np.gradient(PP, axis=1)); across = T1[:, None] - (T1[:, None] * TT).sum(-1, keepdims=True) * TT; SS = unit(across); NN = np.cross(TT, SS); NN *= np.sign(NN[..., 2:3] + 1e-6)
        W = lw * np.minimum(1, s * 7 + 0.35)[None] * (1 - s ** 1.5)[None] ** narrow * (0.75 + 0.25 * (l / l.max()))[:, None] + 0.01; ribbons(G, PP, SS, NN, W, C if len(C) == n else np.repeat(C, n, 0)[:n], fold)
    return G


def blade(G, P, S, N, W, C, cols=7, cup=0.12, wave=0.0, folds=0):
    """one broad leaf: cupped along its middle, its edge a little wavy"""
    K = len(P); x = np.linspace(-1, 1, cols); ph = rng.random() * 6.28; t = np.linspace(0, 1, K); h = cup * np.abs(x)[None] ** 1.4 * W[:, None]
    if wave: h = h + wave * W.max() * np.sin(t[:, None] * folds * 6.28 + ph + (x[None] > 0) * 1.7) * np.abs(x)[None] ** 2
    V = P[:, None] + S[:, None] * (x[None] * W[:, None])[..., None] + N[:, None] * h[..., None]; b = np.arange(K - 1)[:, None] * cols + np.arange(cols - 1)[None]; Q = np.stack([b, b + 1, b + 1 + cols, b + cols], -1); G.add(V, Q, C, np.stack([np.broadcast_to(x[None], (K, cols)), np.broadcast_to(t[:, None], (K, cols))], -1)); return G


# ---------------------------------------------------------------------------------------------- plants (inches)
GREEN = dict(areca=(0.105, 0.185, 0.030), royal=(0.055, 0.115, 0.028), fan=(0.070, 0.135, 0.034), strel=(0.050, 0.120, 0.034), mons=(0.034, 0.092, 0.024), fern=(0.090, 0.185, 0.030), tree=(0.050, 0.098, 0.022), lime=(0.115, 0.180, 0.034), grass=(0.082, 0.150, 0.026), lily=(0.050, 0.110, 0.028))


def areca(h=96, stems=9, fronds=6):
    """a clump of slim canes with arching feather leaves"""
    L, B = Geo(), Geo()
    for k in range(stems):
        a = rng.random() * 6.28; r = 9 * rng.random() ** 0.5; lean = 0.05 + 0.20 * rng.random(); H = h * rng.uniform(0.28, 0.62); P = bow(np.array([r * math.cos(a), r * math.sin(a), 0]), a, 1.55 - lean, 1.45 - lean * 1.6, H, 9); tube(B, P, np.linspace(1.15, 0.75, 9), (0.23, 0.22, 0.07)); a0 = rng.random() * 6.28
        for f in range(fronds):
            q = f / max(1, fronds - 1); az = a0 + f * 2.4 + rng.normal(0, 0.2); ln = h * rng.uniform(0.42, 0.60) * (0.75 + 0.25 * q); R = bow(P[-1], az, 1.45 - 0.55 * q, 0.55 - 1.15 * q - 0.2 * rng.random(), ln, 22); tube(B, R, np.linspace(0.42, 0.08, 22), (0.24, 0.26, 0.07), 5); n = 44; frond(L, R, n, ln * 0.30, 0.62, tint(GREEN['areca'], 1, 0.10, 0.10) * np.ones((n, 1)) * np.array([1, 1, 1, 1]), start=0.20, a0=0.95, a1=0.40, lift=0.55, droop=0.32)
    return L, B


def royal(crown=300, fronds=17, ln=128, trunk=6.5):
    """a tall palm; the crown sits on its trunk at `crown` inches"""
    L, B = Geo(), Geo(); P = bow(np.zeros(3), rng.random() * 6.28, 1.56, 1.50, crown, 12); tube(B, P, np.linspace(trunk * 1.25, trunk * 0.7, 12), (0.30, 0.27, 0.22), 12); tube(B, P[-1] + np.array([[0, 0, -26], [0, 0, 6.0]]), np.array([trunk * 0.72, trunk * 0.4]), (0.16, 0.21, 0.07), 12)
    for f in range(fronds):
        q = f / (fronds - 1); az = f * 2.39996 + rng.normal(0, 0.12); l = ln * rng.uniform(0.88, 1.08); R = bow(P[-1] + np.array([0, 0, 2.0]), az, 1.40 - 1.05 * q, 0.10 - 1.25 * q, l, 26, 1.15); tube(B, R, np.linspace(1.3, 0.16, 26), (0.15, 0.18, 0.06), 6); n = 66
        frond(L, R, n, l * 0.27, 1.05, tint(GREEN['royal'], n, 0.09, 0.08), start=0.12, a0=1.15, a1=0.5, lift=0.25 + 0.3 * rng.random(), droop=0.55 + 0.2 * rng.random(), jitter=0.13)
    return L, B


def fan(h=62, leaves=16, r=19):
    """fingers spread like a hand at the end of each stalk"""
    L, B = Geo(), Geo()
    for f in range(leaves):
        q = f / (leaves - 1); az = f * 2.39996; R = bow(np.zeros(3) + np.array([0, 0, 4 + 5 * q]), az, 1.45 - 0.75 * q, 1.05 - 1.10 * q, h * rng.uniform(0.62, 0.95) * (1 - 0.25 * q), 10); tube(B, R, np.linspace(0.45, 0.28, 10), (0.13, 0.19, 0.05), 5); T, S, U = frames(R); d, s, u = T[-1], S[-1], U[-1]; n = 38; rr = r * rng.uniform(0.85, 1.1); an = np.linspace(-2.55, 2.55, n); D = np.cos(an)[:, None] * d + np.sin(an)[:, None] * s; D = unit(D + u * 0.16); t = np.linspace(0, 1, 7); l = rr * (0.80 + 0.20 * np.cos(an * 0.6)) * (1 + rng.normal(0, 0.03, n)); PP = R[-1] + D[:, None] * (l[:, None] * t)[..., None]; PP[..., 2] -= (l * 0.26)[:, None] * t ** 3.2; TT = unit(np.gradient(PP, axis=1)); SS = unit(np.cross(np.broadcast_to(u, PP.shape), TT)); NN = np.cross(TT, SS); w = (an[1] - an[0]) * 0.52 * rr * np.minimum(t, 0.5) * np.where(t > 0.5, ((1 - t) / 0.5).clip(0) ** 0.75, 1) + 0.03; ribbons(L, PP, SS, NN, np.broadcast_to(w, (n, 7)), np.repeat(tint(GREEN['fan'], 1, 0.12), n, 0), 0.32)
    return L, B


def paddle(h=74, leaves=13, r=16):
    """tall stalks, each with one long broad leaf, spread like a fan"""
    L, B = Geo(), Geo(); plane = rng.random() * 3.14
    for f in range(leaves):
        side = 1 if f % 2 else -1; q = (f // 2) / (leaves / 2); az = plane + (0 if side > 0 else math.pi) + rng.normal(0, 0.35); st = h * rng.uniform(0.50, 0.68) * (1 - 0.35 * q); R = bow(np.array([side * q * 4 * math.cos(plane), side * q * 4 * math.sin(plane), 0]), az, 1.52 - 0.35 * q, 1.32 - 0.75 * q, st, 10); tube(B, R, np.linspace(0.85, 0.42, 10), (0.10, 0.16, 0.045), 7); e = 1.25 - 0.75 * q; ln = h * rng.uniform(0.40, 0.50); K = 18; P = bow(R[-1], az + rng.normal(0, 0.25), e, e - rng.uniform(0.7, 1.5), ln, K, 1.5); T, S, U = frames(P); roll = rng.normal(0, 0.55); S2 = S * math.cos(roll) + U * math.sin(roll); N2 = np.cross(S2, T); t = np.linspace(0, 1, K); W = ln * 0.17 * np.sin(np.pi * (0.04 + 0.95 * t ** 0.85)) ** 0.62 + 0.05
        blade(L, P, S2, N2, W, tint(GREEN['strel'], 1, 0.13)[0], 9, 0.42, 0.10, 2.2); tube(B, P - N2 * 0.10, np.linspace(0.34, 0.05, K), (0.17, 0.22, 0.07), 5)
    return L, B


def monstera(h=34, leaves=15, r=11):
    """heart-shaped leaves cut into fingers"""
    L, B = Geo(), Geo()
    for f in range(leaves):
        q = f / (leaves - 1); az = f * 2.39996 + rng.normal(0, 0.2); R = bow(np.array([rng.normal(0, 3), rng.normal(0, 3), 0]), az, 1.45 - 0.55 * q, 0.95 - 0.85 * q, h * rng.uniform(0.75, 1.1) * (1 - 0.25 * q), 9); tube(B, R, np.linspace(0.40, 0.24, 9), (0.075, 0.125, 0.035), 5); rr = r * rng.uniform(0.75, 1.15); P = bow(R[-1], az, 0.15 - 0.4 * q, -0.75 - 0.3 * q, rr * 1.75, 14); C = tint(GREEN['mons'], 1, 0.14); n = 7; frond(L, P, n, rr * 1.02, rr * 0.175, np.repeat(C, n, 0), start=-0.02, a0=1.9, a1=0.45, lift=0.10, droop=0.16, segs=7, env=(0.28, 0.86), jitter=0.03, fold=0.05, narrow=0.42); T, S, U = frames(P); t = np.linspace(0, 1, 14); blade(L, P + U * 0.02, S, U, rr * 0.40 * np.sin(np.pi * (0.10 + 0.88 * t)) ** 0.8, C[0], 5, 0.10)
    return L, B


def fern(r=27, fronds=34):
    L, B = Geo(), Geo()
    for f in range(fronds):
        q = f / (fronds - 1); az = f * 2.39996 + rng.normal(0, 0.15); ln = r * rng.uniform(0.85, 1.25); R = bow(np.array([rng.normal(0, 1.2), rng.normal(0, 1.2), 1]), az, 1.45 - 0.75 * q, 0.10 - 0.95 * q, ln, 16); tube(B, R, np.linspace(0.14, 0.04, 16), (0.12, 0.13, 0.04), 4); n = 34; frond(L, R, n, ln * 0.105, 0.42, np.repeat(tint(GREEN['fern'], 1, 0.13), n, 0), start=0.08, a0=1.35, a1=0.9, lift=0.10, droop=0.12, segs=4, env=(0.22, 0.97), jitter=0.05, fold=0.12)
    return L, B


def rosette(r=15, leaves=30, w=1.6, colours=((0.30, 0.045, 0.030), (0.34, 0.20, 0.030), (0.09, 0.14, 0.03)), up=1.45, arch=0.9, stem=9):
    """broad strap leaves about a short stem, in several colours"""
    L, B = Geo(), Geo(); tube(B, bow(np.zeros(3), rng.random() * 6, 1.56, 1.45, stem, 5), np.linspace(0.6, 0.45, 5), (0.16, 0.12, 0.08), 6)
    for f in range(leaves):
        q = f / (leaves - 1); az = f * 2.39996; ln = r * rng.uniform(0.85, 1.2); P = bow(np.array([0, 0, lerp(stem, stem * 0.45, q)]), az, up - 0.95 * q, up - 0.95 * q - arch - 0.3 * rng.random(), ln, 9); T, S, U = frames(P); t = np.linspace(0, 1, 9); W = w * np.sin(np.pi * (0.07 + 0.92 * t ** 0.8)) ** 0.8 + 0.02; c = np.asarray(colours[int(rng.integers(len(colours)))]); blade(L, P, S, U, W, tint(c, 1, 0.18)[0], 5, 0.5)
    return L, B


def tuft(r=13, blades=46):
    """a border grass"""
    n = blades; az = rng.random(n) * 6.28; K = 7; P = np.stack([bow(np.array([rng.normal(0, 1.0), rng.normal(0, 1.0), 0]), a, rng.uniform(1.15, 1.5), rng.uniform(-0.9, 0.2), r * rng.uniform(0.7, 1.2), K) for a in az]); T, S, U = frames(P); t = np.linspace(0, 1, K); W = 0.19 * (1 - t ** 2.5) ** 0.7 + 0.01; L = Geo(); ribbons(L, P, S, U, np.broadcast_to(W, (n, K)), tint(GREEN['lily'], n, 0.18), 0.35); return L, Geo()


def leaves_at(G, c, n, r, size, wide, C, up=0.45, out=None):
    """n small leaves about each of the points c"""
    m = len(c); p = c[:, None] + rng.normal(0, 1, (m, n, 3)) * r * np.array([1, 1, 0.75]); p = p.reshape(-1, 3); N = rng.normal(0, 0.55, p.shape) + Z * up; N = unit(N + (0 if out is None else np.repeat(out, n, 0) * 0.55)); D = unit(np.cross(N, rng.normal(0, 1, p.shape))); D = unit(D - Z * 0.35); S = unit(np.cross(D, N)); N = np.cross(S, D); l = size * rng.uniform(0.65, 1.2, len(p)); s = np.array([0, 0.45, 1.0]); PP = p[:, None] + D[:, None] * (l[:, None] * s)[..., None]; PP[..., 2] -= (l * 0.18)[:, None] * s ** 2; W = l[:, None] * wide * np.array([0.12, 1.0, 0.04]); ribbons(G, PP, np.repeat(S[:, None], 3, 1), np.repeat(N[:, None], 3, 1), W, C(len(p)) if callable(C) else tint(C, len(p), 0.22, 0.12), 0.30)


def tree(rad=(95, 95, 70), trunk=120, clusters=210, n=150, size=5.2, col='tree', r=9.5):
    """a round-headed shade tree"""
    L, B = Geo(), Geo(); d = unit(rng.normal(0, 1, (clusters, 3))); d[:, 2] = np.abs(d[:, 2]) * np.where(rng.random(clusters) < 0.78, 1, -0.6); lob = 1 + 0.20 * np.sin(3 * np.arctan2(d[:, 1], d[:, 0]) + rng.random() * 6) + 0.13 * np.sin(5 * d[:, 2] + 4 * d[:, 0] + rng.random() * 6); c = d * np.asarray(rad) * (lob * rng.uniform(0.62, 1.0, clusters) ** 0.6)[:, None]; c[:, 2] += trunk + rad[2] * 0.55
    leaves_at(L, c, n, r, size, 0.31, GREEN[col], out=d); tube(B, bow(np.zeros(3), rng.random() * 6, 1.56, 1.45, trunk, 7), np.linspace(7, 4.5, 7), (0.17, 0.14, 0.11), 9); top = np.array([0, 0, trunk * 0.96])
    for k in range(0, clusters, 5): P = np.stack([lerp(top, c[k], t) + Z * 10 * math.sin(t * 3.14) for t in np.linspace(0, 1, 6)]); tube(B, P, np.linspace(1.9, 0.35, 6), (0.16, 0.13, 0.10), 5)
    return L, B


def bougainvillea(w=70, h=86, whips=90):
    """long arching shoots, the outer half of each covered in papery bracts"""
    L, F, B = Geo(), Geo(), Geo(); a = rng.random(whips) * 6.28; g, f, gd, fd = [], [], [], []
    for k in range(whips):
        e = rng.uniform(0.75, 1.5); p0 = np.array([rng.normal(0, w * 0.16), rng.normal(0, w * 0.05), h * rng.uniform(0.25, 0.62)]); P = bow(p0, a[k], e, e - rng.uniform(1.2, 2.3), rng.uniform(0.55, 1.0) * w, 10); tube(B, P, np.linspace(0.42, 0.10, 10), (0.15, 0.12, 0.07), 4); T = unit(np.gradient(P, axis=0))
        for i in range(1, 10): (f if i > 4 or rng.random() < 0.3 else g).append(P[i] + rng.normal(0, 1.4, 3)); (fd if len(f) > len(fd) else gd).append(T[i])
    leaves_at(L, np.array(g), 44, 3.6, 2.5, 0.34, GREEN['lime']); leaves_at(L, np.array(f), 12, 3.4, 2.3, 0.34, GREEN['lime']); leaves_at(F, np.array(f), 62, 3.0, 1.55, 0.44, (0.52, 0.030, 0.235), up=0.2); return L, B, F


# ---------------------------------------------------------------------------------------------- Blender
bpy.ops.wm.read_factory_settings(use_empty=True)
SC = bpy.context.scene; ALL = SC.collection


def nodes(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); out = t.nodes.new('ShaderNodeOutputMaterial'); return m, t, out


def attr(t, name): n = t.nodes.new('ShaderNodeAttribute'); n.attribute_name = name; return n


def math_(t, op, a, b=None):
    n = t.nodes.new('ShaderNodeMath'); n.operation = op
    for i, v in enumerate([a, b]):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: t.links.new(v, n.inputs[i])
    return n.outputs[0]


def leafMat(name, rough=0.42, through=0.42, veins=18.0, gloss=0.5, back=(1.35, 1.35, 0.55), patchy=0.0):
    m, t, out = nodes(name); c = attr(t, 'tint'); uv = attr(t, 'luv'); sep = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(uv.outputs['Vector'], sep.inputs[0]); x = math_(t, 'ABSOLUTE', sep.outputs[0])
    rib = math_(t, 'MULTIPLY_ADD', math_(t, 'COSINE', math_(t, 'MULTIPLY', math_(t, 'SUBTRACT', sep.outputs[1], math_(t, 'MULTIPLY', x, 0.12)), veins * 6.283)), 0.06); rib.node.inputs[2].default_value = 0.98
    mid = math_(t, 'MULTIPLY_ADD', math_(t, 'EXPONENT', math_(t, 'MULTIPLY', x, -22.0)), 0.55); t.links.new(rib, mid.node.inputs[2]); mul = t.nodes.new('ShaderNodeVectorMath'); mul.operation = 'SCALE'; t.links.new(c.outputs['Color'], mul.inputs[0])
    if patchy: g = t.nodes.new('ShaderNodeNewGeometry'); n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 0.75; n.inputs['Detail'].default_value = 4.0; t.links.new(g.outputs['Position'], n.inputs['Vector']); i = t.nodes.new('ShaderNodeObjectInfo'); k = math_(t, 'MULTIPLY_ADD', n.outputs[0], patchy * 3); k.node.inputs[2].default_value = 1 - patchy * 1.6; k = math_(t, 'MULTIPLY', k, math_(t, 'ADD', math_(t, 'MULTIPLY', i.outputs['Random'], patchy * 0.35), 1 - patchy * 0.17)); mid = math_(t, 'MULTIPLY', mid, k)
    t.links.new(mid, mul.inputs['Scale'])
    p = t.nodes.new('ShaderNodeBsdfPrincipled'); t.links.new(mul.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough; p.inputs['Specular IOR Level'].default_value = gloss
    b = t.nodes.new('ShaderNodeBsdfTranslucent'); bc = t.nodes.new('ShaderNodeVectorMath'); bc.operation = 'MULTIPLY'; bc.inputs[1].default_value = back; t.links.new(mul.outputs[0], bc.inputs[0]); t.links.new(bc.outputs[0], b.inputs[0]); mix = t.nodes.new('ShaderNodeMixShader'); mix.inputs[0].default_value = through; t.links.new(p.outputs[0], mix.inputs[1]); t.links.new(b.outputs[0], mix.inputs[2]); t.links.new(mix.outputs[0], out.inputs[0]); return m


def plain(name, color, rough=0.6, noise=0.0, scale=1.0, bump=0.0, attrib=False, detail=6.0, gloss=0.5):
    m, t, out = nodes(name); p = t.nodes.new('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value = rough; p.inputs['Specular IOR Level'].default_value = gloss; t.links.new(p.outputs[0], out.inputs[0]); src = None
    if attrib: src = attr(t, 'tint').outputs['Color']
    else: rgb = t.nodes.new('ShaderNodeRGB'); rgb.outputs[0].default_value = (*color, 1); src = rgb.outputs[0]
    if noise or bump:
        g = t.nodes.new('ShaderNodeTexCoord'); n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; t.links.new(g.outputs['Object'], n.inputs['Vector']); fac = n.outputs[0]
        if noise: k = math_(t, 'MULTIPLY_ADD', fac, noise * 2); k.node.inputs[2].default_value = 1 - noise; v = t.nodes.new('ShaderNodeVectorMath'); v.operation = 'SCALE'; t.links.new(src, v.inputs[0]); t.links.new(k, v.inputs['Scale']); src = v.outputs[0]
        if bump: b = t.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 1.0; b.inputs['Distance'].default_value = bump * IN; t.links.new(fac, b.inputs['Height']); t.links.new(b.outputs[0], p.inputs['Normal'])
    t.links.new(src, p.inputs['Base Color']); return m


def mesh(name, geo, mat, smooth_=True):
    V, Q, C, U = geo.done() if isinstance(geo, Geo) else geo; me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', (V * IN).astype(np.float32).ravel()); me.loops.add(len(Q) * 4); me.loops.foreach_set('vertex_index', Q.astype(np.int32).ravel()); me.polygons.add(len(Q)); me.polygons.foreach_set('loop_start', np.arange(0, len(Q) * 4, 4, dtype=np.int32)); me.polygons.foreach_set('use_smooth', np.full(len(Q), smooth_)); a = me.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', C.astype(np.float32).ravel()); b = me.attributes.new('luv', 'FLOAT_VECTOR', 'POINT'); b.data.foreach_set('vector', np.concatenate([U, np.zeros((len(U), 1))], 1).astype(np.float32).ravel()); me.update(); me.materials.append(mat); return me


def put(me, x=0, y=0, z=0, rot=0.0, s=1.0, layer=None, hold=None):
    o = bpy.data.objects.new(me.name, me); o.location = (x * IN, y * IN, z * IN); o.rotation_euler = (0, 0, rot); o.scale = (s, s, s) if np.isscalar(s) else s; (hold or ALL).objects.link(o)
    if layer is not None: o['layer'] = layer
    return o


def boxes(name, B, mat, layer):
    """[x0, x1, y0, y1, z0, z1] each, as one object, its edges eased"""
    G = Geo()
    for x0, x1, y0, y1, z0, z1 in B: V = np.array([[x, y, z] for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], float); G.add(V, np.array([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]), np.array([1, 1, 1, 1.0]), np.zeros((8, 2)))
    o = put(mesh(name, G, mat, False), layer=layer); b = o.modifiers.new('ease', 'BEVEL'); b.width = 0.18 * IN; b.segments = 2; b.limit_method = 'NONE'; return o


# ---------------------------------------------------------------------------------------------- sky, with a few clouds
def noise2(x, y, seed):
    """smooth noise at any points, several octaves added up"""
    r = np.random.default_rng(seed); T = r.random((256, 256)); out = np.zeros_like(x); amp, f, tot = 1.0, 1.0, 0.0
    for o in range(7): u, v = x * f + 17.3 * o, y * f + 9.1 * o; i, j = np.floor(u).astype(int), np.floor(v).astype(int); a, b = u - i, v - j; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b); out += amp * ((T[j & 255, i & 255] * (1 - a) + T[j & 255, (i + 1) & 255] * a) * (1 - b) + (T[(j + 1) & 255, i & 255] * (1 - a) + T[(j + 1) & 255, (i + 1) & 255] * a) * b); tot += amp; amp *= 0.52; f *= 2.03
    return out / tot


def sky(D):
    d = unit(D); z = np.clip(d[..., 2], 0, 1); k = (1 - z) ** 5.0; c = ZENITH * (1 - k[..., None]) + HORIZON * k[..., None]; s = np.clip((d * SUN).sum(-1), 0, 1); c = c + np.array([1.0, 0.95, 0.84]) * (GLOW * s ** 12)[..., None]
    q = 1 / np.maximum(z, 0.035); x, y = d[..., 0] * q * 0.55, d[..., 1] * q * 0.55; n = noise2(x + 0.3 * noise2(x * 2, y * 2, 5), y, SEED + 11); n2 = noise2(x + SUN[0] * 0.05, y + SUN[1] * 0.05, SEED + 11); cover = smooth(0.55, 0.68, n) * smooth(0.03, 0.16, z); shade = np.clip(1.0 - (n2 - 0.5) * 1.6, 0.55, 1.1); white = np.array([17.5, 17.6, 17.8]) * shade[..., None] * (1 + 0.35 * s ** 4)[..., None]
    return np.where((d[..., 2] >= -0.02)[..., None], c * (1 - cover * 0.86)[..., None] + white * (cover * 0.86)[..., None], np.array([1.3, 1.4, 0.9]))


def world():
    W, H = 2048, 1024; j, i = np.mgrid[0:H, 0:W]; ph = math.pi - 2 * math.pi * (i + 0.5) / W; th = math.pi - math.pi * (j + 0.5) / H; D = np.stack([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)], -1); px = np.concatenate([sky(D), np.ones((H, W, 1))], -1).astype(np.float32); im = bpy.data.images.new('sky', W, H, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(px.ravel()); im.update(); im.pack()
    w = bpy.data.worlds.new('sky'); w.use_nodes = True; SC.world = w; t = w.node_tree; e = t.nodes.new('ShaderNodeTexEnvironment'); e.image = im; e.interpolation = 'Cubic'; t.links.new(e.outputs[0], t.nodes['Background'].inputs[0]); w.cycles.sampling_method = 'AUTOMATIC'
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = SUNLIGHT[0]; l.color = tuple(c / SUNLIGHT[0] for c in SUNLIGHT); l.angle = 0.0095; o = bpy.data.objects.new('sun', l); ALL.objects.link(o); from mathutils import Vector; o.rotation_euler = Vector(SUN).to_track_quat('Z', 'Y').to_euler()


# ---------------------------------------------------------------------------------------------- the ground, the fence, the beds
def edge(s): return 46 + 7 * np.sin(s / 41.0) + 4 * np.sin(s / 17.0 + 1.3)          # how deep a bed is, along a fence


def lawn(which, blade_m):
    """grass in foot-square patches, cut to the edges of the beds and slabs"""
    F = FENCE; x0, x1 = (F['x0'], -7.0) if which == 'front' else (451.0, F['x1']); slab = [(-67, -7, 56, 116)] if which == 'front' else [(451, 559, 14, 122)]
    def ok(x, y): e = np.minimum.reduce([x - F['x0'] - edge(y), F['x1'] - edge(y) - x, y - F['y0'] - edge(x), F['y1'] - edge(x) - y]) > 0; return e & np.logical_and.reduce([~((x > a) & (x < b) & (y > c) & (y < d)) for a, b, c, d in slab])
    def patch(n):
        K = 4; p = np.concatenate([rng.random((n, 2)) * 12, np.zeros((n, 1))], 1); az = rng.random(n) * 6.28; l = rng.uniform(1.7, 3.3, n); e0 = rng.uniform(0.95, 1.5, n); t = np.linspace(0, 1, K); e = e0[:, None] - rng.uniform(0.3, 1.5, n)[:, None] * t; D = np.stack([np.cos(e) * np.cos(az)[:, None], np.cos(e) * np.sin(az)[:, None], np.sin(e)], -1); P = p[:, None] + np.concatenate([np.zeros((n, 1, 3)), np.cumsum(D[:, 1:], 1)], 1) * (l / (K - 1))[:, None, None]; S = np.stack([-np.sin(az), np.cos(az), 0 * az], -1); W = 0.125 * (1 - t ** 3)[None] * np.ones((n, 1)) + 0.012; G = Geo(); C = tint(GREEN['grass'], n, 0.26, 0.16); dry = rng.random(n) < 0.05; C[dry, :3] = np.array([0.22, 0.17, 0.07]); ribbons(G, P, np.repeat(S[:, None], K, 1), np.repeat(np.cross(S, D[:, 0])[:, None], K, 1), W, C, 0.0, True); return G
    many = [mesh(f'grass{k}', patch(430), blade_m) for k in range(9)]; X = np.arange(x0, x1, 12.0); Y0 = 56.0 if which == 'front' else 14.0; Y = Y0 + 12.0 * np.arange(math.floor((F['y0'] - Y0) / 12), math.ceil((F['y1'] - Y0) / 12)); c = 0
    if which == 'front': X = -67.0 + 12.0 * np.arange(math.floor((x0 + 67) / 12), 5)
    for x in X:
        for y in Y:
            q = ok(np.array([x + 0.5, x + 11.5, x + 0.5, x + 11.5, x + 6]), np.array([y + 0.5, y + 0.5, y + 11.5, y + 11.5, y + 6]))
            if q.all(): put(many[int(rng.integers(9))], x + 6, y + 6, F['bottom'], int(rng.integers(4)) * math.pi / 2, layer='back').location; o = ALL.objects[-1]; r = o.rotation_euler[2]; o.location = ((x + 6 - 6 * math.cos(r) + 6 * math.sin(r)) * IN, (y + 6 - 6 * math.sin(r) - 6 * math.cos(r)) * IN, F['bottom'] * IN); c += 1
            elif q.any(): V, Q, C, U = patch(430).done(); n = len(V) // 8; b = V.reshape(n, 8, 3); keep = ok(b[:, 0, 0] + x, b[:, 0, 1] + y); G = Geo(); k = int(keep.sum()); base = (np.arange(k)[:, None] * 4 + np.arange(3)[None]) * 2; G.add(b[keep], np.stack([base, base + 1, base + 3, base + 2], -1), C.reshape(n, 8, 4)[keep], U.reshape(n, 8, 2)[keep]); put(mesh('edge', G, blade_m), x, y, F['bottom'], layer='back')
    return c


def ground(which):
    F = FENCE; soil = plain('soil', (0.055, 0.033, 0.020), 0.95, 0.45, 9.0, 1.2); turf = plain('turf', (0.050, 0.062, 0.018), 0.95, 0.4, 14.0); far = plain('far', (0.11, 0.135, 0.06), 0.95, 0.3, 1.5); conc = plain('concrete', (0.40, 0.385, 0.35), 0.85, 0.16, 7.0, 0.06); G = lambda x0, x1, y0, y1, z: Geo().add(np.array([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], float), np.array([[0, 1, 2, 3]]), np.array([1, 1, 1, 1.0]), np.zeros((4, 2)))
    put(mesh('far', G(-5000, 5400, -5000, 5000, F['bottom'] - 2), far), layer='back'); put(mesh('turf', G(F['x0'], F['x1'], F['y0'], F['y1'], F['bottom']), turf), layer='back')
    for a in ((F['x0'], F['x0'] + 56, F['y0'], F['y1']), (F['x1'] - 56, F['x1'], F['y0'], F['y1']), (F['x0'], F['x1'], F['y0'], F['y0'] + 56), (F['x0'], F['x1'], F['y1'] - 56, F['y1'])): put(mesh('bed', G(*a, F['bottom'] + 0.35 + 0.02 * (a[1] - a[0] > 60)), soil), layer='back')
    n = 5200; chip = Geo(); side = rng.random(n); y = rng.uniform(F['y0'], F['y1'], n); xf = F['x0'] + rng.random(n) * 52 if which == 'front' else F['x1'] - rng.random(n) * 52; x = xf.copy(); m = side < 0.45; lo, hi = (F['x0'], -7) if which == 'front' else (451, F['x1']); x[m] = rng.uniform(lo, hi, m.sum()); y[m] = np.where(rng.random(m.sum()) < 0.5, F['y0'] + rng.random(m.sum()) * 52, F['y1'] - rng.random(m.sum()) * 52); az = rng.random(n) * 6.28; D = np.stack([np.cos(az), np.sin(az), rng.normal(0, 0.25, n)], -1); S = np.stack([-np.sin(az), np.cos(az), rng.normal(0, 0.3, n)], -1); l = rng.uniform(0.6, 1.9, n); P = np.stack([x, y, np.full(n, F['bottom'] + 0.7)], -1)[:, None] + D[:, None] * (l[:, None] * np.array([-1, 0, 1]))[..., None]; ribbons(chip, P, np.repeat(S[:, None], 3, 1), np.repeat(np.cross(D, S)[:, None], 3, 1), np.repeat((l * 0.33)[:, None], 3, 1), tint((0.105, 0.055, 0.032), n, 0.35, 0.2), 0.0, True); put(mesh('chips', chip, plain('chip', (1, 1, 1), 0.9, attrib=True)), layer='back')
    boxes('stoop', [[-55, -7, 56, 116, -16, 0], [-67, -55.2, 56, 116, -16, -7]] if which == 'front' else [[451, 547, 14, 122, -16, -1], [547.2, 559, 14, 122, -16, -7]], conc, 'back')
    h = boxes('house', [[-6.8, 450.8, -7, 143, -11.9, 124]], plain('siding', (0.70, 0.68, 0.63), 0.7), 'house'); h.modifiers.clear()


def fence():
    """white vinyl boards between posts, with a rail above and below"""
    F = FENCE; vinyl = plain('vinyl', (0.80, 0.805, 0.80), 0.32, 0.02, 3.0); B = []; b, t = F['bottom'], F['top']
    def run(a0, a1, at, along_x, inward):
        n = max(1, round((a1 - a0) / 96)); st = (a1 - a0) / n
        def bx(u0, u1, d0, d1, z0, z1): lo, hi = sorted((at + inward * d0, at + inward * d1)); B.append([u0, u1, lo, hi, z0, z1] if along_x else [lo, hi, u0, u1, z0, z1])
        for k in range(n + 1): u = a0 + st * k; bx(u - 2.5, u + 2.5, -2.5, 2.5, b, t + 1.5); bx(u - 3.1, u + 3.1, -3.1, 3.1, t + 1.5, t + 2.3); bx(u - 1.9, u + 1.9, -1.9, 1.9, t + 2.3, t + 3.3)
        for k in range(n):
            u0, u1 = a0 + st * k + 2.5, a0 + st * (k + 1) - 2.5; bx(u0, u1, -0.9, 0.9, t - 6.0, t - 0.5); bx(u0, u1, -0.9, 0.9, b + 2, b + 9); m = max(1, round((u1 - u0) / 6.1)); w = (u1 - u0) / m
            for j in range(m): bx(u0 + w * j + 0.10, u0 + w * (j + 1) - 0.10, -0.42, 0.42, b + 8.5, t - 5.5)
            bx(u0, u1, -0.22, 0.22, b + 8.5, t - 5.5)
    run(F['y0'], F['y1'], F['x0'], False, 1); run(F['y0'], F['y1'], F['x1'], False, -1); run(F['x0'], F['x1'], F['y0'], True, 1); run(F['x0'], F['x1'], F['y1'], True, -1); boxes('fence', B, vinyl, 'back')


def plant(M, kinds, name, x, y, rot=None, s=1.0, layer='front', z=None):
    v = M[name][int(rng.integers(len(M[name])))]; rot = rng.random() * 6.28 if rot is None else rot
    for me in v: put(me, x, y, FENCE['bottom'] + 0.5 if z is None else z, rot, s, layer)


def grow():
    glossy, soft, matte, bark, petal = leafMat('glossy', 0.34, 0.36, 26, 0.55), leafMat('soft', 0.46, 0.44, 0.0), leafMat('fern', 0.55, 0.46, 0.0, 0.35), plain('bark', (1, 1, 1), 0.8, 0.25, 30.0, 0.12, True), leafMat('petal', 0.6, 0.5, 0.0, 0.2, (1.25, 1.1, 1.2))
    M = {}
    def make(name, n, f, leaf, *a, **k):
        M[name] = []
        for i in range(n): g = f(*a, **k); M[name].append([mesh(f'{name}{i}', x, [leaf, bark, petal][j]) for j, x in enumerate(g) if x.n])
    make('areca', 3, areca, soft, 104); make('arecaT', 2, areca, soft, 176, 12, 7); make('royal', 2, royal, soft); make('royalT', 1, royal, soft, 392, 18, 150, 8.0); make('fan', 2, fan, soft); make('paddle', 3, paddle, glossy, 80); make('monstera', 3, monstera, glossy); make('fern', 3, fern, matte); make('tuft', 4, tuft, soft)
    make('ti', 2, rosette, glossy, 19, 26, 1.7, ((0.26, 0.020, 0.055), (0.20, 0.018, 0.045), (0.10, 0.030, 0.030)), 1.5, 0.75, 20); make('croton', 3, rosette, glossy, 11, 44, 1.35, ((0.34, 0.055, 0.020), (0.40, 0.235, 0.030), (0.11, 0.155, 0.03), (0.08, 0.12, 0.03)), 1.45, 0.65, 13); make('agave', 1, rosette, soft, 17, 34, 1.5, ((0.13, 0.17, 0.12),), 1.45, 0.25, 3)
    make('tree', 2, tree, soft); make('oak', 2, tree, soft, (150, 140, 92), 150, 330, 190, 4.6, 'tree', 13); make('hedge', 2, tree, soft, (66, 60, 62), 46, 150, 150, 3.6, 'lime', 8); make('boug', 2, bougainvillea, soft); return M


def garden(which, M):
    p = lambda *a, **k: plant(M, None, *a, **k); F = FENCE
    ex = lambda d: F['x0'] + d if which == 'front' else F['x1'] - d; ox = lambda d: F['x0'] - d if which == 'front' else F['x1'] + d
    if which == 'front':
        for n, y, d, s in (('areca', -74, 24, 1.0), ('ti', -34, 20, 1.0), ('fern', -8, 27, 1.05), ('croton', 16, 33, 1.0), ('paddle', 44, 20, 1.0), ('fern', 78, 28, 1.15), ('monstera', 108, 24, 1.15), ('croton', 140, 32, 1.1), ('fan', 176, 26, 1.1), ('fern', 214, 27, 1.0), ('ti', 238, 20, 1.05), ('areca', 280, 22, 0.95), ('monstera', 330, 24, 1.1), ('fern', -112, 28, 1.0), ('monstera', -146, 24, 1.1), ('croton', -176, 30, 1.1), ('paddle', -214, 24, 1.05), ('croton', 60, 35, 0.8), ('croton', 196, 36, 0.8)): p(n, ex(d), y, s=s)
        for n, x, d, s in (('fan', -330, 26, 1.0), ('fern', -286, 26, 1.0), ('paddle', -236, 22, 0.95), ('croton', -196, 30, 1.0), ('areca', -140, 24, 0.95), ('monstera', -84, 24, 1.0), ('fern', -40, 24, 1.0)): p(n, x, F['y0'] + d, s=s); p({'fan': 'areca', 'areca': 'fan'}.get(n, n), x - 22, F['y1'] - d, s=s)
        for n, d, y, s in (('arecaT', 60, -130, 1.0), ('arecaT', 48, 60, 0.95), ('arecaT', 70, 196, 1.05), ('royal', 120, -40, 1.0), ('royal', 170, 150, 0.92), ('royal', 240, 330, 1.05), ('royal', 210, -230, 1.0), ('hedge', 60, -30, 1.0), ('hedge', 66, 130, 1.05), ('hedge', 62, 290, 1.0), ('hedge', 62, -220, 1.0), ('tree', 190, 60, 1.0), ('oak', 330, -160, 1.0), ('oak', 390, 260, 1.05), ('tree', 230, 420, 1.1), ('tree', 220, -360, 1.1), ('oak', 480, 60, 1.05)): p(n, ox(d), y, s=s, layer='back')
    else:
        for n, y, d, s in (('paddle', 26, 22, 1.05), ('fern', 58, 28, 1.05), ('croton', 84, 32, 1.05), ('monstera', 108, 24, 1.15), ('ti', 136, 20, 1.0), ('fern', 160, 28, 1.1), ('areca', 200, 24, 1.05), ('croton', 238, 32, 1.0), ('monstera', 268, 24, 1.1), ('fan', 312, 26, 1.1), ('fern', -8, 28, 1.0), ('ti', -34, 20, 1.05), ('fan', -72, 26, 1.1), ('croton', -112, 32, 1.1), ('fern', -138, 28, 1.05), ('areca', -178, 24, 1.0), ('monstera', -220, 24, 1.0), ('croton', 40, 36, 0.8), ('croton', 184, 37, 0.8)): p(n, ex(d), y, s=s)
        for n, x, d, s in (('fan', 690, 26, 1.0), ('fern', 646, 26, 1.0), ('paddle', 600, 22, 0.95), ('croton', 556, 30, 1.0), ('areca', 506, 24, 0.95)): p(n, x, F['y0'] + d, s=s); p({'fan': 'areca', 'areca': 'fan'}.get(n, n), x + 18, F['y1'] - d, s=s)
        for n, d, y, s in (('boug', 26, 150, 1.25), ('boug', 30, 218, 1.1), ('arecaT', 60, -20, 1.0), ('arecaT', 54, 292, 1.0), ('royalT', 96, SHADE, 1.0), ('royal', 150, 40, 1.0), ('royal', 210, -110, 1.05), ('royal', 240, 330, 1.0), ('hedge', 62, 70, 1.0), ('hedge', 62, -90, 1.0), ('hedge', 62, 350, 1.0), ('hedge', 70, 200, 0.9), ('tree', 200, 120, 1.0), ('oak', 340, -170, 1.0), ('oak', 390, 260, 1.0), ('tree', 230, 430, 1.1), ('tree', 220, -330, 1.1), ('oak', 480, 60, 1.0)): p(n, ox(d), y, s=s, layer='back')
    s = np.arange(F['y0'] + 56, F['y1'] - 56, 9.5)
    for y in s: p('tuft', ex(edge(y) - 6 + rng.normal(0, 1.2)), y + rng.normal(0, 1.5), s=rng.uniform(0.75, 1.1))
    lo, hi = (F['x0'] + 52, -20) if which == 'front' else (470, F['x1'] - 52)
    for x in np.arange(lo, hi, 9.5): p('tuft', x, F['y0'] + edge(x) - 6, s=rng.uniform(0.75, 1.1)); p('tuft', x, F['y1'] - edge(x) + 6, s=rng.uniform(0.75, 1.1))


# ---------------------------------------------------------------------------------------------- pictures
def setup(spp):
    r = SC.render; r.engine = 'CYCLES'; c = SC.cycles; c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 8; c.diffuse_bounces = 4; c.transmission_bounces = 6; c.glossy_bounces = 2; c.sample_clamp_indirect = 40; c.pixel_filter_type = 'BLACKMAN_HARRIS'; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '32'; r.image_settings.color_mode = 'RGBA'; r.use_persistent_data = True; r.resolution_percentage = 100; r.threads_mode = 'AUTO'


def shoot(path):
    SC.render.filepath = path; bpy.ops.render.render(write_still=True); f = path if os.path.exists(path) else path + '.exr'; im = bpy.data.images.load(f, check_existing=False); im.colorspace_settings.name = 'Non-Color'; W, H = im.size; a = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(H, W, 4)[::-1]


def show(layer):
    for o in SC.objects:
        if o.type == 'MESH': o.visible_camera = o.get('layer') == layer


def pano(which, el, az, tmp, scale):
    v = VIEW[which]; cam = bpy.data.cameras.new('cam'); cam.type = 'PANO'; cam.panorama_type = 'EQUIRECTANGULAR'; lat0, lat1, lon = math.asin(el[0]), math.asin(el[1]), math.asin(min(az, 0.998)); cam.latitude_min, cam.latitude_max, cam.longitude_min, cam.longitude_max = lat0, lat1, -lon, lon; cam.clip_start = 0.01; cam.clip_end = 1000; o = bpy.data.objects.new('cam', cam); o.location = [c * IN for c in v['eye']]; o.rotation_euler = (math.pi / 2, 0, -math.pi / 2 if v['out'] > 0 else math.pi / 2); ALL.objects.link(o); SC.camera = o
    px = 19.0 * scale; SC.render.resolution_x = int(math.degrees(2 * lon) * px); SC.render.resolution_y = int(math.degrees(lat1 - lat0) * px); a = shoot(tmp); bpy.data.objects.remove(o); return a, (lat0, lat1, lon)


def remap(a, view, el, az, size, sub=3):
    """from even angles to even sines"""
    lat0, lat1, lon = view; H, W, _ = a.shape; w, h = size; out = np.zeros((h, w, 4), np.float32)
    for i in range(sub):
        for j in range(sub):
            u = ((np.arange(w) + (i + 0.5) / sub) / w * 2 - 1) * az; v = lerp(el[1], el[0], (np.arange(h) + (j + 0.5) / sub) / h); x = np.clip((np.arcsin(u) + lon) / (2 * lon) * W - 0.5, 0, W - 1.001); y = np.clip((lat1 - np.arcsin(v)) / (lat1 - lat0) * H - 0.5, 0, H - 1.001); x0, y0 = x.astype(int), y.astype(int); fx, fy = (x - x0)[None, :, None], (y - y0)[:, None, None]; A = a[y0][:, x0] * (1 - fx) + a[y0][:, x0 + 1] * fx; B = a[y0 + 1][:, x0] * (1 - fx) + a[y0 + 1][:, x0 + 1] * fx; out += (A * (1 - fy) + B * fy) / sub ** 2
    return out


def encode(c): c = np.clip(c / FULL, 0, None); c = np.where(c < 0.7, c, 0.7 + 0.3 * (1 - np.exp(-(c - 0.7) / 0.3))); return (np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - 0.055) * 255 + 0.5).clip(0, 255).astype(np.uint8)


def spread(rgb, alpha, n=24):
    """colour carried a little way into the clear parts, so edges do not go dark when the picture is made smaller"""
    c, w = rgb * alpha[..., None], alpha.copy(); out = np.where(w[..., None] > 1e-3, rgb, 0); known = w > 1e-3
    for _ in range(n):
        k = known.astype(np.float32); s = np.zeros_like(out); t = np.zeros_like(k)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): s += np.roll(out * k[..., None], (dy, dx), (0, 1)); t += np.roll(k, (dy, dx), (0, 1))
        new = (~known) & (t > 0); out[new] = s[new] / t[new][:, None]; known |= new
    return out


def main():
    out = A[0]; want = [w for w in ('front', 'rear', 'leaves') if w in A[1:]] or ['front', 'rear', 'leaves']; os.makedirs(out, exist_ok=True); tmp = os.path.join(out, '_tmp.exr'); scale = 0.4 if DRAFT else 1.0; spp = 24 if DRAFT else 96
    world(); fence(); M = grow(); SC.view_settings.view_transform = 'Raw'; start = rng.bit_generator.state
    for which in want:
        side = 'rear' if which == 'leaves' else which
        if which == 'leaves': rng.bit_generator.state = start      # the same shade whichever pictures are asked for
        for o in [o for o in SC.objects if o.type == 'MESH' and o.name.split('.')[0] != 'fence']: bpy.data.objects.remove(o)
        ground(side); n = 0 if which == 'leaves' else lawn(side, bpy.data.materials.get('blade') or leafMat('blade', 0.45, 0.38, 0.0, 0.4, patchy=0.42)); garden(side, M); setup(spp); sz = lambda s: (int(s[0] * scale), int(s[1] * scale)); print(which, len(SC.objects), 'objects,', n, 'lawn patches', flush=True)
        if which == 'leaves':                                     # looking from the window toward the sun: where its light is stopped
            hw, hh = 26.65, 20.65; c = np.array([449.2, 67.9, 58.7]); right = unit(np.cross(Z, SUN)); top = np.cross(SUN, right); ex = max(abs(b * hh * top[2] + a * hw * top[1]) for a in (-1, 1) for b in (-1, 1)) ; ex, ey = [max(abs(a * hw * v[1] + b * hh * v[2]) for a in (-1, 1) for b in (-1, 1)) + 0.06 / IN for v in (right, top)]
            from mathutils import Matrix
            cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 2 * max(ex, ey) * IN; cam.clip_end = 100; o = bpy.data.objects.new('cam', cam); m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = -right, top, -SUN, (c + SUN * 14) * IN; o.matrix_world = Matrix(m.tolist()); ALL.objects.link(o); SC.camera = o; SC.render.film_transparent = True; show('back'); SC.render.resolution_x, SC.render.resolution_y = (160, int(160 * ey / ex)) if ex >= ey else (int(160 * ex / ey), 160); SC.cycles.use_denoising = False; a = shoot(tmp)[..., 3]; bpy.data.objects.remove(o); SC.render.film_transparent = False
            a = a[:, ::-1]; r = 2.2 * 160 / (2 * max(ex, ey)); k = np.exp(-0.5 * (np.arange(-24, 25) / (r * 0.6)) ** 2); k /= k.sum(); f = lambda v: np.convolve(np.pad(v, 24, 'edge'), k, 'valid'); a = np.apply_along_axis(f, 0, np.apply_along_axis(f, 1, a)); print('leaves stop', a.mean()); Image.fromarray(((1 - a) * 255 + 0.5).astype(np.uint8)).resize((96, 96), 1).save(os.path.join(out, 'leaves.webp'), quality=90); continue
        show('back'); SC.render.film_transparent = False; a, v = pano(side, EL, 1.0, tmp, scale); b = remap(a, v, EL, 1.0, sz(SIZE)); np.save(os.path.join(out, f'_{side}.npy'), b.astype(np.float16)); Image.fromarray(encode(b[..., :3])).save(os.path.join(out, side + '.webp'), quality=78, method=6)
        show('front'); SC.render.film_transparent = True; a, v = pano(side, EL_FG, AZ_FG, tmp, scale); b = remap(a, v, EL_FG, AZ_FG, sz(SIZE_FG)); al = b[..., 3].clip(0, 1); rgb = spread(b[..., :3] / np.maximum(al, 1e-3)[..., None], al); np.save(os.path.join(out, f'_{side}-plants.npy'), b.astype(np.float16)); Image.fromarray(np.dstack([encode(rgb), (al * 255 + 0.5).astype(np.uint8)])).save(os.path.join(out, side + '-plants.webp'), quality=76, alpha_quality=80, method=6, exact=True); SC.render.film_transparent = False
    if os.path.exists(tmp): os.remove(tmp)


main()
