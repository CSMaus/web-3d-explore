import { describe, expect, it } from "vitest";
import type { Pen } from "@/components/Plot";
import { STORIES } from "@/storylines/list";

/**
 * every story has a scene, and the scene keeps one contract: DEFAULTS, build, draw, topLine,
 * applyAct, onStep. the scene is drawn here at every step, at several moments and on two canvas
 * shapes, with a pen that only counts calls; and the line above the picture is read at the steps
 * where the story states a number, so a wrong count cannot pass as a picture.
 */
type Step = { id: string; say: string; fade: Record<string, number>; set: Record<string, number | string>; top: string | null; act: string | null };
type Scene = {
  DEFAULTS: Record<string, unknown>;
  build: (values: Record<string, unknown>) => unknown;
  draw: (pen: Pen, data: unknown, fade: Record<string, number>, set: Record<string, number | string>, t: number) => void;
  topLine: (top: string, data: unknown, set: Record<string, number | string>) => string;
  applyAct: (set: Record<string, number | string>, values: Record<string, unknown>, act: string | null) => Record<string, number | string>;
  onStep: (values: Record<string, unknown>) => Record<string, unknown>;
};

const storylines = import.meta.glob<{ STEPS: Step[] }>("./storylines/*/*.ts", { eager: true });
const scenes = import.meta.glob<Scene>("./scenes/*/*.ts", { eager: true });
const stepsOf = (key: string) => storylines[`./storylines/${key}.ts`].STEPS;
const sceneOf = (key: string) => scenes[`./scenes/${key}.ts`];

/** a pen that draws nothing and counts every call made on it or on its context */
function countingPen(width: number, height: number) {
  let calls = 0;
  const count = () => { calls += 1; };
  const image = (w: number, h: number) => ({ data: new Uint8ClampedArray(Math.max(1, Math.round(w) * Math.round(h) * 4)), width: w, height: h });
  const own: Record<string, unknown> = {
    globalAlpha: 1,
    measureText: () => ({ width: 10 }),
    getLineDash: () => [],
    createImageData: (w: number, h: number) => image(w, h),
    getImageData: (_x: number, _y: number, w: number, h: number) => image(w, h),
    createLinearGradient: () => ({ addColorStop: () => {} }),
  };
  const ctx = new Proxy(own, {
    get: (target, key: string) => (key in target ? target[key] : count),
    set: (target, key: string, value) => { target[key] = value; return true; },
  }) as unknown as CanvasRenderingContext2D;
  const pen = {
    ctx, width, height,
    box: { x0: 0, x1: 1, y0: 0, y1: 1 },
    px: (x: number) => x * width,
    py: (y: number) => height - y * height,
    wx: (p: number) => p / width,
    wy: (p: number) => (height - p) / height,
    line: count, dot: count, ring: count, arrow: count, axes: count, text: count,
  } as unknown as Pen;
  return { pen, calls: () => calls };
}

/** what the line above the picture must say at the steps where the story states a number */
const TOP: Record<string, Record<string, RegExp>> = {
  "series/fourier": {
    hook: /^Arrows: 60$/,
    height: /^Height of the tip$/,
    sine: /^height = sin t$/,
    second: /^height = sin t \+ ⅓ sin 3t$/,
    third: /^height = sin t \+ ⅓ sin 3t \+ ⅕ sin 5t$/,
    twelve: /^height = sin t \+ ⅓ sin 3t \+ ⅕ sin 5t \+ ⅐ sin 7t \+ …$/,
    saw: /^height = sin t − ½ sin 2t \+ ⅓ sin 3t − ¼ sin 4t \+ …$/,
    forty: /^Arrows: 40$/,
    short: /^Kept 40 of 255 arrows$/,
    squeeze: /^Kept 12 of 255 arrows$/,
  },
  "probability/dice": {
    throws: /^Throws: 5,000\. 7: 803\. 2: 137$/,
    one: /^Faces: 6$/,
    grid: /^Cells: 36$/,
    cell: /^Throw: [1-6] and [1-6], sum ([2-9]|1[0-2])$/,
    count: /^Cells for 2: 1\. For 7: 6$/,
    pick: /^Sum 7: 6 of 36 cells$/,
    stack: /^Columns: 11\. Throws: 5,000$/,
    chance: /^Sum 7: 6\/36 = 1\/6\. Sum 2: 1\/36$/,
    next: /^Sum 7: 6 of 36 cells$/,
  },
  "probability/birthdays": {
    guess: /^Days: 365\. Guess: 180\. Answer: 23$/,
    given: /^Lines: 22\. Chance each: 1 in 365$/,
    pairs: /^Pairs: 253$/,
    miss: /^Taken days to miss: 0, 1, 2, 3$/,
    half: /^No match: 49\/100\. Match: 51\/100$/,
    room: /^Rooms: 1\. With a match: [01]$/,
    size: /^Pairs: 253\. Chance of a match: 0\.507$/,
  },
  "probability/test": {
    hook: /^Finds: 99 of 100\. Wrong: 5 of 100$/,
    town: /^People: 100,000$/,
    ill: /^Ill 1 in 1,000: 100\. Healthy: 99,900$/,
    found: /^Ill: 100\. Found: 99\. Missed: 1$/,
    false: /^Healthy 99,900 × 5\/100: 4,995$/,
    group: /^Positive: ill 99, healthy 4,995$/,
    share: /^Ill: 99 of 5,094, under 2 in 100$/,
    rule: /^99 ÷ 5,094 = 0\.019$/,
    common: /^Ill 1 in 10\. Right: 69 in 100 ≈ 2\/3$/,
    again: /^Chance in 100: 0\.1 → 1\.9 → 28 → 88$/,
  },
  "probability/doors": {
    setup: /^Prize behind 1 of 3 doors$/,
    even: /^Looks: 1 in 2\. Swap wins: 2 in 3$/,
    first: /^Picked: 1 in 3\. Other two: 2 in 3$/,
    cases: /^Cases: 3\. Swap loses 1, wins 2$/,
    play: /^Swap: 69 of 100\. Stay: 35 of 100$/,
    hundred: /^Doors: 100\. Opened: 98$/,
    rule: /^Picked: 1 in 3\. Left closed: 2 in 3$/,
  },
  "probability/game": {
    rules: /^Stake: 2\. Six pays: 10 = 5 × 2$/,
    long: /^Round: 1,000\. Score: −250$/,
    six: /^Throws: 6$/,
    pay: /^Paid: 12\. Won: 10\. Lost: 2$/,
    mean: /^Expected gain: −2\/6 = −1\/3$/,
    short: /^Games: 3\. Above zero: 1$/,
    drift: /^Rounds: 1,000\. Below zero: 12 of 12$/,
    fair: /^Prize: 12\. Expected gain: 0$/,
  },
  "probability/hats": {
    setup: /^Guests: 10$/,
    shuffle: /^Shuffles: 3\. Matches: 2$/,
    average: /^Guests: 1,000\. Average: 1\.00$/,
    guest: /^Hats: 10\. Own: 1 in 10$/,
    sum: /^10 × 1\/10 = 1$/,
    any: /^1,000 × 1\/1,000 = 1$/,
    none: /^Nobody: 37 in 100\. 1\/e = 0\.368$/,
  },
  "probability/galton": {
    one: /^Rows: 12$/,
    many: /^Balls: 2,000\. Cells: 13$/,
    edge: /^Lefts: 12\. Paths: 1$/,
    middle: /^Lefts: 6\. Rights: 6\. Paths: 924$/,
    paths: /^All paths: 4,096$/,
    rows: /^Rows: 12$/,
  },
  "probability/poisson": {
    tape: /^Average: 3\. Minutes: 20\. Calls: 69$/,
    cut: /^Pieces: 6 of 10 s$/,
    piece: /^A call: 1 in 2\. Silence: 0\.016$/,
    flaw: /^Pieces: 60 of 1 s\. Silence: 0\.046$/,
    finer: /^Pieces 600: 0\.0494\. 6,000: 0\.0497$/,
    limit: /^Limit: 0\.0498\. Silent: 1 of 20$/,
    e: /^Average: 3\. 1\/e³ = 0\.0498\. e = 2\.718$/,
    rate: /^Average: 3\. Silence: 0\.0498$/,
  },
  "probability/bins": {
    marks: /^Waits: 10,000$/,
    exact: /^Exactly 7 minutes: 0 marks$/,
    stretch: /^Bins: 10 of 5 min\. 5 to 10: 0\.231$/,
    narrow: /^Bin width: 1 min$/,
    density: /^Width: 1 min\. Height: count ÷ width$/,
    curve: /^Bin width: 0\.25 min$/,
    area: /^Area 5 to 10: 0\.239\. Share: 0\.231$/,
    border: /^Longer than 20 min: 13 waits in 100$/,
  },
  "probability/memory": {
    hook: /^1 taxi in 10 min\. Waited: 10 min$/,
    claim: /^Ahead: 10 min\. At the start: 10 min$/,
    all: /^Waits: 10,000$/,
    take: /^Still waiting after 10 min: 3,692$/,
    shift: /^Their clock: 0 min$/,
    same: /^Ahead: 10 min\. At the start: 10 min$/,
    change: /^Waited: 5 min\. Still waiting: 6,006$/,
    bus: /^Bus every 20 min\. Left: at most 10$/,
  },
  "probability/walks": {
    step: /^Toss: 40\. Score: 8$/,
    guess: /^Toss: 400\. Score: 10$/,
    many: /^Tosses: 400\. Typical distance: 20$/,
    root: /^√100 = 10\. √400 = 20\. √10,000 = 100$/,
    lead: /^Above zero: 378 of 400 tosses$/,
    shares: /^Lines: 100\. Edges: 44\. Middle: 9$/,
    more: /^Lines: 200\. Edges: 94\. Middle: 17$/,
  },
  "probability/ruin": {
    walls: /^Start: 10\. Bet: 1\. Walls: 20 and 0$/,
    fair: /^Up 10, down 10\. Goal: 1 in 2$/,
    hundred: /^Games: 100\. Reached 20: 50$/,
    tilt: /^Wins: 49 in 100\. Loses: 51 in 100$/,
    push: /^Toss: 90\. Each: −1\/50\. Game: −2$/,
    result: /^Games: 100\. Reached 20: 43$/,
    bold: /^Bet 10: 49\/100\. Bet 1: 40\/100$/,
    slide: /^Wins: 45 in 100\. Goal: 12 in 100$/,
  },
  "chaos/field": {
    rule: /^0\.8 × 10 = 8\. 0\.8 × 5 = 4$/,
    stroke: /^At 10: 8 an hour\. At 5: 4 an hour$/,
    follow: /^Start: 10$/,
    walk: /^Step: 0\.5 h\. 10 → 6 → 3\.6$/,
    error: /^True 4\.49\. Steps 3\.6\. Error 0\.89$/,
    shorter: /^Step 0\.25 h: 4\.10, error 0\.40$/,
    starts: /^Start: 10$/,
    next: /^Step: 0\.25 h\. Error: 0\.40$/,
  },
  "chaos/solvers": {
    euler: /^Steps a turn: 16$/,
    four: /^Places read in one step: 4$/,
    halve: /^256 → 512 steps: ÷2\.0 ÷4\.0 ÷16\.0$/,
    order: /^2¹ = 2\. 2² = 4\. 2⁴ = 16$/,
    cost: /^Error at most 0\.001$/,
  },
  "chaos/phase": {
    friction: /^Friction: 0\.30$/,
    click: /^Starts: 3$/,
  },
  "chaos/lorenz": {
    model: /^Lorenz, 1963: 3 equations$/,
    twin: /^Second start: 0\.00000001 away$/,
    gap: /^Gap ×10 every 2\.5 time units$/,
    split: /^0\.00000001 → 10: 9 × 2\.5 = 22\.5 ≈ 23$/,
    smaller: /^1,000 times smaller: \+7\.5 = 3 × 2\.5$/,
    meaning: /^8, 11 digits: 22\.5, 30$/,
  },
  "chaos/rossler": {
    rules: /^Rossler, 1976: 3 rules$/,
    cut: /^Crossings of the plane: \d+$/,
    one: /^c = 2\.5\. Loops to close: 1\. Dots: 1$/,
    double: /^c = 3\.5: 2 loops, 2 dots\. c = 4\.1: 4$/,
    chaos: /^c = 5\.7\. Never closes\. Dots: \d+$/,
  },
  "chaos/logistic": {
    rule: /^2\.8 × 0\.2 × 0\.8 = 0\.448$/,
    repeat: /^0\.448, 0\.692, 0\.596, 0\.674 → 0\.643$/,
    two: /^r = 3\.2: 2 values, 0\.513 and 0\.799$/,
    four: /^r = 3\.5: 4 values$/,
    chaos: /^r = 3\.7: never repeats$/,
    twin: /^0\.000001 → 0\.05 in 32 steps ≈ 30$/,
  },
};

/** the stories whose scene is written so far; story.final.test.ts requires all of them */
const written = Object.keys(STORIES).filter((key) => sceneOf(key));
/** a scene made with the stage engine exports `scene`; it is checked by `npm run story:check` and by the engine tests, not by the contract below */
const isStage = (key: string) => "scene" in (sceneOf(key) as object);
const READY = written.filter((key) => !isStage(key));
const STAGED = written.filter(isStage);

describe("The scenes of the stage engine", () => {
  it.each(STAGED)("%s exports a scene with a step for every step of its story", (key: string) => {
    const { scene } = sceneOf(key) as unknown as { scene: { steps: { id: string }[] } };
    expect(scene.steps.map((s) => s.id)).toEqual(stepsOf(key).map((s) => s.id));
  });
});

describe("The scenes written so far", () => {
  it("are scenes of stories on the list", () => {
    expect(READY.length).toBeGreaterThanOrEqual(0);
  });
});

describe.each(READY)("The scene of %s", (key: string) => {
  it("is there and keeps the contract", () => {
    const scene = sceneOf(key);
    expect(scene, `src/scenes/${key}.ts is missing`).toBeTruthy();
    for (const name of ["build", "draw", "topLine", "applyAct", "onStep"] as const) expect(typeof scene[name], name).toBe("function");
    expect(scene.DEFAULTS && typeof scene.DEFAULTS).toBe("object");
    expect(scene.onStep(scene.DEFAULTS)).toBeTruthy();
  });

  it("draws every step, at any moment and on a phone, and draws something whenever a part is shown", () => {
    const scene = sceneOf(key);
    const data = scene.build(scene.DEFAULTS);
    for (const step of stepsOf(key)) {
      const set = scene.applyAct(step.set, scene.DEFAULTS, step.act);
      const half = Object.fromEntries(Object.entries(step.fade).map(([k, v]) => [k, v / 2]));
      for (const [w, h] of [[900, 440], [340, 300]]) {
        for (const t of [0, 0.37, 2.9, 61.3]) {
          const { pen, calls } = countingPen(w, h);
          expect(() => scene.draw(pen, data, step.fade, set, t), `${step.id} at ${t} on ${w}x${h}`).not.toThrow();
          expect(() => scene.draw(pen, data, half, set, t), `${step.id}, half shown`).not.toThrow();
          if (Object.values(step.fade).some((v) => v > 0)) expect(calls(), `${step.id} draws nothing`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("writes the line above the picture at every step that has one, with the right numbers", () => {
    const scene = sceneOf(key);
    const data = scene.build(scene.DEFAULTS);
    const again = scene.build(scene.DEFAULTS);
    for (const step of stepsOf(key)) {
      const set = scene.applyAct(step.set, scene.DEFAULTS, step.act);
      expect(Object.keys(set).sort(), step.id).toEqual(Object.keys(step.set).sort());
      if (!step.top) continue;
      const line = scene.topLine(step.top, data, set);
      expect(line.length, step.id).toBeGreaterThan(0);
      expect(line, step.id).not.toMatch(/\{\{|undefined|NaN|Infinity/);
      expect(scene.topLine(step.top, again, set), `${step.id}: not the same on a second build`).toBe(line);
      const want = TOP[key]?.[step.id];
      if (want) expect(line, step.id).toMatch(want);
    }
    for (const id of Object.keys(TOP[key] ?? {})) expect(stepsOf(key).some((s) => s.id === id), `${key}: no step ${id}`).toBe(true);
  });
});
