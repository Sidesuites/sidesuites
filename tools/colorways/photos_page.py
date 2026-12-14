#!/usr/bin/env python3
"""Write the photographs into the Photos page (/photos/) and the photo rail on the home page.

Reads the files in img/colorways (every photograph has a 960 px JPEG there: colorway-{n}-{view}-960.jpg) and writes,
between the markers already in the pages:

    photos/index.html   <!-- chips:start --> ... <!-- chips:end -->   the twelve colorway filter buttons
                        <!-- tiles:start --> ... <!-- tiles:end -->   one tile per photograph, in a mixed order
                        <script id="phData" ...> ... </script>       the colours, the views and the words the page uses
                        <span class="ph-n">N</span>                 the number of photographs (also in the page title)
    index.html          <!-- rail:start --> ... <!-- rail:end -->     twelve photographs, one per colorway, none shown
                                                                     elsewhere on the site
                        <span class="ph-n">N</span>
    img/colorways/photos-og.jpg                                      the Photos page's link preview, 1200 x 630

    python3 tools/colorways/photos_page.py

Python 3 with Pillow. The same files always give the same pages.
"""
import json, os, re, sys
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
IMG = os.path.join(ROOT, 'img', 'colorways')

# The colorways (walls, front door, roof, awning), as in tools/design/src/data.js.
CW = {1: ('blue', 'terracotta', 'white', 'mustard'), 2: ('white', 'red', 'red', 'red'), 3: ('green', 'mustard', 'green', 'white'),
      4: ('terracotta', 'blue', 'blue', 'blue'), 5: ('mustard', 'white', 'mustard', 'green'), 6: ('white', 'blue', 'blue', 'blue'),
      7: ('green', 'terracotta', 'white', 'terracotta'), 8: ('blue', 'mustard', 'blue', 'white'), 9: ('white', 'mustard', 'white', 'mustard'),
      10: ('terracotta', 'green', 'green', 'green'), 11: ('red', 'white', 'white', 'white'), 12: ('mustard', 'blue', 'blue', 'blue')}
# paint, the roof's stock finish, the awning's fabric (its own name and number), as in data.js; the Spanish words agree
# with paredes (f. pl.), puerta (f.) and techo / toldo (m.)
COL = {
    'blue':       dict(en='Light blue', es='Azul claro', es_walls='azul claro', es_door='azul claro', hex='#CDDFEB',
                       roof=dict(en='Slate Blue', es='azul pizarra', hex='#5A8090'), awn=dict(en='Aqua', es='aguamarina', no='314153', hex='#60B9C4')),
    'green':      dict(en='Light green', es='Verde claro', es_walls='verde claro', es_door='verde claro', hex='#CBE0CB',
                       roof=dict(en='Patina Green', es='verde pátina', hex='#7C9C70'), awn=dict(en='Sage', es='verde salvia', no='338775', hex='#869B8C')),
    'terracotta': dict(en='Terracotta', es='Terracota', es_walls='terracota', es_door='terracota', hex='#A6491A',
                       roof=dict(en='Terra Cotta', es='terracota', hex='#8F4235'), awn=dict(en='Brick', es='ladrillo', no='338777', hex='#8D413F')),
    'white':      dict(en='White', es='Blanco', es_walls='blancas', es_door='blanca', hex='#F1EDE2',
                       roof=dict(en='Bone White', es='blanco hueso', hex='#E4E6E2'), awn=dict(en='White', es='blanco', no='314910', hex='#E3E3E3')),
    'mustard':    dict(en='Mustard', es='Mostaza', es_walls='mostaza', es_door='mostaza', hex='#C08A17',
                       roof=dict(en='Sierra Tan', es='color tostado', hex='#A38F78'), awn=dict(en='Yellow', es='amarillo', no='338779', hex='#DCBA43')),
    'red':        dict(en='Red', es='Rojo', es_walls='rojas', es_door='roja', hex='#B5332A',
                       roof=dict(en='Deep Red', es='rojo intenso', hex='#A42A36'), awn=dict(en='Red', es='rojo', no='314001', hex='#B42730')),
}
# The views. en/es: the label; en_alt/es_alt: the words in the alt text; group: the view filter; shows: the colored
# parts the camera sees (the roof surface only from the air).
VIEW = {
    'front':  dict(en='Front corner', es='Esquina del frente', en_alt='from the front corner', es_alt='desde la esquina del frente', group='front', shows=['walls', 'door', 'awning']),
    'entry':  dict(en='Entry end', es='Frente de la entrada', en_alt='the entry end, straight on', es_alt='el frente de la entrada', group='front', shows=['walls', 'door', 'awning']),
    'door':   dict(en='Front door', es='Puerta principal', en_alt='the front door up close', es_alt='la puerta principal de cerca', group='front', shows=['walls', 'door']),
    'side':   dict(en='Grill side', es='Lado de la parrilla', en_alt='the grill side, straight on', es_alt='el lado de la parrilla', group='grill', shows=['walls', 'awning']),
    'grill':  dict(en='Grill station', es='Estación de parrilla', en_alt='the grill station under the awning', es_alt='la estación de parrilla bajo el toldo', group='grill', shows=['walls', 'awning']),
    'lawn':   dict(en='From the lawn', es='Desde el césped', en_alt='the grill side from the lawn', es_alt='el lado de la parrilla desde el césped', group='grill', shows=['walls', 'awning']),
    'rear':   dict(en='Back corner, grill side', es='Esquina trasera, lado de la parrilla', en_alt='the back corner on the grill side', es_alt='la esquina trasera del lado de la parrilla', group='back', shows=['walls', 'awning']),
    'back':   dict(en='Back corner, A/C side', es='Esquina trasera, lado del A/C', en_alt='the back corner on the A/C side', es_alt='la esquina trasera del lado del A/C', group='back', shows=['walls']),
    'aerial': dict(en='From above', es='Desde arriba', en_alt='from above', es_alt='desde arriba', group='above', shows=['walls', 'door', 'roof', 'awning']),
    'drone':  dict(en='From above', es='Desde arriba', en_alt='from above, over the entry corner', es_alt='desde arriba, sobre la esquina de la entrada', group='above', shows=['walls', 'door', 'roof', 'awning']),
}
# the photographs made in late-afternoon light (tools/colorways: the CW-3 prompts)
# the photographs where the awning is out of sight (the alt text leaves it out)
NO_AWN = {'colorway-11-drone'}
GOLD = {(2, 'lawn'), (4, 'lawn'), (6, 'lawn'), (8, 'lawn'), (10, 'lawn'), (12, 'lawn'), (3, 'rear'), (7, 'rear'), (11, 'rear'), (9, 'back')}
UI = {'colorway': dict(en='Colorway', es='Combinación'), 'gold': dict(en='Golden hour', es='Hora dorada'),
      'walls': dict(en='Walls', es='Paredes'), 'door': dict(en='Front door', es='Puerta'),
      'roof': dict(en='Roof', es='Techo'), 'awning': dict(en='Awning', es='Toldo')}
# the image widths the browser picks from: a tile, a big tile, the viewer
SIZES = {'tile': '(min-width: 1440px) 330px, (min-width: 1200px) 23vw, (min-width: 700px) 31vw, 48vw',
         'big': '(min-width: 1440px) 670px, (min-width: 1200px) 47vw, (min-width: 700px) 64vw, 100vw',
         'lb': '(min-width: 1000px) 86vw, 100vw'}
# the first photographs of the grid, the strongest ones (the rest follow in the mixed order); missing ones are skipped
LEAD = ['colorway-6-front', 'colorway-10-drone', 'colorway-3-front', 'colorway-7-door', 'colorway-12-lawn', 'colorway-11-front']
# the order the views take in each colorway, turned one step per colorway, so neighbours differ
SEQ = ['front', 'drone', 'grill', 'door', 'side', 'rear', 'entry', 'lawn', 'back', 'aerial']
CW_ORDER = [1, 7, 4, 10, 2, 8, 5, 11, 3, 9, 6, 12]


def photos():
    out = []
    for f in sorted(os.listdir(IMG)):
        m = re.match(r'colorway-(\d+)-([a-z]+)-960\.jpg$', f)
        if not m or int(m.group(1)) not in CW or m.group(2) not in VIEW:
            continue
        n, v = int(m.group(1)), m.group(2)
        base = f'colorway-{n}-{v}'
        need = [f'{base}-{w}.webp' for w in (640, 960, 1440)]
        if not all(os.path.exists(os.path.join(IMG, x)) for x in need):
            sys.exit(f'{base}: a WebP size is missing')
        w, h = Image.open(os.path.join(IMG, f)).size
        out.append(dict(id=base, n=n, v=v, gold=(n, v) in GOLD, w=w, h=h))
    return out


def mixed(items):
    """A mixed order: the lead photographs, then each next one from a colorway not in the last four and a view group
    not in the last two (relaxed when nothing fits)."""
    rank = {}
    for it in items:
        k = CW_ORDER.index(it['n'])
        seq = SEQ[k % len(SEQ):] + SEQ[:k % len(SEQ)]
        rank[it['id']] = (seq.index(it['v']), k)
    pool = sorted(items, key=lambda it: rank[it['id']])
    by_id = {it['id']: it for it in items}
    out = [by_id[i] for i in LEAD if i in by_id]
    pool = [it for it in pool if it not in out]
    while pool:
        for gap_cw, gap_v in ((4, 2), (3, 1), (2, 1), (1, 0), (0, 0)):
            last_cw = {o['n'] for o in out[-gap_cw:]} if gap_cw else set()
            last_v = {VIEW[o['v']]['group'] for o in out[-gap_v:]} if gap_v else set()
            pick = next((it for it in pool if it['n'] not in last_cw and VIEW[it['v']]['group'] not in last_v), None)
            if pick:
                break
        out.append(pick)
        pool.remove(pick)
    return out


def alt_en(it):
    a, d, r, w = CW[it['n']]
    parts = []
    shows = VIEW[it['v']]['shows']
    if 'walls' in shows: parts.append(f"{COL[a]['en'].lower()} walls")
    if 'door' in shows: parts.append(f"a {COL[d]['en'].lower()} front door")
    if 'roof' in shows: parts.append(f"a {COL[r]['roof']['en'].lower()} roof")
    if 'awning' in shows and it['id'] not in NO_AWN: parts.append(f"a{'n' if COL[w]['awn']['en'][0] in 'AEIOU' else ''} {COL[w]['awn']['en'].lower()} awning")
    words = parts[0] if len(parts) == 1 else ', '.join(parts[:-1]) + ' and ' + parts[-1]
    gold = ', at golden hour' if it['gold'] else ''
    return f"Colorway {it['n']}, {VIEW[it['v']]['en_alt']}{gold}: a Sidesuites ADU with {words}. A Sidesuites render."


def alt_es(it):
    a, d, r, w = CW[it['n']]
    parts = []
    shows = VIEW[it['v']]['shows']
    if 'walls' in shows: parts.append('paredes ' + COL[a]['es_walls'])
    if 'door' in shows: parts.append('una puerta principal ' + COL[d]['es_door'])
    if 'roof' in shows: parts.append('un techo ' + COL[r]['roof']['es'])
    if 'awning' in shows and it['id'] not in NO_AWN: parts.append('un toldo ' + COL[w]['awn']['es'])
    words = parts[0] if len(parts) == 1 else ', '.join(parts[:-1]) + ' y ' + parts[-1]
    gold = ', a la hora dorada' if it['gold'] else ''
    return f"Combinación {it['n']}, {VIEW[it['v']]['es_alt']}{gold}: una ADU Sidesuites con {words}. Render de Sidesuites."


def picture(it, sizes, lazy=True, cls=''):
    b = '/img/colorways/' + it['id']
    lz = ' loading="lazy"' if lazy else ''
    srcset = ', '.join(f'{b}-{w}.webp {w}w' for w in (640, 960, 1440))
    return (f'<picture><source type="image/webp" srcset="{srcset}" sizes="{sizes}">'
            f'<img src="{b}-960.jpg" sizes="{sizes}" width="{it["w"]}" height="{it["h"]}"'
            f'{lz} decoding="async" alt="{alt_en(it)}"{cls}></picture>')


def tile(it, i):
    gold = ' data-gold' if it['gold'] else ''
    lab = f"Colorway {it['n']} · {VIEW[it['v']]['en']}" + (' · Golden hour' if it['gold'] else '')
    return (f'<li data-id="{it["id"]}" data-cw="{it["n"]}" data-v="{it["v"]}"{gold}>'
            f'<a class="ph" href="/img/colorways/{it["id"]}-1440.webp">{picture(it, SIZES["tile"], lazy=i >= 8)}'
            f'<span class="ph-lab" aria-hidden="true">{lab}</span></a></li>')


def chip(n):
    a, d, r, w = CW[n]
    return (f'<button type="button" class="chip n" data-cw="{n}" aria-pressed="false" '
            f'aria-label="Colorway {n}: {COL[a]["en"].lower()} walls, {COL[d]["en"].lower()} door" '
            f'style="--w:{COL[a]["hex"]};--d:{COL[d]["hex"]};--a:{COL[w]["awn"]["hex"]}"><span class="sw" aria-hidden="true"></span>{n}</button>')


def between(text, start, end, body, indent):
    i, j = text.index(start), text.index(end)
    return text[:i + len(start)] + '\n' + ''.join(indent + line + '\n' for line in body) + indent[:-2] + text[j:]


def used_elsewhere():
    """The photographs any other page shows (the home's rail and the Photos page aside)."""
    used = set()
    for dp, dn, fn in os.walk(ROOT):
        dn[:] = [d for d in dn if d not in ('.git', 'node_modules', 'preview-build', 'photos', 'tools', 'internal')]
        for f in fn:
            if not f.endswith(('.html', '.js')):
                continue
            t = open(os.path.join(dp, f), encoding='utf-8').read()
            if f == 'index.html' and dp == ROOT and '<!-- rail:start -->' in t:
                t = t[:t.index('<!-- rail:start -->')] + t[t.index('<!-- rail:end -->'):]
            used |= set(re.findall(r'colorway-\d+-[a-z]+(?=-\d)', t))
    return used


def rail(items):
    """One photograph per colorway, each a different view from its neighbours, none shown elsewhere on the site."""
    used = used_elsewhere()
    pref = ['drone', 'door', 'lawn', 'rear', 'grill', 'entry', 'front', 'side', 'back', 'aerial']
    out = []
    for k, n in enumerate(CW_ORDER):
        mine = {it['v']: it for it in items if it['n'] == n and it['id'] not in used}
        order = pref[k % len(pref):] + pref[:k % len(pref)]
        prev = VIEW[out[-1]['v']]['group'] if out else None
        pick = next((mine[v] for v in order if v in mine and VIEW[v]['group'] != prev), None) or next((mine[v] for v in order if v in mine), None)
        if pick:
            out.append(pick)
    return out


def rail_tile(it):
    lab = f"Colorway {it['n']}"
    return (f'<li><a class="rail-ph" href="/photos/#{it["id"]}">{picture(it, "(min-width: 1024px) 420px, (min-width: 640px) 46vw, 78vw", cls=f' data-alt-es="{alt_es(it)}"')}'
            f'<span class="rail-lab"><span class="rail-sw" aria-hidden="true" style="--w:{COL[CW[it["n"]][0]]["hex"]};--d:{COL[CW[it["n"]][1]]["hex"]};--a:{COL[CW[it["n"]][3]]["awn"]["hex"]}"></span>'
            f'<span data-cw="{it["n"]}">{lab}</span></span>'
            f'<span class="render-tag" aria-hidden="true" data-i18n="render_tag">Sidesuites render</span></a></li>')


def og(items):
    """The link preview: four photographs in a 2 x 2 grid with a 6 px white line between them."""
    pick = [i for i in ('colorway-6-front', 'colorway-10-drone', 'colorway-7-door', 'colorway-12-lawn') if any(it['id'] == i for it in items)]
    for it in items:
        if len(pick) == 4: break
        if it['id'] not in pick and it['n'] not in {int(p.split('-')[1]) for p in pick}: pick.append(it['id'])
    W, H, g = 1200, 630, 6
    cw, ch = (W - g) // 2, (H - g) // 2
    sheet = Image.new('RGB', (W, H), (255, 255, 255))
    for k, pid in enumerate(pick[:4]):
        im = Image.open(os.path.join(IMG, pid + '-1440.webp')).convert('RGB')
        s = max(cw / im.width, ch / im.height)
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
        x0, y0 = (im.width - cw) // 2, (im.height - ch) // 2
        sheet.paste(im.crop((x0, y0, x0 + cw, y0 + ch)), ((k % 2) * (cw + g), (k // 2) * (ch + g)))
    sheet.save(os.path.join(IMG, 'photos-og.jpg'), 'JPEG', quality=84, optimize=True, progressive=True)
    return pick[:4]


def main():
    items = photos()
    if not items:
        sys.exit('no photographs in img/colorways')
    order = mixed(items)
    count = len(order)
    data = {'cw': {str(n): list(v) for n, v in CW.items()}, 'col': COL,
            'view': {k: dict(en=v['en'], es=v['es'], es_alt=v['es_alt']) for k, v in VIEW.items()},
            'group': {k: v['group'] for k, v in VIEW.items()}, 'shows': {k: v['shows'] for k, v in VIEW.items()},
            'ui': UI, 'sizes': SIZES, 'noawn': sorted(NO_AWN)}

    p = os.path.join(ROOT, 'photos', 'index.html')
    t = open(p, encoding='utf-8').read()
    t = between(t, '<!-- chips:start -->', '<!-- chips:end -->', [chip(n) for n in sorted({it['n'] for it in items})], '          ')
    t = between(t, '<!-- tiles:start -->', '<!-- tiles:end -->', [tile(it, i) for i, it in enumerate(order)], '          ')
    t = re.sub(r'(<script id="phData" type="application/json">).*?(</script>)',
               lambda m: m.group(1) + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + m.group(2), t, flags=re.S)
    t = re.sub(r'(<span class="ph-n">)\d+(</span>)', lambda m: f'{m.group(1)}{count}{m.group(2)}', t)
    t = re.sub(r'\b\d+ Sidesuites renders of the Marcos', f'{count} Sidesuites renders of the Marcos', t)
    open(p, 'w', encoding='utf-8').write(t)

    h = os.path.join(ROOT, 'index.html')
    t = open(h, encoding='utf-8').read()
    if '<!-- rail:start -->' in t:
        t = between(t, '<!-- rail:start -->', '<!-- rail:end -->', [rail_tile(it) for it in rail(items)], '        ')
        t = re.sub(r'(<span class="ph-n">)\d+(</span>)', lambda m: f'{m.group(1)}{count}{m.group(2)}', t)
        open(h, 'w', encoding='utf-8').write(t)
    print(count, 'photographs; the preview shows', ', '.join(og(order)))


if __name__ == '__main__':
    main()
