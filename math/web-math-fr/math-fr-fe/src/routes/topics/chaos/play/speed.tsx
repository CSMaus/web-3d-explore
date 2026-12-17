import { createFileRoute } from "@tanstack/react-router";
import { Button, Text } from "@kit/index";
import { useMemo, useRef, useState } from "react";
import { Caption } from "@/components/Caption";
import { Choices } from "@/components/Choices";
import { PaletteBar } from "@/components/PaletteBar";
import { Plot, type Box, type Pen } from "@/components/Plot";
import { SaveImage } from "@/components/SaveImage";
import { Slider } from "@/components/Slider";
import { StoryOf } from "@/components/StoryOf";
import type { At } from "@/components/StoryOf";
import { TaskPage, Verdict } from "@/components/TaskPage";
import { INK, ticks } from "@/lib/draw";
import { useLook } from "@/lib/store";
import { HALVE_MOST, scene } from "@/scenes/chaos/speed";
import { dragRange, momentAt } from "@/scenes/chaos/speedDrag";
import { pageWord, word, wordWith } from "@/scenes/chaos/speedText";
import { connect } from "@/scenes/stage/connect";
import { decimalOf } from "@/scenes/stage/plain";
import { DRAG_ACTS, STEPS as STORY } from "@/storylines/chaos/speed";
import type { Act, Fade, Top } from "@/storylines/chaos/speed";
import { GAP_ORDERS, SIDE_AFTER, SIDE_BEFORE, gapOf } from "@/systems/derivative";
import { SPAN, curveOf, distanceAt, speedAt, type Mode } from "@/systems/motion";

export const Route = createFileRoute("/topics/chaos/play/speed")({
  component: SpeedPage,
});

const START_SPEED = 20;
const START_MOMENT = 2;
const SPEED_RANGE = { min: 5, max: 30, step: 1 };
const MOMENT_STEP = 0.1;
const CURVE_POINTS = 160;
const HEADROOM = 1.1;
const CURVE_WEIGHT = 2;
const MARK_RADIUS = 4;
const PLOT_HEIGHT = "h-[min(230px,calc(50vh-8rem))]";

// the readout of the slider of a dragged point shows hundredths
const ROUND_TO = 100;
// the readout of the gap shows this many digits that count: 0.91, 0.012
const GAP_DIGITS = 2;
/** a number of a readout with the decimal sign of the page's language */
const local = (v: number): string => String(v).replace(".", decimalOf());
/** a number of the experiment to one decimal place, with the decimal sign of the page's language */
const tenth = (v: number): string => v.toFixed(1).replace(".", decimalOf());

const MODE_OPTIONS: { id: Mode; label: string }[] = [
  { id: "steady", label: word("exp.steady") },
  { id: "brake", label: word("exp.brake") },
  { id: "speedup", label: word("exp.speedup") },
];

const adapter = connect(scene);

type Values = Record<string, number>;

function storyAct(act: Act, values: Values, change: (next: Values) => void) {
  switch (act) {
    case "squeeze":
      return (
        <div className="space-y-3 pr-4">
          {/* the slider is the mirror of the order the scene keeps: to the right the gap is longer, to the left it is squeezed */}
          <Slider
            label={word("gap.slider")}
            min={GAP_ORDERS.min}
            max={GAP_ORDERS.max}
            step={GAP_ORDERS.step}
            value={GAP_ORDERS.max - values.gap}
            format={(v) => local(Number(gapOf(GAP_ORDERS.max - v).toPrecision(GAP_DIGITS)))}
            onChange={(v) => change({ ...values, gap: GAP_ORDERS.max - v })}
          />
          <Choices
            options={[
              { id: String(SIDE_AFTER), label: word("side.after") },
              { id: String(SIDE_BEFORE), label: word("side.before") },
            ]}
            value={String(values.side)}
            onPick={(id) => change({ ...values, side: Number(id) })}
          />
        </div>
      );
    case "halve":
      return (
        <Button onClick={() => change({ ...values, halve: values.halve + 1 })} disabled={values.halve >= HALVE_MOST}>
          {word("halve.button")}
        </Button>
      );
    case "tangent":
    case "function":
    case "sign":
    case "slope":
      // the point is moved on the picture itself, with the mouse or a finger; the slider does the same for a reader with no pointer
      return (
        <div className="pr-4">
          <Slider
            label={word(act === "slope" ? "axis.dist" : "exp.moment")}
            min={dragRange(act).min}
            max={dragRange(act).max}
            step={dragRange(act).step}
            value={values[act]}
            format={(v) => local(Math.round(v * ROUND_TO) / ROUND_TO)}
            onChange={(v) => change({ ...values, [act]: v })}
          />
        </div>
      );
  }
}

type Where = At<Fade, Record<string, number | string>, Top, Act, Values>;

/** on a step with a point to drag, a press or a drag on the picture sets the moment of the point by where the pointer is across the graph, wherever it is up and down */
const storyPointer = {
  onDrag: (sx: number, sy: number, at: Where) => {
    if (!DRAG_ACTS.some((act) => act === at.step.act)) return;
    const place = adapter.pointOf(sx, sy);
    at.change({ ...at.values, [at.step.id]: momentAt(at.step.id, place.x, place.narrow) });
  },
  onRelease: () => {},
};

/** the box of a graph from its curve, from 0 up to a little above its highest value */
function boxOf(curve: [number, number][]): Box {
  const top = Math.max(1, ...curve.map(([, y]) => y));
  return { x0: 0, x1: SPAN, y0: 0, y1: top * HEADROOM };
}

function SpeedPage() {
  const palette = useLook((s) => s.palette);
  const stage = useRef<HTMLElement | null>(null);
  const [mode, setMode] = useState<Mode>("brake");
  const [start, setStart] = useState(START_SPEED);
  const [moment, setMoment] = useState(START_MOMENT);

  const way = useMemo(() => curveOf((t) => distanceAt(mode, start, t), CURVE_POINTS), [mode, start]);
  const rate = useMemo(() => curveOf((t) => speedAt(mode, start, t), CURVE_POINTS), [mode, start]);
  const wayBox = useMemo(() => boxOf(way), [way]);
  const rateBox = useMemo(() => boxOf(rate), [rate]);
  const colours = [palette.roles[0] ?? palette.ink, palette.roles[2] ?? palette.ink];

  const at = (x: number) => setMoment(Math.max(0, Math.min(SPAN, x)));
  const graph = (curve: [number, number][], box: Box, colour: string, value: number) => ({
    box,
    deps: [curve, box, moment, palette],
    draw: (pen: Pen) => {
      ticks(pen);
      pen.line(curve, colour, CURVE_WEIGHT);
      pen.line([[moment, box.y0], [moment, box.y1]], INK, 1);
      pen.dot(moment, value, MARK_RADIUS, colour);
    },
  });
  const wayPlot = graph(way, wayBox, colours[0], distanceAt(mode, start, moment));
  const ratePlot = graph(rate, rateBox, colours[1], speedAt(mode, start, moment));

  return (
    <TaskPage
      title={pageWord("title")}
      where={pageWord("where")}
      job={pageWord("question")}
      lead={pageWord("leads")}
      story={<StoryOf steps={STORY} scene={adapter} act={storyAct} pointer={storyPointer} />}
      input={
        <div className="space-y-3">
          <Text kind="note" as="p">
            {word("exp.intro")}
          </Text>
          <Choices options={MODE_OPTIONS} value={mode} onPick={(id) => setMode(id as Mode)} />
          <Slider label={word("exp.start")} min={SPEED_RANGE.min} max={SPEED_RANGE.max} step={SPEED_RANGE.step} value={start} format={(v) => String(Math.round(v))} onChange={setStart} />
          <PaletteBar />
        </div>
      }
      run={<Slider label={word("exp.moment")} min={0} max={SPAN} step={MOMENT_STEP} value={moment} format={tenth} onChange={at} />}
      picture={
        <section ref={stage} className="space-y-2">
          <div>
            <div data-slot="plot" className={`${PLOT_HEIGHT} overflow-hidden`}>
              <Plot className="h-full w-full" box={wayPlot.box} deps={wayPlot.deps} onDrag={(x) => at(x)} draw={wayPlot.draw} />
            </div>
            <Caption>{word("exp.way")}</Caption>
          </div>
          <div>
            <div data-slot="plot" className={`${PLOT_HEIGHT} overflow-hidden`}>
              <Plot className="h-full w-full" box={ratePlot.box} deps={ratePlot.deps} onDrag={(x) => at(x)} draw={ratePlot.draw} />
            </div>
            <Caption>{word("exp.rate")}</Caption>
          </div>
        </section>
      }
      result={
        <Verdict>
          {wordWith("exp.read", {
            t: tenth(moment),
            v: tenth(speedAt(mode, start, moment)),
            s: tenth(distanceAt(mode, start, moment)),
          })}
        </Verdict>
      }
      below={<SaveImage stage={stage} name="chaos-speed" />}
    />
  );
}
