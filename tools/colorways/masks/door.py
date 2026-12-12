# The door is drawn the same in every render: build its mask from the two renders where the door
# colour stands out from the glass (cw1 terracotta, cw3 mustard), then place it on each render.
import cv2, numpy as np, sys
from ecc import estimate
import seg
from seg import guided, model, dist, oklab, SEEDS
def run_door(angles):
  S, O = seg.S, seg.O
  for angle in angles or ['front', 'aerial']:
      AFF = {1: np.eye(2, 3, dtype=np.float32)}
      for n in range(2, 6): AFF[n] = estimate(angle, n)[0]
      m1 = cv2.imread(O + f'cw1-{angle}-door.png', 0).astype(np.float32) / 255
      H, W = m1.shape
      m3 = cv2.warpAffine(cv2.imread(O + f'cw3-{angle}-door.png', 0).astype(np.float32) / 255, AFF[3], (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
      tpl = ((m1 + m3) / 2 >= 0.5).astype(np.float32)
      # small holes (scuffs, handle shadow on the paint) close up; the glass panes stay open
      tpl = cv2.morphologyEx(tpl, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
      for n in range(1, 6):
          img = cv2.imread(S + f'cw{n}-{angle}.png'); gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
          m = cv2.warpAffine(tpl, AFF[n], (W, H), flags=cv2.INTER_LINEAR) if n > 1 else tpl
          hard = (m >= 0.5).astype(np.float32)
          soft = np.clip(guided(gray, hard, 2, 5e-4), 0, 1) * (cv2.dilate(hard, np.ones((3, 3), np.uint8)) > 0)
          soft = np.maximum(np.minimum(soft, 1), cv2.erode(hard, np.ones((3, 3), np.uint8)))
          # near the outline, keep only what looks like this render's door paint (not the wood frame or the glass)
          lab = oklab(img)
          sb = [tuple(int(round(v)) for v in (np.array([[b[0], b[1], 1.0]]) @ AFF[n].T)[0].tolist() + (np.array([[b[2], b[3], 1.0]]) @ AFF[n].T)[0].tolist()) for b in SEEDS[angle]['door']]
          md = model(lab, sb)
          if float(np.hypot(*md['mu'])) >= 0.04: md['Ci'] = np.linalg.inv(np.linalg.inv(md['Ci']) + np.eye(2) * 0.02 ** 2)
          d, lr = dist(lab, md)
          like = np.clip((7.0 - d) / 4.0, 0, 1) * np.clip((lr - 0.45) / 0.2, 0, 1) * np.clip((1.6 - lr) / 0.2, 0, 1)
          inner = cv2.erode(hard, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) > 0
          soft = np.where(inner, soft, soft * like)
          cv2.imwrite(O + f'cw{n}-{angle}-door.png', (soft * 255 + 0.5).astype(np.uint8))
          # walls never share a pixel with the door
          wp = O + f'cw{n}-{angle}-walls.png'; w = cv2.imread(wp, 0).astype(np.float32) / 255
          cv2.imwrite(wp, (np.minimum(w, 1 - soft) * 255 + 0.5).astype(np.uint8))
          print(angle, n, round(float(soft.sum() / 1e3), 1))
