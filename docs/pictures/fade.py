"""Lets a picture melt into the page on every side. Used as: python fade.py <in.png> <out.png> <sides> <top> <bottom> (parts of the width or height)"""
import sys
import numpy as np
from PIL import Image
source, out, sides, top, bottom = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:6])
picture = np.asarray(Image.open(source).convert('RGB')).astype(float)
height, width, _ = picture.shape
page = np.array([0x21, 0x18, 0x2E], float)
smooth = lambda t: (lambda c: c * c * (3 - 2 * c))(np.clip(t, 0, 1))
x, y = (np.arange(width) + 0.5) / width, (np.arange(height) + 0.5) / height
across = smooth(x / sides) * smooth((1 - x) / sides)
down = smooth(y / top) * smooth((1 - y) / bottom)
keep = (down[:, None] * across[None, :])[..., None]
result = page + (picture - page) * keep
noise = np.random.default_rng(9).uniform(-0.5, 0.5, result.shape)  # no bands in the slow fade
Image.fromarray(np.clip(np.round(result + noise * (keep > 0) * (keep < 1)), 0, 255).astype(np.uint8)).save(out)
