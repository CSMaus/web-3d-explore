import { KNOB } from "@/scenes/chaos/rosslerKit";
import { MORE } from "@/scenes/chaos/rosslerMore";
import { OPEN } from "@/scenes/chaos/rosslerOpen";
import { BOOK } from "@/scenes/chaos/rosslerSheet";
import { NARROW_STAGE } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import { CAMERA_WIDE } from "@/scenes/stage/field";
import { actsOf, stepsOf } from "@/scenes/stage/sheet";
import { CS } from "@/systems/rosslerRun";

/**
 * the scene of the page on stretching and folding: 13 steps on the shared builder of the stage, in the order of the chapter. its acts are a button (one more
 * pull of the machine) on the step raisins, a slider (the setting c) on the step knob, and the choice of a setting on the steps one, double and chaos
 */

export { KNOB };

const [ONE_C, TWO_C, , CHAOS_C] = CS;

/** the value each act starts at */
const START = { pull: 0, knob: KNOB.start, cOne: ONE_C, cTwo: TWO_C, cChaos: CHAOS_C };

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
