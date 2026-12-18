import { Rng } from './rng';

/** An old fen lamp. Wick relights one by walking up to it. */
export interface Lamp {
  id: number;
  x: number;
  y: number;
  lit: boolean;
}

/** The clearing's lamps stand in the same places every night, so they work as landmarks. */
export function lampLayout(): Lamp[] {
  const rng = new Rng(0x1a4b);
  const out: Lamp[] = [{ id: 0, x: 26, y: -118, lit: false }]; // in plain sight of where the night begins
  const rings: [number, number][] = [
    [340, 4],
    [600, 7],
    [840, 10],
  ];
  for (const [r, n] of rings) {
    const a0 = rng.angle();
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2 + (rng.next() - 0.5) * 0.3;
      const rr = r + (rng.next() - 0.5) * 70;
      out.push({ id: out.length, x: Math.round(Math.cos(a) * rr), y: Math.round(Math.sin(a) * rr), lit: false });
    }
  }
  return out;
}

export const LAMP_REACH = 46;
export const LAMP_HEAL = 3;
