import { unitsOf } from "@/scenes/stage/frames";
import { heightOf, nameGap } from "@/scenes/stage/measure";
import type { Sheet } from "@/scenes/stage/sheet";

/** the length of the mark of a number on a line of numbers, either side of the line, in pixels */
const TICK_PX = 5;

export type NumberLine = { axis: string; y: number; x0: number; x1: number; at: (value: number) => number };

/**
 * a line of numbers from `from` to `to` over the stage from x0 to x1 at the height y, each tick with its number under it (the digits after the point are what the number
 * needs, up to two); a tick named in `ink` has its number in the colour of the answer. `named` is the id of the word that names the line, set under the numbers at its
 * right end. the line starts wherever its first number is: it needs no zero, which a graph's axes did not allow before they could cross at another value
 */
export function numberLine(s: Sheet, from: number, to: number, x0: number, x1: number, y: number, ticks: readonly number[], o: { ink?: readonly number[]; named?: string } = {}): NumberLine {
  const at = (value: number): number => x0 + ((value - from) / (to - from)) * (x1 - x0);
  const [num, gap, lab] = [heightOf(s, "number"), nameGap(s), heightOf(s, "label")];
  const tick = unitsOf(s.narrow, TICK_PX);
  const axis = s.seg(x0, y, x1, y, { tone: "ink" });
  for (const value of ticks) {
    s.seg(at(value), y - tick, at(value), y + tick, { tone: "ink" });
    s.num(at(value), y - tick - gap - num / 2, value, { digits: 2, tone: o.ink?.includes(value) ? "ink" : "muted" });
  }
  if (o.named) s.label(o.named, x1, y - tick - 2 * gap - num - lab / 2, { align: "right", tone: "muted" });
  return { axis, y, x0, x1, at };
}
