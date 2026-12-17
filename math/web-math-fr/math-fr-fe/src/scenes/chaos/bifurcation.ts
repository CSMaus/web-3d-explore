import { SLIDERS } from "@/scenes/chaos/bifurcationData";
import { NEXT } from "@/scenes/chaos/bifurcationNext";
import { OPEN } from "@/scenes/chaos/bifurcationOpen";
import { BOOK } from "@/scenes/chaos/bifurcationParts";
import { ROAD } from "@/scenes/chaos/bifurcationRoad";
import { NARROW_STAGE } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import { CAMERA_WIDE } from "@/scenes/stage/field";
import { actsOf, stepsOf } from "@/scenes/stage/sheet";

/**
 * the scene of the page on the bifurcations: 13 steps on the shared builder of the stage, in the order of the chapter. its acts are the setting r on the steps
 * sweep, split, again and chaos (a slider), a switch to the second system on the step other, and a button that fills the zoomed piece on the step zoom
 */

export { rossSplits } from "@/scenes/chaos/bifurcationData";

/** the value each act starts at: the setting where the step ends, the second system shown, the piece empty */
const START = { sweep: SLIDERS.sweep.start, split: SLIDERS.split.start, again: SLIDERS.again.start, chaos: SLIDERS.chaos.start, other: 1, zoom: 0 };

const PLANS = [...OPEN, ...ROAD, ...NEXT];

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
