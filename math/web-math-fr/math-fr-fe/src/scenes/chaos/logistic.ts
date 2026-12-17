import { CHAOS_R, FOUR_R, PRESSES_AT_START, TWO_R } from "@/scenes/chaos/logisticData";
import { END } from "@/scenes/chaos/logisticEnd";
import { MAP_STEPS } from "@/scenes/chaos/logisticMap";
import { OPEN } from "@/scenes/chaos/logisticOpen";
import { RUNS } from "@/scenes/chaos/logisticRuns";
import { BOOK } from "@/scenes/chaos/logisticSheet";
import { NARROW_STAGE } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import { CAMERA_WIDE } from "@/scenes/stage/field";
import { actsOf, stepsOf } from "@/scenes/stage/sheet";

/**
 * the scene of the page on the logistic map: 12 steps on the shared builder of the stage, in the order of the chapter. its acts are a button (one more year) on
 * the step repeat, a slider of the setting r on each of the steps two, four and chaos, and a button that runs the two ponds on the step twin
 */

export { CHAOS_R, FOUR_R, MOST_PRESSES, RS, TWO_R } from "@/scenes/chaos/logisticData";

/** the value each act starts at: the years of the chain shown, the setting each step names, and the two ponds running */
const START = { year: PRESSES_AT_START, rTwo: TWO_R, rFour: FOUR_R, rChaos: CHAOS_R, twin: 1 };

const PLANS = [...OPEN, ...MAP_STEPS, ...RUNS, ...END];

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
