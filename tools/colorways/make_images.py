#!/usr/bin/env python3
"""Build the website sizes of the colorway photographs.

Input: a folder holding the 15 finals as cw{1..5}-{front,aerial,back}.png (2752 x 1536, the AI renders of
design basis CW-2, with its two local retouches: the maker's logo off the outdoor unit in the back views, the stray
meter off the Colorway 2 aerial). Output: img/colorways/colorway-{n}-{angle}-{w}.{jpg,webp} at the widths below,
plus a 320px front view per colorway for the colorway tool's preset cards.

    python3 tools/colorways/make_images.py <folder-with-the-15-pngs> img/colorways

Python 3 with Pillow. The same input always gives the same files.
"""
import sys, os
from PIL import Image

WIDTHS = [640, 960, 1440, 2000]
ANGLES = ['front', 'aerial', 'back']

def main(src, out):
    os.makedirs(out, exist_ok=True)
    for n in range(1, 6):
        for a in ANGLES:
            im = Image.open(os.path.join(src, f'cw{n}-{a}.png')).convert('RGB')
            ws = WIDTHS + ([320] if a == 'front' else [])
            for w in ws:
                h = round(im.height * w / im.width)
                r = im.resize((w, h), Image.LANCZOS)
                base = os.path.join(out, f'colorway-{n}-{a}-{w}')
                r.save(base + '.jpg', 'JPEG', quality=80, optimize=True, progressive=True, subsampling='4:2:0')
                r.save(base + '.webp', 'WEBP', quality=78, method=6)
            print(f'colorway {n} {a}: {im.width} x {im.height}')

if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
