import { registerSongs, registerStinger } from '../../audio/music';
import { registerSfx } from '../../audio/sfx';
import type { ModeDef } from '../types';
import { RIME_SFX } from './audio/sfx';
import { RIME_SONGS, RIME_STINGERS } from './audio/songs';
import { HZ, RIMEPASS, ROAD } from './data';
import { rs } from './state';
import { RIMEPASS_UI } from './ui';
import { RIMEPASS_VIEW } from './view';

const RIME_KINDS = new Set(['rimeling']);
const ICE_KINDS = new Set(['thief', 'caller', 'bergback', 'skater', 'maw', 'flake', 'wing', 'quencher', 'stag', 'coilegg']);
const BOSS_KINDS = new Set(['tarnmother', 'auldcairn', 'vhaldrim', 'coilseg']);

/** Mode 2: the climb with the Emberwain. */
export const RIMEPASS_MODE: ModeDef = {
  id: RIMEPASS,
  view: RIMEPASS_VIEW,
  audio: {
    load() {
      const a = registerSfx(RIME_SFX);
      const b = registerSongs(RIME_SONGS);
      for (const n of RIME_STINGERS) registerStinger(n);
      return () => {
        a();
        b();
      };
    },
    victory: 'rp_summit',
    defeat: 'rp_frozen',
    ambience: 'rp_wind',
    music: (sim) => (sim.boss ? (sim.boss.kind === 'vhaldrim' ? 'rp_coil' : 'rp_gate') : 'rp_climb'),
    // the tune builds with the climb, and leans in when the fire is low
    intensity: (sim) => {
      const st = rs(sim);
      return Math.min(1, 0.12 + (st.wain.u / ROAD.total) * 0.75 + (st.wain.heat < 25 ? 0.15 : 0) + Math.min(0.2, sim.enemies.length / 260));
    },
    event(ev, sim, play) {
      const pan = (x: number) => Math.max(-0.7, Math.min(0.7, (x - sim.hero.x) / 300));
      const near = (x: number, y: number, far = 520) => Math.max(0, 1 - Math.hypot(x - sim.hero.x, y - sim.hero.y) / far);
      switch (ev.t) {
        case 'death':
          if (RIME_KINDS.has(ev.kind)) play('rp_rimeling_die', { pan: pan(ev.x) });
          else if (ICE_KINDS.has(ev.kind)) play('rp_ice_die', { pan: pan(ev.x), pitch: ev.r > 15 ? 0.8 : 1 });
          else if (!BOSS_KINDS.has(ev.kind)) return false;
          return true;
        case 'gem':
          if (ev.kind < 3) return false;
          play('rp_coal_pick');
          return true;
        case 'hazardHit':
          if (ev.kind === HZ.hail) play('rp_hail_land', { pan: pan(ev.x) });
          else if (ev.kind === HZ.stomp) play('rp_berg_stomp', { pan: pan(ev.x), gain: 0.5 + near(ev.x, ev.y) * 0.5 });
          else if (ev.kind === HZ.bite) play('rp_maw_bite', { pan: pan(ev.x) });
          else if (ev.kind === HZ.breath) play('rp_quench_breath', { pan: pan(ev.x) });
          else if (ev.kind === HZ.avalanche) play('rp_avalanche_hit', { pan: pan(ev.x) });
          else if (ev.kind === HZ.breach) play('rp_tarn_crack', { pan: pan(ev.x), pitch: 0.8 });
          else if (ev.kind === HZ.sweep) play('rp_tarn_tail', { pan: pan(ev.x) });
          else if (ev.kind === HZ.floe) play('rp_floe_slide', { pan: pan(ev.x) });
          else if (ev.kind === HZ.boulder) play('rp_cairn_boulder', { pan: pan(ev.x) });
          else if (ev.kind === HZ.whip) play('rp_coil_whip', { pan: pan(ev.x) });
          else if (ev.kind === HZ.erupt) play('rp_coil_erupt', { pan: pan(ev.x) });
          else if (ev.kind === HZ.quench) play('rp_coil_quench', { pan: pan(ev.x) });
          else if (ev.kind < HZ.hail) return false;
          return true;
        case 'hit':
          // the chain and the pick have their own voices
          return ev.src === 'emberleash' || ev.src === 'rimepick' || ev.src === 'shock' || ev.src === 'thawburst' || ev.src === 'coalpot' || ev.src === 'brazier' || ev.src === 'wain';
        case 'bossIntro':
          if (ev.kind === 'vhaldrim') play('rp_coil_intro');
          else if (ev.kind === 'tarnmother') play('rp_undertow', { pitch: 0.8 });
          else play('rp_cairn_shatter', { pitch: 0.7 });
          return true;
        case 'bossDown':
          return true;
        case 'm': {
          const g = near(ev.x, ev.y);
          switch (ev.k) {
            case 'wainStep':
              if (g > 0.05) play('rp_wain_step', { pan: pan(ev.x), gain: 0.35 + g * 0.65 });
              break;
            case 'wainGo':
              play('rp_wain_start', { pan: pan(ev.x), gain: 0.4 + g * 0.6 });
              break;
            case 'wainStop':
              if (ev.s !== 'far') play('rp_wain_stop', { pan: pan(ev.x), gain: 0.4 + g * 0.6 });
              break;
            case 'fireLow':
              play('rp_fire_low');
              break;
            case 'coal':
              break;
            case 'feed':
              play('rp_coal_feed', { pan: pan(ev.x), gain: 0.5 + g * 0.5 });
              break;
            case 'cache':
              play('rp_cache_open', { pan: pan(ev.x) });
              break;
            case 'thawed':
              play('rp_thaw', { pan: pan(ev.x) });
              play('rp_cache_open', { pan: pan(ev.x), pitch: 1.25 });
              break;
            case 'rime':
              if (ev.a === 3) play('rp_frostbite');
              else if (ev.a > ev.b) play('rp_chill', { pitch: ev.a === 2 ? 0.85 : 1 });
              break;
            case 'bite':
              play('rp_frostbite');
              break;
            case 'warm':
              if (ev.a >= 25) play('rp_warm');
              break;
            case 'whistle':
              play('rp_whistle', { pan: pan(ev.x) });
              break;
            case 'gift':
              play('rp_gift');
              break;
            case 'waystone':
              play('rp_waystone');
              break;
            case 'leg':
              play('rp_gate');
              break;
            case 'latch':
              play('rp_thief_latch', { pan: pan(ev.x), gain: 0.5 + g * 0.5 });
              break;
            case 'steal':
              play('rp_thief_steal', { pan: pan(ev.x), gain: 0.5 + g * 0.5 });
              break;
            case 'thiefDrop':
              play('rp_thief_drop', { pan: pan(ev.x) });
              break;
            case 'thiefGone':
              play('rp_thief_gone', { pan: pan(ev.x), gain: 0.4 + g * 0.6 });
              break;
            case 'hailCall':
              play('rp_hail_call', { pan: pan(ev.x) });
              break;
            case 'flare':
              play('rp_leash_flare', { pan: pan(ev.x) });
              break;
            case 'wall':
              play('rp_leash_wall', { pan: pan(ev.x) });
              break;
            case 'swing':
              play(ev.s.includes('smash') ? 'rp_pick_smash' : 'rp_pick_swing');
              break;
            case 'shard':
              play('rp_pick_shard', { pan: pan(ev.x) });
              break;
            case 'shock':
              play('rp_shock', { pan: pan(ev.x) });
              break;
            case 'plateMelt':
              play('rp_plate_melt', { pan: pan(ev.x) });
              break;
            case 'plateGrow':
              play('rp_pillar_rise', { pan: pan(ev.x) });
              break;
            case 'skPass':
              play('rp_skater_pass', { pan: pan(ev.x) });
              break;
            case 'mawSteam':
              play('rp_thaw', { pan: pan(ev.x) });
              break;
            case 'mawWake':
              play('rp_maw_wake', { pan: pan(ev.x) });
              break;
            case 'mawHop':
              play('rp_maw_wake', { pan: pan(ev.x) });
              break;
            case 'wingDive':
              play('rp_wing_swoop', { pan: pan(ev.x) });
              break;
            case 'inhale':
              play('rp_quench_inhale', { pan: pan(ev.x) });
              break;
            case 'stagger':
              play('rp_quench_stagger', { pan: pan(ev.x) });
              break;
            case 'stagCharge':
              play('rp_stag_charge', { pan: pan(ev.x) });
              break;
            case 'tarnCrack':
              play('rp_tarn_crack', { pan: pan(ev.x) });
              break;
            case 'tarnBreach':
              play('rp_tarn_breach', { pan: pan(ev.x) });
              break;
            case 'tarnDive':
              play('rp_tarn_dive', { pan: pan(ev.x) });
              break;
            case 'undertow':
              play('rp_undertow', { pan: pan(ev.x) });
              break;
            case 'tarnDown':
              play('rp_coil_shatter', { pan: pan(ev.x) });
              break;
            case 'cairnThrow':
              play('rp_cairn_step', { pan: pan(ev.x) });
              break;
            case 'cairnStomp':
              play('rp_cairn_step', { pan: pan(ev.x) });
              break;
            case 'cairnRoll':
              play('rp_cairn_roll', { pan: pan(ev.x) });
              break;
            case 'cairnScatter':
              play('rp_cairn_shatter', { pan: pan(ev.x) });
              break;
            case 'cairnSteal':
              play('rp_cairn_steal', { pan: pan(ev.x) });
              break;
            case 'cairnDown':
              play('rp_cairn_shatter', { pan: pan(ev.x) });
              break;
            case 'coilBreath':
              play('rp_coil_breath', { pan: pan(ev.x) });
              break;
            case 'coilSpines':
              play('rp_coil_spines', { pan: pan(ev.x) });
              break;
            case 'coilLunge':
              play('rp_coil_lunge', { pan: pan(ev.x) });
              break;
            case 'coilEgg':
              play('rp_coil_egg', { pan: pan(ev.x) });
              break;
            case 'coilBurrow':
              play('rp_coil_burrow', { pan: pan(ev.x) });
              break;
            case 'coilErupt':
              play('rp_coil_erupt', { pan: pan(ev.x) });
              break;
            case 'stillWarn':
              play('rp_stillwinter_warn', { pan: pan(ev.x) });
              break;
            case 'stillwinter':
              play('rp_stillwinter', { pan: pan(ev.x) });
              break;
            case 'coilDown':
              play('rp_coil_shatter', { pan: pan(ev.x) });
              break;
            case 'brazier':
              play('rp_brazier_light', { pan: pan(ev.x) });
              break;
            case 'eggHatch':
              play('rp_ice_die', { pan: pan(ev.x) });
              break;
            case 'eggThaw':
              play('rp_thaw', { pan: pan(ev.x) });
              break;
            case 'thaw':
              play('rp_thaw_burst', { pan: pan(ev.x) });
              break;
            case 'geyser':
              play('rp_geyser', { pan: pan(ev.x) });
              break;
            case 'pot':
              play('rp_pot_set', { pan: pan(ev.x) });
              break;
            case 'potBurst':
              play('rp_pot_burst', { pan: pan(ev.x) });
              break;
            case 'web':
              play('rp_sunwheel', { pan: pan(ev.x) });
              break;
            case 'whiteWarn':
              play('rp_whiteout', { pan: pan(ev.x) });
              break;
            case 'avalWarn':
              play('rp_avalanche_rumble', { pan: pan(ev.x) });
              break;
            case 'windBlow':
              play('rp_wind_lane', { pan: pan(ev.x) });
              break;
            case 'fireBack':
              play('rp_warm', { pan: pan(ev.x) });
              break;
            case 'choke':
              play('rp_chill', { pan: pan(ev.x) });
              break;
            case 'wingHit':
              play('rp_wing_swoop', { pan: pan(ev.x) });
              break;
            case 'block':
              if (ev.s === 'pillar') play('rp_pillar_rise', { pan: pan(ev.x), gain: 0.4 + g * 0.4 });
              break;
            case 'blockEnd':
              if (ev.s === 'pillar') play(ev.b === 1 ? 'rp_pillar_melt' : 'rp_ice_die', { pan: pan(ev.x), gain: 0.5 });
              else play('rp_cairn_shatter', { pan: pan(ev.x), gain: 0.5, pitch: 1.3 });
              break;
            case 'coilBreak':
              if (ev.a % 3 === 0) play('rp_ice_die', { pan: pan(ev.x), pitch: 0.7 + ev.a * 0.03 });
              break;
            case 'brazierOut':
              play('rp_thread_cut', { pan: pan(ev.x) });
              break;
            case 'jet':
              play('rp_geyser', { gain: 0.5, pitch: 1.5 });
              break;
            case 'summit':
              play('rp_gate');
              break;
            default:
              break;
          }
          return true;
        }
        default:
          return false;
      }
    },
  },
  ui: RIMEPASS_UI,
};
