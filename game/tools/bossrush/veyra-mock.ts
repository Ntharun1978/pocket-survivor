// Paints the Veyra review sheet (used by veyra-sheet.mjs in headless Chromium).
import type { SpriteDef } from '../../src/art/atlas';

type Defs = Record<string, SpriteDef>;

function bake(def: SpriteDef, s: number, white = false): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(def.w * s);
  cv.height = Math.ceil(def.h * s);
  const c = cv.getContext('2d')!;
  c.translate(def.ax * cv.width, def.ay * cv.height);
  c.scale(s, s);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  def.draw(c);
  if (white) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#fff';
    c.fillRect(0, 0, cv.width, cv.height);
  }
  return cv;
}

function put(c: CanvasRenderingContext2D, def: SpriteDef, x: number, y: number, s: number, alpha = 1, add = false, rot = 0): void {
  const cv = bake(def, s * 2);
  c.save();
  c.globalAlpha = alpha;
  if (add) c.globalCompositeOperation = 'lighter';
  c.translate(x, y);
  c.rotate(rot);
  c.drawImage(cv, -def.ax * def.w * s, -def.ay * def.h * s, def.w * s, def.h * s);
  c.restore();
}

const DANGER = '#ff4f9a';
const HOT = '#ffd6ec';

function line(c: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, hw: number, p: number): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l = Math.hypot(dx, dy);
  const nx = (-dy / l) * hw;
  const ny = (dx / l) * hw;
  c.beginPath();
  c.moveTo(x1 + nx, y1 + ny);
  c.lineTo(x2 + nx, y2 + ny);
  c.lineTo(x2 - nx, y2 - ny);
  c.lineTo(x1 - nx, y1 - ny);
  c.closePath();
  c.fillStyle = 'rgba(255,79,154,0.14)';
  c.fill();
  c.strokeStyle = p > 0.7 ? HOT : DANGER;
  c.lineWidth = 2.5;
  c.stroke();
}

/** One frame of the hall: camera centred on (cx, cy), `s` px per world unit. */
function hall(c: CanvasRenderingContext2D, d: Defs, ground: HTMLCanvasElement, w: number, h: number, cx: number, cy: number, s: number, opts: { volley?: boolean; prism?: boolean; kaleido?: boolean }): void {
  c.save();
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip();
  c.fillStyle = '#07040f';
  c.fillRect(0, 0, w, h);
  c.translate(w / 2 - cx * s, h * 0.6 - cy * s);
  c.scale(s, s);
  const R = 600;
  // floor
  c.save();
  c.beginPath();
  c.arc(0, 0, R, 0, Math.PI * 2);
  c.clip();
  const pat = c.createPattern(ground, 'repeat')!;
  c.fillStyle = pat;
  c.fillRect(-R, -R, 2 * R, 2 * R);
  // inlays: mirror ring and centre rosette
  c.strokeStyle = 'rgba(200,190,240,0.35)';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(0, 0, 330, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(0, 0, 342, 0, Math.PI * 2);
  c.stroke();
  for (let i = 0; i < 15; i++) {
    const a = -Math.PI / 2 + (i / 15) * Math.PI * 2;
    put(c, d.veyra_point, Math.cos(a) * 330, Math.sin(a) * 330, 1, 0.9);
  }
  for (const [x, y] of [[0, 0], [300, -300], [-300, -300], [300, 300], [-300, 300]]) put(c, d.veyra_light, x, y, 1.6, 0.7, true);
  c.restore();
  // rim wall
  c.lineWidth = 26;
  c.strokeStyle = '#2a2050';
  c.beginPath();
  c.arc(0, 0, R + 13, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 3;
  c.strokeStyle = '#b8afd8';
  c.beginPath();
  c.arc(0, 0, R, 0, Math.PI * 2);
  c.stroke();
  // images on the ring
  const imgs = opts.kaleido ? 5 : 3;
  const ringR = opts.kaleido ? 250 : 330;
  const realSlot = 0;
  const pos: [number, number][] = [];
  for (let i = 0; i < imgs; i++) {
    const a = -Math.PI / 2 + 0.42 + (i / imgs) * Math.PI * 2;
    pos.push([Math.cos(a) * ringR, Math.sin(a) * ringR]);
  }
  const hero: [number, number] = [cx, cy - 20];
  if (opts.volley) for (const [x, y] of pos) line(c, x, y, hero[0] + (hero[0] - x) * 0.6, hero[1] + (hero[1] - y) * 0.6, 18, 0.5);
  if (opts.kaleido) for (let k = 0; k < 3; k++) {
    const [x, y] = pos[(k * 2) % imgs];
    line(c, x, y, -x * 2.3, -y * 2.3, 20, k / 3);
  }
  if (opts.prism) {
    const [vx, vy] = pos[realSlot];
    const pa = -Math.PI / 2 + Math.PI / 4 * 2;
    const px = Math.cos(pa) * R;
    const py = Math.sin(pa) * R;
    line(c, vx, vy, px, py, 22, 0.8);
    line(c, px, py, -420, 420, 22, 0.8);
    c.strokeStyle = '#e8f6ff';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(vx, vy - 60);
    c.lineTo(px, py);
    c.lineTo(-420, 420);
    c.stroke();
  }
  // panes (draw those north of the hero first: y-sorted with the images)
  const ents: { y: number; f: () => void }[] = [];
  for (let k = 0; k < 8; k++) {
    const a = -Math.PI / 2 + (k / 8) * Math.PI * 2;
    const x = Math.cos(a) * (R + 6);
    const y = Math.sin(a) * (R + 6);
    ents.push({ y, f: () => put(c, k === 2 && opts.prism ? d.veyra_pane_lit : d.veyra_pane, x, y, 1.4) });
  }
  pos.forEach(([x, y], i) => {
    ents.push({
      y,
      f: () => {
        const S = 1.25;
        put(c, d.veyra_pool, x, y, S, 1, true);
        if (i === realSlot) put(c, d.veyra_shadow, x, y, S);
        put(c, i === 1 && opts.volley ? d.veyra_throw : opts.kaleido ? d.veyra_raise : d.veyra_a, x, y, S);
        if (i === realSlot) put(c, d.veyra_glint, x + 17 * S, y - 62 * S, 1, 1, true);
      },
    });
  });
  // Wick stand-in
  ents.push({
    y: hero[1],
    f: () => {
      c.fillStyle = 'rgba(0,0,0,0.4)';
      c.beginPath();
      c.ellipse(hero[0], hero[1], 12, 5, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#3c5a8c';
      c.beginPath();
      c.ellipse(hero[0], hero[1] - 14, 10, 14, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffc768';
      c.beginPath();
      c.arc(hero[0] + 10, hero[1] - 14, 4, 0, Math.PI * 2);
      c.fill();
    },
  });
  ents.sort((a, b) => a.y - b.y);
  for (const e of ents) e.f();
  c.restore();
}

export function paintMock(d: Defs, ground: HTMLCanvasElement, _vc: unknown): { width: number; height: number } {
  const W = 1700;
  const H = 1500;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  document.body.appendChild(cv);
  const c = cv.getContext('2d')!;
  c.fillStyle = '#0b0816';
  c.fillRect(0, 0, W, H);
  c.font = '14px sans-serif';
  // gallery
  let x = 20;
  let y = 30;
  let rowH = 0;
  for (const name of Object.keys(d)) {
    const def = d[name];
    const s = name.startsWith('veyra_') && def.h > 100 ? 2 : 2;
    const cw = def.w * s;
    const ch = def.h * s;
    if (x + cw > 820) {
      x = 20;
      y += rowH + 30;
      rowH = 0;
    }
    c.fillStyle = name === 'veyra_glint' || name === 'veyra_light' || name === 'veyra_pool' ? '#1a1430' : '#2a2246';
    c.fillRect(x, y, cw, ch);
    put(c, def, x + def.ax * cw, y + def.ay * ch, s, 1, name === 'veyra_glint' || name === 'veyra_light' || name === 'veyra_pool');
    c.fillStyle = '#ccc';
    c.fillText(name, x, y - 6);
    x += cw + 16;
    rowH = Math.max(rowH, ch);
    if (def.flash && name === 'veyra_a') {
      const wcv = bake(def, 2, true);
      c.drawImage(wcv, x, y, cw, ch);
      c.fillText('flash', x, y - 6);
      x += cw + 16;
    }
  }
  // phone-size frames: 412 x 732 at 1 px per unit
  const frames: [string, number, number, { volley?: boolean; prism?: boolean; kaleido?: boolean }][] = [
    ['phase 1: which is real? (shadow + glint)', 165, 0, {}],
    ['pane volley', 90, 120, { volley: true }],
    ['prism bounce', 60, 80, { prism: true }],
  ];
  let fx = 860;
  let fy = 30;
  for (const [label, hx, hy, o] of frames) {
    c.save();
    c.translate(fx, fy);
    hall(c, d, ground, 412, 700, hx, hy, 1, o);
    c.restore();
    c.fillStyle = '#ddd';
    c.fillText(label, fx, fy - 8);
    fy += 0;
    fx += 0;
    break;
  }
  c.save();
  c.translate(1280, 30);
  hall(c, d, ground, 412, 700, 165, 0, 1, { volley: true });
  c.restore();
  c.fillStyle = '#ddd';
  c.fillText('pane volley (phone scale)', 1280, 22);
  // whole hall, small
  c.save();
  c.translate(860, 760);
  hall(c, d, ground, 412, 700, 0, -60, 0.55, { prism: true });
  c.restore();
  c.fillText('the whole Mirror Hall: prism bounce', 860, 752);
  c.save();
  c.translate(1280, 760);
  hall(c, d, ground, 412, 700, 0, -60, 0.55, { kaleido: true });
  c.restore();
  c.fillText('kaleidoscope (phase 2)', 1280, 752);
  return { width: W, height: H };
}
