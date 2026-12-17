import { createFileRoute } from "@tanstack/react-router";
import { Button, Switch, Text } from "@kit/index";
import { useMemo, useRef, useState } from "react";
import { Choices } from "@/components/Choices";
import { Equations } from "@/components/Equations";
import { PaletteBar } from "@/components/PaletteBar";
import { Plot, type Box } from "@/components/Plot";
import { Caption } from "@/components/Caption";
import { Readout } from "@/components/Readout";
import { RunBar } from "@/components/RunBar";
import { SaveImage } from "@/components/SaveImage";
import { Slider } from "@/components/Slider";
import { StoryOf } from "@/components/StoryOf";
import type { At } from "@/components/StoryOf";
import { TaskPage, Verdict } from "@/components/TaskPage";
import { api } from "@/lib/api";
import { TOPIC } from "@/lib/chaos";
import { INK, ticks } from "@/lib/draw";
import { useRunner } from "@/lib/runner";
import { useLook } from "@/lib/store";
import { QUARTERS, scene } from "@/scenes/chaos/field";
import { dragRange, momentAt } from "@/scenes/chaos/fieldCurve";
import { startAt } from "@/scenes/chaos/fieldField";
import { pageWord, word, wordWith } from "@/scenes/chaos/fieldText";
import { connect } from "@/scenes/stage/connect";
import { decimalOf, plainTo } from "@/scenes/stage/plain";
import { STEPS } from "@/storylines/chaos/field";
import type { Act, Fade, Top } from "@/storylines/chaos/field";
import { START_RANGE } from "@/systems/equation";
import { integrate, type Field, type Method } from "@/systems/flow";

export const Route = createFileRoute("/topics/chaos/play/field")({
  loader: () => api.system(TOPIC, "field"),
  component: FieldPage,
});

const adapter = connect(scene);

type Values = Record<string, number>;

// the readout of the slider of a dragged point shows hundredths
const ROUND_DIGITS = 2;
/** a value of a slider with the digits kept, written with the decimal sign of the page: a comma in Russian and French, a point in English and Korean */
const shown = (v: number, digits: number): string => v.toFixed(digits).replace(".", decimalOf());
// the touch area of the switch of the drip, in rem: a finger takes it
const TOUCH_ROW = "min-h-11";

function storyAct(act: Act, values: Values, change: (next: Values) => void) {
  switch (act) {
    case "quarter":
      return (
        <Button onClick={() => change({ ...values, quarter: values.quarter + 1 })} disabled={values.quarter >= QUARTERS}>
          {word("quarter.button")}
        </Button>
      );
    case "finer":
      return (
        <Button onClick={() => change({ ...values, finer: 1 })} disabled={values.finer > 0}>
          {word("finer.button")}
        </Button>
      );
    case "solution":
      // the point is moved on the picture itself, with the mouse or a finger; the slider does the same for a reader with no pointer
      return (
        <div className="pr-4">
          <Slider
            label={word("axis.time")}
            min={dragRange().min}
            max={dragRange().max}
            step={dragRange().step}
            value={values.solution}
            format={(v) => plainTo(v, ROUND_DIGITS)}
            onChange={(v) => change({ ...values, solution: v })}
          />
        </div>
      );
    case "start":
      return (
        <div className="max-w-2xl">
          <Slider label={word("start.slider")} min={START_RANGE.min} max={START_RANGE.max} step={START_RANGE.step} value={values.start} format={(v) => shown(v, 1)} onChange={(v) => change({ ...values, start: v })} />
        </div>
      );
    case "drip":
      return (
        <label className={`flex ${TOUCH_ROW} items-center gap-3`}>
          <Switch checked={values.drip > 0} onCheckedChange={(on) => change({ ...values, drip: on ? 1 : 0 })} aria-label={word("drip.switch")} />
          <span>{word("drip.switch")}</span>
        </label>
      );
  }
}

type Where = At<Fade, Record<string, number | string>, Top, Act, Values>;

/** on a step with a point to drag, a press or a drag on the picture sets the moment of the point by where the pointer is across the graph; on the step of the starts it sets the start by where the pointer is up the graph */
const storyPointer = {
  onDrag: (sx: number, sy: number, at: Where) => {
    const place = adapter.pointOf(sx, sy);
    if (at.step.act === "solution") at.change({ ...at.values, solution: momentAt("solution", place.x, place.narrow) });
    if (at.step.act === "start") at.change({ ...at.values, start: startAt(place.y, place.narrow) });
  },
  onRelease: () => {},
};

/** three equations whose closed form is known, so the stepping can be scored. */
const KIND = {
  decay: {
    label: word("exp.kind.decay"),
    rule: (k: number): Field => ([x]) => [-k * x],
    exact: (k: number, x0: number) => (t: number) => x0 * Math.exp(-k * t),
    tex: "x' = -k x",
    closed: "x(t) = x_0 e^{-kt}",
    box: { x0: 0, x1: 6, y0: -0.2, y1: 2.2 } as Box,
    start: 2,
    what: word("exp.what.decay"),
  },
  cooling: {
    label: word("exp.kind.cooling"),
    rule: (k: number): Field => ([x]) => [-k * (x - 0.4)],
    exact: (k: number, x0: number) => (t: number) => 0.4 + (x0 - 0.4) * Math.exp(-k * t),
    tex: "x' = -k(x - A),\\ A = 0.4",
    closed: "x(t) = A + (x_0 - A)e^{-kt}",
    box: { x0: 0, x1: 6, y0: -0.2, y1: 2.2 } as Box,
    start: 2,
    what: word("exp.what.cooling"),
  },
  crowded: {
    label: word("exp.kind.crowded"),
    rule: (k: number): Field => ([x]) => [k * x * (1 - x)],
    exact: (k: number, x0: number) => (t: number) => x0 / (x0 + (1 - x0) * Math.exp(-k * t)),
    tex: "x' = k x (1 - x)",
    closed: "x(t) = \\dfrac{x_0}{x_0 + (1 - x_0)e^{-kt}}",
    box: { x0: 0, x1: 6, y0: -0.2, y1: 1.6 } as Box,
    start: 0.08,
    what: word("exp.what.crowded"),
  },
} as const;
type KindId = keyof typeof KIND;
const KINDS = (Object.keys(KIND) as KindId[]).map((id) => ({ id, label: KIND[id].label }));
const METHODS: { id: Method; label: string }[] = [
  { id: "euler", label: word("exp.method.euler") },
  { id: "midpoint", label: word("exp.method.midpoint") },
  { id: "rk4", label: word("exp.method.rk4") },
];

function FieldPage() {
  const system = Route.useLoaderData();
  const palette = useLook((s) => s.palette);
  const stage = useRef<HTMLElement | null>(null);

  const [kind, setKind] = useState<KindId>("decay");
  const [rate, setRate] = useState(0.8);
  const [start, setStart] = useState<number>(KIND.decay.start);
  const [step, setStep] = useState(0.4);
  const [how, setHow] = useState<Method>("euler");
  const [curves, setCurves] = useState(11);
  const [taken, setTaken] = useState(0);
  const [perFrame, setPerFrame] = useState(0.15);

  const spec = KIND[kind];
  const box = spec.box;
  const count = Math.max(2, Math.round((box.x1 - box.x0) / step) + 1);
  const runner = useRunner((n) => setTaken(n), { perFrame, stopAt: count - 1 });
  const n = Math.min(taken, count - 1);

  const walk = useMemo(() => {
    const p = integrate(spec.rule(rate), [start], step, count, how);
    const pts: [number, number][] = [];
    for (let i = 0; i < p.count; i++) pts.push([i * step, p.xs[i]]);
    return pts;
  }, [spec, rate, start, step, how, count]);
  const truth = useMemo(() => spec.exact(rate, start), [spec, rate, start]);
  const tNow = n * step;
  const errNow = n > 0 ? Math.abs(walk[n][1] - truth(tNow)) : 0;
  const worst = useMemo(() => walk.reduce((m, [t, v]) => Math.max(m, Math.abs(v - truth(t))), 0), [walk, truth]);

  const ink = palette.ramp[palette.ramp.length - 1] ?? palette.ink;
  const accent = palette.roles[0] ?? ink;
  const other = palette.roles[2] ?? ink;
  const reset = () => {
    runner.reset();
    setTaken(0);
  };

  return (
    <div>
      <TaskPage
        title={pageWord("title")}
        where={pageWord("where")}
        job={pageWord("question")}
        lead={pageWord("leads")}
        story={<StoryOf steps={STEPS} scene={adapter} act={storyAct} pointer={storyPointer} />}
        input={
          <div className="space-y-3">
            <Text kind="note" as="p">
              {word("exp.intro")}
            </Text>
            <Choices options={KINDS} value={kind} onPick={(id) => { setKind(id); setStart(KIND[id].start); reset(); }} />
            <Text kind="note" as="p">{spec.what}.</Text>
            <Slider label={word("exp.rate")} min={0.1} max={3} step={0.01} value={rate} format={(v) => shown(v, 2)} onChange={(v) => { setRate(v); reset(); }} />
            <Slider label={word("exp.start")} min={0.02} max={2} step={0.01} value={start} format={(v) => shown(v, 2)} onChange={(v) => { setStart(v); reset(); }} />
            <Choices options={METHODS} value={how} onPick={(id) => { setHow(id); reset(); }} />
            <Slider label={word("exp.step")} min={0.05} max={1} step={0.05} value={step} format={(v) => shown(v, 2)} onChange={(v) => { setStep(v); reset(); }} />
            <Slider label={word("exp.curves")} min={0} max={21} step={1} value={curves} format={(v) => String(Math.round(v))} onChange={(v) => setCurves(Math.round(v))} />
            <Text kind="note" as="p">
              {word("exp.click")}
            </Text>
            <PaletteBar />
          </div>
        }
        run={
          <RunBar
            running={runner.running}
            count={n}
            what={word("exp.steps")}
            limit={count - 1}
            onToggle={() => {
              if (!runner.running && n >= count - 1) reset();
              runner.toggle();
            }}
            onStep={(many) => runner.once(many)}
            onReset={reset}
            perFrame={perFrame}
            onSpeed={setPerFrame}
            pace="slow"
          />
        }
        picture={
          <section ref={stage} className="space-y-1"><div data-slot="plot" className="h-[min(520px,calc(100vh-18rem))] overflow-hidden">
            <Plot
              className="h-full w-full"
              box={box}
              deps={[kind, rate, start, step, how, curves, n, palette]}
              onPick={(_x, y) => {
                setStart(Math.max(0.02, Math.min(2, y)));
                reset();
              }}
              draw={(pen) => {
                ticks(pen);
                const f = spec.rule(rate);
                pen.axes("#23262c", 6);
                const cols = 26;
                const rows = 18;
                const cw = (box.x1 - box.x0) / cols;
                const ch = (box.y1 - box.y0) / rows;
                for (let i = 0; i < cols; i++) {
                  for (let k = 0; k < rows; k++) {
                    const x = box.x0 + cw * (i + 0.5);
                    const y = box.y0 + ch * (k + 0.5);
                    const slope = f([y], x)[0];
                    const dx = cw * 0.72;
                    const dy = slope * dx;
                    const shrink = Math.min(1, (ch * 0.72) / (Math.abs(dy) || 1e-9));
                    pen.arrow(x - (dx * shrink) / 2, y - (dy * shrink) / 2, dx * shrink, dy * shrink, "#3c4450");
                  }
                }
                for (let i = 0; i < curves; i++) {
                  const y0 = box.y0 + ((box.y1 - box.y0) * (i + 0.5)) / curves;
                  const g = spec.exact(rate, y0);
                  const pts: [number, number][] = [];
                  for (let t = box.x0; t <= box.x1; t += (box.x1 - box.x0) / 240) pts.push([t, g(t)]);
                  pen.line(pts, "#2b3a4a", 1);
                }
                // the true curve, traced as far as the stepping has got
                const pts: [number, number][] = [];
                for (let t = box.x0; t <= tNow + 1e-9; t += (box.x1 - box.x0) / 400) pts.push([t, truth(t)]);
                pts.push([tNow, truth(tNow)]);
                pen.line(pts, accent, 2);
                const rest: [number, number][] = [];
                for (let t = tNow; t <= box.x1; t += (box.x1 - box.x0) / 400) rest.push([t, truth(t)]);
                pen.line(rest, "#243a2c", 1);
                // the stepping so far, and the stroke it is about to follow
                pen.line(walk.slice(0, n + 1), other, 1.2);
                for (let i = 0; i <= n; i++) pen.dot(walk[i][0], walk[i][1], 3, other);
                if (n < count - 1) {
                  const [t, v] = walk[n];
                  const slope = f([v], t)[0];
                  pen.arrow(t, v, step, slope * step, INK);
                }
                if (n > 0) pen.line([[tNow, walk[n][1]], [tNow, truth(tNow)]], "#c75ab0", 1.5);
                pen.dot(0, start, 5, INK);
              }}
            />
          </div><Caption>{word("exp.caption")}</Caption></section>
        }
        result={
          <div className="space-y-2">
            <Verdict good={n === 0 ? undefined : errNow < 0.02 * Math.max(Math.abs(truth(tNow)), 0.05)}>
              {n === 0
                ? wordWith("exp.begin", { start: start.toFixed(2), rate: spec.rule(rate)([start], 0)[0].toFixed(3), step: step.toFixed(2), land: (start + step * spec.rule(rate)([start], 0)[0]).toFixed(3) })
                : [
                    wordWith(n === 1 ? "exp.after.one" : "exp.after.many", { n, step: step.toFixed(2), t: tNow.toFixed(2), walked: walk[n][1].toFixed(4), truth: truth(tNow).toFixed(4), error: errNow.toExponential(2) }),
                    word(how === "euler" ? "exp.how.euler" : how === "midpoint" ? "exp.how.midpoint" : "exp.how.rk4"),
                    errNow < 0.02 * Math.max(Math.abs(truth(tNow)), 0.05) ? word("exp.small") : wordWith("exp.big", { share: (100 * errNow / Math.max(Math.abs(truth(tNow)), 1e-9)).toFixed(0) }),
                  ].join(" ")}
            </Verdict>
            <Readout
              rows={[
                [word("exp.read.rule"), spec.tex.replace(/\\/g, "")],
                [word("exp.read.exact"), spec.closed.replace(/\\dfrac/g, "").replace(/[{}\\]/g, "")],
                [word("exp.read.taken"), wordWith("exp.read.of", { n, total: count - 1 })],
                [word("exp.read.now"), n > 0 ? errNow.toExponential(2) : "-"],
                [word("exp.read.worst"), worst.toExponential(2)],
                [word("exp.read.per"), (worst / (count - 1)).toExponential(2)],
              ]}
            />
            <Text kind="note" as="p" className="pt-1">
              {word("exp.note")}
            </Text>
          </div>
        }
        below={
          <>
            <SaveImage stage={stage} name={`chaos-field-${kind}`} />
            <Equations system={system} />
          </>
        }
      />
    </div>
  );
}
