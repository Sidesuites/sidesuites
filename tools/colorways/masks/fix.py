# Second pass on the masks, for the parts the colour test gets wrong on some renders:
#   awning     the canopy and valance are drawn the same in every render: take the shape the renders with a coloured
#              fabric agree on, place it on all five and fit it to each; a white fabric (next to pale walls and a
#              white case it cannot be told apart by colour) takes the shape of the coloured render whose outline
#              fits its edges best
#   door       the slab is a four-sided shape with straight sides: fit each side to the strongest colour change near
#              it, take out the panes (fitted the same way) and the lock and lever, antialiased
#   roofclean  a coloured roof's outline by its colour: off the charcoal fascia and the sky, onto the shaded face of
#              its own drip edge; the vents' white metal is not roof
#   eave       along the long eave (front and back), the drip edge and the rib teeth stand on the charcoal fascia or
#              gutter against the sky: find that edge in each render and take, in a strip above it, how far each pixel
#              sits from the sky behind it toward the roof's colour (no sky, no fascia)
#   wallshade  a coloured wall in deep shade (the grill's shadow) that the colour test left out
#   matte      a coloured awning's edge pixels: each is part fabric, part what lies next to it (the wall, the bar).
#              Its share of the fabric is where its colour sits between the colours found just inside and just
#              outside the edge, so the browser can repaint exactly that share, whatever the two colours are (aqua
#              next to an orange wall mixes to grey, which no test of the pixel's own colour reads)
import os, cv2, numpy as np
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


# where the awning's own shaded underside shows between the canopy and the arm, in the colour of the wood next to it
# (so its colour cannot tell it from the wood): the region the fabric fills there, full-size pixels on that render,
# from the rail's lower edge to the arm's upper edge (the white rail and the grey arm themselves stay out by colour)
UNDERSIDE = {('front', 1): [(940, 648), (1000, 643), (1050, 636), (1100, 629), (1150, 622), (1203, 616), (1203, 640),
                            (1185, 641), (1170, 646), (1150, 653), (1100, 667), (1050, 682), (1000, 694), (950, 703),
                            (940, 705)]}
# and a thing in the fabric's own colour right under the canopy's edge, which no colour test tells from it: the pale
# sink cabinet under the sage canopy, seen from above
NOT_AWNING = {('aerial', 5): [(1176, 979), (1218, 955), (1226, 955), (1226, 1012), (1176, 1012)]}


def run_awning(angles=('front', 'aerial')):
    from ecc import gm
    S, O = seg.S, seg.O
    for angle in angles:
        AFF = _aff(angle)
        old = {n: _rd(O + f'cw{n}-{angle}-awning.png') for n in range(1, 6)}
        H, W = old[1].shape
        to_ref = lambda m, n: m if n == 1 else cv2.warpAffine(m, AFF[n], (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
        to_k = lambda m, n: m if n == 1 else cv2.warpAffine(m, AFF[n], (W, H), flags=cv2.INTER_LINEAR)
        # the four coloured fabrics (yellow, red, aqua, sage): where three of them agree is surely canopy or valance
        votes = sum((to_ref(old[n], n) >= 0.5).astype(np.float32) for n in (1, 2, 4, 5))
        tpl = (votes >= 3).astype(np.uint8)
        tpl = cv2.morphologyEx(tpl, cv2.MORPH_CLOSE, _ell(3))
        k, cc, st, _ = cv2.connectedComponentsWithStats(tpl, 8)
        big = st[1:, cv2.CC_STAT_AREA]; keep = np.zeros(k, bool); keep[1:] = big >= 0.05 * big.max()
        tpl = _fill_holes(keep[cc].astype(np.uint8)).astype(np.float32)
        done, moved, new = {}, {}, {}
        # 1. a fabric with a hue: from the pixels of that sure shape that are clearly of the fabric's colour, every pixel
        # of that hue joined to them, in any shade (the renders draw the canopy's thin far end, by the case, in shade and
        # at different lengths)
        for n in range(1, 6):
            img = cv2.imread(S + f'cw{n}-{angle}.png'); lab = oklab(img); L, A, B = feats(lab); C = np.hypot(A, B)
            Lr = lab[..., 0]
            hard = _local(angle, n, (to_k(tpl, n) >= 0.5).astype(np.uint8), AFF); moved[n] = _local.last
            core = cv2.erode(hard, _ell(4)) > 0
            Lf = float(np.median(Lr[core])); Af = float(np.median(A[core])); Bf = float(np.median(B[core])); Cf = float(np.hypot(Af, Bf))
            if Cf < 0.02:
                print('awning', angle, n, 'fabric C/L %.3f: white, from a coloured one' % Cf); continue
            R = (seg.roi_mask(angle, 'awning', (H, W)) if n == 1 else
                 cv2.warpAffine(seg.roi_mask(angle, 'awning', (H, W)), AFF[n], (W, H), flags=cv2.INTER_NEAREST)) > 0
            dang = np.abs(np.angle(np.exp(1j * (np.arctan2(B, A) - np.arctan2(Bf, Af)))))
            # from above, the canopy and valance are lit: a dark pixel of a near hue is the wood under the canopy
            ok = (dang < np.radians(20)) & (C > 0.35 * Cf)
            if Cf < 0.06:
                # a greyish fabric (sage): its hue wanders with the light, so near its colour also counts; never as light
                # as the white rail and bar
                ok = (ok | (np.abs(A - Af) + np.abs(B - Bf) < 0.03)) & (Lr < 0.85)
            ok &= R & (Lr > (0.45 * Lf if angle == 'aerial' else 0.1))
            if angle == 'aerial':
                # and smooth, as the fabric is, away from the sure shape (grass in the sun beside a yellow or sage
                # valance is near in hue, never smooth; from the front, no grass is near, and the canopy's far end is a
                # sliver too thin to test)
                mu = cv2.blur(Lr, (3, 3)); sd = np.sqrt(np.maximum(cv2.blur(Lr * Lr, (3, 3)) - mu * mu, 0))
                ok &= (sd < 0.04) | (cv2.dilate(hard, _ell(3)) > 0)
            ex = NOT_AWNING.get((angle, n))
            if ex:
                X = np.zeros((H, W), np.uint8); cv2.fillPoly(X, [np.array(ex, np.int32)], 1); ok &= X == 0
            env = UNDERSIDE.get((angle, n))
            if env:
                E = np.zeros((H, W), np.uint8); cv2.fillPoly(E, [np.array(env, np.int32)], 1)
                ok |= (E > 0) & ~((Lr > 0.85) & (C < 0.06)) & ~((C < 0.6 * Cf) & (Lr > 0.5))
            seed = (cv2.erode(hard, _ell(2)) > 0) & (dang < np.radians(15)) & (C > 0.6 * Cf)
            k, cc = cv2.connectedComponents(ok.astype(np.uint8), connectivity=8)
            hit = np.unique(cc[seed]); g = np.isin(cc, hit[hit > 0]).astype(np.uint8)
            # a crease or a seam across the fabric (a line of another shade) and specks inside it are fabric too
            g = np.maximum(g, cv2.morphologyEx(g, cv2.MORPH_CLOSE, _ell(2)) * R.astype(np.uint8))
            inv = (1 - g).astype(np.uint8); k, cc, st, _ = cv2.connectedComponentsWithStats(inv, 4)
            small = np.zeros(k, bool); small[1:] = st[1:, cv2.CC_STAT_AREA] < 150; small[cc[0, 0]] = False
            g = np.maximum(g, small[cc].astype(np.uint8))
            soft = g.astype(np.float32)
            # and one pixel round it: run_matte reads each edge pixel's share of the fabric from the colours either side
            soft = np.maximum(soft, cv2.dilate(soft, _ell(1)) * 0.999)
            done[n] = soft; new[n] = soft
            print('awning', angle, n, 'fabric C/L %.3f' % Cf, '%.1fk -> %.1fk' % (old[n].sum() / 1e3, soft.sum() / 1e3), flush=True)
        # 2. a white fabric next to pale walls, a white rail and a white case: the shape of the coloured fabric whose
        # render draws the awning most alike (the generator drew two shapes of canopy), placed on it: the one whose
        # outline falls on the strongest edges there
        for n in range(1, 6):
            if n in done: continue
            img = cv2.imread(S + f'cw{n}-{angle}.png'); lab = oklab(img); L, A, B = feats(lab); C = np.hypot(A, B)
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            gN = gm(gray)
            best = None
            for c in done:
                hm = (to_ref(_unlocal((done[c] >= 0.5).astype(np.float32), moved[c]), c) >= 0.5).astype(np.float32)
                hm = (to_k(hm, n) >= 0.5).astype(np.uint8)
                hm = _local(angle, n, hm, AFF)
                ring = (cv2.dilate(hm, _ell(1)) > 0) & ~(cv2.erode(hm, _ell(1)) > 0)
                sc = float(gN[ring].mean())
                print('  white awning', angle, n, 'shape of', c, 'edge %.4f' % sc)
                if best is None or sc > best[0]: best = (sc, c, hm)
            hard = best[2]
            # never the wood or a coloured wall where that shape and this render differ a little; and the fabric is
            # light: a dark pixel there is the wood showing under a canopy that ends higher on this render, and what it
            # cuts off from the sure shape (the arm under it) is not fabric either
            hard = (hard & ~(C > 0.06) & (lab[..., 0] > 0.40)).astype(np.uint8)
            hard = cv2.morphologyEx(hard, cv2.MORPH_OPEN, _ell(1))
            sure = cv2.erode(_local(angle, n, (to_k(tpl, n) >= 0.5).astype(np.uint8), AFF), _ell(3)) > 0
            k, cc = cv2.connectedComponents(hard, connectivity=4)
            hit = np.unique(cc[sure & (hard > 0)]); hard = np.isin(cc, hit[hit > 0]).astype(np.uint8)
            gf = gray.astype(np.float32) / 255
            core = cv2.erode(hard, _ell(4)) > 0
            Lf = float(np.median(lab[..., 0][core])); Af = float(np.median(A[core])); Bf = float(np.median(B[core]))
            soft = np.clip(guided(gf, hard.astype(np.float32), 2, 5e-4), 0, 1) * (cv2.dilate(hard, _ell(1)) > 0)
            soft = np.maximum(soft, cv2.erode(hard, _ell(2)).astype(np.float32))
            # near the outline keep what looks like the fabric (lit or in shade), not a pale wall or the case
            inner = cv2.erode(hard, _ell(3)) > 0
            like = np.clip((0.06 - np.abs(A - Af) - np.abs(B - Bf)) / 0.03, 0, 1) * np.clip((lab[..., 0] / max(Lf, 1e-3) - 0.5) / 0.15, 0, 1)
            soft = np.where(inner, soft, soft * like)
            new[n] = soft
            print('awning', angle, n, 'white: the shape of', best[1], '%.1fk -> %.1fk' % (old[n].sum() / 1e3, soft.sum() / 1e3), flush=True)
        for n, soft in new.items():
            _wr(O + f'cw{n}-{angle}-awning.png', soft)
            # the walls get back what the awning gave up, and never share a pixel with it
            wp = O + f'cw{n}-{angle}-walls.png'; w = _rd(wp)
            freed = np.clip(old[n] - soft, 0, 1) * (w > 0.05)
            _wr(wp, np.minimum(w + freed, 1 - soft))


def _sample(img, pts):
    """img (H x W x C float32) at sub-pixel points pts (N x 2, x y), bilinear"""
    mx = pts[:, 0].astype(np.float32).reshape(1, -1); my = pts[:, 1].astype(np.float32).reshape(1, -1)
    return cv2.remap(img, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)[0]


def _snap(lab, p0, p1, out, reach):
    """the side p0 -> p1 of a shape moved onto the edge in the picture: in each of eight stretches of it the offset
    along the outward normal out (within reach) where the colour changes most across it, then a line through those"""
    d = p1 - p0; ln = float(np.hypot(*d)); u = d / ln
    offs = np.arange(-reach, reach + 1e-6, 0.25)
    got = []
    for a, b in zip(np.linspace(0.08, 0.84, 8), np.linspace(0.16, 0.92, 8)):
        ts = np.linspace(a, b, max(3, int((b - a) * ln)))
        base = p0 + ts[:, None] * d
        sc = []
        for s in offs:
            q = base + s * out
            dv = _sample(lab, q + 0.75 * out) - _sample(lab, q - 0.75 * out)
            sc.append(float(np.sqrt((dv ** 2).sum(1)).mean()))
        sc = np.array(sc); i = int(np.argmax(sc))
        if sc[i] < 0.04: continue                                     # no edge here: keep the shape's own side
        got.append((0.5 * (a + b), offs[i]))
    if len(got) < 3: return p0, p1
    t, s = np.array(got).T
    # a straight side: the offsets of the stretches that agree (the median and those within a pixel of it)
    keep = np.abs(s - np.median(s)) <= 1.0
    k, c = np.polyfit(t[keep], s[keep], 1) if keep.sum() >= 3 else (0.0, float(np.median(s)))
    return p0 + (c) * out, p1 + (k + c) * out


def _quadfit(blob, lab, reach=3.0):
    """a quadrilateral fitted to blob (uint8), its sides moved onto the picture's edges: corners in order"""
    cnts, _ = cv2.findContours(blob, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cnts, key=cv2.contourArea)[:, 0, :].astype(np.float32)
    box = cv2.boxPoints(cv2.minAreaRect(c))                          # a first guess at the four sides
    cen = box.mean(0)
    lines = []
    for i in range(4):
        a, b = box[i], box[(i + 1) % 4]
        # the outline points nearest to this side, away from its corners
        d = b - a; ln = float(np.hypot(*d)); u = d / ln; nrm = np.array([-u[1], u[0]], np.float32)
        if (cen - a) @ nrm > 0: nrm = -nrm                            # outward
        t = (c - a) @ u / ln; s = (c - a) @ nrm
        dist = np.stack([np.abs(((c - box[j]) @ np.array([-(box[(j + 1) % 4] - box[j])[1], (box[(j + 1) % 4] - box[j])[0]]))
                                / np.hypot(*(box[(j + 1) % 4] - box[j]))) for j in range(4)], 1)
        sel = (dist.argmin(1) == i) & (t > 0.1) & (t < 0.9)
        pts = c[sel]
        if len(pts) < 10: return None
        vx, vy, x0, y0 = cv2.fitLine(pts, cv2.DIST_HUBER, 0, 0.01, 0.01).ravel()
        lines.append((np.array([x0, y0], np.float32), np.array([vx, vy], np.float32), nrm))
    def meet(l1, l2):
        (p, v, _), (q, w, _) = l1, l2
        A = np.array([[v[0], -w[0]], [v[1], -w[1]]]); t = np.linalg.solve(A, q - p)
        return p + t[0] * v
    corners = [meet(lines[i - 1], lines[i]) for i in range(4)]       # corner i opens side i
    sides = []
    for i in range(4):
        p0, p1 = corners[i], corners[(i + 1) % 4]
        q0, q1 = _snap(lab, p0, p1, lines[i][2], reach)
        sides.append((q0, (q1 - q0) / np.hypot(*(q1 - q0))))
    out = []
    for i in range(4):
        (p, v), (q, w) = sides[i - 1], sides[i]
        A = np.array([[v[0], -w[0]], [v[1], -w[1]]]); t = np.linalg.solve(A, q - p)
        out.append(p + t[0] * v)
    return np.array(out, np.float32)


def _aa_poly(shape, polys, ss=8):
    """polygons (sub-pixel corners) drawn with each pixel's share inside them"""
    H, W = shape
    allp = np.vstack(polys); x0, y0 = np.floor(allp.min(0)).astype(int) - 2; x1, y1 = np.ceil(allp.max(0)).astype(int) + 3
    x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(W, x1), min(H, y1)
    big = np.zeros(((y1 - y0) * ss, (x1 - x0) * ss), np.uint8)
    for p in polys:
        q = np.round((p - [x0, y0] + 0.5 / ss) * ss * 16 - 8).astype(np.int32)   # pixel centres; 4 bits of sub-pixel
        cv2.fillPoly(big, [q], 255, lineType=cv2.LINE_8, shift=4)
    out = np.zeros(shape, np.float32)
    out[y0:y1, x0:x1] = cv2.resize(big.astype(np.float32) / 255, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)
    return out


def run_door(angles=('front', 'aerial')):
    """the door as the shape it is: a four-sided slab less its panes, each side and each pane's side set on the edge
    the picture shows, and less the black lock and lever. Each edge pixel holds its share inside that shape"""
    O = seg.O
    for angle in angles:
        for n in range(1, 6):
            img = cv2.imread(seg.S + f'cw{n}-{angle}.png'); lab = oklab(img)
            p = O + f'cw{n}-{angle}-door.png'; d = _rd(p)
            hard = (d >= 0.5).astype(np.uint8)
            k, cc, st, _ = cv2.connectedComponentsWithStats(hard, 8)
            hard = (cc == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
            filled = _fill_holes(hard)
            slab = _quadfit(filled, lab, 5.0)
            holes = (filled & (1 - hard)).astype(np.uint8)
            holes = cv2.morphologyEx(holes, cv2.MORPH_OPEN, _ell(2))
            k, cc, st, _ = cv2.connectedComponentsWithStats(holes, 4)
            panes = []
            for i in range(1, k):
                x, y, w, h, a = st[i]
                if a < 0.01 * filled.sum() or w < 15 or h < 15: continue          # the lock and lever, a speck
                q = _quadfit((cc == i).astype(np.uint8), lab)
                if q is not None: panes.append(q)
            m = np.clip(_aa_poly(d.shape, [slab]) - _aa_poly(d.shape, panes) if panes else _aa_poly(d.shape, [slab]), 0, 1)
            # the black lock and lever (and their plates) on it, soft at their edge
            # (where they are on every render: on the latch side, about half way up; not the door's top in the head
            # jamb's shadow)
            o = slab[np.argsort(slab[:, 1])]; top, bot = o[:2][np.argsort(o[:2, 0])], o[2:][np.argsort(o[2:, 0])]
            P = cv2.getPerspectiveTransform(np.float32([top[0], top[1], bot[1], bot[0]]), np.float32([[0, 0], [1, 0], [1, 1], [0, 1]]))
            yy, xx = np.mgrid[0:d.shape[0], 0:d.shape[1]].astype(np.float32)
            uv = cv2.perspectiveTransform(np.dstack([xx, yy]).reshape(-1, 1, 2), P).reshape(d.shape[0], d.shape[1], 2)
            zone = (uv[..., 0] > 0.55) & (uv[..., 0] < 1) & (uv[..., 1] > 0.3) & (uv[..., 1] < 0.75)
            hw = ((m > 0.99) & zone & (lab[..., 0] < 0.3)).astype(np.uint8)
            k, cc, st, _ = cv2.connectedComponentsWithStats(hw, 8)
            keep = np.zeros(k, bool); keep[1:] = st[1:, cv2.CC_STAT_AREA] >= 12; hw = keep[cc].astype(np.uint8)
            hw = cv2.blur(cv2.dilate(hw, _ell(1)).astype(np.float32), (3, 3))
            new = np.clip(m - hw, 0, 1)
            _wr(p, new)
            wp = O + f'cw{n}-{angle}-walls.png'; _wr(wp, np.minimum(_rd(wp), 1 - new))
            print('door', angle, n, 'slab', ' '.join('%.1f,%.1f' % tuple(c) for c in slab), '| %d panes' % len(panes),
                  '| lock and lever %d px' % int((hw > 0.5).sum()), '| %.1fk -> %.1fk' % (d.sum() / 1e3, new.sum() / 1e3), flush=True)


# things on the roof that the colour test takes for it, in that render's own pixels: the vent box and pipe, white
# metal on the cw5 tan roof and a white pipe on the cw4 slate one (on the other renders they are painted the roof's
# colour and are repainted with it). Inside these, only what is not the roof's colour is taken out
NOT_ROOF = {('aerial', 5): [(1405, 492), (1492, 492), (1492, 640), (1405, 640)],
            ('aerial', 4): [(1430, 575), (1480, 575), (1480, 650), (1430, 650)]}


def run_roofclean(angles=('front', 'aerial', 'back')):
    """the outline of a coloured roof, by its colour. A roof pixel in shade keeps its hue and its colour for its
    lightness (a deep red lip in shadow stays red; the sky lighting a shaded face turns its hue up to 50 degrees
    toward blue), so a pixel is the roof's if it has the roof's hue and either most of its colour or most of its
    colour for its lightness, and is not brighter and bluer than the roof (sky).
      take out: near the outline (16 px in), what is not: the charcoal fascia under a slate rake, the shadow line under
                the drip edge, the sky above a blue cap
      put in:   next to the roof (12 px out) and joined to it, what is, with half its colour and 90% of its colour for
                its lightness: the shaded face of a red drip edge between two painted strips
    A white or tan roof has too little colour to tell this way and keeps its outline. On the vents above, what is
    not the roof's colour (white metal, lighter than the roof or of another colour) comes out on any roof"""
    O = seg.O
    for angle in angles:
        for n in range(1, 6):
            lab = oklab(cv2.imread(seg.S + f'cw{n}-{angle}.png'))
            L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]; C = np.hypot(a, b)
            p = O + f'cw{n}-{angle}-roof.png'; m = _rd(p); m0 = m.sum()
            core = m > 0.9
            rL, ra, rb = (float(np.median(v[core])) for v in (L, a, b)); rC = float(np.hypot(ra, rb))
            poly = NOT_ROOF.get((angle, n))
            if poly:
                cut = np.zeros(m.shape, np.uint8); cv2.fillPoly(cut, [np.array(poly, np.int32)], 1)
                other = (L > rL + 0.08) | (np.hypot(a - ra, b - rb) > 0.02)
                other = cv2.morphologyEx(other.astype(np.uint8), cv2.MORPH_OPEN, _ell(1))
                other = cv2.dilate(other, _ell(1)).astype(np.float32)
                other = cv2.GaussianBlur(other, (0, 0), 0.7) * cut
                m = m * (1 - np.clip(other, 0, 1))
            if rC / rL > 0.06:
                dang = np.abs(np.angle(np.exp(1j * (np.arctan2(b, a) - np.arctan2(rb, ra)))))
                hue = dang < np.radians(np.where(L < 0.7 * rL, 50, 25))
                cl = C / np.maximum(L, 0.02) > 0.8 * rC / rL
                sky = (L > 1.08 * rL) & (b < rb - 0.03) & (a < ra + 0.02)
                ok = hue & ((C > 0.6 * rC) | cl) & ~sky
                ok = cv2.morphologyEx(ok.astype(np.uint8), cv2.MORPH_OPEN, _ell(1)) > 0
                hard = (m >= 0.5).astype(np.uint8)
                # put in
                grow = hue & (C / np.maximum(L, 0.02) > 0.9 * rC / rL) & (C > 0.5 * rC) & ~sky & ~(hard > 0)
                grow &= cv2.dilate(hard, _ell(12)) > 0
                if poly: grow &= ~(cut > 0)
                k, cc = cv2.connectedComponents((grow | (hard > 0)).astype(np.uint8), connectivity=8)
                hit = np.unique(cc[hard > 0]); grow &= np.isin(cc, hit[hit > 0])
                m = np.where(grow, 1.0, m); hard = (m >= 0.5).astype(np.uint8)
                # take out
                edge = (hard > 0) & (cv2.distanceTransform(hard, cv2.DIST_L2, 5) < 16)
                soft = (m > 0) & (m < 0.5)
                drop = (edge | soft) & ~ok
                keep = (m * ~drop >= 0.5).astype(np.uint8)
                k, cc = cv2.connectedComponents(keep, connectivity=8)
                big = np.bincount(cc.ravel()); big[0] = 0
                main = np.isin(cc, np.nonzero(big >= 200)[0])
                new = np.where(drop | ((m >= 0.5) & ~main), 0, m)
                # an edge pixel half roof, half not, keeps half: a 1-px soft rim on what stays
                rim = (cv2.dilate((new >= 0.5).astype(np.uint8), _ell(1)) > 0) & drop & hue
                new = np.where(rim, 0.5 * m, new)
                # a hole closed all round is roof if it is a dark speck (under 40 px), or under 1500 px and mostly of
                # the roof's colour (a shaded stretch of the drip edge's face), but not a vent's white
                inv = 1 - (new >= 0.5).astype(np.uint8)
                k, cc, st, _ = cv2.connectedComponentsWithStats(inv, 4)
                share = np.bincount(cc.ravel(), weights=ok.ravel().astype(np.float64), minlength=k) / np.maximum(st[:, cv2.CC_STAT_AREA], 1)
                small = np.zeros(k, bool)
                small[1:] = (st[1:, cv2.CC_STAT_AREA] < 40) | ((st[1:, cv2.CC_STAT_AREA] < 1500) & (share[1:] > 0.6))
                small[1:] &= (st[1:, 0] > 0) & (st[1:, 1] > 0)
                fill = small[cc] if not poly else small[cc] & ~(cut > 0)
                new = np.where(fill, 1.0, new)
            else:
                new = m
            print('roofclean', angle, n, 'C/L %.3f' % (rC / rL), '%.1fk -> %.1fk' % (m0 / 1e3, new.sum() / 1e3), flush=True)
            _wr(p, new)


def run_wallshade(angles=('front', 'aerial', 'back')):
    """a coloured wall in deep shade (the grill's shadow, the top under the eave) that the colour test left out: next
    to the wall (40 px) and joined to it, darker than three quarters of the lit wall, of its hue (within 10 degrees)
    and with at least 80% of its colour for its lightness. Glass, the door, the wood sections and the fixtures differ
    in hue or have less colour for their lightness; the door, roof and awning keep their own pixels"""
    O = seg.O
    for angle in angles:
        for n in range(1, 6):
            lab = oklab(cv2.imread(seg.S + f'cw{n}-{angle}.png'))
            L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]; C = np.hypot(a, b)
            p = O + f'cw{n}-{angle}-walls.png'; m = _rd(p)
            core = m > 0.9
            wL, wa, wb = (float(np.median(v[core])) for v in (L, a, b)); wC = float(np.hypot(wa, wb))
            if wC / wL <= 0.06: continue
            dang = np.abs(np.angle(np.exp(1j * (np.arctan2(b, a) - np.arctan2(wb, wa)))))
            like = (dang < np.radians(10)) & (C / np.maximum(L, 0.02) > 0.8 * wC / wL) & (L < 0.75 * wL)
            others = np.zeros(m.shape, bool)
            for q in ('door', 'roof', 'awning'):
                if os.path.exists(O + f'cw{n}-{angle}-{q}.png'): others |= _rd(O + f'cw{n}-{angle}-{q}.png') > 0.1
            hard = (m >= 0.5).astype(np.uint8)
            cand = like & ~others & ~(hard > 0) & (cv2.dilate(hard, _ell(40)) > 0)
            cand = cv2.morphologyEx(cand.astype(np.uint8), cv2.MORPH_OPEN, _ell(1)) > 0
            k, cc = cv2.connectedComponents((cand | (hard > 0)).astype(np.uint8), connectivity=8)
            hit = np.unique(cc[hard > 0]); add = cand & np.isin(cc, hit[hit > 0])
            soft = cv2.GaussianBlur(add.astype(np.float32), (0, 0), 0.6)
            new = np.maximum(m, np.where(add, 1.0, soft * (cv2.dilate(add.astype(np.uint8), _ell(1)) > 0) * ~others))
            print('wallshade', angle, n, '+%d px' % int(add.sum()), flush=True)
            _wr(p, new)


# the long eave in the cw1 frame (x from, x to, the edge's line), and the strip heights in full-size pixels:
# zone = how far above the fascia's top the drip edge and teeth reach; bg = the sky strip sampled above that
# run = how many rows of charcoal the fascia (front) or the gutter (back) shows below its top: more than the dark gap
# under a row of teeth
EAVES = {'front': dict(pts=[(470, 579), (1000, 442), (1100, 416), (1700, 257)], zone=46, bg=14, clear=(72, 34), run=16),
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
                # (a tooth in shade is lit by the sky: its hue turns up to 50 degrees toward blue)
                like = (dang < np.radians(np.where(Lc < 0.7 * rL, 50, 35))) & (Cc > 0.3 * rC)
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


def run_matte(parts=('awning',), angles=('front', 'aerial')):
    """the edge band of a coloured awning or door (2 px either side of its outline): the share of the part in each
    pixel, from the colours inside (the part, 2 px in) and outside (its neighbours, 2 px out) within 11 x 11 px of it.
    By colour alone: the dark gap round a door, or a bevel in shade, is no lighter or darker share of the paint.
    A white or pale part is read the same way where what lies next to it has a colour (a sage valance on a mustard
    wall), and keeps its outline elsewhere"""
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
                pale = cs / sL <= 0.06
                inner = cv2.erode(hard, _ell(2)).astype(np.float32)
                outer = 1 - cv2.dilate(hard, _ell(2)).astype(np.float32)
                band = (cv2.dilate(hard, _ell(2)) > 0) & ~(inner > 0)
                k = (11, 11)
                ci, co = cv2.blur(inner, k), cv2.blur(outer, k)
                # (a pale part by its lightness too: a white valance on a pale green wall differs from it in both; a
                # coloured one by its colour alone, as a dark gap beside it is no share of it)
                v = lab if pale else ab
                S = np.dstack([cv2.blur(v[..., c] * inner, k) for c in range(v.shape[2])]) / np.maximum(ci, 1e-6)[..., None]
                N = np.dstack([cv2.blur(v[..., c] * outer, k) for c in range(v.shape[2])]) / np.maximum(co, 1e-6)[..., None]
                d = S - N; sep2 = (d * d).sum(2)
                f = np.clip(((v - N) * d).sum(2) / np.maximum(sep2, 1e-9), 0, 1)
                ok = band & (ci > 0.08) & (co > 0.08) & (sep2 > 0.03 ** 2)
                # where the two sides are too alike in colour to tell: the share of the part's colour the pixel
                # carries along it, none if its hue is another, and no more than the outline allows
                par = (ab[..., 0] * sa + ab[..., 1] * sb) / cs
                perp = np.abs(ab[..., 0] * sb - ab[..., 1] * sa) / cs
                q = np.clip(par / cs, 0, 1) * np.clip(1 - (perp / np.maximum(par, 1e-6) - 0.3) / 0.3, 0, 1) * np.minimum(1, 2 * m)
                # (a white or pale part has no colour of its own to measure that by: there it keeps its outline)
                new = np.where(ok, f, m if pale else np.where(band, q, m))
                _wr(pp, new)
                # the walls take back what the part gives up next to them, and never share a pixel with it
                # (as much as the wall makes up of what lies outside, there)
                wp = O + f'cw{n}-{angle}-walls.png'; w = _rd(wp)
                wn = cv2.blur(w * outer, k) / np.maximum(co, 1e-6)
                give = np.clip(m - new, 0, 1) * np.clip(wn, 0, 1)
                _wr(wp, np.minimum(w + give, 1 - new))
                print('matte', angle, n, part, 'band %.1fk px, %.0f%% read from both sides' % (band.sum() / 1e3, 100 * ok.sum() / max(1, band.sum())),
                      '%.1fk -> %.1fk' % (m.sum() / 1e3, new.sum() / 1e3), flush=True)
