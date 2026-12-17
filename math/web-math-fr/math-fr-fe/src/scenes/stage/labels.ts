import type { Pen } from "@/components/Plot";
import { MUTED } from "@/lib/draw";
import { ramp, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import { clearance, drawText, fit, plateBox } from "@/scenes/stage/place";
import type { Mark, Spot } from "@/scenes/stage/place";
import { sizeOf } from "@/scenes/stage/type";
import type { Role } from "@/scenes/stage/type";

/** a label of the frame, the share it is planned to show at, the kind of text it is set in, and the marks it keeps clear of with their own shares */
export type Label = { s: string; spot: Spot; alpha: number; colour: string; role: Role; marks: { m: Mark; a: number }[]; first?: boolean };

// a label fades out over this clear space before its plate would touch another label or mark, and counts as there from this share on
export const CLEAR = 3;
export const CLEAR_PX = 12;
const SEEN = 0.1;

/**
 * the labels of the frame. a label is fully gone while its plate would touch another shown label or mark, and
 * fades over a clear space before that, so labels that move into each other never cover each other; a label that
 * comes first is not gated by the others, which give way to it, so it keeps its own fade
 */
export function drawLabels(pen: Pen, st: Stage, labels: Label[]) {
  const clear = fit(st, CLEAR, CLEAR_PX);
  const boxes = labels.map((l) => plateBox(pen, st, l.s, l.spot, sizeOf(st, l.role)));
  const gateOf = (c: number, a: number) => Math.max(ramp(c, 0, clear), 1 - ramp(a, 0, SEEN));
  labels.forEach((l, i) => {
    if (l.alpha < 0.01) return;
    let gate = 1;
    labels.forEach((o, j) => {
      if (j !== i && !l.first) gate = Math.min(gate, gateOf(clearance(boxes[i], { box: boxes[j] }), o.alpha));
    });
    for (const { m, a } of l.marks) gate = Math.min(gate, gateOf(clearance(boxes[i], m), a));
    withAlpha(pen, l.alpha * gate, () => drawText(pen, st, l.s, l.spot.x, l.spot.y, st.camera ? MUTED : l.colour, l.spot.align, sizeOf(st, l.role)));
  });
}
