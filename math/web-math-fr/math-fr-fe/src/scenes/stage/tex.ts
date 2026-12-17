/**
 * formulas with colours that follow the theme: a part of a formula in a colour is TeX whose colour is read when the text is made, so the pose
 * of a formula gets a `text` that is worked out each time the engine reads it
 */

/** a colour read when it is drawn */
export type Colour = () => string;

/** a part of a formula in a colour as TeX: the colour is read when the text is made */
export const inColour = (tone: Colour, tex: string): string => `\\textcolor{${tone()}}{${tex}}`;

/** a part of a formula: its tex and, if it has one, its colour */
export type Part = readonly [tex: string, tone?: Colour];

/** the tex of parts joined by `glue`; each coloured part is wrapped when this runs, so call it from the getter `liveTex` makes */
export const texOf = (parts: readonly Part[], glue = " "): string => parts.map(([tex, tone]) => (tone ? inColour(tone, tex) : tex)).join(glue);

type Pose = Record<string, number | string>;

/** the one way a formula's colours follow the theme: `pose` gets a `text` that is worked out each time the engine reads it. a spread of the result freezes the text; add values with `liveWith` */
export const liveTex = <T extends Pose>(pose: T, tex: () => string): T => Object.defineProperty({ ...pose }, "text", { get: tex, enumerable: true }) as T;

/** a live pose with more values, keeping its text getter */
export const liveWith = <T extends Pose>(pose: T, extra: Pose): T =>
  Object.defineProperty({ ...pose, ...extra }, "text", Object.getOwnPropertyDescriptor(pose, "text") as PropertyDescriptor) as T;
