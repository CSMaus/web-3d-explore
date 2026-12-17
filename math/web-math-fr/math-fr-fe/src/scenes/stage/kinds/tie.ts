import type { Drawer, TieItem } from "@/scenes/stage/types";

/**
 * a tie needs the places of other items and the shown picture to find its way (`route.ts`), which only the engine's frame has: it is drawn and given marks
 * there, not by this drawer. its `dx0` and `dy0` move the start from the anchor of the item it starts at, `dx1` and `dy1` give the place on the item it ends on
 * that it would like to end at, and `draw` is the share of the way that is drawn
 */
export const tie: Drawer<TieItem> = {
  start: () => ({ dx0: 0, dy0: 0, dx1: 0, dy1: 0, draw: 1 }),
  draw: () => {},
  marks: () => [],
  anchor: () => [0, 0],
};
