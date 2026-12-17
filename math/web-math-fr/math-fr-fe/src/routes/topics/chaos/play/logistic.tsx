import { createFileRoute } from "@tanstack/react-router";
import { Button, Swatch, Text } from "@kit/index";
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
import { TaskPage, Verdict } from "@/components/TaskPage";
import { api } from "@/lib/api";
import { TOPIC } from "@/lib/chaos";
import { FAINT, INK, TWO, ticks } from "@/lib/draw";
import { useRunner } from "@/lib/runner";
import { useLook } from "@/lib/store";
import { MOST_PRESSES, scene } from "@/scenes/chaos/logistic";
import { R_RANGE } from "@/scenes/chaos/logisticData";
import { pageWord, word, wordWith } from "@/scenes/chaos/logisticText";
import { connect } from "@/scenes/stage/connect";
import { plainTo } from "@/scenes/stage/plain";
import { STEPS as STORY } from "@/storylines/chaos/logistic";
import type { Act } from "@/storylines/chaos/logistic";
import { SEED, cobweb, compose, exponent, logistic, logisticSlope, orbit, period } from "@/systems/maps";

export const Route = createFileRoute("/topics/chaos/play/logistic")({
  loader: () => api.system(TOPIC, "logistic"),
  component: LogisticPage,
});

const UNIT: Box = { x0: -0.02, x1: 1.02, y0: -0.02, y1: 1.02 };
const MOST = 120;
const TWIN = 1e-6;
const PRESET_IDS = ["2.8", "3.2", "3.5", "3.56995", "3.7", "3.83", "4"];
const PRESETS = PRESET_IDS.map((id) => ({ id, label: word(`exp.preset.${id}`) }));

const adapter = connect(scene);

type Values = Record<string, number>;

function storyAct(act: Act, values: Values, change: (next: Values) => void) {
  switch (act) {
    case "year":
      return <Button onClick={() => change({ ...values, year: values.year >= MOST_PRESSES ? 0 : values.year + 1 })}>{word("year.button")}</Button>;
    case "rTwo":
    case "rFour":
    case "rChaos":
      // the slider of the setting r: the step names the setting it starts at, and the reader may move it
      return (
        <div className="pr-4">
          <Slider label={word("r.slider")} min={R_RANGE.min} max={R_RANGE.max} step={R_RANGE.step} value={values[act]} format={(v) => plainTo(v, 1)} onChange={(v) => change({ ...values, [act]: v })} />
        </div>
      );
    case "twin":
      return <Button onClick={() => change({ ...values, twin: values.twin > 0 ? 0 : 1 })}>{word("twin.button")}</Button>;
  }
}

function LogisticPage() {
  const system = Route.useLoaderData();
  const palette = useLook((s) => s.palette);
  const stage = useRef<HTMLElement | null>(null);

  const [r, setR] = useState(2.8);
  const [x0, setX0] = useState(0.2);
  const [iterate, setIterate] = useState(1);
  const [shown, setShown] = useState(0);
  const [perFrame, setPerFrame] = useState(0.15);

  const runner = useRunner((n) => setShown(n), { perFrame, stopAt: MOST });
  const n = Math.min(shown, MOST);

  const m = useMemo(() => logistic(r), [r]);
  const composed = useMemo(() => compose(m, iterate), [m, iterate]);
  const rungs = useMemo(() => cobweb(composed, x0, n), [composed, x0, n]);
  const series = useMemo(() => orbit(m, x0, MOST + 1), [m, x0]);
  const twin = useMemo(() => orbit(m, Math.min(0.99, x0 + TWIN), MOST + 1), [m, x0]);
  const settled = useMemo(() => orbit(m, SEED, 400, 6000), [m]);
  const cycle = useMemo(() => period(settled), [settled]);
  const lambda = useMemo(() => exponent(logistic, logisticSlope, r), [r]);
  const fixed = r > 1 ? 1 - 1 / r : 0;
  const xNow = series[n];
  const gapNow = Math.abs(series[n] - twin[n]);
  const levels = useMemo(() => (cycle ? Array.from(settled.subarray(0, cycle)).sort((a, b) => a - b) : []), [cycle, settled]);
  const nearest = levels.length ? levels.reduce((b, v) => (Math.abs(v - xNow) < Math.abs(b - xNow) ? v : b), levels[0]) : null;

  const accent = palette.roles[0] ?? palette.ink;
  const curve = palette.roles[2] ?? palette.ink;
  const reset = () => {
    runner.reset();
    setShown(0);
  };
  const seriesBox: Box = { x0: -1, x1: MOST + 1, y0: -0.02, y1: 1.02 };
  const preset = PRESETS.find((p) => Number(p.id) === r)?.id ?? "";
  const slope = (2 - r).toFixed(2);
  const whereAt = { n, x: xNow.toFixed(4), fixed: fixed.toFixed(4), slope };
  const chaosAt = { n, x: xNow.toFixed(4), gap: gapNow.toFixed(gapNow < 0.001 ? 6 : 3), lambda: lambda.toFixed(3) };
  const cycleAt = { n, x: xNow.toFixed(4), cycle, values: levels.map((v) => v.toFixed(3)).join(", "), fixed: fixed.toFixed(3), slope };

  return (
    <div>
      <TaskPage
        title={pageWord("title")}
        where={pageWord("where")}
        job={pageWord("question")}
        lead={pageWord("leads")}
        story={<StoryOf steps={STORY} scene={adapter} act={storyAct} />}
        input={
          <div className="space-y-3">
            <Text kind="note" as="p">
              {word("exp.note.formula")}
            </Text>
            <Choices
              options={PRESETS}
              value={preset}
              onPick={(id) => {
                setR(Number(id));
                reset();
              }}
            />
            <Slider
              label={word("exp.r")}
              min={0.5}
              max={4}
              step={0.001}
              value={r}
              format={(v) => v.toFixed(3)}
              onChange={(v) => {
                setR(v);
                reset();
              }}
            />
            <Slider
              label={word("exp.x0")}
              min={0.01}
              max={0.99}
              step={0.005}
              value={x0}
              format={(v) => v.toFixed(3)}
              onChange={(v) => {
                setX0(v);
                reset();
              }}
            />
            <Slider
              label={word("exp.iterate")}
              min={1}
              max={8}
              step={1}
              value={iterate}
              format={(v) => String(Math.round(v))}
              onChange={(v) => {
                setIterate(Math.round(v));
                reset();
              }}
            />
            <Text kind="note" as="p">
              {word("exp.note.click")}
            </Text>
            <PaletteBar />
          </div>
        }
        run={
          <RunBar
            running={runner.running}
            count={n}
            what={word("exp.steps")}
            limit={MOST}
            onToggle={() => {
              if (!runner.running && n >= MOST) reset();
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
          <section ref={stage} className="grid gap-2 lg:grid-cols-[1fr_1fr]">
            <div>
              <div data-slot="plot" className="h-[min(440px,calc(100vh-22rem))] overflow-hidden">
                <Plot
                  className="h-full w-full"
                  box={UNIT}
                  equal
                  deps={[r, x0, n, iterate, palette]}
                  onPick={(x) => {
                    setX0(Math.max(0.01, Math.min(0.99, x)));
                    reset();
                  }}
                  draw={(pen) => {
                    ticks(pen);
                    pen.line([[0, 0], [1, 1]], "#3a4048", 1);
                    const pts: [number, number][] = [];
                    for (let i = 0; i <= 600; i++) pts.push([i / 600, composed(i / 600)]);
                    pen.line(pts, curve, 2.6);
                    // every rung so far, the newest brightest; the older ones stay clearly visible
                    rungs.forEach((g, i) => {
                      const age = (rungs.length - i) / Math.max(1, rungs.length);
                      pen.ctx.globalAlpha = 0.55 + 0.45 * (1 - age);
                      pen.line([[g.x0, g.y0], [g.x1, g.y1]], accent, i >= rungs.length - 2 ? 2.6 : 1.8);
                      pen.ctx.globalAlpha = 1;
                    });
                    pen.dot(x0, 0, 4, INK);
                    if (n > 0) pen.dot(series[n], series[n], 5, INK);
                    else pen.ring(x0, 0, 7, INK, 1.5);
                  }}
                />
              </div>
              <Caption>
                {iterate === 1 ? word("exp.cap.one") : wordWith("exp.cap.many", { n: iterate })}
                {word("exp.cap.step")}
              </Caption>
            </div>
            <div>
              {/* which line is which, above the picture where it is read first */}
              <Text kind="note" as="div" className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
                <span>
                  <Swatch colour={accent} />
                  {word("exp.legend.solid")}
                </span>
                <span>
                  <Swatch colour={TWO} />
                  {word("exp.legend.dashed")}
                </span>
              </Text>
              <div data-slot="plot" className="h-[min(440px,calc(100vh-22rem))] overflow-hidden">
                <Plot
                  className="h-full w-full"
                  box={seriesBox}
                  deps={[series, twin, n, levels, palette]}
                  draw={(pen) => {
                    ticks(pen);
                    pen.axes(FAINT);
                    for (const level of levels) pen.line([[0, level], [MOST, level]], "#2b3a4a", 1);
                    const a: [number, number][] = [];
                    const b: [number, number][] = [];
                    for (let i = 0; i <= n; i++) {
                      a.push([i, series[i]]);
                      b.push([i, twin[i]]);
                    }
                    // the second start, dashed and in its own colour, so it never reads as part of the first
                    pen.ctx.setLineDash([5, 4]);
                    pen.line(b, TWO, 1.4);
                    pen.ctx.setLineDash([]);
                    pen.line(a, accent, 1.2);
                    for (let i = 0; i <= n; i++) pen.dot(i, series[i], 2, accent);
                    if (n > 0) pen.dot(n, series[n], 4.5, INK);
                  }}
                />
              </div>
              <Caption>
                {word("exp.cap.series")} {wordWith("exp.cap.levels", { period: cycle })}
              </Caption>
            </div>
          </section>
        }
        result={
          <div className="space-y-2">
            <Verdict good={n === 0 ? undefined : cycle && nearest !== null && Math.abs(nearest - xNow) < 1e-3 ? true : cycle === 0 && gapNow > 0.05 ? false : undefined}>
              {n === 0
                ? wordWith("exp.verdict.before.run", { x0: x0.toFixed(3), r: r.toFixed(3) })
                : cycle === 1
                  ? wordWith(Math.abs(xNow - fixed) < 1e-3 ? "exp.verdict.one.reached" : "exp.verdict.one.near", whereAt)
                  : cycle > 1 && cycle <= 16
                    ? wordWith(nearest !== null && Math.abs(nearest - xNow) < 1e-3 ? "exp.verdict.cycle.reached" : "exp.verdict.cycle.near", cycleAt)
                    : wordWith(gapNow > 0.05 ? "exp.verdict.chaos.apart" : "exp.verdict.chaos.growing", chaosAt)}
            </Verdict>
            <Readout
              rows={[
                [word("exp.read.r"), r.toFixed(4)],
                [word("exp.read.settles"), cycle ? wordWith("exp.read.cycle", { period: cycle }) : word("exp.read.nothing")],
                [word("exp.read.lyapunov"), lambda.toFixed(4)],
                [word("exp.read.says"), lambda > 0.005 ? word("exp.read.above") : lambda < -0.005 ? word("exp.read.below") : word("exp.read.zero")],
                [word("exp.read.fixed"), r > 1 ? fixed.toFixed(4) : word("exp.read.none")],
                [word("exp.read.slope"), r > 1 ? (2 - r).toFixed(4) : "-"],
                [word("exp.read.stays"), r > 1 ? (Math.abs(2 - r) < 1 ? word("exp.read.yes") : word("exp.read.no")) : "-"],
                [word("exp.read.gap"), n > 0 ? gapNow.toExponential(2) : TWIN.toExponential(0)],
              ]}
            />
            <Text kind="note" as="p" className="pt-1">
              {word("exp.why")}
            </Text>
          </div>
        }
        below={
          <>
            <SaveImage stage={stage} name={`chaos-logistic-r${r.toFixed(3)}`} />
            <Equations system={system} />
          </>
        }
      />
    </div>
  );
}
