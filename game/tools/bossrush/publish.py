#!/usr/bin/env python3
"""Turns raw captures into docs/screenshots/v3.
  1. for n in 1..10: node tools/bossrush/shots.mjs n <raw>/sheets/lNN.png --cols 9 --tile 220 --raw <raw>/lNN --dsf 2
  2. node tools/bossrush/screens.mjs <raw>/screens --dsf 2   (and <raw>/small 360 640)
  3. python3 tools/bossrush/publish.py <raw>
Platform of every picture: headless Chromium on the cloud machine, dev bundle (never Android)."""
import glob, os, sys
from PIL import Image, ImageDraw, ImageFont
raw = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))
dst = os.path.normpath(os.path.join(here, '../../../docs/screenshots/v3'))
os.makedirs(dst, exist_ok=True)
# ward: name, attack shown per phase (attack, seconds), signature attack
W = {
    1: ('mossjaw', [('tongue', 0.55)], ('hop', 1.05)),
    2: ('abbess', [('drip', 1.05)], ('kindle', 1.7)),
    3: ('sexton', [('sow', 1.05), ('rise', 0.55)], ('toll', 1.05)),
    4: ('prior', [('sweep', 0.55), ('javelin', 1.05)], ('bash', 0.55)),
    5: ('veyra', [('panes', 0.55), ('kaleido', 0.55)], ('prism', 0.55)),
    6: ('grist', [('groove', 0.55), ('split', 1.05)], ('lever', 1.05)),
    7: ('canticle', [('canticle', 1.05), ('held', 1.05), ('march', 1.05)], ('reprise', 1.05)),
    8: ('sorrel', [('creep', 1.05), ('wheel', 1.05), ('overgrow', 1.05)], ('bloom', 1.05)),
    9: ('wyrd', [('slam', 1.7), ('quake', 1.7), ('together', 1.7)], ('thread', 1.05)),
    10: ('umbra', [('mirror', 0.55), ('grasp', 1.05), ('doors', 1.05), ('lightsout', 1.05)], ('beam', 0.55)),
}
def find(d, part):
    hits = sorted(glob.glob(os.path.join(raw, f'l{d:02d}', f'*{part}*.png')))
    if not hits: raise SystemExit(f'ward {d}: no frame for {part}')
    return hits[-1]
def save(src, name):
    im = Image.open(src).convert('RGB')
    im.save(os.path.join(dst, name + '.jpg'), quality=82, optimize=True)
    return im
font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 20) if os.path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf') else ImageFont.load_default()
side = []
rows = []
for n, (name, phases, sig) in W.items():
    base = f'{n:02d}-{name}'
    ent = [p for p in sorted(glob.glob(os.path.join(raw, f'l{n:02d}', '*entrance*.png')))]
    save(ent[-1], f'{base}-1-entrance')
    links = [f'[entrance]({base}-1-entrance.jpg)']
    for k, (a, t) in enumerate(phases, 1):
        f = f'{base}-2-phase{k}-{a}'
        im = save(find(n, f'_{a}_{t}s'), f)
        if k == 1: side.append((name, im))
        links.append(f'[phase {k}]({f}.jpg)')
    f = f'{base}-3-signature-{sig[0]}'
    save(find(n, f'_{sig[0]}_{sig[1]}s'), f)
    links.append(f'[signature]({f}.jpg)')
    save(find(n, 'defeat_1.2s'), f'{base}-4-defeat')
    links.append(f'[defeat]({base}-4-defeat.jpg)')
    sh = os.path.join(raw, 'sheets', f'l{n:02d}.png')
    if os.path.exists(sh):
        save(sh, f'{base}-sheet')
        links.append(f'[every attack]({base}-sheet.jpg)')
    rows.append(f'| {n} | {" · ".join(links)} |')
def grid(ims, cols, w, out):
    h = int(w * ims[0][1].height / ims[0][1].width)
    r = -(-len(ims) // cols)
    g = Image.new('RGB', (cols * (w + 8), r * (h + 34)), (17, 17, 17))
    d = ImageDraw.Draw(g)
    for i, (label, im) in enumerate(ims):
        x, y = (i % cols) * (w + 8), (i // cols) * (h + 34)
        d.text((x + 6, y + 5), label, fill=(230, 220, 200), font=font)
        g.paste(im.resize((w, h), Image.LANCZOS), (x, y + 30))
    g.save(os.path.join(dst, out), quality=85, optimize=True)
grid([(f'{i + 1} {n}', im) for i, (n, im) in enumerate(side)], 5, 400, 'ten-bosses-side-by-side.jpg')
for sub, pre in (('screens', 'screen'), ('small', 'small')):
    ps = sorted(glob.glob(os.path.join(raw, sub, '*.png')))
    if sub == 'screens':
        for p in ps: save(p, 'screen-' + os.path.basename(p)[:-4])
    if ps: grid([(os.path.basename(p)[:-4], Image.open(p).convert('RGB')) for p in ps], 5, 360, f'{sub}-all.jpg')
print('\n'.join(rows))
print(dst, len(os.listdir(dst)), 'files', sum(os.path.getsize(os.path.join(dst, f)) for f in os.listdir(dst) if f.endswith('.jpg')) // 1024, 'kB')
