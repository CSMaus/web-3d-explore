import { NARROW_STAGE } from "@/scenes/kit";
import { CAMERA_WIDE } from "@/scenes/stage/field";
import { SHARED } from "@/scenes/chaos/speedShared";
import { ACTS_FOUR, ITEMS_FOUR, LINKS_FOUR, STEPS_FOUR } from "@/scenes/chaos/speedFour";
import { ACTS_ONE, ITEMS_ONE, LINKS_ONE, STEPS_ONE } from "@/scenes/chaos/speedOne";
import { ACTS_THREE, ITEMS_THREE, LINKS_THREE, STEPS_THREE } from "@/scenes/chaos/speedThree";
import { ACTS_TWO, ITEMS_TWO, LINKS_TWO, STEPS_TWO } from "@/scenes/chaos/speedTwo";
import { defineScene } from "@/scenes/stage/engine";
import type { Act, Item, Items } from "@/scenes/stage/types";

/**
 * the scene of the page on the derivative: 28 steps on the scene engine with a camera, put together from the four files of
 * steps, in the order of the steps. the controls are a slider (the distance to 10), a switch (braking or speeding up) and a
 * button (pieces twice shorter)
 */

/** the slider of the step squeeze: how near to 10 the first interval that comes nearer must stand */
export const EPS_RANGE = { min: 0.02, max: 3, step: 0.01 };
/** the button of the step sums: the most times the pieces can be halved */
export const HALVE_MOST = 2;

/** the items, or the acts, of several groups in one record; a name that two groups declare is an error */
function joined<T>(parts: Record<string, T>[], what: string): Record<string, T> {
  const out: Record<string, T> = {};
  for (const part of parts) {
    for (const [name, value] of Object.entries(part)) {
      if (name in out) throw new Error(`${what} ${name} is declared twice`);
      out[name] = value;
    }
  }
  return out;
}

export const scene = defineScene({
  items: joined<Item>([SHARED, ITEMS_ONE, ITEMS_TWO, ITEMS_THREE, ITEMS_FOUR], "item"),
  narrow: NARROW_STAGE,
  wide: CAMERA_WIDE,
  camera: true,
  steps: [...STEPS_ONE, ...STEPS_TWO, ...STEPS_THREE, ...STEPS_FOUR],
  acts: joined<Act<Items>>([ACTS_ONE, ACTS_TWO, ACTS_THREE, ACTS_FOUR], "act"),
  links: [...LINKS_ONE, ...LINKS_TWO, ...LINKS_THREE, ...LINKS_FOUR],
});
