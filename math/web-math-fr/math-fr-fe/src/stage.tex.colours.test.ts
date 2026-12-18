import { afterAll, describe, expect, it } from "vitest";
import { retone } from "@/lib/draw";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import { Book, Sheet, layOf } from "@/scenes/stage/sheet";
import { inColour, laid, liveTex, liveWith, texOf } from "@/scenes/stage/tex";

/**
 * a coloured part of a formula is read in the colour of its role when the formula is drawn, not when the step was built: a step is built once,
 * with the theme of that moment (dark on a first visit), and a visitor in the light theme must still see every part in the full colour of its role
 */
const DARK: Record<string, string> = { "--c-background": "#0b0e13", "--c-foreground": "#f2f4f7", "--c-muted-foreground": "#9aa3b0", "--c-border": "#2a313b", "--c-selected": "#7ff0d8", "--c-chart-4": "#f08fb7", "--c-secondary": "#9b8cf5" };
const LIGHT: Record<string, string> = { "--c-background": "#f4f6f8", "--c-foreground": "#0c1016", "--c-muted-foreground": "#5c6572", "--c-border": "#dde2e8", "--c-selected": "#0f8f74", "--c-chart-4": "#c9528a", "--c-secondary": "#6a5bd6" };
const ROLES = Object.keys(ROLE_TONES) as Tone[];

const theme = (vars: Record<string, string>) => {
  const doc = { defaultView: { getComputedStyle: () => ({ getPropertyValue: (name: string) => vars[name] ?? "" }) } } as unknown as Document;
  retone(doc);
};

const channel = (hex: string, at: number): number => {
  const v = parseInt(hex.slice(1 + at * 2, 3 + at * 2), 16) / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string): number => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const coloursIn = (tex: string): string[] => [...tex.matchAll(/\\textcolor\{(#[0-9a-f]{6})\}/gi)].map((m) => m[1].toLowerCase());

afterAll(() => theme({}));

describe("the colours of the parts of a formula follow the theme", () => {
  it("a formula built in the dark theme is drawn in the light colours of every role after the switch", () => {
    theme(DARK);
    const book = new Book((id) => `[${id}]`);
    const sheet = new Sheet("tex", layOf(false), 0, book);
    const parts = ROLES.map((tone) => [`x_{${tone}}`, ROLE_TONES[tone]] as const);
    const name = sheet.formula(() => texOf(parts.map(([tex, tone]) => [tex, tone] as const)), 50, 20, { chars: 20 });
    expect(coloursIn(String(sheet.pose[name].text))).toEqual(ROLES.map((t) => DARK[{ ink: "--c-foreground", muted: "--c-muted-foreground", one: "--c-selected", two: "--c-chart-4", sky: "--c-secondary" }[t]]));
    theme(LIGHT);
    const seen = coloursIn(String(sheet.pose[name].text));
    expect(seen).toEqual(ROLES.map((t) => ROLE_TONES[t]()));
    for (const colour of seen) expect(contrast(colour, LIGHT["--c-background"])).toBeGreaterThanOrEqual(3);
  });

  it("every way of laying a pose over another keeps the colours live", () => {
    theme(DARK);
    const tone = ROLE_TONES.ink;
    const base = liveTex({ x: 1 }, () => inColour(tone, "D"));
    const shapes = [liveWith(base, { y: 2 }), laid(base, { alpha: 0 }), laid({ alpha: 0 }, base), laid(laid(base, { side: 1 }), { alpha: 1 })];
    theme(LIGHT);
    for (const pose of shapes) expect(String(pose.text)).toBe(`\\textcolor{${LIGHT["--c-foreground"]}}{D}`);
  });
});
