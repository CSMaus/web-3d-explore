import type { Pen } from "@/components/Plot";
import type { Stage, StageSize, View } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import type { Mark, Side } from "@/scenes/stage/place";
import type { Lazy } from "@/scenes/stage/prepare";
import type { Role } from "@/scenes/stage/type";

/** what a kind draws with: the pen, and the stage the pen's canvas is fitted to */
export type Ctx = { pen: Pen; st: Stage };

/** a dot that moves leaves a trail behind it, unless the pose says `trail: 0` */
export type DotItem = { kind: "dot"; colour: string };
export type SegmentItem = { kind: "segment"; colour: string; weight: number };
/** a broken line or curve through points worked out once, when the scene is made, or when the step that needs it is prepared */
export type PathItem = { kind: "path"; pts: Point[] | Lazy<Point[]>; colour: string; weight: number };
/** a filled box from `base` to `base + height`; with `least`, a box shorter than that many stage units is drawn that tall */
export type BarItem = { kind: "bar"; colour: string; least?: number };
export type FrameItem = { kind: "frame"; colour: string; weight: number };
/** text; with `of` it stands beside the named item, where the shared placer finds clear room, else at its own x and y; `role` is the kind of text it is set in (`label` by default) */
export type LabelItem = { kind: "label"; colour: string; align: CanvasTextAlign; of?: string; sides?: Side[]; first?: boolean; role?: Role };
export type NumberItem = { kind: "number"; colour: string; align: CanvasTextAlign; format: (value: number) => string };
/** a line with this many divisions, drawn from its first end by its share */
export type ScaleItem = { kind: "scale"; colour: string; divisions: number };
/** members shown at the group's own opacity times theirs; they show only while the group is named too */
export type GroupItem = { kind: "group"; members: readonly string[] };
/**
 * `defaults` gives the value a property has where no pose, act, cue or link gives it; a property without a default starts
 * at 0, and in a scene with a camera every step that shows the item must give it a value for each such property
 */
export type CustomItem<P extends string = string> = {
  kind: "custom";
  props: readonly P[];
  defaults?: { [K in P]?: number };
  draw: (ctx: Ctx, p: Record<P, number>) => void;
  marks?: (ctx: Ctx, p: Record<P, number>) => Mark[];
  /** drawn before every item that is not `under`, whatever the order the items were named in: a heavy picture that the items of the scene stand over */
  under?: boolean;
};
/**
 * a picture under the canvas, such as a solid in three dimensions: nothing is drawn here, its held values are read
 * with `layerValues`. `marks` gives the boxes it takes on the stage, so labels and the checks of layout see it;
 * `defaults` is as for a custom item
 */
export type LayerItem<P extends string = string> = { kind: "layer"; props: readonly P[]; defaults?: { [K in P]?: number }; marks?: (ctx: Ctx, p: Record<P, number>) => Mark[] };

/**
 * a formula the page sets with its formula component over the canvas: its tex is the `text` of its pose, `x` and `y`
 * are its centre, `w` and `h` the box it takes on the stage, `scale` its size as a multiple of the main text size.
 * nothing is drawn on the canvas; the box is what the layout and the labels see. with `of`, its tex is made from its held `value` on every frame
 * (a record with a number in it that follows the picture), and the `text` of its pose is not used
 */
export type FormulaItem = { kind: "formula"; colour: string; of?: (value: number) => string };
/**
 * a line between two items, that follows them as they move: it runs from the anchor of `from`, moved by `dx0` and
 * `dy0`, to the item `to`, as far as the share `draw`; `dx1` and `dy1` move the anchor of `to` to the place on it that the line would like to end at. the
 * engine finds its way (`route.ts`): the shortest free one, which ends on `to` and crosses nothing; `within` names an item the line may lie over, such as the
 * formula that both of its ends are parts of
 */
export type TieItem = { kind: "tie"; from: string; to: string; colour: string; weight: number; within?: string };

export type Item = DotItem | SegmentItem | PathItem | BarItem | FrameItem | LabelItem | NumberItem | ScaleItem | GroupItem | CustomItem | LayerItem | FormulaItem | TieItem;
export type Items = Record<string, Item>;
export type Kind = Item["kind"];

/** the properties each kind of item has, besides alpha, which every item has */
type OwnProps = {
  dot: "x" | "y" | "size" | "trail";
  segment: "x0" | "y0" | "x1" | "y1" | "draw";
  path: "x" | "y" | "draw";
  bar: "x" | "base" | "height" | "width";
  frame: "x0" | "y0" | "x1" | "y1";
  label: "x" | "y";
  number: "x" | "y" | "value";
  scale: "x0" | "y0" | "x1" | "y1" | "draw";
  group: never;
  formula: "x" | "y" | "w" | "h" | "scale" | "value";
  tie: "dx0" | "dy0" | "dx1" | "dy1" | "draw";
};

export type PropNames<I extends Item> = I extends { props: readonly (infer P)[] } ? P & string : I extends { kind: infer K extends keyof OwnProps } ? OwnProps[K] : never;
/** every item has `alpha`, and `side`: from 0 (a main item) to 1 (a side item, drawn at the opacity of `SIDE_ALPHA`) */
type Named<I extends Item> = PropNames<I> | "alpha" | "side";

/** the values of one item in a pose; a label or a formula may also carry its text */
export type PoseOf<I extends Item> = { [P in Named<I>]?: number } & (I extends LabelItem | FormulaItem ? { text?: string } : unknown);
/** the items shown on a step and the values they have there; an item not named is not shown */
export type Pose<Is extends Items> = { [K in keyof Is]?: PoseOf<Is[K]> };

/** the values of the acts by name, as a cue that depends on an act reads them */
export type ActValues = Record<string, number>;

/**
 * at this many seconds from the entry of the step, the property of the item moves to a value over some seconds. the
 * value may be worked out from the values of the acts; a plain number does not take the aim away from a property
 * that an act of the step names, and a function does
 */
export type Cue<Is extends Items> = {
  [K in keyof Is & string]: { at: number; item: K; prop: Named<Is[K]>; to: number | ((values: ActValues) => number); over?: number };
}[keyof Is & string];

/** what a button or slider changes: its starting value, the values it puts in the pose, and those it puts in the narrow pose */
export type Act<Is extends Items> = { start: number; pose: (value: number) => Pose<Is>; narrow?: (value: number) => Pose<Is> };

/**
 * a step of a scene: its pose, its cues and its acts. `narrow` is laid over the pose, item by item, on a canvas
 * narrower than `NARROW_WIDTH` (the scene then has a `narrow` stage), and `narrowCues` replace the cues there.
 * `needs` are the data of the step that are worked out ahead of the reader, one step before it is reached.
 * `layout` is the name of the step's layout, and `hero` the names of the items that are its main picture: a list of item names, or one name
 */
export type StepLayout = "solo" | "pair" | "source" | "rows" | "stack";
export type Step<Is extends Items> = { id: string; pose: Pose<Is>; cues?: Cue<Is>[]; acts?: string[]; narrow?: Pose<Is>; narrowCues?: Cue<Is>[]; needs?: Lazy<unknown>[]; layout?: StepLayout; hero?: (keyof Is & string) | readonly (keyof Is & string)[] };

/** the reading of the drawn picture a link takes its number from */
export type Read<Is extends Items> = {
  /** the opacity an item is drawn with, groups included */
  alpha: (item: keyof Is & string) => number;
  value: <K extends keyof Is & string>(item: K, prop: Named<Is[K]>) => number;
  /** where a time that repeats every this many seconds stands, from 0 to 1, by the clock: it never restarts with a step */
  loop: (seconds: number) => number;
};

/** a property whose value is worked out from the drawn picture on every frame, so it can never disagree with it */
export type Link<Is extends Items> = {
  [K in keyof Is & string]: { item: K; prop: Exclude<Named<Is[K]>, "alpha">; of: (read: Read<Is>) => number };
}[keyof Is & string];

export type Scene<Is extends Items> = {
  items: Is;
  steps: Step<Is>[];
  acts: Record<string, Act<Is>>;
  links: Link<Is>[];
  /** the size of the stage on a narrow canvas; a scene without one is laid out on the wide stage on every width */
  narrow?: StageSize;
  /** the size of the stage on a wide canvas; a scene without one keeps the wide stage of 100 by 75 units */
  wide?: StageSize;
  /** a scene with a camera fits the stage to what is shown on each step: the page gives the view, the engine moves to it */
  camera?: boolean;
  /** a scene with a camera keeps the sizes of text from before pack 7 until its page is rebuilt on the sizes of the agreement */
  oldType?: boolean;
};

export type Props = Record<string, number>;

/** how one kind of item is drawn: its values before a pose names them, its drawing, what a label keeps clear of, and where a label beside it points to */
export type Drawer<D extends Item> = {
  start: (def: D) => Props;
  draw: (ctx: Ctx, def: D, p: Props) => void;
  marks: (ctx: Ctx, def: D, p: Props) => Mark[];
  anchor: (def: D, p: Props) => Point;
};

/** where a held value stands, where it is going, and how fast it may go */
export type Cell = { v: number; to: number; rate: number };

export type State = {
  /** the clock time of the last frame */
  t: number;
  step: number;
  /** seconds since the step came on show; infinite for a settled picture */
  age: number;
  cells: Record<string, Cell>;
  texts: Record<string, string>;
  /** where each dot has been, newest last, for the trail it leaves; empty on entering a step */
  trails: Record<string, Point[]>;
  /** in a scene with a camera, the items (and `camera`) that wait out a change of step: they fade out where they stand, take the new step's values hidden and fade in; empty or left out when none waits */
  moving?: string[];
};

/** `narrow` is true when the canvas is narrow and the scene has a narrow stage: the narrow poses then apply */
export type Input = { step: number; values: Record<string, number>; t: number; playing: boolean; narrow?: boolean; view?: View };
