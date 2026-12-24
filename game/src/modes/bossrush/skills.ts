// The Ten Wards' own powers, registered with the shared skill loop by id.
// No other mode offers them (their ids are in no other mode's pool).
import type { Sim } from '../../sim/sim';
import { registerSkill } from '../../sim/skills';
import type { Enemy, OwnedSkill } from '../../sim/types';
import { HOOK, TROPHY, VIGIL, WARD } from './data';
import { br, has } from './state';

const idx = (s: OwnedSkill) => (s.evolved ? 5 : s.tier - 1);
const tmp: Enemy[] = [];

/** The foe a single-target power goes for: the boss when it is in reach, else the nearest (or, with Pane of Truth, the strongest). */
export function pickTarget(sim: Sim, range: number): Enemy | null {
  const h = sim.hero;
  const b = sim.boss;
  if (b && !b.dead && Math.hypot(b.x - h.x, b.y - h.y) <= range + b.r) return b;
  return sim.nearest(h.x, h.y, range);
}

/** A cast for Last Hymn's count. */
export function onCast(sim: Sim, src: string): void {
  if (!has(sim, 'lasthymn')) return;
  const st = br(sim);
  st.p.hymn++;
  if (st.p.hymn % TROPHY.hymnEvery === 0) st.echoes.push({ t: 0.3, src, dmg: st.lastHit[src] ?? 20 * sim.hero.dmgMul });
}

function mev(sim: Sim, k: string, x: number, y: number, a = 0, b = 0, c = 0, s = ''): void {
  sim.emit({ t: 'm', k, x, y, a, b, c, s });
}

// ---------------------------------------------------------------- Wardbreaker

function updateWard(sim: Sim, s: OwnedSkill, dt: number): void {
  const st = br(sim);
  const p = st.p;
  const h = sim.hero;
  const i = idx(s);
  let e = p.wardTarget ? sim.enemyById(p.wardTarget) : null;
  if (!e || Math.hypot(e.x - h.x, e.y - h.y) > WARD.range * 1.4) {
    const n = pickTarget(sim, WARD.range);
    if (n !== e) {
      // a new mark starts its count again (Dawnward's sigil never fades)
      if (!s.evolved && e !== null) p.wardStacks = 0;
      p.wardTarget = n ? n.id : 0;
      if (n) mev(sim, 'sigil', n.x, n.y, n.id);
    }
    e = n;
  }
  if (!e) return;
  p.wardT += dt;
  if (p.wardT < WARD.every * h.cdMul) return;
  p.wardT = 0;
  s.beat++;
  const dmg = WARD.dmg[i] * (1 + WARD.perStack * p.wardStacks) * h.dmgMul;
  mev(sim, 'ward', e.x, e.y - e.r * 0.5, p.wardStacks, s.evolved ? 1 : 0, e.r);
  const x = e.x;
  const y = e.y;
  sim.damage(e, dmg, 'wardbreaker', p.wardStacks >= 3);
  if (WARD.brittle[i] > 0 && !e.dead) st.brittle.set(e.id, WARD.brittleT);
  if (s.evolved) {
    for (const o of sim.query(x, y, 700, tmp).slice()) if (o !== e) sim.damage(o, dmg * WARD.helperMul, 'wardbreaker');
    p.wardGuard = 1;
  }
  p.wardStacks = Math.min(WARD.stacks[i], p.wardStacks + 1);
  onCast(sim, 'wardbreaker');
}

// ---------------------------------------------------------- Lamplighter's Hook

function updateHook(sim: Sim, s: OwnedSkill, dt: number): void {
  s.cd -= dt;
  if (s.cd > 0) return;
  const st = br(sim);
  const h = sim.hero;
  const i = s.tier - 1;
  const e = pickTarget(sim, HOOK.range);
  if (!e) {
    s.cd = 0.2;
    return;
  }
  s.cd = HOOK.cd[i] * h.cdMul;
  s.beat++;
  h.castT = 0.25;
  const targets = [e];
  if (HOOK.hooks[i] > 1) {
    let other: Enemy | null = null;
    let od = Infinity;
    for (const o of sim.query(h.x, h.y, HOOK.range, tmp)) {
      if (o === e) continue;
      const d = Math.hypot(o.x - h.x, o.y - h.y);
      if (d < od) {
        od = d;
        other = o;
      }
    }
    targets.push(other ?? e);
  }
  const dmg = HOOK.dmg[i] * h.dmgMul;
  for (const t of targets) {
    mev(sim, 'hook', h.x, h.y - 16, t.x, t.y - t.r * 0.4, HOOK.chainDps[i] > 0 ? 1 : 0);
    if (HOOK.stun[i] > 0 && st.p.hookStun <= 0) {
      t.stunT = Math.max(t.stunT, HOOK.stun[i]);
      st.p.hookStun = HOOK.stunEvery;
    }
    if (HOOK.chainDps[i] > 0) st.chains.push({ id: t.id, t: HOOK.chainT, dps: HOOK.chainDps[i] * h.dmgMul, tick: 0.25 });
    sim.damage(t, dmg, 'lamphook');
  }
  // the tug: toward the foe, or a swing away when Wick is walking off
  const dx = e.x - h.x;
  const dy = e.y - h.y;
  const d = Math.hypot(dx, dy) || 1;
  const al = Math.hypot(h.aimX, h.aimY) || 1;
  const away = h.moving && (dx * h.aimX + dy * h.aimY) / (d * al) < -0.3;
  if (away || d > e.r + 70) {
    const k = (away ? -1 : 1) * HOOK.pull;
    st.pullX = (dx / d) * k;
    st.pullY = (dy / d) * k;
    st.pullT = 0.18;
  }
  onCast(sim, 'lamphook');
}

// ------------------------------------------------------------------ Vigil Flame

function updateVigil(sim: Sim, s: OwnedSkill, dt: number): void {
  const p = br(sim).p;
  const h = sim.hero;
  const i = s.tier - 1;
  p.vigil = Math.min(1, p.vigil + (dt * (h.moving ? VIGIL.walking : 1)) / (VIGIL.fill[i] * h.cdMul));
  // a full flame waits for a foe to come close
  if (p.vigil < 1) return;
  const r = VIGIL.r[i] * h.areaMul;
  const foes = sim.query(h.x, h.y, r, []).slice();
  if (foes.length === 0) return;
  p.vigil = 0;
  s.beat++;
  h.castT = 0.3;
  mev(sim, 'vigil', h.x, h.y, r, 1);
  for (const e of foes) {
    sim.knock(e, h.x, h.y, 120);
    sim.damage(e, VIGIL.dmg[i] * h.dmgMul, 'vigil', true);
  }
  onCast(sim, 'vigil');
}

registerSkill('wardbreaker', updateWard);
registerSkill('lamphook', updateHook);
registerSkill('vigil', updateVigil);
