import { boxOf, copiesLineOf, heightOf, lineOf, nameGap } from "@/scenes/fractals/dimensionKit";
import type { Where } from "@/scenes/fractals/dimensionKit";
import { arrowOf } from "@/scenes/stage/arrow";
import type { Point } from "@/scenes/stage/geometry";
import { labelOf } from "@/scenes/stage/items";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import { REAL_COASTS, modelCoastOf } from "@/systems/dimension";
import { kochPoints } from "@/systems/similar";

/**
 * the things the steps of both halves of the page on dimension stand on: a text that keeps its name from step to step (so it stays where it is), the Koch curve beside
 * its enlargement of three times, made of the four copies it is made of, with its arrow and the numbers of the copies. the first half builds them, the second half
 * names the same items again
 */

/** the steps of the Koch curve drawn: fine enough that the curve is smooth at the size of the picture */
export const KOCH_DRAWN = 5;
/** the height of the Koch curve over its width */
export const KOCH_HEIGHT = Math.sqrt(3) / 6;

/** a literal text, a notation such as `×3`, that stands under one name on every step that names it, so it stays where it stands */
export function stayLit(s: Sheet, name: string, text: string, x: number, y: number, o: Base & { tone?: Tone; align?: CanvasTextAlign } = {}): string {
  const { tone, align, ...base } = o;
  return s.use(name, labelOf(ROLE_TONES[tone ?? "ink"], align ?? "center"), { x, y, text }, base);
}

/** a label of the approved texts that stands under one name on every step that names it */
export function stayLabel(s: Sheet, name: string, id: string, x: number, y: number, o: Base & { tone?: Tone; align?: CanvasTextAlign } = {}): string {
  s.book.words.add(id);
  s.words.add(id);
  return stayLit(s, name, s.book.word(id), x, y, { tone: "muted", ...o });
}

// --- the model coasts ---

/** the model coasts of the three real coasts, each as a line in the unit of its width: the same walk, rougher with the dimension, and the coast of Britain is the coast of chapter 1 */
export const COAST_LINES = Object.fromEntries(REAL_COASTS.map((c) => [c.id, lineOf(modelCoastOf(c.dimension).pts, ROLE_TONES.one, 2)])) as Record<(typeof REAL_COASTS)[number]["id"], ReturnType<typeof lineOf>>;

// --- the Koch curve and its enlargement ---

// where the pair stands: on a wide stage at the left (the panel of the step is at the right), on a phone at the top (the panel under it)
export const KOCH_AREA: Where = { wide: [3, 67, 10, 62], narrow: [4, 96, 2, 34] };
// the room between the curve and its enlargement, in stage units, for the arrow and the sign of the enlargement
const ARROW_ROOM = 9;
const ARROW_SPACE = 1.2;
const KOCH_WEIGHTS = { small: 1.5, big: 2 };
// the outward direction of each of the four sides of the first step: the first and last lie flat, the middle two rise on either side
const OUT: Point[] = [[0, -1], [-Math.sqrt(3) / 2, 0.5], [Math.sqrt(3) / 2, 0.5], [0, -1]];

const SMALL = lineOf(kochPoints(KOCH_DRAWN), ROLE_TONES.one, KOCH_WEIGHTS.small);
const BIG = copiesLineOf(kochPoints(KOCH_DRAWN), ROLE_TONES.two, KOCH_WEIGHTS.big);

export type KochPair = { small: string; big: string; arrow: string; sign: string; width: number; x0: number; y0: number; bigX0: number; box: Box };

/**
 * the Koch curve (one) and its enlargement of three times (two) side by side, the enlargement drawn as the four copies of the curve it is made of, with an arrow from one to the other
 * and the sign of the enlargement over it; the same items on every step that names them. `side` makes the pair a side item
 */
export function kochPair(s: Sheet, o: { side?: number } = {}): KochPair {
  const area = boxOf(s, KOCH_AREA);
  const [num, gap, lab] = [heightOf(s, "number"), nameGap(s), heightOf(s, "label")];
  const [w, h] = [area.x1 - area.x0, area.y1 - area.y0];
  // the curve is as wide as the room across and as the room up and down allows, which keeps the numbers of the copies clear of the edge
  const unit = Math.min((w - ARROW_ROOM) / 4, (h - 2 * (num + 2 * gap)) / (3 * KOCH_HEIGHT));
  const x0 = area.x0 + (w - (4 * unit + ARROW_ROOM)) / 2;
  const base = (area.y0 + area.y1) / 2 - (3 * KOCH_HEIGHT * unit) / 2;
  const bigX0 = x0 + unit + ARROW_ROOM;
  const side = o.side === undefined ? {} : { side: o.side };
  const small = s.use("koch_small", SMALL, { x0, y0: base, x1: x0 + unit }, side);
  const big = s.use("koch_big", BIG, { x0: bigX0, y0: base, x1: bigX0 + 3 * unit }, side);
  const arrowY = base + (KOCH_HEIGHT * unit) / 2;
  const arrow = s.use("koch_arrow", arrowOf(ROLE_TONES.sky, 1.5), { x0: x0 + unit + ARROW_SPACE, y0: arrowY, x1: bigX0 - ARROW_SPACE, y1: arrowY }, side);
  const sign = stayLit(s, "koch_sign", "×3", x0 + unit + ARROW_ROOM / 2, arrowY + gap + lab / 2, { tone: "sky", ...side });
  return { small, big, arrow, sign, width: unit, x0, y0: base, bigX0, box: area };
}

/** the numbers 1 to 4 on the four copies of the enlargement: a flat copy has its number under it, a tilted one beside it, clear of the side by half the text across the side and a gap */
export function copyNumbers(s: Sheet, pair: KochPair, o: Base = {}): string[] {
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const sides = kochPoints(1);
  const scale = 3 * pair.width;
  return OUT.map(([nx, ny], i) => {
    const mid: Point = [(sides[i][0] + sides[i + 1][0]) / 2, (sides[i][1] + sides[i + 1][1]) / 2];
    // the text of a number is about a glyph wide, a number high; a tilted copy has its teeth on the outside, a third of the height of the whole curve
    const teeth = nx === 0 ? 0 : (KOCH_HEIGHT * scale) / 3;
    const away = (Math.abs(nx) * num * 0.6) / 2 + (Math.abs(ny) * num) / 2 + gap + teeth;
    return s.num(pair.bigX0 + mid[0] * scale + nx * away, pair.y0 + mid[1] * scale + ny * away, i + 1, { whole: true, tone: "two", ...o });
  });
}
