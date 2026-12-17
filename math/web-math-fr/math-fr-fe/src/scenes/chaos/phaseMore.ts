import {
  DRIVEN_PLANE,
  HUNT_PLANE,
  captionIn,
  HUNT_START,
  SWING_PLANE,
  dotOnPlane,
  fieldOf,
  heightOf,
  middleOf,
  nameGap,
  path,
  planeBox,
  planeNames,
  squareIn,
  strokesOn,
  timeOf,
  waveOn,
} from "@/scenes/chaos/phaseKit";
import { frameBox } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { arrowOf } from "@/scenes/stage/arrow";
import { mapIn } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { FRICTION, LOOP_FROM, PUSHED, dampedAt, dampedField, drivenPeriod, huntAt, huntPeriod } from "@/systems/phasepath";
import type { Point as State } from "@/systems/phasepath";

/**
 * steps 10 to 13 of the page on the phase plane (furs, hares, nocross, next): the furs of the hares and lynxes as two waves, the same two numbers as a point on
 * a plane, the rule that two paths of a plane never meet, and the two ends a path can come to
 */

// the years the waves run over, the years of one round, the samples to a round, and the share of its range a wave keeps over its highest value
const YEARS = 90;
const EVERY = 10;
const SAMPLES = 200;
const MARGIN = 0.1;
// the wave of the round whose tops are marked: far enough from the start for the titles of the graphs to stand clear of the lines
const MARK_WAVE = 3;
// the seconds of the clock one round of the hares and lynxes takes on the picture
const HUNT_SECONDS = 10;
const DOT_SIZE = 5;
const MARK_SIZE = 4;

/** the numbers of hares and lynxes, from a start, over one round; the range of each count and when it is highest in a round */
const PERIOD = huntPeriod(HUNT_START);
const ROUND = Array.from({ length: SAMPLES }, (_, k) => huntAt(HUNT_START, (PERIOD * k) / SAMPLES));
const FACTS = [0, 1].map((which) => {
  const values = ROUND.map((state) => state[which]);
  const [lo, hi] = [Math.min(...values), Math.max(...values)];
  return { lo: lo - MARGIN * (hi - lo), hi: hi + MARGIN * (hi - lo), peak: (values.indexOf(hi) / SAMPLES) * EVERY };
});
const yearsAt = (year: number): State => huntAt(HUNT_START, ((year / EVERY) * PERIOD) % PERIOD);
const hareAt = (year: number): number => yearsAt(year)[0];
const lynxAt = (year: number): number => yearsAt(year)[1];
const waveSpec = (which: number, numbers: boolean): AxesSpec => ({ xMax: YEARS, yMin: FACTS[which].lo, yMax: FACTS[which].hi, xTicks: [0, 20, 40, 60, 80], yTicks: [], xNumbers: numbers });
const HARE_WAVE = waveSpec(0, false);
const LYNX_WAVE = waveSpec(1, true);

// --- step 10, furs ---

function furs(s: Sheet): string[] {
  const [top, bottom] = s.lay.stack(2, { equal: true, full: !s.narrow });
  s.graph(top, HARE_WAVE, { vertical: "axis.hares" });
  s.graph(bottom, LYNX_WAVE, { vertical: "axis.lynx", time: "axis.year" });
  const hares = waveOn(s, top, HARE_WAVE, hareAt, "one");
  const lynxes = waveOn(s, bottom, LYNX_WAVE, lynxAt, "two");
  // the top of a wave of each count in one round, on one vertical over both graphs: the lynx wave comes after the hare wave
  const years = [MARK_WAVE * EVERY + FACTS[0].peak, MARK_WAVE * EVERY + FACTS[1].peak];
  const xs = years.map((year) => mapIn(top, HARE_WAVE, year, 0)[0]);
  xs.forEach((x) => s.seg(x, bottom.y0, x, top.y1, { tone: "muted" }));
  const [h, l] = [mapIn(top, HARE_WAVE, years[0], hareAt(years[0])), mapIn(bottom, LYNX_WAVE, years[1], lynxAt(years[1]))];
  s.dot(h[0], h[1], { tone: "one", size: MARK_SIZE });
  s.dot(l[0], l[1], { tone: "two", size: MARK_SIZE });
  // the shift between the two tops: a line between the two verticals in the gap between the graphs
  const level = (top.y0 + bottom.y1) / 2;
  s.seg(xs[0], level, xs[1], level, { tone: "ink", weight: 2 });
  return [hares, lynxes];
}

// --- step 11, hares ---

const HUNT_ARROW = arrowOf(ROLE_TONES.ink, 2);
// where on the loop the arrow of its direction stands, as a share of a round, and how far the state goes to read the way, in time
const ARROW_AT = 0.18;
const ARROW_READ = 0.12;
// the length of the arrow, in heights of a label
const ARROW_LENGTH = 2.4;
// the starts of the pumped swing that the other way of the switch shows
const INSIDE: State = [1, 0];
const OUTSIDE: State = [3, -2.5];
const PUMP_END = 24;
const START_SIZE = 3;

function hares(s: Sheet): string[] {
  const plane = planeBox(s);
  const shown: string[] = [];
  const hidden: string[] = [];
  // the plane of the hares and lynxes: its axes, its names, its pieces, its loop with a dot that goes round it and an arrow that gives the way
  const huntAxes = s.graph(plane, HUNT_PLANE, {});
  shown.push(huntAxes, ...planeNames(s, plane, { across: "axis.hares", up: "axis.lynx" }));
  shown.push(...strokesOn(s, plane, HUNT_PLANE, fieldOf("hunt")));
  const huntPath = path(s, "hunt", plane, HUNT_START, { tone: "ink", up: PERIOD });
  const clock = (read: Read<Items>): State => huntAt(HUNT_START, timeOf(read, HUNT_SECONDS, PERIOD));
  const huntDot = dotOnPlane(s, huntAxes, HUNT_PLANE, plane, clock, HUNT_START, { tone: "ink", size: DOT_SIZE });
  shown.push(huntPath, huntDot);
  const [a, b] = [huntAt(HUNT_START, PERIOD * ARROW_AT), huntAt(HUNT_START, PERIOD * ARROW_AT + ARROW_READ)];
  const [from, ahead] = [mapIn(plane, HUNT_PLANE, a[0], a[1]), mapIn(plane, HUNT_PLANE, b[0], b[1])];
  const length = ARROW_LENGTH * heightOf(s, "label");
  const reach = Math.hypot(ahead[0] - from[0], ahead[1] - from[1]) || 1;
  shown.push(s.own("arrow_hunt", HUNT_ARROW, { x0: from[0], y0: from[1], x1: from[0] + ((ahead[0] - from[0]) / reach) * length, y1: from[1] + ((ahead[1] - from[1]) / reach) * length }));
  // the pumped swing that the other way of the switch shows: the same plane as before, with its two paths
  const driven = s.graph(plane, DRIVEN_PLANE, { off: true });
  hidden.push(driven, ...planeNames(s, plane, { across: "axis.place", up: "axis.speed" }, { off: true }));
  for (const [start, tone] of [[INSIDE, "two"], [OUTSIDE, "sky"]] as const) {
    hidden.push(path(s, "driven", plane, start, { tone, up: PUMP_END, off: true }));
    const at = mapIn(plane, DRIVEN_PLANE, start[0], start[1]);
    hidden.push(s.dot(at[0], at[1], { tone, size: START_SIZE, off: true, trail: 0 }));
  }
  // the hares and lynxes come in by their own cues, so the act only takes them away; the pumped swing has no cue, so the act brings it in
  s.act("hares", (value) => ({
    ...(value > 0 ? {} : Object.fromEntries(shown.map((name) => [name, { alpha: 0 }]))),
    ...Object.fromEntries(hidden.map((name) => [name, { alpha: value > 0 ? 0 : 1 }])),
  }));
  return [huntPath, huntDot];
}

// --- step 12, nocross ---

// the two starts of the paths of the plane that stand near each other, the time the point of the enlarged place stands at on the first, and how long the paths run
export const NEAR_STARTS: State[] = [[1.5, 0.3], [1.5, 0.8]];
const SPOT_AT = 5;
export const PATHS_END = 14;
// the time the small picture of a path that comes to rest runs to: the spiral is drawn up to where it is a dot to the eye
const REST_END = 7;
// the enlarged place: the share of its side that each arrow takes, how far the second arrow turns from the first, and the size of the cross over it as a share of the side
const ARROW_SHARE = 0.38;
const TURN_AWAY = 1.3;
const CROSS_SHARE = 0.1;
const SPOT_SHARE = 0.08;
const NAME_ROWS = { wide: 2, narrow: 3 };

// the frames of the step nocross on each stage: the plane, the enlarged place, and the row of the two small pictures
const NOCROSS_FRAMES: Record<"wide" | "narrow", { plane: Frame; spot: Frame; ends: Frame }> = {
  wide: { plane: [3, 44, 4, 96], spot: [48, 98, 4, 50], ends: [48, 98, 52, 96] },
  narrow: { plane: [4, 96, 1.5, 33], spot: [4, 96, 34, 69], ends: [4, 96, 70, 99] },
};

/** two small pictures side by side in a frame: where a path comes to rest, and where it comes to a loop; each is a frame with its path and the word under it */
function ends(s: Sheet, frame: Frame, ids: string[]): string[] {
  const area = frameBox(s.narrow, frame);
  const label = heightOf(s, "label");
  const side = Math.max(1, Math.min((area.x1 - area.x0) / ids.length - 2 * nameGap(s), area.y1 - area.y0 - 2.4 * label));
  const [rest, loop] = ids.map((id, k) => {
    const cx = area.x0 + ((k + 0.5) / ids.length) * (area.x1 - area.x0);
    const cy = area.y1 - side / 2;
    const box: Box = { x0: cx - side / 2, y0: cy - side / 2, x1: cx + side / 2, y1: cy + side / 2 };
    s.frame(box.x0, box.y0, box.x1, box.y1, { tone: "muted" });
    s.label(id, cx, box.y0 - 1.2 * label, { align: "center", tone: "ink" });
    return box;
  });
  // a path that comes to the middle, and a path that comes to a loop, in the looks of the steps click and pumped
  const spiral = path(s, "swing", rest, PUSHED, { tone: "one", damp: FRICTION, up: REST_END });
  const at = middleOf(rest);
  s.dot(at[0], at[1], { tone: "ink", size: MARK_SIZE });
  const ring = path(s, "driven", loop, PUSHED, { tone: "two", from: LOOP_FROM, up: LOOP_FROM + drivenPeriod() });
  return [spiral, ring];
}

function nocross(s: Sheet): string[] {
  const n = s.narrow;
  const frames = NOCROSS_FRAMES[n ? "narrow" : "wide"];
  const plane = squareIn(frameBox(n, frames.plane), 0);
  s.graph(plane, SWING_PLANE, {});
  // two paths from near starts, each from its own ring: they run side by side and never meet
  const paths = NEAR_STARTS.map((start, k) => {
    const line = path(s, "swing", plane, start, { tone: k === 0 ? "one" : "sky", damp: FRICTION, up: PATHS_END });
    const at = mapIn(plane, SWING_PLANE, start[0], start[1]);
    s.dot(at[0], at[1], { tone: k === 0 ? "one" : "sky", size: START_SIZE, trail: 0 });
    return line;
  });
  // the place where two paths would meet: a small frame on the first path, joined to the enlarged place
  const spotState = dampedAt(FRICTION, NEAR_STARTS[0], SPOT_AT);
  const spotAt = mapIn(plane, SWING_PLANE, spotState[0], spotState[1]);
  const small = (plane.x1 - plane.x0) * SPOT_SHARE;
  s.frame(spotAt[0] - small, spotAt[1] - small, spotAt[0] + small, spotAt[1] + small, { tone: "ink", weight: 2 });
  const area = frameBox(n, frames.spot);
  const label = heightOf(s, "label");
  // on a wide stage the enlarged place stands under its words; on a phone it takes the height of its frame, at the left, and its words stand at its right, so it is over a third of the width of the picture
  const room = Math.max(1, n ? Math.min(area.x1 - area.x0, area.y1 - area.y0) : Math.min(area.x1 - area.x0, area.y1 - area.y0 - NAME_ROWS.wide * label * 1.4));
  const [cx, cy] = n ? [area.x0 + room / 2, (area.y0 + area.y1) / 2] : [(area.x0 + area.x1) / 2, area.y1 - room / 2];
  const zoom: Box = { x0: cx - room / 2, y0: cy - room / 2, x1: cx + room / 2, y1: cy + room / 2 };
  s.frame(zoom.x0, zoom.y0, zoom.x1, zoom.y1, { tone: "ink", weight: 2 });
  // from the small frame to the enlarged place: from its right side to the left side of the place, or from its bottom to the top of the place on a phone
  if (n) s.seg(spotAt[0], spotAt[1] - small, cx, zoom.y1, { tone: "muted" });
  else s.seg(spotAt[0] + small, spotAt[1], zoom.x0, cy, { tone: "muted" });
  // the point, the arrow the equations give, and a second arrow from the same point, crossed out
  const rate = dampedField(FRICTION)(spotState, 0);
  const angle = Math.atan2(rate[1], rate[0]);
  const reach = ARROW_SHARE * room;
  s.dot(cx, cy, { tone: "ink", size: DOT_SIZE, trail: 0 });
  const way = (turn: number): Point => [cx + Math.cos(angle + turn) * reach, cy + Math.sin(angle + turn) * reach];
  const [one, other] = [way(0), way(TURN_AWAY)];
  s.own("arrow_true", arrowOf(ROLE_TONES.two, 2), { x0: cx, y0: cy, x1: one[0], y1: one[1] });
  s.own("arrow_false", arrowOf(ROLE_TONES.muted, 2), { x0: cx, y0: cy, x1: other[0], y1: other[1] });
  const [mx, my, cross] = [(cx + other[0]) / 2, (cy + other[1]) / 2, CROSS_SHARE * room];
  s.seg(mx - cross, my - cross, mx + cross, my + cross, { tone: "ink", weight: 2 });
  s.seg(mx - cross, my + cross, mx + cross, my - cross, { tone: "ink", weight: 2 });
  captionIn(s, "one.way", n ? { ...area, x0: zoom.x1 + 3 * nameGap(s) } : { ...area, y1: zoom.y0 - nameGap(s) }, NAME_ROWS[n ? "narrow" : "wide"]);
  ends(s, frames.ends, ["end.rest", "end.loop"]);
  return [...paths];
}

// --- step 13, next ---

function next(s: Sheet): string[] {
  const frame: Frame = s.narrow ? [4, 96, 18, 82] : [8, 92, 8, 92];
  return ends(s, frame, ["end.rest", "end.loop"]);
}

export const MORE: Plan[] = [
  { id: "furs", layout: "stack", build: furs },
  { id: "hares", layout: "pair", acts: ["hares"], build: hares },
  { id: "nocross", layout: "pair", build: nocross },
  { id: "next", layout: "rows", build: next },
];
