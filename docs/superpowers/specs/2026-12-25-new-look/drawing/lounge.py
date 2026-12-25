"""An original concept picture of a members' lounge. Everything is modelled here; nothing comes from a photograph.

python lounge.py <out.png> <width> <height> <samples> <view> <palette> [mark]
"""
import math, sys
import bpy
import numpy as np
from mathutils import Vector

out, width, height, samples, view_name, palette = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5], sys.argv[6]
mark = sys.argv[7] if len(sys.argv) > 7 else 'm'
P = {
    'green':  dict(felt=(0.0010, 0.032, 0.016), chair=(0.056, 0.0180, 0.0078), chair_rough=.42, sheen=.0, metal=(0.72, 0.47, 0.20), wood=1.0, light=(1.0, 0.66, 0.34), rug=(0.006, 0.020, 0.014), wall=(1.0, .62, .30), rim=(0.018, 0.011, 0.008), tube=(1.0, .56, .20), tube_power=7.0),
    'black':  dict(felt=(0.020, 0.0004, 0.0012), chair=(0.012, 0.0095, 0.0080), chair_rough=.30, sheen=.0, metal=(0.90, 0.60, 0.16), wood=.55, light=(1.0, 0.70, 0.32), rug=(0.012, 0.009, 0.007), wall=(1.0, .60, .20), rim=(0.008, 0.007, 0.007), tube=(1.0, .58, .14), tube_power=7.0),
    'navy':   dict(felt=(0.0030, 0.0105, 0.044), chair=(0.27, 0.235, 0.195), chair_rough=.75, sheen=.35, metal=(0.62, 0.62, 0.64), wood=.32, light=(1.0, 0.84, 0.66), rug=(0.010, 0.012, 0.020), wall=(.86, .90, 1.0), rim=(0.012, 0.012, 0.016), tube=(1.0, .82, .60), tube_power=7.0),
}[palette]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rng = np.random.default_rng(9)

# ------------------------------------------------------------------ helpers
def link(name, verts, faces, mat, smooth=False, uvs=None):
    mesh = bpy.data.meshes.new(name); mesh.from_pydata([tuple(map(float, v)) for v in verts], [], faces)
    if smooth: mesh.shade_smooth()
    mesh.materials.append(mat)
    if uvs is not None:
        layer = mesh.uv_layers.new()
        for loop in mesh.loops: layer.data[loop.index].uv = uvs[loop.vertex_index]
    thing = bpy.data.objects.new(name, mesh); scene.collection.objects.link(thing); return thing

def copy_of(thing, loc=(0, 0, 0), turn=0.0, scale=1.0):
    new = bpy.data.objects.new(thing.name, thing.data); new.location = loc; new.rotation_euler = (0, 0, turn); new.scale = (scale,) * 3
    scene.collection.objects.link(new); return new

def boxes(name, items, mat, bevel=0.0):
    """Many boxes in one mesh, each (x0, x1, y0, y1, z0, z1)."""
    verts, faces = [], []
    for x0, x1, y0, y1, z0, z1 in items:
        b = len(verts)
        verts += [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        faces += [(b, b+3, b+2, b+1), (b+4, b+5, b+6, b+7), (b, b+1, b+5, b+4), (b+1, b+2, b+6, b+5), (b+2, b+3, b+7, b+6), (b+3, b, b+4, b+7)]
    thing = link(name, verts, faces, mat)
    if bevel:
        m = thing.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 2
    return thing

def lathe(name, profile, mat, steps=48, centre=(0, 0)):
    verts, faces, m = [], [], len(profile)
    for i in range(steps):
        a = 2 * math.pi * i / steps
        verts += [(centre[0] + r * math.cos(a), centre[1] + r * math.sin(a), z) for r, z in profile]
    for i in range(steps):
        j = (i + 1) % steps
        faces += [(i*m+k, j*m+k, j*m+k+1, i*m+k+1) for k in range(m - 1)]
    return link(name, verts, faces, mat, smooth=True)

def mat(name, colour=(0, 0, 0), rough=.5, metal=0.0, **more):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*colour, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for k, v in more.items(): b.inputs[k.replace('_', ' ')].default_value = v
    return m

def glow(name, colour, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; n.clear()
    e = n.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (*colour, 1); e.inputs['Strength'].default_value = strength
    o = n.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0], o.inputs[0]); return m

def noisy(m, scale, lo, hi, what='Roughness', stretch=(1, 1, 1), detail=4.0, bump=0.0, distance=.002):
    n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    c = n.new('ShaderNodeTexCoord'); s = n.new('ShaderNodeMapping'); s.inputs['Scale'].default_value = stretch
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = detail
    l.new(c.outputs['Object'], s.inputs['Vector']); l.new(s.outputs['Vector'], t.inputs['Vector'])
    if what == 'Roughness':
        r = n.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value = lo; r.inputs['To Max'].default_value = hi
        l.new(t.outputs['Fac'], r.inputs['Value']); l.new(r.outputs['Result'], b.inputs['Roughness'])
    else:
        r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .34; r.color_ramp.elements[1].position = .68
        r.color_ramp.elements[0].color = (*lo, 1); r.color_ramp.elements[1].color = (*hi, 1)
        l.new(t.outputs['Fac'], r.inputs['Fac']); l.new(r.outputs['Color'], b.inputs['Base Color'])
    if bump:
        p = n.new('ShaderNodeBump'); p.inputs['Strength'].default_value = bump; p.inputs['Distance'].default_value = distance
        l.new(t.outputs['Fac'], p.inputs['Height']); l.new(p.outputs['Normal'], b.inputs['Normal'])
    return m

w = P['wood']
walnut = noisy(mat('walnut', rough=.42), 3.0, (0.020*w, 0.0090*w, 0.0048*w), (0.105*w, 0.050*w, 0.026*w), 'Base Color', stretch=(14, 14, .8), detail=7, bump=.06)
band = noisy(mat('band', rough=.30, Coat_Weight=.35, Coat_Roughness=.15), 2.2, (0.030*w, 0.0130*w, 0.0070*w), (0.150*w, 0.068*w, 0.034*w), 'Base Color', stretch=(1.2, 9, 1), detail=8)
metal = noisy(mat('metal', P['metal'], .26, 1.0), 60, .18, .34)
felt = noisy(mat('felt', P['felt'], .95, Sheen_Weight=0.0, Specular_IOR_Level=.06), 260, tuple(c*.82 for c in P['felt']), tuple(c*1.15 for c in P['felt']), 'Base Color', bump=.25, distance=.0008)
leather = noisy(mat('leather', P['rim'], .40), 90, .34, .52, bump=.10, distance=.0012)
seat = noisy(mat('seat', P['chair'], P['chair_rough'], Sheen_Weight=P['sheen'], Sheen_Roughness=.4), 70, P['chair_rough']-.06, P['chair_rough']+.10, bump=.07, distance=.0012)
floor = noisy(mat('floor', (0.013, 0.010, 0.008), .2, Coat_Weight=.4, Coat_Roughness=.08), 1.3, .13, .32, detail=6)
rug = noisy(mat('rug', P['rug'], 1.0), 400, tuple(c*.6 for c in P['rug']), tuple(c*1.5 for c in P['rug']), 'Base Color', bump=.5, distance=.003)
dark = mat('dark', (0.006, 0.005, 0.0045), .8)
ceiling = mat('ceiling', (0.016, 0.012, 0.010), .7)
line = mat('line', tuple(min(1, c * .55) for c in P['metal']), .6, .3)
tube = glow('tube', P['tube'], P['tube_power'])
strip = glow('strip', P['wall'], 46.0)
wall_lamp = glow('wall lamp', P['tube'], P['tube_power'] * .8)

# ------------------------------------------------------------------ the table: a rounded oval, swept
STRAIGHT, RADIUS, TOP = .66, .62, .76
def outline(count=300):
    half, pts, nor = math.pi * RADIUS, [], []
    total = 4 * STRAIGHT + 2 * half
    for i in range(count):
        d = total * i / count
        if d < 2*STRAIGHT: p, n = (STRAIGHT - d, RADIUS), (0, 1)
        elif d < 2*STRAIGHT + half:
            a = math.pi/2 + (d - 2*STRAIGHT)/RADIUS; n = (math.cos(a), math.sin(a)); p = (-STRAIGHT + RADIUS*n[0], RADIUS*n[1])
        elif d < 4*STRAIGHT + half: p, n = (-STRAIGHT + d - 2*STRAIGHT - half, -RADIUS), (0, -1)
        else:
            a = -math.pi/2 + (d - 4*STRAIGHT - half)/RADIUS; n = (math.cos(a), math.sin(a)); p = (STRAIGHT + RADIUS*n[0], RADIUS*n[1])
        pts.append(p); nor.append(n)
    return np.array(pts), np.array(nor)
PTS, NOR = outline()
def sweep(name, profile, material):
    n, m = len(PTS), len(profile); verts = []
    for i in range(n): verts += [(PTS[i][0] - NOR[i][0]*d, PTS[i][1] - NOR[i][1]*d, z) for d, z in profile]
    faces = [(i*m+j, ((i+1) % n)*m+j, ((i+1) % n)*m+j+1, i*m+j+1) for i in range(n) for j in range(m-1)]
    return link(name, verts, faces, material, smooth=True)
RIM, BAND = .115, .10
cushion = []
for i in range(25):
    a = math.pi*i/24
    cushion.append((RIM/2 - RIM/2*math.copysign(abs(math.cos(a))**.8, math.cos(a)), TOP + .05*max(0, math.sin(a))**.7 - .004))
b0, b1 = RIM, RIM + BAND
table = [
    sweep('skirt', [(.012, TOP), (.012, TOP-.085), (.05, TOP-.105), (.30, TOP-.105)], walnut),
    sweep('trim', [(.006, TOP-.030), (.004, TOP-.034), (.004, TOP-.042), (.006, TOP-.046)], metal),
    sweep('rim', cushion, leather),
    sweep('band', [(b0, TOP-.006), (b0+.002, TOP+.008), (b1-.002, TOP+.008), (b1, TOP-.006)], band),
    sweep('inlay', [(b0+.048, TOP+.0082), (b0+.050, TOP+.0092), (b0+.0525, TOP+.0092), (b0+.0545, TOP+.0082)], metal),
    sweep('cloth', [(b1+.002, TOP-.001), (b1+.008, TOP+.004), (RADIUS-.02, TOP+.004)], felt),
    sweep('betting line', [(b1+.10, TOP+.0044), (b1+.1035, TOP+.0048), (b1+.107, TOP+.0044)], line),
]
inner = [(*(PTS[i] - NOR[i]*(RADIUS-.02)), TOP+.004) for i in range(len(PTS))]
table.append(link('core', inner, [tuple(range(len(PTS)))], felt))
table.append(boxes('pedestal', [(-.62, .62, -.17, .17, .05, TOP-.10)], walnut, .02))
table.append(boxes('kick', [(-.66, .66, -.21, .21, .0, .05)], metal, .004))

# ------------------------------------------------------------------ a tub armchair with upright tufts
def chair_parts():
    A, steps, tufts = math.radians(118), 180, 16
    verts, m = [], 0
    for i in range(steps + 1):
        t = -A + 2*A*i/steps
        f = abs(t)/A
        top = .80 - .15*f**2.4
        puff = .013*math.sqrt(abs(math.sin((t + A)/(2*A)*math.pi*tufts)))
        ro, ri = .325 + puff, .245 - puff*.8
        mid, half = (ro + ri)/2, (ro - ri)/2
        ring = [(ro - .045, .30), (ro - .010, .40), (ro, .52), (ro + .004, top - .055)]
        ring += [(mid + half*math.cos(a), top - .045 + .045*math.sin(a)) for a in np.linspace(.25, math.pi - .25, 9)]
        ring += [(ri, top - .06), (ri + .004, .44), (ri + .02, .34)]
        m = len(ring)
        verts += [(r*math.sin(t), r*math.cos(t), z) for r, z in ring]
    faces = [(i*m+k, i*m+k+1, (i+1)*m+k+1, (i+1)*m+k) for i in range(steps) for k in range(m-1)]
    faces += [tuple(range(m)), tuple(steps*m + k for k in reversed(range(m)))]
    back = link('chair back', verts, faces, seat, smooth=True)
    pad = lathe('chair pad', [(0, .30), (.23, .30), (.262, .33), (.272, .39), (.268, .44), (.245, .472), (.20, .484), (0, .490)], seat)
    foot = lathe('chair foot', [(0, .012), (.03, .30), (.03, .05), (.05, .028), (.20, .018), (.215, .008), (.215, 0)], metal)
    return [back, pad, foot]
chair = chair_parts()
for thing in chair: thing.location = (0, 0, -50)

def place_chair(x, y, facing):
    """facing: the compass direction in degrees that the chair's back points to."""
    for part in chair: copy_of(part, (x, y, 0), math.radians(facing))

def seats(cx, cy, turn=0.0, scale=1.0, skip=()):
    spots = [(-.86, -1.02, 180), (0, -1.06, 180), (.86, -1.02, 180), (1.60, -.40, -110), (1.60, .40, -70), (.86, 1.02, 0), (-.86, 1.02, 0), (-1.60, .40, 70), (-1.60, -.40, 110)]
    c, s = math.cos(turn), math.sin(turn)
    for i, (x, y, f) in enumerate(spots):
        if i in skip: continue
        place_chair(cx + c*x - s*y, cy + s*x + c*y, f + math.degrees(turn) + float(rng.normal(0, 4)))
seats(0, 0)

# ------------------------------------------------------------------ the lamp: nine glowing tubes
def lamp(cx, cy, low=1.62, high=2.50, pitch=.165, turn=0.0, power=9, shape='m'):
    c, s = math.cos(turn), math.sin(turn)
    H = high - low
    for k in range(-4, 5):
        n = 4 - abs(k)
        if shape == 'm':
            z1 = high if n == 0 else high - H*.48*n/4
            z0 = low if n == 0 else z1 - H*.42
        elif shape == 'spade':
            z1 = high - H*[.02, .13, .26, .39, .53][abs(k)]; z0 = high - H*[.99, .70, .775, .78, .71][abs(k)]
        else: z1, z0 = high - H*.25, high - H*.60
        x, y = cx + c*k*pitch, cy + s*k*pitch
        r = .0135
        lathe('tube', [(0, z0+.012), (r, z0+.014), (r, z1-.014), (0, z1-.012)], tube, 16, (x, y))
        for a, b in ((z0 - .004, z0 + .016), (z1 - .016, z1 + .02)): lathe('cap', [(0, a), (r+.0025, a), (r+.0025, b), (0, b)], metal, 16, (x, y))
        lathe('cable', [(.0016, z1), (.0016, 3.0)], dark, 6, (x, y))
    data = bpy.data.lights.new('under', 'AREA'); data.shape = 'RECTANGLE'; data.size = 1.3; data.size_y = .10; data.energy = power; data.color = P['light']; data.spread = math.radians(160)
    thing = bpy.data.objects.new('under', data); thing.location = (cx, cy, low - .03); thing.rotation_euler = (0, 0, turn); scene.collection.objects.link(thing)
lamp(0, 0, shape=mark)

def bar_lamp(cx, cy, turn):
    c, s = math.cos(turn), math.sin(turn)
    data = bpy.data.lights.new('under', 'AREA'); data.shape = 'RECTANGLE'; data.size = 1.3; data.size_y = .10; data.energy = 8; data.color = P['light']; data.spread = math.radians(160)
    thing = bpy.data.objects.new('under', data); thing.location = (cx, cy, 1.49); thing.rotation_euler = (0, 0, turn); scene.collection.objects.link(thing)

# More tables further back, each under its own light.
for cx, cy, t in ((-3.1, 3.3, .10), (2.5, 3.5, -.06), (-.4, 5.6, .0)):
    for part in table: copy_of(part, (cx, cy, 0), t)
    seats(cx, cy, t)
    bar_lamp(cx, cy, t)

# ------------------------------------------------------------------ the room
X0, X1, Y0, Y1, Z1 = -5.2, 5.2, -5.5, 8.2, 3.0
boxes('floor', [(X0, X1, Y0, Y1, -.1, 0)], floor)
boxes('ceiling', [(X0, X1, Y0, Y1, Z1, Z1+.1)], ceiling)
boxes('walls', [(X0-.1, X0, Y0, Y1, 0, Z1), (X1, X1+.1, Y0, Y1, 0, Z1), (X0, X1, Y1, Y1+.1, 0, Z1)], dark)
pitch = .115
slats = [(x, x+.062, Y1-.05, Y1, .10, Z1-.22) for x in np.arange(X0+.05, X1-.05, pitch)]
slats += [(X0, X0+.05, y, y+.062, .10, Z1-.22) for y in np.arange(Y0+.05, Y1-.08, pitch)]
slats += [(X1-.05, X1, y, y+.062, .10, Z1-.22) for y in np.arange(Y0+.05, Y1-.08, pitch)]
boxes('slats', slats, walnut)
boxes('skirting', [(X0, X1, Y1-.07, Y1, 0, .10), (X0, X0+.07, Y0, Y1, 0, .10), (X1-.07, X1, Y0, Y1, 0, .10)], metal)
# Hidden light along the top of the walls, washing down the slats.
boxes('cornice', [(X0, X1, Y1-.24, Y1-.20, Z1-.20, Z1), (X0+.20, X0+.24, Y0, Y1, Z1-.20, Z1), (X1-.24, X1-.20, Y0, Y1, Z1-.20, Z1)], ceiling)
boxes('cove', [(X0+.3, X1-.3, Y1-.185, Y1-.12, Z1-.03, Z1-.02), (X0+.12, X0+.185, Y0+.3, Y1-.3, Z1-.03, Z1-.02), (X1-.185, X1-.12, Y0+.3, Y1-.3, Z1-.03, Z1-.02)], strip)
def sconce(x, y, nx, ny):
    lathe('lamp', [(0, 1.45), (.018, 1.452), (.018, 2.03), (0, 2.032)], wall_lamp, 14, (x + nx*.12, y + ny*.12))
    for z in (1.42, 2.03): lathe('cap', [(0, z), (.024, z), (.024, z+.03), (0, z+.03)], metal, 14, (x + nx*.12, y + ny*.12))
for y in (-1.2, 1.4, 4.0, 6.6):
    sconce(X0+.05, y, 1, 0); sconce(X1-.05, y, -1, 0)
def disc(cx, cy, rx, ry, z, material, name='rug', inner=0):
    a = np.linspace(0, 2*math.pi, 97)[:-1]; o = [(cx + rx*math.cos(t), cy + ry*math.sin(t), z) for t in a]
    if not inner: return link(name, o, [tuple(range(96))], material)
    i = [(cx + (rx-inner)*math.cos(t), cy + (ry-inner)*math.sin(t), z) for t in a]
    return link(name, o + i, [(k, (k+1) % 96, 96+(k+1) % 96, 96+k) for k in range(96)], material)
for cx, cy in ((0, 0), (-3.1, 3.3), (2.5, 3.5), (-.4, 5.6)):
    disc(cx, cy, 2.45, 1.95, .008, rug); disc(cx, cy, 2.36, 1.86, .011, line, 'rug line', .022)

def soft(location, target, power, colour, sx, sy, spread=180):
    data = bpy.data.lights.new('soft', 'AREA'); data.shape = 'RECTANGLE'; data.size = sx; data.size_y = sy; data.energy = power; data.color = colour; data.spread = math.radians(spread)
    thing = bpy.data.objects.new('soft', data); thing.location = location
    thing.rotation_euler = (Vector(target) - Vector(location)).to_track_quat('-Z', 'Y').to_euler(); scene.collection.objects.link(thing); thing.visible_camera = False
soft((-2.6, -4.6, 2.45), (0, -1.0, .6), 70, P['light'], 2.4, 1.0, 58)          # shows the backs of the nearest chairs
soft((1.0, 2.2, 2.62), (0, -.5, .7), 64, P['light'], 2.4, .3, 62)              # an edge of light along the tops
soft((4.6, -1.0, 2.5), (.6, 0, .7), 60, P['light'], .8, 1.6, 60)
soft((-3.0, 1.7, 2.6), (-3.1, 3.3, .6), 34, P['light'], 2.0, .4, 110)
soft((2.6, 1.9, 2.6), (2.5, 3.6, .6), 34, P['light'], 2.0, .4, 110)

# ------------------------------------------------------------------ camera and render
VIEWS = {  # position, target, lens, focus distance, f-stop
    'wide': ((-.55, -5.05, 1.66), (1.30, 0, .84), 25, 4.8, 1.8),
    'tall': ((-.75, -4.9, 1.66), (0.0, 0, 1.42), 38, 4.5, 1.8),
    'table': ((-1.75, -2.45, 1.72), (.02, .02, .74), 42, 2.7, 1.8),
}
pos, target, lens, focus, stop = VIEWS[view_name]
cam = bpy.data.cameras.new('camera'); cam.lens = lens; cam.sensor_width = 36; cam.sensor_fit = 'HORIZONTAL' if width >= height else 'VERTICAL'
cam.dof.use_dof = True; cam.dof.focus_distance = focus; cam.dof.aperture_fstop = stop
eye = bpy.data.objects.new('camera', cam); eye.location = pos; eye.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
scene.collection.objects.link(eye); scene.camera = eye
world = bpy.data.worlds.new('dark'); scene.world = world; world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (.0035, .0028, .0024, 1)
scene.render.engine = 'CYCLES'; c = scene.cycles; c.device = 'CPU'; c.samples = samples; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
c.max_bounces = 7; c.diffuse_bounces = 4; c.glossy_bounces = 4; c.sample_clamp_indirect = 4.0; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.caustics_reflective = False; c.caustics_refractive = False
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = width, height, 100
scene.render.threads_mode = 'AUTO'
scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast'; scene.view_settings.exposure = float(sys.argv[8]) if len(sys.argv) > 8 else 0.6
scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_depth = '16'; scene.render.filepath = out
bpy.ops.render.render(write_still=True)
print('done', out)
