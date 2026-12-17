import { NARROW_WIDTH } from "@/scenes/kit";
import type { StageSize } from "@/scenes/kit";

/**
 * the field a scene with a camera is given by the page: the picture takes the whole width of the story block and the text and
 * controls stand under it; from COLUMNS_FROM pixels of window the field is 786 by 360, narrower the picture is as tall as it is
 * wide. `Story` sets its classes from these numbers (a test reads them there) and the checks lay a scene out on the canvases
 * `fieldSizes` gives
 */
export const COLUMNS_FROM = 900;
// the field of the picture on a wide screen, width over height: 131 to 60, 786 by 360 pixels; the story block is as wide as the picture
export const FIELD_WIDTH = 131;
export const FIELD_HEIGHT = 60;
export const FIELD_PX = 786;
// the width in pixels of the page column for the windows the checks use: on a phone the picture is this plus twice PANEL_PADDING (the whole column), on a wide screen the width of the picture
const CARDS = [
  { win: 390, card: 284 },
  { win: 1200, card: FIELD_PX },
];
// on a phone the picture spans the whole page column, which is the old card and the padding of the panel it had on each side
export const PANEL_PADDING = 20;

/** the wide stage of a scene with a camera: 100 wide, as tall as the ratio of its wide field gives (45.8), so the camera has the whole field to fit */
export const CAMERA_WIDE: StageSize = { w: 100, h: (100 * FIELD_HEIGHT) / FIELD_WIDTH };

export type FieldSize = { win: number; w: number; h: number };

/** the canvas the page gives a scene with a camera in a window this wide; `card` is the width of the story block (on a phone, less the padding the picture takes back) */
export function fieldAt(win: number, card: number): FieldSize {
  if (win < COLUMNS_FROM) {
    const w = card + 2 * PANEL_PADDING;
    return { win, w, h: w };
  }
  return { win, w: card, h: (card * FIELD_HEIGHT) / FIELD_WIDTH };
}

/** the canvases a scene with a camera is checked on: a phone, and a wide screen with the field of the whole card width at the ratio of FIELD_WIDTH to FIELD_HEIGHT */
export const fieldSizes = (): FieldSize[] => CARDS.map(({ win, card }) => fieldAt(win, card));

/**
 * whether a canvas is laid out on the narrow stage: with a camera, when the canvas is as tall as it is wide (the columns stand
 * under 900 pixels); without one, when it is under NARROW_WIDTH pixels wide
 */
export const stackedOn = (camera: boolean, width: number, height: number): boolean => (camera ? height >= width : width < NARROW_WIDTH);
