import { FAR, H, NEAR, SPIRAL, SWING, SWING_PER_TURN, SWING_TURNS, WIDE, ZOOM, along, onTrail, radiusOf, slope, squareIn, windowOf } from "@/scenes/chaos/solversKit";
import { arrowAt, arrowIn, arrowPose, axesIn, keyHeight, keyIn, lineIn, loopIn, plotOf, rowHeight, splitOf, traceIn, walkerIn } from "@/scenes/chaos/solversPlane";
import type { Entry } from "@/scenes/chaos/solversPlane";
import { ballSketch, cloudSketch, loopAt, placeIn, springItem } from "@/scenes/chaos/solversParts";
import { TEXT_SIZES, unitsOf } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { propsOf } from "@/scenes/stage/parts";
import { inColour } from "@/scenes/stage/tex";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";

/**
 * steps 1 to 6 of the page on the numerical solution (why, spring, euler, outward, cause, energy): the three small pictures, the weight on its spring and
 * the loop it goes round, one step of Euler's method written as a formula, the path that spirals outward, the cause on one step, and the swings that grow
 */

// the pieces the button of the step euler can add, and the length of the short direction at a state, in pieces
export const PIECES_MOST = 6;
const SHORT = 0.3;
// the weight on its spring in a panel: its room is this share of the width of the panel tall at the most
const SPRING_TALL = 0.4;
// the pull arrows of the step cause: their length in pieces, how far each stands off the piece along the line from the middle of the loop, and the room of the window round them
const PULL_PIECES = 1.5;
const PULL_OFF = 0.6;
const WINDOW_ROOM = 1.15;
// the cards of the step why: the gap between them and the room a name under a card takes, in pixels
const CARD_GAP_PX = 14;
const NAME_ROOM_PX = 34;
// the turns of the steps spring and energy: the seconds the dot takes to go round once, and when it starts
const TURN_SECONDS = 4;
const BEGIN = 0.5;
// the seconds the path of the step outward takes to be drawn, and when the gap of its end is drawn
const DRAW_SECONDS = 3;
const GAP_AT = 3.6;
const GAP_WEIGHT = 3;
// the number at the tip of a pull arrow: how far past the tip its dot stands, in pixels, and the size of the dot
const TAG_PAST_PX = 16;
const TAG_DOT = 2;
// the name of the gap stands this far over the end of the path, in pixels
const ERROR_PAST_PX = 34;
const PATH_WEIGHT = 2;
const PIECE_WEIGHT = 3;
// where along the panel the three swing numbers stand, as shares of its width
const SWING_AT = [0.62, 0.78, 0.94];
const SWING_DIGITS = 1;
// the glyph of a label in heights of its text: about how wide a label is
const GLYPH = 0.6;

const wide = (s: Sheet, text: string): number => unitsOf(s.narrow, text.length * GLYPH * TEXT_SIZES.label);

const LOOP_ENTRY: Entry = { id: "true.loop", tone: "ink" };
const EULER_ENTRY: Entry = { id: "euler.name", tone: "two", weight: PATH_WEIGHT };

/** the room of the weight on its spring in a panel: as wide as the panel, as tall as the weight asks, at the top of it */
function springRoom(panel: Box): Box {
  const [w, h] = [panel.x1 - panel.x0, panel.y1 - panel.y0];
  const tall = Math.min(h, w * SPRING_TALL);
  return { x0: panel.x0, x1: panel.x1, y0: panel.y1 - tall, y1: panel.y1 };
}

// --- step 1, why ---

function why(s: Sheet): string[] {
  const [f, n] = [s.lay.full, s.narrow];
  const [gap, room] = [unitsOf(n, CARD_GAP_PX), unitsOf(n, NAME_ROOM_PX)];
  const names = ["why.game", "why.weather", "why.spring"];
  const kinds = [ballSketch, cloudSketch, springItem];
  const frames: string[] = [];
  const pictures: string[] = [];
  const texts: string[] = [];
  names.forEach((id, i) => {
    // on a wide stage the cards stand side by side with their names under them; on a phone one under the other with the name beside the picture
    const across = (f.x1 - f.x0 - 2 * gap) / names.length;
    const down = (f.y1 - f.y0 - 2 * gap) / names.length;
    const card: Box = n ? { x0: f.x0, x1: f.x1, y1: f.y1 - i * (down + gap), y0: f.y1 - i * (down + gap) - down } : { x0: f.x0 + i * (across + gap), x1: f.x0 + i * (across + gap) + across, y0: f.y0 + room, y1: f.y1 };
    const side = Math.min(card.x1 - card.x0, card.y1 - card.y0);
    const sketch: Box = n ? { x0: card.x0 + gap, x1: card.x0 + gap + side, y0: card.y0, y1: card.y1 } : card;
    frames.push(s.frame(card.x0, card.y0, card.x1, card.y1, { tone: "muted" }));
    const props = i === 2 ? { ...propsOf(sketch), pos: 0, span: 1 } : propsOf(sketch);
    pictures.push(s.own(`sketch_${i}`, kinds[i], props));
    // a text is centred on both stages: on a phone it stands beside the picture, from its edge on, at the middle of the room its words take
    const beside = card.x0 + 2 * gap + side + wide(s, s.book.word(id)) / 2;
    texts.push(s.label(id, n ? beside : (card.x0 + card.x1) / 2, n ? (card.y0 + card.y1) / 2 : card.y0 - room / 2, { tone: "ink", align: "center" }));
  });
  return [pictures[2], frames[2], texts[2]];
}

// --- step 2, spring ---

function spring(s: Sheet): string[] {
  const { plane: area, panel } = splitOf(s);
  const box = plotOf(s, area);
  const axes = axesIn(s, box, NEAR);
  const loop = loopIn(s, box, NEAR);
  const dot = walkerIn(s, box, NEAR, { key: "loop", at: loopAt });
  s.cue(dot.name, "turn", 2, BEGIN, TURN_SECONDS * 2);
  const entries: Entry[] = [LOOP_ENTRY, { id: "state.name", tone: "ink", dot: true }];
  const key = keyHeight(s, panel.x1 - panel.x0, entries);
  keyIn(s, { ...panel, y1: panel.y0 + key }, entries);
  const room = springRoom({ ...panel, y0: panel.y0 + key });
  const weight = s.own("spring", springItem, { ...propsOf(room), pos: 1, span: NEAR.spec.xMax }, { solo: true });
  s.link(weight, "pos", (read) => loopAt(read.value(dot.name, "turn"))[0]);
  return [axes, loop, dot.name, weight];
}

// --- step 3, euler ---

// the formula of a step: the new value is the old one plus the step times the derivative, in letters, the same in every language. the step is in the colour of
// the line of the step on the picture, the derivative in the colour of the arrow of the direction, so each part of the formula is tied to what it stands for by its colour
const STEP_CHARS = 14;
const STEP_TONE = "two";
const DIRECTION_TONE = "one";
const stepTex = (): string => `x_{k+1}=x_k+${inColour(ROLE_TONES[STEP_TONE], "h")}\\cdot${inColour(ROLE_TONES[DIRECTION_TONE], "\\frac{dx}{dt}")}`;
// where the parts of the formula stand along it, as shares of its width from the left: the step, and the derivative at its end
const STEP_AT = 0.56;
const DERIVATIVE_AT = 0.9;
// the names of the two parts stand this many pixels over and under the formula
const PART_NAME_DROP_PX = 22;
// on a phone the formula and its names need more room than most steps leave under the picture: the share of the height of the field the plane takes
const EULER_PHONE_SHARE = 0.5;
const PHONE_LOW_PX = 15;

function euler(s: Sheet): string[] {
  const { plane: area, panel } = splitOf(s, EULER_PHONE_SHARE);
  const box = plotOf(s, area);
  // the loop is what is left of the step before, so it stands back as a side item and needs no name here
  const [axes] = [axesIn(s, box, ZOOM), loopIn(s, box, ZOOM, { side: 1 })];
  const marks = Array.from({ length: PIECES_MOST + 1 }, (_, i) => i);
  // the steps of the path are the items of the button: the step to walk next is drawn at once, and each press walks it and brings in the one after, one more each time
  const steps = marks.map((i) => lineIn(s, box, ZOOM, SPIRAL[i], SPIRAL[i + 1], { tone: STEP_TONE, weight: PIECE_WEIGHT, solo: true, off: true }));
  const dots = marks.map((i) => {
    const at = placeIn(box, ZOOM.spec, SPIRAL[i]);
    return s.dot(at[0], at[1], { tone: STEP_TONE, trail: 0, solo: true, off: true });
  });
  const arrow = arrowIn(s, box, ZOOM, SPIRAL[0], slope(SPIRAL[0]), SHORT * H, { tone: DIRECTION_TONE, solo: true, off: true });
  const shown = (k: number): Record<string, object> => ({
    ...arrowPose(arrow, arrowAt(s.narrow, box, ZOOM, SPIRAL[k], slope(SPIRAL[k]), SHORT * H), { alpha: 1 }),
    ...Object.fromEntries(steps.map((name, i) => [name, { alpha: i <= k ? 1 : 0 }])),
    ...Object.fromEntries(dots.map((name, i) => [name, { alpha: i <= k ? 1 : 0 }])),
  });
  s.act("piece", (value) => shown(Math.min(PIECES_MOST, Math.max(0, Math.round(value)))));
  // the formula stands in the panel, with the name of each part under it
  const room: Box = panel;
  const tall = 2 * 1.2 * unitsOf(s.narrow, TEXT_SIZES.main);
  const off = tall / 2 + unitsOf(s.narrow, PART_NAME_DROP_PX);
  // on a phone the formula stands low in its panel, so the name over it keeps clear of the title of the axis of the picture
  const at = s.narrow ? room.y0 + off + unitsOf(true, PHONE_LOW_PX) : (room.y0 + room.y1) / 2;
  const formula = s.formula(stepTex, (room.x0 + room.x1) / 2, at, { chars: STEP_CHARS, rows: 2 });
  const [x, y, w] = [Number(s.pose[formula].x), Number(s.pose[formula].y), Number(s.pose[formula].w)];
  // the step is named over its letter, the derivative under its fraction, so the two names never stand near each other
  s.label("euler.step", x - w / 2 + STEP_AT * w, y + off, { tone: STEP_TONE, align: "center" });
  s.label("euler.derivative", x - w / 2 + DERIVATIVE_AT * w, y - off, { tone: DIRECTION_TONE, align: "center" });
  return [axes, formula, arrow[0]];
}

// --- step 4, outward ---

function outward(s: Sheet): string[] {
  const { plane: area, panel } = splitOf(s);
  const box = plotOf(s, area);
  const [axes, loop] = [axesIn(s, box, FAR), loopIn(s, box, FAR)];
  const turns = SPIRAL.length - 1;
  const path = traceIn(s, box, FAR, { key: "euler", pts: SPIRAL }, { tone: "two", weight: PATH_WEIGHT, dots: true }, 0);
  s.cue(path, "n", turns, 0.6, DRAW_SECONDS);
  const [end, start] = [placeIn(box, FAR.spec, SPIRAL[turns]), placeIn(box, FAR.spec, SPIRAL[0])];
  // the gap between where the turn ends and where it started is the error of the method, named at its end
  s.seg(start[0], start[1], end[0], end[1], { tone: "muted", weight: GAP_WEIGHT, at: GAP_AT });
  s.label("error.name", end[0] + unitsOf(s.narrow, ERROR_PAST_PX), end[1] + unitsOf(s.narrow, ERROR_PAST_PX), { tone: "ink", align: "left", at: GAP_AT });
  // the key names the loop and the path, and its last line tells how many steps the path is made of
  keyIn(s, panel, [LOOP_ENTRY, EULER_ENTRY, { id: "steps.name", tone: "ink", plain: true, value: turns }]);
  return [axes, loop, path];
}

// --- step 5, cause ---

// the piece of Euler's path where the pull at the start and at the end differ most: the last one, which the spiral has made longest
const LAST = SPIRAL.length - 2;
const PIECE_ENDS: [Point, Point] = [SPIRAL[LAST], SPIRAL[LAST + 1]];
const PULL_SIDES = [-PULL_OFF, PULL_OFF];
const pullBase = (q: Point, side: number): Point => along(q, q, side * H);
const PULLS = PIECE_ENDS.map((q, i) => ({ from: q, base: pullBase(q, PULL_SIDES[i]), tip: along(pullBase(q, PULL_SIDES[i]), slope(q), PULL_PIECES * H) }));
const NEAR_POINTS: Point[] = PULLS.flatMap((p) => [p.from, p.base, p.tip]);
const CAUSE = (() => {
  const [xs, ys] = [NEAR_POINTS.map((p) => p[0]), NEAR_POINTS.map((p) => p[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const centre: Point = [(x0 + x1) / 2, (y0 + y1) / 2];
  return windowOf("cause", centre, (Math.max(x1 - x0, y1 - y0) / 2) * WINDOW_ROOM);
})();
const PULL_TONES = ["ink", "one"] as const;
const PULL_ENTRIES: Entry[] = [
  { id: "pull.start", tone: "ink", mark: "1" },
  { id: "pull.end", tone: "one", mark: "2" },
];

function cause(s: Sheet): string[] {
  const { plane: area, panel } = splitOf(s);
  const box = squareIn(area);
  const path = traceIn(s, box, CAUSE, { key: "euler", pts: SPIRAL }, { tone: "two", weight: PATH_WEIGHT }, SPIRAL.length - 1);
  const piece = lineIn(s, box, CAUSE, PIECE_ENDS[0], PIECE_ENDS[1], { tone: "two", weight: PIECE_WEIGHT });
  PULLS.forEach((p, i) => {
    lineIn(s, box, CAUSE, p.from, p.base, { tone: "muted", weight: 1, at: i });
    arrowIn(s, box, CAUSE, p.base, slope(p.from), PULL_PIECES * H, { tone: PULL_TONES[i], at: i });
    // the number of the arrow stands a little past its tip, along the arrow, so it never lies on the head
    const [shaft] = arrowAt(s.narrow, box, CAUSE, p.base, slope(p.from), PULL_PIECES * H);
    const [dx, dy] = [shaft[2] - shaft[0], shaft[3] - shaft[1]];
    const reach = unitsOf(s.narrow, TAG_PAST_PX) / (Math.hypot(dx, dy) || 1);
    s.tag(s.dot(shaft[2] + dx * reach, shaft[3] + dy * reach, { tone: PULL_TONES[i], trail: 0, size: TAG_DOT, at: i }), String(i + 1), { tone: "ink", at: i });
  });
  keyIn(s, panel, PULL_ENTRIES);
  return [path, piece];
}

// --- step 6, energy ---

// the three swings are the three turns of the dot: the size of each swing, the radius the path has at the end of its turn, comes in when that turn is done
const SWING_TIMES = Array.from({ length: SWING_TURNS }, (_, i) => BEGIN + TURN_SECONDS * (i + 1));

function energy(s: Sheet): string[] {
  const { plane: area, panel } = splitOf(s);
  const box = plotOf(s, area);
  const axes = axesIn(s, box, WIDE);
  const loop = loopIn(s, box, WIDE);
  const path = traceIn(s, box, WIDE, { key: "swing", pts: SWING }, { tone: "two", weight: PATH_WEIGHT }, SWING.length - 1);
  const dot = walkerIn(s, box, WIDE, { key: "swing", at: (turn) => onTrail(SWING, turn * SWING_PER_TURN) });
  s.cue(dot.name, "turn", SWING_TURNS, BEGIN, TURN_SECONDS * SWING_TURNS);
  // from the bottom of the panel up: the key, the row of the swing numbers, the weight on its spring over them
  // a phone has room for the swing numbers only: the loop and the path are named on the steps before it
  const entries = [LOOP_ENTRY, EULER_ENTRY];
  const key = s.narrow ? 0 : keyHeight(s, panel.x1 - panel.x0, entries);
  keyIn(s, { ...panel, y1: panel.y0 + key }, entries, { hide: s.narrow });
  const row = rowHeight(s);
  const swings = panel.y0 + key + row / 2;
  s.label("swing.name", panel.x0, swings, { tone: "ink" });
  SWING_TIMES.forEach((at, i) => {
    s.num(panel.x0 + SWING_AT[i] * (panel.x1 - panel.x0), swings, radiusOf(SWING[(i + 1) * SWING_PER_TURN]), { tone: "two", align: "center", digits: SWING_DIGITS, at });
  });
  const room = springRoom({ ...panel, y0: panel.y0 + key + row });
  const weight = s.own("spring", springItem, { ...propsOf(room), pos: 1, span: WIDE.spec.xMax }, { solo: true });
  s.link(weight, "pos", (read) => onTrail(SWING, read.value(dot.name, "turn") * SWING_PER_TURN)[0]);
  return [axes, path, loop];
}

export const OPEN: Plan[] = [
  { id: "why", layout: "rows", build: why },
  { id: "spring", layout: "pair", build: spring },
  { id: "euler", layout: "source", acts: ["piece"], build: euler },
  { id: "outward", layout: "pair", build: outward },
  { id: "cause", layout: "solo", build: cause },
  { id: "energy", layout: "pair", build: energy },
];
