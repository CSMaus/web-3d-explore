import { NARROW_STAGE } from "@/scenes/kit";
import { FIRST_HALF_STEPS } from "@/scenes/fractals/ifsA";
import { ACT_START } from "@/scenes/fractals/ifsActs";
import { BOOK } from "@/scenes/fractals/ifsSheet";
import type { Plan } from "@/scenes/fractals/ifsSheet";
import { defineScene } from "@/scenes/stage/engine";
import { CAMERA_WIDE } from "@/scenes/stage/field";
import { actsOf, stepsOf } from "@/scenes/stage/sheet";
import { CHAPTER_IDS } from "@/storylines/fractals/ifs";

/**
 * the scene of the page on iterated function systems: 22 steps on the shared builder of the stage, in the order of the chapter. the first eleven (ask to address) are in
 * `ifsA.ts`, with the parts both halves use in `ifsParts.ts` and `ifsKit.ts`; the last eleven (general to next) are the second task's, in `ifsB.ts`, which is joined here by
 * the one line `SECOND` below: until that file exists the eleven steps stand empty. the acts of the first eleven are in `ifsActs.ts`, a table of ranges named like the steps
 */

// the steps that the first task builds, and the ones the second adds
const FIRST_HALF = FIRST_HALF_STEPS.length;
const PENDING: Plan[] = CHAPTER_IDS.slice(FIRST_HALF).map((id) => ({ id, layout: "solo", build: () => [] }));

type Second = { SECOND: Plan[]; SECOND_START?: Record<string, number> };
// the one line that joins the second half: the steps of `ifsB.ts` as `SECOND` (and the starting values of its acts as `SECOND_START`), none while the file is not there
const SECOND: Second = Object.values(import.meta.glob<Second>("./ifsB.ts", { eager: true })).reduce<Second>((all, file) => ({ SECOND: [...all.SECOND, ...file.SECOND], SECOND_START: { ...all.SECOND_START, ...file.SECOND_START } }), { SECOND: [], SECOND_START: {} });

const PLANS: Plan[] = [...FIRST_HALF_STEPS, ...(SECOND.SECOND.length ? SECOND.SECOND : PENDING)];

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
