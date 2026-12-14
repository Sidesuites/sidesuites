#!/usr/bin/env python3
"""Build the website sizes of the interior photographs (Sidesuites renders of the furnished walkthrough).

Each one is a frame of the 3D walkthrough (walkthrough/one-bedroom or walkthrough/studio, furnished, in one of its
seven styles), turned into a photograph by the same image model as the colorway renders, keeping the camera, the room
and every piece of furniture. Input: a folder holding the chosen finals, 2528 x 1696 PNG, named by the camera:

    m-living    The Marcos (one bedroom), living room, mid-century style
    m-bed       The Marcos, bedroom, Swedish style
    m-kitchen   The Marcos, kitchen and entry, Japanese style
    c-living    The Cesar (studio), the whole room from the entry end, Swedish style
    c-cabin     The Cesar, the room toward the window, cabin style
    c-classic   The Cesar, the room toward the window, Victorian style
    c-japanese  The Cesar, the room toward the window, Japanese style

Output, in img/interiors: {name}-{w}.webp at 640, 960 and 1440 px, and {name}-960.jpg for browsers without WebP,
where name is the site's name for the camera (marcos-living, marcos-bedroom, ...), at make_cw3.py's quality settings.

    python3 tools/colorways/make_interiors.py <folder-with-the-finals> img/interiors

Python 3 with Pillow. The same input always gives the same files. A camera missing from the folder is skipped.
"""
import sys, os
from PIL import Image

NAME = {'m-living': 'marcos-living', 'm-bed': 'marcos-bedroom', 'm-kitchen': 'marcos-kitchen',
        'c-living': 'cesar-living', 'c-cabin': 'cesar-cabin', 'c-classic': 'cesar-classic',
        'c-japanese': 'cesar-japanese'}

def main(src, out):
    os.makedirs(out, exist_ok=True)
    for cam, name in NAME.items():
        p = os.path.join(src, cam + '.png')
        if not os.path.exists(p):
            print('skip', cam); continue
        im = Image.open(p).convert('RGB')
        for w in (640, 960, 1440):
            h = round(im.height * w / im.width)
            r = im.resize((w, h), Image.LANCZOS)
            r.save(os.path.join(out, '%s-%d.webp' % (name, w)), 'WEBP', quality=74, method=6)
            if w == 960:
                r.save(os.path.join(out, '%s-%d.jpg' % (name, w)), 'JPEG', quality=78, optimize=True, progressive=True, subsampling='4:2:0')
        print(name, im.size)

if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
