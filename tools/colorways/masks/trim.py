# Roof trims (drip edge, eave flashing, seam tips) are the roof's colour but darker and thin, so the strict
# colour model misses them. Next to each render's own roof mask, on the eave side, take pixels with the
# roof's hue (any shade) that are not sky, charcoal fascia or grass.
import cv2, numpy as np, sys
from ecc import estimate
import seg
from seg import oklab, feats, roi_mask, guided, band
EAVE = {'front': [band([(464, 581), (1000, 442), (1100, 416), (1726, 250), (1800, 277), (1900, 311), (2300, 477), (2372, 500)], 0, 40)],
        'back': [band([(1660, 388), (2330, 418)], 0, 32), band([(450, 636), (1680, 398)], 0, 18)], 'aerial': [[(628, 286), (1716, 934), (2240, 720), (2240, 770), (1716, 980), (628, 332)]]}
# the back edges border fence, hedges and lawn: only a strongly coloured roof is told apart from them there
TOP = {'aerial': [[(624, 284), (1105, 235), (2240, 722), (2228, 744), (1105, 262), (624, 310)]]}
GROW = {'front': 12, 'aerial': 18, 'back': 10}
def run_trim(angles):
  S, O = seg.S, seg.O
  for angle in angles or ['front', 'aerial', 'back']:
      AFF = {1: np.eye(2, 3, dtype=np.float32)}
      for n in range(2, 6): AFF[n] = estimate(angle, n)[0]
      H, W = 1536, 2752
      if EAVE[angle]:
          E = np.zeros((H, W), np.uint8)
          for poly in EAVE[angle]: cv2.fillPoly(E, [np.array(poly, np.int32)], 1)
      else:
          E = cv2.dilate(roi_mask(angle, 'roof', (H, W)), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (29, 29)))
      for n in range(1, 6):
          img = cv2.imread(S + f'cw{n}-{angle}.png'); lab = oklab(img)
          L, A, B = feats(lab); C = np.hypot(A, B)
          p = O + f'cw{n}-{angle}-roof.png'; r = cv2.imread(p, 0).astype(np.float32) / 255
          core = r > 0.9
          Lr = float(np.median(L[core])); Ar = float(np.median(A[core])); Br = float(np.median(B[core])); Cr = float(np.hypot(Ar, Br))
          g = GROW[angle]
          near = cv2.dilate(core.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * g + 1, 2 * g + 1))) > 0
          EE = E.copy()
          if Cr >= 0.06 and angle in TOP:
              for poly in TOP[angle]: cv2.fillPoly(EE, [np.array(poly, np.int32)], 1)
          eave = (cv2.warpAffine(EE, AFF[n], (W, H), flags=cv2.INTER_NEAREST) if n > 1 else EE) > 0
          ok = ~(B < -0.13) & ~((L < 0.47) & (C < 0.07)) & ~((A < -0.04) & (B > 0.05))   # not sky, not fascia, not grass/leaves
          if Cr >= 0.06:
              dang = np.abs(np.angle(np.exp(1j * (np.arctan2(B, A) - np.arctan2(Br, Ar)))))
              like = (dang < np.radians(24)) & (C > max(0.5 * Cr, 0.07)) & (C < 2.0 * Cr) & (L > 0.06) & (L < 1.6 * Lr)
          else:
              like = (C < 0.06) & (L > 0.62 * Lr) & (L < 1.2 * Lr)
          m = (like & ok & near & eave).astype(np.uint8)
          # only pieces that touch the roof
          k, cc = cv2.connectedComponents(m | core.astype(np.uint8), connectivity=8)
          hit = np.unique(cc[core]); m = (np.isin(cc, hit[hit > 0]) & (m > 0)).astype(np.float32)
          gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
          soft = np.clip(guided(gray, m, 1, 1e-3), 0, 1) * (cv2.dilate(m, np.ones((3, 3), np.uint8)) > 0) * ok * eave
          before = r.sum(); r = np.maximum(r, soft)
          cv2.imwrite(p, (r * 255 + 0.5).astype(np.uint8))
          print(angle, n, 'roof +%.1fk' % ((r.sum() - before) / 1e3))
