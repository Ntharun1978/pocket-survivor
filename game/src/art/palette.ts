/** The whole game is painted from this one limited palette. */
export const P = {
  // night ground
  void: '#05060f',
  night0: '#090c1a',
  night1: '#0f1530',
  night2: '#162042',
  night3: '#1d2d55',
  fen0: '#12263a',
  fen1: '#183546',
  fen2: '#21505a',
  fen3: '#2f7a78',
  // lanternlight (the hero and everything friendly-warm)
  amber0: '#b8561f',
  amber1: '#f08a2c',
  amber2: '#ffb347',
  amber3: '#ffd98a',
  amber4: '#fff3cf',
  rust: '#a8412a',
  rustDark: '#6b2420',
  // storm
  storm0: '#2a6cff',
  storm1: '#53c8ff',
  storm2: '#9ff0ff',
  storm3: '#e9fdff',
  violet: '#a98bff',
  // the Gloam (enemies) and danger
  gloam0: '#0c0718',
  gloam1: '#1b1030',
  gloam2: '#2c1a4d',
  gloam3: '#47297a',
  rim: '#ff5fa8',
  danger: '#ff3564',
  dangerHot: '#ffd0dc',
  // rewards
  mint: '#5dffc8',
  mintDark: '#19a88a',
  gold: '#ffd75d',
  frost: '#bfe9ff',
  // interface
  ink: '#0b0f24',
  panel: '#131a3a',
  panel2: '#1c2550',
  parchment: '#f4e7c6',
  parchmentDim: '#b9ad8f',
  white: '#ffffff',
};

export const hex = (c: string): number => parseInt(c.slice(1), 16);

export function rgba(c: string, a: number): string {
  const n = hex(c);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
