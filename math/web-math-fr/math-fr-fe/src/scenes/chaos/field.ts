import { SOLVE, SOLVE_START } from "@/scenes/chaos/fieldCurve";
import { DOSE, NEXT } from "@/scenes/chaos/fieldDose";
import { FIELD, FIELD_START } from "@/scenes/chaos/fieldField";
import { GUESS } from "@/scenes/chaos/fieldGuess";
import { REST_PLANS, REST_START } from "@/scenes/chaos/fieldRest";
import { BOOK } from "@/scenes/chaos/fieldSheet";
import { NARROW_STAGE } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import { CAMERA_WIDE } from "@/scenes/stage/field";
import { actsOf, stepsOf } from "@/scenes/stage/sheet";
import { QUARTER_WALK } from "@/systems/equation";

/**
 * the scene of the page on the differential equation: 12 steps on the shared builder of the stage, in the order of the chapter. its acts are a button (a quarter
 * of an hour more) on the step quarters, a button (shorter pieces) on the step finer, a point the reader drags along the curve on the step solution, the start
 * the reader picks on the step starts, and a switch (the drip) on the step drip
 */

/** the quarters of an hour the button of the step quarters adds, one for each press: the count has this many pieces in the hour */
export const QUARTERS = QUARTER_WALK.length - 1;

/** the value each act starts at: the first quarter of an hour taken (the step is entered with its first piece drawn, and the button adds the rest), the pieces of five minutes, and the values of the acts of the later steps */
const START = { quarter: 1, finer: 0, ...SOLVE_START, ...FIELD_START, ...REST_START };

const PLANS = [...DOSE, ...GUESS, ...SOLVE, ...FIELD, ...REST_PLANS, ...NEXT];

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
