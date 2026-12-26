# Each shot puts its people in place and says where the camera is: position, target, lens, focus distance, f-stop.
def hero_people():
    sit('dealer', cast.dealer()); sit('far_right', cast.man_blazer(look=-22)); sit('far_left', cast.woman_blazer(look=20))
    deck(.080, .33, 8); card(-.17, .20, 14)
    for s in ('far_right', 'far_left'): place_setting(s)
def hero_wide(): hero_people(); hand_of(-.30, -.36, 176); return (-.55, -1.70, 1.38), (-.795, .9, 1.366), 26, 2.6, 2.8
def hero_tall(): hero_people(); hand_of(.02, -.34, 176); return (0, -1.75, 1.38), (0, .9, 1.263), 37.97, 2.65, 2.8
def club():
    sit('dealer', cast.dealer(look=-14)); sit('far_left', cast.woman_blazer(look=10)); sit('far_right', cast.man_blazer(look=-30)); sit('right_far', cast.older_man(look=20), .05)
    sit('left_far', cast.man_shirt(look=-6, nod=10), .05); sit('near_right', cast.woman_top(look=18)); sit('right_near', cast.man_blazer(look=24, weight=.42, age=.55), .05)
    deck(.080, .33, 8); card(-.17, .20, 14)
    for s in ('far_right', 'far_left', 'right_far', 'left_far', 'near_right', 'right_near'): place_setting(s)
    return (-1.80, -3.05, 2.06), (.10, .10, .90), 41, 3.6, 2.8
def seat_fee():
    sit('dealer', cast.dealer(look=-4, nod=-3)); deck(.080, .33, 8); card(-.17, .20, 14); hand_of(-.02, -.02, 184); chips(.17, .02, 6, green_chip); chips(.215, .035, 4, brass_chip)
    clock(.62, 1.86, 1.52, .20)
    return (.16, -.86, 1.32), (.10, 1.0, 1.10), 41, 1.9, 2.8
def clock(x, y, z, r):
    """A plain wall clock on a slatted pillar, with 45 minutes marked in brass."""
    boxes('pillar', [(x - .42, x + .42, y + .05, y + .30, 0, Z1)], dark); boxes('pillar slats', [(a, a + .058, y + .012, y + .05, 0, Z1) for a in np.arange(x - .42, x + .37, .0935)], walnut)
    def ring(r0, r1, a0, a1, d, m, n=90):
        v, f = [], []
        for i in range(n + 1):
            a = a0 + (a1 - a0) * i / n; v += [(x + q * math.sin(a), y - e, z + q * math.cos(a)) for q, e in ((r0, 0), (r0, d), (r1, d), (r1, 0))]
        for i in range(n): f += [(4 * i + j, 4 * i + 4 + j, 4 * i + 5 + j, 4 * i + 1 + j) for j in range(3)]
        link('ring', v, f, m)
    ring(0, r, 0, 2 * math.pi, .012, mat('face', (.012, .020, .015), .5)); ring(r - .006, r + .006, 0, 2 * math.pi, .022, metal)
    ring(r * .74, r * .84, 0, 1.5 * math.pi, .017, glow('minutes', P['tube'], 1.6))
    for k in range(12): ring(r * .90, r * .955, math.pi * k / 6 - .012, math.pi * k / 6 + .012, .015, metal, 2)
    for a, length in ((0, .62), (1.5 * math.pi, .62)): link('hand', [(x + length * r * math.sin(a) * t + s * .004 * math.cos(a), y - .024, z + length * r * math.cos(a) * t - s * .004 * math.sin(a)) for t in (0, 1) for s in (-1, 1)], [(0, 1, 3, 2)], metal)
    soft((x, y - .9, 2.75), (x, y, z), 9, P['light'], .5, .1, 90)
def visit():
    """The front desk: the logo on the wall, and a host who greets a guest."""
    global Z1; Z1 = 2.9; lacquer = noisy(mat('lacquer', (.0060, .0275, .0175), .62, Specular_IOR_Level=.25), 7, .52, .76, bump=.25, distance=.004)
    boxes('floor', [(-4, 4, -5, 2.2, -.1, 0)], floor); boxes('ceiling', [(-4, 4, -5, 2.2, Z1, Z1 + .1)], ceiling); boxes('wall', [(-1.02, 1.02, 1.30, 1.42, 0, Z1)], lacquer); boxes('sides', [(-4, -1.02, 1.36, 1.46, 0, Z1), (1.02, 4, 1.36, 1.46, 0, Z1)], dark)
    boxes('slats', [(x, x + .062, 1.31, 1.36, 0, Z1) for x in np.concatenate([np.arange(-3.9, -1.10, .115), np.arange(1.06, 3.9, .115)])], walnut); boxes('edges', [(-1.035, -1.02, 1.285, 1.36, 0, Z1), (1.02, 1.035, 1.285, 1.36, 0, Z1)], metal)
    boxes('desk', [(-1.25, 1.25, -.02, .42, .06, 1.02)], walnut); boxes('desk top', [(-1.29, 1.29, -.06, .46, 1.02, 1.055)], mat('stone', (.010, .013, .011), .16, Coat_Weight=.5, Coat_Roughness=.05), .004); boxes('desk line', [(-1.255, 1.255, -.026, -.018, .955, .965)], metal); boxes('kick', [(-1.2, 1.2, .02, .38, 0, .06)], metal)
    boxes('desk ribs', [(x, x + .05, -.036, -.02, .07, .945) for x in np.arange(-1.24, 1.22, .082)], walnut)
    book = boxes('book', [(-.62, -.28, .06, .30, 1.0555, 1.0745)], cream, .003); boxes('pen', [(-.24, -.10, .16, .168, 1.0555, 1.0635)], metal, .002)
    lathe('lamp foot', [(0, 1.0555), (.075, 1.0555), (.075, 1.068), (.010, 1.075), (.010, 1.33), (0, 1.33)], metal, 40, (.80, .20)); lathe('lamp shade', [(.085, 1.30), (.118, 1.30), (.082, 1.45), (.050, 1.45)], glow('shade', P['tube'], 2.6), 40, (.80, .20))
    bulb = bpy.data.lights.new('bulb', 'POINT'); bulb.energy = 7; bulb.color = P['light']; bulb.shadow_soft_size = .05; o = bpy.data.objects.new('bulb', bulb); o.location = (.80, .20, 1.27); scene.collection.objects.link(o)
    from logo import LOGOS
    size, cx, cz = .78, 0, 2.335; to = lambda q, y: (cx + (q[0] - 64) / 128 * size, y, cz + (64 - q[1]) / 128 * size); halo = glow('halo', P['tube'], 9.0)
    for part in LOGOS['spade']():
        for y, m, k in ((1.245, metal, 1), (1.285, halo, .55)):
            c = bpy.data.curves.new('rod', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = part[1] / 128 * size / 2 * k * 1.15; c.bevel_resolution = 5; c.resolution_u = 32; c.use_fill_caps = True; segs = part[2]; sp = c.splines.new('BEZIER'); sp.bezier_points.add(len(segs)); pts = [segs[0][0]] + [g[3] for g in segs]
            for i, q in enumerate(pts):
                b = sp.bezier_points[i]; b.co = to(q, y); b.handle_left_type = b.handle_right_type = 'FREE'; b.handle_left = to(segs[i - 1][2], y) if i else to(q, y); b.handle_right = to(segs[i][1], y) if i < len(segs) else to(q, y)
            c.materials.append(m); scene.collection.objects.link(bpy.data.objects.new('rod', c))
    soft((0, -.9, 2.82), (0, .7, 1.2), 40, P['light'], 1.8, .3, 120); soft((-2.6, -2.2, 2.5), (0, .5, 1.2), 40, P['light'], 1.0, 1.0, 90); soft((0, .9, 2.86), (0, 1.3, 1.6), 10, P['light'], 1.7, .08, 120)
    SEATS['host'] = (.02, .78, 0); sit('host', cast.host()); SEATS['guest'] = (-.52, -.95, 164); sit('guest', cast.guest())
    return (.14, -3.10, 1.54), (.03, .6, 1.50), 54, 3.75, 2.8
SHOTS = dict(hero_wide=hero_wide, hero_tall=hero_tall, club=club, seat_fee=seat_fee, visit=visit)
