"""The people in the pictures: who they are, what they wear and how they sit or stand."""
from dress import Person
T = .81                                                                                    # the top of the table's edge
def on_chair(p, hips=.575, back=.0, knees=.17, feet=-.40, **body):
    """On a chair at the origin, facing -Y."""
    f = p.f; f.move = [0, back - f.head['upperleg01.L'][1], hips - f.head['upperleg01.L'][2]]; f.body(**body)
    for s, k in (('L', 1), ('R', -1)): f.leg(s, (k * knees, back + feet, .085), pole=(k * .10, -1, .9), toes=(k * .25, -1, 0))
    return f
def rest_hand(f, side, x, y, dx=0, lift=.040, **more):
    """A hand resting on the table, fingers pointing dx to the figure's middle."""
    k = 1 if side == 'L' else -1
    f.arm(side, (k * x, y, T + lift), **(dict(pole=(k * .55, .35, -.75), fingers=(-k * dx, -1, -.10), palm=(k * .05, .06, -1), curl=(16, 24, 14), thumb=(6, 8, 6)) | more))

def dealer(hair='swept', look=6, nod=2, **shape):
    """One hand on the deck, the other sliding a card out."""
    p = Person('dealer', hair, **(dict(gender=1, age=.56, muscle=.5, weight=.42, height=.60) | shape)); f = on_chair(p, lean=9, curl=4, neck=2, nod=nod, look=look)
    f.shoulder('L', up=1, forward=6).shoulder('R', up=1, forward=10)
    rest_hand(f, 'L', .13, -.42, .75, .055, palm=(-.35, .10, -.92), curl=(26, 34, 20), thumb=(8, 10, 6))
    rest_hand(f, 'R', .20, -.55, .10, .045, curl=(8, 14, 8), spread=3, each={2: (4, 10, 6), 3: (8, 12, 8)})
    return p
def man_blazer(look=-18, lean=6, **shape):
    """Easy in the chair, hands folded near his cards."""
    p = Person('blazer', 'short', **(dict(gender=1, age=.64, muscle=.5, weight=.56, height=.55) | shape)); f = on_chair(p, lean=lean, curl=5, neck=2, nod=1, look=look, turn=look * .15)
    rest_hand(f, 'L', .05, -.47, .95, .050, curl=(20, 30, 18)); rest_hand(f, 'R', .10, -.43, .85, .040, curl=(14, 22, 14))
    return p
def woman_blazer(look=16, hair='bob', **shape):
    """Chin on her hand, listening."""
    p = Person('blazer', hair, **(dict(gender=0, age=.58, muscle=.45, weight=.45, height=.58) | shape)); f = on_chair(p, lean=11, curl=5, neck=2, nod=0, look=look, tilt=-5)
    f.arm('L', (.105, -.345, 1.040), pole=(.45, -.35, -1), fingers=(-.52, .16, .80), palm=(-.45, .80, -.25), curl=(44, 68, 40), thumb=(6, 10, 10))
    rest_hand(f, 'R', .06, -.44, .95, .038, curl=(14, 20, 12))
    return p
def man_shirt(look=8, nod=16, **shape):
    """Lifts the corners of his two cards."""
    p = Person('shirt', 'short', sleeves=.18, **(dict(gender=1, age=.54, muscle=.55, weight=.44, height=.52) | shape)); f = on_chair(p, lean=15, curl=7, neck=4, nod=nod, look=look)
    rest_hand(f, 'L', .055, -.47, .55, .060, palm=(-.55, .15, -.80), curl=(18, 26, 16), thumb=(10, 14, 10)); rest_hand(f, 'R', .060, -.46, .60, .055, palm=(.45, .15, -.85), curl=(20, 26, 16), thumb=(10, 14, 10))
    return p
def older_man(look=-10, **shape):
    """Leans back, one hand on the table's edge."""
    p = Person('bandhgala', 'grey', **(dict(gender=1, age=.78, muscle=.45, weight=.62, height=.50) | shape)); f = on_chair(p, back=.05, lean=1, curl=6, neck=3, nod=2, look=look)
    rest_hand(f, 'R', .14, -.42, .35, .042, curl=(12, 20, 12)); f.arm('L', (.20, -.24, .665), pole=(.7, .4, -.4), fingers=(-.45, -.85, -.15), palm=(-.2, -.1, -1), curl=(14, 22, 14), thumb=(6, 8, 6))
    return p
def woman_top(look=-14, hair='long', **shape):
    p = Person('top', hair, **(dict(gender=0, age=.54, muscle=.5, weight=.42, height=.55) | shape)); f = on_chair(p, lean=9, curl=4, neck=2, nod=3, look=look)
    rest_hand(f, 'L', .10, -.45, .80, .036, curl=(12, 20, 12)); rest_hand(f, 'R', .16, -.50, .35, .040, curl=(10, 16, 10))
    return p
def host(hair='short', outfit='bandhgala', gender=1, **shape):
    """Welcomes guests with folded hands."""
    p = Person(outfit, hair, **(dict(gender=gender, age=.60, muscle=.5, weight=.48, height=.60) | shape)); f = p.f; f.body(lean=3, curl=2, neck=2, nod=7)
    y = f.P['upperarm01.L'][1] - .235; z = f.P['upperarm01.L'][2] - .185
    for s, k in (('L', 1), ('R', -1)):
        f.shoulder(s, forward=8); f.arm(s, (k * .034, y, z), pole=(k * 1, .25, -.70), fingers=(0, -.40, .91), palm=(-k, 0, 0), curl=(-9, -15, -11), thumb=(-4, -8, -6))
    return p
def guest(**shape):
    """A new member, seen from behind."""
    p = Person('blazer', 'long', **(dict(gender=0, age=.58, muscle=.45, weight=.45, height=.60) | shape)); f = p.f; f.body(lean=1, curl=2, neck=1, nod=3, look=-10)
    for s, k in (('L', 1), ('R', -1)): f.arm(s, (k * .235, f.P['upperarm01.L'][1] - .06, f.P['upperarm01.L'][2] - .50), pole=(k * .5, 1, 0), fingers=(0, -.12, -1), palm=(-k, 0, 0), curl=(10, 16, 10), thumb=(4, 6, 4))
    return p
