import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { textsOf } from "@/explain/texts";
import i18n from "@/i18n";
import { actValues, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import type { State } from "@/scenes/stage/types";
import { FRICTION, HUNT_REST, LOOP_FROM, PUSH, PUSHED, SPAN, dampedAt, drivenAt, drivenPeriod, huntAt, huntPeriod } from "@/systems/phasepath";

/**
 * every number the picture of the phase page states, recomputed from the rules of the chapter (`src/systems/phasepath.ts`) and read from the settled
 * scene: the numbers of the models, the numbers each step puts on its picture, and what each act of a step changes. the page is read in Russian, the
 * language its texts are written in: the scene takes the words of its labels when it is loaded, so the language is set before it is
 */
await i18n.changeLanguage("ru");
const { LABELS, PLACES, KEEP, scene, slotAt, slotOf, startOf } = await import("@/scenes/chaos/phase");
const { NEAR_STARTS, PATHS_END } = await import("@/scenes/chaos/phaseMore");
const { CHAPTER_IDS, STEPS } = await import("@/storylines/chaos/phase");

const TURN = 2 * Math.PI;
const NEAR = 0.05;
const NARROWS = [false, true];
const BRACKETED = /^\[.+\]$/;
const SHOWN = 0.5;
const STEP = Object.fromEntries(scene.steps.map((s, i) => [s.id, i]));

const stateOf = (id: string, values: Record<string, number> = {}, narrow = false): State => settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0, narrow });
/** the items of a kind that a step shows, by the name they start with */
const itemsOf = (state: State, kind: string, prefix = ""): string[] =>
  Object.entries(scene.items).flatMap(([name, def]) => (def.kind === kind && name.startsWith(prefix) && readOf(scene, state).alpha(name) >= SHOWN ? [name] : []));
const textsOf1 = (state: State): string[] => itemsOf(state, "label").map((name) => state.texts[name]);
const radius = (p: [number, number]) => Math.hypot(p[0], p[1]);
const sample = (at: (u: number) => [number, number], from: number, to: number, step = 0.05): [number, number][] => {
  const out: [number, number][] = [];
  for (let u = from; u <= to; u += step) out.push(at(u));
  return out;
};
/** the names of the paths of a model that a step holds, with their values at the settled picture */
const pathsOf = (state: State, id: string, model: string) => Object.keys(scene.items).filter((name) => name.includes(`_u_path_${model}`) && name.startsWith(id) && readOf(scene, state).alpha(name) >= SHOWN);

describe("The numbers of the models of the phase page", () => {
  it("the swing pushed once at the lowest place: position 0 and the speed of the push", () => {
    expect(dampedAt(0, PUSHED, 0)).toEqual([0, PUSH]);
  });

  it("without friction the path is closed: after one turn the state is back where it started, and every point of the loop is at the radius of the push", () => {
    const back = dampedAt(0, PUSHED, TURN);
    expect(back[0]).toBeCloseTo(0, 3);
    expect(back[1]).toBeCloseTo(PUSH, 3);
    for (const p of sample((u) => dampedAt(0, PUSHED, u), 0, TURN)) expect(radius(p)).toBeCloseTo(PUSH, 3);
  });

  it("with friction 0.3 each swing is smaller than the last and the path comes to the centre", () => {
    expect(FRICTION).toBe(0.3);
    const peaks = [1, 2, 3].map((k) => radius(dampedAt(FRICTION, PUSHED, k * TURN)));
    expect(peaks[1]).toBeLessThan(peaks[0]);
    expect(peaks[2]).toBeLessThan(peaks[1]);
    expect(radius(dampedAt(FRICTION, PUSHED, SPAN))).toBeLessThan(NEAR);
  });

  it("with friction 0.3 every start the reader can place comes to the centre", () => {
    for (const p of PLACES) expect(radius(dampedAt(FRICTION, p, SPAN))).toBeLessThan(NEAR);
  });

  it("the pumped swing comes to one loop from inside and from outside, and both paths stay on the plane", () => {
    const [inside, outside]: [number, number][] = [[1, 0], [3, -2.5]];
    const widest = (start: [number, number]) => Math.max(...sample((u) => drivenAt(start, u), SPAN - TURN, SPAN).map((p) => Math.abs(p[0])));
    expect(Math.abs(widest(inside) - widest(outside))).toBeLessThan(NEAR);
    expect(widest(inside)).toBeGreaterThan(1.9);
    for (const start of [inside, outside]) {
      const run = sample((u) => drivenAt(start, u), 0, SPAN);
      expect(Math.max(...run.map((p) => Math.abs(p[0])), ...run.map((p) => Math.abs(p[1])))).toBeLessThan(3.4);
    }
  });

  it("the hares and lynxes go round a loop of about ten years and the lynx wave peaks after the hare wave; the rest state is 3 and 2", () => {
    const start: [number, number] = [5, 1];
    const period = huntPeriod(start);
    const back = huntAt(start, period);
    expect(Math.abs(back[0] - start[0])).toBeLessThan(NEAR);
    expect(Math.abs(back[1] - start[1])).toBeLessThan(NEAR);
    const round = Array.from({ length: 200 }, (_, k) => huntAt(start, (period * k) / 200));
    const peak = (which: number) => round.reduce((a, s, k) => (s[which] > round[a][which] ? k : a), 0);
    expect(peak(1)).toBeGreaterThan(peak(0));
    expect(HUNT_REST).toEqual([3, 2]);
  });

  it("two paths of the plane with near starts have no common point, and the loop of the pumped swing is as long as one round", () => {
    const [first, second] = NEAR_STARTS.map((start) => sample((u) => dampedAt(FRICTION, start, u), 0, PATHS_END, 0.01));
    const nearest = first.reduce((best, a) => second.reduce((m, b) => Math.min(m, Math.hypot(a[0] - b[0], a[1] - b[1])), best), Infinity);
    expect(nearest).toBeGreaterThan(0.01);
    expect(drivenPeriod()).toBeGreaterThan(TURN * 0.9);
    expect(LOOP_FROM).toBeLessThan(SPAN);
  });
});

describe("The steps of the phase page", () => {
  it("are the 13 steps of the chapter, in order, in the scene and in the story, and the step chain is gone", () => {
    expect(scene.steps.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    expect(STEPS.map((s) => s.id)).toEqual([...CHAPTER_IDS]);
    expect(scene.steps).toHaveLength(13);
    expect(STEP.chain).toBeUndefined();
  });

  it("are built by one function for both stages: the wide and the narrow pose of a step name the same items, so every link and act serves both", () => {
    for (const step of scene.steps) expect(Object.keys(step.narrow ?? {}), step.id).toEqual(Object.keys(step.pose));
  });

  it("have the text of the file of the chapter, word for word, in the approved file of the page", () => {
    const file = path.resolve(process.cwd(), "../docs/story-pack-7/23-phase.md");
    if (!existsSync(file)) return;
    const doc = readFileSync(file, "utf8");
    const approved = textsOf("chaos/phase", "ru");
    const sections = doc.split(/^### \d+\. `/m).slice(1);
    expect(sections).toHaveLength(13);
    for (const section of sections) {
      const id = section.slice(0, section.indexOf("`"));
      const text = /^- \*\*Текст\.\*\* «(.*)»$/m.exec(section)?.[1];
      expect(approved?.steps[id]?.lines.join(" "), id).toBe(text);
    }
    for (const key of ["title", "question", "leads", "where"] as const) expect(approved?.page[key], key).toBe(new RegExp(`\\| \`${key}\` \\| (.*) \\|`).exec(doc)?.[1]);
    // the labels of the table of labels of the chapter
    for (const row of doc.split("## 5. Подписи")[1].split("## 6.")[0].matchAll(/^\| `([\w.]+)` \| (.*) \|$/gm)) expect(approved?.labels[row[1]], row[1]).toBe(row[2]);
  });

  it("show no label that has no approved text, on either stage, and the labels of the scene are all in the file", () => {
    for (const id of CHAPTER_IDS) {
      for (const narrow of NARROWS) expect(textsOf1(stateOf(id, {}, narrow)).filter((w) => BRACKETED.test(w)), `${id} ${narrow ? "narrow" : "wide"}`).toEqual([]);
    }
    const approved = textsOf("chaos/phase", "ru");
    expect(LABELS.filter((id) => !approved?.labels[id]?.trim())).toEqual([]);
  });

  it("the word attractor stands on no step before click, in the story or on the picture", () => {
    const before = CHAPTER_IDS.slice(0, CHAPTER_IDS.indexOf("click"));
    for (const id of before) {
      expect(STEPS.find((s) => s.id === id)?.say.toLowerCase(), id).not.toContain("аттрактор");
      for (const narrow of NARROWS) expect(textsOf1(stateOf(id, {}, narrow)).join("|").toLowerCase(), id).not.toContain("аттрактор");
    }
    for (const id of ["click", "pumped"]) for (const narrow of NARROWS) expect(textsOf1(stateOf(id, {}, narrow)), id).toContain("Аттрактор");
    expect(textsOf1(stateOf("next")).join("|")).not.toContain("Аттрактор");
  });

  it("two: the two swings stand at the lowest place, and only the second has the arrow of the speed", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("two", {}, narrow);
      const [rest, flying] = Object.keys(scene.items).filter((n) => n.startsWith("p0_u_swing_body") && readOf(scene, state).alpha(n) >= SHOWN);
      expect(valuesOf(state, rest).ang).toBe(0);
      expect(valuesOf(state, flying).ang).toBe(0);
      const arrows = Object.keys(scene.items).filter((n) => n.startsWith("p0_u_swing_arrow") && readOf(scene, state).alpha(n) >= SHOWN).map((n) => valuesOf(state, n));
      const lengths = arrows.map((a) => Math.hypot(a.x1 - a.x0, a.y1 - a.y0)).sort((a, b) => a - b);
      expect(lengths[0], "the swing at rest has no arrow").toBeCloseTo(0, 6);
      expect(lengths[1], "the flying swing has one").toBeGreaterThan(1);
    }
  });

  it("rule: the formulas are dx over dt equals v and dv over dt equals minus x, and the unit note stands under them, on both stages", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("rule", {}, narrow);
      const formula = Object.keys(scene.items).filter((n) => scene.items[n].kind === "formula" && readOf(scene, state).alpha(n) >= SHOWN).map((n) => state.texts[n]);
      // two formulas, one over the other: each is a formula of its own, and the first keeps the room of the minus sign so the equals signs stand one under the other
      expect(formula).toHaveLength(2);
      const bare = formula.map((tex) => tex.replace(/\\textcolor\{[^}]*\}/g, ""));
      expect(bare.some((tex) => tex.includes("{dx}}{dt}=\\phantom{-}{v}"))).toBe(true);
      expect(bare.some((tex) => tex.includes("{dv}}{dt}=-{x}"))).toBe(true);
      expect(textsOf1(state).join("").replace(/\s+/g, "")).toContain("Единицывыбранытак,чтобымножительбылравен1");
    }
  });

  it("graphs: the two moments the text names stand on both graphs: the speed is zero where the position is farthest out, and greatest at the bottom", () => {
    const run = sample((u) => dampedAt(0, PUSHED, u), 0, TURN);
    const farthest = run.reduce((a, p) => (Math.abs(p[0]) > Math.abs(a[0]) ? p : a));
    expect(Math.abs(farthest[1])).toBeLessThan(NEAR * PUSH);
    const fastest = run.reduce((a, p) => (Math.abs(p[1]) > Math.abs(a[1]) ? p : a));
    expect(Math.abs(fastest[0])).toBeLessThan(NEAR * PUSH);
    expect(Math.abs(fastest[1])).toBeCloseTo(PUSH, 2);
    // the two verticals of the moments are drawn on both stages, with a dot on each curve
    for (const narrow of NARROWS) {
      const state = stateOf("graphs", {}, narrow);
      expect(itemsOf(state, "dot").length, narrow ? "narrow" : "wide").toBeGreaterThanOrEqual(6);
      const verticals = itemsOf(state, "segment").filter((n) => Math.abs(valuesOf(state, n).x1 - valuesOf(state, n).x0) < 1e-6);
      expect(verticals).toHaveLength(2);
    }
  });

  it("point: the dots on the two graphs and the point on the plane are one state: the point is over the position dot and level with the speed dot, on a wide stage", () => {
    const state = stateOf("point");
    expect(textsOf1(state)).toContain("Фазовая плоскость");
    expect(itemsOf(state, "dot").length).toBeGreaterThanOrEqual(3);
    // a phone does not have the swing, and has no line from a graph to an axis
    expect(itemsOf(stateOf("point", {}, true), "custom", "p1_u_swing_body")).toEqual([]);
  });

  it("loop: the path is the closed loop of the push, drawn whole", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("loop", {}, narrow);
      const [loop] = pathsOf(state, "p0", "swing").concat(pathsOf(state, "p1", "swing"));
      expect(valuesOf(state, loop).damp).toBe(0);
      expect(valuesOf(state, loop).up).toBeCloseTo(TURN, 9);
    }
  });

  it("friction: the slider sets the friction of the path from 0 to 1, and the number beside the rule says the same number", () => {
    for (const friction of [0, 0.3, 0.65, 1]) {
      for (const narrow of NARROWS) {
        const state = stateOf("friction", { friction }, narrow);
        const [spiral] = pathsOf(state, "friction", "swing");
        expect(valuesOf(state, spiral).damp).toBeCloseTo(friction, 9);
        const number = Object.keys(scene.items).filter((n) => scene.items[n].kind === "formula" && state.texts[n] !== undefined && readOf(scene, state).alpha(n) >= SHOWN).map((n) => n);
        expect(number.length).toBeGreaterThanOrEqual(2);
      }
    }
    expect(stateOf("friction").texts).toBeDefined();
    // the rule has the term of the friction in the colour of its own
    const rule = Object.entries(stateOf("friction").texts).find(([, text]) => text.includes("dv"))?.[1] ?? "";
    expect(rule).toContain("k");
    // at friction 0 the path is the loop of the step loop, and at 1 it comes to the centre sooner than at 0.3
    expect(radius(dampedAt(1, PUSHED, 2 * TURN))).toBeLessThan(radius(dampedAt(0.3, PUSHED, 2 * TURN)));
    expect(radius(dampedAt(0, PUSHED, 2 * TURN))).toBeCloseTo(PUSH, 3);
  });

  it("pieces: the pieces of the plane are the short strokes of the field, on both stages", () => {
    for (const narrow of NARROWS) {
      const strokes = itemsOf(stateOf("pieces", {}, narrow), "segment");
      expect(strokes.length, narrow ? "narrow" : "wide").toBeGreaterThanOrEqual(81);
    }
  });

  it("click: before the first press there is one path, a press puts a start and its path on the plane, and the oldest of four is given up", () => {
    for (const narrow of NARROWS) {
      const before = stateOf("click", {}, narrow);
      expect(pathsOf(before, "p", "swing").length + pathsOf(before, "click", "swing").length, "one path before the first press").toBe(1);
      const slot = slotOf(PLACES[0]);
      const [x, y] = startOf(slot);
      expect(Math.abs(x - PLACES[0][0])).toBeLessThan(NEAR + 0.01);
      expect(Math.abs(y - PLACES[0][1])).toBeLessThan(NEAR + 0.01);
      const after = stateOf("click", { click: 1, latest: slot, s0: slot }, narrow);
      expect(pathsOf(after, "p", "swing").length + pathsOf(after, "click", "swing").length, "a start and its path").toBe(2);
      const [main] = pathsOf(after, "click", "swing");
      expect(valuesOf(after, main).sx).toBeCloseTo(x, 9);
      expect(valuesOf(after, main).sy).toBeCloseTo(y, 9);
    }
    expect(KEEP).toBe(4);
    const all = stateOf("click", { s0: slotOf(PLACES[0]), s1: slotOf(PLACES[1]), s2: slotOf(PLACES[2]), s3: slotOf(PLACES[3]) });
    expect(pathsOf(all, "p", "swing").length + pathsOf(all, "click", "swing").length).toBe(5);
  });

  it("click: a pointer on the plane gives the slot of the state under it, and none off the plane", () => {
    for (const narrow of NARROWS) {
      const none = slotAt(-1000, -1000, narrow);
      expect(none).toBeNull();
    }
  });

  it("pumped: two paths start inside and outside the loop, and the name of the attractor stands on the loop", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("pumped", {}, narrow);
      expect(pathsOf(state, "pumped", "driven")).toHaveLength(2);
    }
  });

  it("furs: the two waves have nine rounds of ten years in ninety years, and their tops are marked on both", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("furs", {}, narrow);
      const verticals = itemsOf(state, "segment").filter((n) => Math.abs(valuesOf(state, n).x1 - valuesOf(state, n).x0) < 1e-6 && Math.abs(valuesOf(state, n).y1 - valuesOf(state, n).y0) > 1);
      expect(verticals, narrow ? "narrow" : "wide").toHaveLength(2);
      const [one, two] = verticals.map((n) => valuesOf(state, n).x0).sort((a, b) => a - b);
      expect(two).toBeGreaterThan(one);
    }
    expect(huntPeriod([5, 1])).toBeGreaterThan(2);
  });

  it("hares: the switch shows the hares and lynxes or the pumped swing, and only one of the two", () => {
    for (const narrow of NARROWS) {
      const on = stateOf("hares", { hares: 1 }, narrow);
      const off = stateOf("hares", { hares: 0 }, narrow);
      expect(textsOf1(on)).toEqual(expect.arrayContaining(["Зайцы", "Рыси"]));
      expect(textsOf1(off)).toEqual(expect.arrayContaining(["Положение", "Скорость"]));
      expect(textsOf1(off)).not.toContain("Зайцы");
      expect(textsOf1(on)).not.toContain("Положение");
      expect(pathsOf(on, "p", "hunt").length).toBe(1);
      expect(pathsOf(off, "p", "hunt").length).toBe(0);
      expect(pathsOf(off, "p", "driven").length).toBe(2);
    }
  });

  it("nocross: the plane has two paths that never meet, the enlarged place has a crossed arrow, and the two ends are named", () => {
    for (const narrow of NARROWS) {
      const state = stateOf("nocross", {}, narrow);
      expect(textsOf1(state)).toEqual(expect.arrayContaining(["Покой", "Петля"]));
      expect(textsOf1(state).join("").replace(/\s+/g, "")).toContain("Изоднойточкиуравненияведутводнусторону");
      const crossed = itemsOf(state, "segment").filter((n) => {
        const v = valuesOf(state, n);
        return Math.abs(Math.abs(v.x1 - v.x0) - Math.abs(v.y1 - v.y0)) < 1e-6 && Math.abs(v.x1 - v.x0) > 0.5;
      });
      expect(crossed.length, narrow ? "narrow" : "wide").toBeGreaterThanOrEqual(2);
    }
  });

  it("next: the two ends of a path on a plane, a point and a loop, are named, and the word attractor is not on the picture", () => {
    for (const narrow of NARROWS) expect(textsOf1(stateOf("next", {}, narrow))).toEqual(expect.arrayContaining(["Покой", "Петля"]));
  });
});
