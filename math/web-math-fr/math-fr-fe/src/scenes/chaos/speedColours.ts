import { GROUND, INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";

/**
 * the colours of the chapter, one for each quantity on the whole page: read from the kit tokens when asked, so a
 * picture follows the theme. each is a function that gives the colour at the moment of drawing
 */
export type Tone = () => string;

const HEX = /^#[0-9a-f]{6}$/i;

// the tokens are read again only when a colour the page already follows has changed
const held = { key: "", values: new Map<string, string>() };

function read(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const key = `${GROUND}${INK}${ONE}${TWO}${SKY}`;
  if (held.key !== key) {
    held.key = key;
    held.values.clear();
  }
  const known = held.values.get(name);
  if (known) return known;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--c-${name}`).trim();
  const value = HEX.test(raw) ? raw.toLowerCase() : fallback;
  held.values.set(name, value);
  return value;
}

const tokenOf =
  (name: string, fallback: string): Tone =>
  () =>
    read(name, fallback);

export const TIME: Tone = tokenOf("chart-2", "#9b8cf5");
export const PATH: Tone = tokenOf("chart-1", "#7ff0d8");
export const SPEED: Tone = tokenOf("chart-3", "#e5c76b");
export const ACCEL: Tone = tokenOf("chart-4", "#f08fb7");
export const AFTER: Tone = tokenOf("success", "#3fbf7f");
export const BEFORE: Tone = tokenOf("chart-5", "#ff6b6b");

/** the colour of text and lines that stand for no quantity, and the muted colour of axes */
export const PLAIN: Tone = () => INK;
export const QUIET: Tone = () => MUTED;
/** the colour of the page's ground, for a plate under a text that stands on a line, and the red of a warning */
export const PLATE: Tone = () => GROUND;
export const ALERT: Tone = tokenOf("destructive", "#d33f3f");

/** a part of a formula in a colour, as TeX: the colour is read when the text is made */
export const inColour = (tone: Tone, tex: string): string => `\\textcolor{${tone()}}{${tex}}`;

/** a part of a formula: its tex and, if it has one, its colour */
export type Part = readonly [tex: string, tone?: Tone];

/** the tex of parts joined by `glue`; each coloured part is wrapped when this runs, so call it from the getter `liveTex` makes */
export const texOf = (parts: readonly Part[], glue = " "): string => parts.map(([tex, tone]) => (tone ? inColour(tone, tex) : tex)).join(glue);

type Pose = Record<string, number | string>;

/**
 * the one way a formula's colours follow the theme: `pose` gets a `text` that is worked out each time the engine reads it, so a
 * colour in it is read at draw time and not when the scene is made. a spread of the result freezes the text; add values with `liveWith`
 */
export const liveTex = <T extends Pose>(pose: T, tex: () => string): T => Object.defineProperty({ ...pose }, "text", { get: tex, enumerable: true }) as T;

/** a live pose with more values, keeping its text getter */
export const liveWith = <T extends Pose>(pose: T, extra: Pose): T =>
  Object.defineProperty({ ...pose, ...extra }, "text", Object.getOwnPropertyDescriptor(pose, "text") as PropertyDescriptor) as T;
