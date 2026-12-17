import { ACTS, ITEMS, LINKS, Sheet } from "@/scenes/chaos/speedSheet";
import type { Box, Lay } from "@/scenes/chaos/speedSheet";
import { ask, brake, cover, delta, dials, faster, fn, graph, kmh, letters } from "@/scenes/chaos/speedStepsA";
import type { StepFn } from "@/scenes/chaos/speedStepsA";
import { again, before, derivative, every, limit, notations, shorter, squeeze, tangent, zero } from "@/scenes/chaos/speedStepsB";
import { accel, back, corner, hill, next, slope, sums, three } from "@/scenes/chaos/speedStepsC";
import type { Step } from "@/scenes/stage/types";
import { STEP_IDS } from "@/systems/derivative";
import type { Items } from "@/scenes/stage/types";

/** the sheets of the 28 steps on the wide stage and on the phone stage, and what the scene takes from them */

const bandsOf = (n: number, x0: number, x1: number, low: number, high: number, gap: number): Box[] => {
  const h = (high - low - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => ({ x0, x1, y0: high - i * (h + gap) - h, y1: high - i * (h + gap) }));
};

const WIDE_LAY: Lay = {
  narrow: false,
  full: { x0: 4, y0: 4, x1: 126, y1: 71 },
  chart: { x0: 13, y0: 14, x1: 84, y1: 60 },
  side: { x0: 92, y0: 8, x1: 126, y1: 68 },
  chartT: { x0: 13, y0: 14, x1: 68, y1: 60 },
  sideT: { x0: 78, y0: 6, x1: 127, y1: 68 },
  chartS: { x0: 13, y0: 14, x1: 84, y1: 60 },
  sideS: { x0: 92, y0: 8, x1: 126, y1: 68 },
  chartL: { x0: 13, y0: 14, x1: 84, y1: 60 },
  sideL: { x0: 92, y0: 8, x1: 126, y1: 68 },
  chartF: { x0: 13, y0: 14, x1: 84, y1: 60 },
  note: { x0: 92, y0: 8, x1: 126, y1: 68 },
  bands: (n) => bandsOf(n, 14, 116, 12, 62, 11),
  stack: (n) => bandsOf(n, 14, 116, 12, 62, 11),
};
const NARROW_LAY: Lay = {
  narrow: true,
  full: { x0: 4, y0: 4, x1: 96, y1: 96 },
  chart: { x0: 18, y0: 52, x1: 94, y1: 86 },
  side: { x0: 4, y0: 6, x1: 96, y1: 40 },
  chartT: { x0: 18, y0: 58, x1: 94, y1: 86 },
  sideT: { x0: 4, y0: 4, x1: 96, y1: 40.5 },
  chartS: { x0: 18, y0: 52, x1: 94, y1: 86 },
  sideS: { x0: 4, y0: 6, x1: 96, y1: 40 },
  chartL: { x0: 18, y0: 52, x1: 94, y1: 86 },
  sideL: { x0: 4, y0: 6, x1: 96, y1: 40 },
  chartF: { x0: 18, y0: 52, x1: 94, y1: 86 },
  note: { x0: 4, y0: 6, x1: 96, y1: 40 },
  bands: (n) => (n > 2 ? bandsOf(n, 18, 94, 22, 88, 16) : bandsOf(n, 18, 94, 24, 88, 22)),
  stack: (n) => (n > 2 ? bandsOf(n, 18, 94, 22, 88, 16) : bandsOf(n, 18, 94, 24, 88, 22)),
};

const MAKERS: Record<(typeof STEP_IDS)[number], StepFn> = {
  dials,
  cover,
  kmh,
  letters,
  function: fn,
  graph,
  faster,
  brake,
  ask,
  delta,
  zero,
  shorter,
  before,
  squeeze,
  limit,
  derivative,
  again,
  every,
  tangent,
  notations,
  accel,
  three,
  slope,
  hill,
  corner,
  back,
  sums,
  next,
};

/** the acts of the steps by name: a slider on squeeze, a switch on three, a button on sums */
const STEP_ACTS: Partial<Record<(typeof STEP_IDS)[number], string[]>> = { squeeze: ["eps"], three: ["car"], sums: ["halve"] };

const made = STEP_IDS.map((id, index) => {
  const wide = new Sheet(id, WIDE_LAY, index % 2);
  MAKERS[id](wide);
  const narrow = new Sheet(id, NARROW_LAY, index % 2);
  MAKERS[id](narrow);
  return { id, wide, narrow };
});

made.forEach(({ wide, narrow }, i) => {
  // a shared item stays at once only where every neighbour step holds it too
  const both = made.length ? [made[i - 1], made[i + 1]].filter((m) => m !== undefined) : [];
  const near = new Set(wide.shared.filter((name) => both.every((m) => m.wide.shared.includes(name))));
  wide.delayUnshared(near);
  narrow.delayUnshared(near);
});

export { ITEMS, LINKS, ACTS };

export const STEPS: Step<Items>[] = made.map(({ id, wide, narrow }) => ({
  id,
  pose: wide.poseOf,
  ...(wide.cues.length ? { cues: wide.cues } : {}),
  ...(STEP_ACTS[id] ? { acts: STEP_ACTS[id] } : {}),
  narrow: narrow.poseOf,
  narrowCues: narrow.cues,
  ...(wide.needs.length ? { needs: wide.needs } : {}),
}));

/** the ids of the words each step shows on the wide stage */
export const WORDS_OF: Record<string, string[]> = Object.fromEntries(made.map(({ id, wide }) => [id, [...wide.words]]));
