"""Cleans the baked light and writes it as the page's pictures.
   python maps.py <bakeDir> <outDir> <look>
Writes <look>-day.webp and <look>-elec.webp (the light, as a square root of its share of a slowly varying ceiling),
<look>-m.webp (that ceiling, lossless: red for day, green for electric, log2 from -14 to 6 over 1/8 the size) and
<look>-dir.webp (the way the light comes: day in the top half, electric below, half the size)."""
import json, os, sys
import numpy as np
from PIL import Image
import pyoidn as o

src, out, look = sys.argv[1:4]
A = json.load(open(src + '/scene.json'))['atlas']; W, H = A['W'], A['H']; BL = 8; mh, mw = H // BL, W // BL
whose = np.full((mh, mw), -1)            # the piece of wall, floor or ceiling that each block belongs to
for i, (x, y, w, h) in enumerate(A['rects']): whose[y // BL:(y + h) // BL, x // BL:(x + w) // BL] = i
def clear_of_leaf():
    """the last inch of the entry door's frame lies beside the shut leaf and sees only the slit round it, which would show once the
    door is open: which texels these are, and where each finds the light just clear of the leaf"""
    J = json.load(open(src + '/scene.json')); n, b = J['nv'], open(src + '/scene.bin', 'rb').read(); a, z = [], []
    pos = np.frombuffer(b, np.float32, n * 3).reshape(n, 3) / .0254; lm = np.frombuffer(b, np.float32, n * 2, n * 24).reshape(n, 2); idx = np.frombuffer(b, np.uint32, J['nt'] * 3, n * 32 + (n + 3) // 4 * 4)
    for m in J['meshes']:
        if (m['src'], m['mat'], m['zone'], m['mode']) != ('shell', 'butter', 'kit', 'lm'): continue
        for t in idx[m['i0']:m['i0'] + m['ni']].reshape(-1, 3):
            M = np.column_stack([lm[t], np.ones(3)])
            if abs(np.linalg.det(M)) < 1e-6 or np.ptp(pos[t, 0]) < 1: continue
            gx, gy, c = np.linalg.solve(M, pos[t, 0]); lo, hi = np.floor(lm[t].min(0)).astype(int), np.ceil(lm[t].max(0)).astype(int); i, j = np.meshgrid(np.arange(lo[0] - 2, hi[0] + 2), np.arange(lo[1] - 2, hi[1] + 2))
            x = gx * (i + .5) + gy * (j + .5) + c; k = (-4.5 - x) / (gx * gx + gy * gy); i2, j2 = np.round(i + gx * k).astype(int), np.round(j + gy * k).astype(int); s = x < -4.7
            a.append((j * W + i)[s]); z.append((j2 * W + i2)[s])
    a, z = np.concatenate(a or [np.zeros(0, int)]), np.concatenate(z or [np.zeros(0, int)]); ok = (mask.reshape(-1)[a] == 2) & (mask.reshape(-1)[z] == 2); return a[ok], z[ok]
def rd(n):
    e = np.fromfile(f'{src}/{n}.f32', np.float32).reshape(-1, 3); e[leaf[0]] = e[leaf[1]]
    if not np.isfinite(e).all(): sys.exit(f'{n}: the light holds numbers that are none; look for a broken point in the scene')
    return e.reshape(H, W, 3)
mask = np.fromfile(src + '/lm_mask.u8', np.uint8).reshape(H, W)
good = mask == 2; leaf = clear_of_leaf(); by_leaf = np.zeros(W * H, bool); by_leaf[leaf[0]] = True; by_leaf = by_leaf.reshape(H, W)

def grow(img, ok, steps):
    """each empty texel takes the mean of its filled neighbours, a ring at a time"""
    img = img.copy(); ok = ok.copy(); img[~ok] = 0
    for _ in range(steps):
        if ok.all(): break
        s = np.zeros_like(img); c = np.zeros(ok.shape, np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx or dy:
                    a = np.roll(np.roll(img * ok[..., None], dy, 0), dx, 1); b = np.roll(np.roll(ok, dy, 0), dx, 1)
                    s += a; c += b
        new = (~ok) & (c > 0); img[new] = s[new] / c[new][:, None]; ok |= new
    return img, ok
def mirror(img, ok, steps=8):
    """round each piece its own light goes on as in a mirror, so that the cleaner finds the same grain on both sides of an edge
    and takes it away there as well as in the middle"""
    near = np.full((H, W, 2), -1, np.int32); y, x = np.nonzero(ok); near[y, x] = np.stack([y, x], 1); yy, xx = np.mgrid[:H, :W]; best = np.where(ok, 0, 1 << 30)
    for _ in range(steps):
        was = near.copy(); had = was[..., 0] >= 0
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx or dy:
                    q = np.roll(was, (dy, dx), (0, 1)); d = np.where(q[..., 0] >= 0, (q[..., 0] - yy) ** 2 + (q[..., 1] - xx) ** 2, 1 << 30); k = ~had & (d < best); near[k] = q[k]; best[k] = d[k]
    k = near[..., 0] >= 0; a = near[k]; b = np.clip(2 * a - np.stack([yy[k], xx[k]], 1), 0, (H - 1, W - 1)); fit = ok[b[:, 0], b[:, 1]] & (whose[b[:, 0] // BL, b[:, 1] // BL] == whose[a[:, 0] // BL, a[:, 1] // BL]); b = np.where(fit[:, None], b, a)
    img = img.copy(); img[k] = img[b[:, 0], b[:, 1]]; return img, k
def flood(img, ok):
    """the rest is filled coarsely, only so that the picture compresses well"""
    if ok.all(): return img
    lv = [(img * ok[..., None], ok.astype(np.float32))]
    while min(lv[-1][1].shape) > 2:
        a, w = lv[-1]; h, k = (a.shape[0] + 1) // 2 * 2, (a.shape[1] + 1) // 2 * 2
        a = np.pad(a, ((0, h - a.shape[0]), (0, k - a.shape[1]), (0, 0))); w = np.pad(w, ((0, h - w.shape[0]), (0, k - w.shape[1])))
        lv.append((a.reshape(h // 2, 2, k // 2, 2, 3).sum((1, 3)), w.reshape(h // 2, 2, k // 2, 2).sum((1, 3))))
    cur = lv[-1][0] / np.maximum(lv[-1][1], 1e-9)[..., None]
    for a, w in lv[-2::-1]:
        up = np.repeat(np.repeat(cur, 2, 0), 2, 1)[:a.shape[0], :a.shape[1]]; k = w > 0
        cur = np.where(k[..., None], a / np.maximum(w, 1e-9)[..., None], up)
    return cur
def box(a, r):
    for ax in (0, 1):
        c = np.cumsum(np.concatenate([np.zeros_like(np.take(a, [0], ax)), a], ax), ax, dtype=np.float64); n = a.shape[ax]; i = np.arange(n); a = np.take(c, np.minimum(i + r + 1, n), ax) - np.take(c, np.maximum(i - r, 0), ax)
    return a
def rims(img):
    """the outermost texels of a wall or a floor reach a hair past the piece beside it, where a ray can find the daylight behind the
    house: they may be half as bright again as the light just inside, no more"""
    lum = img @ np.array([.2126, .7152, .0722], np.float32); g = good.astype(np.float64); inner = good & (box(g, 2) > 24.5); n = box(inner.astype(np.float64), 3)
    top = 1.5 * box(lum * inner, 3) / np.maximum(n, 1) + 1e-4; k = np.where(good & ~inner & (n > 0.5), np.minimum(1, top / np.maximum(lum, 1e-9)), 1); return (img * k[..., None]).astype(np.float32)
def specks(img):
    """one ray in a great many finds something very bright and leaves a speck; the cleaner misses those at the edge of a wall.
    What stands far above the middle value of its 5 x 5 surroundings is spread over a hand's breadth, so no light is lost"""
    lum = (img @ np.array([.2126, .7152, .0722], np.float32)).astype(np.float32); mid = np.empty_like(lum); p = np.pad(lum, 2, mode='edge')
    for y in range(0, H, 128):
        n = min(128, H - y); mid[y:y + n] = np.partition(np.stack([p[y + a:y + a + n, b:b + W] for a in range(5) for b in range(5)]), 12, axis=0)[12]
    keep = np.minimum(1, (2.2 * mid + 1e-5) / np.maximum(lum, 1e-9))[..., None]; over = img * (1 - keep) * good[..., None]
    room = box(good[..., None].astype(np.float32), 3); return (img * keep + np.where(good[..., None], box(over / np.maximum(room, 1), 3), 0)).astype(np.float32)
def groups(v):
    """runs of neighbouring numbers in a sorted list"""
    return np.split(v, np.flatnonzero(np.diff(v) > 1) + 1) if len(v) else []
def strips(g):
    """the narrow strips that make up a piece: all of it, or the legs and the head of a door's or window's casing"""
    r, c = np.flatnonzero(g.any(1)), np.flatnonzero(g.any(0))
    if not len(r): return []
    if min(len(r), len(c)) <= 16: return [(r[0], r[-1] + 1, c[0], c[-1] + 1)]
    if g.mean() > 0.45: return []            # a wall, a floor
    def runs(a):
        n = np.zeros(a.shape, int)
        for y in range(len(a)):
            for q in groups(np.flatnonzero(a[y])): n[y, q] = len(q)
        return n
    across, down = runs(g), runs(g.T).T; out = []
    for k, (legs, G) in enumerate(((g & (across <= 16) & (down > across), g), ((g & (down <= 16) & (across > down)).T, g.T))):
        for q in groups(np.flatnonzero(legs.sum(0) > 24)):
            rows = np.flatnonzero(G[:, q].all(1))
            for t in groups(rows):
                if len(t) > 24: out.append((t[0], t[-1] + 1, q[0], q[-1] + 1) if k == 0 else (q[0], q[-1] + 1, t[0], t[-1] + 1))
    return out
def even(img, ok):
    """door casings, linings and ledges are only a few texels wide, too narrow for the cleaner to tell light from noise: along
    their length each texel becomes the mean of those near it"""
    img = img.copy()
    for x, y, w, h in A['rects']:
        for r0, r1, c0, c1 in strips(ok[y:y + h, x:x + w]):
            s = (slice(y + r0, y + r1), slice(x + c0, x + c1)); v = img[s].astype(np.float64); k = ok[s].astype(np.float64); long = r1 - r0 >= c1 - c0
            if not long: v = v.transpose(1, 0, 2); k = k.T
            def run(a, sd):
                n = min(int(sd * 3) + 1, len(a) - 1); t = np.zeros_like(a)
                for d in range(-n, n + 1): t[max(0, d):len(a) + min(0, d)] += a[max(0, -d):len(a) - max(0, d)] * np.exp(-d * d / (2 * sd * sd))
                return t
            two = lambda a, sd: run(run(a, sd).swapaxes(0, 1), sd / 2.5).swapaxes(0, 1)
            mean = lambda a, sd: two(a * k[..., None], sd) / np.maximum(two(k, sd), 1e-9)[..., None]
            far = 2.6 if by_leaf[s].any() else 1            # the slit round the entry door makes that frame noisier
            v = np.minimum(v, mean(v, 6. * far) * 3)            # first tame what stands far above its surroundings, then even out the rest:
            near, wide = mean(v, 3.5 * far), mean(v, 8. * far)       # widely where that changes little, closely where the light really turns
            turn = np.clip((np.abs(near - wide).sum(-1) / np.maximum(np.abs(wide).sum(-1), 1e-9) - 0.12) / 0.16, 0, 1)[..., None]; turn = turn * turn * (3 - 2 * turn); v = wide + (near - wide) * turn
            img[s] = np.where(ok[s][..., None], v if long else v.transpose(1, 0, 2), img[s])
    return img
dev = o.Device(); dev.commit()
def clean(img, directional=False):
    img = np.ascontiguousarray(img.astype(np.float32)); res = np.zeros_like(img)
    f = o.Filter(dev, o.OIDN_FILTER_TYPE_RT_LIGHTMAP)
    f.set_image(o.OIDN_IMAGE_COLOR, img, o.OIDN_FORMAT_FLOAT3, W, H); f.set_image(o.OIDN_IMAGE_OUTPUT, res, o.OIDN_FORMAT_FLOAT3, W, H)
    f.set_bool('directional', directional) if hasattr(f, 'set_bool') else f.set('directional', directional)
    f.commit(); f.execute(); return res

os.makedirs(out, exist_ok=True); ceil = np.zeros((mh, mw, 3), np.uint8); size = {}
def save(im, name, **k):
    Image.fromarray(im).save(f'{out}/{look}-{name}.webp', method=6, **k); size[name] = os.path.getsize(f'{out}/{look}-{name}.webp') // 1024
for ch, name in enumerate(('day', 'elec')):
    e, ok = grow(even(rims(rd('lm_' + name)), good), good, 6)
    e, ok = mirror(specks(specks(e)), good); e = np.maximum(clean(flood(e, ok)), 0); e, ok = grow(e, good, 6); e = np.maximum(flood(e, ok), 0)
    top = e.max(-1).reshape(mh, BL, mw, BL).max((1, 3)); p = np.pad(top, 1, mode='edge')
    pw = np.pad(whose, 1, constant_values=-2)            # from the blocks round it too, but only those of the same piece
    top = np.max([np.where(pw[a:a + mh, b:b + mw] == whose, p[a:a + mh, b:b + mw], 0) for a in range(3) for b in range(3)], 0)
    q = np.clip(np.ceil((np.log2(np.maximum(top, 1e-9)) + 14) / 20 * 255), 0, 255).astype(np.uint8); ceil[..., ch] = q
    # the ceiling as the page will see it: smoothed between its own texels
    y = np.clip((np.arange(H) + .5) / BL - .5, 0, mh - 1); x = np.clip((np.arange(W) + .5) / BL - .5, 0, mw - 1)
    y0 = np.floor(y).astype(int); x0 = np.floor(x).astype(int); y1 = np.minimum(y0 + 1, mh - 1); x1 = np.minimum(x0 + 1, mw - 1); fy = (y - y0)[:, None]; fx = (x - x0)[None]
    Q = q.astype(np.float64); L = (Q[y0][:, x0] * (1 - fx) + Q[y0][:, x1] * fx) * (1 - fy) + (Q[y1][:, x0] * (1 - fx) + Q[y1][:, x1] * fx) * fy
    m = np.exp2(L / 255 * 20 - 14)
    save((np.sqrt(np.clip(e / m[..., None], 0, 1)) * 255 + .5).astype(np.uint8), name, quality=90)
save(ceil, 'm', lossless=True, exact=True)
half = []
for name in ('dday', 'delec'):
    d, ok = mirror(even(rd('lm_' + name) + 2, good) - 2, good); d = clean(np.clip(flood(d, ok), -1, 1), True)
    d = d.reshape(H // 2, 2, W // 2, 2, 3).mean((1, 3)); half.append((np.clip(d * .5 + .5, 0, 1) * 255 + .5).astype(np.uint8))
save(np.concatenate(half, 0), 'dir', quality=82)
print(look, f'{W}x{H}', 'KB', size)
