#!/usr/bin/env python3
"""Publishes the v2 screenshot set: PNG captures become JPEGs, a frame sequence becomes one strip,
and Mode 1 / Mode 2 pairs are placed side by side.
Usage: v2-publish.py <docs/screenshots/v2> [--seq DIR] [--mode1 DIR]"""
import glob, os, sys
from PIL import Image, ImageDraw, ImageFont
dst = sys.argv[1]
arg = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
for p in sorted(glob.glob(os.path.join(dst, '*.png'))):
    Image.open(p).convert('RGB').save(p[:-4] + '.jpg', quality=88)
    os.remove(p)
seq = arg('--seq')
if seq:
    ims = [Image.open(p).convert('RGB') for p in sorted(glob.glob(os.path.join(seq, 'seq-thawburst-*.png')))]
    if ims:
        strip = Image.new('RGB', (sum(i.width for i in ims) + 6 * (len(ims) - 1), ims[0].height), (0, 0, 0))
        x = 0
        for im in ims:
            strip.paste(im, (x, 0))
            x += im.width + 6
        strip.save(os.path.join(dst, 'sequence-thawburst-release.jpg'), quality=88)
m1 = arg('--mode1')
if m1:
    pairs = [('night-020s', '04-early-combat', 'early-combat'), ('night-330s', '26-late-combat', 'late-combat'), ('boss-2-eclipse', '30-winter-coil-phase2-lunge', 'final-boss'), ('results', '35-results-victory', 'results')]
    try:
        font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 30)
    except OSError:
        font = ImageFont.load_default()
    for a, b, name in pairs:
        pa, pb = os.path.join(m1, a + '.png'), os.path.join(dst, b + '.jpg')
        if not (os.path.exists(pa) and os.path.exists(pb)):
            print('missing pair', name)
            continue
        ia, ib = Image.open(pa).convert('RGB'), Image.open(pb).convert('RGB')
        h = min(ia.height, ib.height)
        ia = ia.resize((round(ia.width * h / ia.height), h), Image.LANCZOS)
        ib = ib.resize((round(ib.width * h / ib.height), h), Image.LANCZOS)
        band = 54
        sheet = Image.new('RGB', (ia.width + ib.width + 10, h + band), (12, 14, 24))
        sheet.paste(ia, (0, band))
        sheet.paste(ib, (ia.width + 10, band))
        d = ImageDraw.Draw(sheet)
        d.text((16, 10), 'Mode 1: the Gloamfen', fill=(255, 217, 138), font=font)
        d.text((ia.width + 26, 10), 'Mode 2: the Rimepass', fill=(191, 243, 255), font=font)
        sheet.save(os.path.join(dst, 'side-by-side-' + name + '.jpg'), quality=88)
print(dst, len(os.listdir(dst)), 'files')
