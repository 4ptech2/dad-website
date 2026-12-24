"""Turns a raw render into a picture whose darkness is exactly the page colour.

Used as: python develop.py <in.exr> <out.png> [exposure]
"""
import sys

import bpy
import numpy as np
from PIL import Image

source, out = sys.argv[1], sys.argv[2]
exposure = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0

image = bpy.data.images.load(source)
image.colorspace_settings.name = 'Non-Color'
w, h = image.size
light = np.array(image.pixels[:], dtype=np.float64).reshape(h, w, 4)[::-1, :, :3] * exposure

# A soft shoulder, so the brightest part of the lamplight never burns out.
tone = lambda x: x / (1 + x / 0.9) * (1 + 0.12)
light = tone(light)
light = np.clip(light, 0, None) ** 1.12
plum = np.array([0x21, 0x18, 0x2E]) / 255
linear = np.where(plum <= 0.04045, plum / 12.92, ((plum + 0.055) / 1.055) ** 2.4)
mixed = 1 - (1 - np.clip(light, 0, 1)) * (1 - linear)
srgb = np.where(mixed <= 0.0031308, mixed * 12.92, 1.055 * np.clip(mixed, 0, 1) ** (1 / 2.4) - 0.055)
# Fine grain hides the bands that compression can leave in dark, soft areas. There is none where the
# picture is the page colour, so its edges still can't be seen.
lit = np.clip(light.mean(axis=2, keepdims=True) / 0.02, 0, 1)
srgb = srgb + np.random.default_rng(9).normal(0, 2.0 / 255, (h, w, 1)) * lit
Image.fromarray((np.clip(srgb, 0, 1) * 255 + 0.5).astype(np.uint8)).save(out)
print(out, w, h, 'darkest', (srgb.reshape(-1, 3).min(0) * 255).round(1), 'brightest', (srgb.reshape(-1, 3).max(0) * 255).round(1))
