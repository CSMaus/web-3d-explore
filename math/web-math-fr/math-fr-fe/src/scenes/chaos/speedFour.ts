import { AFTER, BEFORE, PATH, PLAIN, QUIET, SIZES, SPEED, TEXT_PX, TIME, formulaOf, frameArea, gapTable, graphEdge, hillRows, liveTex, liveWith, pathPoint, placeIn, plotIn, odoUnit, sectionPoint, spot, tablePose, texOf, unitsOf } from "@/scenes/chaos/speedShared";
import type { Frame, Part, Size, Tone, Values } from "@/scenes/chaos/speedShared";
import { plain } from "@/scenes/chaos/speedNumber";
import { itemOf, wrapText } from "@/scenes/chaos/speedShapes";
import { word } from "@/scenes/chaos/speedText";
import type { Point } from "@/scenes/stage/geometry";
import { dotOf, labelOf, segmentOf } from "@/scenes/stage/items";
import type { Act, Cue, Items, Link, Pose, Step, StepLayout } from "@/scenes/stage/types";
import {
  BRAKE_START,
  BRAKE_STOP,
  CLIMB_RISE,
  CLIMB_RUN,
  GAPS_METRES,
  PIECES,
  STEP_IDS,
  brakeSpeed,
  brakeWay,
  hillBack,
  hillForward,
  sumEnd,
  sumStart,
} from "@/systems/derivative";

/**
 * steps 23 to 28 of the page on the derivative (slope, hill, corner, back, sums, next): the steps, the items of their own,
 * their acts and their links, in the shape the page file takes. an own item's name starts with `d` and a capital (dTie, dRow),
 * so it cannot meet the name of an item of another group. the shared items are in speedShared.ts. on the narrow field there are no ties.
 * the act `halve` is the button `halve` of the step sums: the number of times the pieces of time have been halved, 0 to 2
 */
const FIRST = 22;
const LAST = 28;
const HALVE_START = 0;

// the width of a glyph and the height of a line of a formula, in heights of its text
const GLYPH_EM: Record<string, number> = { " ": 0.3, ".": 0.28, "−": 0.6, "÷": 0.6, "×": 0.6, "=": 0.6, "+": 0.6 };
const GLYPH_DEFAULT = 0.55;
const LINE_EM = 1.3;
const FRACTION_EM = 2.4;
const LEG_WEIGHT = 2;
const LINE_WEIGHT = 2;
// how long a drawing share takes
const DRAW_S = 0.8;
// the distances in pixels: between a name and what it names, over a number's half height
const NAME_GAP_PX = 6;
const HALF_NUMBER_PX = 7;

type Draft = Record<string, Record<string, number | string>>;
type Built = { pose: Draft; cues: Cue<Items>[] };
const asPose = (d: Draft): Pose<Items> => d as unknown as Pose<Items>;
// the share of the times written in this file at which the cues of a step play: the picture is whole about five seconds after the entry
const PACE = 0.6;
const cue = (at: number, item: string, prop: string, to: number, over = DRAW_S): Cue<Items> => ({ at: at * PACE, item, prop, to, over });
const text = (narrow: boolean) => (narrow ? TEXT_PX.narrow : TEXT_PX.wide);
const pick = <T,>(narrow: boolean, wide: T, tight: T): T => (narrow ? tight : wide);

// a part of a formula and what it shows, for its width
type Piece = { part: Part; show: string };
const num = (v: number, tone?: Tone): Piece => ({ part: [plain(v), tone], show: plain(v) });
const op = (tex: string, show: string): Piece => ({ part: [tex], show });
const emOf = (s: string): number => [...s].reduce((sum, c) => sum + (GLYPH_EM[c] ?? GLYPH_DEFAULT), 0);
const emSum = (pieces: Piece[]): number => pieces.reduce((s, p) => s + emOf(p.show), 0);

type FormulaPose = Record<string, number | string> & { x: number; y: number; w: number; h: number };

/**
 * the pose of a formula centred in a frame: a record (`main`) in the main text size, a line of calculation (`number`) in the size of a calculation;
 * its tex is read each frame, so it follows the theme
 */
function formulaAt(narrow: boolean, pieces: Piece[], frame: Frame, floor: "main" | "number" = "main", fraction = false): FormulaPose {
  const a = frameArea(narrow, frame);
  const t = text(narrow);
  const scale = floor === "main" ? 1 : t.calc / t.main;
  const [w1, h1] = [unitsOf(narrow, emSum(pieces) * t.main), unitsOf(narrow, (fraction ? FRACTION_EM : LINE_EM) * t.main)];
  return liveTex({ x: a.x, y: a.y, w: w1 * scale, h: h1 * scale, scale }, () => texOf(pieces.map((p) => p.part)));
}

/** a point of the field given in percent from its left and from its top */
const pt = (n: boolean, x: number, y: number): Point => {
  const a = frameArea(n, [x, x, y, y]);
  return [a.x, a.y];
};

/** the same pose with its centre moved */
const movedTo = (pose: FormulaPose, at: Point, extra: Record<string, number> = {}): FormulaPose => liveWith(pose, { x: at[0], y: at[1], ...extra }) as FormulaPose;

// the vessel with a drug and the empty axes of the step next
const VESSEL: Size = { w: 52, h: 48 };
const VESSEL_WALL = { left: -26, right: -2, base: -20, top: 20 };
const VESSEL_BRACKET = 2;
const VESSEL_TICK = 1.5;
const ARROW_FROM = 8;
const ARROW_LEAST = 4;
const ARROW_MOST = 16;
const ARROW_HEAD = 1.6;
const OUTLET = -12;
const LEVEL_MID = 0.6;
const LEVEL_SWING = 0.4;
const LEVEL_LOOP_S = 6;
const levelY = (level: number): number => VESSEL_WALL.base + (VESSEL_WALL.top - VESSEL_WALL.base) * level;

/** the vessel: `level` (0 to 1, given by a link) is how full it is; `arrow` shows the arrow of the speed at which the drug leaves, which follows the level */
const vessel = itemOf(["x", "y", "k", "level", "arrow"], (_ctx, p) => {
  const at = (x: number, y: number) => spot(p, x, y);
  const w = VESSEL_WALL;
  const length = ARROW_LEAST + (ARROW_MOST - ARROW_LEAST) * p.level;
  const head = ARROW_HEAD;
  const tip = at(ARROW_FROM + length, OUTLET);
  return [
    { kind: "fill", from: at(w.left, w.base), to: at(w.right, levelY(p.level)), tone: PATH, a: 0.5 },
    { kind: "line", pts: [at(w.left, w.top), at(w.left, w.base), at(w.right, w.base), at(w.right, w.top)], tone: QUIET, weight: LEG_WEIGHT },
    { kind: "line", pts: [at(VESSEL_BRACKET + VESSEL_TICK, w.base), at(VESSEL_BRACKET, w.base), at(VESSEL_BRACKET, levelY(p.level)), at(VESSEL_BRACKET + VESSEL_TICK, levelY(p.level))], tone: SPEED, weight: LEG_WEIGHT },
    { kind: "line", pts: [at(VESSEL_BRACKET, OUTLET), at(ARROW_FROM, OUTLET)], tone: SPEED, dash: true, a: p.arrow },
    { kind: "line", pts: [at(ARROW_FROM, OUTLET), tip], tone: SPEED, weight: LINE_WEIGHT, a: p.arrow },
    { kind: "line", pts: [at(ARROW_FROM + length - head, OUTLET + head), tip, at(ARROW_FROM + length - head, OUTLET - head)], tone: SPEED, weight: LEG_WEIGHT, a: p.arrow },
  ];
});

const EMPTY: Size = { w: 26, h: 32 };
// where a point of the empty axes stands, as shares of the plot area, for its labels
const emptyAt = (p: Values, u: number, v: number): Point => [p.x + (u - 0.5) * p.w, p.y + (v - 0.5) * p.h];

/** the empty axes of the quantity of the drug over time, with a question mark where the curve would stand; posed by `x`, `y` and the plot area `w` and `h` */
const empty = itemOf(
  ["x", "y", "k", "w", "h"],
  (_ctx, p) => {
    const at = (u: number, v: number) => emptyAt(p, u, v);
    return [
      { kind: "line", pts: [at(0, 0), at(1, 0)], tone: QUIET },
      { kind: "line", pts: [at(0, 0), at(0, 1)], tone: QUIET },
      { kind: "text", s: "?", at: at(0.5, 0.5), tone: PLAIN, role: "main" },
    ];
  },
  { w: EMPTY.w, h: EMPTY.h },
);

/** a sentence written in lines inside a width `w` (stage units), centred on `x` and `y`, in the label size */
const sentence = itemOf(["x", "y", "k", "w"], (ctx, p) => {
  const lines = wrapText(ctx, word("answer"), "label", p.w);
  const high = unitsOf(ctx.st.narrow, text(ctx.st.narrow).label) * 1.4;
  return lines.map((s, i) => ({ kind: "text" as const, s, at: [p.x, p.y + ((lines.length - 1) / 2 - i) * high] as Point, tone: PLAIN, role: "label" as const }));
});

// the tables of the hill: the gaps in metres, the change of height, the change of height over the gap, with their heads and sides named by the tables
const HEADS = ["Δx", "Δh", "Δh ÷ Δx"];
const HILL_HEADS = ["col.xgap", "col.hchange", "col.hrate"];
const FORWARD = gapTable(hillRows(true), HEADS, AFTER, { heads: HILL_HEADS, side: () => "side.fwd" });
const BACKWARD = gapTable(hillRows(false), HEADS, BEFORE, { heads: HILL_HEADS, side: () => "side.back" });

export const ITEMS_FOUR: Items = {
  dVessel: vessel,
  dEmpty: empty,
  dAnswer: sentence,
  dFwdTab: FORWARD.item,
  dBackTab: BACKWARD.item,
  dCrossA: segmentOf(BEFORE, LEG_WEIGHT),
  dCrossB: segmentOf(BEFORE, LEG_WEIGHT),
  dBackDot: dotOf(PATH),
  dCalc: formulaOf(PLAIN),
  dDer: formulaOf(PLAIN),
  dRateA: formulaOf(PLAIN),
  dRateB: formulaOf(PLAIN),
  dSumOver: formulaOf(PLAIN),
  dSumUnder: formulaOf(PLAIN),
  dGrade: labelOf(PLAIN, "left"),
  dKink: labelOf(PLAIN, "left"),
  dUnitM: labelOf(PLAIN, "center"),
  dAmount: labelOf(PLAIN, "left"),
  dAxisTime: labelOf(PLAIN, "right"),
  dLeave: labelOf(PLAIN, "center"),
};

type Raw = { id: string; layout: StepLayout; hero: string[]; build: (narrow: boolean) => Built; acts?: string[] };

const stepOf = ({ id, layout, hero, build, acts }: Raw): Step<Items> => {
  const wide = build(false);
  const narrow = build(true);
  // what the wide field shows and the narrow one leaves out is hidden there, as the narrow pose lies over the wide one
  for (const name of Object.keys(wide.pose)) if (!(name in narrow.pose)) narrow.pose[name] = { alpha: 0 };
  return { id, layout, hero, pose: asPose(wide.pose), narrow: asPose(narrow.pose), cues: wide.cues, narrowCues: narrow.cues, ...(acts ? { acts } : {}) };
};

// the section graph in its three kinds, as `section` of speedGraphs.ts names them: `fn` 0 the road, 1 the hill, 2 the ball
const ROAD = 0;
const HILL = 1;
const BALL = 2;
// the room the numbers of the graphs need at the right of the plot, in number heights: the last number of the axis, then the number of the rise
const END_ROOM = 1;
const RISE_ROOM = 2;
const NAMED = { nameV: 1, nameT: 1 };

// the even slope: the cut takes the left two thirds, the calculation, its name and the sign the right third
const SLOPE_FRAME = { road: [3, 66, 10, 96], calc: [66, 94, 24, 44], sign: [74, 92, 50, 96] } as const;
const SLOPE_TIGHT = { road: [4, 96, 30, 92], calc: [4, 50, 4, 26], sign: [74, 98, 3, 27] } as const;

function slopeBuild(n: boolean): Built {
  const fr = pick<Record<"road" | "calc" | "sign", Frame>>(n, SLOPE_FRAME, SLOPE_TIGHT);
  const road = { ...plotIn(n, fr.road, graphEdge(n, RISE_ROOM)), fn: ROAD, ...NAMED };
  const pieces = [num(CLIMB_RISE, PATH), op("\\div", " ÷ "), num(CLIMB_RUN, TIME), op("=", " = "), num(CLIMB_RISE / CLIMB_RUN, SPEED)];
  const calc = formulaAt(n, pieces, fr.calc, "number");
  const sign = placeIn(n, fr.sign, SIZES.sign);
  const pose: Draft = {
    section: { ...road, curve: 0, tri: 0, tags: 0 },
    dCalc: liveWith(calc, { alpha: 0 }),
    sign: { ...sign, alpha: 0 },
    dGrade: { text: word("grade.name"), x: calc.x + calc.w / 2 + unitsOf(n, NAME_GAP_PX), y: calc.y, alpha: 0 },
  };
  const cues = [cue(0.6, "section", "curve", 1, 1.2), cue(2, "section", "tri", 1, 1.2), cue(3.2, "section", "tags", 1), cue(3.8, "dCalc", "alpha", 1), cue(4.8, "sign", "alpha", 1), cue(5.4, "dGrade", "alpha", 1)];
  return { pose, cues };
}

// the hill: the height is x times x over 2000, from 0 to 200 metres along and 0 to 20 up. on the wide field the two tables stand side by side
const HILL_AT = 100;
const HILL_SLOPE = (hillForward(HILL_AT, GAPS_METRES[2]) + hillBack(HILL_AT, GAPS_METRES[2])) / 2;
const HILL_FRAME = { hill: [2, 46, 26, 96], fwd: [50, 98, 30, 80], back: [50, 98, 30, 80], der: [4, 40, 3, 24] } as const;
const HILL_TIGHT = { hill: [4, 96, 3, 46], fwd: [3, 48, 62, 90], back: [52, 97, 62, 90], der: [8, 40, 8, 26] } as const;
// the wide tables stand one under the other at the right, each with its names over it: the room the names take over the row of heads, the room of the rows under it, the margin and the gap between the two, in stage units
const HILL_RUNS = [[GAPS_METRES[1], 1.8], [GAPS_METRES[2], 3.4]] as const;
const HILL_SECOND_DELAY = 0.3;
// the height of a row of the tables of the hill, in pixels
const HILL_ROW_PX = 22;
const HILL_ABOVE = 10.9;
const HILL_BELOW = 9.8;
const HILL_MARGIN = 2.2;
const HILL_GAP = 1;

function hillBuild(n: boolean): Built {
  const fr = pick<Record<"hill" | "fwd" | "back" | "der", Frame>>(n, HILL_FRAME, HILL_TIGHT);
  const map = { ...plotIn(n, fr.hill, graphEdge(n, END_ROOM)), fn: HILL, ...NAMED };
  // the tables of the narrow field keep two columns, the change of height over the gap and the gap
  const tableAt = (frame: Frame, heads?: number) => {
    const own = { ...tablePose(n, frame, n ? 2 : 3), rowGap: unitsOf(n, HILL_ROW_PX), rows: 0, slim: n ? 1 : 0, nameHeads: 0, nameSide: 0 };
    return heads === undefined ? own : { ...own, y: heads - 1.5 * own.rowGap };
  };
  const top = frameArea(n, [0, 100, 0, 0]).y - HILL_MARGIN - HILL_ABOVE;
  const fwd = tableAt(fr.fwd, n ? undefined : top);
  const back = tableAt(fr.back, n ? undefined : top - HILL_BELOW - HILL_GAP - HILL_ABOVE);
  const pieces: Piece[] = [{ part: ["\\frac{dh}{dx}", SPEED], show: "dh" }, op("=", " = "), num(HILL_SLOPE, SPEED)];
  const der = formulaAt(n, pieces, fr.der, "main", true);
  const pose: Draft = {
    section: { ...map, curve: 1, split: 1, splitAt: HILL_AT, mark: 1, markAt: HILL_AT, runs: 0, fwd: GAPS_METRES[0], back: GAPS_METRES[0], tan: 0 },
    dFwdTab: fwd,
    dBackTab: back,
    dDer: liveWith(der, { alpha: 0 }),
  };
  const cues: Cue<Items>[] = [
    cue(0.8, "dFwdTab", "rows", 1),
    cue(0.8, "dBackTab", "rows", 1),
    cue(1.4, "section", "runs", 1),
    cue(1.4, "dFwdTab", "nameHeads", 1),
    cue(1.4, "dBackTab", "nameHeads", 1),
    // the side names are as wide as a table and wider, so the phone leaves them out: the colour of each table tells the side
    ...(n ? [] : [cue(1.4, "dFwdTab", "nameSide", 1), cue(1.4, "dBackTab", "nameSide", 1)]),
  ];
  HILL_RUNS.forEach(([gap, at], i) => {
    cues.push(cue(at, "section", "fwd", gap, 1.2), cue(at + HILL_SECOND_DELAY, "section", "back", gap, 1.2));
    cues.push(cue(at + 0.2, "dFwdTab", "rows", i + 2), cue(at + 0.5, "dBackTab", "rows", i + 2));
  });
  cues.push(cue(5.2, "section", "tan", 1, 1), cue(5.8, "dDer", "alpha", 1));
  return { pose, cues };
}

// the corner: the height of a bouncing ball, a straight way down and a straight way up, and the ball beside the graph
const CORNER_FRAME: Frame = [3, 95, 10, 94];
const CORNER_TIGHT: Frame = [4, 97, 4, 94];
const BALL_HIT = 1;
const BALL_END = 2;
// the top of the height axis, a step over the highest point, so the number of the top leg stands clear of the name of the axis
const BALL_TOP = 4;
const BALL_LOOP_S = 6;
// where the name of the kink stands: beside the point (1, 0), right of the vertical leg, in the row of the numbers of the time axis; the pixels right of the point
const KINK_RIGHT_PX = 14;
const KINK_DOWN_PX = 22;
// where the two steepness numbers stand beside their lines
const RATE_AT = { down: { t: 0.22, v: 0.8 }, up: { t: 1.3, v: 2.3 } };
// the lane of the ball beside the plot and its big point, in pixels, as `section` draws them
const LANE_PX = 36;
const LANE_POINT_PX = 7;

function cornerBuild(n: boolean): Built {
  const map = { ...plotIn(n, pick(n, CORNER_FRAME, CORNER_TIGHT), { ...graphEdge(n), r: LANE_PX + LANE_POINT_PX + 4 }), fn: BALL, ...NAMED };
  const kink = sectionPoint(map, BALL_HIT, 0);
  const [down, up] = [sectionPoint(map, RATE_AT.down.t, RATE_AT.down.v), sectionPoint(map, RATE_AT.up.t, RATE_AT.up.v)];
  const rate = (v: number, tone: Tone, at: Point): FormulaPose => liveWith(formulaAt(n, [num(v, tone)], [0, 0, 0, 0], "main"), { x: at[0], y: at[1], alpha: 0 }) as FormulaPose;
  const pose: Draft = {
    section: { ...map, yMax: BALL_TOP, markAt: BALL_HIT, tri2From: BALL_HIT, tri2To: BALL_END, triTo: BALL_HIT },
    dRateA: rate(-3, BEFORE, down),
    dRateB: rate(3, AFTER, up),
    dKink: { x: kink[0] + unitsOf(n, KINK_RIGHT_PX), y: kink[1] - unitsOf(n, KINK_DOWN_PX), text: word("kink.name"), alpha: 0 },
  };
  const cues = [
    cue(1.5, "section", "tri", 1, 0.6),
    cue(2.1, "section", "tags", 1, 0.6),
    cue(2.1, "dRateA", "alpha", 1, 0.6),
    cue(3.7, "section", "tri2", 1, 0.6),
    cue(4.3, "section", "tags2", 1, 0.6),
    cue(4.3, "dRateB", "alpha", 1, 0.6),
    cue(5, "section", "mark", 1),
    cue(5, "dKink", "alpha", 1),
    cue(5.6, "section", "follow", 1),
  ];
  return { pose, cues };
}

// the step back: the speed graph and the axes of the way
const BACK_FRAME = { speed: [3, 42, 30, 94], path: [46, 97, 14, 94], calc: [50, 90, 3, 14], trio: [3, 16, 3, 28] } as const;
const BACK_TIGHT = { speed: [4, 96, 3, 40], path: [4, 96, 55, 97], calc: [10, 90, 43, 52], trio: [4, 30, 3, 25] } as const;
const BACK_PATH_MOST = 100;
const BACK_PATH_STEP = 20;
const BACK_CROSS = 0.3;
const BACK_CALC_AT = { t: 3.85, v: 92 };
// the pixels from the dot at the end of the true path to the centre of the odometer standing beside it, down and to the left
const ODO_LEFT_PX = 72;
// the scale of the odometer's pose, which only moves its unit
const ODO_K = { wide: 0.4, narrow: 1 };
const ODO_DROP_PX = { wide: 48, narrow: 28 };

/** the values of a graph the pose gives, with the window it leaves at its own: for the points and the ends of its axes */
const windowed = (p: Values, extra: Values = {}): Values => ({ k: 1, tMin: 0, tMax: 0, vMin: 0, vMax: 0, tStep: 0, vStep: 0, ...p, ...extra });

function backBuild(n: boolean): Built {
  const fr = pick<Record<"speed" | "path" | "calc" | "trio", Frame>>(n, BACK_FRAME, BACK_TIGHT);
  const speed = plotIn(n, fr.speed);
  const path = plotIn(n, fr.path);
  const trio = placeIn(n, fr.trio, SIZES.trio);
  const guess = BRAKE_START * BRAKE_STOP;
  const pieces = [num(BRAKE_START, SPEED), op("\\times", " × "), num(BRAKE_STOP, TIME), op("=", " = "), num(guess, PATH)];
  const calc0 = formulaAt(n, pieces, fr.calc, "number");
  const window = windowed(path, { vMax: BACK_PATH_MOST, vStep: BACK_PATH_STEP });
  const real = pathPoint(window, BRAKE_STOP, brakeWay(BRAKE_STOP));
  // wide: the calculation stands over the end of the straight line, its result right over it; narrow: it stands over the graph of the way
  const calc = n ? calc0 : movedTo(calc0, [pathPoint(window, BACK_CALC_AT.t, BACK_CALC_AT.v)[0] - calc0.w / 2, pathPoint(window, BACK_CALC_AT.t, BACK_CALC_AT.v)[1]]);
  const middle = BRAKE_STOP / 2;
  const [crossA, crossB] = [
    [pathPoint(window, middle - BACK_CROSS, guess / 2 - BACK_PATH_STEP / 2), pathPoint(window, middle + BACK_CROSS, guess / 2 + BACK_PATH_STEP / 2)],
    [pathPoint(window, middle - BACK_CROSS, guess / 2 + BACK_PATH_STEP / 2), pathPoint(window, middle + BACK_CROSS, guess / 2 - BACK_PATH_STEP / 2)],
  ];
  const odo = { x: real[0] - unitsOf(n, ODO_LEFT_PX), y: real[1] - unitsOf(n, pick(n, ODO_DROP_PX.wide, ODO_DROP_PX.narrow)), k: pick(n, ODO_K.wide, ODO_K.narrow), value: brakeWay(BRAKE_STOP), alpha: 0 };
  const unit = odoUnit(odo);
  const pose: Draft = {
    speedGraph: { ...speed, level: 0, levelAt: BRAKE_START, ...NAMED },
    pathGraph: { ...path, vMax: BACK_PATH_MOST, vStep: BACK_PATH_STEP, curve: 0, fn: 0, fn2: 1, curve2: 0, to: BRAKE_STOP, mark: 0, ...NAMED },
    dCalc: liveWith(calc, { alpha: 0 }),
    trio: { ...trio, side: 1, alpha: n ? 0 : 1 },
    dCrossA: { x0: crossA[0][0], y0: crossA[0][1], x1: crossA[1][0], y1: crossA[1][1], draw: 0 },
    dCrossB: { x0: crossB[0][0], y0: crossB[0][1], x1: crossB[1][0], y1: crossB[1][1], draw: 0 },
    dBackDot: { x: real[0], y: real[1], size: 4, trail: 0, alpha: 0 },
    odo,
    // the unit sign after the odometer's number is left out on the phone, where the odometer stands close to the end of the curve
    dUnitM: { text: word("unit.m"), x: unit[0], y: unit[1], alpha: 0 },
  };
  const cues = [
    cue(0.8, "speedGraph", "level", 1),
    cue(1.8, "dCalc", "alpha", 1),
    cue(2.8, "pathGraph", "curve2", 1, 1.5),
    cue(5, "dCrossA", "draw", 1, 0.3),
    cue(5.4, "dCrossB", "draw", 1, 0.3),
    cue(5.8, "pathGraph", "curve", 1, 1.5),
    cue(7.3, "dBackDot", "alpha", 1),
    cue(7.3, "odo", "alpha", 1),
    ...(n ? [] : [cue(7.9, "dUnitM", "alpha", 1)]),
  ];
  return { pose, cues };
}

// the step sums: the bars on the speed graph, the sums as formulas and the number line they come to
const SUMS_FRAME = { speed: [3, 56, 4, 62], line: [4, 96, 72, 96], over: [60, 98, 14, 30], under: [60, 98, 38, 54] } as const;
const SUMS_TIGHT = { speed: [4, 96, 3, 46], line: [4, 96, 72, 96], over: [4, 96, 49, 57], under: [4, 96, 58, 66] } as const;
const SUMS_STEP = 5;
// the top of the speed axis of the sums, a step over the highest bar, so the number of that bar stands clear of the name of the axis
const SUMS_TOP = 25;
// the kind of the number line that holds the sums, and the room its end numbers take at each side, in pixels
const LINE_SUMS = 2;
const LINE_END_PX = 22;

/** the parts of a sum line: at the pieces of 1 every number added up, then only the sum */
const sumPieces = (level: number, over: boolean): Piece[] => {
  const piece = PIECES[level];
  const total = over ? sumStart(piece) : sumEnd(piece);
  const tone = over ? BEFORE : AFTER;
  if (level > 0) return [num(total, tone)];
  const terms = Array.from({ length: BRAKE_STOP }, (_, i) => brakeSpeed(over ? i : i + 1));
  const out: Piece[] = [];
  terms.forEach((v, i) => out.push(...(i > 0 ? [op("+", " + ")] : []), num(v, tone)));
  return [...out, op("=", " = "), num(total, tone)];
};

/** the pose of the number line of the sums in a frame: it spans the frame, the numbers at its ends kept inside */
function linePose(n: boolean, frame: Frame): Values {
  const a = frameArea(n, frame, { l: LINE_END_PX, r: LINE_END_PX, t: 0, b: 0 });
  return { x: a.x, y: a.y, w: a.w, k: 1, lo: 0, hi: 0, centre: 0, early: LINE_SUMS };
}

/** the pose of the formulas and the line of the step sums for a level of halving */
function sumsPose(n: boolean, level: number): Draft {
  const fr = pick<Record<"line" | "over" | "under", Frame>>(n, SUMS_FRAME, SUMS_TIGHT);
  const [over, under] = [formulaAt(n, sumPieces(level, true), fr.over, "number"), formulaAt(n, sumPieces(level, false), fr.under, "number")];
  const piece = PIECES[level];
  return { speedGraph: { piece: piece === 1 ? 0 : piece }, numLine: { level }, dSumOver: over, dSumUnder: under };
}

function sumsBuild(n: boolean): Built {
  const fr = pick<Record<"speed" | "line", Frame>>(n, SUMS_FRAME, SUMS_TIGHT);
  const speed = plotIn(n, fr.speed);
  const line = linePose(n, fr.line);
  const first = sumsPose(n, 0);
  const pose: Draft = {
    ...first,
    speedGraph: { ...speed, over: 0, under: 0, tags: n ? 0 : 1, piece: 0, vMax: SUMS_TOP, ...NAMED },
    numLine: { x: line.x, y: line.y, w: line.w, early: LINE_SUMS, tick: SUMS_STEP, level: 0, dim: 1, every: 1, before: 0, after: 0, hole: 0, alpha: 0 },
    dSumOver: liveWith(first.dSumOver as FormulaPose, { alpha: 0 }),
    dSumUnder: liveWith(first.dSumUnder as FormulaPose, { alpha: 0 }),
  };
  const cues = [
    cue(0.6, "speedGraph", "over", 1, 1.2),
    cue(1.4, "speedGraph", "under", 1, 1.2),
    cue(2.6, "dSumOver", "alpha", 1),
    cue(3.2, "dSumUnder", "alpha", 1),
    cue(3.8, "numLine", "alpha", 1),
    cue(4, "numLine", "before", 3, 1.5),
    cue(4, "numLine", "after", 3, 1.5),
    cue(4, "numLine", "hole", 1),
  ];
  return { pose, cues };
}

// the step next: the vessel in the middle, the empty axes at its right, the three small graphs at its left, the answer row along the bottom
const NEXT_FRAME = {
  vessel: [28, 68, 3, 56],
  empty: [74, 97, 10, 60],
  trio: [3, 22, 6, 62],
  dial: [3, 20, 66, 92],
  der: [22, 34, 66, 92],
  answer: [36, 97, 66, 92],
} as const;
const NEXT_TIGHT = {
  vessel: [4, 52, 3, 46],
  empty: [56, 96, 18, 62],
  trio: [3, 27, 4, 56],
  dial: [4, 40, 62, 76],
  der: [50, 90, 62, 76],
  answer: [4, 96, 86, 99],
} as const;
const NEXT_DIAL_AT = brakeSpeed(BRAKE_STOP / 2);
// the scale of the small dial of the answer row, and the pixels the arrow's name stands under the arrow
const NEXT_DIAL_K = { wide: 0.25, narrow: 0.45 };
const LEAVE_DROP_PX = 18;
// the name of the arrow on the phone starts this many percent from the left; a glyph of a label is this many heights of its text wide
const NEXT_NAME_LEFT = 4;
const NAME_GLYPH = 0.6;

function nextBuild(n: boolean): Built {
  const fr = pick<Record<"vessel" | "empty" | "trio" | "dial" | "der" | "answer", Frame>>(n, NEXT_FRAME, NEXT_TIGHT);
  const t = text(n);
  const vessel = placeIn(n, fr.vessel, VESSEL);
  const empty = plotIn(n, fr.empty, { l: 0.5 * t.label, r: t.number, t: 1.9 * t.label, b: 2.2 * t.label });
  const trio = placeIn(n, fr.trio, SIZES.trio);
  const dialAt = frameArea(n, fr.dial);
  const pieces: Piece[] = [{ part: ["\\frac{ds}{dt}"], show: "ds" }];
  const der = formulaAt(n, pieces, fr.der, "main", true);
  const answer = frameArea(n, fr.answer);
  const [top, right] = [emptyAt(empty, 0, 1), emptyAt(empty, 1, 0)];
  const pose: Draft = {
    dVessel: { ...vessel, arrow: 0 },
    dEmpty: { ...empty, alpha: 0 },
    trio: { ...trio, side: 1, alpha: n ? 0 : 1 },
    speedo: { x: dialAt.x, y: dialAt.y, k: pick(n, NEXT_DIAL_K.wide, NEXT_DIAL_K.narrow), v: NEXT_DIAL_AT, second: 0, quiet: 0 },
    derF: liveWith(der, { side: 0 }),
    dAmount: { x: top[0], y: top[1] + unitsOf(n, t.label + HALF_NUMBER_PX), text: word("amount.axis"), alpha: 0 },
    dAxisTime: { x: right[0], y: right[1] - unitsOf(n, t.label + HALF_NUMBER_PX), text: word("axis.time"), alpha: 0 },
    dLeave: { x: n ? pt(n, NEXT_NAME_LEFT, 0)[0] + unitsOf(n, (word("leave.rate").length * NAME_GLYPH * t.label) / 2) : vessel.x + (ARROW_FROM + ARROW_MOST / 2) * vessel.k, y: vessel.y - (VESSEL.h / 2) * vessel.k - unitsOf(n, LEAVE_DROP_PX), text: word("leave.rate"), alpha: 0 },
    dAnswer: { x: answer.x, y: answer.y, w: answer.w },
  };
  const cues = [cue(1.2, "dVessel", "arrow", 1), cue(1.2, "dLeave", "alpha", 1), cue(2.4, "dEmpty", "alpha", 1), cue(2.4, "dAmount", "alpha", 1), cue(2.4, "dAxisTime", "alpha", 1)];
  return { pose, cues };
}

const halveStep = (n: boolean, level: number): Pose<Items> => asPose(sumsPose(n, Math.max(0, Math.min(PIECES.length - 1, Math.round(level)))));

export const ACTS_FOUR: Record<string, Act<Items>> = {
  halve: { start: HALVE_START, pose: (v) => halveStep(false, v), narrow: (v) => halveStep(true, v) },
};

/** the level of the vessel follows the clock, so the vessel empties and fills again without a stop */
const levelOf = (loop: number): number => LEVEL_MID + LEVEL_SWING * Math.cos(2 * Math.PI * loop);

export const LINKS_FOUR: Link<Items>[] = [
  { item: "section", prop: "run", of: (r) => r.loop(BALL_LOOP_S) * BALL_END },
  { item: "dVessel", prop: "level", of: (r) => levelOf(r.loop(LEVEL_LOOP_S)) },
];

export const STEPS_FOUR: Step<Items>[] = [
  stepOf({ id: STEP_IDS[FIRST], layout: "solo", hero: ["section", "dCalc", "sign"], build: slopeBuild }),
  stepOf({ id: STEP_IDS[FIRST + 1], layout: "pair", hero: ["section", "dDer", "dFwdTab", "dBackTab"], build: hillBuild }),
  stepOf({ id: STEP_IDS[FIRST + 2], layout: "solo", hero: ["section"], build: cornerBuild }),
  stepOf({ id: STEP_IDS[FIRST + 3], layout: "pair", hero: ["speedGraph", "pathGraph", "dCalc", "odo"], build: backBuild }),
  stepOf({ id: STEP_IDS[FIRST + 4], layout: "pair", hero: ["speedGraph", "numLine", "dSumOver", "dSumUnder"], build: sumsBuild, acts: ["halve"] }),
  stepOf({ id: STEP_IDS[LAST - 1], layout: "pair", hero: ["dVessel", "dEmpty"], build: nextBuild }),
];
