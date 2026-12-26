"""The concept room with people in outline. club.py <shot> <out, without .png> <width> <height> <samples> [exposure]"""
import math, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
shot, out, W, H, samples = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]); exposure = float(sys.argv[6]) if len(sys.argv) > 6 else 1.12
source = open(HERE + '/lounge.py').read(); cut = '# ------------------------------------------------------------------ camera and render'
sys.argv = ['lounge.py', out, str(W), str(H), str(samples), 'wide', 'green', 'm']
SPACED = shot.startswith('hero')                                                             # neighbours sit a little closer to the dealer in the first picture
LAMP = dict(hero_wide=dict(low=1.57, high=1.95, pitch=.108, cx=-.25), hero_tall=dict(low=1.57, high=1.93, pitch=.084)).get(shot, dict(low=1.62, high=2.50, pitch=.165))
source = source.split(cut)[0]
if shot == 'visit': source = source.split('# ------------------------------------------------------------------ the table: a rounded oval, swept')[0] + 'def soft(' + source.split('def soft(')[1].split('soft((-2.6')[0]      # another room: only the materials and the light
LAMP.setdefault('cx', 0)
source = source.replace("\nseats(0, 0)\n", "\nseats(0, 0, skip=(5, 6))\n").replace("\nlamp(0, 0, shape=mark)\n", "\nlamp(cy=0, shape=mark, **LAMP)\n")
started = time.time(); exec(compile(source, 'lounge.py', 'exec'))
import numpy as np
from PIL import Image
from scipy import ndimage as nd
import cast, dress as D, lines as L

# ------------------------------------------------------------------ who sits where: the seats of lounge.py, and the dealer's place
SEATS = dict(near_left=(-.86, -1.02, 180), near=(0, -1.06, 180), near_right=(.86, -1.02, 180), right_near=(1.60, -.40, -110), right_far=(1.60, .40, -70), far_right=(.78 if SPACED else .86, 1.02, -4), far_left=(-.78 if SPACED else -.86, 1.02, 4), left_far=(-1.60, .40, 70), left_near=(-1.60, -.40, 110), dealer=(0, 1.00, 0))
people = {}
def sit(seat, person, closer=0.0, turn=0.0):
    x, y, a = SEATS[seat]; r = math.radians(a); i = len(people) + 1; people[i] = person
    L.add_person(scene, person, i, (x + math.sin(r) * closer, y - math.cos(r) * closer, 0), a + turn)
if shot != 'visit':
    for seat in ('far_right', 'far_left'): place_chair(*SEATS[seat][:2], SEATS[seat][2] * 1.6)
    place_chair(0, 1.06, 0)

# ------------------------------------------------------------------ cards and a few chips. No marks on either.
cream = mat('cream', (.62, .53, .40), .55); back_side = mat('card back', (.030, .075, .052), .45); green_chip = mat('chip a', (.020, .070, .040), .42); brass_chip = mat('chip b', (.50, .33, .13), .38); dark_chip = mat('chip c', (.040, .022, .016), .42)
CLOTH = .7645
def card(x, y, turn=0.0, z=0.0, tilt=0.0):
    a = boxes('card', [(-.0315, .0315, -.044, .044, 0, .0009)], cream, .0004); b = boxes('card face', [(-.0285, .0285, -.041, .041, .0009, .00115)], back_side)
    for t in (a, b): t.location = (x, y, CLOTH + z); t.rotation_euler = (math.radians(tilt), 0, math.radians(turn))
def hand_of(x, y, turn): card(x, y, turn + 7); c = math.cos(math.radians(turn)); s = math.sin(math.radians(turn)); card(x + .030 * c, y + .030 * s, turn - 8, .0013)
def chips(x, y, n, material, wobble=.0012):
    for k in range(n):
        dx, dy = rng.normal(0, wobble, 2); lathe('chip', [(0, 0), (.0190, 0), (.0197, .0006), (.0197, .0027), (.0190, .0033), (0, .0033)], material, 28, (x + dx, y + dy)).location.z = CLOTH + k * .00335
        lathe('chip mark', [(.0128, .00332), (.0133, .00350), (.0138, .00332)], cream, 28, (x + dx, y + dy)).location.z = CLOTH + k * .00335
def at(seat, ahead, across=0.0):
    x, y, a = SEATS[seat]; r = math.radians(a); return x + math.sin(r) * ahead + math.cos(r) * across, y - math.cos(r) * ahead + math.sin(r) * across
def place_setting(seat, ahead=.70, stacks=((.12, .02, 7, 0), (.165, .035, 5, 1))):
    x, y = at(seat, ahead); hand_of(x, y, SEATS[seat][2])
    for across, more, n, k in stacks: cx, cy = at(seat, ahead + more, across); chips(cx, cy, n, (green_chip, brass_chip, dark_chip)[k])
def deck(x, y, turn=0.0): d = boxes('deck', [(-.0315, .0315, -.044, .044, 0, .0135)], cream, .0006); e = boxes('deck top', [(-.0285, .0285, -.041, .041, .0135, .0138)], back_side); [setattr(t, 'location', (x, y, CLOTH)) or setattr(t, 'rotation_euler', (0, 0, math.radians(turn))) for t in (d, e)]

exec(open(HERE + '/shots.py').read())
pos, target, lens, focus, stop = SHOTS[shot]()

# ------------------------------------------------------------------ the room, with the people as plain grey shapes so that light falls on them
grey = mat('person', (.30, .30, .30), .9, Specular_IOR_Level=.12); flat = [o for o in scene.objects if o.type == 'MESH' and o.pass_index >= 8]
for o in flat: o.data.materials.clear(); o.data.materials.append(grey)
t = grey.node_tree; lp, mx = t.nodes.new('ShaderNodeLightPath'), t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (.30, .30, .30, 1); mx.inputs[7].default_value = (.012, .034, .021, 1)      # mirrors show them dark, like their drawing
t.links.new(lp.outputs['Is Glossy Ray'], mx.inputs[0]); t.links.new(mx.outputs[2], next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
cam = bpy.data.cameras.new('camera'); cam.lens = lens; cam.sensor_width = cam.sensor_height = 36; cam.sensor_fit = 'HORIZONTAL' if W >= H else 'VERTICAL'
cam.dof.use_dof = True; cam.dof.focus_distance = focus; cam.dof.aperture_fstop = stop
eye = bpy.data.objects.new('camera', cam); eye.location = pos; eye.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); scene.collection.objects.link(eye); scene.camera = eye
world = bpy.data.worlds.new('dark'); scene.world = world; world.use_nodes = True; world.node_tree.nodes['Background'].inputs['Color'].default_value = (.0035, .0028, .0024, 1)
scene.render.engine = 'CYCLES'; c = scene.cycles; c.device = 'CPU'; c.samples = samples; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'
c.max_bounces = 7; c.diffuse_bounces = 4; c.glossy_bounces = 4; c.sample_clamp_indirect = 4.0; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.caustics_reflective = c.caustics_refractive = False
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = W, H, 100
scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Medium High Contrast'; scene.view_settings.exposure = exposure
scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_depth = '16'; scene.render.filepath = out + '.room.png'
print('built', round(time.time() - started, 1)); os.environ.get('LINES_ONLY') or bpy.ops.render.render(write_still=True); print('room', round(time.time() - started, 1))
S = 3 if W * H < 3e6 else 2; tmp = os.path.dirname(os.path.abspath(out)); os.makedirs(f'{out}.d', exist_ok=True)
P = L.passes(scene, W, H, S, f'{out}.d'); print('passes', round(time.time() - started, 1))
full, wide, thin = dict(hero_wide=(1600, 2.7, 1.6), hero_tall=(800, 3.0, 1.7), club=(1200, 3.0, 1.7), seat_fee=(800, 3.2, 1.8), visit=(800, 3.0, 1.7))[shot]; k = W / full; d = L.draw(P, people, S, wide=max(1.4, wide * k), thin=max(1.0, thin * k)); os.rmdir(f'{out}.d')
np.savez_compressed(out + '.lines.npz', **{n: (v.astype(np.float16) if v.dtype.kind == 'f' else v.astype(np.int16)) for n, v in d.items()}); print('done', round(time.time() - started, 1))
