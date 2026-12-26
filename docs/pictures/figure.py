"""People for the concept pictures: shaped, posed and dressed here, starting from MakeHuman's public-domain (CC0) body.

A figure stands at the origin, faces -Y, and has its left at +X. Lengths are in metres.
"""
import functools, gzip, json, math, os
import numpy as np

DATA = os.environ.get('BODY_DATA') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')                  # README.md says where it comes from
norm = lambda v: np.asarray(v, float) / np.linalg.norm(v)
rot = lambda axis, deg: _rot(norm(axis), math.radians(deg))
def _rot(k, a):
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K
RX, RY, RZ = (lambda d: rot((1, 0, 0), d)), (lambda d: rot((0, 1, 0), d)), (lambda d: rot((0, 0, 1), d))
def frame(a, b):
    """Three axes from a direction and a second one that is squared up to it."""
    a = norm(a); b = norm(np.asarray(b, float) - np.dot(a, b) * a); return np.stack([a, b, np.cross(a, b)], 1)
def angle_about(R, axis):
    """How far R turns about an axis, in degrees."""
    u = frame(axis, (0.31, 0.52, 0.80)); v = R @ u[:, 1]; v = v - np.dot(v, axis) * axis
    return math.degrees(math.atan2(np.dot(v, u[:, 2]), np.dot(v, u[:, 1])))

@functools.lru_cache(None)
def base():
    verts, groups, g = [], {}, None
    for l in open(f'{DATA}/3dobjs/base.obj'):
        if l.startswith('v '): verts.append([float(t) for t in l.split()[1:4]])
        elif l.startswith('g '): g = l.split()[1]; groups.setdefault(g, [])
        elif l.startswith('f '): groups[g].append([int(t.split('/')[0]) - 1 for t in l.split()[1:]])
    return np.array(verts), groups

@functools.lru_cache(None)
def target(path):
    full = f'{DATA}/targets/{path}.target.gz'
    if not os.path.exists(full): return None
    rows = [l.split() for l in gzip.open(full, 'rt') if l.strip() and not l.startswith('#')]
    if not rows: return None
    return np.array([int(r[0]) for r in rows]), np.array([[float(t) for t in r[1:4]] for r in rows])

def mix(**w):
    """The names and shares that a slider position stands for."""
    def two(v, lo, mid, hi): return [(lo, 1 - 2 * v), (mid, 2 * v)] if v < .5 else [(mid, 2 - 2 * v), (hi, 2 * v - 1)]
    return {'gender': [('female', 1 - w['gender']), ('male', w['gender'])], 'age': two(w['age'], 'child', 'young', 'old'),
            'muscle': two(w['muscle'], 'minmuscle', 'averagemuscle', 'maxmuscle'), 'weight': two(w['weight'], 'minweight', 'averageweight', 'maxweight'),
            'height': two(w['height'], 'minheight', '', 'maxheight')}

def shaped(gender=1.0, age=.62, muscle=.5, weight=.5, height=.5, extra=()):
    v = base()[0].copy(); m = mix(gender=gender, age=age, muscle=muscle, weight=weight, height=height)
    def add(path, share):
        t = target(path) if share > 1e-4 else None
        if t is not None: v[t[0]] += share * t[1]
    for g, a in m['gender']:
        for n, b in m['age']:
            for race in ('caucasian', 'asian', 'african'): add(f'macrodetails/{race}-{g}-{n}', a * b * {'caucasian': .5, 'asian': .35, 'african': .15}[race])
            for mu, c in m['muscle']:
                for we, d in m['weight']:
                    add(f'macrodetails/universal-{g}-{n}-{mu}-{we}', a * b * c * d)
                    for he, e in m['height']:
                        if he: add(f'macrodetails/height/{g}-{n}-{mu}-{we}-{he}', a * b * c * d * e)
    for path, share in extra: add(path, share)
    v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1) * .1
    v[:, 2] -= v[:13380, 2].min()
    return v

@functools.lru_cache(None)
def rig():
    bones = json.load(open(f'{DATA}/rigs/standard/rig.default.json')); bones = bones.get('bones', bones)
    weights = json.load(open(f'{DATA}/rigs/standard/weights.default.json'))['weights']
    order, seen = [], set()
    def visit(b):
        if b in seen: return
        p = bones[b].get('parent')
        if p: visit(p)
        seen.add(b); order.append(b)
    for b in bones: visit(b)
    return bones, weights, order

def joint(v, spec):
    if spec['strategy'] == 'CUBE':
        idx = np.unique(np.array(base()[1][spec['cube_name']]).ravel()); return v[idx].mean(0)
    if spec['strategy'] == 'VERTEX': return v[spec['vertex_index']]
    if spec['strategy'] == 'MEAN': return v[spec['vertex_indices']].mean(0)
    raise ValueError(spec['strategy'])

class Figure:
    def __init__(self, **shape):
        self.rest = shaped(**shape); bones, weights, self.order = rig()
        self.parent = {b: bones[b].get('parent') or None for b in bones}
        self.head = {b: joint(self.rest, bones[b]['head']) for b in bones}; self.tail = {b: joint(self.rest, bones[b]['tail']) for b in bones}
        W = np.zeros((len(self.rest), len(self.order)), np.float32); index = {b: i for i, b in enumerate(self.order)}
        for b, rows in weights.items():
            if rows: r = np.array(rows); W[r[:, 0].astype(int), index[b]] = r[:, 1]
        self.bare = W.sum(1) < 1e-6; self.W = W / np.maximum(W.sum(1, keepdims=True), 1e-6)
        self.turn = {}; self.move = np.zeros(3); self.solve()

    def solve(self):
        self.G, self.P = {}, {}
        for b in self.order:
            p = self.parent[b]
            self.G[b] = self.turn.get(b, self.G[p] if p else np.eye(3))
            self.P[b] = self.P[p] + self.G[p] @ (self.head[b] - self.head[p]) if p else self.head[b] + self.move
        return self

    def add(self, bone, R):
        """Turns a bone by R on top of what its parent does, and everything beyond it."""
        self.solve(); p = self.parent[bone]; self.turn[bone] = R @ (self.G[p] if p else np.eye(3)); return self.solve()

    def body(self, lean=0, turn=0, side=0, pelvis=0, curl=0, neck=0, nod=0, look=0, tilt=0):
        """lean: forward from the hips. curl: rounding of the back. turn/look: to the figure's left. nod: down. Degrees."""
        R = RZ(turn * .4) @ RY(side * .3) @ RX(pelvis + lean * .45); self.add('root', R)
        spine = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01']
        for b in spine: self.add(b, RZ(turn * .12) @ RY(side * .14) @ RX(lean * .11 + curl / 5))
        for b in ('neck01', 'neck02', 'neck03'): self.add(b, RZ(look * .2) @ RY(tilt * .2) @ RX(neck / 3 + nod * .2))
        self.add('head', RZ(look * .4) @ RY(tilt * .4) @ RX(nod * .4)); return self

    def shoulder(self, side, up=0, forward=0):
        s = 1 if side == 'L' else -1
        self.add('clavicle.' + side, RY(-s * up) @ RZ(-s * forward)); return self

    def arm(self, side, wrist, pole, fingers, palm, curl=(12, 18, 14), spread=0, thumb=(0, 0, 0), each=None):
        """wrist: where the wrist goes. pole: the way the elbow points. fingers/palm: directions of the hand."""
        self.solve(); n = lambda b: f'{b}.{side}'
        H = self.head; S = self.P[n('upperarm01')]; w = np.asarray(wrist, float)
        d1, d2 = H[n('lowerarm01')] - H[n('upperarm01')], H[n('wrist')] - H[n('lowerarm01')]; a, b = np.linalg.norm(d1), np.linalg.norm(d2)
        reach = np.linalg.norm(w - S); far = min(reach, (a + b) * .995); u = (w - S) / reach
        if far < reach: w = S + u * far
        k = (a * a - b * b + far * far) / (2 * far); out = np.asarray(pole, float); out = norm(out - np.dot(out, u) * u)
        elbow = S + u * k + out * math.sqrt(max(a * a - k * k, 1e-6))
        t1, t2 = norm(elbow - S), norm(w - elbow); hinge = norm(np.cross(t1, t2)); rest = norm(np.cross(d1, d2))
        up = self.G[self.parent[n('upperarm01')]]
        full = frame(t1, hinge) @ frame(d1, rest).T
        swing = _align(up @ norm(d1), t1) @ up; twist = angle_about(full @ swing.T, t1)
        self.turn[n('upperarm01')] = rot(t1, twist * .5) @ swing; self.turn[n('upperarm02')] = full
        low = frame(t2, hinge) @ frame(d2, rest).T
        k0, k1 = H[n('finger2-1')], H[n('finger5-1')]; W0 = H[n('wrist')]; mid = H[n('finger3-1')]
        s = 1 if side == 'L' else -1
        d0 = norm(mid - W0); n0 = norm(np.cross(k0 - W0, k1 - W0)) * s                     # out of the palm
        if np.dot(n0, self.tail[n('finger3-3')] - mid - np.dot(self.tail[n('finger3-3')] - mid, d0) * d0) < 0: n0 = -n0
        hand = frame(fingers, palm) @ frame(d0, n0).T
        turnby = angle_about(hand @ low.T, t2)
        self.turn[n('lowerarm01')] = rot(t2, turnby * .25) @ low; self.turn[n('lowerarm02')] = rot(t2, turnby * .72) @ low
        self.turn[n('wrist')] = hand
        for i in range(1, 5): self.turn.pop(n(f'metacarpal{i}'), None)
        f0 = lambda f, j: norm(self.tail[n(f'finger{f}-{j}')] - H[n(f'finger{f}-{j}')])
        for f in (2, 3, 4, 5):
            bend = (each or {}).get(f, curl); total = 0; fan = rot(n0, s * spread * (f - 3.4)) if spread else np.eye(3)
            axis = norm(np.cross(f0(f, 1), n0))
            for j in (1, 2, 3): total += bend[j - 1]; self.turn[n(f'finger{f}-{j}')] = hand @ fan @ rot(axis, total)
        total = np.eye(3); across = norm(k1 - k0)
        for j in (1, 2, 3):
            ax = norm(np.cross(f0(1, j), norm(across * .75 + n0 * .65))); total = total @ rot(ax, thumb[j - 1]); self.turn[n(f'finger1-{j}')] = hand @ total
        return self.solve()

    def leg(self, side, ankle, pole=(0, -1, .3), toes=(0, -1, 0)):
        self.solve(); n = lambda b: f'{b}.{side}'; H = self.head; S = self.P[n('upperleg01')]; w = np.asarray(ankle, float)
        d1, d2 = H[n('lowerleg01')] - H[n('upperleg01')], H[n('foot')] - H[n('lowerleg01')]; a, b = np.linalg.norm(d1), np.linalg.norm(d2)
        reach = np.linalg.norm(w - S); far = min(reach, (a + b) * .998); u = (w - S) / reach
        k = (a * a - b * b + far * far) / (2 * far); out = np.asarray(pole, float); out = norm(out - np.dot(out, u) * u)
        knee = S + u * k + out * math.sqrt(max(a * a - k * k, 1e-6)); w = S + u * far
        t1, t2 = norm(knee - S), norm(w - knee); hinge = np.cross(t1, t2); hinge = norm(hinge) if np.linalg.norm(hinge) > .03 else norm(np.cross(t1, out)) * -1
        if hinge[0] < 0: hinge = -hinge
        x = np.array([1., 0, 0]); full = frame(t1, hinge) @ frame(d1, x).T
        self.turn[n('upperleg01')] = full; self.turn[n('upperleg02')] = full
        low = frame(t2, hinge) @ frame(d2, x).T; self.turn[n('lowerleg01')] = low; self.turn[n('lowerleg02')] = low
        f0 = H[n('toe3-1')] - H[n('foot')]; f0[2] = 0; t = np.asarray(toes, float)
        self.turn[n('foot')] = frame(t, (0, 0, 1)) @ frame(f0, (0, 0, 1)).T; return self.solve()

    def skin(self, points, weights):
        """Moves points from the resting body into the pose."""
        out = np.zeros_like(points)
        for i, b in enumerate(self.order):
            w = weights[:, i:i + 1]; use = w[:, 0] > 1e-5
            if use.any(): out[use] += w[use] * ((points[use] - self.head[b]) @ self.G[b].T + self.P[b])
        return out

    def posed(self): return self.skin(self.rest, self.W)

def _align(a, b):
    c = np.cross(a, b); s = np.linalg.norm(c)
    return np.eye(3) if s < 1e-9 else _rot(c / s, math.atan2(s, np.dot(a, b)))
