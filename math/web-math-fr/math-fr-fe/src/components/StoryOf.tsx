import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import { Explain } from "@/components/Explain";
import { FormulaLayer } from "@/components/FormulaLayer";
import { Plot } from "@/components/Plot";
import type { Pen } from "@/components/Plot";
import { Story } from "@/components/Story";
import { ToLab, ToNext } from "@/components/TaskPage";
import { explanationsOf, stepText, textsHere } from "@/explain/texts";
import { UNIT } from "@/lib/panes";
import { useStoryClock } from "@/lib/storyClock";
import { clampStep, easeFade, settled } from "@/lib/storyline";
import type { StoryStep } from "@/lib/storyline";
import { stagePoint } from "@/scenes/kit";
import type { StageSize } from "@/scenes/kit";
import type { Formula } from "@/scenes/stage/connect";
import { stackedOn } from "@/scenes/stage/field";

type Fades = Record<string, number>;
type Sets = Record<string, number | string>;

export type Scene<F extends Fades, S extends Sets, T extends string, A extends string, V, D> = {
  DEFAULTS: V;
  build: (values: V) => D;
  draw: (pen: Pen, data: D, fade: F, set: S, t: number, playing?: boolean) => void;
  topLine: (top: T, data: D, set: S, fade?: F, t?: number, playing?: boolean) => string;
  applyAct: (set: S, values: V, act: A | null) => S;
  onStep: (values: V) => V;
  /** the stage of a scene of the engine on a narrow canvas: the canvas is then as tall as it is wide */
  narrow?: StageSize | null;
  /** the stage of a scene of the engine on a wide canvas, when it names one */
  wide?: StageSize | null;
  /** a scene with a camera: its page always has the field of 4 to 3 over the whole block */
  camera?: boolean;
  /** the formulas of the last frame drawn, which the page sets over the canvas */
  formulas?: () => Formula[];
};

export type At<F extends Fades, S extends Sets, T extends string, A extends string, V> = {
  step: StoryStep<F, S, T, A>;
  values: V;
  change: (next: V) => void;
  set: S;
};

type Props<F extends Fades, S extends Sets, T extends string, A extends string, V, D> = {
  steps: StoryStep<F, S, T, A>[];
  scene: Scene<F, S, T, A, V, D>;
  act: (act: A, values: V, change: (next: V) => void, data: D, set: S) => ReactNode;
  tune?: (step: StoryStep<F, S, T, A>, values: V, change: (next: V) => void, data: D, set: S) => ReactNode;
  top?: (step: StoryStep<F, S, T, A>, data: D, set: S) => ReactNode | undefined;
  aside?: (step: StoryStep<F, S, T, A>, data: D, set: S) => ReactNode;
  /** a picture drawn under the scene's canvas, such as a solid in three dimensions, driven by the same values */
  layer?: (data: D, fade: F, set: S, t: number, playing: boolean) => ReactNode;
  pointer?: {
    onDrag: (x: number, y: number, at: At<F, S, T, A, V>) => void;
    onRelease: (at: At<F, S, T, A, V>) => void;
  };
  /** the picture over the whole width of the block in a field of 4 to 3 from 900 pixels wide; a scene with a camera always has it */
  field?: boolean;
};

export function StoryOf<F extends Fades, S extends Sets, T extends string, A extends string, V, D>({
  steps,
  scene,
  act,
  tune,
  top,
  aside,
  layer,
  pointer,
  field,
}: Props<F, S, T, A, V, D>): JSX.Element {
  const host = useRef<HTMLElement | null>(null);
  const [formulas, setFormulas] = useState<Formula[]>([]);
  const lastFormulas = useRef("");
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<V>(scene.DEFAULTS);
  const live = useRef<V>(scene.DEFAULTS);
  const [shown, setShown] = useState<F>(steps[0].fade);
  const [eased, setEased] = useState(0);
  const clock = useStoryClock(host);

  const current = steps[step];
  const data = useMemo(() => scene.build(values), [scene, values]);
  const set = useMemo(() => scene.applyAct(current.set, values, current.act), [scene, current, values]);

  // the shown fade is moved while rendering, once for each clock time, so a frame eases it one
  // share of the way; an effect would paint the frame first and then paint it again
  if (!settled(shown, current.fade)) {
    if (!clock.playing) {
      setShown(current.fade);
    } else if (eased !== clock.time) {
      setShown(easeFade(shown, current.fade, clock.dt));
      setEased(clock.time);
    }
  }

  // the values are also kept outside the render, so a pointer event that comes before the next
  // render builds on what the event before it left
  useLayoutEffect(() => {
    live.current = values;
  }, [values]);

  const change = (next: V) => {
    live.current = next;
    setValues(next);
  };

  const go = (n: number) => {
    const next = clampStep(n, steps.length);
    if (next === step) return;
    setStep(next);
    setValues((v) => scene.onStep(v));
  };

  const where = (): At<F, S, T, A, V> => ({
    step: current,
    values: live.current,
    change,
    set: scene.applyAct(current.set, live.current, current.act),
  });

  const drag = (x: number, y: number) => {
    const canvas = host.current?.querySelector("canvas");
    if (!canvas || !pointer) return;
    const rect = canvas.getBoundingClientRect();
    const [sx, sy] = stagePoint(x, y, rect.width, rect.height, scene.narrow && stackedOn(Boolean(scene.camera), rect.width, rect.height) ? scene.narrow : (scene.wide ?? undefined));
    pointer.onDrag(sx, sy, where());
  };

  const own = top?.(current, data, set);
  const line = own !== undefined ? own : current.top !== null ? scene.topLine(current.top, data, set, shown, clock.time, clock.playing) : null;
  // a page with an approved file takes its step texts and explanations from it, the page's own say otherwise
  const approved = useMemo(() => textsHere(), []);
  const says = useMemo(() => steps.map((s) => stepText(approved, s.id) ?? s.say), [steps, approved]);
  const acts = steps.flatMap((s) => (s.act !== null ? [act(s.act, values, () => {}, data, set)] : []));

  const plot = (
    <Plot
      className="h-full w-full"
      box={UNIT}
      deps={[clock.time, clock.playing, shown, set, data]}
      draw={(pen) => {
        scene.draw(pen, data, shown, set, clock.time, clock.playing);
        const next = scene.formulas?.();
        const key = JSON.stringify(next ?? []);
        if (next && key !== lastFormulas.current) {
          lastFormulas.current = key;
          setFormulas(next);
        }
      }}
      onDrag={pointer ? drag : undefined}
      onRelease={pointer ? () => pointer.onRelease(where()) : undefined}
    />
  );

  return (
    <Story
      count={steps.length}
      step={step}
      onStep={go}
      say={says[step] ?? current.say}
      says={says}
      explain={<Explain key={current.id} items={explanationsOf(approved, current.id)} />}
      top={line}
      picture={
        layer || scene.formulas ? (
          <div className="relative h-full w-full overflow-hidden rounded-[inherit] [container-type:size]">
            {layer?.(data, shown, set, clock.time, clock.playing)}
            <div className="absolute inset-0 overflow-hidden rounded-[inherit]">{plot}</div>
            {scene.formulas ? <FormulaLayer items={formulas} /> : null}
          </div>
        ) : (
          plot
        )
      }
      aside={aside?.(current, data, set)}
      tune={tune?.(current, values, setValues, data, set)}
      act={current.act !== null ? act(current.act, values, setValues, data, set) : null}
      acts={acts}
      end={
        <>
          <ToLab />
          <ToNext />
        </>
      }
      playing={clock.playing}
      onToggle={clock.toggle}
      hostRef={host}
      stepId={current.id}
      tall={Boolean(scene.narrow)}
      field={field || scene.camera === true}
    />
  );
}
