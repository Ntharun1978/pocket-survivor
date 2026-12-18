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
const ICE_KINDS = new Set(['thief', 'caller', 'bergback', 'skater', 'maw', 'flake', 'wing', 'quencher', 'stag']);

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
          else return false;
          return true;
        case 'gem':
          if (ev.kind < 3) return false;
          play('rp_coal_pick');
          return true;
        case 'hazardHit':
          if (ev.kind === HZ.hail) play('rp_hail_land', { pan: pan(ev.x) });
          else return false;
          return true;
        case 'hit':
          // the chain and the pick have their own voices
          return ev.src === 'emberleash' || ev.src === 'rimepick' || ev.src === 'shock';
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
