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
rd = lambda n: np.fromfile(f'{src}/{n}.f32', np.float32).reshape(H, W, 3)
mask = np.fromfile(src + '/lm_mask.u8', np.uint8).reshape(H, W)
good = mask == 2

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
    e, ok = grow(rd('lm_' + name), good, 6)
    e = np.maximum(clean(flood(e, ok)), 0); e, ok = grow(e, good, 6); e = np.maximum(flood(e, ok), 0)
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
    d, ok = grow(rd('lm_' + name), good, 6); d = clean(np.clip(flood(d, ok), -1, 1), True)
    d = d.reshape(H // 2, 2, W // 2, 2, 3).mean((1, 3)); half.append((np.clip(d * .5 + .5, 0, 1) * 255 + .5).astype(np.uint8))
save(np.concatenate(half, 0), 'dir', quality=82)
print(look, f'{W}x{H}', 'KB', size)
