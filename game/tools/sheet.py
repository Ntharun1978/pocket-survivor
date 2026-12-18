#!/usr/bin/env python3
"""Tiles screenshots into one contact sheet for review. Usage: sheet.py out.jpg cols height img..."""
import sys
from PIL import Image
out, cols, h = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
ims = []
for p in sys.argv[4:]:
    im = Image.open(p).convert('RGB')
    ims.append(im.resize((round(im.width * h / im.height), h), Image.LANCZOS))
w = max(i.width for i in ims)
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (w + 6) - 6, rows * (h + 6) - 6), (0, 0, 0))
for k, im in enumerate(ims):
    sheet.paste(im, ((k % cols) * (w + 6), (k // cols) * (h + 6)))
sheet.save(out, quality=88)
