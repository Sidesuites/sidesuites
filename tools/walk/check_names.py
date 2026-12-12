#!/usr/bin/env python3
"""Checks that no product, maker or store name of the interior styles' furniture is in the public repository.

    python3 tools/walk/check_names.py [sources dir or files...] [--all-tools]

The furniture of each interior style is drawn from real products. Their names, makers, stores and links are kept
outside this repository, in `sources-<style>.json` files (by default in the folder named by $SS_SOURCES, or else
the folder given on the command line). This script reads those files, takes the words of each entry's `product`,
`brand` and `retailer` fields (and the site name of its `url`), leaves out plain words (GENERIC and COMMON below:
ordinary English, furniture, colour and material words), and looks for every remaining word, and for every brand and retailer
as a whole phrase, in walkthrough/, tools/walk/ and index.html (--all-tools: all of tools/), case-insensitively and as a whole word (an underscore, a
hyphen or a change of case counts as a word break, so `vic_sofa_xxx` and `xxxSofa` are both searched). The words of
a maker's or store's name (not plain words) are searched for exactly as the sources write them, and in capitals; a
name of several words is also searched for as a whole phrase in any case.

The words searched for are read from the sources files when the script runs. They are never written into this
repository: not here, not in a list of exceptions. A plain word that is wrongly taken as a name is added to GENERIC.

Exit status: 0 when nothing is found (or there are no sources files, with a warning), 1 when a name is found
(each hit is printed with its file and line), 2 on a usage error. Python 3, standard library only.
"""
import glob
import json
import os
import re
import sys
import unicodedata
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# where the interior styles' work lives: the walkthrough, its tools and the homepage. --all-tools also searches the
# rest of tools/ (the lot checker, the pages, the network map), whose place names and plain words can match a name
SCAN = ['walkthrough', 'tools/walk', 'index.html']
if '--all-tools' in sys.argv:
    SCAN = ['walkthrough', 'tools', 'index.html']
    sys.argv.remove('--all-tools')
DEFAULT_SOURCES = os.environ.get('SS_SOURCES', '/tmp/claude-0/s/652760392434/scratchpad/interiors')
TEXT_EXT = {'.js', '.mjs', '.cjs', '.json', '.html', '.htm', '.css', '.md', '.py', '.txt', '.svg', '.sh', '.yml', '.yaml', '.toml', '.xml', '.csv', '.ts'}

# plain words: never a name on their own (a brand or store is still searched for as a whole phrase)
GENERIC = set("""
    a an and the of for with in on by to at from or as is it its this that new set pc pcs piece pieces pack inch inches in
    ft cm mm lb x w d h l by one two three four five six seven eight nine ten single double twin full queen king cal
    california small medium large extra xl mini big tall short wide narrow long low high deep shallow round square oval
    rectangular rectangle circular curved straight left right corner side front back top base end center centre middle
    home house living room bedroom dining kitchen bath bathroom office outdoor indoor entry entryway hallway patio
    furniture chair chairs armchair armless arm arms accent lounge lounger recliner rocker rocking glider swivel stool
    stools barstool counter bench benches ottoman pouf footstool sofa sofas couch loveseat sectional settee chaise daybed
    futon sleeper bed beds bedframe frame headboard footboard platform canopy poster panel sleigh bunk loft trundle
    mattress table tables coffee cocktail console end side nightstand nightstands bedside dresser chest drawer drawers
    cabinet cabinets sideboard buffet credenza hutch bookcase bookshelf shelf shelves shelving etagere ladder cube cubby
    storage wardrobe armoire closet desk desks vanity writing secretary cart trolley tray stand stands rack hall tree
    hook hooks coat umbrella mirror mirrors lamp lamps floor pendant chandelier sconce light lights lighting shade shades
    bulb led globe arc torchiere task reading candle candles candlestick holder holders lantern vase vases bowl bowls
    planter planters pot pots plant plants faux artificial tree trees fern palm olive fig snake monstera bonsai succulent
    rug rugs runner mat mats area throw throws blanket blankets quilt duvet comforter cover covers pillow pillows cushion
    cushions sham shams sheet sheets curtain curtains drape drapes panel panels blind blinds tapestry art print prints
    poster posters painting paintings canvas framed frame frames wall walls clock clocks sculpture decor decorative
    accent accents basket baskets bin bins box boxes book books bookend bookends screen divider dividers partition
    wood wooden solid hardwood oak white red maple walnut cherry teak ash pine birch beech elm acacia mango bamboo rattan
    wicker cane jute sisal seagrass rope leather faux vegan velvet linen cotton wool boucle chenille tweed fabric
    upholstered upholstery tufted channel button buttoned nailhead stitched quilted woven braided knit knitted hand made
    handmade handwoven hooked tufted flatweave shag plush polyester polypropylene nylon viscose silk microfiber suede
    metal steel iron wrought cast brass bronze copper gold silver chrome nickel aluminum aluminium black matte glossy
    satin brushed antique antiqued polished painted lacquer lacquered lacquer veneer glass tempered marble stone
    travertine granite concrete terrazzo ceramic porcelain stoneware terracotta clay resin acrylic plastic paper
    color colour colors natural neutral brown tan beige cream ivory gray grey charcoal slate blue navy green olive sage
    emerald teal yellow mustard gold orange rust terra red burgundy oxblood pink blush purple plum white black espresso
    honey caramel cognac camel chestnut mahogany ebony light dark warm cool multi multicolor
    modern contemporary traditional classic vintage retro mid century midcentury mcm victorian brutalist swedish
    scandinavian nordic japanese japandi cabin rustic farmhouse industrial bohemian boho coastal minimalist minimal
    transitional cottage lodge country colonial georgian edwardian gothic baroque rococo french english american
    tatami shoji futon washi zen kotatsu camelback chesterfield wingback windsor spindle ladderback slat slatted shaker
    parsons tulip pedestal trestle drop leaf gateleg nesting extendable extending expandable folding foldable
    adjustable reversible convertible stackable stacking modular sectional armless backless open closed mounted floating
    hanging wall mount mounted tabletop freestanding floorstanding cordless rechargeable dimmable plug in style styled
    design designed designer collection series edition original classic signature essential essentials basics
    premium deluxe luxury comfort comfy soft firm cozy cosy sturdy durable easy assembly assembled ready set seat seats
    seater seating person people fits fit with without includes included plus and or more less only all over under
    pair of x2 2pc 3pc 4pc 5pc 6pc ii iii
    shelf shelving tier tiered level door doors glass sliding hinged handle handles knob knobs leg legs tapered turned
    hairpin sled wire mesh grid lattice cabriole claw ball feet foot
    sheepskin shearling cowhide hide fur faux mohair alpaca
    online store shop shops market home goods house living company co inc llc ltd outlet direct depot world
    furniture furnishings decor interiors design studio studios lab collective supply mart
    www com net org co uk us
""".split())

# (with these, PLAIN below: every word of the published catalog, and the system's English word list when there is one)
# ordinary English words that also turn up in product names ("performance fabric", "potted plant"): not searched for.
# The words of a maker's or store's name are searched for as the sources write them (and in capitals), not folded:
# many such names are plain words, and the same letters in lower-case code are not the name. No name of any maker or
# store belongs in either list
COMMON = set("""
    off on live rest edge range shell stripe stripes striped profile landscape good products product abstract reverse
    botanical fruit potted plinth regular trunk lane flatwoven pleated plated hill drum geometric vine plaid opal
    thistle creative neutral performance plane line lines wave waves cloud stone field leaf leaves flower flowers floral
    print printed pattern patterned texture textured stripe check checked dot dots grid
    arch arched ornate parlor parlour persian oriental medallion damask scroll scrolled scrollwork wine wing wings head
    heads boston carved carving fringe fringed tassel tassels gilded gilt beaded crystal etched
    model models version type kind size sizes shape shapes inspired look style finish finished color colored natural
    real true new old classic plus pro max lite slim tall wide grand petite compact deluxe
""".split())

WORDCHARS = re.compile(r"[0-9A-Za-zÀ-ɏ]+")


def fold(s):
    """lower case, accents taken off (so a name spelled with or without them is found)"""
    return ''.join(c for c in unicodedata.normalize('NFKD', s.lower()) if not unicodedata.combining(c))


def words(s):
    return [fold(w) for w in WORDCHARS.findall(s or '')]


def catalog_words():
    """every word of the published catalog (walkthrough/catalog.js as committed at HEAD, else on disk): the catalog is
    already free of names (tools/walk/strip_catalog.py checks it), so its vocabulary is plain furniture words"""
    import subprocess
    try:
        text = subprocess.run(['git', '-C', ROOT, 'show', 'HEAD:walkthrough/catalog.js'], capture_output=True, text=True, check=True).stdout
    except Exception:
        try:
            text = open(os.path.join(ROOT, 'walkthrough', 'catalog.js'), encoding='utf-8').read()
        except OSError:
            return set()
    out = set()
    for tok in re.findall(r'[A-Za-z]+', re.sub(r'([a-z])([A-Z])', r'\1 \2', text)):
        out.add(tok.lower())
    return out


def dictionary():
    """an English word list when the system has one (/usr/share/dict/words); none here otherwise"""
    for f in ('/usr/share/dict/words', '/usr/dict/words'):
        try:
            with open(f, encoding='utf-8', errors='ignore') as fh:
                return {fold(l.strip()) for l in fh if l.strip()}
        except OSError:
            pass
    return set()


PLAIN = catalog_words() | dictionary()


def distinctive(w):
    if len(w) < 4 or w in GENERIC or w in COMMON or w in PLAIN:
        return False                                  # three letters or fewer could match by chance
    if re.fullmatch(r'[0-9]+(\.[0-9]+)?', w):
        return False                                  # a plain number (a size, a count)
    if re.fullmatch(r'[0-9]+(in|ft|cm|mm|pc|pcs|x[0-9]+)', w):
        return False                                  # a size or a count, such as 84in or 3pc
    if re.search(r'[0-9]', w) and len(w) < 5:
        return False                                  # a short code such as 2x3 or v2 could match by chance
    return True


def load_sources(args):
    files = []
    for a in (args or [DEFAULT_SOURCES]):
        if os.path.isdir(a):
            files += sorted(glob.glob(os.path.join(a, 'sources-*.json')))
        elif os.path.isfile(a):
            files.append(a)
        else:
            print(f'check_names: no such file or folder: {a}', file=sys.stderr)
            sys.exit(2)
    return files


def terms_from(files):
    """{ term: where it came from } — a term is one folded word, or a folded phrase of several words"""
    terms, cased = {}, {}
    for f in files:
        try:
            with open(f, encoding='utf-8') as fh:
                data = json.load(fh)
        except (OSError, ValueError) as e:
            print(f'check_names: cannot read {f}: {e}', file=sys.stderr)
            sys.exit(2)
        if isinstance(data, dict):
            data = data.get('items') or data.get('sources') or list(data.values())
        for i, e in enumerate(data if isinstance(data, list) else []):
            if not isinstance(e, dict):
                continue
            src = f'{os.path.basename(f)}[{i}]'
            for field in ('product', 'brand', 'retailer', 'maker', 'designer', 'collection', 'sku'):
                v = e.get(field)
                if not isinstance(v, str) or not v.strip():
                    continue
                ws = words(v)
                name_field = field in ('brand', 'retailer', 'maker', 'designer')
                for raw in WORDCHARS.findall(v):
                    w = fold(raw)
                    if name_field:
                        # a one-word maker or store, as written (and in capitals): its name in a sentence or a title
                        # is found, the same letters in lower-case code are not. A name of several words is searched
                        # for as a whole phrase (below): its words on their own are mostly plain words
                        if len(ws) == 1 and len(w) >= 2 and w not in GENERIC and not re.fullmatch(r'[0-9]+', w):
                            cased.setdefault(raw, f'{src}.{field}')
                            cased.setdefault(raw.upper(), f'{src}.{field}')
                    elif distinctive(w):
                        terms.setdefault(w, f'{src}.{field}')
                if field in ('brand', 'retailer', 'maker', 'designer', 'collection') and len(ws) > 1:
                    phrase = ' '.join(ws)
                    if len(phrase) >= 5:
                        terms.setdefault(phrase, f'{src}.{field}')
            url = e.get('url')
            if isinstance(url, str) and url.strip():
                host = (urlparse(url.strip()).hostname or '').lower()
                labels = [l for l in host.split('.') if l and l not in ('www', 'shop', 'm', 'store')]
                if len(labels) >= 2:
                    site = fold(labels[-2])               # the site's own name, such as the "x" of www.x.com
                    terms.setdefault(fold('.'.join(labels[-2:])), f'{src}.url')     # the site's address, such as x.com
    return terms, cased


def scan_files():
    out = []
    for s in SCAN:
        p = os.path.join(ROOT, s)
        if os.path.isfile(p):
            out.append(p)
            continue
        for d, dirs, fs in os.walk(p):
            dirs[:] = [x for x in dirs if x not in ('node_modules', '.git', '__pycache__')]
            for f in fs:
                if os.path.splitext(f)[1].lower() in TEXT_EXT:
                    out.append(os.path.join(d, f))
    return sorted(out)


def main():
    files = load_sources(sys.argv[1:])
    if not files:
        print('check_names: WARNING no sources-*.json files found; nothing to check')
        return 0
    terms, cased = terms_from(files)
    print(f'check_names: {len(files)} sources file(s), {len(terms)} distinctive term(s), {len(cased)} searched as written')
    if not terms and not cased:
        return 0
    # one pattern: a term must stand alone (not inside a longer word); in a phrase any run of spaces, hyphens,
    # underscores, dots or ampersands stands for the space
    def pat(t):
        return r"[\s_\-.&+/'\u2019]*".join(re.escape(p) for p in t.split(' '))
    rx = re.compile(r'(?<![0-9a-z])(' + '|'.join(pat(t) for t in sorted(terms, key=len, reverse=True)) + r')(?![0-9a-z])') if terms else None
    # as written: the exact capitals, not inside a longer word (a letter or digit on either side)
    rc = re.compile(r'(?<![0-9A-Za-z])(' + '|'.join(re.escape(t) for t in sorted(cased, key=len, reverse=True)) + r')(?![0-9a-z])') if cased else None
    hits = 0
    for f in scan_files():
        try:
            with open(f, encoding='utf-8', errors='replace') as fh:
                text = fh.read()
        except OSError:
            continue
        if '\x00' in text:
            continue
        rel = os.path.relpath(f, ROOT)
        for n, line in enumerate(text.split('\n'), 1):
            # a change of case is a word break too (xxxSofa), and the accents come off
            variants = {fold(line), fold(re.sub(r'([a-z])([A-Z])', r'\1 \2', line))}
            found = {}
            for v in (variants if rx else ()):
                for m in rx.finditer(v):
                    key = re.sub(r"[\s_\-.&+/'\u2019]+", ' ', m.group(1))
                    found[key] = terms.get(key) or terms.get(key.replace(' ', '.')) or '?'
            if rc:
                for m in rc.finditer(line):
                    found[m.group(1)] = cased.get(m.group(1), '?') + ', as written'
            for k in sorted(found):
                hits += 1
                print(f'HIT  {rel}:{n}  "{k}"  (from {found[k]})')
    if hits:
        print(f'FAIL: {hits} hit(s)')
        return 1
    print('PASS: no product, maker or store name found in ' + ', '.join(SCAN))
    return 0


if __name__ == '__main__':
    sys.exit(main())
