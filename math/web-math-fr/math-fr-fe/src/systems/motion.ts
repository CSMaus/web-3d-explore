/**
 * a car on a straight road with a steady push: its speed and the distance it covers at each moment.
 * metres and seconds. steady keeps the start speed, brake takes PUSH metres a second off every second
 * until the car stands, speedup adds PUSH metres a second every second.
 */
export const MODES = ["steady", "brake", "speedup"] as const;
export type Mode = (typeof MODES)[number];

/** the change of speed in metres a second, each second */
export const PUSH = 5;

/** the seconds the two graphs show */
export const SPAN = 8;

/** the moment a braking car stands, or infinity when it never does */
export function stopTime(mode: Mode, start: number): number {
  return mode === "brake" ? start / PUSH : Infinity;
}

/** the speed at a moment, in metres a second */
export function speedAt(mode: Mode, start: number, t: number): number {
  if (mode === "steady") return start;
  if (mode === "speedup") return start + PUSH * t;
  return Math.max(0, start - PUSH * t);
}

/** the distance covered from the start to a moment, in metres */
export function distanceAt(mode: Mode, start: number, t: number): number {
  if (mode === "steady") return start * t;
  if (mode === "speedup") return start * t + (PUSH * t * t) / 2;
  const stopped = Math.min(t, stopTime(mode, start));
  return start * stopped - (PUSH * stopped * stopped) / 2;
}

/**
 * the distance at a moment when the speed is taken afresh at the start of every piece of `piece` seconds and held for
 * the whole piece: the sum of the speeds of the finished pieces times the piece, then the speed of the piece under way
 */
export function pieceWay(mode: Mode, start: number, piece: number, t: number): number {
  const done = Math.floor(t / piece + 1e-9);
  let sum = 0;
  for (let k = 0; k < done; k += 1) sum += speedAt(mode, start, k * piece) * piece;
  return sum + speedAt(mode, start, done * piece) * (t - done * piece);
}

/** the curve of a quantity at evenly spaced moments from 0 to SPAN */
export function curveOf(of: (t: number) => number, points: number): [number, number][] {
  return Array.from({ length: points + 1 }, (_, i) => {
    const t = (SPAN * i) / points;
    return [t, of(t)];
  });
}
