import { INK, MUTED, TWO } from "@/lib/draw";
import { sLine } from "@/scenes/kit";
import { drawArrow } from "@/scenes/stage/arrow";
import type { Point } from "@/scenes/stage/geometry";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { Ctx, CustomItem } from "@/scenes/stage/types";

// a swing seen from the side: the height of its beam, the length of its rope, the half width of the beam and of the seat
export const PIVOT_Y = 68;
const ROD = 24;
const BEAM = 6;
const SEAT_W = 6;
const SEAT_WEIGHT = 4;
const BEAM_WEIGHT = 2;
const ROPE_WEIGHT = 1;
const ARROW_WEIGHT = 2;
// how long the arrow of speed is for a speed of one, at full size
const ARROW_K = 4;
const LEAST = 0.01;

type Own = "x" | "k" | "ang" | "vel" | "arrow";

/** where the seat of a swing hangs, and the arrow of its speed from the seat's edge to its tip, along the way the seat moves */
export function swingAt(p: Record<Own, number>) {
  const seat: Point = [p.x + Math.sin(p.ang) * ROD * p.k, PIVOT_Y - Math.cos(p.ang) * ROD * p.k];
  const sign = p.vel < 0 ? -1 : 1;
  const along: Point = [Math.cos(p.ang), Math.sin(p.ang)];
  const way: Point = [sign * along[0], sign * along[1]];
  const w = (SEAT_W / 2) * p.k;
  const from: Point = [seat[0] + way[0] * w, seat[1] + way[1] * w];
  const len = Math.abs(p.vel) * ARROW_K * p.k * p.arrow;
  const tip: Point = [from[0] + way[0] * len, from[1] + way[1] * len];
  return { seat, along, w, from, tip, len };
}

/** the seat of a swing: its two ends */
const seatEnds = (s: ReturnType<typeof swingAt>): Point[] => [
  [s.seat[0] - s.along[0] * s.w, s.seat[1] - s.along[1] * s.w],
  [s.seat[0] + s.along[0] * s.w, s.seat[1] + s.along[1] * s.w],
];

/** a swing: its beam, rope and seat at an angle, and its speed as an arrow along the way the seat moves */
export const swingItem: CustomItem<Own> = {
  kind: "custom",
  props: ["x", "k", "ang", "vel", "arrow"],
  draw: ({ pen, st }: Ctx, p: Record<Own, number>) => {
    if (p.k < LEAST) return;
    const s = swingAt(p);
    sLine(pen, st, [[p.x - BEAM * p.k, PIVOT_Y], [p.x + BEAM * p.k, PIVOT_Y]], MUTED, BEAM_WEIGHT);
    sLine(pen, st, [[p.x, PIVOT_Y], s.seat], INK, ROPE_WEIGHT);
    sLine(pen, st, seatEnds(s), INK, SEAT_WEIGHT);
    if (p.arrow > LEAST) drawArrow(pen, st, s.from, s.tip, TWO, ARROW_WEIGHT);
  },
  marks: ({ st }: Ctx, p: Record<Own, number>): Mark[] => {
    if (p.k < LEAST) return [];
    const s = swingAt(p);
    return [
      { pts: [[p.x - BEAM * p.k, PIVOT_Y], [p.x + BEAM * p.k, PIVOT_Y]], r: half(st, BEAM_WEIGHT) },
      { pts: [[p.x, PIVOT_Y], s.seat], r: half(st, ROPE_WEIGHT) },
      { pts: seatEnds(s), r: half(st, SEAT_WEIGHT) },
      ...(p.arrow > LEAST ? [{ pts: [s.from, s.tip], r: half(st, ARROW_WEIGHT) }] : []),
    ];
  },
};

/** the lowest the seat of a swing of this size reaches, under its beam */
export const seatLow = (k: number) => PIVOT_Y - ROD * k;
