import type { Pen } from "@/components/Plot";
import { WIDE_STAGE } from "@/scenes/kit";
import type { View } from "@/scenes/kit";
import { fitView } from "@/scenes/stage/camera";
import { drawScene, narrowOn, stageFor } from "@/scenes/stage/draw";
import { HIDDEN, actValues, advance, readOf, settle, valuesOf, viewOf } from "@/scenes/stage/engine";
import { prepareAhead } from "@/scenes/stage/prepare";
import { pixelsOf } from "@/scenes/stage/type";
import type { Items, Props, Read, Scene, State } from "@/scenes/stage/types";

type Sets = Record<string, number | string>;
export type Values = Record<string, number>;
export type Data = { values: Values };

/** a formula of the last frame drawn, where the page sets it over the canvas: its centre as shares of the canvas, its text size in pixels and its opacity */
export type Formula = { name: string; tex: string; left: number; top: number; size: number; alpha: number; colour: string };

/** the lines above the picture, each worked out from the settled picture of its step */
export type Tops<Is extends Items, T extends string> = Record<T, (read: Read<Is>) => string>;

/**
 * a scene of the engine in the form StoryOf takes: the page gives its steps, in which `set.step` is the index of
 * the step in the scene, and the values of the acts reach the scene as the values of the page. the one state the
 * frames are drawn from is kept here, between frames; every rule of the picture is in `advance`. the data the
 * steps need are worked out here too: those of the first two steps when the first frame is drawn, and of the step
 * after the one on show each time a step is reached
 */
export function connect<Is extends Items, T extends string = never>(scene: Scene<Is>, tops?: Tops<Is, T>) {
  let state: State | null = null;
  const kept = new Map<string, number>();
  const prepared = new Set<number>();
  const defaults = actValues(scene);
  // the view of the camera for a step on a canvas, worked out once for each step, size and values of the acts
  const views = new Map<string, View>();
  let formulas: Formula[] = [];
  // the stage the last frame was laid out on
  let onNarrow = false;
  const viewFor = (pen: Pen, step: number, values: Values, narrow: boolean): View => {
    const key = `${step}|${narrow}|${pen.width}|${pen.height}|${JSON.stringify(values)}`;
    const known = views.get(key);
    if (known) return known;
    const view = fitView(pen, scene, { step, values, narrow });
    views.set(key, view);
    return view;
  };
  return {
    DEFAULTS: defaults,
    /** the size of the stage on a narrow canvas, when the scene has one: the page makes its canvas as tall as it is wide */
    narrow: scene.narrow ?? null,
    /** the size of the stage on a wide canvas, when the scene names one */
    wide: scene.wide ?? null,
    /** whether the scene has a camera: the page then stands in two columns, whatever the route says */
    camera: Boolean(scene.camera),
    build: (values: Values): Data => ({ values }),
    draw(pen: Pen, data: Data, _fade: unknown, set: Sets, t: number, playing?: boolean): void {
      prepareAhead(scene.steps, Number(set.step), prepared);
      const narrow = narrowOn(scene, pen.width, pen.height);
      onNarrow = narrow;
      const view = scene.camera ? viewFor(pen, Number(set.step), data.values, narrow) : undefined;
      const now = advance(scene, state, { step: Number(set.step), values: data.values, t, playing: playing !== false, narrow, view });
      state = now;
      drawScene(pen, scene, now, kept);
      const st = stageFor(pen, scene, now);
      const read = readOf(scene, now);
      formulas = Object.entries(scene.items).flatMap(([name, def]) => {
        const alpha = read.alpha(name);
        if (def.kind !== "formula" || alpha < HIDDEN) return [];
        const own = valuesOf(now, name);
        const [left, up] = st.at(own.x, own.y);
        return [{ name, tex: now.texts[name] ?? "", left, top: 1 - up, size: pixelsOf(st, "main") * own.scale, alpha, colour: def.colour }];
      });
    },
    /** the formulas of the last frame drawn, for the page to set over the canvas */
    formulas: (): Formula[] => formulas,
    /**
     * the stage point under a pointer, and the stage it is on. the page hands out the point as if the camera looked at the whole stage; a scene with a
     * camera looks at a part of it (the view of the last frame), so the point is mapped through that view
     */
    pointOf: (x: number, y: number): { x: number; y: number; narrow: boolean } => {
      const whole = onNarrow && scene.narrow ? scene.narrow : (scene.wide ?? WIDE_STAGE);
      if (!scene.camera || !state) return { x, y, narrow: onNarrow };
      const view = viewOf(state);
      return { x: view.x0 + (x / whole.w) * (view.x1 - view.x0), y: view.y0 + (y / whole.h) * (view.y1 - view.y0), narrow: onNarrow };
    },
    topLine: (top: T, data: Data, set: Sets): string => (tops ? tops[top](readOf(scene, settle(scene, { step: Number(set.step), values: data.values, t: 0 }))) : ""),
    applyAct: (set: Sets): Sets => set,
    onStep: (): Values => defaults,
    /** the values an item of a layer is held at in the last frame, for the page's `layer` */
    layerValues: (item: string): Props => (state ? valuesOf(state, item) : {}),
  };
}
