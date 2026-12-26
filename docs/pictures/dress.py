"""Clothes and hair for the figures. Everything is made on the resting body, then moved into the pose with it."""
import math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import figure as F

SKIN, CLOTH, HAIR, TIE, PROP = 1, 2, 3, 4, 5
OUTFITS = ['dealer', 'blazer', 'shirt', 'bandhgala', 'top']
smooth = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))
step = lambda x, a, b: smooth((x - a) / (b - a))

def neighbours(faces, n):
    a = np.concatenate([np.array([[f[i], f[(i + 1) % len(f)]] for i in range(len(f))]) for f in faces]); a = np.unique(np.sort(a, 1), axis=0)
    return np.concatenate([a, a[:, ::-1]])
def relax(v, pairs, times, amount=.5, hold=None):
    n = np.bincount(pairs[:, 0], minlength=len(v))[:, None].clip(1)
    for _ in range(times):
        m = np.stack([np.bincount(pairs[:, 0], v[pairs[:, 1], k], len(v)) for k in range(3)], 1) / n
        w = v + amount * (m - v)
        if hold is not None: w[hold] = v[hold]
        v = w
    return v
def normals(v, faces):
    n = np.zeros_like(v)
    for f in faces:
        c = np.cross(v[f[1]] - v[f[0]], v[f[2]] - v[f[0]]) + (np.cross(v[f[2]] - v[f[0]], v[f[3]] - v[f[0]]) if len(f) > 3 else 0)
        for i in f: n[i] += c
    return n / np.linalg.norm(n, axis=1, keepdims=True).clip(1e-12)
def compact(v, w, faces):
    used = np.unique(np.concatenate([np.array(f) for f in faces])); new = -np.ones(len(v), int); new[used] = np.arange(len(used))
    return v[used], w[used], [[int(new[i]) for i in f] for f in faces], used

class Person:
    """A dressed figure. outfit: see OUTFITS. hair: a style from HAIR_STYLES."""
    def __init__(self, outfit, hair, sleeves=1.0, **shape):
        self.f = F.Figure(**shape); self.outfit, self.style, self.sleeves = outfit, hair, sleeves; f = self.f
        names = {b: i for i, b in enumerate(f.order)}; pick = lambda *keys: [i for b, i in names.items() if any(b.startswith(k) for k in keys)]
        self.armw = f.W[:, pick('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal')].sum(1); self.legw = f.W[:, pick('upperleg', 'lowerleg', 'foot', 'toe')].sum(1)
        self.hipz, self.neckz = f.head['upperleg01.L'][2], f.head['neck01'][2]; self.sx, self.sz = f.head['upperarm01.L'][0], f.head['upperarm01.L'][2]
        self.parts = [self.skin(), self.cloth(), self.hair()]
        if outfit == 'dealer': self.parts.append(self.tie())

    def along(self, v):
        """Where a point lies on the forearm: 0 at the elbow, 1 at the wrist."""
        a, b = self.f.head['lowerarm01.L'], self.f.head['wrist.L']; q = v.copy(); q[:, 0] = np.abs(q[:, 0]); d = b - a
        return (q - a) @ d / (d @ d)

    def skin(self):
        f = self.f; v = f.rest; t = self.along(v); names = f.order
        head = f.W[:, [i for i, b in enumerate(names) if b.startswith(('neck', 'head', 'jaw')) or not b.startswith(('root', 'spine', 'clav', 'should', 'breast', 'pelvis', 'upper', 'lower', 'wrist', 'finger', 'meta', 'foot', 'toe'))]].sum(1)
        keep = (head > .5) | ((self.armw > .5) & (t > min(self.sleeves - .12, .86)))
        faces = [q for q in F.base()[1]['body'] if keep[q].all()]
        p, w, faces, used = compact(v, f.W, faces)
        return dict(kind=SKIN, rest=p, W=w, faces=faces, aux=np.stack([self.armw[used], t[used], np.zeros(len(used))], 1), pairs=None, relax=0)

    def cloth(self):
        f = self.f; p, w, faces, used = compact(f.rest, f.W, F.base()[1]['helper-tights']); pairs = neighbours(faces, len(p)); arm, leg, t = self.armw[used], self.legw[used], self.along(p)
        jacket = self.outfit in ('blazer', 'bandhgala'); torso = 1 - np.clip(arm + leg, 0, 1)
        soft = relax(np.stack([arm, leg, arm], 1), pairs, 6, .6); seam, hem = soft[:, 0], soft[:, 1]
        flat = relax(p, pairs, 14, .5, None); flat = p + (flat - p) * (torso * .9 + .15)[:, None]                       # cloth spans the hollows of the body
        n = normals(flat, faces); size = {'dealer': .009, 'shirt': .011, 'top': .006, 'blazer': .019, 'bandhgala': .017}[self.outfit]
        give = np.full(len(p), size); sleeve = arm > .5
        give[sleeve] = size * (.80 if jacket else .75) * (1 + .35 * np.exp(-((t[sleeve] + .05) / .35) ** 2)) * (1 - .25 * step(t[sleeve], .5, 1.0))
        bare = sleeve & (t > self.sleeves); give[bare] = -.004
        give = np.where(p[:, 2] > self.neckz + .012, .0045, give)                                                         # the collar sits close to the neck
        give += leg * .012
        out = flat + n * give[:, None]
        pad = (.017 if jacket else .007) * np.exp(-((np.abs(p[:, 0]) - self.sx * 1.02) / .040) ** 2) * step(p[:, 2], self.sz, self.sz + .03); out[:, 2] += pad; out[:, 0] += np.sign(p[:, 0]) * pad * .5     # a little shoulder
        return dict(kind=CLOTH, rest=out, W=w, faces=faces, aux=np.stack([seam, t, hem], 1), pairs=pairs, relax=2)

    def hair(self):
        f = self.f; body = f.rest[:13380]; faces = [q for q in F.base()[1]['body'] if f.rest[q, 2].min() > f.head['neck03'][2] - .02]
        tree = BVHTree.FromPolygons([Vector(p) for p in body], [tuple(q) for q in faces]); top = body[:, 2].max()
        h = body[body[:, 2] > f.head['head'][2] + .03]; centre = np.array([0, (h[:, 1].min() + h[:, 1].max()) / 2 + .012, top - .098 * (top - f.head['head'][2]) / .15]); self.skull = centre, top
        A, E = 128, 72; az, el = np.meshgrid(np.linspace(-math.pi, math.pi, A, endpoint=False), np.linspace(-1.25, math.pi / 2, E), indexing='ij')
        d = np.stack([np.sin(az) * np.cos(el), -np.cos(az) * np.cos(el), np.sin(el)], -1).reshape(-1, 3)
        def cast(v):
            hit = tree.ray_cast(Vector(centre), Vector(v)); return hit[3] if hit[3] else .085
        r = np.array([cast(v) for v in d]).reshape(A, E)
        for _ in range(3): r = (r + np.roll(r, 1, 0) + np.roll(r, -1, 0) + np.pad(r, ((0, 0), (1, 0)), 'edge')[:, :-1] + np.pad(r, ((0, 0), (0, 1)), 'edge')[:, 1:]) / 5
        a = np.degrees(np.abs(az)); e = np.degrees(el); wave = np.degrees(az)
        thick, line = HAIR_STYLES[self.style](a, e, wave)
        thick, line = np.broadcast_to(thick, r.shape).copy(), np.broadcast_to(line, r.shape).copy()
        soft = np.exp(-(np.arange(-12, 13) / 4.5) ** 2); soft /= soft.sum(); ring = np.concatenate([line[-12:, 0], line[:, 0], line[:12, 0]]); line = np.repeat(np.convolve(ring, soft, 'valid')[:, None], E, 1)
        edge = step(e - line, -4, 13); r = r - .010 + edge * (thick + .010); crown = step(e, 58, 84); r = r * (1 - crown) + r[:, e[0] > 66].mean() * crown
        if self.style == 'long':
            wide = .098 + .016 * step(-e, 0, 50); fall = np.minimum(wide / np.cos(np.radians(e)).clip(.05), .235 / np.sin(np.radians(-e)).clip(.05)); side = step(a, 54, 74) * step(-e, -6, 14); r = r * (1 - side) + np.maximum(r, fall) * side
        p = centre + d * r.reshape(-1, 1); ix = lambda i, j: (i % A) * E + j
        faces = [[ix(i, j), ix(i + 1, j), ix(i + 1, j + 1), ix(i, j + 1)] for i in range(A) for j in range(E - 1)]
        extra = BUNS.get(self.style)
        if extra:
            for (cx, cy, cz), (rx, ry, rz) in extra:
                b = len(p); c = np.array([cx, cy, cz]) + centre; m, k = 40, 24
                g = [c + np.array([rx * math.sin(math.pi * j / k) * math.cos(2 * math.pi * i / m), ry * math.sin(math.pi * j / k) * math.sin(2 * math.pi * i / m), rz * math.cos(math.pi * j / k)]) for i in range(m) for j in range(k + 1)]
                p = np.concatenate([p, np.array(g)]); q = lambda i, j: b + (i % m) * (k + 1) + j
                faces += [[q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j)] for i in range(m) for j in range(k)]
        w = np.zeros((len(p), len(f.order)), np.float32); w[:, f.order.index('head')] = 1
        return dict(kind=HAIR, rest=p, W=w, faces=faces, aux=np.zeros((len(p), 3)), pairs=None, relax=0)

    def tie(self):
        """A bow tie: two wings and a knot."""
        f = self.f; tights = self.parts[1]; v = tights['rest']; near = v[(np.abs(v[:, 0]) < .015) & (np.abs(v[:, 2] - self.neckz) < .02) & (v[:, 1] < f.head['neck01'][1])]
        y = near[:, 1].min() - .012; z = self.neckz + .012; pts, faces = [], []
        shape = [(.000, .0065), (.009, .0075), (.022, .0145), (.039, .0200), (.048, .0195), (.050, .0)]
        for s in (1, -1):
            for front in (0, 1):
                b = len(pts)
                for x, h in shape:
                    bulge = .010 * math.sin(math.pi * min(1, x / .050)) * (1 if front else -.4)
                    for k in (-1, -.4, .4, 1): pts.append((s * x, y - bulge * (1 - .5 * k * k) + .16 * x, z + k * (h if x < .050 else .0175)))
                for i in range(len(shape) - 1):
                    for j in range(3): q = [b + i * 4 + j, b + (i + 1) * 4 + j, b + (i + 1) * 4 + j + 1, b + i * 4 + j + 1]; faces.append(q if (s > 0) == bool(front) else q[::-1])
        wings = len(pts); b = len(pts)
        for i in range(17):
            for j in range(9):
                th, ph = 2 * math.pi * i / 16, math.pi * j / 8; pts.append((.0105 * math.sin(ph) * math.cos(th), y - .010 + .011 * math.sin(ph) * math.sin(th), z + .0125 * math.cos(ph)))
        faces += [[b + i * 9 + j, b + i * 9 + j + 1, b + (i + 1) * 9 + j + 1, b + (i + 1) * 9 + j] for i in range(16) for j in range(8)]
        p = np.array(pts); aux = np.zeros((len(p), 3)); aux[wings:, 0] = 1
        k = np.argmin(((tights['rest'] - np.array([0, y, self.neckz])) ** 2).sum(1)); w = np.repeat(tights['W'][k:k + 1], len(p), 0)
        return dict(kind=TIE, rest=p, W=w, faces=faces, aux=aux, pairs=None, relax=0)

    def meshes(self):
        """The parts in the pose, each with the resting position of every point, which the drawing step reads."""
        out = []
        for p in self.parts:
            v = self.f.skin(p['rest'], p['W'])
            if p['relax']: v = relax(v, p['pairs'], p['relax'], .45)
            out.append(dict(kind=p['kind'], v=v, faces=p['faces'], rest=p['rest'], aux=p['aux']))
        return out

# ------------------------------------------------------------------ hair: how thick it is, and the height where it starts, all around the head
def _line(a, front, temple, ear, nape):
    """Degrees above the middle of the head: brow (0), temple (62), above the ear (92), behind it (125), nape (180)."""
    return np.interp(a, [0, 35, 58, 70, 84, 100, 118, 140, 180], [front, front + 1, temple + 8, temple - 14, ear, ear + 1, ear - 26, nape + 4, nape])
def short(a, e, w): return .010 + .010 * step(e, 15, 75) + .005 * step(e, 20, 55) * (a < 90) * np.cos(np.radians(np.minimum(a, 90))) - .004 * step(-e, 5, 40), _line(a, 33, 20, 8, -36)
def swept(a, e, w): return .011 + .010 * step(e, 15, 70) + .010 * step(e, 20, 50) * np.exp(-((w - 24) / 34.) ** 2) - .005 * step(-e, 5, 40), _line(a, 33, 21, 8, -36)
def grey(a, e, w): return .008 + .006 * step(e, 10, 70) - .003 * step(-e, 5, 40), _line(a, 41, 29, 9, -34)
def bun(a, e, w): return .010 + .008 * step(e, 10, 70), _line(a, 35, 14, 0, -30)
def bob(a, e, w): return .016 + .010 * step(e, 10, 70) + .020 * step(-e, -10, 45) * step(a, 50, 85), np.interp(a, [0, 18, 36, 52, 62, 180], [36, 34, 20, -22, -62, -64])
def tail(a, e, w): return .010 + .008 * step(e, 10, 70), _line(a, 35, 16, 2, -32)
def long(a, e, w): return .013 + .010 * step(e, 10, 70), np.interp(a, [0, 14, 32, 50, 60, 180], [35, 35, 24, -8, -80, -80])
HAIR_STYLES = dict(long=long, short=short, swept=swept, grey=grey, bun=bun, bob=bob, tail=tail)
BUNS = dict(bun=[((0, .098, .012), (.045, .038, .042))], tail=[((0, .100, .028), (.026, .026, .026)), ((0, .122, -.045), (.030, .024, .085))])
