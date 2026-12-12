"""Soft part masks for the 15 colorway renders, by colour plus agreement across the five renders of an angle."""
import cv2, numpy as np, json, sys, os
# set by make_masks.py: the folder of the 15 finals, and a work folder for the masks
S = os.environ.get('CW_FINALS', '') + '/'
O = os.environ.get('CW_WORK', '') + '/'

def oklab(bgr):
    rgb = bgr[..., ::-1].astype(np.float32) / 255.0
    lin = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    M1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]], np.float32)
    lms = np.cbrt(lin @ M1.T)
    M2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468], [1.9779984951, -2.4285922050, 0.4505937099], [0.0259040371, 0.7827717662, -0.8086757660]], np.float32)
    return lms @ M2.T

# seed boxes (x0, y0, x1, y1) in full-res pixels, per angle and part; the same for the five colorways (they line up)
SEEDS = {
  'front': {
    'walls': [(1340, 560, 1640, 1200), (520, 700, 560, 1050), (2070, 565, 2270, 630)],
    'door': [(1915, 680, 2025, 735), (1915, 1180, 2025, 1225)],
    'roof': [(1790, 268, 1830, 282), (1890, 300, 1920, 314), (990, 440, 1010, 448), (1090, 412, 1110, 420)],
    'awning': [(700, 705, 860, 735)],
  },
  'aerial': {
    'walls': [(815, 560, 915, 760), (1450, 900, 1650, 1300)],
    'door': [(1832, 1000, 1880, 1040)],
    'roof': [(1100, 420, 1350, 520), (1550, 560, 1800, 700)],
    'awning': [(1040, 780, 1240, 900)],
  },
  'back': {
    'walls': [(1060, 620, 1280, 1140), (1760, 1040, 2000, 1180)],
    'roof': [(1700, 383, 1760, 397), (2190, 408, 2260, 422)],
  },
}
PARTS = ['walls', 'door', 'roof', 'awning']

def band(pts, up, down):
    top = [(x, y - up) for x, y in pts]; bot = [(x, y + down) for x, y in pts][::-1]
    return top + bot
# where each part can be (full-res polygons); the same for the five colorways of an angle
ROI = {
  'front': {
    'walls': [[(494, 615), (1726, 292), (2298, 505), (2298, 1240), (1700, 1330), (500, 1076)]],
    'roof': [band([(464, 581), (1000, 442), (1100, 416), (1726, 250), (1800, 277), (1900, 311), (2300, 477), (2372, 500)], 26, 22)],
    'door': [[(1885, 655), (2055, 655), (2055, 1255), (1885, 1255)]],
    'awning': [[(610, 600), (1250, 600), (1250, 680), (880, 805), (610, 805)]],
  },
  'aerial': {
    'walls': [[(668, 360), (1716, 965), (2160, 770), (2152, 800), (2125, 1235), (1695, 1425), (1662, 1398), (1380, 1202), (938, 862), (696, 700)]],
    'roof': [[(622, 300), (1105, 251), (2228, 735), (1716, 944)]],
    'door': [[(1785, 950), (1945, 950), (1945, 1330), (1785, 1330)]],
    'awning': [[(855, 690), (1130, 630), (1425, 800), (1345, 1065), (1095, 1065), (855, 905)]],
  },
  'back': {
    'walls': [[(488, 676), (1650, 452), (2262, 538), (2262, 1222), (1660, 1318), (488, 1088)]],
    'roof': [band([(1660, 388), (2330, 418)], 18, 18), band([(450, 636), (1680, 398)], 16, 4)],
  },
}
def roi_mask(angle, part, shape):
    m = np.zeros(shape, np.uint8)
    for poly in ROI[angle][part]: cv2.fillPoly(m, [np.array(poly, np.int32)], 1)
    return m


def feats(lab):
    L = np.maximum(lab[..., 0], 0.03)
    return L, lab[..., 1] / L, lab[..., 2] / L

def model(lab, boxes, auto=None):
    L, A, B = feats(lab)
    m = np.zeros(L.shape, bool)
    if auto is not None:
        C = np.hypot(A, B)
        m = auto & (B > -0.13) & (L > 0.08) & ~((L < 0.47) & (C < 0.06))
    else:
        for x0, y0, x1, y1 in boxes: m[y0:y1, x0:x1] = True
    l, a, b = L[m], A[m], B[m]
    med = np.array([np.median(l), np.median(a), np.median(b)])
    keep = (np.abs(a - med[1]) < 0.06) & (np.abs(b - med[2]) < 0.06) & (np.abs(l - med[0]) < 0.25 * med[0])
    l, a, b = l[keep], a[keep], b[keep]
    ab = np.stack([a, b], 1); mu = ab.mean(0); C = np.cov(ab.T) + np.eye(2) * 0.008 ** 2
    return {'L': float(np.median(l)), 'mu': mu, 'Ci': np.linalg.inv(C), 'sd': np.sqrt(np.diag(C)), 'n': int(keep.sum())}

SHADE = np.array([-0.03, -0.085], np.float32)   # how sky-lit shade moves a surface's (a/L, b/L)
def dist(lab, md):
    L, A, B = feats(lab)
    d = np.stack([A - md['mu'][0], B - md['mu'][1]], -1)
    lr = L / md['L']
    s = np.clip((d @ SHADE) / float(SHADE @ SHADE), 0, 1.2) * np.clip((0.9 - lr) / 0.3, 0, 1)   # only in shade
    d = d - s[..., None] * SHADE
    d2 = np.einsum('...i,ij,...j->...', d, md['Ci'], d)
    return np.sqrt(d2), L / md['L']

def guided(I, p, r, eps):
    mean = lambda x: cv2.boxFilter(x, -1, (2 * r + 1, 2 * r + 1))
    mI, mp = mean(I), mean(p); cov = mean(I * p) - mI * mp; var = mean(I * I) - mI * mI
    a = cov / (var + eps); b = mp - a * mI
    return mean(a) * I + mean(b)

this = sys.modules[__name__]

def run(angle, only=None):
    from ecc import estimate
    S, O = this.S, this.O
    parts = [p for p in PARTS if p in SEEDS[angle]]
    labs = {n: oklab(cv2.imread(S + f'cw{n}-{angle}.png')) for n in range(1, 6)}
    H, W = labs[1].shape[:2]
    AFF = {1: np.eye(2, 3, dtype=np.float32)}
    for n in range(2, 6): AFF[n] = estimate(angle, n)[0]
    to_k = lambda m, n: cv2.warpAffine(m, AFF[n], (W, H), flags=cv2.INTER_NEAREST)                       # cw1 frame -> cw n
    to_ref = lambda m, n: cv2.warpAffine(m, AFF[n], (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)  # cw n -> cw1 frame
    strict, loose, models, neut, wcol = {}, {}, {}, {}, {}
    for n in range(1, 6):
        for p in parts:
            R = to_k(roi_mask(angle, p, (H, W)), n) > 0
            auto = R if (p == 'roof' and angle != 'aerial') else None
            sb = [tuple(int(round(v)) for v in (np.array([[b[0], b[1], 1.0]]) @ AFF[n].T)[0].tolist() + (np.array([[b[2], b[3], 1.0]]) @ AFF[n].T)[0].tolist()) for b in SEEDS[angle][p]]
            md = model(labs[n], sb, auto); models[(n, p)] = md
            d, lr = dist(labs[n], md)
            neutral = float(np.hypot(*md['mu'])) < 0.04
            if p == 'door' and not neutral:   # a painted door picks up sheen across its height: widen its colour spread
                md['Ci'] = np.linalg.inv(np.linalg.inv(md['Ci']) + np.eye(2) * 0.02 ** 2); models[(n, p)] = md
                d, lr = dist(labs[n], md)
            if neutral: lo_s, lo_l, hi_s, hi_l = (0.55, 0.42, 1.3, 1.5) if p != 'walls' else (0.5, 0.38, 1.3, 1.5)
            else: lo_s, lo_l, hi_s, hi_l = (0.3, 0.18, 1.8, 2.2) if p in ('roof', 'awning') else (0.22, 0.16, 1.4, 1.7)
            neut[(n, p)] = neutral
            strict[(n, p)] = (d < 3.0) & (lr > lo_s) & (lr < hi_s) & R
            # how much a pixel looks like this part: 1 up to d 3, 0 from d 7 (edge pixels mixing two materials land in between)
            wcol[(n, p)] = (np.clip((7.0 - d) / 4.0, 0, 1) * ((lr > lo_l) & (lr < hi_l) & R)).astype(np.float16)
            loose[(n, p)] = (d < 7.0) & (lr > lo_l) & (lr < hi_l) & R
    res = {}
    DISTINCT = {'walls': [4, 5], 'door': [1, 2, 3], 'roof': [2, 3, 4, 5], 'awning': [1, 2, 4, 5]}
    for p in parts:
        cons = np.mean([to_ref(strict[(n, p)].astype(np.float32), n) for n in DISTINCT[p]], 0)
        cons = cv2.GaussianBlur(cons, (0, 0), 1.2)
        dl = np.mean([to_ref(loose[(n, p)].astype(np.float32), n) for n in DISTINCT[p]], 0)
        region = (cons >= 0.5).astype(np.uint8)
        region = cv2.morphologyEx(region, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
        # drop specks: keep components of a real size
        k, lab_cc, st, _ = cv2.connectedComponentsWithStats(region, 8)
        keep = np.zeros(k, bool); keep[1:] = st[1:, cv2.CC_STAT_AREA] >= (60 if p == 'roof' else 400)
        region = keep[lab_cc].astype(np.uint8)
        # holes inside the region that most renders call this part (shadows that fall on it in the distinctive ones)
        inv = 1 - region; k, cc, st, _ = cv2.connectedComponentsWithStats(inv, 4)
        for i in range(1, k):
            x, y, w, h, a = st[i]
            if x == 0 or y == 0 or x + w == W or y + h == H: continue
            sel = cc[y:y+h, x:x+w] == i
            if dl[y:y+h, x:x+w][sel].mean() >= 0.5: region[y:y+h, x:x+w][sel] = 1
        res[p] = (cons, region)
    out = {}
    for n in range(1, 6):
        if only and n not in only: continue
        img = cv2.imread(S + f'cw{n}-{angle}.png'); gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
        Ls = cv2.GaussianBlur(labs[n][..., 0], (0, 0), 1.0)
        GRAD = {n: cv2.magnitude(cv2.Sobel(Ls, cv2.CV_32F, 1, 0, ksize=3) / 8, cv2.Sobel(Ls, cv2.CV_32F, 0, 1, ksize=3) / 8)}
        ms = {}
        for p in parts:
            cons, region = res[p]
            region = to_k(region, n)
            st_k, lo_k = strict[(n, p)], loose[(n, p)]
            pas = st_k.copy()
            if neut[(n, p)]:
                # a white part: do not cross a real edge into a white neighbour (awning case, A/C unit, glass)
                pas &= GRAD[n] < 0.03
            core = cv2.erode(region, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
            k, cc = cv2.connectedComponents(pas.astype(np.uint8), connectivity=4)
            hit = np.unique(cc[(core > 0) & pas]); hit = hit[hit > 0]
            reg2 = np.isin(cc, hit).astype(np.uint8)
            # edge pixels and the thin dark joints between panels
            m = (lo_k & (cv2.dilate(reg2, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))) > 0)).astype(np.uint8)
            m |= (cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) & lo_k.astype(np.uint8))
            # fill holes inside the agreed region whose colour is this part's in shade (palm shadows), not openings
            inv = 1 - m; k, cc, stt, _ = cv2.connectedComponentsWithStats(inv, 4)
            for i in range(1, k):
                x, y, w, h, a = stt[i]
                if x == 0 or y == 0 or x + w == W or y + h == H: continue
                sel = cc[y:y+h, x:x+w] == i
                if (a < 400 and lo_k[y:y+h, x:x+w][sel].mean() > 0.5) or (region[y:y+h, x:x+w][sel].mean() > 0.6 and lo_k[y:y+h, x:x+w][sel].mean() > 0.6):
                    m[y:y+h, x:x+w][sel] = 1
            g = np.clip(guided(gray, m.astype(np.float32), 2, 5e-4), 0, 1)
            w = wcol[(n, p)].astype(np.float32)
            soft = np.where(m > 0, np.maximum(g, w), g * w)
            soft = soft * (cv2.dilate(m, np.ones((3, 3), np.uint8)) > 0)
            ms[p] = soft
        tot = sum(ms.values()); over = tot > 1
        for p in parts: ms[p] = np.where(over, ms[p] / np.maximum(tot, 1e-6), ms[p])
        for p in parts:
            cv2.imwrite(O + f'cw{n}-{angle}-{p}.png', (ms[p] * 255 + 0.5).astype(np.uint8))
        out[n] = {p: {'L': models[(n, p)]['L'], 'ab': [float(x) for x in models[(n, p)]['mu']], 'n': models[(n, p)]['n']} for p in parts}
        print(angle, n, {p: (models[(n, p)]['n'], round(float(ms[p].sum() / 1e3), 1)) for p in parts}, flush=True)
    return out

if __name__ == '__main__':
    angles = sys.argv[1:] or ['front', 'aerial', 'back']
    allm = {}
    for a in angles: allm[a] = run(a)
    json.dump({a: {str(n): v for n, v in d.items()} for a, d in allm.items()}, open(O + 'stats.json', 'w'), indent=1)
