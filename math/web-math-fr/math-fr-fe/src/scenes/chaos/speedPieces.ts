import { ALERT, PATH, PLAIN, QUIET, SPEED, TIME } from "@/scenes/chaos/speedColours";
import type { Tone } from "@/scenes/chaos/speedColours";
import { plain } from "@/scenes/chaos/speedNumber";
import { arrived, itemOf, plated, spot, widthOf } from "@/scenes/chaos/speedShapes";
import type { Shape, Size, Values } from "@/scenes/chaos/speedShapes";
import type { Point } from "@/scenes/stage/geometry";
import { fit } from "@/scenes/stage/place";
import { pixelsOf } from "@/scenes/stage/type";

/**
 * the shared items of the page that stand for things: the road and the car, the odometer, the speedometer and the road
 * sign. every one is posed by `x` and `y` (the centre of its box on the stage) and `k` (its scale). every property has a declared
 * default: `x` and `y` the centre of the wide stage, `k` 1, the road's `span` 80, every other 0, which means none
 */

// the road: one unit of its own for a metre, metre 0 at the left, a mark every 20 metres, 80 metres at the most
export const ROAD_SIZE: Size = { w: 90, h: 16 };
const ROAD_UNIT = 1;
const ROAD_FROM = -40;
const ROAD_MOST = 80;
export const ROAD_MARK = 20;
const ROAD_WEIGHT = 2;
const TRACK_WEIGHT = 3;
// the clear room of a mark's number, in pixels and least stage units: the tick, then the number's centre
const TICK_PX = 6;
const TICK_LEAST = 0.8;
const NUMBER_PX = 22;
const NUMBER_LEAST = 3;

/** where a metre of the road stands, for a link, a tie or a label: the place of the road and the metres from its start */
export const roadAt = (p: Partial<Values>, metre: number): Point => spot(p, ROAD_FROM + metre * ROAD_UNIT, 0);

/** where the painted track of a car ends, for a tie: the place of the road its car has reached (the pose's `at`, in metres, 0 where the pose leaves it out) */
export const trackEnd = (p: Partial<Values>): Point => roadAt(p, p.at ?? 0);

/**
 * the road seen from the side. `span` is the metres it is drawn for (80 by default); `stamps` is how many time marks
 * `1`, `2`, `3` stand above the marks 20, 40 and 60, each coming in as the count passes it
 */
export const road = itemOf(["x", "y", "k", "span", "stamps"], ({ st }, p) => {
  const span = p.span || ROAD_MOST;
  const at = (m: number) => spot(p, ROAD_FROM + m * ROAD_UNIT, 0);
  const tick = fit(st, TICK_LEAST, TICK_PX);
  const num = fit(st, NUMBER_LEAST, NUMBER_PX);
  const marks = Array.from({ length: Math.floor(span / ROAD_MARK) + 1 }, (_, i) => i * ROAD_MARK);
  const shapes: Shape[] = [{ kind: "line", pts: [at(0), at(span)], tone: QUIET, weight: ROAD_WEIGHT }];
  for (const m of marks) {
    const [x, y] = at(m);
    shapes.push({ kind: "line", pts: [[x, y], [x, y - tick]], tone: QUIET });
    shapes.push({ kind: "text", s: plain(m), at: [x, y - num], tone: PATH });
    if (m > 0) shapes.push({ kind: "text", s: plain(m / ROAD_MARK), at: [x, y + num], tone: TIME, a: arrived(p.stamps, m / ROAD_MARK - 1) });
  }
  return shapes;
}, { span: ROAD_MOST });

// the car: a body and two wheels, its box about 8 units wide on the road
const CAR_BODY: Point[] = [[-4, 0.8], [4, 0.8], [4, 2.6], [2, 2.6], [1, 4], [-2.5, 4], [-3.5, 2.6], [-4, 2.6], [-4, 0.8]];
const CAR_WHEELS: Point[] = [[-2.5, 0.8], [2.5, 0.8]];
const CAR_WEIGHT = 2;
const WHEEL_PX = 3;
export const CAR_SIZE: Size = { w: 8, h: 4 };

/**
 * a car in the frame of the road (the same `x`, `y` and `k` as the road): `at` is the metres it has covered, `track`
 * the opacity of the stretch of road behind it, from the start, in the colour of the way. with `bare` at 1 it stands
 * at `x` and `y` alone, as a mark of colour, and `at` and `track` do nothing
 */
export const carOf = (tone: Tone) =>
  itemOf(["x", "y", "k", "at", "track", "bare"], (_, p) => {
    const centre = p.bare >= 1 ? ([p.x, p.y] as Point) : spot(p, ROAD_FROM + p.at * ROAD_UNIT, 0);
    const onto = (b: Point): Point => [centre[0] + p.k * b[0], centre[1] + p.k * b[1]];
    const shapes: Shape[] = [{ kind: "line", pts: CAR_BODY.map(onto), tone, weight: CAR_WEIGHT }];
    for (const w of CAR_WHEELS) shapes.push({ kind: "dot", at: onto(w), r: WHEEL_PX, tone });
    if (p.bare < 1) shapes.push({ kind: "line", pts: [spot(p, ROAD_FROM, 0), spot(p, ROAD_FROM + p.at * ROAD_UNIT, 0)], tone: PATH, weight: TRACK_WEIGHT, a: p.track });
    return shapes;
  });
export const car = carOf(PLAIN);

// the odometer: a compact window fitted to its number, which is as large as a main record; the unit place stands right after the window
export const ODO_SIZE: Size = { w: 14, h: 7 };
const ODO_WEIGHT = 1;
const ODO_PAD_PX = 6;
const ODO_UNIT = 11;

/** where the unit of the odometer's number stands, right after its window: the centre of the word that names it */
export const odoUnit = (p: Partial<Values>): Point => spot(p, ODO_UNIT, 0);

/** the odometer: a window as small as its number allows, with the number `value`, in metres, at the size of a main record */
export const odo = itemOf(["x", "y", "k", "value"], (ctx, p) => {
  const { st } = ctx;
  const s = plain(Math.round(p.value));
  const pad = fit(st, 0, ODO_PAD_PX);
  const [hw, hh] = [widthOf(ctx, s, "reading") / 2 + pad, pixelsOf(st, "reading") / st.unit / 2 + pad];
  const box: Point[] = [[p.x - hw, p.y - hh], [p.x + hw, p.y - hh], [p.x + hw, p.y + hh], [p.x - hw, p.y + hh], [p.x - hw, p.y - hh]];
  return [
    { kind: "line", pts: box, tone: PLAIN, weight: ODO_WEIGHT },
    { kind: "text", s, at: [p.x, p.y], tone: PATH, role: "reading" },
  ];
});

// the speedometer: a dial of a half circle from 0 to 30 metres a second with a thick arc, a tick at every number (every 10) and the numbers
// outside the arc; while `second` is 1 an inner arc of its own, apart from the outer one, carries the kilometres an hour (3.6 times as
// many) with its numbers outside it. the needle runs from the hub to the outer arc and the reading stands large under the hub
// its box is the arc, the hub on the bottom edge; the numbers beyond the arc, the hub and the reading under it are text of a fixed size in pixels,
// so the box gives their room (`Size.room`), and a frame is filled by the arc and that text together
const DIAL_NUMBER_WIDTHS = 0.6;
// the reading under the hub is a number and a half high
const READING_GROW = 1.5;
export const DIAL_SIZE: Size = {
  w: 40,
  h: 20,
  room: (t) => ({ l: NUMBER_PX + DIAL_NUMBER_WIDTHS * t.number, r: NUMBER_PX + DIAL_NUMBER_WIDTHS * t.number, t: NUMBER_PX + t.number / 2, b: HUB_PX + READ_GAP_PX + READING_GROW * t.number }),
};
export const DIAL_MOST = 30;
export const DIAL_STEP = 10;
const DIAL_R = 20;
const DIAL_HUB = -10;
const DIAL_ARC = 24;
const DIAL_INNER = 0.58;
const DIAL_KMH = 3.6;
const ARC_PX = 3;
const INNER_ARC_PX = 2;
const DIAL_TICK_PX = 6;
const DIAL_TICK_WEIGHT = 1;
const INNER_GAP_PX = 36;
const INNER_LEAST = 0.25;
const NEEDLE_PX = 2;
const HUB_PX = 5;
const TIP_PX = 4;
const READ_GAP_PX = 6;

const angleOf = (v: number): number => Math.PI * (1 - v / DIAL_MOST);

/** where a speed stands on the outer scale (or the inner one) of a speedometer, for a tie or a label */
export const dialAt = (p: Partial<Values>, v: number, inner = false): Point => {
  const a = angleOf(v);
  const r = DIAL_R * (inner ? DIAL_INNER : 1);
  return spot(p, r * Math.cos(a), DIAL_HUB + r * Math.sin(a));
};

// the reading stands this far under the hub, ends this far right of it and its unit stands this far right of it, in the item's own units
const DIAL_READ = 4;
const DIAL_READ_X = -1;
const DIAL_UNIT = 13;
const DIAL_END_DROP = 5;

/** where the number of the reading stands, under the hub of a speedometer, for a tie that ends on the number */
export const dialReading = (p: Partial<Values>): Point => spot(p, DIAL_READ_X, DIAL_HUB - DIAL_READ);

/** where the unit of the reading stands, beside the number: the centre of the word that names it */
export const dialUnit = (p: Partial<Values>): Point => spot(p, DIAL_UNIT, DIAL_HUB - DIAL_READ);

/** where the unit of a scale stands, at its end under the last number: the outer scale, or the inner one, the centre of the word that names it */
export const dialEnd = (p: Partial<Values>, inner = false): Point => spot(p, DIAL_R * (inner ? DIAL_INNER : 1), DIAL_HUB - DIAL_END_DROP);

/** the speedometer: the needle at the speed `v`, the second scale in kilometres an hour at `second` 1, and the reading under the hub unless `quiet` is 1 */
export const speedo = itemOf(["x", "y", "k", "v", "second", "quiet"], (ctx, p) => {
  const { st } = ctx;
  const hub = spot(p, 0, DIAL_HUB);
  const out = fit(st, NUMBER_LEAST, NUMBER_PX);
  const ticks = fit(st, 0, DIAL_TICK_PX);
  const arcHalf = fit(st, 0, ARC_PX / 2);
  const rOut = DIAL_R * p.k;
  const rIn = Math.max(rOut * INNER_LEAST, Math.min(rOut * DIAL_INNER, rOut - fit(st, 0, INNER_GAP_PX)));
  const at = (v: number, r: number): Point => [hub[0] + r * Math.cos(angleOf(v)), hub[1] + r * Math.sin(angleOf(v))];
  const arc = (r: number): Point[] => Array.from({ length: DIAL_ARC + 1 }, (_, i): Point => at((DIAL_MOST * i) / DIAL_ARC, r));
  const marks = Array.from({ length: Math.floor(DIAL_MOST / DIAL_STEP) + 1 }, (_, i) => i * DIAL_STEP);
  const shapes: Shape[] = [{ kind: "line", pts: arc(rOut), tone: QUIET, weight: ARC_PX }];
  shapes.push({ kind: "line", pts: arc(rIn), tone: QUIET, weight: INNER_ARC_PX, a: p.second });
  for (const v of marks) {
    shapes.push({ kind: "line", pts: [at(v, rOut - arcHalf), at(v, rOut + ticks)], tone: PLAIN, weight: DIAL_TICK_WEIGHT });
    shapes.push({ kind: "text", s: plain(v), at: at(v, rOut + out), tone: SPEED });
    shapes.push({ kind: "line", pts: [at(v, rIn - arcHalf / 2), at(v, rIn + ticks)], tone: PLAIN, weight: DIAL_TICK_WEIGHT, a: p.second });
  }
  shapes.push({ kind: "line", pts: [hub, at(p.v, rOut)], tone: PLAIN, weight: NEEDLE_PX });
  shapes.push({ kind: "dot", at: at(p.v, rOut), r: TIP_PX, tone: SPEED });
  for (const v of marks) plated(ctx, shapes, plain(Math.round(v * DIAL_KMH)), at(v, rIn + out), SPEED, p.second);
  shapes.push({ kind: "dot", at: hub, r: HUB_PX, tone: PLAIN });
  const read = Math.max(DIAL_READ * p.k, (HUB_PX + pixelsOf(st, "reading") / 2 + READ_GAP_PX) / st.unit);
  shapes.push({ kind: "text", s: plain(p.v), at: [hub[0] + p.k * DIAL_READ_X, hub[1] - read], tone: SPEED, role: "reading", a: 1 - p.quiet });
  return shapes;
});

// the road sign of a slope: a warning triangle with a red border on a post, with the percent written inside
export const SIGN_SIZE: Size = { w: 14, h: 20 };
const SIGN_HEIGHT = 0.866;
const SIGN_POST = 0.3;
const SIGN_BORDER_PX = 3;
const POST_PX = 2;
const SIGN_TEXT_SHARE = 0.5;
const SIGN_TEXT_AT = 0.33;

/** the road sign: a triangle with a red border on a post, with `10 %` in it; it is as large as `k` makes it, and never so small that its text leaves it */
export const sign = itemOf(["x", "y", "k"], (ctx, p) => {
  const s = "10 %";
  const side = Math.max(SIGN_SIZE.w * p.k, widthOf(ctx, s, "number") / SIGN_TEXT_SHARE);
  const [high, post] = [side * SIGN_HEIGHT, side * SIGN_POST];
  // the whole sign is centred on its box: the triangle above, the post under it
  const base = p.y - (high + post) / 2 + post;
  const [left, right, top]: Point[] = [[p.x - side / 2, base], [p.x + side / 2, base], [p.x, base + high]];
  const shapes: Shape[] = [
    { kind: "line", pts: [[p.x, base], [p.x, base - post]], tone: PLAIN, weight: POST_PX },
    { kind: "line", pts: [left, right, top, left], tone: ALERT, weight: SIGN_BORDER_PX },
  ];
  plated(ctx, shapes, s, [p.x, base + high * SIGN_TEXT_AT], PLAIN, 1);
  return shapes;
});
