# Second pass on the masks, for the parts the colour test gets wrong on some renders:
#   awning  the canopy and valance are drawn the same in every render: take the shape the renders with a coloured
#           fabric agree on (a white fabric next to pale walls and a white case cannot be told apart by colour), place
#           it on all five, and on a coloured fabric reach its own dark far end and its edge pixels
#   door    a painted door's bevelled rim round each pane and round the lock: grow into its own openings by 2 px
#           (the browser decides those pixels by how much of the paint colour they carry); never out onto the wood
#   eave    along the long eave (front and back), the drip edge and the rib teeth stand on the charcoal fascia or
#           gutter against the sky: find that edge in each render and take, in a strip above it, how far each pixel
#           sits from the sky behind it toward the roof's colour (no sky, no fascia)
#   matte   a coloured awning's or door's edge pixels: each is part fabric or paint, part what lies next to it (the
#           wall, the bar, the glass, the wood). Its share of the part is where its colour sits between the colours
#           found just inside and just outside the edge, so the browser can repaint exactly that share, whatever the
#           two colours are (aqua next to an orange wall mixes to grey, which no test of the pixel's own colour reads)
import cv2, numpy as np
from ecc import estimate
import seg
from seg import oklab, feats, guided, model, dist, SEEDS


def _aff(angle):
    A = {1: np.eye(2, 3, dtype=np.float32)}
    for n in range(2, 6): A[n] = estimate(angle, n)[0]
    return A


def _rd(p): return cv2.imread(p, 0).astype(np.float32) / 255
def _wr(p, m): cv2.imwrite(p, (np.clip(m, 0, 1) * 255 + 0.5).astype(np.uint8))
def _ell(r): return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))


def _fill_holes(m):
    """m with every hole that does not touch the border filled (uint8 0/1)"""
    inv = (1 - m).astype(np.uint8); k, cc, st, _ = cv2.connectedComponentsWithStats(inv, 4)
    H, W = m.shape; out = m.copy()
    for i in range(1, k):
        x, y, w, h, a = st[i]
        if x == 0 or y == 0 or x + w == W or y + h == H: continue
        out[cc == i] = 1
    return out


def _unlocal(m, last):
    """a mask on render n taken back by the move _local made (last = _local.last)"""
    if last is None: return m
    x0, y0, x1, y1, warp = last
    out = np.zeros_like(m)
    out[y0:y1, x0:x1] = cv2.warpAffine(m[y0:y1, x0:x1], warp, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
    return out


def _local(angle, n, hard, AFF, pad=40):
    """hard (a 0/1 mask placed on render n by the whole-house alignment) moved onto where render n draws that part:
    the renders are generated, so a part can sit a few pixels off from where the house alignment puts it"""
    from ecc import gm
    _local.last = None
    if n == 1: return hard
    H, W = hard.shape
    g1 = cv2.warpAffine(gm(cv2.imread(seg.S + f'cw1-{angle}.png', 0)), AFF[n], (W, H), flags=cv2.INTER_LINEAR)
    gn = gm(cv2.imread(seg.S + f'cw{n}-{angle}.png', 0))
    ys, xs = np.where(hard > 0)
    y0, y1, x0, x1 = max(0, ys.min() - pad), min(H, ys.max() + pad), max(0, xs.min() - pad), min(W, xs.max() + pad)
    M = (cv2.dilate(hard, _ell(12))[y0:y1, x0:x1] > 0).astype(np.uint8)
    c = np.float32([[0, 0], [x1 - x0, 0], [0, y1 - y0], [x1 - x0, y1 - y0]])
    # an affine fit; if it turns or stretches the part more than a little, a plain shift
    for mode in (cv2.MOTION_AFFINE, cv2.MOTION_TRANSLATION):
        warp = np.eye(2, 3, dtype=np.float32)
        try:
            cc, warp = cv2.findTransformECC(g1[y0:y1, x0:x1], gn[y0:y1, x0:x1], warp, mode,
                                            (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), M, 3)
        except cv2.error:
            continue
        if np.abs(c @ warp[:, :2].T + warp[:, 2] - c).max() <= 25: break
    else:
        return hard                                                                  # keep the house's placement
    out = np.zeros_like(hard)
    out[y0:y1, x0:x1] = (cv2.warpAffine(hard[y0:y1, x0:x1].astype(np.float32), warp, (x1 - x0, y1 - y0), flags=cv2.INTER_LINEAR) >= 0.5)
    _local.last = (x0, y0, x1, y1, warp)
    print('  local', angle, n, 'shift %.1f px' % float(np.abs(c @ warp[:, :2].T + warp[:, 2] - c).max()))
    return out


def run_awning(angles=('front', 'aerial')):
    S, O = seg.S, seg.O
    for angle in angles:
        AFF = _aff(angle)
        old = {n: _rd(O + f'cw{n}-{angle}-awning.png') for n in range(1, 6)}
        H, W = old[1].shape
        to_ref = lambda m, n: m if n == 1 else cv2.warpAffine(m, AFF[n], (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
        to_k = lambda m, n: m if n == 1 else cv2.warpAffine(m, AFF[n], (W, H), flags=cv2.INTER_LINEAR)
        # the four coloured fabrics (yellow, red, aqua, sage): the canopy is where three of them agree
        votes = sum((to_ref(old[n], n) >= 0.5).astype(np.float32) for n in (1, 2, 4, 5))
        tpl = (votes >= 3).astype(np.uint8)
        tpl = cv2.morphologyEx(tpl, cv2.MORPH_CLOSE, _ell(3))
        # the canopy and the valance (the white front bar parts them), not stray bits
        k, cc, st, _ = cv2.connectedComponentsWithStats(tpl, 8)
        big = st[1:, cv2.CC_STAT_AREA]; keep = np.zeros(k, bool); keep[1:] = big >= 0.05 * big.max()
        tpl = keep[cc].astype(np.uint8)
        tpl = _fill_holes(tpl).astype(np.float32)
        # the coloured fabrics first; their finished shapes then also guide the pale ones (a white or sage canopy's
        # thin far end, by the case, is not told apart by colour)
        done, moved = {}, {}
        for rnd in (0, 1):
            if rnd == 1:
                col = [n for n in done]
                if len(col) >= 2:
                    v2 = sum((to_ref(_unlocal(done[n], moved[n]), n) >= 0.5).astype(np.float32) for n in col)
                    tpl = np.maximum(tpl, (v2 >= len(col) - 1).astype(np.float32))
                    tpl = cv2.morphologyEx(tpl, cv2.MORPH_OPEN, _ell(2))
            for n in range(1, 6):
                if n in done: continue
                img = cv2.imread(S + f'cw{n}-{angle}.png'); gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
                lab = oklab(img); L, A, B = feats(lab); C = np.hypot(A, B)
                hard = _local(angle, n, (to_k(tpl, n) >= 0.5).astype(np.uint8), AFF); moved[n] = _local.last
                soft = np.clip(guided(gray, hard.astype(np.float32), 2, 5e-4), 0, 1) * (cv2.dilate(hard, _ell(1)) > 0)
                soft = np.maximum(soft, cv2.erode(hard, _ell(2)).astype(np.float32))
                core = cv2.erode(hard, _ell(4)) > 0
                Lf = float(np.median(L[core])); Af = float(np.median(A[core])); Bf = float(np.median(B[core])); Cf = float(np.hypot(Af, Bf))
                if Cf >= 0.06:
                    if rnd == 1: continue
                    # a coloured fabric: its own pixels of that hue (any shade) near the canopy, joined to it, and one more
                    # pixel round them (the browser keeps only the share of the fabric colour each edge pixel carries)
                    dang = np.abs(np.angle(np.exp(1j * (np.arctan2(B, A) - np.arctan2(Bf, Af)))))
                    # and smooth, as the fabric is (the grass under a yellow or sage valance is near in hue, never smooth)
                    Lr = lab[..., 0].astype(np.float32); mu = cv2.blur(Lr, (3, 3))
                    smooth = np.sqrt(np.maximum(cv2.blur(Lr * Lr, (3, 3)) - mu * mu, 0)) < 0.04
                    like = (dang < np.radians(25)) & (C > 0.45 * Cf) & (L > 0.12) & (L < 1.4 * Lf) & smooth
                    near = cv2.dilate(hard, _ell(7)) > 0
                    # farther out, only pixels clearly of the fabric's hue (the thin tip of the canopy at the case, a
                    # canopy drawn longer than the others)
                    sure = (dang < np.radians(18)) & (C > 0.6 * Cf) & (L > 0.6 * Lf) & (L < 1.4 * Lf) & smooth & (cv2.dilate(hard, _ell(60)) > 0)
                    # the shape only where the pixel is of the fabric's colour, even faintly: a canopy drawn a little
                    # shorter or shifted leaves the shape over the sink or the wood beneath it
                    fab = cv2.dilate(((dang < np.radians(40)) & (C > 0.25 * Cf)).astype(np.uint8), _ell(1)) > 0
                    hf = hard * fab.astype(np.uint8)
                    g = (like & near).astype(np.uint8) | sure.astype(np.uint8) | hf
                    kk, cc2 = cv2.connectedComponents(g, connectivity=8)
                    hit = np.unique(cc2[hf > 0]); g = np.isin(cc2, hit[hit > 0]).astype(np.float32)
                    soft = np.maximum(soft * fab, g)
                    soft = np.maximum(soft, cv2.dilate(soft, _ell(1)) * 0.999)
                else:
                    if rnd == 0: continue
                    # white or a pale fabric: near the outline keep what looks like the fabric, not a pale wall or the case
                    inner = cv2.erode(hard, _ell(3)) > 0
                    Lr = L / max(Lf, 1e-3)
                    like = np.clip((0.06 - np.abs(A - Af) - np.abs(B - Bf)) / 0.03, 0, 1) * np.clip((Lr - 0.55) / 0.15, 0, 1)
                    soft = np.where(inner, soft, soft * like)
                new = soft; done[n] = new
                _wr(O + f'cw{n}-{angle}-awning.png', new)
                # the walls get back what the awning gave up, and never share a pixel with it
                wp = O + f'cw{n}-{angle}-walls.png'; w = _rd(wp)
                freed = np.clip(old[n] - new, 0, 1) * (w > 0.05)
                _wr(wp, np.minimum(w + freed, 1 - new))
                print('awning', angle, n, 'fabric C/L %.3f' % Cf, '%.1fk -> %.1fk' % (old[n].sum() / 1e3, new.sum() / 1e3), flush=True)


def run_door(angles=('front', 'aerial')):
    O = seg.O
    for angle in angles:
        for n in range(1, 6):
            img = cv2.imread(seg.S + f'cw{n}-{angle}.png'); lab = oklab(img); L, A, B = feats(lab)
            p = O + f'cw{n}-{angle}-door.png'; d = _rd(p)
            core = d > 0.9
            Cd = float(np.hypot(np.median(A[core]), np.median(B[core])))
            if Cd < 0.08: print('door', angle, n, 'pale, unchanged'); continue
            hard = (d >= 0.5).astype(np.uint8)
            inside = _fill_holes(hard) > 0                     # the door and its openings, not the frame round it
            grown = cv2.dilate(d, _ell(2)) * inside
            new = np.maximum(d, grown * 0.999)
            _wr(p, new)
            wp = O + f'cw{n}-{angle}-walls.png'; _wr(wp, np.minimum(_rd(wp), 1 - new))
            print('door', angle, n, '+%.1fk' % ((new - d).sum() / 1e3), flush=True)


# the long eave in the cw1 frame (x from, x to, the edge's line), and the strip heights in full-size pixels:
# zone = how far above the fascia's top the drip edge and teeth reach; bg = the sky strip sampled above that
# run = how many rows of charcoal the fascia (front) or the gutter (back) shows below its top: more than the dark gap
# under a row of teeth
EAVES = {'front': dict(pts=[(470, 579), (1000, 442), (1100, 416), (1700, 257)], zone=34, bg=14, clear=(72, 34), run=16),
         'back': dict(pts=[(456, 635), (1660, 398)], zone=18, bg=12, clear=(40, 26), run=12)}


def run_eave(angles=('front', 'back')):
    S, O = seg.S, seg.O
    for angle in angles:
        AFF = _aff(angle); cfg = EAVES[angle]
        for n in range(1, 6):
            img = cv2.imread(S + f'cw{n}-{angle}.png'); lab = oklab(img)
            Lc, ac, bc = lab[..., 0], lab[..., 1], lab[..., 2]
            Cc = np.hypot(ac, bc)
            H, W = Lc.shape
            pts = np.float32(cfg['pts'])
            if n > 1: pts = pts @ AFF[n][:, :2].T + AFF[n][:, 2]
            xs = np.arange(int(pts[0, 0]), int(pts[-1, 0]))
            yl = np.interp(xs, pts[:, 0], pts[:, 1])
            # the top of the charcoal fascia / gutter in each column: the first row from which 6 rows are charcoal
            # (near neutral: a red tooth's shadow is dark too, but keeps its colour)
            char = ((Lc < 0.5) & (Cc < 0.045)).astype(np.uint8)
            run6 = cv2.erode(char, np.ones((cfg['run'], 1), np.uint8), anchor=(0, 0))
            yf = np.full(len(xs), np.nan)
            for i, x in enumerate(xs):
                y0, y1 = int(yl[i]) - 45, int(yl[i]) + 40
                col = run6[y0:y1, x]
                j = np.argmax(col > 0)
                if col[j]: yf[i] = y0 + j
            # the edge is straight: a line through the columns that agree with it
            # from the eave's own slope and the columns' median offset, then a fit to the columns within 3 px
            a = float(np.polyfit(xs, yl, 1)[0]); ok = ~np.isnan(yf)
            b = float(np.median(yf[ok] - a * xs[ok]))
            for _ in range(5):
                r = np.abs(yf - (a * xs + b)); ok = ~np.isnan(yf) & (r < 3)
                a, b = np.polyfit(xs[ok], yf[ok], 1)
            ye = a * xs + b
            p = O + f'cw{n}-{angle}-roof.png'; roof = _rd(p)
            clear = np.zeros(roof.shape, bool)
            for i, x in enumerate(xs):
                y = int(round(ye[i])); clear[max(0, y - cfg['clear'][0]):y + cfg['clear'][1], x] = True
            # the roof's colour on this render: its solid pixels elsewhere (the end cap, the roof face)
            core = (roof > 0.9) & ~cv2.dilate(clear.astype(np.uint8), _ell(6)).astype(bool)
            rL, ra, rb = (float(np.median(v[core])) for v in (Lc, ac, bc))
            rC = float(np.hypot(ra, rb))
            alpha = np.zeros_like(roof)
            Z, G = cfg['zone'], cfg['bg']
            # distances count lightness at a third: shading moves it along the drip edge and the teeth
            wv = np.array([0.35, 1.0, 1.0], np.float32); rr = np.array([rL, ra, rb], np.float32)
            # the sky (or a tree, a cloud) right above the strip, column by column: the half of the samples farthest
            # from the roof's colour (a tall tooth reaching into them does not count), smoothed along the edge
            bgc = np.zeros((len(xs), 3), np.float32)
            for i, x in enumerate(xs):
                y = int(round(ye[i]))
                s = lab[y - Z - G:y - Z, x]
                dr = np.sqrt((((s - rr) * wv) ** 2).sum(1))
                bgc[i] = np.median(s[dr >= np.median(dr)], 0)
            from scipy.ndimage import median_filter
            bgc = median_filter(bgc, size=(15, 1), mode='nearest')
            for i, x in enumerate(xs):
                y = int(round(ye[i]))
                ys = np.arange(y - Z, y)
                px = lab[ys, x]; bg = bgc[i]
                sep = float(np.sqrt((((rr - bg) * wv) ** 2).sum()))
                if sep < 0.03: continue                                # roof and sky alike here: leave it
                ds = np.sqrt((((px - bg) * wv) ** 2).sum(1)); dr = np.sqrt((((px - rr) * wv) ** 2).sum(1))
                # nearer the roof than the sky; and between the two (a pixel far from both is a leaf, a wire)
                q = ds / (ds + dr + 1e-6)
                al = np.clip((q - 0.35) / 0.3, 0, 1) * np.clip((2.4 - (ds + dr) / sep) / 0.6, 0, 1)
                alpha[ys, x] = al
            # roof-like pixels only: a coloured roof by hue, a pale one by low colour (no green leaves, no blue sky)
            if rC / rL > 0.06:
                dang = np.abs(np.angle(np.exp(1j * (np.arctan2(bc, ac) - np.arctan2(rb, ra)))))
                like = (dang < np.radians(35)) & (Cc > 0.3 * rC)
            else:
                like = (Cc < max(0.07, 2.5 * rC)) & (Lc > 0.45 * rL)
            like = cv2.dilate(like.astype(np.uint8), _ell(1)) > 0          # an edge pixel next to a roof-like one
            alpha = alpha * like
            # pieces joined to the strip's solid part, no specks
            hard = (alpha > 0.5).astype(np.uint8)
            k, cc, st, _ = cv2.connectedComponentsWithStats(hard, 8)
            keep = np.zeros(k, bool); keep[1:] = st[1:, cv2.CC_STAT_AREA] >= 6
            hard = keep[cc].astype(np.uint8)
            alpha = alpha * (cv2.dilate(hard, _ell(1)) > 0)
            # the drip edge is one solid band along the fascia: a panel joint or a dark speck does not break it.
            # Its thickness is what most columns show above the fascia's top; within it, gaps of up to 15 px close
            # (counted from the first solid row within 4 of the top: a dark line can sit right on it)
            run = np.zeros(len(xs)); st0 = np.zeros(len(xs), int)
            for i, x in enumerate(xs):
                y = int(round(ye[i])); c = alpha[y - Z:y, x][::-1] > 0.5
                if not c[:5].any(): continue
                s0 = int(np.argmax(c[:5])); c = c[s0:]; st0[i] = s0
                run[i] = np.argmin(c) if not c.all() else len(c)
            tb = int(np.percentile(run, 25)); s0 = int(np.median(st0))
            if tb >= 3:
                band = np.zeros(roof.shape, bool)
                for i, x in enumerate(xs):
                    y = int(round(ye[i])) - s0; band[y - tb + 1:y - 1, x] = True
                closed = cv2.morphologyEx(alpha, cv2.MORPH_CLOSE, np.ones((1, 15), np.uint8))
                alpha = np.where(band, np.maximum(alpha, closed), alpha)
            before = roof[clear].sum()
            roof = np.where(clear, alpha, roof)
            _wr(p, roof)
            print('eave', angle, n, 'roof colour C/L %.3f' % (rC / rL), 'edge slope %.4f' % a, 'band %d px' % tb, 'strip %.1fk -> %.1fk' % (before / 1e3, roof[clear].sum() / 1e3), flush=True)


def run_matte(parts=('awning', 'door'), angles=('front', 'aerial')):
    """the edge band of a coloured awning or door (2 px either side of its outline): the share of the part in each
    pixel, from the colours inside (the part, 2 px in) and outside (its neighbours, 2 px out) within 11 x 11 px of it.
    By colour alone: the dark gap round a door, or a bevel in shade, is no lighter or darker share of the paint.
    A white or pale part keeps its outline (the browser repaints it by the mask)"""
    O = seg.O
    for angle in angles:
        for n in range(1, 6):
            lab = oklab(cv2.imread(seg.S + f'cw{n}-{angle}.png'))
            ab = lab[..., 1:]
            for part in parts:
                pp = O + f'cw{n}-{angle}-{part}.png'; m = _rd(pp)
                hard = (m >= 0.5).astype(np.uint8)
                core = m > 0.9
                if not core.any(): continue
                sL, sa, sb = (float(np.median(lab[..., c][core])) for c in range(3))
                cs = float(np.hypot(sa, sb))
                if cs / sL <= 0.06:
                    print('matte', angle, n, part, 'pale, unchanged', flush=True); continue
                inner = cv2.erode(hard, _ell(2)).astype(np.float32)
                outer = 1 - cv2.dilate(hard, _ell(2)).astype(np.float32)
                band = (cv2.dilate(hard, _ell(2)) > 0) & ~(inner > 0)
                k = (11, 11)
                ci, co = cv2.blur(inner, k), cv2.blur(outer, k)
                S = np.dstack([cv2.blur(ab[..., c] * inner, k) for c in range(2)]) / np.maximum(ci, 1e-6)[..., None]
                N = np.dstack([cv2.blur(ab[..., c] * outer, k) for c in range(2)]) / np.maximum(co, 1e-6)[..., None]
                d = S - N; sep2 = (d * d).sum(2)
                f = np.clip(((ab - N) * d).sum(2) / np.maximum(sep2, 1e-9), 0, 1)
                ok = band & (ci > 0.08) & (co > 0.08) & (sep2 > 0.03 ** 2)
                # where the two sides are too alike in colour to tell: the share of the part's colour the pixel
                # carries along it, none if its hue is another, and no more than the outline allows
                par = (ab[..., 0] * sa + ab[..., 1] * sb) / cs
                perp = np.abs(ab[..., 0] * sb - ab[..., 1] * sa) / cs
                q = np.clip(par / cs, 0, 1) * np.clip(1 - (perp / np.maximum(par, 1e-6) - 0.3) / 0.3, 0, 1) * np.minimum(1, 2 * m)
                new = np.where(ok, f, np.where(band, q, m))
                _wr(pp, new)
                # the walls take back what the part gives up next to them, and never share a pixel with it
                # (as much as the wall makes up of what lies outside, there)
                wp = O + f'cw{n}-{angle}-walls.png'; w = _rd(wp)
                wn = cv2.blur(w * outer, k) / np.maximum(co, 1e-6)
                give = np.clip(m - new, 0, 1) * np.clip(wn, 0, 1)
                _wr(wp, np.minimum(w + give, 1 - new))
                print('matte', angle, n, part, 'band %.1fk px, %.0f%% read from both sides' % (band.sum() / 1e3, 100 * ok.sum() / max(1, band.sum())),
                      '%.1fk -> %.1fk' % (m.sum() / 1e3, new.sum() / 1e3), flush=True)
