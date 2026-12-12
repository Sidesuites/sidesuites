#!/usr/bin/env python3
"""Build the part masks and colour table behind Design one's photo view.

The photo view repaints one of the 15 colorway photographs with the visitor's colours, in the browser. For that it
needs, for each photograph, where each part is (walls, front door, roof, grill awning) and what each colour looks
like on each part from each camera. This script works both out from the 15 finals and writes:

    img/colorways/masks/cw{n}-{angle}.png   one grayscale strip per part, stacked top to bottom in the order of
                                            design/real.json "parts", 2000 px wide like the -2000 photographs
                                            (255 = all this part, 0 = none of it, in between at edges)
    design/real.json                        size, parts per camera, and the look of every colour on every part

    python3 tools/colorways/make_masks.py <folder-with-the-15-pngs> <work-folder>

Input: the same 15 finals as make_images.py (cw{1..5}-{front,aerial,back}.png, 2752 x 1536). The work folder keeps
the full-size masks. Python 3 with OpenCV and NumPy. Steps (in masks/):

  seg.py   each part from its colour, held to the area that the renders where it stands out agree on
           (the five renders line up within a pixel or two once aligned by ecc.py)
  door.py  the door outline from the two renders where the paint stands out from the glass, on all five
  trim.py  the thin roof trims (drip edge, eave flashing) that the colour test misses
  fix.py   the awning from the shape the coloured fabrics agree on (placed on each render, then fitted to it), the
           door as a slab with straight sides fitted to its edges, less its panes and its lock and lever, a coloured
           roof's outline by its colour (no fascia, no sky; the vents' white metal out), the drip edge and rib teeth
           along the long eaves, told from the sky behind them, a coloured wall in deep shade, and at a coloured
           awning's edge each pixel's share of the fabric, read from the colours on either side of the edge

"Look" is the median colour (Oklab) of a part where its mask is solid. The one colour a part never wears in the
five photographs is estimated from its swatch with the scale the other five follow.
"""
import json, os, sys
import cv2, numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(HERE, 'masks'))

# These mirror tools/design/src/data.js (COLORS and PRESETS). Keep them the same.
PRESETS = {1: dict(walls='blue', door='terracotta', roof='white', awning='mustard'),
           2: dict(walls='white', door='red', roof='red', awning='red'),
           3: dict(walls='green', door='mustard', roof='green', awning='white'),
           4: dict(walls='terracotta', door='blue', roof='blue', awning='blue'),
           5: dict(walls='mustard', door='white', roof='mustard', awning='green')}
SWATCH = {  # paint, roof finish, awning fabric
    'blue': ('#CDDFEB', '#5A8090', '#60B9C4'), 'green': ('#CBE0CB', '#7C9C70', '#869B8C'),
    'terracotta': ('#A6491A', '#8F4235', '#8D413F'), 'white': ('#F1EDE2', '#E4E6E2', '#E3E3E3'),
    'mustard': ('#C08A17', '#A38F78', '#DCBA43'), 'red': ('#B5332A', '#A42A36', '#B42730')}
PARTS = {'front': ['walls', 'door', 'roof', 'awning'], 'aerial': ['walls', 'door', 'roof', 'awning'], 'back': ['walls', 'roof']}
W_OUT, H_OUT = 2000, 1116   # the -2000 photographs from make_images.py


def swatch_lab(part, colour, oklab):
    h = SWATCH[colour][0 if part in ('walls', 'door') else 1 if part == 'roof' else 2]
    bgr = np.array([[[int(h[5:7], 16), int(h[3:5], 16), int(h[1:3], 16)]]], np.uint8)
    return oklab(bgr)[0, 0]


def main(finals, work):
    os.makedirs(work, exist_ok=True)
    os.environ['CW_FINALS'] = finals; os.environ['CW_WORK'] = work
    import seg, door, trim, fix
    seg.S = finals.rstrip('/') + '/'; seg.O = work.rstrip('/') + '/'
    for angle in PARTS: seg.run(angle)
    door.run_door(['front', 'aerial'])
    trim.run_trim(['front', 'aerial', 'back'])
    fix.run_awning(); fix.run_door(); fix.run_roofclean(); fix.run_eave(); fix.run_wallshade(); fix.run_matte()

    look = {a: {p: {} for p in parts} for a, parts in PARTS.items()}
    for a, parts in PARTS.items():
        for n in range(1, 6):
            lab = seg.oklab(cv2.imread(seg.S + f'cw{n}-{a}.png'))
            for p in parts:
                px = lab[cv2.imread(seg.O + f'cw{n}-{a}-{p}.png', 0) > 230]
                look[a][p][PRESETS[n][p]] = [float(np.median(px[:, i])) for i in range(3)]
        for p in parts:
            known = list(look[a][p])
            S_ = np.array([swatch_lab(p, c, seg.oklab) for c in known]); A_ = np.array([look[a][p][c] for c in known])
            kL = float(S_[:, 0] @ A_[:, 0] / (S_[:, 0] @ S_[:, 0]))
            kC = float(S_[:, 1:].ravel() @ A_[:, 1:].ravel() / (S_[:, 1:].ravel() @ S_[:, 1:].ravel()))
            for c in SWATCH:
                if c not in look[a][p]:
                    s = swatch_lab(p, c, seg.oklab); look[a][p][c] = [kL * float(s[0]), kC * float(s[1]), kC * float(s[2])]
                    print(f'{a} {p} {c}: estimated from its swatch (L x{kL:.2f}, colour x{kC:.2f})')

    out = os.path.join(ROOT, 'img', 'colorways', 'masks'); os.makedirs(out, exist_ok=True)
    for a, parts in PARTS.items():
        for n in range(1, 6):
            strips = [cv2.resize(cv2.imread(seg.O + f'cw{n}-{a}-{p}.png', 0), (W_OUT, H_OUT), interpolation=cv2.INTER_AREA) for p in parts]
            cv2.imwrite(os.path.join(out, f'cw{n}-{a}.png'), np.vstack(strips), [cv2.IMWRITE_PNG_COMPRESSION, 9])
    table = {'w': W_OUT, 'h': H_OUT, 'parts': PARTS,
             'look': {a: {p: {c: [round(v, 4) for v in lab] for c, lab in cs.items()} for p, cs in ps.items()} for a, ps in look.items()}}
    with open(os.path.join(ROOT, 'design', 'real.json'), 'w') as f:
        json.dump(table, f, separators=(',', ':'))
        f.write('\n')
    print('wrote', out, 'and design/real.json')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
