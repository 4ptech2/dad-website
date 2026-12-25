"""An original render of one lamplit table edge. Nothing here comes from anyone's photograph.

Used as: python table.py <out.exr> <width> <height> <samples> <camera name>
"""
import math
import sys

import bpy
import numpy as np

out, width, height, samples, camera = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]

STRAIGHT = 0.62   # half the straight part, in metres
RADIUS = 0.60     # of the rounded ends, measured to the outside of the padded rim

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ---------------------------------------------------------------- the outline of the table
def outline(count=1400):
    """Points round the outside of the table, with the outward direction and the distance travelled."""
    half = math.pi * RADIUS
    total = 4 * STRAIGHT + 2 * half
    points, normals, along = [], [], []
    for i in range(count):
        s = total * i / count
        d = s
        if d < 2 * STRAIGHT:
            p, n = (STRAIGHT - d, RADIUS), (0, 1)
        elif d < 2 * STRAIGHT + half:
            a = math.pi / 2 + (d - 2 * STRAIGHT) / RADIUS
            n = (math.cos(a), math.sin(a))
            p = (-STRAIGHT + RADIUS * n[0], RADIUS * n[1])
        elif d < 4 * STRAIGHT + half:
            p, n = (-STRAIGHT + d - 2 * STRAIGHT - half, -RADIUS), (0, -1)
        else:
            a = -math.pi / 2 + (d - 4 * STRAIGHT - half) / RADIUS
            n = (math.cos(a), math.sin(a))
            p = (STRAIGHT + RADIUS * n[0], RADIUS * n[1])
        points.append(p); normals.append(n); along.append(s)
    return np.array(points), np.array(normals), np.array(along), total


POINTS, NORMALS, ALONG, TOTAL = outline()


def sweep(name, profile, material, smooth=True):
    """Runs a cross-section, given as (distance in from the outside, height), round the table."""
    n, m = len(POINTS), len(profile)
    travelled = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(np.array(profile), axis=0).T))])
    verts, uvs = [], []
    for i in range(n + 1):
        p, q = POINTS[i % n], NORMALS[i % n]
        s = ALONG[i] if i < n else TOTAL
        for (inward, z), v in zip(profile, travelled):
            verts.append((p[0] - q[0] * inward, p[1] - q[1] * inward, z))
            uvs.append((s, v))
    faces = [(i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1) for i in range(n) for j in range(m - 1)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    layer = mesh.uv_layers.new()
    for loop in mesh.loops:
        layer.data[loop.index].uv = uvs[loop.vertex_index]
    if smooth:
        mesh.shade_smooth()
    thing = bpy.data.objects.new(name, mesh)
    thing.data.materials.append(material)
    scene.collection.objects.link(thing)
    return thing


# ---------------------------------------------------------------- materials
def material(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    return m, nodes, links, nodes['Principled BSDF']


def add(nodes, kind, **values):
    node = nodes.new(kind)
    for key, value in values.items():
        if key in node.inputs:
            node.inputs[key].default_value = value
        else:
            setattr(node, key, value)
    return node


def ramp(nodes, stops):
    node = nodes.new('ShaderNodeValToRGB')
    while len(node.color_ramp.elements) < len(stops):
        node.color_ramp.elements.new(0.5)
    for element, (position, colour) in zip(node.color_ramp.elements, stops):
        element.position = position
        element.color = (*colour, 1)
    return node


def leather():
    m, nodes, links, bsdf = material('leather')
    bsdf.inputs['Base Color'].default_value = (0.030, 0.0125, 0.031, 1)
    bsdf.inputs['Roughness'].default_value = 0.40
    bsdf.inputs['Specular IOR Level'].default_value = 0.24
    where = add(nodes, 'ShaderNodeTexCoord')
    grain = add(nodes, 'ShaderNodeTexVoronoi', Scale=620.0, feature='DISTANCE_TO_EDGE')
    crease = add(nodes, 'ShaderNodeTexNoise', Scale=34.0, Detail=5.0)
    patches = add(nodes, 'ShaderNodeTexNoise', Scale=16.0, Detail=4.0)
    for node in (grain, crease, patches):
        links.new(where.outputs['Object'], node.inputs['Vector'])
    small = add(nodes, 'ShaderNodeBump', Strength=0.20, Distance=0.0006)
    links.new(grain.outputs['Distance'], small.inputs['Height'])
    large = add(nodes, 'ShaderNodeBump', Strength=0.16, Distance=0.004)
    links.new(crease.outputs['Fac'], large.inputs['Height'])
    links.new(small.outputs['Normal'], large.inputs['Normal'])
    links.new(large.outputs['Normal'], bsdf.inputs['Normal'])
    rough = add(nodes, 'ShaderNodeMapRange', **{'To Min': 0.50, 'To Max': 0.66})
    links.new(patches.outputs['Fac'], rough.inputs['Value'])
    links.new(rough.outputs['Result'], bsdf.inputs['Roughness'])
    return m


def walnut():
    m, nodes, links, bsdf = material('walnut')
    uv = add(nodes, 'ShaderNodeUVMap')
    stretch = add(nodes, 'ShaderNodeMapping')
    stretch.inputs['Scale'].default_value = (1.1, 34.0, 1.0)
    links.new(uv.outputs['UV'], stretch.inputs['Vector'])
    bend = add(nodes, 'ShaderNodeTexNoise', Scale=1.4, Detail=3.0, Distortion=0.6)
    links.new(stretch.outputs['Vector'], bend.inputs['Vector'])
    fibres = add(nodes, 'ShaderNodeMapping')
    fibres.inputs['Scale'].default_value = (9.0, 900.0, 1.0)
    links.new(uv.outputs['UV'], fibres.inputs['Vector'])
    fine = add(nodes, 'ShaderNodeTexNoise', Scale=1.0, Detail=6.0, Roughness=0.65)
    links.new(fibres.outputs['Vector'], fine.inputs['Vector'])
    broad = ramp(nodes, [(0.30, (0.014, 0.0062, 0.0040)), (0.52, (0.050, 0.0215, 0.0120)), (0.72, (0.094, 0.0430, 0.0240))])
    links.new(bend.outputs['Fac'], broad.inputs['Fac'])
    shade = add(nodes, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    shade.inputs['Factor'].default_value = 0.75
    pores = ramp(nodes, [(0.36, (0.30, 0.27, 0.25)), (0.58, (1, 1, 1))])
    links.new(fine.outputs['Fac'], pores.inputs['Fac'])
    links.new(broad.outputs['Color'], shade.inputs[6])
    links.new(pores.outputs['Color'], shade.inputs[7])
    links.new(shade.outputs[2], bsdf.inputs['Base Color'])
    bsdf.inputs['Specular IOR Level'].default_value = 0.22
    bsdf.inputs['Roughness'].default_value = 0.55
    bsdf.inputs['Coat Weight'].default_value = 0.05
    bsdf.inputs['Coat Roughness'].default_value = 0.24
    bump = add(nodes, 'ShaderNodeBump', Strength=0.10, Distance=0.0006)
    links.new(fine.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m


def cloth():
    m, nodes, links, bsdf = material('cloth')
    where = add(nodes, 'ShaderNodeTexCoord')
    broad = add(nodes, 'ShaderNodeTexNoise', Scale=7.0, Detail=6.0, Roughness=0.6)
    fibre = add(nodes, 'ShaderNodeTexNoise', Scale=950.0, Detail=3.0, Roughness=0.7)
    links.new(where.outputs['Object'], broad.inputs['Vector'])
    links.new(where.outputs['Object'], fibre.inputs['Vector'])
    colour = ramp(nodes, [(0.30, (0.030, 0.015, 0.060)), (0.70, (0.042, 0.021, 0.080))])
    links.new(broad.outputs['Fac'], colour.inputs['Fac'])
    speck = add(nodes, 'ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY')
    speck.inputs['Factor'].default_value = 0.55
    fibres = ramp(nodes, [(0.32, (0.45, 0.45, 0.5)), (0.66, (1.12, 1.10, 1.08))])
    links.new(fibre.outputs['Fac'], fibres.inputs['Fac'])
    links.new(colour.outputs['Color'], speck.inputs[6])
    links.new(fibres.outputs['Color'], speck.inputs[7])
    links.new(speck.outputs[2], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.92
    bsdf.inputs['Specular IOR Level'].default_value = 0.2
    bsdf.inputs['Sheen Weight'].default_value = 0.35
    bsdf.inputs['Sheen Roughness'].default_value = 0.45
    bump = add(nodes, 'ShaderNodeBump', Strength=0.35, Distance=0.0010)
    links.new(fibre.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m


def plain(name, colour, roughness):
    m, _, _, bsdf = material(name)
    bsdf.inputs['Base Color'].default_value = (*colour, 1)
    bsdf.inputs['Roughness'].default_value = roughness
    return m


LEATHER, WALNUT, CLOTH = leather(), walnut(), cloth()
THREAD = plain('thread', (0.24, 0.17, 0.20), 0.75)
SHADOW = plain('gap', (0.004, 0.003, 0.005), 0.9)

# ---------------------------------------------------------------- the table itself
RIM, BAND = 0.118, 0.100   # widths of the padded rim and the wooden band


def cushion():
    """A plump rim: a squashed half circle, tucked in at both edges."""
    points = []
    for i in range(41):
        a = math.pi * i / 40
        x = RIM / 2 - (RIM / 2) * math.copysign(abs(math.cos(a)) ** 0.82, math.cos(a))
        z = 0.052 * math.sin(a) ** 0.70
        points.append((x, z - 0.004))
    return points


sweep('skirt', [(0.012, -0.004), (0.012, -0.090), (0.040, -0.110), (0.10, -0.110)], WALNUT)
sweep('rim', cushion(), LEATHER)
sweep('gap outside', [(RIM - 0.004, -0.002), (RIM + 0.004, -0.002)], SHADOW)
b0, b1 = RIM + 0.002, RIM + BAND
sweep('band', [(b0, -0.006), (b0 + 0.0008, 0.0062), (b0 + 0.003, 0.0085), (b1 - 0.003, 0.0085), (b1 - 0.0008, 0.0066), (b1, -0.006)], WALNUT)
sweep('gap inside', [(b1 - 0.001, -0.004), (b1 + 0.0035, -0.004)], SHADOW)

# The cloth is one flat sheet, slightly pillowed where it is tucked in at the band.
n = len(POINTS)
rings = [(b1 + 0.0025, -0.001), (b1 + 0.005, 0.0026), (b1 + 0.011, 0.0040), (b1 + 0.03, 0.0040), (b1 + 0.10, 0.0040), (b1 + 0.22, 0.0040), (0.555, 0.0040)]
sweep('cloth', rings, CLOTH)
core = bpy.data.meshes.new('core')
inner = [(*(POINTS[i] - NORMALS[i] * 0.555), 0.0040) for i in range(n)]
core.from_pydata(inner, [], [tuple(range(n))])
thing = bpy.data.objects.new('core', core)
core.materials.append(CLOTH)
scene.collection.objects.link(thing)


def line_of(name, inward, z, radius, mat):
    """A thin raised cord round the table."""
    ring = [(inward + radius * math.cos(a), z + radius * math.sin(a)) for a in np.linspace(math.pi, 0, 9)]
    return sweep(name, ring, mat)


line_of('piping', RIM - 0.0075, 0.0125, 0.0024, LEATHER)
# The thin betting line woven into the cloth.
line_of('line', b1 + 0.105, 0.0040, 0.0011, plain('woven line', (0.30, 0.23, 0.30), 0.85))


def stitches(inward, z, pitch=0.0068, length=0.0043, radius=0.00062):
    """A row of thread along the inside of the rim."""
    verts, faces = [], []
    count = int(TOTAL / pitch)
    for k in range(count):
        s = k * pitch
        i = int(s / TOTAL * n) % n
        p, q = POINTS[i], NORMALS[i]
        t = np.array([-q[1], q[0]])
        centre = np.array([p[0] - q[0] * inward, p[1] - q[1] * inward])
        base = len(verts)
        for j in range(5):
            f = j / 4 - 0.5
            lift = math.cos(f * math.pi) * 0.0005
            for a in range(6):
                angle = a * math.pi / 3
                r = radius * (0.55 if j in (0, 4) else 1)
                c = centre + t * f * length + q * r * math.cos(angle)
                verts.append((c[0], c[1], z + lift + r * math.sin(angle)))
        for j in range(4):
            for a in range(6):
                faces.append((base + j * 6 + a, base + j * 6 + (a + 1) % 6, base + (j + 1) * 6 + (a + 1) % 6, base + (j + 1) * 6 + a))
    mesh = bpy.data.meshes.new('stitches')
    mesh.from_pydata(verts, [], faces)
    mesh.shade_smooth()
    mesh.materials.append(THREAD)
    scene.collection.objects.link(bpy.data.objects.new('stitches', mesh))


profile = cushion()
near = min(profile, key=lambda each: abs(each[0] - (RIM - 0.0165)))
stitches(near[0], near[1] + 0.0002)


# ---------------------------------------------------------------- light
def aim(thing, target):
    from mathutils import Vector
    thing.rotation_euler = (Vector(target) - thing.location).to_track_quat('-Z', 'Y').to_euler()


def lamp(name, kind, location, target, power, colour, size=0.3, spread=None):
    light = bpy.data.lights.new(name, kind)
    light.energy = power
    light.color = colour
    if kind == 'AREA':
        light.shape = 'DISK'
        light.size = size
        if spread:
            light.spread = math.radians(spread)
    thing = bpy.data.objects.new(name, light)
    thing.location = location
    scene.collection.objects.link(thing)
    aim(thing, target)
    return thing


def above_from(target, elevation, azimuth, distance):
    """A camera position given as a height angle, a compass angle and a distance from what it looks at."""
    e, a = math.radians(elevation), math.radians(azimuth)
    return (target[0] + distance * math.cos(e) * math.cos(a), target[1] + distance * math.cos(e) * math.sin(a), target[2] + distance * math.sin(e))


VIEWS = {
    # name: camera position, what it looks at, lens in mm, lamp position, lamp power
    'phone': (above_from((-0.93, -0.03, 0), 56, 235, 1.30), (-0.93, -0.03, 0.00), 60, (-0.95, -0.13, 0.44), 4.6),
    # The same table and lamp from the same side, with more darkness on the left for the words.
    'desktop': (above_from((-0.98, -0.03, 0), 56, 235, 1.42), (-0.98, -0.03, 0.00), 60, (-0.95, -0.13, 0.44), 4.6),
}
position, target, lens, above, power = VIEWS[camera]
lamp('pendant', 'AREA', above, (above[0], above[1], 0), power, (1.0, 0.71, 0.45), size=0.13, spread=100)
# A breath of plum from the dark side, so the rim keeps its shape where the lamp can't reach.
lamp('room', 'AREA', (-2.6, 1.6, 1.4), (-0.8, 0, 0), 2.2, (0.55, 0.38, 0.95), size=1.6)

world = bpy.data.worlds.new('dark')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0, 0, 0, 1)

view = bpy.data.cameras.new('camera')
view.lens = lens
view.sensor_width = 36
view.sensor_fit = 'HORIZONTAL'
view.dof.use_dof = True
view.dof.aperture_fstop = 3.2
eye = bpy.data.objects.new('camera', view)
eye.location = position
scene.collection.objects.link(eye)
aim(eye, target)
from mathutils import Vector
view.dof.focus_distance = (Vector(target) - eye.location).length * 0.97
scene.camera = eye

# ---------------------------------------------------------------- render
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = samples
scene.cycles.use_denoising = True
scene.cycles.denoiser = 'OPENIMAGEDENOISE'
scene.cycles.max_bounces = 6
scene.cycles.sample_clamp_indirect = 4
scene.render.resolution_x, scene.render.resolution_y = width, height
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'OPEN_EXR'
scene.render.image_settings.color_depth = '32'
scene.view_settings.view_transform = 'Raw'
scene.render.filepath = out
bpy.ops.render.render(write_still=True)
