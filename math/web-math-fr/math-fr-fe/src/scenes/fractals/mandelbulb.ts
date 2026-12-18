import { NARROW_STAGE } from "@/scenes/kit";
import { ACT_START } from "@/scenes/fractals/mandelbulbActs";
import { FIRST } from "@/scenes/fractals/mandelbulbA";
import { BOOK } from "@/scenes/fractals/mandelbulbSheet";
import type { Plan } from "@/scenes/fractals/mandelbulbSheet";
import { defineScene } from "@/scenes/stage/engine";
import { CAMERA_WIDE } from "@/scenes/stage/field";
import { actsOf, stepsOf } from "@/scenes/stage/sheet";
import { CHAPTER_IDS } from "@/storylines/fractals/mandelbulb";

/**
 * the scene of the page on the three-dimensional set: 20 steps on the shared builder of the stage, in the order of the chapter. the first ten (ask to try) are in
 * `mandelbulbA.ts`; the last ten (power to end) are the second task's, in `mandelbulbB.ts`, which is joined here by the one line `SECOND` below: until that file
 * exists the ten steps stand empty. the acts of the first ten are named in `mandelbulbActs.ts`: the point dragged over the ball and the turn of the ball, on two steps
 */

// the steps that the first task builds, and the ones the second adds
const FIRST_HALF = 10;
const PENDING: Plan[] = CHAPTER_IDS.slice(FIRST_HALF).map((id) => ({ id, layout: "solo", build: () => [] }));

type Second = { SECOND: Plan[]; SECOND_START?: Record<string, number> };
// the one line that joins the second half: the steps of `mandelbulbB.ts` as `SECOND` (and the starting values of its acts as `SECOND_START`), none while the file is not there
const SECOND: Second = Object.values(import.meta.glob<Second>("./mandelbulbB.ts", { eager: true })).reduce<Second>((all, file) => ({ SECOND: [...all.SECOND, ...file.SECOND], SECOND_START: { ...all.SECOND_START, ...file.SECOND_START } }), { SECOND: [], SECOND_START: {} });

const PLANS: Plan[] = [...FIRST, ...(SECOND.SECOND.length ? SECOND.SECOND : PENDING)];

/** the value each act starts at */
const START: Record<string, number> = { ...ACT_START, ...SECOND.SECOND_START };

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
