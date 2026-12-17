import { lerp } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import type { Drawer, Props, TieItem } from "@/scenes/stage/types";

/** the two ends of the drawn part of a tie, given the places of the items it joins and its own offsets and share */
export function tieEnds(from: Point, to: Point, p: Props): [Point, Point] {
  const a: Point = [from[0] + p.dx0, from[1] + p.dy0];
  const b: Point = [to[0] + p.dx1, to[1] + p.dy1];
  return [a, [lerp(a[0], b[0], p.draw), lerp(a[1], b[1], p.draw)]];
}

/** a tie needs the places of other items, which only the engine's frame has: it is drawn and given marks there, not by this drawer */
export const tie: Drawer<TieItem> = {
  start: () => ({ dx0: 0, dy0: 0, dx1: 0, dy1: 0, draw: 1 }),
  draw: () => {},
  marks: () => [],
  anchor: () => [0, 0],
};
