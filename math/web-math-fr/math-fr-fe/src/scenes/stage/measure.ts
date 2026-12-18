import { TEXT_SIZES, unitsOf } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import type { Mark } from "@/scenes/stage/place";
import { decimalOf } from "@/scenes/stage/plain";
import type { Box, Sheet } from "@/scenes/stage/sheet";
import type { Stage } from "@/scenes/kit";

/**
 * the small measures every chapter of the fractals topic takes: the height and the width of a text on a sheet's stage, the gap between a thing and its name, a
 * number with a fixed count of digits, the box a figure of a given shape takes in an area, and the marks of a long line. they hold no word of any chapter
 */

/** the width of a glyph of a label or a number in heights of its text, as the shared builder measures a label */
const GLYPH = 0.6;
// the gap between a text and the thing it names, in pixels
const NAME_GAP_PX = 10;

/** the height of a text of this kind in stage units on this sheet's stage */
export const heightOf = (s: Sheet, kind: keyof typeof TEXT_SIZES): number => unitsOf(s.narrow, TEXT_SIZES[kind]);
/** about how wide a text is, in stage units on this sheet's stage */
export const widthOf = (s: Sheet, text: string, kind: keyof typeof TEXT_SIZES): number => text.length * GLYPH * heightOf(s, kind);
/** the gap between a thing and the text that names it, in stage units on this sheet's stage */
export const nameGap = (s: Sheet): number => unitsOf(s.narrow, NAME_GAP_PX);

/** a number written with exactly this many digits after the decimal sign of the language of the page: 6,00 and not 6 */
export const fixedOf =
  (digits: number) =>
  (value: number): string =>
    value.toFixed(digits).replace(".", decimalOf());

/** the box that a figure of this height over width takes, as large as it can be in an area and centred in it */
export function fitFigure(area: Box, aspect: number): Box {
  const [w, h] = [area.x1 - area.x0, area.y1 - area.y0];
  const [fw, fh] = h / w < aspect ? [h / aspect, h] : [w, w * aspect];
  const [cx, cy] = [(area.x0 + area.x1) / 2, (area.y0 + area.y1) / 2];
  return { x0: cx - fw / 2, y0: cy - fh / 2, x1: cx + fw / 2, y1: cy + fh / 2 };
}

// a line of more points than this is declared by every second one
const WHOLE_UP_TO = 2000;

/**
 * the mark of a long line: the points are declared whole up to `WHOLE_UP_TO` of them and by every second one beyond, the last always, so the line is declared by at
 * least half its points and a label never stands where an undeclared stretch of it runs
 */
export function lineMark(pts: readonly Point[], st: Pick<Stage, "unit">, weight: number): Mark {
  const stride = pts.length > WHOLE_UP_TO ? 2 : 1;
  return { pts: pts.filter((_, i) => i % stride === 0 || i === pts.length - 1), r: weight / 2 / st.unit };
}
