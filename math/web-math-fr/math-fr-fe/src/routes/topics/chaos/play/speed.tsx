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
import { TaskPage, Verdict } from "@/components/TaskPage";
import { INK, ticks } from "@/lib/draw";
import { L } from "@/lib/lang";
import { useLook } from "@/lib/store";
import { FAST_RANGE, MOMENT_RANGE, momentAt, scene } from "@/scenes/chaos/speed";
import { NARROW_WIDTH } from "@/scenes/kit";
import { connect } from "@/scenes/stage/connect";
import { STEPS as STORY } from "@/storylines/chaos/speed";
import type { Act } from "@/storylines/chaos/speed";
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

const MODE_OPTIONS: { id: Mode; label: string }[] = [
  { id: "steady", label: L("Steady speed") },
  { id: "brake", label: L("Braking") },
  { id: "speedup", label: L("Speeding up") },
];

/** the width in pixels of the canvas of the story; a wide one when the page has not drawn it yet */
const canvasWidth = () => document.querySelector('main [data-slot="task-out"] canvas')?.getBoundingClientRect().width ?? NARROW_WIDTH;

const adapter = connect(scene, { answer: (read) => L("Answer: {{n}} metres", { n: Math.round(read.value("trueNo", "value")) }) });

function storyAct(act: Act, values: Record<string, number>, change: (next: Record<string, number>) => void) {
  switch (act) {
    case "fast":
      return (
        <div className="pr-4">
          <Slider label={L("Speed of the second car, in metres a second")} min={FAST_RANGE.min} max={FAST_RANGE.max} step={FAST_RANGE.step} value={values.fast} format={(v) => String(Math.round(v))} onChange={(v) => change({ ...values, fast: v })} />
        </div>
      );
    case "moment":
      return (
        <div className="pr-4">
          <Slider label={L("Moment, in seconds")} min={MOMENT_RANGE.min} max={MOMENT_RANGE.max} step={MOMENT_RANGE.step} value={values.moment} format={(v) => v.toFixed(1)} onChange={(v) => change({ ...values, moment: v })} />
        </div>
      );
    case "pieces":
      return (
        <Button onClick={() => change({ ...values, pieces: 1 })} disabled={values.pieces > 0}>
          {L("Shorter pieces")}
        </Button>
      );
  }
}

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
      title={L("A car and its speedometer")}
      where={L("Start of the topic.")}
      job={L("A car brakes before a traffic light. The speedometer shows its speed at every moment. Can the distance it covers be found from that alone?")}
      lead={L("Yes, by taking the speed afresh over short pieces of time. The whole topic grows from this.")}
      story={
        <StoryOf
          steps={STORY}
          scene={adapter}
          act={storyAct}
          pointer={{
            onDrag: (x, _y, at) => {
              if (at.step.act === "moment") at.change({ ...at.values, moment: momentAt(x, canvasWidth()) });
            },
            onRelease: () => {},
          }}
        />
      }
      input={
        <div className="space-y-3">
          <Text kind="note" as="p">
            {L("A car drives along a straight road. Choose how its speed behaves and its speed at the start, then move the moment along the graphs.")}
          </Text>
          <Choices options={MODE_OPTIONS} value={mode} onPick={(id) => setMode(id as Mode)} />
          <Slider label={L("Speed at the start, in metres a second")} min={SPEED_RANGE.min} max={SPEED_RANGE.max} step={SPEED_RANGE.step} value={start} format={(v) => String(Math.round(v))} onChange={setStart} />
          <PaletteBar />
        </div>
      }
      run={<Slider label={L("Moment, in seconds")} min={0} max={SPAN} step={MOMENT_STEP} value={moment} format={(v) => v.toFixed(1)} onChange={at} />}
      picture={
        <section ref={stage} className="space-y-2">
          <div>
            <div data-slot="plot" className={`${PLOT_HEIGHT} overflow-hidden`}>
              <Plot className="h-full w-full" box={wayPlot.box} deps={wayPlot.deps} onDrag={(x) => at(x)} draw={wayPlot.draw} />
            </div>
            <Caption>{L("Distance covered, in metres, against time, in seconds.")}</Caption>
          </div>
          <div>
            <div data-slot="plot" className={`${PLOT_HEIGHT} overflow-hidden`}>
              <Plot className="h-full w-full" box={ratePlot.box} deps={ratePlot.deps} onDrag={(x) => at(x)} draw={ratePlot.draw} />
            </div>
            <Caption>{L("Speed, in metres a second, against time, in seconds. The vertical line marks the same moment on both graphs.")}</Caption>
          </div>
        </section>
      }
      result={
        <Verdict>
          {L("At {{t}} s the speedometer shows {{v}} m/s and the car has covered {{s}} m.", {
            t: moment.toFixed(1),
            v: speedAt(mode, start, moment).toFixed(1),
            s: distanceAt(mode, start, moment).toFixed(1),
          })}
        </Verdict>
      }
      below={<SaveImage stage={stage} name="chaos-speed" />}
    />
  );
}
