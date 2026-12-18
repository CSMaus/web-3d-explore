import type { Point } from "@/scenes/stage/geometry";
import { clearance } from "@/scenes/stage/place";
import type { Box, Mark } from "@/scenes/stage/place";

/**
 * the free place for a label that a step builder can ask for: the centre of a box of a given size that stands as near a point as it can and keeps a clear space
 * from everything the step has put down (dots, lines, texts, formulas) and from the edge of the room it may stand in. it is the builder's own look at the
 * picture before the engine draws it, for a label that has no item to stand beside; a label beside an item is placed by the engine (`sheet.say`)
 */

// the directions tried round the point, and the steps of distance, in multiples of the clear space
const DIRECTIONS = 16;
const FARTHEST = 40;
const TILT = 0.3;

export type Room = { w: number; h: number };

/** the centre of the free place nearest `near`; where no place keeps the clear space, the one that keeps most of it */
export function freeSpot(near: Point, size: Room, bounds: Box, taken: readonly Mark[], gap: number): Point {
  const [w, h] = [size.w, size.h];
  const fits = (c: Point): boolean => c[0] - w / 2 >= bounds.x0 && c[0] + w / 2 <= bounds.x1 && c[1] - h / 2 >= bounds.y0 && c[1] + h / 2 <= bounds.y1;
  const roomAt = (c: Point): number => taken.reduce((least, m) => Math.min(least, clearance({ x0: c[0] - w / 2, y0: c[1] - h / 2, x1: c[0] + w / 2, y1: c[1] + h / 2 }, m)), Infinity);
  let best: { at: Point; room: number } | null = null;
  // the places are tried in rings round the point, nearest ring first: the first free place of a ring that has one is the nearest of its ring in angle order
  for (let ring = 0; ring <= FARTHEST; ring += 1) {
    for (let k = 0; k < (ring === 0 ? 1 : DIRECTIONS); k += 1) {
      // the first direction tried is to the right and a little under the point, where a label is read most easily
      const angle = (2 * Math.PI * k) / DIRECTIONS - TILT;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      // the box touches the point along this direction when its centre is as far as the edge of the box; each ring is a half clear space farther
      const edge = Math.min(Math.abs(cos) > 1e-9 ? w / 2 / Math.abs(cos) : Infinity, Math.abs(sin) > 1e-9 ? h / 2 / Math.abs(sin) : Infinity);
      const reach = ring === 0 ? 0 : edge + (gap * ring) / 2;
      const c: Point = [near[0] + cos * reach, near[1] + sin * reach];
      if (!fits(c)) continue;
      const room = roomAt(c);
      if (room >= gap) return c;
      if (!best || room > best.room) best = { at: c, room };
    }
  }
  return best ? best.at : near;
}
