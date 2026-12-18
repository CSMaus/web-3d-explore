import { NARROW_STAGE } from "@/scenes/kit";
import { ACT_START } from "@/scenes/fractals/dimensionActs";
import { FIRST } from "@/scenes/fractals/dimensionA";
import { BOOK } from "@/scenes/fractals/dimensionSheet";
import type { Plan } from "@/scenes/fractals/dimensionSheet";
import { defineScene } from "@/scenes/stage/engine";
import { CAMERA_WIDE } from "@/scenes/stage/field";
import { actsOf, stepsOf } from "@/scenes/stage/sheet";
import { CHAPTER_IDS } from "@/storylines/fractals/dimension";

/**
 * the scene of the page on dimension: 20 steps on the shared builder of the stage, in the order of the chapter. the first ten (ask to between) are in
 * `dimensionA.ts`; the last ten (sieve to next) are the second task's, in `dimensionB.ts`, which is joined here by the one line `SECOND`
 * below: until that file exists the ten steps stand empty. the acts of the first ten are a switch (the enlargement) and a slider (the power D), each named like its step
 */

// the steps that the first task builds, and the ones the second adds
const FIRST_HALF = 10;
const PENDING: Plan[] = CHAPTER_IDS.slice(FIRST_HALF).map((id) => ({ id, layout: "solo", build: () => [] }));

type Second = { SECOND: Plan[]; SECOND_START?: Record<string, number> };
// the one line that joins the second half: the steps of `dimensionB.ts` as `SECOND` (and the starting values of its acts as `SECOND_START`), none while the file is not there
const SECOND: Second = Object.values(import.meta.glob<Second>("./dimensionB.ts", { eager: true })).reduce<Second>((all, file) => ({ SECOND: [...all.SECOND, ...file.SECOND], SECOND_START: { ...all.SECOND_START, ...file.SECOND_START } }), { SECOND: [], SECOND_START: {} });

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
