"""Gives light back to what an open door covers.

    python uncover.py <walkthrough folder> [<unit>:<look> ...]        nothing after the folder: every look of both units

The light is worked out with the inside doors standing open. The sliding bath door then stands right in front of the wall
beside it, so that piece of wall, the outlet on it and the foot the door slides on come out black, and in the one-bedroom
so does the strip of floor under the open bedroom door. That shows as soon as a visitor closes the door.
The wall takes the light that falls on the front of the door, which stands less than two inches before it; the strip of
floor runs from the light on one side of the door to the light on the other. Everything else keeps the light it has.

rebuild.sh runs this after pack.mjs. It changes baked/<look>-day, -elec, -m, -dir.webp and 24 points of <look>.bin, in
place. A look that has this light already is left alone, so it can be run again. Needs numpy and Pillow.
"""
import json, os, struct, sys, zlib
import numpy as np
from PIL import Image

INCH = .0254
WALL = 192.0                                     # the wall behind the open bath door: x, in inches along the home ...
Y0, Y1, Z0, Z1 = 38.0, 76.2, .75, 82.6           # ... and the piece of it the door covers (y across the home, z up)
STRIP = dict(x=(292.5, 328.4), y=(42.0, 43.9))   # the floor under the open bedroom door (one-bedroom)
LUM = np.array([.2126, .7152, .0722])


# ---------------------------------------------------------------- the packed files (pack.mjs writes them, engine/load.js reads them)
def read(f):
    b = open(f, 'rb').read(); assert b[:4] == b'SSW1', f; n = struct.unpack('<I', b[4:8])[0]
    return b[8:8 + n].decode(), zlib.decompress(b[8 + n:], -15)


def write(f, head, body):
    c = zlib.compressobj(9, zlib.DEFLATED, -15, 9); h = head.encode()
    open(f, 'wb').write(b'SSW1' + struct.pack('<I', len(h)) + h + c.compress(bytes(body)) + c.flush())


def unpack(b, count, size):
    """a stream of points, as meshoptimizer packs them (its vertex codec, version 0)"""
    assert b[0] == 0xa0, 'another version of the codec'
    tail = max(size, 32); last = np.frombuffer(b[len(b) - size:], np.uint8).copy(); out = np.zeros((count, size), np.uint8); at = 1; B = min(8192 // size & ~15, 256)
    for o in range(0, count, B):
        n = min(B, count - o); al = (n + 15) & ~15; G = al // 16
        for k in range(size):
            head = b[at:at + (G + 3) // 4]; at += (G + 3) // 4; d = np.zeros(al, np.uint8)
            for g in range(G):
                m = head[g >> 2] >> ((g & 3) * 2) & 3
                if m == 0: continue
                if m == 3: d[g * 16:g * 16 + 16] = np.frombuffer(b[at:at + 16], np.uint8); at += 16; continue
                bits = 2 if m == 1 else 4; nb = 2 * bits; s = (1 << bits) - 1
                v = [x >> sh & s for x in b[at:at + nb] for sh in ((6, 4, 2, 0) if bits == 2 else (4, 0))]; at += nb
                for i in range(16):
                    if v[i] == s: v[i] = b[at]; at += 1
                d[g * 16:g * 16 + 16] = v
            u = ((d >> 1) ^ (-(d & 1).astype(np.int16)).astype(np.uint8)).astype(np.uint8)[:n]; out[o:o + n, k] = (np.cumsum(u.astype(np.int64)) + int(last[k])) & 255
        last = out[o + n - 1].copy()
    assert at == len(b) - tail; return out


def repack(a):
    """the same, the other way: what unpack read comes out byte for byte"""
    count, size = a.shape; out = bytearray([0xa0]); last = a[0].copy(); B = min(8192 // size & ~15, 256)
    for o in range(0, count, B):
        v = a[o:o + B]; n = len(v); al = (n + 15) & ~15; G = al // 16
        for k in range(size):
            d = np.diff(np.concatenate([[np.int16(last[k])], v[:, k].astype(np.int16)])).astype(np.int8); z = np.zeros(al, np.uint8)
            z[:n] = ((d.astype(np.int16) << 1) ^ (d >> 7).astype(np.int16)).astype(np.uint8); head = bytearray((G + 3) // 4); body = bytearray(); was = -1
            for g in range(G):
                q = z[g * 16:g * 16 + 16]
                if not q.any(): was = 0; continue
                best, sz = 3, 16
                for m, bits in ((1, 2), (2, 4)):
                    s = (1 << bits) - 1; w = 2 * bits + int((q >= s).sum())
                    if w < sz or w == sz and m == was and best != 3: best, sz = m, w        # of two equal ways, the one the last group took
                head[g >> 2] |= best << ((g & 3) * 2); was = best
                if best == 3: body += q.tobytes(); continue
                bits = 2 if best == 1 else 4; s = (1 << bits) - 1; e = np.minimum(q, s); per = 8 // bits
                for i in range(0, 16, per):
                    x = 0
                    for j in range(per): x = x << bits | int(e[i + j])
                    body.append(x)
                body += q[q >= s].tobytes()
            out += head + body
        last = v[-1].copy()
    return bytes(out) + bytes(max(size, 32) - size) + a[0].tobytes()


def corners(b, count, upto):
    """the triangles (meshoptimizer's index codec, version 1), as far as they are wanted"""
    assert b[0] == 0xe1, 'another version of the codec'
    E = [(0, 0)] * 16; V = [0] * 16; eo = vo = nxt = last = 0; code = 1; at = 1 + count // 3; table = b[len(b) - 16:]; out = []

    def far(at, last):
        r = b[at] & 127; sh = 7; more = b[at] > 127; at += 1
        while more: x = b[at]; r |= (x & 127) << sh; sh += 7; more = x > 127; at += 1
        return at, (last + (r >> 1 ^ -(r & 1))) & 0xffffffff
    for _ in range(upto // 3):
        t = b[code]; code += 1
        if t < 0xf0:
            p, q = E[(eo - 1 - (t >> 4)) & 15]; f = t & 15
            if f < 13:
                if f == 0: r = nxt; nxt += 1; V[vo] = r; vo = (vo + 1) & 15
                else: r = V[(vo - 1 - f) & 15]
            else:
                if f != 15: last += f - (f ^ 3)
                else: at, last = far(at, last)
                r = last; V[vo] = r; vo = (vo + 1) & 15
            E[eo] = (r, q); eo = (eo + 1) & 15; E[eo] = (p, r); eo = (eo + 1) & 15
        else:
            if t < 0xfe: x = table[t & 15]; fa = 0
            else:
                x = b[at]; at += 1; fa = 0 if t == 0xfe else 15
                if x == 0: nxt = 0
            fb, fc = x >> 4, x & 15; p = 0
            if fa == 0: p = nxt; nxt += 1
            if fb == 0: q = nxt; nxt += 1
            else: q = V[(vo - fb) & 15]
            if fc == 0: r = nxt; nxt += 1
            else: r = V[(vo - fc) & 15]
            if fa == 15: at, last = far(at, last); p = last
            if t >= 0xfe and fb == 15: at, last = far(at, last); q = last
            if t >= 0xfe and fc == 15: at, last = far(at, last); r = last
            V[vo] = p; vo = (vo + 1) & 15
            if fb in (0, 15): V[vo] = q; vo = (vo + 1) & 15
            if fc in (0, 15): V[vo] = r; vo = (vo + 1) & 15
            for e in ((q, p), (r, q), (p, r)): E[eo] = e; eo = (eo + 1) & 15
        out.append((p, q, r))
    return np.array(out)


def stream(h, body, k):
    s = h['streams'][k]; return unpack(body[s['at']:s['at'] + s['len']], s['count'], s['size'])


def inches(w): return np.column_stack([w[:, 0], -w[:, 2], w[:, 1]]) / INCH


def facing(h, body):
    """which way each point's surface looks: x, y, z as in inches()"""
    n = stream(h, body, 'nrm').copy().view('<i2').reshape(-1, 4).astype(float)
    if h['streams']['nrm'].get('filter') == 'OCTAHEDRAL':
        x, y = n[:, 0] / n[:, 2], n[:, 1] / n[:, 2]; z = 1 - np.abs(x) - np.abs(y); f = np.maximum(-z, 0); n = np.column_stack([x - np.where(x >= 0, f, -f), y - np.where(y >= 0, f, -f), z])
    n = inches(n[:, :3]); return n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]


# ---------------------------------------------------------------- the light pictures: E = rgb^2 * M, M smoothed between the texels of -m.webp, one for 8 x 8
def ceiling(q, H, W):
    mh, mw = q.shape; y = np.clip((np.arange(H) + .5) / 8 - .5, 0, mh - 1); x = np.clip((np.arange(W) + .5) / 8 - .5, 0, mw - 1); Q = q.astype(np.float64)
    y0, x0 = np.floor(y).astype(int), np.floor(x).astype(int); y1, x1 = np.minimum(y0 + 1, mh - 1), np.minimum(x0 + 1, mw - 1); fy, fx = (y - y0)[:, None], (x - x0)[None]
    return np.exp2(((Q[y0][:, x0] * (1 - fx) + Q[y0][:, x1] * fx) * (1 - fy) + (Q[y1][:, x0] * (1 - fx) + Q[y1][:, x1] * fx) * fy) / 255 * 20 - 14)


def level(e): return np.clip(np.ceil((np.log2(np.maximum(e, 2. ** -14)) + 14) / 20 * 255), 0, 255)        # the shared power of two that still holds this light


def picture(f): return np.asarray(Image.open(f).convert('RGB'))


def line(P, L): return np.linalg.lstsq(np.column_stack([P, np.ones(len(P))]), L, rcond=None)[0]


def chart(sh, body, mat, zone, across, keep, axes, size):
    """where a flat piece of the shell lies in the light pictures: (two of x, y, z) in inches -> (column, row)"""
    X = inches(stream(sh, body, 'pos').copy().view('<f4').astype(float)); L = stream(sh, body, 'lm').copy().view('<u2') / 65535. * size
    k = np.zeros(len(X), bool)
    for p in sh['parts']:
        if p['mat'] == mat and p['zone'] == zone: k[p['v0']:p['v0'] + p['nv']] = True
    k &= keep(X) & (np.abs(facing(sh, body)[:, across]) > .9); M = line(X[k][:, axes], L[k]); off = np.abs(np.column_stack([X[k][:, axes], np.ones(k.sum())]) @ M - L[k]).max()
    assert k.sum() > 3 and off < .6, f'the {mat} of {zone} is not laid out in one piece any more ({k.sum()} points, off by {off:.2f})'; return M


def uncover(base, unit, look):
    text, body = read(f'{base}/{look}.bin'); h = json.loads(text); raw = {c: picture(f'{base}/{look}-{c}.webp') for c in ('day', 'elec')}; m0 = picture(f'{base}/{look}-m.webp').copy()
    dr = picture(f'{base}/{look}-dir.webp').astype(np.float64); H, W = raw['day'].shape[:2]; E = {c: (raw[c] / 255.) ** 2 * ceiling(m0[..., i], H, W)[..., None] for i, c in enumerate(('day', 'elec'))}
    done = np.zeros((H, W), bool); stext, sbody = read(f'{base}/shell.bin'); sh = json.loads(stext)

    # ---- the light on the front of the door: at its points, by day and from the lamps, and the way each comes
    X = inches(stream(h, body, 'pos').copy().view('<u2').reshape(-1, 4)[:, :3] * np.array(h['scl']) + np.array(h['org'])); st = {k: stream(h, body, k) for k in ('day', 'elec', 'dir')}
    door = [p for p in h['parts'] if p.get('group') == 'door2' and p['mat'] == 'butter'][0]; v = slice(door['v0'], door['v0'] + door['nv'])
    box = X[v].min(0), X[v].max(0); assert WALL < box[0][0] < WALL + 2 and abs(box[0][1] - Y0) < 1 and abs(box[1][1] - Y1) < 1, f'the bath door stands elsewhere now: {box}'
    nx = facing(h, body)[v][:, 0]
    lit = lambda a: (a[:, :3] / 255.) ** 2 * np.exp2(a[:, 3:] / 255. * 20 - 14)
    way = st['dir'][v].copy().view(np.int8) / 127.; F = np.column_stack([lit(st['day'][v]), lit(st['elec'][v]), way[:, :3], way[:, 4:7]]); P = X[v]
    s = h['streams']['idx']; T = corners(body[s['at']:s['at'] + s['len']], s['count'], door['i0'] + door['ni'])[door['i0'] // 3:] - door['v0']; T = T[(nx[T].min(1) > .9) & (P[T][:, :, 0].min(1) > WALL + 1.5)]

    # ---- laid over the piece of wall behind it, texel by texel
    N = chart(sh, sbody, 'walnut', 'liv', 0, lambda q: np.abs(q[:, 0] - WALL) < .01, [1, 2], [W, H]); K = N[0, 1]; assert abs(N[1, 0] - K) < .02 and abs(N[0, 0]) < .02, 'the wall is laid out another way round now'
    c0, c1, r0, r1 = int(np.floor(N[2, 0] + K * Z0)), int(np.ceil(N[2, 0] + K * Z1)), int(np.floor(N[2, 1] + K * Y0)), int(np.ceil(N[2, 1] + K * Y1))
    cy, cz = (np.arange(r0, r1) + .5 - N[2, 1]) / K, (np.arange(c0, c1) + .5 - N[2, 0]) / K; g = np.full((len(cy), len(cz), 12), np.nan)
    for t in T:
        a, b, c = P[t][:, 1:3]; d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); lo, hi = np.min([a, b, c], 0) - 1e-6, np.max([a, b, c], 0) + 1e-6
        j, i = np.flatnonzero((cy >= lo[0]) & (cy <= hi[0])), np.flatnonzero((cz >= lo[1]) & (cz <= hi[1]))
        if abs(d) < 1e-9 or not len(j) or not len(i): continue
        y, z = np.meshgrid(cy[j], cz[i], indexing='ij'); u = ((y - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (z - a[1])) / d; w = ((b[0] - a[0]) * (z - a[1]) - (y - a[0]) * (b[1] - a[1])) / d
        k = (u >= -1e-6) & (w >= -1e-6) & (u + w <= 1 + 1e-6); q = (1 - u - w)[..., None] * F[t[0]] + u[..., None] * F[t[1]] + w[..., None] * F[t[2]]; o = g[np.ix_(j, i)]; o[k] = q[k]; g[np.ix_(j, i)] = o
    ok = ~np.isnan(g[..., 0]); assert ok.mean() > .8, 'the front of the door was not found'; g[~ok] = 0
    while not ok.all():                                                                                      # its rounded rim and the handle: from beside them
        a, b = np.pad(g, ((1, 1), (1, 1), (0, 0))), np.pad(ok, 1).astype(float); s = sum(a[y:y + len(cy), x:x + len(cz)] * b[y:y + len(cy), x:x + len(cz), None] for y in range(3) for x in range(3))
        n = sum(b[y:y + len(cy), x:x + len(cz)] for y in range(3) for x in range(3)); k = ~ok & (n > 0); g[k] = s[k] / n[k][:, None]; ok |= k
    use = ((cy >= Y0) & (cy <= Y1))[:, None] & ((cz >= Z0) & (cz <= Z1))[None]; S = np.s_[r0:r1, c0:c1]; was = np.median(E['day'][S][use] @ LUM); goal = np.median(g[use][:, :3] @ LUM)
    if was > .3 * goal: return f'{unit} {look}: has its light already'
    for c, q in (('day', 0), ('elec', 3)): e = E[c][S]; e[use] = np.maximum(e, g[..., q:q + 3])[use]          # never darker than it was
    done[S] |= use
    for half, q in ((0, 6), (H // 2, 9)):                                                                    # the way it comes: one texel for 2 x 2
        for r in range(r0 // 2, (r1 + 1) // 2):
            for c in range(c0 // 2, (c1 + 1) // 2):
                a = [(y - r0, x - c0) for y in (2 * r, 2 * r + 1) for x in (2 * c, 2 * c + 1) if 0 <= y - r0 < use.shape[0] and 0 <= x - c0 < use.shape[1] and use[y - r0, x - c0]]
                if len(a) >= 2: dr[half + r, c] = np.clip(np.mean([g[x][q:q + 3] for x in a], 0) * .5 + .5, 0, 1) * 255 + .5

    # ---- the floor under the open bedroom door
    if unit == 'one-bedroom':
        (xa, xb), (ya, yb) = STRIP['x'], STRIP['y']; M = chart(sh, sbody, 'lvp', 'bed', 2, lambda q: (q[:, 0] > 285) & (q[:, 0] < 335) & (q[:, 1] > 30) & (q[:, 1] < 55), [0, 1], [W, H]); assert abs(M[0, 1]) < .02 and abs(M[1, 0]) < .02
        cc = np.arange(int(np.floor(M[2, 0] + M[0, 0] * xa)), int(np.ceil(M[2, 0] + M[0, 0] * xb))); lo, hi = sorted((M[2, 1] + M[1, 1] * ya - .5, M[2, 1] + M[1, 1] * yb - .5)); lo, hi = int(np.floor(lo)), int(np.ceil(hi))
        for c in E:
            a, b = E[c][lo, cc].copy(), E[c][hi, cc].copy()
            for r in range(lo + 1, hi): t = (r - lo) / (hi - lo); t = t * t * (3 - 2 * t); E[c][r, cc] = np.maximum(E[c][r, cc], a * (1 - t) + b * t); done[r, cc] = True
        for half in (0, H // 2):
            y0, y1 = half + lo // 2, half + (hi + 1) // 2; a, b = dr[y0, cc // 2].copy(), dr[y1, cc // 2].copy()
            for r in range(y0 + 1, y1): t = (r - y0) / (y1 - y0); dr[r, cc // 2] = a * (1 - t) + b * t

    # ---- back into the four pictures. Where a block's ceiling has to rise, the texels it reaches are written anew with the light they had
    mh, mw = H // 8, W // 8; hit = np.pad(done.reshape(mh, 8, mw, 8).any((1, 3)), 1); near = np.any([hit[y:y + mh, x:x + mw] for y in range(3) for x in range(3)], 0); m = m0.copy(); note = []

    def save(im, name, **how): Image.fromarray(im).save(f'{base}/{look}-{name}.webp', method=6, **how)
    for i, c in enumerate(('day', 'elec')):
        top = np.pad((E[c] * done[..., None]).max(-1).reshape(mh, 8, mw, 8).max((1, 3)), 1); top = np.max([top[y:y + mh, x:x + mw] for y in range(3) for x in range(3)], 0)
        m[..., i] = np.where(near, np.maximum(m0[..., i], level(top)), m0[..., i]).astype(np.uint8); new = ceiling(m[..., i], H, W); k = (np.abs(new - ceiling(m0[..., i], H, W)) > 0) | done
        r = raw[c].copy(); r[k] = (np.sqrt(np.clip(E[c] / new[..., None], 0, 1)) * 255 + .5).astype(np.uint8)[k]
        for q in (90, 92, 94, 95, 96, 97, 98):                                                               # as fine as it takes for the rest of the picture to stay what it was
            save(r, c, quality=q); d = np.abs(picture(f'{base}/{look}-{c}.webp').astype(int) - raw[c])[~k]
            if d.mean() < .75 and np.percentile(d, 99.9) <= 10: break
        note.append(f'{c} saved at {q}, the rest of it within {d.mean():.2f} of 255')
    save(m, 'm', lossless=True, exact=True); save(np.clip(dr, 0, 255).astype(np.uint8), 'dir', quality=82)

    # ---- the outlet on that wall, its plate and the foot of the door carry their light at their points
    k = (X[:, 0] > WALL - .1) & (X[:, 0] < WALL + 1.9) & (X[:, 1] > Y0 + .2) & (X[:, 1] < Y1 + .2) & (X[:, 2] > Z0 + .25) & (X[:, 2] < Z1 + .2)
    for p in h['parts']:
        if p.get('group') is not None: k[p['v0']:p['v0'] + p['nv']] = False
    hid = np.flatnonzero(k)
    for v in hid:
        q = g[int(np.clip(np.floor(N[2, 1] + K * X[v, 1]) - r0, 0, len(cy) - 1)), int(np.clip(np.floor(N[2, 0] + K * X[v, 2]) - c0, 0, len(cz) - 1))]
        for c, o in (('day', 0), ('elec', 3)): a = level(q[o:o + 3].max()); st[c][v] = [*np.round(np.sqrt(np.clip(q[o:o + 3] / 2 ** (a / 255 * 20 - 14), 0, 1)) * 255).astype(int), int(a)]
        st['dir'][v] = np.round(np.clip([*q[6:9], 0, *q[9:12], 0], -1, 1) * 127).astype(np.int8).view(np.uint8)
    new = bytearray(); head = text.rstrip()
    for k, s in sorted(h['streams'].items(), key=lambda x: x[1]['at']):
        seg = repack(st[k]) if k in st else body[s['at']:s['at'] + s['len']]; new += bytes(-len(new) % 4); old = f'"at":{s["at"]},"len":{s["len"]},"count":{s["count"]}'; assert head.count(old) == 1, old
        head = head.replace(old, f'"at":{len(new)},"len":{len(seg)},"count":{s["count"]}'); new += seg
    write(f'{base}/{look}.bin', head + ' ' * (-len(head) % 4), new + bytes(-len(new) % 4))
    now = picture(f'{base}/{look}-day.webp') / 255.; now = now[S][use] ** 2 * ceiling(m[..., 0], H, W)[S][use][:, None]
    return f'{unit} {look}: the wall behind the bath door {was:.3f} -> {np.median(now @ LUM):.3f} (the door {goal:.3f}), {len(hid)} points; ' + ', '.join(note)


if __name__ == '__main__':
    root = sys.argv[1]; want = sys.argv[2:] or [f'{u}:{f[:-4]}' for u in ('one-bedroom', 'studio') for f in sorted(os.listdir(f'{root}/{u}/baked')) if f.endswith('.bin') and f != 'shell.bin']
    for j in want: unit, look = j.split(':'); print(uncover(f'{root}/{unit}/baked', unit, look), flush=True)
