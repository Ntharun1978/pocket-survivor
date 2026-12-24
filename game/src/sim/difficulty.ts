/**
 * How hard a run is, chosen on the mode card before it begins. Every mode reads the same
 * six dials; Normal is the game exactly as it was balanced (all dials at 1).
 *
 * - `spawn`: how fast ordinary enemies arrive, and how many come in a scripted surge.
 * - `cap`: how many may be alive at once.
 * - `pace`: how fast elites, mid-bosses and final bosses move.
 * - `tempo`: how quickly they attack again (their rests are divided by this).
 * - `tough`: health of everything hostile. Without it a bigger crowd is only more crystals.
 * - `hurt`: damage the hero takes from enemies and their attacks.
 *
 * Warning times of attacks are never shortened: a harder level asks for more dodging,
 * not faster reflexes than the marks allow.
 */
export interface Difficulty {
  id: number;
  name: string;
  /** A few words for the mode card ('' = the mode's own word for its ordinary difficulty). */
  short: string;
  blurb: string;
  spawn: number;
  cap: number;
  pace: number;
  tempo: number;
  tough: number;
  hurt: number;
}

export const DIFFICULTIES: readonly Difficulty[] = [
  { id: 0, name: 'Normal', short: '', blurb: 'As it was made', spawn: 1, cap: 1, pace: 1, tempo: 1, tough: 1, hurt: 1 },
  { id: 1, name: 'Hard', short: 'More foes, faster bosses', blurb: 'More of them; elites and bosses move and strike faster', spawn: 1.4, cap: 1.3, pace: 1.15, tempo: 1.25, tough: 1.25, hurt: 1.15 },
  { id: 2, name: 'Brutal', short: 'A flood, no rest', blurb: 'A flood; elites and bosses give almost no rest', spawn: 1.85, cap: 1.6, pace: 1.3, tempo: 1.55, tough: 1.6, hurt: 1.35 },
];

export const MAX_DIFFICULTY = DIFFICULTIES.length - 1;

/** A saved or requested level, made safe. */
export function difficultyId(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(MAX_DIFFICULTY, Math.round(v))) : 0;
}

/** A count scaled by a dial, never below the original. */
export function scaled(n: number, k: number): number {
  return k === 1 ? n : Math.max(n, Math.round(n * k));
}
