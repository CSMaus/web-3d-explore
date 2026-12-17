import { MORE } from "@/scenes/chaos/phaseMore";
import { OPEN } from "@/scenes/chaos/phaseOpen";
import { RUN } from "@/scenes/chaos/phaseRun";
import { word } from "@/scenes/chaos/phaseText";
import { NARROW_STAGE } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import { CAMERA_WIDE } from "@/scenes/stage/field";
import { Book, actsOf, stepsOf } from "@/scenes/stage/sheet";
import { FRICTION } from "@/systems/phasepath";

/**
 * the scene of the page on the phase plane: 13 steps on the shared builder of the stage, in the order of the chapter. its acts are a slider (the friction of
 * the swing) on the step friction, the starts the reader places on the plane (click and its four places) on the step click, and a switch between the pumped
 * swing and the hares and lynxes on the step hares
 */
export { FRICTION_RANGE, KEEP, PLACES, slotAt, slotOf, startOf } from "@/scenes/chaos/phaseRun";

/** the value each act starts at: the friction of the story, the hares and lynxes shown */
const START = { friction: FRICTION, hares: 1 };

const BOOK = new Book(word);

export const scene = defineScene({
  items: BOOK.items,
  narrow: NARROW_STAGE,
  wide: CAMERA_WIDE,
  camera: true,
  steps: stepsOf(BOOK, [...OPEN, ...RUN, ...MORE]),
  acts: actsOf(BOOK, START),
  links: BOOK.links,
});

/** the ids of the labels the scene asked its book for: the check of the keys holds the approved files to them */
export const LABELS: string[] = [...BOOK.words].sort();
