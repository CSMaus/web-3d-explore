import { INK, MUTED } from "@/lib/draw";
import { L } from "@/lib/lang";
import { sLine, sText } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { half, roomOf, segmentBoxes } from "@/scenes/stage/place";
import type { Box, Mark } from "@/scenes/stage/place";
import type { Ctx, CustomItem } from "@/scenes/stage/types";

// the years the waves run over, the step of a wave in years, and the weight of the axes
export const YEARS = 90;
export const TICK_EVERY = 10;
const WAVE_STEP = 0.25;
const AXIS_WEIGHT = 1;
const TICK_LENGTH = 1.2;
export const TICK_DROP = 4;
const TICK_SIZE = 2.2;
// the numbers up the side of a wave: their distance from the axis, and the length of the mark beside each
const VALUE_GAP = 1.6;
const VALUE_MARK = 0.8;
const SHOWN = 0.5;
// the bracket between two peaks: the half height of its end marks, its weight, and the gap before its words
const BRACKET_END = 1.6;
const BRACKET_WEIGHT = 2;
const BRACKET_GAP = 3.5;

type Own = "x0" | "x1" | "y0" | "y1" | "up" | "span" | "values" | "nx" | "ny";

/** the wave a value makes over the years: the value at a year, the values at the foot and top of the box, the step of the numbers up the side, its name, its colour and weight */
export type Wave = { value: (year: number) => number; range: () => [number, number]; step: number; name: () => string; colour: () => string; weight: number };

const wavePts = (p: Record<Own, number>, w: Wave): Point[] => {
  const out: Point[] = [];
  const last = Math.min(p.up, p.span, YEARS);
  const [lo, hi] = w.range();
  const at = (year: number): Point => [p.x0 + (year / p.span) * (p.x1 - p.x0), p.y0 + ((w.value(year) - lo) / (hi - lo)) * (p.y1 - p.y0)];
  if (last <= 0) return out;
  for (let year = 0; year < last; year += WAVE_STEP) out.push(at(year));
  out.push(at(last));
  return out;
};

const axisPts = (p: Record<Own, number>): Point[] => [[p.x0, p.y1], [p.x0, p.y0], [p.x1, p.y0]];

/** the numbers up the side of a wave: each whole step of value inside the box, with the height it stands at */
const valueTicks = (p: Record<Own, number>, w: Wave): { text: string; y: number }[] => {
  const [lo, hi] = w.range();
  const out: { text: string; y: number }[] = [];
  for (let k = Math.ceil(lo / w.step); k * w.step <= hi; k += 1) out.push({ text: String(k * w.step), y: p.y0 + ((k * w.step - lo) / (hi - lo)) * (p.y1 - p.y0) });
  return out;
};

/** the box of a text that starts at a place and runs right, centred on its height */
const leftBox = (pen: Ctx["pen"], st: Ctx["st"], s: string, x: number, y: number, size: number): Box => {
  const { w, h } = roomOf(pen, st, s, size);
  return { x0: x, y0: y - h / 2, x1: x + w, y1: y + h / 2 };
};

/**
 * a graph of a count over the years in a box, with its two axes, the numbers up its side and its name at (nx, ny); the curve is drawn
 * from the left as far as `up` years, and the box holds `span` years. the numbers and the name show only while `values` is on
 */
export const waveOf = (w: Wave): CustomItem<Own> => ({
  kind: "custom",
  props: ["x0", "x1", "y0", "y1", "up", "span", "values", "nx", "ny"],
  draw: ({ pen, st }: Ctx, p: Record<Own, number>) => {
    sLine(pen, st, axisPts(p), MUTED, AXIS_WEIGHT);
    if (p.values > SHOWN) {
      for (const tick of valueTicks(p, w)) {
        sLine(pen, st, [[p.x0 - VALUE_MARK, tick.y], [p.x0, tick.y]], MUTED, AXIS_WEIGHT);
        sText(pen, st, tick.text, p.x0 - VALUE_GAP, tick.y, MUTED, "right", TICK_SIZE);
      }
      sText(pen, st, w.name(), p.nx, p.ny, w.colour(), "left", TICK_SIZE);
    }
    const pts = wavePts(p, w);
    if (pts.length > 1) sLine(pen, st, pts, w.colour(), w.weight);
  },
  marks: ({ pen, st }: Ctx, p: Record<Own, number>): Mark[] => [
    { pts: axisPts(p), r: half(st, AXIS_WEIGHT) },
    ...segmentBoxes(wavePts(p, w), half(st, w.weight), 8),
    ...(p.values > SHOWN
      ? [
          { box: leftBox(pen, st, w.name(), p.nx, p.ny, TICK_SIZE) },
          ...valueTicks(p, w).flatMap((tick): Mark[] => {
            const { w: width, h } = roomOf(pen, st, tick.text, TICK_SIZE);
            return [
              { pts: [[p.x0 - VALUE_MARK, tick.y], [p.x0, tick.y]], r: half(st, AXIS_WEIGHT) },
              { box: { x0: p.x0 - VALUE_GAP - width, y0: tick.y - h / 2, x1: p.x0 - VALUE_GAP, y1: tick.y + h / 2 } },
            ];
          }),
        ]
      : []),
  ],
});

type Ticks = "x0" | "x1" | "y" | "span" | "lx";
const tickYears = Array.from({ length: YEARS / TICK_EVERY + 1 }, (_, k) => k * TICK_EVERY);

/**
 * the years under a graph: a mark at every ten along a line from x0 to x1 at height y, the number beside every mark but the first, and the
 * word for the years at lx on the row of the numbers; the line holds `span` years
 */
export const yearsOf: CustomItem<Ticks> = {
  kind: "custom",
  props: ["x0", "x1", "y", "span", "lx"],
  draw: ({ pen, st }: Ctx, p: Record<Ticks, number>) => {
    for (const year of tickYears.filter((v) => v <= p.span)) {
      const x = p.x0 + (year / p.span) * (p.x1 - p.x0);
      sLine(pen, st, [[x, p.y], [x, p.y - TICK_LENGTH]], MUTED, AXIS_WEIGHT);
      if (year > 0) sText(pen, st, String(year), x, p.y - TICK_DROP, MUTED, "center", TICK_SIZE);
    }
    sText(pen, st, L("Years"), p.lx, p.y - TICK_DROP, MUTED, "left", TICK_SIZE);
  },
  marks: ({ pen, st }: Ctx, p: Record<Ticks, number>): Mark[] => [
    { box: leftBox(pen, st, L("Years"), p.lx, p.y - TICK_DROP, TICK_SIZE) },
    ...tickYears
      .filter((year) => year <= p.span)
      .flatMap((year): Mark[] => {
        const x = p.x0 + (year / p.span) * (p.x1 - p.x0);
        const mark: Mark = { pts: [[x, p.y], [x, p.y - TICK_LENGTH]], r: half(st, AXIS_WEIGHT) };
        if (year === 0) return [mark];
        const { w, h } = roomOf(pen, st, String(year), TICK_SIZE);
        return [mark, { box: { x0: x - w / 2, y0: p.y - TICK_DROP - h / 2, x1: x + w / 2, y1: p.y - TICK_DROP + h / 2 } }];
      }),
  ],
};

type Span = "x0" | "x1" | "y";
const bracketPts = (p: Record<Span, number>): Point[][] => [
  [[p.x0, p.y], [p.x1, p.y]],
  [[p.x0, p.y - BRACKET_END], [p.x0, p.y + BRACKET_END]],
  [[p.x1, p.y - BRACKET_END], [p.x1, p.y + BRACKET_END]],
];

/** a bracket from one place along a line to another at height y, with a short mark across each end, and the words for what it measures to its right */
export const bracketOf: CustomItem<Span> = {
  kind: "custom",
  props: ["x0", "x1", "y"],
  draw: ({ pen, st }: Ctx, p: Record<Span, number>) => {
    for (const line of bracketPts(p)) sLine(pen, st, line, INK, BRACKET_WEIGHT);
    sText(pen, st, L("Lynx later"), Math.max(p.x0, p.x1) + BRACKET_GAP, p.y, INK, "left", TICK_SIZE);
  },
  marks: ({ pen, st }: Ctx, p: Record<Span, number>): Mark[] => [
    ...bracketPts(p).map((pts): Mark => ({ pts, r: half(st, BRACKET_WEIGHT) })),
    { box: leftBox(pen, st, L("Lynx later"), Math.max(p.x0, p.x1) + BRACKET_GAP, p.y, TICK_SIZE) },
  ],
};
