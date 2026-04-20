const Y_OFFSET = 1.75;

export const TALK_DURATION = 3000;
export const AUDIO_DELAY = 50;

// Semicircle layout: human at front, bots spread at back
export const POSITIONS: [number, number, number][] = [
  [1, Y_OFFSET, -18], // seat 0: human (closest to camera)
  [6, Y_OFFSET, -12.5], // seat 3: bot-C (right)
  [0, Y_OFFSET, -8], // seat 2: bot-B (center back)
  [-5, Y_OFFSET, -13.5], // seat 1: bot-A (left)
];

export const ROTATIONS: [number, number, number][] = [
  [0, 0, 0],
  [0, -Math.PI / 2, 0],
  [0, Math.PI, 0],
  [0, Math.PI / 2, 0],
];

export const PLAYER_SCALE: [number, number, number] = [0.4, 0.4, 0.4];
export const SPOTLIGHT_POS: [number, number, number] = [0.5, 10, -17];
export const SPOTLIGHT_TARGET: [number, number, number] = [
  0.5,
  Y_OFFSET * 3,
  -13,
];
