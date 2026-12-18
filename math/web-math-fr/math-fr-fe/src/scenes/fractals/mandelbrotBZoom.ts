import { boxIn, twinSquares, valuesPlane } from "@/scenes/fractals/mandelbrotBKit";
import type { Where } from "@/scenes/fractals/mandelbrotBKit";
import { C_AXES, setLayer } from "@/scenes/fractals/mandelbrotKit";
import type { Sheet } from "@/scenes/fractals/mandelbrotSheet";
import type { Windowed } from "@/scenes/fractals/mandelbrotWindow";
import { TEXT_SIZES, unitsOf } from "@/scenes/stage/frames";
import { heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { propsOf } from "@/scenes/stage/parts";
import { lazyOf } from "@/scenes/stage/prepare";
import type { Box } from "@/scenes/stage/sheet";
import { WHOLE_VIEW } from "@/systems/mandelbrotMap";
import type { View } from "@/systems/escape";

/**
 * the picture of an enlargement of the plane of values of c, which steps `copy` and `deep` both stand on: the window in a square, the whole set in a square of the same size with a frame
 * over the part that is enlarged and two lines from the frame to the window, the name of the set, and the counter of the times the window is enlarged
 */

// the characters of the record of the enlargement: a cross and up to three digits, and the share of the height of a character its width takes
const TIMES_CHARS = 5;
const CHAR_WIDTH = 0.5;

/** the rooms of the two enlargements of the chapter, the same for both so the window, the whole set and the counter stand where they stood: the window, the whole set and the counter */
export const ZOOM_PANES: { a: Where; b: Where; count: Where } = {
  a: { wide: [4, 40, 7, 80], narrow: [4, 96, 1, 37] },
  b: { wide: [52, 88, 7, 80], narrow: [4, 96, 39, 75] },
  count: { wide: [4, 40, 83, 96], narrow: [4, 96, 86, 99] },
};

export type Enlargement = {
  /** the room of the window and of the whole set, and of the counter under them */
  a: Where;
  b: Where;
  count: Where;
  /** the windows the reader steps through, and the item that draws them */
  windowed: Windowed;
  views: readonly View[];
  /** the act whose value is the level, and the look of the item of the window */
  act: string;
  look: string;
};

/** the two squares of the window and of the whole set on a stage given by its flag: one size, the largest both rooms allow */
export const squaresOf = (narrow: boolean, a: Where, b: Where): [Box, Box] => twinSquares(boxIn(narrow, a), boxIn(narrow, b));

/**
 * the act sets the level of the window and the frame together, so the two can never disagree; the counter is read from the frame that is drawn, so it follows the picture. the pictures of every
 * level are counted in the background a step ahead, one after another, in slices that leave the page responsive; while a level is counted the last one finished is shown, stretched
 */
export function enlargement(s: Sheet, o: Enlargement): string[] {
  const [boxA, boxB] = squaresOf(s.narrow, o.a, o.b);
  const [gap, lab] = [nameGap(s), heightOf(s, "label")];
  const plane = valuesPlane(s, boxB, { named: false });
  const layer = setLayer(s, plane.box);
  const first = o.views[0];
  const perUnit = (plane.box.x1 - plane.box.x0) / WHOLE_VIEW.w;
  s.need(lazyOf(() => o.windowed.warm()));
  const picture = s.own(o.look, o.windowed.item, { ...propsOf(boxA), vx: first.x, vy: first.y, vw: first.w }, { solo: true });
  s.frame(boxA.x0, boxA.y0, boxA.x1, boxA.y1, { tone: "muted" });
  const lens = s.lens(plane, C_AXES, { x: first.x, y: first.y, w: first.w }, { to: boxA });
  s.act(o.act, (v) => {
    const view = o.views[Math.max(0, Math.min(o.views.length - 1, Math.round(v)))];
    const [cx, cy] = plane.toStage([view.x, view.y]);
    return { [picture]: { vx: view.x, vy: view.y, vw: view.w }, [lens.frame]: { cx, cy, hw: (view.w / 2) * perUnit } };
  });
  s.label("set.name", (boxB.x0 + boxB.x1) / 2, boxB.y0 - gap - lab / 2, { tone: "ink", align: "center" });
  // the counter: its name, and the number of times the window is enlarged
  const at = boxIn(s.narrow, o.count);
  const y = (at.y0 + at.y1) / 2;
  s.label("zoom.count", at.x0, y, { tone: "muted", align: "left" });
  const width = TIMES_CHARS * CHAR_WIDTH * unitsOf(s.narrow, TEXT_SIZES.main);
  s.record((v) => `\\times ${Math.round(v)}`, 1, (read) => WHOLE_VIEW.w / lens.view(read).w, at.x0 + widthOf(s, s.book.word("zoom.count"), "label") + 2 * gap + width / 2, y, { chars: TIMES_CHARS });
  return [picture, plane.axes, layer];
}
