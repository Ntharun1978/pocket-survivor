import type { AudioEngine, SfxName } from './audio/audio';
import type { Sim } from './sim/sim';
import type { SimEvent } from './sim/types';

/** Turns simulation events into sound. Rate limiting lives in the audio engine. */
export class SoundMap {
  private stepT = 0;
  private later: { t: number; name: SfxName; pan: number }[] = [];

  constructor(private audio: AudioEngine) {}

  reset(): void {
    this.later.length = 0;
    this.stepT = 0;
  }

  /** Called with the amount of simulated time that passed this frame. */
  tick(simDt: number, sim: Sim): void {
    if (simDt <= 0) return;
    for (let i = this.later.length - 1; i >= 0; i--) {
      const l = this.later[i];
      l.t -= simDt;
      if (l.t <= 0) {
        this.audio.play(l.name, { pan: l.pan });
        this.later.splice(i, 1);
      }
    }
    if (sim.hero.moving) {
      this.stepT -= simDt;
      if (this.stepT <= 0) {
        this.stepT = 0.29;
        this.audio.play('step');
      }
    } else this.stepT = 0.08;
  }

  handle(events: SimEvent[], sim: Sim): void {
    const a = this.audio;
    const hx = sim.hero.x;
    const pan = (x: number) => Math.max(-0.7, Math.min(0.7, (x - hx) / 300));
    for (const ev of events) {
      switch (ev.t) {
        case 'boltCharge':
          a.play('bolt_charge', { pan: pan(ev.x) });
          break;
        case 'bolt':
          a.play(ev.big > 0 ? 'bolt_big' : 'bolt', { pan: pan(ev.x) });
          break;
        case 'arc':
          a.play('arc', { pan: pan(ev.x2) });
          break;
        case 'stormRoll':
          a.play('thunder_roll');
          break;
        case 'hit':
          if (!ev.kill) a.play(ev.src === 'moths' ? 'moth_hit' : 'enemy_hit', { pan: pan(ev.x) });
          break;
        case 'death':
          if (ev.kind === 'snuffer') a.play('enemy_die', { pitch: 0.45, gain: 1.8 });
          else a.play('enemy_die', { pan: pan(ev.x), pitch: ev.r > 15 ? 0.75 : 1 });
          break;
        case 'gem':
          a.play(ev.kind === 1 ? 'heart' : 'gem');
          break;
        case 'levelup':
          a.play('level_up');
          break;
        case 'heroHurt':
          a.play('hero_hurt');
          break;
        case 'heroDown':
          a.play('hero_down');
          break;
        case 'cast':
          if (ev.skill === 'wick') a.play(sim.skill('wick')?.evolved ? 'lance_volley' : 'dart');
          else if (ev.skill === 'glaive') a.play('glaive');
          else if (ev.skill === 'flask') a.play('flask_throw');
          break;
        case 'ring':
          a.play(ev.kind === 'bell' ? 'bell' : ev.kind === 'roar' ? 'boss_roar' : 'nova');
          break;
        case 'beam':
          a.play(ev.charge > 0 ? 'beam_charge' : 'beam_fire');
          break;
        case 'flask':
          this.later.push({ t: ev.delay, name: 'flask_break', pan: pan(ev.x2) });
          break;
        case 'wispHit':
          a.play('wisp_hit', { pan: pan(ev.x) });
          break;
        case 'flashfire':
          a.play('flashfire', { pan: pan(ev.x) });
          break;
        case 'shatter':
          a.play('shatter', { pan: pan(ev.x) });
          break;
        case 'hazardHit':
          if (ev.kind === 4) a.play('elite_slam', { pan: pan(ev.x) });
          else if (ev.kind === 3) a.play('bloat_pop', { pan: pan(ev.x) });
          else if (ev.kind === 2) a.play('boar_charge', { pan: pan(ev.x) });
          else if (ev.kind === 6) a.play('boss_dive');
          else if (ev.kind === 7) a.play('boss_beam');
          else a.play('hazard_hit', { pan: pan(ev.x) });
          break;
        case 'enemyShot':
          a.play(sim.boss && Math.hypot(ev.x - sim.boss.x, ev.y - sim.boss.y) < 90 ? 'boss_shot' : 'spit', { pan: pan(ev.x) });
          break;
        case 'announce':
          a.play(ev.tone === 'boss' ? 'boss_arrive' : ev.tone === 'elite' ? 'elite_arrive' : 'announce');
          break;
        case 'bossPhase':
          a.play('boss_roar');
          break;
        case 'bossDown':
          a.play('boss_down');
          break;
        case 'lamp':
          a.play('heart', { pitch: 1 + Math.min(12, ev.n) * 0.03, gain: 0.8 });
          break;
        case 'evolve':
          a.play('evolve');
          break;
        default:
          break;
      }
    }
  }
}
