"""Lays the outlines over the room. compose.py <base> <out.png>"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
TINTS = {
    'soft':  {1: (60, 48, 32), 2: (22, 20, 15), 3: (66, 63, 49), 4: (13, 30, 21), 5: (76, 72, 56), 6: (12, 15, 12), 7: (34, 30, 24), 8: (43, 38, 30), 9: (17, 21, 17), 10: (60, 48, 32), 11: (80, 70, 52)},
    'glass': {1: (30, 27, 20), 2: (17, 15, 11), 3: (42, 39, 29), 4: (9, 31, 20), 5: (49, 46, 34), 6: (9, 11, 8), 7: (22, 23, 18), 8: (28, 29, 22), 9: (14, 16, 12), 10: (30, 27, 20), 11: (60, 52, 38)},
    'green': {1: (23, 45, 30), 2: (10, 21, 13), 3: (32, 58, 39), 4: (9, 29, 17), 5: (39, 66, 46), 6: (7, 15, 10), 7: (15, 33, 21), 8: (21, 42, 28), 9: (11, 25, 16), 10: (23, 45, 30), 11: (60, 52, 38)},
    'bronze': {1: (66, 51, 31), 2: (22, 18, 12), 3: (45, 42, 31), 4: (9, 31, 20), 5: (53, 49, 36), 6: (9, 11, 8), 7: (24, 28, 21), 8: (31, 35, 26), 9: (15, 18, 13), 10: (66, 51, 31), 11: (60, 52, 38)},
    'deep':  {1: (21, 21, 16), 2: (12, 11, 8), 3: (27, 27, 20), 4: (8, 22, 15), 5: (31, 31, 23), 6: (7, 9, 7), 7: (15, 18, 14), 8: (19, 23, 18), 9: (11, 13, 10), 10: (21, 21, 16), 11: (48, 42, 30)},
}
TINT = TINTS['green']
def compose(base, solid=1.0, brass=(238, 199, 131), tint_name=None):
    TINT = TINTS[tint_name or 'green']
    im = np.asarray(Image.open(base + '.room.png').convert('RGB')).astype(np.float32); d = np.load(base + '.lines.npz'); f = {k: d[k].astype(np.float32) for k in ('outer', 'inner', 'cover', 'depth')}; fill = d['fill']; H, W = fill.shape
    on = (d['who'] > 0).astype(np.float32); lum = im @ np.array([.30, .59, .11], np.float32); s = 24 * max(W, H) / 1600                 # light on the shape, without its small details
    shade = nd.gaussian_filter(lum * on, s) / np.maximum(nd.gaussian_filter(on, s), 1e-3) / 255
    tint = np.zeros((H, W, 3), np.float32)
    for k, c in TINT.items(): tint[fill == k] = c
    tint = np.where((f['cover'][..., None] > 0) & (tint.sum(-1, keepdims=True) == 0), nd.maximum_filter(tint, (3, 3, 1)), tint)
    body = tint * np.minimum(.42 + 1.05 * shade, 1.05)[..., None]; a = (f['cover'] * solid)[..., None]; im = im * (1 - a) + body * a
    near = np.clip(1.12 - .10 * np.where(f['depth'] > 100, 3, f['depth']), .55, 1)
    bright = np.clip(.84 + .40 * shade, .78, 1.04); a = np.maximum(f['outer'], f['inner'] * .72)[..., None]; line = np.array(brass, np.float32) * (bright * near)[..., None]
    return Image.fromarray((im * (1 - a) + line * a).clip(0, 255).astype(np.uint8))
if __name__ == '__main__': compose(sys.argv[1], tint_name=sys.argv[3] if len(sys.argv) > 3 else None).save(sys.argv[2]); print('composed', sys.argv[2])
