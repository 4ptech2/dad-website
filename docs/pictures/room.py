"""An original render of six tables from above, each under its own lamp. A concept, not a plan of the room.

Used as: python room.py <out.exr> <width> <height> <samples> <view name>
The table itself comes from table.py.
"""
import sys
from pathlib import Path

model = Path(__file__).with_name('table.py').read_text()
exec(model[: model.index('# ---------------------------------------------------------------- light')])
lights = model[model.index('def aim(') : model.index('def above_from(')]
exec(lights)
exec(model[model.index('def above_from(') : model.index('VIEWS = {')])

# One table becomes a group that can be placed as often as needed.
group = bpy.data.collections.new('table')
for thing in list(scene.collection.objects):
    scene.collection.objects.unlink(thing)
    group.objects.link(thing)

VIEWS = {
    # name: (columns, rows), spacing in metres, camera height angle, compass angle, distance, lens, what it looks at
    'wide': ((3, 2), (3.4, 2.7), 38, 240, 14.2, 42, (-0.10, -0.42)),
    'phone': ((2, 3), (3.3, 2.5), 44, 235, 12.6, 50, (0.05, 0.15)),
}
(columns, rows), (dx, dy), elevation, azimuth, distance, lens, middle = VIEWS[camera]
TOP = 0.76  # how high the tables stand

for i in range(columns):
    for j in range(rows):
        x, y = (i - (columns - 1) / 2) * dx, (j - (rows - 1) / 2) * dy
        place = bpy.data.objects.new(f'table {i} {j}', None)
        place.instance_type = 'COLLECTION'
        place.instance_collection = group
        place.location = (x, y, TOP)
        scene.collection.objects.link(place)
        lamp(f'pendant {i} {j}', 'AREA', (x, y, TOP + 0.95), (x, y, 0), 34, (1.0, 0.71, 0.45), size=0.45, spread=122)


def carpet():
    m, nodes, links, bsdf = material('carpet')
    where = add(nodes, 'ShaderNodeTexCoord')
    pile = add(nodes, 'ShaderNodeTexNoise', Scale=90.0, Detail=5.0, Roughness=0.7)
    broad = add(nodes, 'ShaderNodeTexNoise', Scale=1.3, Detail=3.0)
    links.new(where.outputs['Object'], pile.inputs['Vector'])
    links.new(where.outputs['Object'], broad.inputs['Vector'])
    colour = ramp(nodes, [(0.30, (0.030, 0.0165, 0.050)), (0.70, (0.055, 0.0290, 0.088))])
    links.new(pile.outputs['Fac'], colour.inputs['Fac'])
    links.new(colour.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.95
    bsdf.inputs['Specular IOR Level'].default_value = 0.1
    bump = add(nodes, 'ShaderNodeBump', Strength=0.5, Distance=0.004)
    links.new(pile.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m


floor = bpy.data.meshes.new('floor')
floor.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)])
floor.materials.append(carpet())
scene.collection.objects.link(bpy.data.objects.new('floor', floor))

# What the tables stand on.
import bmesh
stem = bpy.data.meshes.new('stem')
b = bmesh.new()
bmesh.ops.create_cone(b, cap_ends=True, segments=48, radius1=0.30, radius2=0.16, depth=0.66)
b.to_mesh(stem)
stem.materials.append(SHADOW)
for side in (-0.55, 0.55):
    leg = bpy.data.objects.new('leg', stem)
    leg.location = (side, 0, -0.43)
    group.objects.link(leg)

world = bpy.data.worlds.new('dark')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0, 0, 0, 1)

target = (*middle, TOP)
view = bpy.data.cameras.new('camera')
view.lens = lens
view.sensor_width = 36
view.sensor_fit = 'HORIZONTAL'
eye = bpy.data.objects.new('camera', view)
eye.location = above_from(target, elevation, azimuth, distance)
scene.collection.objects.link(eye)
aim(eye, target)
scene.camera = eye
exec(model[model.index('# ---------------------------------------------------------------- render'):])
