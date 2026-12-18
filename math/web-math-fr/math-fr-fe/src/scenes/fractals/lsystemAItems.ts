import { sBox, sFrame, sLine, withAlpha } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { lineMark } from "@/scenes/stage/measure";
import { drawText } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { sizeOf } from "@/scenes/stage/type";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { INK_TINT, KIND_TINT, PITCH, frameMark, wordsOf } from "@/scenes/fractals/lsystemKit";
import { parseRules } from "@/systems/lsystem";

/**
 * the parts of steps 1 to 11 of the page on rewriting systems that only the first half of the chapter draws: a thread of cells of two kinds, the rows of words of
 * a growing thread with a cell under each letter and a line from each letter to the letters it became, an arc for the angle of a turn, and the lines that join the sides of a
 * curve to the letters of the word that stands for them. every text on these pictures that is a sentence is made by the sheet; the items draw only letters
 */

// the side of the small cell in sides of the large one, and the gap between cells
const SMALL = 0.55;
const GAP = 0.2;
// how far under a cell its letter stands, in heights of the text
const LETTER_DROP = 0.9;

// --- a thread of cells ---

export type ChainProps = "x" | "y" | "u";

/** how wide the thread of a word is when its large cell has the side `u`: a large cell A, a small cell B, and a gap between two */
export const chainWidth = (text: string, u: number): number => {
  const small = [...text].filter((c) => c === "B").length;
  return u * (text.length - small + SMALL * small + GAP * (text.length - 1));
};
/** the side of the large cell that makes the thread of a word as wide as a room, but no larger than `most` */
export const chainSide = (text: string, room: number, most: number): number => Math.min(most, room / chainWidth(text, 1));

const CHAINS = new Map<string, CustomItem<ChainProps>>();

/** the cells of a word in a row, a large one for A and a small one for B, each with its letter under it, centred at (`x`, `y`); `u` is the side of the large cell */
export function chainItem(text: string): CustomItem<ChainProps> {
  const known = CHAINS.get(text);
  if (known) return known;
  const item: CustomItem<ChainProps> = {
    kind: "custom",
    props: ["x", "y", "u"],
    draw: ({ pen, st }: Ctx, p: Record<ChainProps, number>) => {
      const size = sizeOf(st, "main");
      let at = p.x - chainWidth(text, p.u) / 2;
      for (const letter of text) {
        const side = letter === "A" ? p.u : p.u * SMALL;
        sBox(pen, st, at, p.y - side / 2, at + side, p.y + side / 2, KIND_TINT(letter));
        drawText(pen, st, letter, at + side / 2, p.y - p.u / 2 - size * LETTER_DROP, KIND_TINT(letter), "center", size);
        at += side + p.u * GAP;
      }
    },
    marks: ({ st }: Ctx, p: Record<ChainProps, number>) => {
      const [size, width] = [sizeOf(st, "main"), chainWidth(text, p.u)];
      return [{ box: { x0: p.x - width / 2, y0: p.y - p.u / 2 - size * (LETTER_DROP + 0.6), x1: p.x + width / 2, y1: p.y + p.u / 2 } }];
    },
  };
  CHAINS.set(text, item);
  return item;
}

// --- the rows of a growing thread ---

export type GrowthProps = "x0" | "y0" | "x1" | "y1" | "n" | "lit";

// the share of the room under a letter that a cell may take, the share of a column a cell may take, and the room kept over a row of cells for the lines
const CELL_SHARE = 0.78;
const COLUMN_SHARE = 0.75;
const LETTER_ROOM = 1.25;
// the fewest rows and letters a layout is made for, and the height of a row in heights of its text: a letter, the room under it for a cell and the room of the lines
const LEAST_ROWS = 2;
const LEAST_COLUMNS = 5;
const ROW_NEED = 2.2;
// the opacity of a row: the first row is always there, a later row comes in as the number of passes reaches it
const rowAlpha = (n: number, k: number): number => (k === 0 ? 1 : Math.max(0, Math.min(1, n - k + 1)));

const GROWTHS = new Map<string, CustomItem<GrowthProps>>();

/** the frames round the letters of the first row, when they are lit: each is one column wide, as corners */
function litFrames(p: Record<GrowthProps, number>, letters: number, column: number, size: number, top: number): [number, number, number, number][] {
  if (p.lit <= 0.5) return [];
  const mid = (p.x0 + p.x1) / 2;
  return Array.from({ length: letters }, (_, j): [number, number, number, number] => {
    const x = mid + (j - (letters - 1) / 2) * column;
    return [x - column * 0.4, top - size * 1.1, x + column * 0.4, top + size * 0.1];
  });
}

/** where the rows of a growth stand in a box on a stage: the size of the text, the side of a large cell, the room of a row and of a column, and the top of each row */
export function growthLayout(box: { x0: number; y0: number; x1: number; y1: number }, rows: number, longest: number, size: number, total = Math.ceil(rows)): { side: number; rowHigh: number; column: number; tops: number[] } {
  const rowHigh = (box.y1 - box.y0) / rows;
  const column = (box.x1 - box.x0) / longest;
  const side = Math.min(COLUMN_SHARE * column, Math.max(0.5 * size, CELL_SHARE * rowHigh - LETTER_ROOM * size));
  return { side, rowHigh, column, tops: Array.from({ length: total }, (_, k) => box.y1 - k * rowHigh) };
}

/**
 * the first `rows` words of a system in rows one under another, each letter with its cell under it and a line from each letter to the letters it was rewritten to; the rows come in
 * as `n` passes are reached, and with `lit` the letters of the first row are in frames. `big` sets the letters in the large text of a record and not in the text of a number
 */
export function growthItem(key: string, axiom: string, rulesText: string, rows: number, big: boolean): CustomItem<GrowthProps> {
  const known = GROWTHS.get(key);
  if (known) return known;
  const words = wordsOf(axiom, rulesText, rows - 1);
  const rules = parseRules(rulesText);
  // the layout follows the rows that are in: the room of a row and a column is that of the rows and letters there are now, never smaller than that of two rows of five letters, so the
  // first rows stand as large as the cells of a step with two rows; the large letters of a record give way to the letters of a number only when the rows in sight no longer fit in the box
  const lay = (p: Record<GrowthProps, number>, st: Ctx["st"]) => {
    const n = Math.max(0, Math.min(rows - 1, p.n));
    const [lower, upper] = [Math.floor(n), Math.ceil(n)];
    const length = words[lower].length + (words[upper].length - words[lower].length) * (n - lower);
    const [inSight, shownRows] = [Math.max(LEAST_ROWS, n + 1), Math.max(LEAST_ROWS, Math.ceil(n - 1e-9) + 1)];
    const main = sizeOf(st, "main");
    const size = big && shownRows * ROW_NEED * main <= p.y1 - p.y0 ? main : sizeOf(st, "number");
    return { size, ...growthLayout(p, inSight, Math.max(LEAST_COLUMNS, length), size, rows) };
  };
  const centre = (p: Record<GrowthProps, number>): number => (p.x0 + p.x1) / 2;
  const item: CustomItem<GrowthProps> = {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "n", "lit"],
    defaults: { n: 0, lit: 0 },
    draw: ({ pen, st }: Ctx, p: Record<GrowthProps, number>) => {
      const { size, side, column, tops } = lay(p, st);
      words.forEach((text, k) => {
        withAlpha(pen, rowAlpha(p.n, k), () => {
          const x = (j: number): number => centre(p) + (j - (text.length - 1) / 2) * column;
          [...text].forEach((letter, j) => {
            const cell = letter === "A" ? side : side * SMALL;
            const cellY = tops[k] - size * LETTER_ROOM - side / 2;
            drawText(pen, st, letter, x(j), tops[k] - size / 2, INK_TINT(letter), "center", size);
            sBox(pen, st, x(j) - cell / 2, cellY - cell / 2, x(j) + cell / 2, cellY + cell / 2, KIND_TINT(letter));
          });
          if (k === 0) for (const [x0, y0, x1, y1] of litFrames(p, text.length, column, size, tops[0])) sFrame(pen, st, x0, y0, x1, y1, ROLE_TONES.two(), 1.5);
          if (k === 0) return;
          // the lines from each letter of the row before to the letters it became in this one
          const before = words[k - 1];
          const [fromY, toY] = [tops[k - 1] - size * LETTER_ROOM - side, tops[k]];
          let child = 0;
          [...before].forEach((letter, j) => {
            const made = rules[letter] ?? letter;
            const px = centre(p) + (j - (before.length - 1) / 2) * column;
            for (let c = 0; c < made.length; c += 1) sLine(pen, st, [[px, fromY], [x(child + c), toY]], ROLE_TONES.muted(), 1);
            child += made.length;
          });
        });
      });
    },
    marks: ({ st }: Ctx, p: Record<GrowthProps, number>) => {
      const { size, side, column, tops } = lay(p, st);
      const rowsHeld: Mark[] = words.flatMap((text, k) =>
        rowAlpha(p.n, k) < 0.05
          ? []
          : [{ box: { x0: centre(p) - (text.length * column) / 2, y0: tops[k] - size * LETTER_ROOM - side, x1: centre(p) + (text.length * column) / 2, y1: tops[k] } }],
      );
      return [...rowsHeld, ...litFrames(p, words[0].length, column, size, tops[0]).map(([x0, y0, x1, y1]): Mark => frameMark(x0, y0, x1, y1, st))];
    },
  };
  GROWTHS.set(key, item);
  return item;
}

// --- an arc, and the lines from a curve to a word ---

export type ArcProps = "x" | "y" | "r" | "a0" | "a1";
const ARC_POINTS = 24;

/** the arc of a circle of radius `r` about (`x`, `y`) from the direction `a0` to `a1`, in degrees counted left from the right */
export const arcItem = (colour: () => string, weight: number): CustomItem<ArcProps> => {
  const pointsOf = (p: Record<ArcProps, number>): Point[] =>
    Array.from({ length: ARC_POINTS + 1 }, (_, i): Point => {
      const a = ((p.a0 + ((p.a1 - p.a0) * i) / ARC_POINTS) * Math.PI) / 180;
      return [p.x + p.r * Math.cos(a), p.y + p.r * Math.sin(a)];
    });
  return {
    kind: "custom",
    props: ["x", "y", "r", "a0", "a1"],
    draw: ({ pen, st }: Ctx, p: Record<ArcProps, number>) => sLine(pen, st, pointsOf(p), colour(), weight),
    marks: ({ st }: Ctx, p: Record<ArcProps, number>) => [lineMark(pointsOf(p), st, weight)],
  };
};

export type JoinProps = "x" | "y" | "a0" | "b0" | "a1" | "b1" | "a2" | "b2" | "a3" | "b3";
const JOINS = new Map<string, CustomItem<JoinProps>>();

/**
 * four lines, each from a point (`a0`, `b0` to `a3`, `b3`) to the top of a letter of a word of `count` letters centred at (`x`, `y`): the letters named by `at`, in order.
 * they stand for the four sides of a curve and the four letters F that were rewritten from one
 */
export function joinsItem(at: readonly number[], count: number): CustomItem<JoinProps> {
  const key = `${at.join()}|${count}`;
  const known = JOINS.get(key);
  if (known) return known;
  const ends = (p: Record<JoinProps, number>, size: number): [Point, Point][] =>
    at.map((letter, i): [Point, Point] => [
      [p[`a${i}` as JoinProps], p[`b${i}` as JoinProps]],
      [p.x + (letter - (count - 1) / 2) * PITCH * size, p.y + size * 0.75],
    ]);
  const item: CustomItem<JoinProps> = {
    kind: "custom",
    props: ["x", "y", "a0", "b0", "a1", "b1", "a2", "b2", "a3", "b3"],
    draw: ({ pen, st }: Ctx, p: Record<JoinProps, number>) => {
      for (const pair of ends(p, sizeOf(st, "main"))) sLine(pen, st, pair, ROLE_TONES.muted(), 1);
    },
    marks: ({ st }: Ctx, p: Record<JoinProps, number>) => ends(p, sizeOf(st, "main")).map((pair) => lineMark(pair, st, 1)),
  };
  JOINS.set(key, item);
  return item;
}
