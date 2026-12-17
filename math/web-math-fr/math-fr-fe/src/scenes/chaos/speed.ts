import { NARROW_STAGE } from "@/scenes/kit";
import { DRAG, DRAG_START } from "@/scenes/chaos/speedDrag";
import { MORE } from "@/scenes/chaos/speedMore";
import { OPEN } from "@/scenes/chaos/speedOpen";
import { BOOK } from "@/scenes/chaos/speedSheet";
import { defineScene } from "@/scenes/stage/engine";
import { CAMERA_WIDE } from "@/scenes/stage/field";
import { actsOf, stepsOf } from "@/scenes/stage/sheet";
import { GAP_ORDERS, SIDE_AFTER } from "@/systems/derivative";

/**
 * the scene of the page on the derivative: 12 steps on the shared builder of the stage, in the order of the chapter. its acts are a slider (the length of
 * the gap) and a switch (its side) on the step squeeze, a point the reader drags along a curve on the steps tangent, function, sign and slope, and a
 * button (pieces twice shorter) on the step back
 */

/** the button of the step back: the most times the pieces can be halved */
export const HALVE_MOST = 2;

/** the value each act starts at */
const START = { gap: GAP_ORDERS.min, side: SIDE_AFTER, halve: 0, ...DRAG_START };

const PLANS = [...OPEN, ...DRAG, ...MORE];

export const scene = defineScene({
  items: BOOK.items,
  narrow: NARROW_STAGE,
  wide: CAMERA_WIDE,
  camera: true,
  steps: stepsOf(BOOK, PLANS),
  acts: actsOf(BOOK, START),
  links: BOOK.links,
});

/** the ids of the labels the scene asked its book for: the check of the keys holds the approved files to them */
export const LABELS: string[] = [...BOOK.words].sort();
