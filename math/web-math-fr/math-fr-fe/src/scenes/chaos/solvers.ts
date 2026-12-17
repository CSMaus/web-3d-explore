import { NARROW_STAGE } from "@/scenes/kit";
import { AIM_START, HALVE_MOST, MORE } from "@/scenes/chaos/solversMore";
import { OPEN, PIECES_MOST } from "@/scenes/chaos/solversOpen";
import { BOOK } from "@/scenes/chaos/solversSheet";
import { defineScene } from "@/scenes/stage/engine";
import { CAMERA_WIDE } from "@/scenes/stage/field";
import { actsOf, stepsOf } from "@/scenes/stage/sheet";

/**
 * the scene of the page on the numerical solution: 13 steps on the shared builder of the stage, in the order of the chapter. its acts are a button that
 * adds one step of Euler's method on the step euler, a button that halves the step on the step halve, and a slider of the accuracy asked for on the step cost
 */

export { AIM_START, HALVE_MOST, PIECES_MOST };

/** the value each act starts at */
const START = { piece: 0, halve: 0, aim: AIM_START };

export const scene = defineScene({
  items: BOOK.items,
  narrow: NARROW_STAGE,
  wide: CAMERA_WIDE,
  camera: true,
  steps: stepsOf(BOOK, [...OPEN, ...MORE]),
  acts: actsOf(BOOK, START),
  links: BOOK.links,
});

/** the ids of the labels the scene asked its book for: the check of the keys holds the approved files to them */
export const LABELS: string[] = [...BOOK.words].sort();
