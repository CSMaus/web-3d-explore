// the longest frame a held quantity counts, in seconds
export const MAX_DT = 0.1;
// a caught-up quantity follows its plan while the plan moves no faster than this many times its rate; a faster change is a jump of the plan, closed at the rate
const FOLLOW = 5;

/** a value moved towards its aim by at most a distance, landing on the aim when it is that close */
export function moveToward(v: number, to: number, most: number): number {
  return Math.abs(to - v) <= most ? to : v + Math.sign(to - v) * most;
}

// the shares and lengths of the picture as last seen, and the same as the step before was left
export const frame = new Map<string, number>();
export const before = new Map<string, number>();
// each held quantity: where it stands, the clock time of that, and whether it has caught up with its plan on this step
const holds = new Map<string, { v: number; t: number; on: boolean }>();

/** what was seen of a held quantity: a share drawn fainter, or not at all, is recorded as seen */
export const seen = (key: string, share: number) => frame.set(key, (frame.get(key) ?? 0) * share);

/** every held quantity forgotten, for a picture that starts again */
export function forget() {
  frame.clear();
  holds.clear();
}

/** a held quantity moved back by a distance, where it stands without being seen to move */
export function shiftHeld(key: string, by: number) {
  const h = holds.get(key);
  if (h) h.v -= by;
}

/** a new step: what was seen is kept as the step before, and every held quantity starts from what was seen of it; one not seen takes its plan */
export function rebase(t: number) {
  before.clear();
  frame.forEach((v, key) => before.set(key, v));
  frame.clear();
  holds.forEach((h, key) => {
    const was = before.get(key);
    if (was === undefined) holds.delete(key);
    else Object.assign(h, { v: was, t, on: false });
  });
}

/**
 * a quantity of the picture, moved from what was last seen of it towards its plan at a bounded rate and only ever
 * towards the value its plan settles at, so nothing jumps, nothing hidden comes back, and nothing rises only to fall.
 * once caught up a share follows its plan as long as the plan moves smoothly; a jump of the plan within a step, from
 * an action, a slider or a stop, is closed again at the rate. a bounded quantity never moves faster than its rate
 */
export function heldOf(key: string, plan: number, settled: number, t: number, still: boolean, rate: number, bounded = false): number {
  const h = holds.get(key);
  if (still || !h) {
    holds.set(key, { v: plan, t, on: !bounded });
    frame.set(key, plan);
    return plan;
  }
  const most = rate * Math.min(MAX_DT, Math.max(0, t - h.t));
  h.t = t;
  const near = Math.abs(plan - h.v);
  if ((h.on && near <= most * FOLLOW) || near <= most) {
    h.v = plan;
    h.on = !bounded;
  } else {
    h.on = false;
    const next = moveToward(h.v, plan, most);
    h.v = Math.min(Math.max(next, Math.min(h.v, settled)), Math.max(h.v, settled));
  }
  frame.set(key, h.v);
  return h.v;
}
