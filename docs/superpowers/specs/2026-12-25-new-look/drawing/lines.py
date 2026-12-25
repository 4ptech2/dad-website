"""Turns people in a 3D scene into brass outlines. Blender says what is at every point; the lines are worked out here."""
import math, os
import bpy
import numpy as np
from scipy import ndimage as nd
import dress as D

def add_person(scene, person, index, place=(0, 0, 0), turn=0.0):
    """Puts a dressed person into the scene. index: 1, 2, 3... for the drawing step."""
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn)); R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]); things = []
    for m in person.meshes(): things.append(add_mesh(scene, m['v'] @ R.T + np.array(place), m['faces'], index * 8 + m['kind'], m['rest'], m['aux'], 1 if m['kind'] in (D.CLOTH, D.SKIN) else 0))
    return things

def add_mesh(scene, v, faces, index, rest=None, aux=None, finer=0):
    m = bpy.data.meshes.new('person'); m.from_pydata([tuple(map(float, p)) for p in v], [], [tuple(f) for f in faces]); m.shade_smooth()
    for name, data in (('rest', rest if rest is not None else v), ('aux', aux if aux is not None else np.zeros((len(v), 3)))):
        a = m.attributes.new(name, 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.asarray(data, np.float32).ravel())
    o = bpy.data.objects.new('person', m); o.pass_index = index; scene.collection.objects.link(o)
    if finer: k = o.modifiers.new('finer', 'SUBSURF'); k.levels = k.render_levels = finer
    return o

def passes(scene, w, h, S, tmp):
    """What the camera sees at every point: object, resting position, seams, direction of the surface, distance."""
    layer = scene.view_layers[0]; r = scene.render; keep = {k: getattr(r, k) for k in ('resolution_x', 'resolution_y', 'filepath')}
    c = scene.cycles; ck = {k: getattr(c, k) for k in ('samples', 'use_denoising', 'use_adaptive_sampling', 'max_bounces', 'pixel_filter_type', 'filter_width')}
    ik = (r.image_settings.file_format, r.image_settings.color_depth, scene.view_settings.view_transform, scene.view_settings.look, scene.view_settings.exposure); dof = scene.camera.data.dof.use_dof; world = scene.world
    scene.world = None; scene.camera.data.dof.use_dof = False; r.resolution_x, r.resolution_y = w * S, h * S; c.samples = 1; c.use_denoising = False; c.use_adaptive_sampling = False; c.max_bounces = 0; c.pixel_filter_type = 'BOX'; c.filter_width = .01
    scene.view_settings.view_transform = 'Raw'; scene.view_settings.look = 'None'; scene.view_settings.exposure = 0; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '32'; r.use_persistent_data = True
    lights = [o for o in scene.objects if o.type == 'LIGHT']; 
    for o in lights: o.hide_render = True
    out = {}
    for name in ('id', 'rest', 'normal'):
        m = bpy.data.materials.new('pass'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear()
        e = n.new('ShaderNodeEmission'); o = n.new('ShaderNodeOutputMaterial'); l.new(e.outputs[0], o.inputs[0])
        if name == 'rest': a = n.new('ShaderNodeAttribute'); a.attribute_name = 'rest'; l.new(a.outputs['Vector'], e.inputs['Color'])
        elif name == 'normal': g = n.new('ShaderNodeNewGeometry'); l.new(g.outputs['Normal'], e.inputs['Color'])
        else:
            i = n.new('ShaderNodeObjectInfo'); a = n.new('ShaderNodeAttribute'); a.attribute_name = 'aux'; x = n.new('ShaderNodeSeparateXYZ'); z = n.new('ShaderNodeCameraData'); k = n.new('ShaderNodeCombineXYZ')
            pack = n.new('ShaderNodeMath'); pack.operation = 'MULTIPLY_ADD'; pack.inputs[1].default_value = 64.0; l.new(i.outputs['Object Index'], pack.inputs[0])      # the object in the whole part, the seam value in the rest
            half = n.new('ShaderNodeMath'); half.operation = 'MULTIPLY_ADD'; half.inputs[1].default_value = .5; half.inputs[2].default_value = .25
            l.new(a.outputs['Vector'], x.inputs[0]); l.new(x.outputs[0], half.inputs[0]); l.new(half.outputs[0], pack.inputs[2])
            l.new(pack.outputs[0], k.inputs[0]); l.new(x.outputs[1], k.inputs[1]); l.new(z.outputs['View Z Depth'], k.inputs[2]); l.new(k.outputs[0], e.inputs['Color'])
        layer.material_override = m; r.filepath = os.path.join(tmp, name + '.exr'); bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(r.filepath, check_existing=False); im.colorspace_settings.name = 'Non-Color'; a = np.empty(w * S * h * S * 4, np.float32); im.pixels.foreach_get(a); out[name] = a.reshape(h * S, w * S, 4)[::-1, :, :3].copy(); bpy.data.images.remove(im); os.remove(r.filepath)
    layer.material_override = None; scene.world = world; scene.camera.data.dof.use_dof = dof
    for o in lights: o.hide_render = False
    for k, v in keep.items(): setattr(r, k, v)
    for k, v in ck.items(): setattr(c, k, v)
    r.image_settings.file_format, r.image_settings.color_depth, scene.view_settings.view_transform, scene.view_settings.look, scene.view_settings.exposure = ik
    whole = out['id'][..., 0] / 64; obj = np.floor(whole).astype(int); depth = out['id'][..., 2].copy(); depth[depth <= 0] = 1e3
    return dict(obj=obj, arm=((whole - obj) * 64 - .25) * 2, t=out['id'][..., 1], depth=depth, rest=out['rest'], normal=out['normal'])

# ------------------------------------------------------------------ what each point of the clothes is
BACK, FACE, HAIR, SHIRT, VEST, COLLAR, TIE, JACKET, LAPEL, LEGS, HAND, CARD = range(12)
def regions(P, people):
    """fill: which material a point is. ink: a number that changes wherever a line belongs."""
    obj = P['obj']; who, kind = obj // 8, obj % 8; fill = np.zeros(obj.shape, np.int16); ink = np.zeros(obj.shape, np.int32)
    fill[kind == D.HAIR] = HAIR; fill[kind == D.TIE] = TIE; fill[kind == D.PROP] = CARD
    s = kind == D.SKIN; fill[s] = np.where(P['arm'][s] > .5, HAND, FACE)
    k = kind == D.TIE; ink[k] = (P['arm'][k] > .5) + 1
    k = kind == D.PROP; ink[k] = np.round(P['arm'][k] * 40).astype(int) + 1
    for i, p in people.items():
        m = (who == i) & (kind == D.CLOTH)
        if not m.any(): continue
        x, y, z = P['rest'][m].T; arm, t = P['arm'][m], P['t'][m]; u = np.abs(x) / p.sx; v = (z - p.hipz) / (p.neckz - p.hipz); front = y < p.f.head['neck01'][1] + .012
        f = np.full(x.shape, SHIRT); q = np.zeros(x.shape, np.int32); sleeve = arm > .5; o = p.outfit; dot = lambda cx, cz, r: ((np.abs(x) if False else x) - cx) ** 2 + (z - cz) ** 2 < r * r
        up = lambda a, b, c: a + b * np.clip((v - c), 0, None)
        if o in ('dealer', 'shirt'):
            low = np.where(u > .30, .915 + .10 * ((u - .30) / .32) ** 2, 0)                                      # the collar, folded down to two points
            leaf = np.where(front, (v > np.minimum(low, .995)) & (u > .03 + 2.1 * (1.045 - v)), v > .985)
            f[leaf & (arm < .3)] = COLLAR
        if o == 'dealer':
            edge = .50 * np.clip((v - .56) / .47, 0, 1) ** .82
            vest = (arm < .30) & np.where(front, u > edge, v < 1.0) & (f != COLLAR); f[vest] = VEST
            q[vest & front & (x > 0)] += 2
            for j in range(5): q[vest & front & dot(.012, p.hipz + (.50 - .125 * j) * (p.neckz - p.hipz), .0062)] += 4
            for j in range(3): q[(f == SHIRT) & front & dot(0, p.hipz + (.90 - .085 * j) * (p.neckz - p.hipz), .0042)] += 8
        if o == 'shirt':
            gap = front & (u < .34 * np.clip((v - .80) / .22, 0, 1)); f[gap | (v > 1.16)] = FACE
            q[(f == SHIRT) & front & (x > 0) & ~sleeve] += 2
            for j in range(6): q[(f == SHIRT) & front & dot(.012, p.hipz + (.74 - .125 * j) * (p.neckz - p.hipz), .0055)] += 4
        if o == 'top':
            f[(v > np.where(front, .985 - .16 * np.clip(1 - (u / .62) ** 2, 0, 1), 1.02)) & (arm < .3)] = FACE
        if o in ('blazer', 'bandhgala'): f[:] = JACKET
        if o == 'blazer':
            low = .30; h = np.clip((v - low) / (1.0 - low), 0, 1.4); inner = .40 * h ** .92; notch = h > .74
            outer = np.where(notch, .58 - .06 * (h - .74) / .26, .03 + .66 * np.clip(h / .74, 0, 1) ** .72)
            f[front & (u < outer) & (h > 0) & (arm < .4)] = LAPEL; f[~front & (v > .985) & (arm < .4)] = LAPEL
            inside = front & (u < inner) & (h > 0); f[inside] = SHIRT; f[(v > 1.10) & (arm < .3)] = FACE
            leaf = inside & (u > .06 + 1.5 * (1.045 - v)) & (v > .87); f[leaf] = COLLAR; f[inside & (f != COLLAR) & (u < .30 * np.clip((v - .80) / .2, 0, 1))] = FACE
            q[(f == LAPEL) & notch] += 1; q[(f == JACKET) & front & (x > 0) & (v < low) & ~sleeve] += 2; q[(f == SHIRT) & (x > 0)] += 2
            q[(f == JACKET) & front & dot(.013, p.hipz + (low - .05) * (p.neckz - p.hipz), .0085)] += 4
            q[(f == JACKET) & front & (np.abs(x - .105) < .042) & (np.abs(z - p.hipz - .66 * (p.neckz - p.hipz) - .12 * (x - .105)) < .0065)] += 8
        if o == 'bandhgala':
            f[(v > .985) & (arm < .3)] = COLLAR; f[v > 1.115] = FACE
            q[(f != FACE) & front & (x > 0) & ~sleeve] += 2
            for j in range(6): q[(f == JACKET) & front & dot(.014, p.hipz + (.90 - .145 * j) * (p.neckz - p.hipz), .0080)] += 4
            pocket = (np.abs(x - .098) < .046) & (np.abs(z - p.hipz - .68 * (p.neckz - p.hipz) - .12 * (x - .098)) < .0075); q[(f == JACKET) & front & pocket] += 8
        q[sleeve & (f != FACE)] += 16
        if p.sleeves < 1: bare = sleeve & (t > p.sleeves); f[bare] = HAND; q[bare] = 0; q[sleeve & ~bare & (t > p.sleeves - .13)] += 32
        elif o != 'top': q[sleeve & (t > (.93 if o in ('blazer', 'bandhgala') else .84))] += 32
        legs = (v < -.02) & ~sleeve if o != 'blazer' and o != 'bandhgala' else (v < -.22) & ~sleeve; f[legs] = LEGS; q[legs] = 0
        fill[m] = f; ink[m] = q
    return who, fill, ink

def blank(P, people, who, fill):
    """The middle of each face, where no line is drawn."""
    out = np.zeros(who.shape, bool)
    for i, p in people.items():
        m = (who == i) & (fill == FACE); x, y, z = P['rest'][m].T; f = p.f; chin = f.head['head'][2] - .056; out[m] = (np.abs(x) < .060) & (z > chin) & (y < f.head['head'][1] + .030)
    return out

def draw(P, people, S, wide=2.1, thin=1.15, crease=34, far=None):
    """Strength of the outer and inner lines (0-1), and the area that people cover, at full size."""
    who, fill, ink = regions(P, people); z = P['depth']
    for i in people:                                                                       # no holes for eyes and mouth
        face = (who == i) & (fill == FACE); ys, xs = np.where(face)
        if not len(ys): continue
        box = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1)); whole = nd.binary_fill_holes(face[box]); hole = whole & ~face[box] & np.isin(who[box], [0, i])
        hole = hole & (nd.label(hole)[0] > 0); fill[box][hole] = FACE; ink[box][hole] = 0; who[box][hole] = i; on = who > 0; code = who * 100000 + fill.astype(np.int32) * 1000 + ink
    outer = np.zeros(on.shape, bool); inner = np.zeros(on.shape, bool)
    for ax in (0, 1):
        a = [slice(None)] * 2; b = [slice(None)] * 2; a[ax] = slice(None, -1); b[ax] = slice(1, None); a, b = tuple(a), tuple(b)
        za, zb, wa, wb = z[a], z[b], who[a], who[b]; change = wa != wb; first = change & (za < zb) & on[a]; second = change & (zb < za) & on[b]
        touch = change & (np.abs(za - zb) < .03)                                               # a shoe on the floor, a hand on the table
        outer[a] |= first | (touch & on[a]); outer[b] |= second | (touch & on[b])
        same = (wa == wb) & on[a]; jump = same & (np.abs(za - zb) > .022); inner[a] |= jump & (za <= zb); inner[b] |= jump & (zb < za)
        split = same & (code[a] != code[b]); inner[a] |= split
    n = P['normal']; k = max(1, S); fold = np.zeros(on.shape, bool)
    for ax in (0, 1):
        m = np.roll(n, -k, ax); ok = (np.roll(who, -k, ax) == who) & on & (np.roll(fill, -k, ax) == fill) & np.isin(fill, [HAND]); fold |= ok & ((n * m).sum(-1) < math.cos(math.radians(crease)))
    inner |= fold & ~nd.binary_dilation(outer, iterations=S)
    inner &= ~(blank(P, people, who, fill) & nd.binary_erosion(fill == FACE, iterations=2 * S))
    def tidy(edge):                                                                            # no specks
        parts, n = nd.label(edge, np.ones((3, 3))); return edge & (np.bincount(parts.ravel())[parts] > 9 * S) if n else edge
    outer, inner = tidy(outer), tidy(inner)
    def stroke(edge, width):
        if not edge.any(): return np.zeros(edge.shape, np.float32)
        return np.clip((width * S / 2 - nd.distance_transform_edt(~edge)) / S + .5, 0, 1).astype(np.float32)
    down = lambda a: a.reshape(a.shape[0] // S, S, a.shape[1] // S, S).mean((1, 3))
    return dict(outer=down(stroke(outer, wide)), inner=down(stroke(inner, thin)), cover=down(on.astype(np.float32)), who=who[S // 2::S, S // 2::S], fill=fill[S // 2::S, S // 2::S], depth=z[S // 2::S, S // 2::S], normal=n[S // 2::S, S // 2::S])
