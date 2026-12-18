import { describe, expect, it } from "vitest";
import { LSYS_PRESETS, expand, parseRules, penAfter, rngFrom, turtle } from "./lsystem";

const CAP = 900000;

function grow(name: string) {
  const cfg = LSYS_PRESETS[name];
  const word = expand(cfg.axiom, parseRules(cfg.rules), cfg.passes, CAP);
  return { cfg, word, segs: turtle(word.word, cfg.angle, 0, rngFrom(7)) };
}

describe("Rewriting systems", () => {
  it("Reads one rule a line", () => {
    const rules = parseRules("X = F+X\nF = FF\nnot a rule");
    expect(rules).toEqual({ X: "F+X", F: "FF" });
  });

  it("Gives four to the power of the passes for the Koch curve", () => {
    expect(grow("Koch curve").segs.length).toBe(4 ** 4);
  });

  it("Gives seven to the power of the passes for the flowsnake", () => {
    expect(grow("Gosper flowsnake").segs.length).toBe(7 ** 4);
  });

  it("Gives three to the power of the passes for the arrowhead", () => {
    expect(grow("Sierpinski arrowhead").segs.length).toBe(3 ** 7);
  });

  it("Gives two to the power of the passes for the dragon", () => {
    expect(grow("dragon").segs.length).toBe(2 ** 11);
  });

  it("Branches the plant and leaves X and Y undrawn", () => {
    const { segs } = grow("plant");
    expect(segs.length).toBe(6048);
    expect(Math.max(...segs.map((s) => s.depth))).toBeGreaterThan(0);
  });

  it("Stops expanding rather than running away past the cap", () => {
    const grown = expand("F", { F: "FFFF" }, 20, 5000);
    expect(grown.capped).toBe(true);
    expect(grown.reached).toBeLessThan(20);
  });

  it("Gives the pen after some letters: the lines so far, where it stands and which way it faces", () => {
    const word = "F+F--F+F";
    const start = penAfter(word, 60, 0);
    expect([start.x, start.y, start.segs.length]).toEqual([0, 0, 0]);
    expect(start.heading).toBeCloseTo(Math.PI / 2, 12);
    // after F+ the pen has gone one step and turned left by the angle
    const turned = penAfter(word, 60, 2);
    expect(turned.segs).toHaveLength(1);
    expect(turned.y).toBeCloseTo(1, 12);
    expect(turned.heading).toBeCloseTo(Math.PI / 2 + Math.PI / 3, 12);
    // the whole word is the lines of `turtle` and the pen at their end
    const all = penAfter(word, 60, word.length);
    const whole = turtle(word, 60, 0, () => 0);
    expect(all.segs).toEqual(whole);
    expect(all.x).toBeCloseTo(whole[whole.length - 1].x1, 12);
    expect(all.y).toBeCloseTo(whole[whole.length - 1].y1, 12);
    // more letters than the word has is the whole word
    expect(penAfter(word, 60, 99).segs).toHaveLength(4);
  });

  it("Puts the pen back where a bracket was opened when it is closed, without a line", () => {
    const open = penAfter("F[+F]F", 25, 2);
    const closed = penAfter("F[+F]F", 25, 5);
    expect(open.depth).toBe(1);
    expect(closed.depth).toBe(0);
    expect(closed.segs).toHaveLength(2);
    expect(closed.x).toBeCloseTo(0, 12);
    expect(closed.y).toBeCloseTo(1, 12);
    expect(closed.heading).toBeCloseTo(Math.PI / 2, 12);
  });

  it("Moves the shape when the wobble is on and repeats with a seed", () => {
    const cfg = LSYS_PRESETS.plant;
    const word = expand(cfg.axiom, parseRules(cfg.rules), 4, CAP).word;
    const still = turtle(word, cfg.angle, 0, rngFrom(7));
    const shaken = turtle(word, cfg.angle, 0.3, rngFrom(7));
    const again = turtle(word, cfg.angle, 0.3, rngFrom(7));
    expect(shaken.length).toBe(still.length);
    expect(shaken[10].x1).not.toBeCloseTo(still[10].x1, 6);
    expect(again[10].x1).toBeCloseTo(shaken[10].x1, 12);
  });
});
