import cv2, numpy as np, sys
import seg
from seg import ROI, roi_mask
def house_mask(angle, shape, d=81):
    m = np.zeros(shape, np.uint8)
    for p in ROI[angle]: m |= roi_mask(angle, p, shape)
    return cv2.dilate(m, np.ones((d, d), np.uint8))
def gm(g):
    g = cv2.GaussianBlur(g.astype(np.float32) / 255, (0, 0), 1.5)
    return cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1))
def estimate(angle, n, sc=0.5):
    a = cv2.imread(seg.S + f'cw1-{angle}.png', 0); b = cv2.imread(seg.S + f'cw{n}-{angle}.png', 0)
    hm = house_mask(angle, a.shape)
    A = cv2.resize(gm(a), None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA); B = cv2.resize(gm(b), None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA)
    M = cv2.resize(hm, None, fx=sc, fy=sc, interpolation=cv2.INTER_NEAREST)
    best = None
    for init in [np.eye(2, 3, dtype=np.float32)]:
        warp = init.copy()
        try:
            cc, warp = cv2.findTransformECC(A, B, warp, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 300, 1e-6), M, 5)
        except cv2.error as e:
            cc = -1
        best = (cc, warp)
    cc, warp = best
    W = warp.copy(); W[:, 2] /= sc   # maps ref (cw1) coords -> cw_n coords
    return W, cc
if __name__ == '__main__':
    for angle in sys.argv[1:] or ['front', 'aerial', 'back']:
        for n in [2, 3, 4, 5]:
            W, cc = estimate(angle, n)
            c = np.float32([[600, 400], [2200, 400], [2200, 1300], [600, 1300]])
            w = (c @ W[:, :2].T + W[:, 2]) - c
            print(angle, n, 'cc %.3f' % cc, 'corner shifts', np.round(w, 1).tolist(), flush=True)
