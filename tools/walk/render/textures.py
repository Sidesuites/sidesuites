"""Makes the walkthrough's surface pictures, from scratch and always the same.
   python textures.py <outDir> [name ...]
Colour pictures (<name>.webp): walnut (192 x 96 in), oak (96 x 96 in), stone (48 x 48 in), pan (24 x 24 in).
Reliefs (<name>-r.webp): grey, two squares side by side: how high the surface stands, and how light it is. The page turns
them into slopes (engine/load.js), so one small file does the work of three.
Everything repeats without a seam."""
import os, sys
import numpy as np
from PIL import Image

OUT = sys.argv[1]; ONLY = set(sys.argv[2:]); os.makedirs(OUT, exist_ok=True)
clip = lambda x, a=0., b=1.: np.clip(x, a, b)
def smooth(a, b, x): t = clip((x - a) / (b - a)); return t * t * (3 - 2 * t)
def norm(x): x = x - x.mean(); return x / (x.std() + 1e-9)
def noise(h, w, seed, beta=1., sx=1., sy=1., lo=0., hi=1e9):
    """repeating noise, mean 0 and spread 1. sx, sy: how many times longer its marks are across and down; lo, hi: the
    fewest and most waves in the picture"""
    r = np.random.default_rng(seed); fy = np.fft.fftfreq(h, 1 / h)[:, None] * sy; fx = np.fft.rfftfreq(w, 1 / w)[None] * sx
    f = np.sqrt(fx * fx + fy * fy); a = np.where((f >= max(lo, .5)) & (f <= hi), 1 / np.maximum(f, .5) ** beta, 0)
    return norm(np.fft.irfft2((r.standard_normal(f.shape) + 1j * r.standard_normal(f.shape)) * a, (h, w))).astype(np.float32)
def noise1(n, seed, beta=1., lo=0., hi=1e9):
    r = np.random.default_rng(seed); f = np.fft.rfftfreq(n, 1 / n); a = np.where((f >= max(lo, .5)) & (f <= hi), 1 / np.maximum(f, .5) ** beta, 0)
    return norm(np.fft.irfft((r.standard_normal(f.shape) + 1j * r.standard_normal(f.shape)) * a, n)).astype(np.float32)
def warp(img, dx, dy):
    """reads img at each pixel moved by (dx, dy) pixels, wrapping round"""
    h, w = img.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32); x = (x + dx) % w; y = (y + dy) % h; x0 = np.floor(x).astype(int) % w; y0 = np.floor(y).astype(int) % h; fx = x - np.floor(x); fy = y - np.floor(y); x1 = (x0 + 1) % w; y1 = (y0 + 1) % h
    if img.ndim == 3: fx = fx[..., None]; fy = fy[..., None]
    return (img[y0, x0] * (1 - fx) + img[y0, x1] * fx) * (1 - fy) + (img[y1, x0] * (1 - fx) + img[y1, x1] * fx) * fy
def blur(a, sx, sy=None):
    sy = sx if sy is None else sy; h, w = a.shape[:2]; fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.rfftfreq(w)[None]; g = np.exp(-2 * np.pi ** 2 * ((fx * sx) ** 2 + (fy * sy) ** 2))
    if a.ndim == 3: return np.stack([np.fft.irfft2(np.fft.rfft2(a[..., k]) * g, (h, w)) for k in range(a.shape[2])], -1).astype(np.float32)
    return np.fft.irfft2(np.fft.rfft2(a) * g, (h, w)).astype(np.float32)
def srgb(x): x = clip(x); return np.where(x <= .0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-9), 1 / 2.4) - .055)
def lin(h): c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def tone_to(img, mean): return img * (np.array(mean) / img.mean((0, 1)))          # to the light the baker counts on (look.mjs)
def save_colour(img, name, q):
    Image.fromarray((srgb(img) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6); print(f'{name}.webp', img.shape[1], 'x', img.shape[0], os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
def save_relief(height, tone, name, q=82):
    """height 0..1; tone around 0, -1..1"""
    a = np.concatenate([clip(height), clip(tone * .5 + .5)], 1); b = (a * 255 + .5).astype(np.uint8); Image.fromarray(np.stack([b] * 3, -1)).save(f'{OUT}/{name}-r.webp', quality=q, method=6); print(f'{name}-r.webp', a.shape[1], 'x', a.shape[0], os.path.getsize(f'{OUT}/{name}-r.webp') // 1024, 'KB')
def unit(x, lo=.5, hi=99.5): a, b = np.percentile(x, [lo, hi]); return clip((x - a) / (b - a))

# ------------------------------------------------------------------------------------------------ wood
def ramp(t, stops):
    t = clip(t); xs = np.array([s[0] for s in stops]); cs = np.array([s[1] for s in stops]); return np.stack([np.interp(t, xs, cs[:, k]) for k in range(3)], -1)
def rings(n, seed, least, most, power=1.):
    """a row of growth rings across n pixels, wrapping: how far through its ring each pixel is, and which ring"""
    r = np.random.default_rng(seed); e = [0.]
    while e[-1] < n: e.append(e[-1] + least + (most - least) * r.random() ** power)
    e = np.array(e) * (n / e[-1]); k = np.searchsorted(e, np.arange(n) + .5) - 1; return ((np.arange(n) + .5 - e[k]) / (e[k + 1] - e[k])).astype(np.float32), k
def walnut():
    """quarter-cut veneer on 48 in panels, grain upright: fine dark lines of uneven spacing, wide slow bands of colour, and
    a faint shimmer across the grain"""
    W, H = 4096, 1024; ppi = W / 192; r = np.random.default_rng(11); acc = np.zeros((H, W, 3), np.float32); x0 = 0; panel = int(48 * ppi)
    leaves = []
    for p in range(4):
        k = [4, 5, 4, 5][p]; cut = np.sort(np.linspace(0, 1, k + 1)[1:-1] + r.uniform(-.03, .03, k - 1)); leaves += [(p * panel + int(a * panel), p * panel + int(b * panel)) for a, b in zip([0, *cut], [*cut, 1])]
    for i, (a, b) in enumerate(leaves):
        n = 2048; s = 100 + i; t, id = rings(n, s, 1.6, 9.0, 1.6); ring = np.random.default_rng(s + 7).random(id.max() + 2)[id]; nxt = np.random.default_rng(s + 7).random(id.max() + 2)[id + 1]
        body = ring * (1 - t) + nxt * t; dark = np.exp(-((1 - t) / .16)) * (.35 + .65 * np.random.default_rng(s + 9).random(id.max() + 2)[id])
        slow = noise1(n, s + 1, 1.0, 1, 40); mid = noise1(n, s + 2, .6, 30, 260)
        line = .52 + .050 * slow + .058 * mid + .105 * (body - .5) - .135 * dark
        w = b - a; y, x = np.mgrid[0:H, 0:w].astype(np.float32)
        bend = noise(H, 256, s + 3, 1.6, .25, 1., 1, 5) * 7 + noise(H, 256, s + 4, 1., .2, 1., 4, 16) * .8            # the lines wander a little on their way up
        bx = bend[:, (np.arange(w) * 256 // max(w, 1)) % 256]; start = np.random.default_rng(s + 5).integers(0, n - w - 60) if n > w + 60 else 0
        u = np.clip(x + start + bx + 20, 0, n - 2); k = u.astype(int); f = u - k; v = line[k] * (1 - f) + line[k + 1] * f
        fade = noise(H, w, s + 6, .9, .5, 26., 1, 200)
        v = v + .045 * fade * (1 + (v < .42)) ; tint = noise1(n, s + 8, 1.2, 1, 24)[k]
        c = ramp(v, [(0, [.026, .0125, .0088]), (.26, [.066, .0320, .0205]), (.5, [.128, .066, .0425]), (.72, [.188, .105, .070]), (1, [.27, .165, .115])])
        c = c * (1 + np.stack([.02 * tint, -.010 * tint, -.035 * tint], -1)) * (1 + .045 * np.random.default_rng(s + 10).standard_normal()) ; acc[:, a:b] = c
    fib = noise(H, W, 31, .55, .35, 30., 60, 1700); shim = noise(H, W, 32, 1.1, .35, 1.1, 14, 170) * smooth(-1.2, 1.4, noise(H, W, 33, 1.4, .8, 1., 2, 9))
    acc *= (1 + .085 * fib + .038 * shim)[..., None]
    x = np.arange(W) + .5; d = np.abs((x + panel / 2) % panel - panel / 2) / ppi; acc *= (1 - .80 * np.exp(-(d / .045) ** 2) - .12 * np.exp(-(d / .16) ** 2))[None, :, None]
    save_colour(tone_to(acc, [.108, .0575, .0390]), 'walnut', 80)
def board(w, h, ppi, s, cathedral):
    """one oak board seen from above, grain along w: rings of a log cut by the saw, soft at their edges, with the brown
    smudges, mineral streaks, pores and knots of a rustic grade. Gives how light it is, and its pores on their own"""
    r = np.random.default_rng(s); y, x = np.mgrid[0:h, 0:w].astype(np.float32); X = x / ppi; Y = y / ppi; L = w / ppi; B = h / ppi
    def slow(k, sd, sx=1., sy=1., hi=40): n = noise(max(8, h // 4), max(16, w // 4), s * 31 + k, sd, sx, sy, 1, hi); return blur(np.repeat(np.repeat(n, 4, 0), 4, 1)[:h, :w] if n.shape[0] * 4 >= h and n.shape[1] * 4 >= w else n[np.minimum(y.astype(int) // 4, n.shape[0] - 1), np.minimum(x.astype(int) // 4, n.shape[1] - 1)], 2, 2)
    mid = B * r.uniform(.25, .75) if cathedral else B * r.uniform(-1.3, -.4); depth = r.uniform(.6, 1.5) if cathedral else r.uniform(1.5, 3.2)
    tilt = r.uniform(.035, .075) * r.choice([-1, 1]) if cathedral else r.uniform(-.008, .008); wave = noise1(w, s + 5, 1.8, 1, 4) * .22 + noise1(w, s + 6, 1.4, 3, 12) * .06
    D = depth + (X - L / 2) * tilt + wave[None] * (1.5 if cathedral else .5); rad = np.sqrt((Y - mid + .12 * noise1(w, s + 7, 1.7, 1, 6)[None]) ** 2 + D * D) + .060 * slow(1, 1.5, .22, 1.) + .016 * slow(2, 1.2, .12, 1.)
    knots = []
    for _ in range(int(r.choice([0, 1, 2], p=[.42, .43, .15]))):                                                             # knots, and the grain that runs round them
        kx, ky, kr = r.uniform(.10, .90) * L, r.uniform(.15, .85) * B, r.uniform(.55, 1.25); q = np.hypot((X - kx) / 2.4, Y - ky) / kr; rad = rad + .34 * kr * np.exp(-(q / .46) ** 2); knots.append((q, np.hypot((X - kx) / 6.5, Y - ky) / kr))
    ph = rad / r.uniform(.24, .46); k = np.floor(ph).astype(int); t = ph - k; tab = r.random(4096); a = tab[k % 4096]; a2 = tab[(k + 1) % 4096]
    body = (a * (1 - smooth(.55, 1., t)) + a2 * smooth(.55, 1., t)) - .5; late = np.exp(-((1 - t) / .26) ** 1.5) * (.25 + a * a * 1.3) + np.exp(-(t / .12) ** 1.4) * (.25 + a * a * 1.3) * .8      # each ring darkens toward its end, some hardly at all
    show = smooth(-1.1, 1.2, slow(4, 1.3, .45, .8, 24)); pores = noise(h, w, s + 11, .22, 30., 1., 40, 1600)                    # the figure comes and goes along a board
    smudge = .75 * slow(5, 1.1, 1.5, 1., 30) + .65 * slow(7, 1.2, .55, 1., 12); dark = smooth(.30, 2.5, smudge); pale = smooth(.4, 2.3, -smudge); vein = noise(h, w, s + 15, .75, 42., 1., 6, 240); mineral = smooth(1.5, 3.0, vein) * smooth(-.1, 1.3, slow(6, 1.2, .8, 1., 14))
    fib = noise(h, w, s + 12, .5, 46., 1., 24, 1500); v = .63 + .022 * slow(3, 1.5, .5) + .060 * body - .120 * late * (.20 + .80 * show) - .165 * dark + .050 * pale - .15 * mineral + .019 * fib + .020 * noise(h, w, s + 14, .9, 60., 1., 3, 60)
    v = v - .050 * smooth(1.3, 2.8, pores) * (.30 + late)
    for q, q2 in knots: v = v - .40 * np.exp(-(q / .15) ** 2) - .16 * np.exp(-(q / .32) ** 2) - .115 * np.exp(-(q2 / .52) ** 2) * (.55 + .45 * smooth(-1, 1.5, vein))
    return v, pores
def oak():
    N = 2048; ppi = N / 96; rows = 13; r = np.random.default_rng(5); v = np.zeros((N, N), np.float32); po = np.zeros((N, N), np.float32); tint = np.zeros((N, N, 3), np.float32); hgt = np.ones((N, N), np.float32); edge = np.round(np.linspace(0, N, rows + 1)).astype(int); last = 0; yy = np.arange(N) + .5; xx = np.arange(N) + .5; seam = np.zeros((N, N), np.float32)
    for j in range(rows):
        a, b = edge[j], edge[j + 1]; last = (last + r.uniform(12, 36)) % 48; off = int(last * ppi)
        for i in range(2):
            w = N // 2; s = 1000 + j * 10 + i; bd, pr = board(w, b - a, ppi, s, r.random() < .55); cols = (np.arange(w) + off + i * w) % N; ix = np.ix_(range(a, b), cols); v[ix] = bd + r.normal(0, .042); po[ix] = pr; g = r.normal(0, 1); tint[ix] = np.array([.014, 0, -.030]) * g
            d = np.minimum(np.arange(w) + .5, w - np.arange(w) - .5) / ppi; hgt[ix] = np.minimum(hgt[ix], smooth(.0, .085, d)[None]); seam[ix] = np.maximum(seam[ix], np.exp(-(d / .036) ** 2)[None])
        d = np.minimum(np.abs(yy - a), np.abs(yy - b)); d = np.minimum(d, np.minimum(np.abs(yy - a - N), np.abs(yy - b + N))) / ppi; m = (yy > a) & (yy < b); hgt[m] = np.minimum(hgt[m], smooth(0, .085, d[m])[:, None]); seam[m] = np.maximum(seam[m], np.exp(-(d[m] / .036) ** 2)[:, None])
    c = ramp(v - .20 * seam, [(0, [.060, .036, .021]), (.2, [.140, .086, .050]), (.38, [.270, .184, .115]), (.52, [.395, .295, .200]), (.64, [.495, .392, .290]), (.78, [.585, .485, .375]), (1, [.70, .61, .50])]) * (1 + tint)
    save_colour(tone_to(c, [.410, .312, .226]), 'oak', 80)
    M = 1024; grain = v - blur(v, 5, 2.2); pit = smooth(1.2, 2.6, po); h = clip(hgt * .80 + grain * .9 - .075 * pit + .06 * noise(N, N, 77, 1.1, 2.5, 1, 6, 60) * .12, 0, 1.2); h = h.reshape(M, 2, M, 2).mean((1, 3)); t = (-grain * 1.4).reshape(M, 2, M, 2).mean((1, 3)); save_relief(h, t, 'oak', 80)
def wood():
    """the fine grain laid over every wood: pores as short dark dashes, and the fibres between them (across, along)"""
    H, W = 1024, 512; p = noise(H, W, 41, .15, 1., 26., 40, 250); q = noise(H, W, 42, .2, 1., 14., 60, 256); band = smooth(-.9, 1.1, noise(H, W, 43, .8, 1., 40., 2, 26)); pores = smooth(1.15, 2.3, p + .55 * band) ; f = noise(H, W, 44, .6, 1., 34., 12, 256); ln = noise(H, W, 45, .7, 1., 60., 3, 60)
    save_relief(clip(.72 - .55 * pores + .045 * q + .05 * f), clip(-.62 * pores + .11 * f + .09 * q + .15 * ln, -1, 1), 'wood', 80)

# ------------------------------------------------------------------------------------------------ stone and boards
def stone():
    """split-face ledger stone, as the backsplash has: long thin stones of beige limestone, one, two or three to a course so
    that the joints do not line up, each standing out by its own amount and shading the one below"""
    N = 2048; ppi = N / 48; r = np.random.default_rng(23); ys = [0.]
    while ys[-1] < 48: ys.append(ys[-1] + r.uniform(1.9, 3.1))
    ys = np.array(ys) * (48 / ys[-1]); H = np.zeros((N, N), np.float32); C = np.zeros((N, N, 3), np.float32); G = np.zeros((N, N), np.float32)
    pal = [lin(h) for h in ('#d6c3a4', '#cdb691', '#c0a681', '#b39877', '#ddceb4', '#bfae96', '#a88f70', '#e4d8c2', '#b7a894', '#c7b08e')]; pr = np.array([.16, .13, .12, .10, .13, .10, .06, .08, .06, .06]); pr /= pr.sum(); mid = (np.array(pal) * pr[:, None]).sum(0)
    big = noise(N, N, 51, 1.7, 1.6, 1., 6, 90); rough = noise(N, N, 52, 1.0, 1.5, 1., 40, 900); chip = noise(N, N, 53, 1.3, 1., 1.5, 24, 260); lay = noise(N, N, 54, .85, 9., 1., 60, 700); vein = noise(N, N, 55, 1.2, 6., 1., 12, 220)
    def one(ja, jb, ia, ib):
        rows = np.arange(ja, jb) % N; cols = np.arange(ia, ib) % N; y, x = np.meshgrid(np.arange(jb - ja) + .5, np.arange(ib - ia) + .5, indexing='ij'); w, h = ib - ia, jb - ja; g = np.ix_(rows, cols)
        wob = chip[g] * 1.5 + rough[g] * .5; e = np.minimum(np.minimum(x, w - x) + wob * 1.2, np.minimum(y, h - y) + wob) / ppi; out = r.uniform(.12, .95)
        tip = (x / w - .5) * r.uniform(-.22, .22) + (y / h - .5) * r.uniform(-.26, .26); face = out + tip + .05 * big[g] + .045 * rough[g] + .06 * lay[g] + .05 * chip[g]; k = smooth(-.03, .13, e)
        H[g] = clip(face * k ** .7, 0, 1.3); col = (pal[r.choice(len(pal), p=pr)] * .58 + mid * .42) * r.uniform(.89, 1.09); rust = smooth(.9, 2.6, vein[g] + .3 * big[g])[..., None] * r.uniform(.1, .6); C[g] = (col * (1 - .35 * rust) + np.array([.34, .205, .105]) * .35 * rust) * (1 + .05 * big[g] + .045 * rough[g] + .055 * lay[g])[..., None]; G[g] = smooth(-.03, .05, e)
    for a, b in zip(ys[:-1], ys[1:]):
        xs = [0.]
        while xs[-1] < 48: xs.append(xs[-1] + r.uniform(4.0, 13.0))
        xs = np.array(xs) * (48 / xs[-1]); off = r.uniform(0, 48); lift = r.uniform(-.22, .22, len(xs)); lift[-1] = lift[0]; q = lambda v: int(round(v * ppi))
        for c, d in zip(xs[:-1], xs[1:]):
            n = r.choice([1, 2, 3], p=[.30, .52, .18]); cut = np.sort(np.linspace(0, 1, n + 1)[1:-1] + r.uniform(-.13, .13, n - 1)); ed = [0, *cut, 1]
            for u, v in zip(ed[:-1], ed[1:]): one(q(a + (b - a) * u), q(a + (b - a) * v), q(c + off), q(d + off))
    H = clip(H); wide = blur(H, 20, 20); near = blur(H, 5, 5); shade = np.zeros_like(H)
    for k in range(3, 40, 3): shade = np.maximum(shade, np.roll(H, k, 0) - H - k / ppi * .75)            # light from above: a stone that stands out darkens the one under it
    ao = clip(1 - .62 * np.maximum(wide - H, 0) - .55 * np.maximum(near - H, 0), .22, 1) * (.36 + .64 * G) * (1 - .52 * smooth(.02, .42, blur(shade, 2, 2))); C = C * ao[..., None]
    save_colour(tone_to(C, [.445, .365, .275]), 'stone', 76); M = 1024; f = lambda a: a.reshape(M, 2, M, 2).mean((1, 3)); save_relief(f(H) * .92 + .04, np.zeros((M, M)), 'stone', 82)
def pan():
    N = 1024; a = noise(N, N, 61, .75, 1, 1, 26, 120); b = noise(N, N, 62, 1.2, 1, 1, 2, 30); h = smooth(-1.3, 1.5, a); save_colour(tone_to((np.array([.80, .79, .76]) * (1 + .02 * b + .035 * (h - .5))[..., None]), [.74, .735, .71]), 'pan', 80); save_relief(h * .9 + .05, np.zeros_like(h), 'pan', 80)
def felt():
    """pressed felt in inch-wide ribs: 24 grooves in 24 in, running across"""
    H, W = 1024, 512; y = (np.arange(H) + .5) / H * 24; d = np.abs((y % 1) - .5); d = .5 - d; g = smooth(.018, .095, d)[:, None]; fz = noise(H, W, 71, .35, 1., 2., 70, 256); lint = noise(H, W, 72, .8, 1.6, 1., 10, 90); mott = noise(H, W, 73, 1.4, 1, 1, 1, 9)
    save_relief(clip(.80 * g + .10 * np.repeat(np.sin(np.pi * (y % 1))[:, None], W, 1) + .035 * fz * g + .03 * lint * g), clip(.10 - .98 * (1 - smooth(.012, .062, d))[:, None] + .05 * fz + .045 * lint + .03 * mott - .10 * (1 - smooth(.05, .16, d))[:, None], -1, 1), 'felt', 80)
def plaster():
    N = 512; a = noise(N, N, 81, .9, 1, 1, 18, 90); b = noise(N, N, 82, 1.5, 1, 1, 2, 18); save_relief(clip(.5 + .15 * a + .06 * b), clip(.16 * a + .28 * b, -1, 1), 'plaster', 80)
def marble():
    N = 1024; w1 = noise(N, N, 91, 1.9, 1, 1, 1, 12); w2 = noise(N, N, 92, 1.7, 1, 1, 1, 16); y, x = np.mgrid[0:N, 0:N] / N; t = np.zeros((N, N), np.float32)
    for k, (fx, fy, am, wd, st) in enumerate([(1, 1, .30, .05, .8), (2, 1, .20, .028, .55), (1, 3, .16, .02, .4), (3, 2, .12, .014, .32)]):
        p = np.abs(((x * fx + y * fy + am * w1 * .55 + am * .4 * w2 + .13 * k) % 1) - .5); t += st * np.exp(-(p / wd)) * smooth(-1.1, 1.1, noise(N, N, 95 + k, 1.6, 1, 1, 1, 9))
    save_relief(np.full((N, N), .5), clip(.18 - t + .07 * noise(N, N, 99, 1.6, 1, 1, 1, 60), -1, 1), 'marble', 84)

# ------------------------------------------------------------------------------------------------ metal
def brushed():
    N = 512; a = noise(N, N, 101, .2, 60., 1., 20, 256); b = noise(N, N, 102, .9, 40., 1., 2, 60); save_relief(clip(.5 + .16 * a), clip(.32 * a + .25 * b, -1, 1), 'brushed', 82)
def cast():
    N = 512; a = noise(N, N, 111, .55, 1, 1, 40, 200); b = noise(N, N, 112, 1.3, 1, 1, 3, 40); save_relief(clip(.5 + .13 * a + .10 * b), clip(.20 * a + .45 * b, -1, 1), 'cast', 80)

# ------------------------------------------------------------------------------------------------ cloth and hide
def weave(N, nx, ny, seed, over=1, slub=.12, tone=.35, fuzz=.10, bend=1.6, two=0.):
    """threads over and under each other. over: how many each passes at a time (1 plain, 2 twill); slub: how uneven they are;
    two: how far apart the two yarns' colours are"""
    r = np.random.default_rng(seed); y, x = np.mgrid[0:N, 0:N].astype(np.float32); X = (x + bend * noise(N, N, seed + 1, 1.5, 1, 1, 1, 14) + .4) * nx / N; Y = (y + bend * noise(N, N, seed + 2, 1.5, 1, 1, 1, 14) + .4) * ny / N; X %= nx; Y %= ny
    i = np.floor(X).astype(int) % nx; j = np.floor(Y).astype(int) % ny; fx = X - np.floor(X) - .5; fy = Y - np.floor(Y) - .5
    sx = 1 + slub * noise(N, N, seed + 3, .9, .15, 9, 1, 200); sy = 1 + slub * noise(N, N, seed + 4, .9, 9, .15, 1, 200); px = np.sqrt(np.maximum(0, 1 - (fx * 2.02 / np.maximum(sx, .5)) ** 2)); py = np.sqrt(np.maximum(0, 1 - (fy * 2.02 / np.maximum(sy, .5)) ** 2))
    if over == 1: up = np.cos(np.pi * (Y - .5 + i)); un = np.cos(np.pi * (X - .5 + j))
    else: up = clip(1.6 * np.cos(np.pi * (Y - .5 + i) / over), -1, 1); un = -clip(1.6 * np.cos(np.pi * (X - .5 + j) / over), -1, 1) * -1
    a = px * (.56 + .44 * up); b = py * (.56 - .44 * (un if over == 1 else up)); h = np.maximum(a, b); top = a >= b; ti = r.standard_normal(nx)[i]; tj = r.standard_normal(ny)[j]; yarn = np.where(top, ti + two * 2.2, tj - two * 2.2)
    f = noise(N, N, seed + 5, .3, 1, 1, 60, 256); h = clip(h * .82 + fuzz * .35 * f); t = tone * (.55 * (h - .55) * 1.6 + .20 * yarn + .20 * noise(N, N, seed + 6, 1.3, 1, 1, 1, 30)) + fuzz * .5 * f; return h, clip(t, -1, 1)
def linen(): save_relief(*weave(512, 96, 88, 201, 1, .26, .62, .16, 2.2), 'linen')
def cotton(): h, t = weave(512, 170, 170, 211, 1, .1, .30, .10, 1.2); c = noise(512, 512, 218, 1.9, 1, 1, 2, 16); save_relief(clip(h * .22 + .39 + .13 * c), clip(t * .5 + .04 * c, -1, 1), 'cotton', 78)
def cloth_weave(): save_relief(*weave(512, 64, 60, 221, 2, .16, .62, .16, 2.), 'weave')
def tweed(): h, t = weave(512, 58, 54, 231, 2, .24, .66, .22, 2.6, .30); r = noise(512, 512, 239, .1, 1, 1, 60, 200); save_relief(h, clip(t + .55 * smooth(2.1, 3.1, r) - .45 * smooth(2.1, 3.1, -r), -1, 1), 'tweed')
def loops(N, count, seed, rad, tube, lift=.5):
    """little curls of yarn lying every way over each other"""
    r = np.random.default_rng(seed); h = np.zeros((N, N), np.float32); t = np.zeros((N, N), np.float32); m = int(rad[1] * 1.5 + tube * 2) + 3; gy, gx = np.mgrid[-m:m + 1, -m:m + 1].astype(np.float32)
    for k in range(count):
        cx, cy = r.uniform(0, N, 2); R = r.uniform(*rad); el = r.uniform(.55, 1.); th = r.uniform(0, np.pi); ix, iy = int(cx), int(cy); x = gx - (cx - ix); y = gy - (cy - iy); u = x * np.cos(th) + y * np.sin(th); v = (-x * np.sin(th) + y * np.cos(th)) / el; a = np.arctan2(v, u); q = np.abs(np.hypot(u, v) - R); gap = r.uniform(-np.pi, np.pi); z = np.sqrt(np.maximum(0, 1 - (q / tube) ** 2)); on = q < tube; lv = lift * r.random() + (1 - lift) * (.5 + .4 * np.cos(a - gap)); z = np.where(on, lv * (.62 + .38 * z), 0)
        yy = (iy + np.arange(-m, m + 1)) % N; xx = (ix + np.arange(-m, m + 1)) % N; g = np.ix_(yy, xx); w = z > h[g]; h[g] = np.where(w, z, h[g]); t[g] = np.where(w, r.standard_normal() * .10, t[g])
    return h, t
def boucle(): h, t = loops(512, 5200, 241, (7, 14), 5.2); f = noise(512, 512, 242, .3, 1, 1, 70, 256); save_relief(clip(h * .92 + .03 * f), clip((h - .62) * 1.25 + t + .05 * f, -1, 1), 'boucle')
def rug(): h, t = loops(512, 6200, 251, (3.2, 6.5), 4.4, .35); f = noise(512, 512, 252, .3, 1, 1, 70, 256); b = noise(512, 512, 253, 1.3, 1, 1, 2, 20); save_relief(clip(h * .9 + .05 * f), clip((h - .62) * 1.3 + t * 1.2 + .06 * f + .05 * b, -1, 1), 'rug')
def velvet(): N = 512; f = noise(N, N, 261, .25, 1, 3., 60, 256); c = noise(N, N, 262, 1.1, 1, 1.5, 3, 30); save_relief(clip(.5 + .10 * f + .06 * c), clip(.15 * f + .15 * c, -1, 1), 'velvet', 78)
def fleece():
    N = 512; dx = noise(N, N, 271, 1.5, 1, 1, 3, 20) * 26; dy = noise(N, N, 272, 1.5, 1, 1, 3, 20) * 26; a = warp(noise(N, N, 273, .5, 1., 7., 14, 150), dx, dy); b = noise(N, N, 274, 1.3, 1, 1, 8, 30); save_relief(clip(.5 + .15 * a + .14 * b), clip(.22 * a + .24 * b, -1, 1), 'fleece', 80)
def leather():
    """pebbled grain: small raised cells with creases between"""
    N = 512; r = np.random.default_rng(281); n = 2100; P = r.uniform(0, N, (n, 2)); g = 16; best = np.full((N, N), 1e9, np.float32); sec = best.copy(); who = np.zeros((N, N), int); m = 26; gy, gx = np.mgrid[-m:m + 1, -m:m + 1].astype(np.float32); s = r.uniform(.8, 1.25, n)
    for k in range(n):
        ix, iy = int(P[k, 0]), int(P[k, 1]); d = np.hypot(gx - (P[k, 0] - ix), gy - (P[k, 1] - iy)) * s[k]; q = np.ix_((iy + np.arange(-m, m + 1)) % N, (ix + np.arange(-m, m + 1)) % N); a, b = best[q], sec[q]; c = d < a; sec[q] = np.where(c, a, np.minimum(b, d)); best[q] = np.where(c, d, a); w = who[q]; who[q] = np.where(c, k, w)
    e = sec - best; dome = smooth(0, 5.2, e); big = noise(N, N, 282, 1.6, 1, 1, 2, 12); fine = noise(N, N, 283, .5, 1, 1, 60, 220); lv = r.standard_normal(n)[who]
    save_relief(clip(.26 + .55 * dome + .05 * lv + .05 * big + .03 * fine), clip(-.36 * (1 - dome) + .05 * lv + .20 * big + .10, -1, 1), 'leather', 80)
def hide(): N = 512; dx = noise(N, N, 291, 1.7, 1, 1, 1, 8) * 14; a = warp(noise(N, N, 292, .3, 1., 11., 30, 256), dx, dx * 0); b = warp(noise(N, N, 293, .9, 1., 5., 6, 60), dx, dx * 0); save_relief(clip(.5 + .16 * a + .07 * b), clip(.22 * a + .18 * b, -1, 1), 'hide', 78)

# ------------------------------------------------------------------------------------------------ plants
def leaf():
    """one broad leaf, base at the bottom, tip at the top: a pale midrib, side veins that curve up toward the edge, finer
    veins between them, the blade swelling a little in each field"""
    N = 512; y, x = np.mgrid[0:N, 0:N].astype(np.float32); u = (x + .5) / N * 2 - 1; v = 1 - (y + .5) / N; a = np.abs(u); wob = noise(N, N, 305, 1.5, 1, 1, 2, 14)
    mid = np.exp(-(a / (.030 * (1.25 - v))) ** 2); q = (v - .34 * a - .20 * a * a + .012 * wob + .035 * (u > 0)) * 11; f = np.abs((q % 1) - .5); f = .5 - f; side = np.exp(-(f / .055) ** 2) * smooth(1.02, .55, a) * smooth(-.02, .05, v - .02)
    net = np.abs(noise(N, N, 306, 1.0, 1, 1, 22, 70)); net = np.exp(-(net / .16) ** 2) * .35; m = noise(N, N, 302, 1.6, 1, 1, 2, 10); g = noise(N, N, 301, .9, 1, 1, 40, 180)
    h = .62 - .34 * np.exp(-(f / .15) ** 2) * smooth(1.05, .6, a) - .30 * np.exp(-(a / .075) ** 2) - .06 * net + .03 * g; t = .62 * mid + .30 * side + .07 * net + .15 * m + .05 * g - .10
    save_relief(clip(h), clip(t, -1, 1), 'leaf', 80)
def leaflet():
    """a narrow leaf: the midrib and faint lines beside it"""
    N = 256; y, x = np.mgrid[0:N, 0:N].astype(np.float32); u = (x + .5) / N * 2 - 1; a = np.abs(u); l = noise(N, N, 307, .6, 1, 26., 10, 60); m = noise(N, N, 308, 1.4, 1, 1, 1, 8); save_relief(clip(.55 - .30 * np.exp(-(a / .11) ** 2) + .05 * l), clip(.55 * np.exp(-(a / .06) ** 2) + .09 * l + .14 * m, -1, 1), 'leaflet', 78)
def blade():
    """a snake plant's leaf: grey-green, crossed by dark wavering bands"""
    N = 512; z = noise(N, N, 331, 1.0, 1.0, 7., 6, 80); k = noise(N, N, 332, 1.3, 3.2, 1., 3, 26) + .42 * z; b = smooth(-.10, .22, k); f = noise(N, N, 333, .6, 1., 14., 30, 200); m = noise(N, N, 334, 1.5, 1, 1, 1, 8); save_relief(clip(.5 + .05 * f), clip(.36 - .92 * b + .10 * f + .10 * m, -1, 1), 'blade', 80)
def bark():
    """long shallow cracks running up the stem, with a finer net between them"""
    N = 512; dx = noise(N, N, 311, 1.5, 1, 1, 1, 9) * 4; big = np.exp(-(warp(noise(N, N, 312, .8, 1., 6., 7, 60), dx, dx * 0) / .26) ** 2); net = np.exp(-(warp(noise(N, N, 314, .8, 1., 3.4, 26, 130), dx, dx * 0) / .3) ** 2); f = noise(N, N, 313, .5, 1, 2, 60, 230); t = noise(N, N, 315, 1.1, 1, 3, 2, 24)
    h = .84 - .56 * big - .22 * net * (1 - big); save_relief(clip(h + .05 * f), clip(.34 - .82 * big - .3 * net * (1 - big) + .15 * f + .16 * t, -1, 1), 'bark', 74)
def soil():
    N = 512; r = np.random.default_rng(321); h = np.zeros((N, N), np.float32); t = h.copy(); m = 13; gy, gx = np.mgrid[-m:m + 1, -m:m + 1].astype(np.float32)
    for k in range(5200):
        R = r.uniform(2., 10.) ** 1.; ix, iy = r.integers(0, N, 2); th = r.uniform(0, np.pi); el = r.uniform(.45, 1); u = gx * np.cos(th) + gy * np.sin(th); v = (-gx * np.sin(th) + gy * np.cos(th)) / el; z = np.sqrt(np.maximum(0, 1 - (u * u + v * v) / (R * R))); lv = r.random() * .5; z = np.where(z > 0, lv + z * .5, 0); q = np.ix_((iy + np.arange(-m, m + 1)) % N, (ix + np.arange(-m, m + 1)) % N); w = z > h[q]; h[q] = np.where(w, z, h[q]); t[q] = np.where(w, r.standard_normal() * .34, t[q])
    f = noise(N, N, 322, .5, 1, 1, 50, 230); save_relief(clip(h * .9 + .04 * f), clip((h - .6) * .9 + t + .1 * f, -1, 1), 'soil', 78)

ALL = dict(walnut=walnut, oak=oak, wood=wood, stone=stone, pan=pan, felt=felt, plaster=plaster, marble=marble, brushed=brushed, cast=cast, linen=linen, cotton=cotton, weave=cloth_weave, tweed=tweed, boucle=boucle, rug=rug, velvet=velvet, fleece=fleece, leather=leather, hide=hide, leaf=leaf, leaflet=leaflet, blade=blade, bark=bark, soil=soil)
for k, f in ALL.items():
    if not ONLY or k in ONLY: f()
