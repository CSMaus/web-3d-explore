import { DIGITS_RANGE, HEAT_START, MEDIUM, RUN_PACE, RUN_SPAN, WEAK } from "@/scenes/chaos/lorenzConst";
import { STEPS_TWO } from "@/scenes/chaos/lorenzMore";
import { BOOK } from "@/scenes/chaos/lorenzSheet";
import { STEPS_ONE } from "@/scenes/chaos/lorenzSteps";
import { NARROW_STAGE } from "@/scenes/kit";
import { defineScene } from "@/scenes/stage/engine";
import { CAMERA_WIDE } from "@/scenes/stage/field";
import { actsOf, stepsOf } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { GAP, heatNear, rollAt, spinAt } from "@/systems/lorenzStory";

/**
 * the scene of the page on chaos: 18 steps on the shared builder of the stage, in the order of the chapter. its acts are the three heatings of the pot on
 * the steps still, roll and wild, a button (both pots lit) on the step digits, a slider (the digits of the thermometer) on the step price, and the heating
 * of the whole picture on the step calm
 */
export { DIGITS_RANGE, HEAT_START, RUN_PACE, RUN_SPAN };

// the steady roll turns once in this many seconds; the space of states is the time of a pot while it shows
const ROLL_PERIOD = 2;
const HALF = 0.5;

/** the value each act starts at */
const START = { heatLow: 0, heatMid: 1, heatHigh: 2, run: 0, digits: DIGITS_RANGE.max, heat: HEAT_START };

/** the time a pot is turned by: that of the space of states while it shows, else that of the pot's own clock */
const timeOf = (read: Read<Items>, key: "tau" | "tau2") => (read.alpha("space") > HALF ? read.value("space", key) : read.value("pot", "time"));
/** the turns of a pot: still in weak heating, steady in medium, the roll of the path in strong */
const turning = (heat: number, time: number, loop: number, gap: number) => {
  const h = heatNear(heat);
  return h === WEAK ? 0 : h === MEDIUM ? loop : rollAt(h, time, gap);
};
const spinning = (heat: number, time: number, gap: number) => {
  const h = heatNear(heat);
  return h === WEAK ? 0 : h === MEDIUM ? 1 : spinAt(h, time, gap);
};

const PLANS = [...STEPS_ONE, ...STEPS_TWO];
const STEPS = stepsOf(BOOK, PLANS);

// the values that follow the drawn picture: the turns of the pots, and the graph and the tapes that read the time of the space of states
BOOK.links.push(
  { item: "pot", prop: "turns", of: (read) => turning(read.value("pot", "heat"), timeOf(read, "tau"), read.loop(ROLL_PERIOD), 0) },
  { item: "pot", prop: "spin", of: (read) => spinning(read.value("pot", "heat"), timeOf(read, "tau"), 0) },
  { item: "pot2", prop: "turns", of: (read) => turning(read.value("pot2", "heat"), timeOf(read, "tau2"), read.loop(ROLL_PERIOD), GAP) },
  { item: "pot2", prop: "spin", of: (read) => spinning(read.value("pot2", "heat"), timeOf(read, "tau2"), GAP) },
  { item: "growth", prop: "t", of: (read) => read.value("space", "tau") },
  { item: "growth", prop: "heat", of: (read) => read.value("space", "heat") },
  { item: "tapeFlip", prop: "t1", of: (read) => read.value("pot", "time") },
  { item: "tapeFlip", prop: "t2", of: (read) => read.value("pot", "time") },
  { item: "tapeFlip", prop: "heat", of: (read) => read.value("pot", "heat") },
  { item: "tapeStart", prop: "t1", of: (read) => read.value("space", "tau") },
  { item: "tapeStart", prop: "t2", of: (read) => read.value("space", "tau2") },
);

export const scene = defineScene({
  items: BOOK.items,
  narrow: NARROW_STAGE,
  wide: CAMERA_WIDE,
  camera: true,
  steps: STEPS,
  acts: actsOf(BOOK, START),
  links: BOOK.links,
});

/** the ids of the labels the scene asked its book for: the check of the keys holds the approved files to them */
export const LABELS: string[] = [...BOOK.words].sort();
