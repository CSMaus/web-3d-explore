import type { Pen } from "@/components/Plot";
import type { View } from "@/scenes/kit";
import { layoutOf, stageFor } from "@/scenes/stage/draw";
import { settle } from "@/scenes/stage/engine";
import { plateBox } from "@/scenes/stage/place";
import type { Box, Mark } from "@/scenes/stage/place";
import { sizeOf } from "@/scenes/stage/type";
import type { Items, Scene } from "@/scenes/stage/types";

// the clear share of the shown items' frame left on each side of the field: 3 percent, inside the 2 to 4 asked for
export const MARGIN = 0.03;
// the least share of the stage the view spans on either side, so that a lone small item is not blown up past use
const LEAST_SPAN = 0.25;

/** the box a mark covers */
function boxOf(m: Mark): Box {
  if ("box" in m) return m.box;
  const xs = m.pts.map((p) => p[0]);
  const ys = m.pts.map((p) => p[1]);
  return { x0: Math.min(...xs) - m.r, y0: Math.min(...ys) - m.r, x1: Math.max(...xs) + m.r, y1: Math.max(...ys) + m.r };
}

/** the smallest box that holds every box given */
const union = (boxes: Box[]): Box => ({
  x0: Math.min(...boxes.map((b) => b.x0)),
  y0: Math.min(...boxes.map((b) => b.y0)),
  x1: Math.max(...boxes.map((b) => b.x1)),
  y1: Math.max(...boxes.map((b) => b.y1)),
});

/**
 * the part of the stage the camera looks at on a step: the frame that holds everything shown on the settled step,
 * with its labels, grown by the margin and then to the shape of the canvas, about the centre of the frame. items
 * and the distances between them are scaled together, and the free room is shared evenly on both sides
 */
export function fitView<Is extends Items>(pen: Pen, scene: Scene<Is>, input: { step: number; values: Record<string, number>; narrow: boolean }): View {
  const st = stageFor(pen, scene);
  const state = settle(scene, { ...input, t: 0 });
  const { shown, labels } = layoutOf({ pen, st }, scene, state);
  const boxes = [...shown.flatMap((s) => s.marks.map(boxOf)), ...labels.map((l) => plateBox(pen, st, l.s, l.spot, sizeOf(st, l.role)))];
  if (!boxes.length) return { x0: 0, y0: 0, x1: st.w, y1: st.h };
  const all = union(boxes);
  const [cx, cy] = [(all.x0 + all.x1) / 2, (all.y0 + all.y1) / 2];
  let w = Math.max((all.x1 - all.x0) * (1 + 2 * MARGIN), st.w * LEAST_SPAN);
  let h = Math.max((all.y1 - all.y0) * (1 + 2 * MARGIN), st.h * LEAST_SPAN);
  const shape = pen.width / pen.height;
  if (w / h < shape) w = h * shape;
  else h = w / shape;
  return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
}
