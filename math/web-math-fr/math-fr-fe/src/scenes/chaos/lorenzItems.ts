import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { sBox, sFrame, sLine, sRing, sText } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Mark } from "@/scenes/stage/place";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { GAP, SAMPLE, STRONG, heatNear, lossTimes, partedAt, sharedAt, splitShared, startDigits, wingsOf, xAt } from "@/systems/lorenzStory";

/** the drawings of the Lorenz page's own items: the rolling layer, the two starts as numbers, and the tapes of time */
type Point = [number, number];

// the time the tapes and the scale of the page show, and where the time axis stands across the stage
export const TIME_SPAN = 32;
export const AXIS_X0 = 37;
export const AXIS_X1 = 96;
export const timeX = (t: number) => AXIS_X0 + (t / TIME_SPAN) * (AXIS_X1 - AXIS_X0);
// the scale of the forecast times shows only the last stretch of time, so its marks stand wide apart
export const SCALE_FROM = 20;
export const scaleTimeX = (t: number) => AXIS_X0 + ((t - SCALE_FROM) / (TIME_SPAN - SCALE_FROM)) * (AXIS_X1 - AXIS_X0);
/** the three heights the names and rows along the foot of the picture stand at */
export const SLOT_Y = { top: 17, mid: 11.5, low: 6 };

const SIZE = 2.2;
const THIN = 1;
const CURVE = 2;
const HOT = 3;
const COOL = 2;

// the layer of fluid: its box, the radius of the roll, the spokes and the arrows
const LAYER = { x0: 4, y0: 52, x1: 34, y1: 72 };
const ROLL_R = 8.5;
const SPOKES = 4;
const SPOKE = 0.85;
const ARROW_LEN = 7;
const HEAT_NAME_X = 1.2;
const HEAT_NAME_RISE = 1.9;
const HEAD = 1.3;
const HEAD_ANGLE = 0.5;
const QUIET_SPIN = 0.3;
const LAYER_NAME_Y = 49;
const LAYER_SPIN_Y = 45.5;
const LAYER_FOOT = 44.2;
const LAYER_MID = (LAYER.x0 + LAYER.x1) / 2;

/** an arrow from a point along a direction, as long as `len`, its head back along the line */
function arrow(pen: Ctx["pen"], st: Stage, from: Point, dir: Point, len: number, colour: string) {
  if (Math.abs(len) < 0.05) return;
  const r = Math.hypot(dir[0], dir[1]) || 1;
  const d: Point = [(dir[0] / r) * Math.sign(len), (dir[1] / r) * Math.sign(len)];
  const tip: Point = [from[0] + d[0] * Math.abs(len), from[1] + d[1] * Math.abs(len)];
  const angle = Math.atan2(d[1], d[0]);
  const head = Math.min(HEAD, Math.abs(len) / 2);
  sLine(pen, st, [from, tip], colour, CURVE);
  for (const side of [-1, 1]) {
    const a = angle + Math.PI + side * HEAD_ANGLE;
    sLine(pen, st, [tip, [tip[0] + Math.cos(a) * head, tip[1] + Math.sin(a) * head]], colour, CURVE);
  }
}

/** the layer of fluid seen from the side: heated along the bottom, cooled along the top, the roll inside it turning, and the way it turns in words */
export const rollItem: CustomItem<"angle" | "spin"> = {
  kind: "custom",
  props: ["angle", "spin"],
  draw: ({ pen, st }: Ctx, p: Record<"angle" | "spin", number>) => {
    const cx = LAYER_MID;
    const cy = (LAYER.y0 + LAYER.y1) / 2;
    sFrame(pen, st, LAYER.x0, LAYER.y0, LAYER.x1, LAYER.y1, MUTED, THIN);
    sLine(pen, st, [[LAYER.x0, LAYER.y0], [LAYER.x1, LAYER.y0]], TWO, HOT);
    sLine(pen, st, [[LAYER.x0, LAYER.y1], [LAYER.x1, LAYER.y1]], SKY, COOL);
    sRing(pen, st, cx, cy, ROLL_R, INK, THIN);
    for (let k = 0; k < SPOKES; k += 1) {
      const a = p.angle + (k * 2 * Math.PI) / SPOKES;
      sLine(pen, st, [[cx, cy], [cx + Math.cos(a) * ROLL_R * SPOKE, cy + Math.sin(a) * ROLL_R * SPOKE]], MUTED, THIN);
    }
    sText(pen, st, L("Hot"), LAYER.x0 + HEAT_NAME_X, LAYER.y0 + HEAT_NAME_RISE, TWO, "left", SIZE);
    sText(pen, st, L("Cool"), LAYER.x0 + HEAT_NAME_X, LAYER.y1 - HEAT_NAME_RISE, SKY, "left", SIZE);
    const len = ARROW_LEN * p.spin;
    arrow(pen, st, [cx + ROLL_R, cy - len / 2], [0, 1], len, INK);
    arrow(pen, st, [cx - ROLL_R, cy + len / 2], [0, -1], len, INK);
    sText(pen, st, L("Heated from below"), cx, LAYER_NAME_Y, MUTED, "center", SIZE);
    if (Math.abs(p.spin) > QUIET_SPIN) sText(pen, st, p.spin > 0 ? L("Rolls anticlockwise") : L("Rolls clockwise"), cx, LAYER_SPIN_Y, INK, "center", SIZE);
  },
  marks: () => [{ box: { x0: LAYER.x0, y0: LAYER_FOOT, x1: LAYER.x1, y1: LAYER.y1 } }],
};

// the two starts as numbers: four rows of text and one of the digits shared, in the left column
const NUMBERS = { x: 4, first: 41, firstNo: 37.6, second: 33.6, secondNo: 30.2, shared: 26 };
const NUMBERS_BOX = { x0: 3, y0: 24.8, x1: 37, y1: 42.2 };

/** the first number of each start; the digits the two still share are in the page's ink, the rest in the second start's colour */
export const digitsItem: CustomItem<"t" | "heat"> = {
  kind: "custom",
  props: ["t", "heat"],
  draw: ({ pen, st }: Ctx, p: Record<"t" | "heat", number>) => {
    const rho = heatNear(p.heat);
    const shared = sharedAt(rho, p.t);
    const row = (name: string, nameY: number, noY: number, gap: number, own: string) => {
      sText(pen, st, name, NUMBERS.x, nameY, own, "left", SIZE);
      const [head, tail] = splitShared(xAt(rho, gap, p.t), shared);
      sText(pen, st, head, NUMBERS.x, noY, INK, "left", SIZE);
      sText(pen, st, tail, NUMBERS.x + pen.ctx.measureText(head).width / st.unit, noY, own, "left", SIZE);
    };
    row(L("First start"), NUMBERS.first, NUMBERS.firstNo, 0, ONE);
    row(L("Second start"), NUMBERS.second, NUMBERS.secondNo, GAP, TWO);
    sText(pen, st, L("Digits shared: {{n}}", { n: shared }), NUMBERS.x, NUMBERS.shared, MUTED, "left", SIZE);
  },
  marks: () => [{ box: NUMBERS_BOX }],
};

// the tapes: two rows of bands, each band the wing a start is on, and the row of the digits lost
const ROW_Y = { first: SLOT_Y.top, second: SLOT_Y.low };
const BAND = 2.6;
const TAPE_TOP = 21;
const TAPE_BOX = { x0: AXIS_X0 - 1, y0: ROW_Y.second - BAND / 2 - 1, x1: AXIS_X1 + 1, y1: TAPE_TOP };
const LEGEND_Y = (ROW_Y.first + ROW_Y.second) / 2;
const SWATCH = 1.8;
const SWATCH_GAP = 1.2;
const LEGEND_STEP = 33;
const PARTED_Y = 19.4;
const PARTED_REACH = 2.4;
const WINGS_COLOURS = { right: ONE, left: SKY };

/** a row of bands, one for each wing the path is on, up to a time */
function band(pen: Ctx["pen"], st: Stage, y: number, wings: Int8Array, upTo: number) {
  const end = Math.min(wings.length - 1, Math.floor(upTo / SAMPLE));
  let from = 0;
  for (let i = 1; i <= end + 1; i += 1) {
    if (i > end || wings[i] !== wings[from]) {
      const colour = wings[from] > 0 ? WINGS_COLOURS.right : WINGS_COLOURS.left;
      sBox(pen, st, timeX(from * SAMPLE), y - BAND / 2, timeX(Math.min(i * SAMPLE, upTo)), y + BAND / 2, colour);
      from = i;
    }
  }
}

/**
 * two rows of bands against time, up to the times t1 and t2. with `other` at 0 both rows are the first start;
 * with it at 1 the second row is the second start, and the place where the two part for good is marked on both
 */
export const tapeItem: CustomItem<"t1" | "t2" | "other"> = {
  kind: "custom",
  props: ["t1", "t2", "other"],
  draw: ({ pen, st }: Ctx, p: Record<"t1" | "t2" | "other", number>) => {
    const rho = STRONG;
    const second = p.other > 0.5 ? GAP : 0;
    band(pen, st, ROW_Y.first, wingsOf(rho, 0), p.t1);
    band(pen, st, ROW_Y.second, wingsOf(rho, second), p.t2);
    const parted = partedAt(rho);
    if (second > 0 && Math.min(p.t1, p.t2) >= parted) {
      sLine(pen, st, [[timeX(parted), ROW_Y.second - PARTED_REACH], [timeX(parted), ROW_Y.first + PARTED_REACH]], INK, CURVE);
      sText(pen, st, L("Parted"), timeX(parted), PARTED_Y, INK, "center", SIZE);
    }
    [[WINGS_COLOURS.right, L("Anticlockwise")], [WINGS_COLOURS.left, L("Clockwise")]].forEach(([colour, name], i) => {
      const x = AXIS_X0 + i * LEGEND_STEP;
      sBox(pen, st, x, LEGEND_Y - SWATCH / 2, x + SWATCH, LEGEND_Y + SWATCH / 2, colour);
      sText(pen, st, name, x + SWATCH + SWATCH_GAP, LEGEND_Y, MUTED, "left", SIZE);
    });
  },
  marks: (): Mark[] => [{ box: TAPE_BOX }],
};

// the tape of the digits lost: a line against time, a tick where each digit is lost, and the digits left written over it
const LOST_Y = SLOT_Y.mid;
const LOST_TICK = 1.4;
const LOST_NUMBER = 3.4;
const LOST_LIFT = 3;
const LOST_NEAR = 1.6;
const LOST_BOX = { x0: AXIS_X0 - 1, y0: LOST_Y - LOST_TICK - 1, x1: AXIS_X1 + 1, y1: LOST_Y + LOST_NUMBER + LOST_LIFT + 1.4 };

/** the line of time up to t, with a tick and the digits still shared at each moment a digit was lost */
export const lostItem: CustomItem<"t" | "heat"> = {
  kind: "custom",
  props: ["t", "heat"],
  draw: ({ pen, st }: Ctx, p: Record<"t" | "heat", number>) => {
    const rho = heatNear(p.heat);
    sLine(pen, st, [[timeX(0), LOST_Y], [timeX(TIME_SPAN), LOST_Y]], MUTED, THIN);
    sLine(pen, st, [[timeX(0), LOST_Y], [timeX(Math.min(p.t, TIME_SPAN)), LOST_Y]], INK, CURVE);
    const times = lossTimes(rho);
    times.forEach((time, i) => {
      if (time > p.t) return;
      // a number whose neighbour in time stands close is lifted, so the two never overlap
      const close = i > 0 && time - times[i - 1] < LOST_NEAR;
      sLine(pen, st, [[timeX(time), LOST_Y - LOST_TICK], [timeX(time), LOST_Y + LOST_TICK + (close ? LOST_LIFT : 0)]], TWO, CURVE);
      sText(pen, st, String(startDigits() - 1 - i), timeX(time), LOST_Y + LOST_NUMBER + (close ? LOST_LIFT : 0), TWO, "center", SIZE);
    });
  },
  marks: (): Mark[] => [{ box: LOST_BOX }],
};
