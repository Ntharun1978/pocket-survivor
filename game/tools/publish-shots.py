#!/usr/bin/env python3
"""Copies a capture set from tools/screenshots.mjs into docs/screenshots as JPEGs, and joins the
thunderclap frames into one strip. Usage: publish-shots.py <captureDir> <docs/screenshots/NAME>"""
import glob, os, sys
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
for p in sorted(glob.glob(os.path.join(src, '[0-9]*.png'))):
    Image.open(p).convert('RGB').save(os.path.join(dst, os.path.basename(p)[:-4] + '.jpg'), quality=90)
seq = sorted(glob.glob(os.path.join(src, 'seq-thunderclap-*.png')))
if seq:
    ims = [Image.open(p).convert('RGB') for p in seq]
    ims = [im.resize((im.width // 2, im.height // 2), Image.LANCZOS) for im in ims]
    strip = Image.new('RGB', (sum(i.width for i in ims) + 6 * (len(ims) - 1), ims[0].height), (0, 0, 0))
    x = 0
    for im in ims:
        strip.paste(im, (x, 0))
        x += im.width + 6
    strip.save(os.path.join(dst, 'sequence-thunderclap.jpg'), quality=90)
print(dst, len(os.listdir(dst)), 'files')
