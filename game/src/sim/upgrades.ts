import { MAX_ACTIVE_SLOTS, MAX_PASSIVE, MAX_PASSIVE_SLOTS, MAX_TIER, PASSIVES, SKILLS } from './data';
import type { Sim } from './sim';
import type { Card, PassiveId, SkillId } from './types';

interface Weighted {
  card: Card;
  w: number;
}

export function evolutionReady(sim: Sim, id: SkillId): boolean {
  const s = sim.skill(id);
  const def = SKILLS[id];
  return !!s && !s.evolved && s.tier >= MAX_TIER && !!def.evoWith && sim.passive(def.evoWith) > 0;
}

function skillHint(sim: Sim, id: SkillId): string {
  const def = SKILLS[id];
  if (!def.evoWith) return '';
  const s = sim.skill(id);
  if (s?.evolved) return '';
  const have = sim.passive(def.evoWith) > 0;
  return have
    ? `Evolves at Tier 5 - you carry ${PASSIVES[def.evoWith].name}`
    : `Evolves at Tier 5 with ${PASSIVES[def.evoWith].name}`;
}

function passiveHint(sim: Sim, id: PassiveId): string {
  const def = PASSIVES[id];
  if (!def.evoFor) return '';
  const s = sim.skill(def.evoFor);
  if (s?.evolved) return '';
  return `Awakens ${SKILLS[def.evoFor].name} at Tier 5`;
}

export function skillCard(sim: Sim, id: SkillId): Card {
  const def = SKILLS[id];
  const s = sim.skill(id);
  const from = s ? s.tier : 0;
  return {
    kind: 'skill',
    id,
    title: def.name,
    tag: from === 0 ? `New skill · ${def.role}` : `Tier ${from} → ${from + 1}`,
    from,
    to: from + 1,
    text: def.tiers[from],
    hint: skillHint(sim, id),
  };
}

export function passiveCard(sim: Sim, id: PassiveId): Card {
  const def = PASSIVES[id];
  const from = sim.passive(id);
  return {
    kind: 'passive',
    id,
    title: def.name,
    tag: from === 0 ? 'New passive' : `Level ${from} → ${from + 1}`,
    from,
    to: from + 1,
    text: from === 0 ? `${def.total(1)}.` : `${def.per}. Now: ${def.total(from + 1).replace(/^./, (c) => c.toLowerCase())}.`,
    hint: passiveHint(sim, id),
  };
}

function evolveCard(id: SkillId): Card {
  const def = SKILLS[id];
  return {
    kind: 'evolve',
    id,
    title: def.evoName,
    tag: `Evolution of ${def.name}`,
    from: MAX_TIER,
    to: MAX_TIER + 1,
    text: def.evoText,
    hint: '',
  };
}

const BOONS: Card[] = [
  { kind: 'boon', id: 'mend', title: 'Hearth Ember', tag: 'Boon', from: 0, to: 0, text: 'Restore 40% of your health.', hint: '' },
  { kind: 'boon', id: 'kindle', title: 'Kindle', tag: 'Boon · repeatable', from: 0, to: 0, text: '+4% damage for the rest of this night. Stacks without limit.', hint: '' },
  { kind: 'boon', id: 'gather', title: 'Moth Call', tag: 'Boon', from: 0, to: 0, text: 'Every crystal on the field flies to you, and you mend 15% health.', hint: '' },
];

/** Builds exactly three distinct, eligible cards. */
export function rollCards(sim: Sim): Card[] {
  const h = sim.hero;
  const pool: Weighted[] = [];
  const ownedActives = h.skills.length;
  const ownedPassives = Object.keys(h.passives).length;

  for (const id of sim.mode.actives) {
    const s = sim.skill(id);
    if (s) {
      if (evolutionReady(sim, id)) pool.push({ card: evolveCard(id), w: 1000 });
      else if (s.tier < MAX_TIER) pool.push({ card: skillCard(sim, id), w: 3.2 + (ownedActives === 1 ? 2 : 0) });
    } else if (ownedActives < MAX_ACTIVE_SLOTS) {
      pool.push({ card: skillCard(sim, id), w: ownedActives < 3 ? 2.6 : 1.4 });
    }
  }
  for (const id of sim.mode.passives) {
    const lv = sim.passive(id);
    const partner = PASSIVES[id].evoFor;
    const wanted = partner && sim.skill(partner) && !sim.skill(partner)!.evolved ? 1.4 : 0;
    if (lv > 0) {
      if (lv < MAX_PASSIVE) pool.push({ card: passiveCard(sim, id), w: 2.0 + wanted * 0.5 });
    } else if (ownedPassives < MAX_PASSIVE_SLOTS) {
      pool.push({ card: passiveCard(sim, id), w: 1.5 + wanted });
    }
  }

  const out: Card[] = [];
  while (out.length < 3 && pool.length > 0) {
    let total = 0;
    for (const p of pool) total += p.w;
    let r = sim.rng.next() * total;
    let pick = pool.length - 1;
    for (let i = 0; i < pool.length; i++) {
      r -= pool[i].w;
      if (r <= 0) {
        pick = i;
        break;
      }
    }
    out.push(pool[pick].card);
    pool.splice(pick, 1);
  }
  // Pool exhausted: top up with useful repeatable rewards.
  for (const b of sim.mode.boons ?? BOONS) {
    if (out.length >= 3) break;
    out.push({ ...b });
  }
  return out;
}

export function applyCard(sim: Sim, card: Card): void {
  const h = sim.hero;
  if (sim.rt.applyCard && sim.rt.applyCard(sim, card)) return;
  if (card.kind === 'skill') {
    const id = card.id as SkillId;
    const s = sim.skill(id);
    if (s) s.tier = Math.min(MAX_TIER, s.tier + 1);
    else sim.addSkill(id);
  } else if (card.kind === 'evolve') {
    const s = sim.skill(card.id as SkillId);
    if (s && !s.evolved) {
      s.evolved = true;
      s.beat = 0;
      s.t = 0;
      sim.stats.evolutions.push(s.id);
      sim.emit({ t: 'evolve', skill: s.id });
    }
  } else if (card.kind === 'passive') {
    const id = card.id as PassiveId;
    h.passives[id] = Math.min(MAX_PASSIVE, (h.passives[id] ?? 0) + 1);
    sim.recomputeMods();
  } else if (card.id === 'mend') {
    sim.heal(h.maxHp * 0.4);
  } else if (card.id === 'kindle') {
    sim.kindle++;
    sim.recomputeMods();
  } else if (card.id === 'gather') {
    sim.vacuum();
    sim.heal(h.maxHp * 0.15);
  }
}
