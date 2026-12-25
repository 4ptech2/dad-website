"""One logo as a brass sign on a lacquered wall, lit from behind. sign.py <logo> <out.png> <w> <h> <samples> [wall: green|black|navy]"""
import math, os, sys
import bpy
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from logo import LOGOS, HERE
logo, out, width, height, samples = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
wall = sys.argv[6] if len(sys.argv) > 6 else 'green'
WALL, METAL, LIGHT = {'green': ((.0105, .0400, .0265), (.83, .61, .28), (1, .72, .42)), 'black': ((.0100, .0092, .0085), (.92, .62, .18), (1, .72, .34)), 'navy': ((.0085, .0125, .0260), (.70, .70, .72), (1, .88, .72))}[wall]
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene
S = 1 / 128                                             # the mark is one metre tall
at = lambda p, y=0.0: ((p[0] - 64) * S, y, (64 - p[1]) * S)

def mat(name, colour, rough, metal=0.0, **more):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for k, v in more.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m
def noise(m, scale, lo, hi, bump=0.0, distance=.001, stretch=(1, 1, 1)):
    n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    c = n.new('ShaderNodeTexCoord'); g = n.new('ShaderNodeMapping'); g.inputs['Scale'].default_value = stretch
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 5
    l.new(c.outputs['Object'], g.inputs['Vector']); l.new(g.outputs['Vector'], t.inputs['Vector'])
    r = n.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value = lo; r.inputs['To Max'].default_value = hi
    l.new(t.outputs['Fac'], r.inputs['Value']); l.new(r.outputs['Result'], b.inputs['Roughness'])
    if bump:
        p = n.new('ShaderNodeBump'); p.inputs['Strength'].default_value = bump; p.inputs['Distance'].default_value = distance
        l.new(t.outputs['Fac'], p.inputs['Height']); l.new(p.outputs['Normal'], b.inputs['Normal'])
    return m
brass = noise(mat('brass', METAL, .24, 1.0), 26, .17, .33, stretch=(1, 1, 6))
def tinted(k):
    f = [.30, .42, .56, .76, 1.0][k]
    return noise(mat('brass %d' % k, tuple(c * f for c in METAL), .26, 1.0), 26, .20, .34, stretch=(1, 1, 6))
tones = [tinted(k) for k in range(5)] if logo == 'hand' else None
lacquer = noise(mat('lacquer', WALL, .7, Specular_IOR_Level=.18), 7, .62, .82, bump=.30, distance=.004)
glow = bpy.data.materials.new('glow'); glow.use_nodes = True; n = glow.node_tree.nodes; n.clear()
e = n.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (*LIGHT, 1); e.inputs['Strength'].default_value = (38.0 if logo == 'spade' else 54.0)
o = n.new('ShaderNodeOutputMaterial'); glow.node_tree.links.new(e.outputs[0], o.inputs[0])
faint = glow.copy(); faint.node_tree.nodes['Emission'].inputs['Strength'].default_value = 16.0

FRONT, BACK = -.045, -.013                                # how far the brass, and the light behind it, stand off the wall
def put(data, name, y, material):
    data.materials.append(material); t = bpy.data.objects.new(name, data); t.location = (0, y, 0); scene.collection.objects.link(t); return t

def rod(width, segs, y, material, shrink=1.0):
    c = bpy.data.curves.new('rod', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = width * S / 2 * shrink; c.bevel_resolution = 6; c.resolution_u = 40; c.use_fill_caps = True
    sp = c.splines.new('BEZIER'); sp.bezier_points.add(len(segs))
    pts = [segs[0][0]] + [s[3] for s in segs]
    for i, p in enumerate(pts):
        b = sp.bezier_points[i]; b.co = at(p); b.handle_left_type = b.handle_right_type = 'FREE'
        b.handle_left = at(segs[i - 1][2]) if i else at(p); b.handle_right = at(segs[i][1]) if i < len(segs) else at(p)
    return put(c, 'rod', y, material)

def plate(points, y, material, depth=.011, grow=0.0):
    c = bpy.data.curves.new('plate', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = depth; c.bevel_depth = .0022 if not grow else 0; c.bevel_resolution = 3; c.offset = grow - (.0022 if not grow else 0)
    sp = c.splines.new('POLY'); sp.points.add(len(points) - 1); sp.use_cyclic_u = True
    for q, p in zip(sp.points, points): q.co = ((p[0] - 64) * S, (64 - p[1]) * S, 0, 1)
    t = put(c, 'plate', y, material); t.rotation_euler = (math.pi / 2, 0, 0); return t

def text(body, font, size, x, z, y, material, space=1.0, depth=.009, grow=0.0):
    c = bpy.data.curves.new('text', 'FONT'); c.font = bpy.data.fonts.load(f'{HERE}/fonts/{font}.ttf', check_existing=True); c.body = body; c.size = size; c.space_character = space
    c.align_x = 'CENTER'; c.align_y = 'BOTTOM_BASELINE'; c.extrude = depth; c.bevel_depth = .0012 if not grow else 0; c.offset = grow
    t = put(c, 'text', y, material); t.location = (x, y, z); t.rotation_euler = (math.pi / 2, 0, 0); return t

def box(x, top, bottom, w): return [(x - w / 2, top), (x + w / 2, top), (x + w / 2, bottom), (x - w / 2, bottom)]
for p in LOGOS[logo]():
    if p[0] == 'rod': rod(p[1], p[2], FRONT, brass); rod(p[1], p[2], BACK, glow, .55)
    elif p[0] == 'bar': plate(box(*p[1:5]), FRONT, brass, .014); plate(box(p[1], p[2] + 2, p[3] - 2, p[4]), BACK, glow, .001, -.012)
    elif p[0] == 'plate':
        plate(p[1], FRONT - p[2] * .013, tones[p[2]] if tones else brass, .006 if tones else .012)
        if p[2] in (0, 4): plate(p[1], BACK, glow, .001, -.012 if logo == 'watch' else -.03)
    elif p[0] == 'letter': text(p[1], p[2], p[3] * S * 1.0, 0, -.165, FRONT, brass, depth=.012); text(p[1], p[2], p[3] * S, 0, -.165, BACK, glow, depth=.001, grow=-.004)
text('MERIDIAN NINE', 'Marcellus', .185, 0, -.845, FRONT + .018, brass, 1.22); text('MERIDIAN NINE', 'Marcellus', .185, 0, -.845, BACK, faint, 1.22, .001, -.0035)
text('MINDSPORTS', 'Marcellus', .078, 0, -.99, FRONT + .024, brass, 1.75, .005)

mesh = bpy.data.meshes.new('wall'); mesh.from_pydata([(-6, 0, -4), (6, 0, -4), (6, 0, 4), (-6, 0, 4)], [], [(0, 1, 2, 3)]); mesh.materials.append(lacquer)
scene.collection.objects.link(bpy.data.objects.new('wall', mesh))
def soft(location, target, power, colour, sx, sy, spread=180):
    d = bpy.data.lights.new('soft', 'AREA'); d.shape = 'RECTANGLE'; d.size = sx; d.size_y = sy; d.energy = power; d.color = colour; d.spread = math.radians(spread)
    t = bpy.data.objects.new('soft', d); t.location = location; t.rotation_euler = (Vector(target) - Vector(location)).to_track_quat('-Z', 'Y').to_euler(); scene.collection.objects.link(t); t.visible_camera = False
soft((1.25, -5.2, -.15), (0, 0, -.25), 58, tuple((1 + 2 * c) / 3 for c in LIGHT), 3.3, 3.6, 180)      # one big soft light, for flat brass to mirror
soft((-1.7, -1.5, 2.2), (0, 0, -.1), 16, LIGHT, .4, 1.4, 130)
soft((0, -.42, 1.55), (0, 0, .1), 7, LIGHT, 1.7, .10, 110)       # washes down the wall from above
cam = bpy.data.cameras.new('camera'); cam.lens = 52; cam.sensor_width = 36; cam.dof.use_dof = True; cam.dof.focus_distance = 3.05; cam.dof.aperture_fstop = 5
eye = bpy.data.objects.new('camera', cam); eye.location = (-.72, -2.92, -.40); eye.rotation_euler = (Vector((0, 0, -.225)) - Vector(eye.location)).to_track_quat('-Z', 'Y').to_euler(); scene.collection.objects.link(eye); scene.camera = eye
world = bpy.data.worlds.new('dark'); scene.world = world; world.use_nodes = True; world.node_tree.nodes['Background'].inputs['Color'].default_value = (.012, .010, .008, 1)
scene.render.engine = 'CYCLES'; c = scene.cycles; c.device = 'CPU'; c.samples = samples; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.sample_clamp_indirect = 5; c.caustics_reflective = c.caustics_refractive = False
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = width, height, 100
scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast'; scene.view_settings.exposure = .35
scene.render.image_settings.file_format = 'PNG'; scene.render.filepath = out
bpy.ops.render.render(write_still=True); print('done', out)
