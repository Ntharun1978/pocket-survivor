// Wickwarden audio engine: every sound is synthesized at runtime with the Web
// Audio API (no files, no worklets). See sfx.ts for the effect recipes,
// music.ts for the sequencer and songs, synth.ts for the shared toolkit.
//
// All public methods are silent no-ops until unlock() has created the
// context from a user gesture, and stay no-ops if Web Audio is missing.
import { SPECS, buildSfx } from './sfx';
import { TrackPlayer, hasSong, isStinger } from './music';
import { type MixChain, type Voice, clamp, createMixChain } from './synth';

/** The effects built in at start. A loaded mode can add more by name (see registerSfx). */
export type CoreSfx =
  | 'ui_tap' | 'ui_back' | 'card_show' | 'card_pick' | 'evolve' | 'level_up'
  | 'gem' | 'heart' | 'hero_hurt' | 'hero_down' | 'step'
  | 'bolt_charge' | 'bolt' | 'bolt_big' | 'thunder_roll' | 'arc'
  | 'dart' | 'lance_volley' | 'moth_hit' | 'nova' | 'bell' | 'wisp_hit'
  | 'beam_charge' | 'beam_fire' | 'flask_throw' | 'flask_break' | 'flashfire' | 'shatter' | 'glaive'
  | 'enemy_hit' | 'enemy_die' | 'spit' | 'hazard_hit' | 'boar_charge' | 'bloat_pop'
  | 'elite_arrive' | 'elite_slam' | 'boss_arrive' | 'boss_roar' | 'boss_shot' | 'boss_dive' | 'boss_beam' | 'boss_down'
  | 'announce' | 'victory' | 'defeat';
export type SfxName = CoreSfx | (string & {});
/** 'none', a built-in song, or a song a loaded mode registered. */
export type MusicTrack = string;
export interface SfxOpts { pan?: number /* -1..1 */; gain?: number /* multiplier */; pitch?: number /* multiplier */ }

/** Global cap on simultaneous effect voices. */
export const VOICE_CAP = 28;
/** Music sits under gameplay: this scales the music volume setting. */
const MUSIC_LEVEL = 0.5;
const LOOKAHEAD = 0.25;
const TICK_MS = 60;
const CROSSFADE = 1;

interface LiveVoice {
  v: Voice;
  name: SfxName;
  prio: number;
  start: number;
}

type AudioContextCtor = typeof AudioContext;

function findAudioContext(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

export class AudioEngine {
  private ac: AudioContext | null = null;
  private mix: MixChain | null = null;
  private musicVol = 0.7;
  private sfxVol = 0.8;
  private suspended = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  private voices: LiveVoice[] = [];
  private lastPlay = new Map<SfxName, number>();
  private gemStep = 0;
  private lastGem = -10;

  private wantTrack: MusicTrack = 'none';
  private track: TrackPlayer | null = null;
  private wantAmb = '';
  private amb: TrackPlayer | null = null;
  private fading: Array<{ p: TrackPlayer; until: number }> = [];
  private intensity = 0;
  private seed = (Math.random() * 1e9) | 0;

  /** Peak live-voice count since creation (diagnostics / the audio checker). */
  maxVoicesSeen = 0;

  constructor() {
    // Deliberately empty: the AudioContext is only created by unlock().
  }

  /** Call from a user gesture. Creates or resumes the context. Idempotent. */
  unlock(): void {
    try {
      if (!this.ac) {
        const Ctor = findAudioContext();
        if (!Ctor) return;
        const ac = new Ctor({ latencyHint: 'interactive' });
        this.ac = ac;
        this.mix = createMixChain(ac, ac.destination, this.musicVol * MUSIC_LEVEL, this.sfxVol);
        // A one-sample silent buffer fully unlocks some WebViews.
        const b = ac.createBuffer(1, 1, ac.sampleRate);
        const s = ac.createBufferSource();
        s.buffer = b;
        s.connect(ac.destination);
        s.onended = () => s.disconnect();
        s.start();
        if (this.wantTrack !== 'none') this.startTrack(this.wantTrack);
        if (this.wantAmb) this.startAmbience(this.wantAmb);
      }
      if (!this.suspended) {
        void this.ac.resume().catch(() => undefined);
        this.startTimer();
      }
    } catch {
      /* audio is optional */
    }
  }

  /** Each 0..1; 0 is fully silent. Applied with a short ramp. */
  setVolumes(music: number, sfx: number): void {
    this.musicVol = clamp(Number.isFinite(music) ? music : 0, 0, 1);
    this.sfxVol = clamp(Number.isFinite(sfx) ? sfx : 0, 0, 1);
    const ac = this.ac;
    const mix = this.mix;
    if (!ac || !mix) return;
    try {
      const now = ac.currentTime;
      for (const [g, val] of [[mix.music.gain, this.musicVol * MUSIC_LEVEL], [mix.sfx.gain, this.sfxVol]] as const) {
        g.cancelScheduledValues(now);
        g.setValueAtTime(g.value, now);
        g.linearRampToValueAtTime(val, now + 0.08);
      }
    } catch {
      /* ignore */
    }
  }

  play(name: SfxName, opts?: SfxOpts): void {
    const ac = this.ac;
    const mix = this.mix;
    if (!ac || !mix || this.suspended || this.sfxVol <= 0 || ac.state !== 'running') return;
    const spec = SPECS[name];
    if (!spec) return;
    try {
      const now = ac.currentTime;
      const last = this.lastPlay.get(name);
      if (last !== undefined && (now - last) * 1000 < spec.gap) return;

      this.prune(now);
      // Per-name cap: steal the oldest of the same name.
      let same = 0;
      let oldestSame: LiveVoice | null = null;
      for (const lv of this.voices) {
        if (lv.name !== name) continue;
        same++;
        if (!oldestSame || lv.start < oldestSame.start) oldestSame = lv;
      }
      if (same >= spec.max && oldestSame) this.steal(oldestSame, now);
      // Global cap: steal the oldest voice of lowest priority that is not
      // more important than this one; otherwise drop the new sound.
      if (this.voices.length >= VOICE_CAP) {
        let victim: LiveVoice | null = null;
        for (const lv of this.voices) {
          if (lv.prio > spec.prio) continue;
          if (!victim || lv.prio < victim.prio || (lv.prio === victim.prio && lv.start < victim.start)) victim = lv;
        }
        if (!victim) return;
        this.steal(victim, now);
      }

      this.lastPlay.set(name, now);
      let step = 0;
      if (name === 'gem') {
        // Quick pickups climb a pentatonic run; ~1 s of quiet resets it.
        this.gemStep = now - this.lastGem > 1 ? 0 : this.gemStep + 1;
        this.lastGem = now;
        step = this.gemStep;
      }
      const cents = (Math.random() * 2 - 1) * spec.jitter;
      const pitch = clamp(opts?.pitch ?? 1, 0.25, 4) * Math.pow(2, cents / 1200);
      const gain = clamp(opts?.gain ?? 1, 0, 4) * spec.gain;
      if (gain <= 0) return;
      const t = now + 0.005;
      const v = buildSfx(ac, mix.sfx, t, name, { p: pitch, rnd: Math.random, step }, gain, clamp(opts?.pan ?? 0, -1, 1));
      const lv: LiveVoice = { v, name, prio: spec.prio, start: now };
      v.onDispose = () => {
        const i = this.voices.indexOf(lv);
        if (i >= 0) this.voices.splice(i, 1);
      };
      if (!v.isDisposed) this.voices.push(lv);
      if (this.voices.length > this.maxVoicesSeen) this.maxVoicesSeen = this.voices.length;
    } catch {
      /* never let audio break the game */
    }
  }

  setMusic(track: MusicTrack): void {
    if (track === this.wantTrack) return;
    this.wantTrack = track;
    if (!this.ac || !this.mix) return;
    try {
      this.startTrack(track);
    } catch {
      /* ignore */
    }
  }

  /** A looping bed of weather under the music ('' = none). It follows the music volume. */
  setAmbience(name: string): void {
    if (name === this.wantAmb) return;
    this.wantAmb = name;
    if (!this.ac || !this.mix) return;
    try {
      this.startAmbience(name);
    } catch {
      /* ignore */
    }
  }

  /** Names of what is playing or wanted (diagnostics and the mode-switch tests). */
  get nowPlaying(): { music: string; ambience: string } {
    return { music: this.wantTrack, ambience: this.wantAmb };
  }

  setIntensity(x: number): void {
    this.intensity = clamp(Number.isFinite(x) ? x : 0, 0, 1);
  }

  /** App backgrounded or paused: silence now and stop scheduling. */
  suspend(): void {
    this.suspended = true;
    this.stopTimer();
    const ac = this.ac;
    if (!ac) return;
    try {
      void ac.suspend().catch(() => undefined);
    } catch {
      /* ignore */
    }
  }

  /** Back in the foreground (only if unlock() already happened). */
  resume(): void {
    this.suspended = false;
    const ac = this.ac;
    if (!ac) return;
    try {
      void ac.resume().catch(() => undefined);
      this.startTimer();
    } catch {
      /* ignore */
    }
  }

  /** Live effect voices right now (diagnostics). */
  get liveVoices(): number {
    if (this.ac) this.prune(this.ac.currentTime);
    return this.voices.length;
  }

  // -------------------------------------------------------------------------

  private startTrack(track: MusicTrack): void {
    const ac = this.ac;
    const mix = this.mix;
    if (!ac || !mix) return;
    if (this.track) {
      // Stingers cut in fast; loops crossfade.
      const fade = isStinger(track) ? 0.6 : CROSSFADE;
      this.track.fadeOut(fade);
      this.fading.push({ p: this.track, until: ac.currentTime + fade + 0.1 });
      this.track = null;
    }
    if (track === 'none' || !hasSong(track)) return;
    this.seed = (this.seed * 1103515245 + 12345) >>> 0;
    this.track = new TrackPlayer(ac, mix.music, track, ac.currentTime + 0.05, this.seed, this.intensity);
    this.tick();
  }

  private startAmbience(name: string): void {
    const ac = this.ac;
    const mix = this.mix;
    if (!ac || !mix) return;
    if (this.amb) {
      this.amb.fadeOut(1.5);
      this.fading.push({ p: this.amb, until: ac.currentTime + 1.6 });
      this.amb = null;
    }
    if (!name || !hasSong(name)) return;
    this.seed = (this.seed * 1103515245 + 12345) >>> 0;
    this.amb = new TrackPlayer(ac, mix.music, name, ac.currentTime + 0.05, this.seed, this.intensity);
    this.tick();
  }

  private tick(): void {
    const ac = this.ac;
    if (!ac || this.suspended) return;
    try {
      const now = ac.currentTime;
      this.prune(now);
      if (this.track) this.track.scheduleUntil(now + LOOKAHEAD, this.intensity, this.musicVol <= 0);
      if (this.amb) this.amb.scheduleUntil(now + LOOKAHEAD, this.intensity, this.musicVol <= 0);
      for (let i = this.fading.length - 1; i >= 0; i--) {
        const f = this.fading[i];
        if (now >= f.until) {
          f.p.dispose();
          this.fading.splice(i, 1);
        }
      }
    } catch {
      /* ignore */
    }
  }

  private startTimer(): void {
    if (this.timer !== null) return;
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  private stopTimer(): void {
    if (this.timer === null) return;
    clearInterval(this.timer);
    this.timer = null;
  }

  /** Drop voices whose sources have finished (onended can lag a little). */
  private prune(now: number): void {
    for (let i = this.voices.length - 1; i >= 0; i--) {
      const lv = this.voices[i];
      if (lv.v.end < now - 0.05) {
        this.voices.splice(i, 1);
        lv.v.onDispose = null;
        lv.v.dispose();
      }
    }
  }

  private steal(lv: LiveVoice, now: number): void {
    const i = this.voices.indexOf(lv);
    if (i >= 0) this.voices.splice(i, 1);
    lv.v.onDispose = null;
    lv.v.kill(now);
  }
}
