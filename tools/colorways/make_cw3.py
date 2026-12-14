#!/usr/bin/env python3
"""Build the website sizes of the CW-3 photographs: more angles of colorways 1 to 5, and colorways 6 to 12.

Input: a folder holding the chosen finals as cw{n}-{camera}.png (2752 x 1536), one per colorway and camera, named by
the camera of the 3D model they were made from:

    corner     eye level from the front corner (colorways 6 to 12; 1 to 5 have it from CW-2)
    front      straight-on view of the entry end
    door       close view of the entry
    grill      straight-on view of the long grilling side
    grillx     close view of the grill station
    backgrill  back corner on the grilling side
    aerial2    drone view above the entry corner on the A/C side
    lawn       low view of the grilling side from the grass
    backac     back corner on the A/C side (colorways 6 to 12; 1 to 5 have it from CW-2)

Output, in img/colorways: colorway-{n}-{slug}-{w}.webp at 640, 960 and 1440 px, and colorway-{n}-{slug}-960.jpg for
browsers without WebP. The slugs are the names the site uses:

    front -> entry, door -> door, grill -> side, grillx -> grill, backgrill -> rear, aerial2 -> drone, lawn -> lawn

The front-corner and back-corner views of colorways 6 to 12 are named front and back, as the CW-2 photographs of
colorways 1 to 5 are. The front corner also gets a 1440 px JPEG, so Design one can show any colorway's front
photograph when a browser has no 3D (colorways 1 to 5 keep their CW-2 sizes, up to 2000 px).

    python3 tools/colorways/make_cw3.py <folder-with-the-finals> img/colorways

Python 3 with Pillow. The same input always gives the same files. A camera missing from the folder is skipped.
"""
import sys, os
from PIL import Image

SLUG = {'front': 'entry', 'door': 'door', 'grill': 'side', 'grillx': 'grill', 'backgrill': 'rear',
        'aerial2': 'drone', 'lawn': 'lawn', 'corner': 'front', 'backac': 'back'}
CW2 = {'corner', 'backac'}          # colorways 1 to 5 have these from CW-2

def save(im, base, w, jpg, webp):
    h = round(im.height * w / im.width)
    r = im.resize((w, h), Image.LANCZOS)
    if jpg:
        r.save(base + '.jpg', 'JPEG', quality=78, optimize=True, progressive=True, subsampling='4:2:0')
    if webp:
        r.save(base + '.webp', 'WEBP', quality=74, method=6)

def main(src, out):
    os.makedirs(out, exist_ok=True)
    made = 0
    for n in range(1, 13):
        for cam, slug in SLUG.items():
            p = os.path.join(src, f'cw{n}-{cam}.png')
            if not os.path.exists(p):
                continue
            if cam in CW2 and n <= 5:
                continue                  # colorways 1 to 5 keep their CW-2 front and back photographs
            im = Image.open(p).convert('RGB')
            base = os.path.join(out, f'colorway-{n}-{slug}')
            for w in (640, 960, 1440):
                save(im, f'{base}-{w}', w, w == 960 or (w == 1440 and cam == 'corner'), True)
            made += 1
            print(f'colorway {n} {slug}: {im.width} x {im.height}')
    print(made, 'photographs')

if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
