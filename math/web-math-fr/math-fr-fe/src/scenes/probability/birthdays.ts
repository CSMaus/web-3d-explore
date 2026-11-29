import type { Pen } from "@/components/Plot";
import { FAINT, INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { num } from "@/lib/storyline";
import { lerp, ramp, sBox, sDot, sFrame, sLine, sRing, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Act, Fade, Set, Top } from "@/storylines/probability/birthdays";
import { choose, evenAt, pick, rngFrom, shared } from "@/systems/probability";

type Point = [number, number];
type Paced = Fade;
type Intro = { sweep: number; crowd: number; shrink: number };

export type Values = { people: number; room: number };
export type Data = { values: Values; days: number[]; stacks: number[]; rooms: number[][]; roomStacks: number[][]; twins: boolean[] };

const DAYS = 365;
const PEOPLE = evenAt(DAYS);
const GUESS = Math.round(DAYS / 2 / 10) * 10;
const MOST = 70;
const SEED = 23;
const ROOM_SEED = 365;
const ROOMS = 100;
const PLACES = 3;
const BAR_PLACES = 2;
const PER = 100;
const MISSED = 4;
const MARKS = [
  { n: 50, of: 100 },
  { n: 70, of: 1000 },
];
const TICKS_X = [0, 10, 20, 30, 40, 50, 60, 70];
const TICKS_Y = [0, 0.5, 1];

export const DEFAULTS: Values = { people: PEOPLE, room: 0 };

// an eased fade lands when it is this close to its aim (lib/storyline approach)
const LAND = 0.002;

const THIN = 1;
const RX = 28;
const RY = 42;
const RING_R = 19;
const TICK = 1.6;
const SEAT_R = RING_R + 2.6;
const STACK = 2.2;
const LIFT_R = RING_R + 7;
const DAYS_SIZE = 3.4;
const COUNT_SIZE = 2.8;
const DIGIT_SIZE = 2.3;
const PERSON = 0.75;
const PERSON_BIG = 1.3;
const LEAST_DOT = 1.5;
const TAKEN_WEIGHT = 2;

const CROWD = { x0: 58, y0: 34, x1: 92, y1: 62 };
const CROWD_COLS = 15;
const CROWD_ROWS = GUESS / CROWD_COLS;
const CLUSTER_COLS = 5;
const CLUSTER_GAP = 3.2;
const CX = 75;
const CY = 47;
const ROOM_R = 12;
const OUTER_R = 16;
const ROOM_LABEL_Y = 28.5;
const SEATED_LABEL: Point = [RX, 12.5];

const BAR = { x0: 56, x1: 94, y: 16 };
const BAR_WEIGHT = 3;
const LINE_WEIGHT = 0.8;
const BAR_LABEL_Y = 11;

const TALLY_COLS = 10;
const TALLY_CELL = 3;
const TALLY_X0 = 61;
const TALLY_TOP = 57;
const TALLY_IN = 2.4;

const CHART = { x0: 16, y0: 14, x1: 94, y1: 58 };
const CORNER: Point = [8, 66];
const CORNER_SCALE = 0.24;
const AXIS_GAP = 3;
const MARK_GAP = 4;
const DOT_BIG = 5;
const MARK_DOT = 3;
const CURVE_WEIGHT = 2.4;
const HALF_WEIGHT = 1.6;
const DASH = [5, 4];

const SWEEP_END = 0.4;
const CROWD_FROM = 0.3;
const CROWD_END = 0.7;
const SHRINK_FROM = 0.9;
const SHRINK_END = 1.5;
const MOVE_END = 0.3;
const STAR_FROM = 0.3;
const STAR_EACH = 0.028;
const STAR_LEN = 0.1;
const MARK_FROM = 0.1;
const MARK_END = 0.3;
const WEB_FROM = 0.1;
const WEB_EACH = 0.025;
const WEB_LEN = 0.3;
const STUB = 0.3;
const STAR_ALPHA = 0.9;
const WEB_ALPHA = 0.5;
const OUT_END = 0.15;
const ENTER_FROM = 0.18;
const ENTER_SPAN = 0.78;
const ENTER_LEN = 0.05;
const WAIT_ALPHA = 0.35;
const RETRACT = 0.2;
const MISS_FROM = 0.2;
const MISS_EACH = 0.19;
const MISS_LEN = 0.16;
const HALF_SPAN = 0.6;
const HALF_LEN = 0.08;
const FILL_FROM = 0.7;
const LIFT_END = 0.3;
const FALL_FROM = 0.3;
const FALL_EACH = 0.015;
const FALL_LEN = 0.3;
const LANDED = 0.95;
const PRESS_LIFT = 0.2;
const PRESS_EACH = 0.01;
const PRESS_FALL = 0.25;
const DROP = 0.7;
const FLASH = 0.2;
const FLASH_R = 3;
const DIVE = 0.7;
const CORNER_END = 0.4;
const GATHER_END = 0.3;
const TURN_FROM = 0.1;
const TURN_END = 0.45;
const CURVE_FROM = 0.45;
const HALF_LINE_END = 0.6;

const lerpP = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const angleOf = (day: number) => Math.PI / 2 - (2 * Math.PI * day) / DAYS;
const polar = (angle: number, r: number): Point => [RX + r * Math.cos(angle), RY + r * Math.sin(angle)];
const ringAt = (day: number, r: number) => polar(angleOf(day), r);
const seatOn = (day: number, stack: number) => ringAt(day, SEAT_R + STACK * stack);
const roomAngle = (k: number) => Math.PI / 2 - (2 * Math.PI * k) / PEOPLE;
const seatAt = (k: number): Point => [CX + ROOM_R * Math.cos(roomAngle(k)), CY + ROOM_R * Math.sin(roomAngle(k))];
const outerAt = (k: number): Point => [CX + OUTER_R * Math.cos(roomAngle(k)), CY + OUTER_R * Math.sin(roomAngle(k))];
const chartX = (n: number) => CHART.x0 + ((CHART.x1 - CHART.x0) * n) / MOST;
const chartY = (v: number) => CHART.y0 + (CHART.y1 - CHART.y0) * v;
const none = (n: number) => 1 - shared(n, DAYS);
const roomOf = (room: number) => ((room % ROOMS) + ROOMS) % ROOMS;

/** an eased fade read back as the share of its time passed, so steps inside one entry keep an even pace */
const paced = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : Math.min(1, Math.log(1 - v) / Math.log(LAND)));

const FULL: Paced = { room: 1, star: 1, web: 1, enter: 1, miss: 1, half: 1, rooms: 1, curve: 1, end: 1 };

function pacedOf(fade?: Fade): Paced {
  if (!fade) return FULL;
  return {
    room: paced(fade.room),
    star: paced(fade.star),
    web: paced(fade.web),
    enter: paced(fade.enter),
    miss: paced(fade.miss),
    half: paced(fade.half),
    rooms: paced(fade.rooms),
    curve: paced(fade.curve),
    end: paced(fade.end),
  };
}

/** the opening, timed by the clock from the start of the story: the ring of days, the crowd of the guess, its shrinking */
function introAt(t?: number, playing?: boolean): Intro {
  if (t === undefined || (playing === false && t === 0)) return { sweep: 1, crowd: 1, shrink: 1 };
  return { sweep: ramp(t, 0, SWEEP_END), crowd: ramp(t, CROWD_FROM, CROWD_END), shrink: ramp(t, SHRINK_FROM, SHRINK_END) };
}

// the clock time at which the room on show was last changed by the button
const dropped = { room: -1, at: 0 };

function dropAge(room: number, t?: number, playing?: boolean): number {
  if (t === undefined || playing === false) return DROP + FLASH;
  if (dropped.room !== room || t < dropped.at) {
    dropped.room = room;
    dropped.at = t;
  }
  return t - dropped.at;
}

/** for every person, how many people before them have the same day: they sit one further out */
function stacksOf(days: number[]): number[] {
  return days.map((d, k) => days.slice(0, k).filter((e) => e === d).length);
}

export function build(values: Values): Data {
  const rng = rngFrom(SEED);
  const days = Array.from({ length: PEOPLE }, () => pick(rng, DAYS));
  const other = rngFrom(ROOM_SEED);
  const rooms = Array.from({ length: ROOMS }, () => Array.from({ length: PEOPLE }, () => pick(other, DAYS)));
  const roomStacks = rooms.map(stacksOf);
  return { values, days, stacks: stacksOf(days), rooms, roomStacks, twins: roomStacks.map((s) => s.some((v) => v > 0)) };
}

export function applyAct(set: Set, values: Values, act: Act | null): Set {
  const kept = { ...set, room: values.room };
  return act === "people" ? { ...kept, people: values.people } : kept;
}

/** a new step starts from the default people, and keeps the rooms already filled */
export function onStep(values: Values): Values {
  return { ...DEFAULTS, room: values.room };
}

const crowdAt = (i: number): Point => {
  const col = i % CROWD_COLS;
  const row = Math.floor(i / CROWD_COLS);
  return [CROWD.x0 + ((CROWD.x1 - CROWD.x0) * col) / (CROWD_COLS - 1), CROWD.y1 - ((CROWD.y1 - CROWD.y0) * row) / (CROWD_ROWS - 1)];
};
const clusterAt = (k: number): Point => {
  const col = k % CLUSTER_COLS;
  const row = Math.floor(k / CLUSTER_COLS);
  const mid = (CLUSTER_COLS - 1) / 2;
  return [CX + (col - mid) * CLUSTER_GAP, CY + (mid - row) * CLUSTER_GAP];
};

const starOf = (j: number, p: Paced) => ramp(p.star, STAR_FROM + STAR_EACH * (j - 1), STAR_FROM + STAR_EACH * (j - 1) + STAR_LEN);
const webOf = (i: number, p: Paced) => STUB * ramp(p.web, WEB_FROM + WEB_EACH * i, WEB_FROM + WEB_EACH * i + WEB_LEN);
const outOf = (p: Paced) => ramp(p.enter, 0, OUT_END);
const enterAt = (k: number) => ENTER_FROM + (ENTER_SPAN * k) / PEOPLE;
const enterOf = (k: number, p: Paced) => ramp(p.enter, enterAt(k), enterAt(k) + ENTER_LEN);
const halfAt = (k: number) => (HALF_SPAN * (k - MISSED)) / (PEOPLE - MISSED);

/** how far one person has gone from the room to their day on the ring: four in the miss step, the rest in the next */
function sitOf(k: number, p: Paced): number {
  if (k < MISSED) return ramp(p.miss, MISS_FROM + MISS_EACH * k, MISS_FROM + MISS_EACH * k + MISS_LEN);
  return ramp(p.half, halfAt(k), halfAt(k) + HALF_LEN);
}

/** the people seated on the ring so far, as a fraction while one of them is on the way */
function seatedOf(p: Paced): number {
  let s = 0;
  for (let k = 0; k < PEOPLE; k += 1) s += sitOf(k, p);
  return s;
}

/** the chance that nobody matches among the people seated so far, moving smoothly as each one sits */
function noMatchOf(seated: number): number {
  const whole = Math.floor(seated);
  return lerp(none(whole), none(Math.min(PEOPLE, whole + 1)), seated - whole);
}

/** a person lifted off the ring, carried round outside it, and dropped onto a new day */
function hop(fromDay: number, fromStack: number, toDay: number, toStack: number, lift: number, fall: number): Point {
  if (fall <= 0) return lerpP(seatOn(fromDay, fromStack), ringAt(fromDay, LIFT_R), lift);
  const a0 = angleOf(fromDay);
  let turn = angleOf(toDay) - a0;
  if (turn > Math.PI) turn -= 2 * Math.PI;
  if (turn < -Math.PI) turn += 2 * Math.PI;
  const r = fall < DIVE ? LIFT_R : lerp(LIFT_R, SEAT_R + STACK * toStack, (fall - DIVE) / (1 - DIVE));
  return polar(a0 + turn * Math.min(1, fall / DIVE), r);
}

type Rooms = { r: number; landed: boolean; count: number; matched: number; flash: number; press: boolean; age: number };

/** where the rooms of the action step stand: the room on show, whether it has landed, and the tally */
function roomsOf(data: Data, set: Set, p: Paced, t?: number, playing?: boolean): Rooms {
  const age = dropAge(set.room, t, playing);
  const press = p.rooms >= 1 && set.room > 0;
  const landed = press ? age >= DROP : p.rooms >= LANDED;
  const flash = press ? ramp(age, DROP, DROP + FLASH) : ramp(p.rooms, LANDED, 1);
  const count = set.room + (landed ? 1 : 0);
  let matched = 0;
  for (let i = 0; i < count; i += 1) if (data.twins[roomOf(i)]) matched += 1;
  return { r: roomOf(set.room), landed, count, matched, flash, press, age };
}

export function topLine(top: Top, data: Data, set: Set, fade?: Fade, t?: number, playing?: boolean): string {
  const p = pacedOf(fade);
  switch (top) {
    case "guess": {
      const intro = introAt(t, playing);
      if (intro.crowd < 1) return L("Days: {{d}}", { d: DAYS });
      if (intro.shrink < 1) return L("Days: {{d}}. Guess: {{g}}", { d: DAYS, g: GUESS });
      return L("Days: {{d}}. Guess: {{g}}. Answer: {{a}}", { d: DAYS, g: GUESS, a: PEOPLE });
    }
    case "given": {
      let lines = 0;
      for (let j = 1; j < PEOPLE; j += 1) if (starOf(j, p) >= 1) lines += 1;
      return L("Lines: {{k}}. Chance each: 1 in {{d}}", { k: lines, d: DAYS });
    }
    case "pairs": {
      let pairs = 0;
      for (let j = 1; j < PEOPLE; j += 1) if (enterOf(j, p) >= 1) pairs += j;
      return L("Pairs: {{n}}", { n: num(pairs) });
    }
    case "miss": {
      const taken: number[] = [];
      for (let k = 0; k < MISSED; k += 1) if (sitOf(k, p) >= 1) taken.push(k);
      return L("Taken days to miss: {{list}}", { list: taken.length ? taken.join(", ") : "0" });
    }
    case "half": {
      const a = Math.round(PER * noMatchOf(seatedOf(p)));
      if (ramp(p.half, FILL_FROM, 1) < 1) return L("No match: {{a}}/{{m}}", { a, m: PER });
      return L("No match: {{a}}/{{m}}. Match: {{b}}/{{m}}", { a, b: PER - a, m: PER });
    }
    case "rooms": {
      const rooms = roomsOf(data, set, p, t, playing);
      return L("Rooms: {{k}}. With a match: {{m}}", { k: rooms.count, m: rooms.matched });
    }
    case "size": {
      const n = shownPeople(set, p);
      return L("Pairs: {{n}}. Chance of a match: {{p}}", { n: num(choose(n, 2)), p: shared(n, DAYS).toFixed(PLACES) });
    }
  }
}

/** the number of people at the dot: it rides out along the curve as the curve is drawn, then follows the slider */
function shownPeople(set: Set, p: Paced): number {
  const tip = MOST * ramp(p.curve, CURVE_FROM, 1);
  return tip >= set.people ? set.people : Math.max(0, Math.floor(tip));
}

function drawDot(pen: Pen, st: Stage, at: Point, size: number, colour: string) {
  sDot(pen, st, at[0], at[1], Math.max(LEAST_DOT, size * st.unit), colour);
}

/** the ring of the 365 days, drawn round from the top as the story opens, with the number of days in it */
function drawRing(pen: Pen, st: Stage, sweep: number) {
  for (let d = 0; d < DAYS * sweep; d += 1) sLine(pen, st, [ringAt(d, RING_R), ringAt(d, RING_R - TICK)], MUTED, THIN);
  withAlpha(pen, sweep, () => sText(pen, st, String(DAYS), RX, RY, MUTED, "center", DAYS_SIZE));
}

/** the crowd of the guess: 180 people in rows, who gather into 23 */
function drawCrowd(pen: Pen, st: Stage, intro: Intro) {
  if (intro.shrink >= 1) return;
  for (let i = PEOPLE; i < GUESS; i += 1) {
    const row = Math.floor(i / CROWD_COLS);
    const show = ramp(intro.crowd, (row / CROWD_ROWS) * CROWD_END, (row / CROWD_ROWS) * CROWD_END + CROWD_FROM);
    withAlpha(pen, show * (1 - intro.shrink), () => drawDot(pen, st, lerpP(crowdAt(i), clusterAt(i % PEOPLE), intro.shrink), PERSON, INK));
  }
}

/** where one of the 23 people of the story stands, through the steps up to the rooms */
function storySpot(k: number, data: Data, p: Paced, intro: Intro): Point {
  let at = lerpP(crowdAt(k), clusterAt(k), intro.shrink);
  at = lerpP(at, seatAt(k), ramp(p.room, 0, MOVE_END));
  at = lerpP(at, outerAt(k), outOf(p) * (1 - enterOf(k, p)));
  return lerpP(at, seatOn(data.days[k], data.stacks[k]), sitOf(k, p));
}

/** where a person stands once the rooms begin: dropped from the story's day to the day of the room on show */
function roomSpot(k: number, data: Data, rooms: Rooms, p: Paced): Point {
  const days = data.rooms[rooms.r];
  const stacks = data.roomStacks[rooms.r];
  if (rooms.press) {
    const before = roomOf(rooms.r - 1);
    const fall = ramp(rooms.age, PRESS_LIFT + PRESS_EACH * k, PRESS_LIFT + PRESS_EACH * k + PRESS_FALL);
    return hop(data.rooms[before][k], data.roomStacks[before][k], days[k], stacks[k], ramp(rooms.age, 0, PRESS_LIFT), fall);
  }
  const fall = ramp(p.rooms, FALL_FROM + FALL_EACH * k, FALL_FROM + FALL_EACH * k + FALL_LEN);
  return hop(data.days[k], data.stacks[k], days[k], stacks[k], ramp(p.rooms, 0, LIFT_END), fall);
}

/** the lines between the people: from one given person, then stubs between all, then every pair as each person comes in */
function drawLines(pen: Pen, st: Stage, spots: Point[], p: Paced) {
  const keep = 1 - ramp(p.miss, 0, RETRACT);
  if (keep <= 0) return;
  const out = outOf(p);
  withAlpha(pen, lerp(STAR_ALPHA, WEB_ALPHA, p.web), () => {
    for (let j = 1; j < PEOPLE; j += 1) {
      const came = enterOf(j, p);
      for (let i = 0; i < j; i += 1) {
        const a = spots[i];
        const b = spots[j];
        if (came > 0) {
          sLine(pen, st, [b, lerpP(b, a, came * keep)], SKY, THIN);
          continue;
        }
        const left = (1 - out) * keep;
        if (i === 0) {
          const s = starOf(j, p) * left;
          if (s > 0) sLine(pen, st, [a, lerpP(a, b, s)], SKY, THIN);
          continue;
        }
        const w = webOf(i, p) * left;
        if (w <= 0) continue;
        sLine(pen, st, [a, lerpP(a, b, w)], SKY, THIN);
        sLine(pen, st, [b, lerpP(b, a, w)], SKY, THIN);
      }
    }
  });
}

/** the days taken on the ring: by the story's people as they sit, then by the people of the room on show */
function drawTaken(pen: Pen, st: Stage, data: Data, p: Paced, rooms: Rooms) {
  const tick = (day: number) => sLine(pen, st, [ringAt(day, RING_R + 0.4), ringAt(day, RING_R - TICK - 0.4)], TWO, TAKEN_WEIGHT);
  if (p.rooms <= 0) {
    for (let k = 0; k < PEOPLE; k += 1) if (sitOf(k, p) >= 1) tick(data.days[k]);
    return;
  }
  if (rooms.landed) {
    data.rooms[rooms.r].forEach(tick);
    return;
  }
  const lift = rooms.press ? ramp(rooms.age, 0, PRESS_LIFT) : ramp(p.rooms, 0, LIFT_END);
  const before = rooms.press ? data.rooms[roomOf(rooms.r - 1)] : data.days;
  withAlpha(pen, 1 - lift, () => before.forEach(tick));
}

/** the matched days of the room on show: the two people turn to the colour of a match, a line joins them, a ring flashes round them */
function drawMatches(pen: Pen, st: Stage, data: Data, rooms: Rooms, spots: Point[]) {
  if (!rooms.landed) return;
  const stacks = data.roomStacks[rooms.r];
  const days = data.rooms[rooms.r];
  for (let k = 0; k < PEOPLE; k += 1) {
    if (stacks[k] === 0) continue;
    const first = days.indexOf(days[k]);
    const a = spots[first];
    const b = spots[k];
    sLine(pen, st, [a, b], ONE, TAKEN_WEIGHT);
    drawDot(pen, st, a, PERSON_BIG, ONE);
    drawDot(pen, st, b, PERSON_BIG, ONE);
    const mid = lerpP(a, b, 0.5);
    withAlpha(pen, 1 - rooms.flash * 0.5, () => sRing(pen, st, mid[0], mid[1], FLASH_R * lerp(0.4, 1, rooms.flash), ONE, TAKEN_WEIGHT));
  }
}

function drawPeople(pen: Pen, st: Stage, spots: Point[], p: Paced, intro: Intro) {
  const out = outOf(p);
  const marked = ramp(p.star, MARK_FROM, MARK_END) * (1 - ramp(p.web, 0, MARK_END));
  for (let k = 0; k < PEOPLE; k += 1) {
    const row = Math.floor(k / CROWD_COLS);
    const show = ramp(intro.crowd, (row / CROWD_ROWS) * CROWD_END, (row / CROWD_ROWS) * CROWD_END + CROWD_FROM);
    const waiting = out * (1 - enterOf(k, p));
    withAlpha(pen, show * lerp(1, WAIT_ALPHA, waiting), () => {
      if (k === 0 && marked > 0) {
        withAlpha(pen, marked, () => drawDot(pen, st, spots[k], PERSON_BIG, TWO));
        withAlpha(pen, 1 - marked, () => drawDot(pen, st, spots[k], PERSON, INK));
        return;
      }
      drawDot(pen, st, spots[k], PERSON, INK);
    });
  }
}

/** the count of people: under the crowd, then in the room; the people seated on the ring are counted under it */
function drawCounts(pen: Pen, st: Stage, p: Paced, intro: Intro, seated: number) {
  const crowd = Math.round(intro.shrink > 0 ? lerp(GUESS, PEOPLE, intro.shrink) : GUESS * intro.crowd);
  const out = outOf(p);
  let inside = crowd;
  if (p.enter > 0) {
    let came = 0;
    for (let k = 0; k < PEOPLE; k += 1) if (enterOf(k, p) >= 1) came += 1;
    inside = out < 1 ? Math.round(PEOPLE * (1 - out)) : came;
  }
  inside -= Math.round(seated);
  if (inside > 0) sText(pen, st, String(inside), CX, ROOM_LABEL_Y, INK, "center", COUNT_SIZE);
  if (seated >= 1) sText(pen, st, String(Math.floor(seated)), SEATED_LABEL[0], SEATED_LABEL[1], INK, "center", COUNT_SIZE);
}

/** everything that stands on the ring, drawn shrunk into the top left corner when the curve takes the picture */
function cornered(pen: Pen, st: Stage, p: Paced, draw: () => void) {
  const s = ramp(p.curve, 0, CORNER_END);
  if (s <= 0) {
    draw();
    return;
  }
  const f = lerp(1, CORNER_SCALE, s);
  pen.ctx.save();
  pen.ctx.translate(st.px(lerp(RX, CORNER[0], s)), st.py(lerp(RY, CORNER[1], s)));
  pen.ctx.scale(f, f);
  pen.ctx.translate(-st.px(RX), -st.py(RY));
  draw();
  pen.ctx.restore();
}

/**
 * the bar of no match: it grows when the people start to sit, shortens with each one seated, and
 * the rest fills with the colour of a match. when the curve comes, the bar turns upright and stands
 * at 23 people, the match part from 0 up to the curve
 */
function drawBar(pen: Pen, st: Stage, p: Paced, seated: number) {
  const grow = ramp(p.miss, 0, RETRACT);
  if (grow <= 0) return;
  const v = noMatchOf(seated);
  const fill = ramp(p.half, FILL_FROM, 1);
  const turn = ramp(p.curve, TURN_FROM, TURN_END);
  const at = (u: number): Point => lerpP([BAR.x0 + (BAR.x1 - BAR.x0) * u * grow, BAR.y], [chartX(PEOPLE), chartY(1 - u)], turn);
  const weight = lerp(BAR_WEIGHT, LINE_WEIGHT, turn) * st.unit;
  sLine(pen, st, [at(0), at(1)], FAINT, THIN);
  sLine(pen, st, [at(0), at(v)], SKY, weight);
  if (fill > 0) sLine(pen, st, [at(v), at(lerp(v, 1, fill))], ONE, weight);
  withAlpha(pen, 1 - turn, () => {
    sText(pen, st, v.toFixed(BAR_PLACES), at(v)[0], BAR_LABEL_Y, INK, "center", DIGIT_SIZE);
    withAlpha(pen, fill, () => sText(pen, st, (1 - v).toFixed(BAR_PLACES), lerp(at(v)[0], at(1)[0], 0.5), BAR_LABEL_Y, ONE, "center", DIGIT_SIZE));
  });
}

/** one square for each room filled: lit when two of its people share a day; gathered into the bar when the curve comes */
function drawTally(pen: Pen, st: Stage, data: Data, rooms: Rooms, p: Paced) {
  const gather = ramp(p.curve, 0, GATHER_END);
  if (gather >= 1) return;
  const to: Point = [chartX(PEOPLE), BAR.y];
  const shown = Math.min(ROOMS, rooms.count);
  for (let i = 0; i < shown; i += 1) {
    const home: Point = [TALLY_X0 + (i % TALLY_COLS) * TALLY_CELL, TALLY_TOP - Math.floor(i / TALLY_COLS) * TALLY_CELL];
    const [x, y] = lerpP(home, to, gather);
    const grow = i === rooms.count - 1 ? rooms.flash : 1;
    const h = (TALLY_IN / 2) * lerp(0.3, 1, grow) * (1 - gather);
    if (data.twins[roomOf(i)]) sBox(pen, st, x - h, y - h, x + h, y + h, ONE);
    else sFrame(pen, st, x - h, y - h, x + h, y + h, MUTED, THIN);
  }
}

/** the chance of a match against the number of people, drawn from the left; a dot rides it to the number chosen */
function drawCurve(pen: Pen, st: Stage, set: Set, p: Paced) {
  const axes = ramp(p.curve, TURN_FROM, TURN_END);
  if (axes <= 0) return;
  const c = ramp(p.curve, CURVE_FROM, 1);
  const tip = MOST * c;
  withAlpha(pen, axes, () => {
    sLine(pen, st, [[CHART.x0, CHART.y0], [CHART.x1, CHART.y0]], FAINT, THIN);
    sLine(pen, st, [[CHART.x0, CHART.y0], [CHART.x0, CHART.y1]], FAINT, THIN);
    for (const n of TICKS_X) sText(pen, st, String(n), chartX(n), CHART.y0 - AXIS_GAP, MUTED, "center", DIGIT_SIZE);
    for (const v of TICKS_Y) sText(pen, st, String(v), CHART.x0 - AXIS_GAP / 2, chartY(v), MUTED, "right", DIGIT_SIZE);
  });
  if (tip <= 0) return;
  const pts: Point[] = [];
  for (let n = 0; n <= Math.floor(tip); n += 1) pts.push([chartX(n), chartY(shared(n, DAYS))]);
  pts.push([chartX(tip), chartY(shared(Math.floor(tip), DAYS))]);
  sLine(pen, st, pts, ONE, CURVE_WEIGHT);
  for (const mark of MARKS) {
    if (tip < mark.n) continue;
    const x = chartX(mark.n);
    const y = chartY(shared(mark.n, DAYS));
    sDot(pen, st, x, y, MARK_DOT, INK);
    const label = `${Math.round(shared(mark.n, DAYS) * mark.of)}/${mark.of}`;
    // the last mark is written above its point, so the two labels never meet on a narrow screen
    const last = mark.n === MOST;
    sText(pen, st, label, x, last ? y + MARK_GAP : y - MARK_GAP, INK, last ? "right" : "center", DIGIT_SIZE);
  }
  const n = shownPeople(set, p);
  if (n >= 1) sDot(pen, st, chartX(n), chartY(shared(n, DAYS)), DOT_BIG, ONE);
}

/** the last step: the line of one half drawn across, through the point at 23 people */
function drawHalf(pen: Pen, st: Stage, p: Paced) {
  const run = ramp(p.end, 0, HALF_LINE_END);
  if (run <= 0) return;
  pen.ctx.setLineDash(DASH);
  sLine(pen, st, [[CHART.x0, chartY(0.5)], [lerp(CHART.x0, CHART.x1, run), chartY(0.5)]], INK, HALF_WEIGHT);
  pen.ctx.setLineDash([]);
}

export function draw(pen: Pen, data: Data, fade: Fade, set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const p = pacedOf(fade);
  const intro = introAt(Math.max(0, t), playing);
  const rooms = roomsOf(data, set, p, Math.max(0, t), playing);
  const seated = seatedOf(p);
  const spots = Array.from({ length: PEOPLE }, (_, k) => (p.rooms > 0 ? roomSpot(k, data, rooms, p) : storySpot(k, data, p, intro)));

  drawCurve(pen, st, set, p);
  drawHalf(pen, st, p);
  drawBar(pen, st, p, seated);
  if (p.rooms > 0) drawTally(pen, st, data, rooms, p);
  cornered(pen, st, p, () => {
    drawRing(pen, st, intro.sweep);
    drawTaken(pen, st, data, p, rooms);
    drawLines(pen, st, spots, p);
    drawCrowd(pen, st, intro);
    drawPeople(pen, st, spots, p, intro);
    if (p.rooms > 0) drawMatches(pen, st, data, rooms, spots);
    drawCounts(pen, st, p, intro, seated);
  });
}
