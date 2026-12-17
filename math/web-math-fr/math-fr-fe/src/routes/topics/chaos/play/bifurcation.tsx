import { createFileRoute } from "@tanstack/react-router";
import { Label, Button, Text } from "@kit/index";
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
import { INK, MUTED, plate, ticks } from "@/lib/draw";
import { useRunner } from "@/lib/runner";
import { useLook } from "@/lib/store";
import { SLIDERS, SLIDER_STEP } from "@/scenes/chaos/bifurcationData";
import { pageWord, word, wordWith } from "@/scenes/chaos/bifurcationText";
import { scene } from "@/scenes/chaos/bifurcation";
import { connect } from "@/scenes/stage/connect";
import { plainTo } from "@/scenes/stage/plain";
import { STEPS as STORY } from "@/storylines/chaos/bifurcation";
import type { Act } from "@/storylines/chaos/bifurcation";
import { crossing, localMax, lorenz, orbitDiagram, rossler } from "@/systems/flow";
import { SEED, bifurcation, cascade, cobweb, exponent, logistic, logisticSlope, period, sine, sineSlope, type Family } from "@/systems/maps";

export const Route = createFileRoute("/topics/chaos/play/bifurcation")({
  loader: () => api.system(TOPIC, "bifurcation"),
  component: BifurcationPage,
});

const DELTA = 4.669201609;
const FAMILY: Record<string, { family: Family; slope: (r: number) => (x: number) => number; full: [number, number]; tex: string }> = {
  logistic: { family: logistic, slope: logisticSlope, full: [1.9, 4.0], tex: "x_{n+1} = r x_n (1 - x_n)" },
  sine: { family: sine, slope: sineSlope, full: [0.4, 1.0], tex: "x_{n+1} = r \\sin(\\pi x_n)" },
};
// the same diagram for the two flows the reader has already run: one knob turned, the rest held
// at the values their pages open with, and one number read off each pass of the attractor
const FLOWS = {
  lorenz: { label: word("exp.lorenz"), knob: "rho", range: [0.5, 60] as [number, number], columns: 300, reads: word("exp.lorenz.reads"), held: "sigma = 10, beta = 8/3", page: "Lorenz" },
  rossler: { label: word("exp.rossler"), knob: "c", range: [2, 18] as [number, number], columns: 320, reads: word("exp.rossler.reads"), held: "a = 0.2, b = 0.2", page: "Rossler" },
};
type FlowName = keyof typeof FLOWS;
// one row of four: the two maps, then the two flows. picking one changes what the diagram is of
const NAMES = [
  { id: "logistic", label: word("exp.pick.logistic") },
  { id: "sine", label: word("exp.pick.sine") },
  { id: "lorenz", label: word("exp.pick.lorenz") },
  { id: "rossler", label: word("exp.pick.rossler") },
];
const isFlow = (id: string): id is FlowName => id === "lorenz" || id === "rossler";
function flowDiagram(name: FlowName) {
  const f = FLOWS[name];
  return name === "lorenz"
    ? orbitDiagram((rho) => lorenz(10, rho, 8 / 3), f.range[0], f.range[1], f.columns, [1, 1, 1], 0.01, 3000, 6000, localMax(2))
    : orbitDiagram((c) => rossler(0.2, 0.2, c), f.range[0], f.range[1], f.columns, [1, 1, 1], 0.01, 4000, 8000, crossing(1, 0, 0));
}

const adapter = connect(scene);

type Values = Record<string, number>;

// the digits the setting r is read out with on its slider
const SETTING_DIGITS = 2;

/** the one thing the reader can do on a step of the story: turn the setting r, switch to the second system, or press the button that zooms */
function storyAct(act: Act, values: Values, change: (next: Values) => void) {
  switch (act) {
    case "sweep":
    case "split":
    case "again":
    case "chaos":
      return (
        <div className="pr-4">
          <Slider label={word("axis.r")} min={SLIDERS[act].min} max={SLIDERS[act].max} step={SLIDER_STEP} value={values[act]} format={(v) => plainTo(v, SETTING_DIGITS)} onChange={(v) => change({ ...values, [act]: v })} />
        </div>
      );
    case "zoom":
      return <Button onClick={() => change({ ...values, zoom: values.zoom > 0 ? 0 : 1 })}>{word("zoom.button")}</Button>;
    case "other":
      return (
        <Choices
          options={[
            { id: "0", label: word("exp.logistic") },
            { id: "1", label: word("other.switch") },
          ]}
          value={String(values.other)}
          onPick={(id) => change({ ...values, other: Number(id) })}
        />
      );
  }
}

function BifurcationPage() {
  const system = Route.useLoaderData();
  const palette = useLook((s) => s.palette);
  const stage = useRef<HTMLElement | null>(null);

  const [name, setName] = useState("logistic");
  const flowName: FlowName | null = isFlow(name) ? name : null;
  // the map behind the map panels: the last map chosen stays when a flow is on show
  const spec = FAMILY[flowName ? "logistic" : name];
  const [from, setFrom] = useState(spec.full[0]);
  const [to, setTo] = useState(spec.full[1]);
  const [columns, setColumns] = useState(900);
  const [keep, setKeep] = useState(140);
  const [withExponent, setWithExponent] = useState(true);
  const [picked, setPicked] = useState<number | null>(null);
  const [drawn, setDrawn] = useState(0);
  const [perFrame, setPerFrame] = useState(6);

  const total = flowName ? FLOWS[flowName].columns : columns;
  const runner = useRunner((n) => setDrawn(n), { perFrame, stopAt: total });
  const shown = Math.min(drawn, total);

  const diagram = useMemo(() => bifurcation(spec.family, from, to, columns, keep, 1200), [spec, from, to, columns, keep]);
  // the period the orbit settles on at each column, and the places it changes
  const periods = useMemo(() => diagram.map((col) => period(col.values, 1e-4)), [diagram]);
  const doublings = useMemo(() => {
    const out: { r: number; from: number; to: number }[] = [];
    for (let i = 1; i < periods.length; i++) {
      if (periods[i] > periods[i - 1] && periods[i - 1] > 0 && periods[i] === 2 * periods[i - 1]) out.push({ r: diagram[i].r, from: periods[i - 1], to: periods[i] });
    }
    return out;
  }, [periods, diagram]);
  const curve = useMemo(() => {
    if (!withExponent) return [];
    const pts: [number, number][] = [];
    const n = Math.min(columns, 420);
    for (let i = 0; i < n; i++) {
      const r = from + ((to - from) * i) / (n - 1);
      pts.push([r, exponent(spec.family, spec.slope, r, 2500, 1500)]);
    }
    return pts;
  }, [spec, from, to, columns, withExponent]);
  const found = useMemo(() => cascade(spec.family, 7, spec.full[0], spec.full[1], 0.5), [spec]);
  const reach = useMemo(() => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const col of diagram) for (const v of col.values) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    return Number.isFinite(lo) ? { lo, hi } : { lo: 0, hi: 1 };
  }, [diagram]);
  const pad = (reach.hi - reach.lo) * 0.04 || 0.02;
  // a flow's diagram, computed once, revealed by the run column by column like the map's
  const flow = flowName ? FLOWS[flowName] : null;
  const sweep = useMemo(() => (flowName ? flowDiagram(flowName) : []), [flowName]);
  const sweepBox = useMemo<Box>(() => {
    if (!flow) return { x0: 0, x1: 1, y0: 0, y1: 1 };
    const all = sweep.flatMap((c) => c.values);
    const lo = all.length ? Math.min(...all) : 0;
    const hi = all.length ? Math.max(...all) : 1;
    const gap = (hi - lo) * 0.06 || 1;
    return { x0: flow.range[0], x1: flow.range[1], y0: flowName === "lorenz" ? 0 : lo - gap, y1: hi + gap };
  }, [sweep, flow, flowName]);
  const knobNow = flow && shown > 0 ? sweep[shown - 1].p : flow ? flow.range[0] : 0;
  // the clicked column of the flow's diagram: what the number visits there, one dot a pass
  const [knobPick, setKnobPick] = useState<number | null>(null);
  const knobCol = useMemo(() => {
    if (!sweep.length) return null;
    const want = knobPick ?? knobNow;
    return sweep.reduce((b, c) => (Math.abs(c.p - want) < Math.abs(b.p - want) ? c : b), sweep[0]);
  }, [sweep, knobPick, knobNow]);
  const knobPeriod = knobCol ? period(Float64Array.from(knobCol.values), Math.max(1e-3, (sweepBox.y1 - sweepBox.y0) * 0.002)) : 0;
  const box: Box = { x0: from, x1: to, y0: reach.lo - pad, y1: reach.hi + pad };
  const lyapBox: Box = { x0: from, x1: to, y0: -2.2, y1: 1.0 };
  const accent = palette.roles[0] ?? palette.ink;
  const second = palette.roles[2] ?? palette.ink;

  const rNow = shown > 0 ? diagram[shown - 1].r : from;
  const periodNow = shown > 0 ? periods[shown - 1] : 0;
  // the main cascade ends at the accumulation point; doublings past it happen inside periodic windows
  const edge = found.points.length ? found.points[found.points.length - 1] + 0.002 : to;
  const passed = doublings.filter((d) => d.r <= rNow && d.r <= edge);
  const inWindows = doublings.filter((d) => d.r <= rNow && d.r > edge);
  const rPick = picked ?? rNow;
  const pickCol = useMemo(() => diagram.reduce((b, c, i) => (Math.abs(c.r - rPick) < Math.abs(diagram[b].r - rPick) ? i : b), 0), [diagram, rPick]);
  const web = useMemo(() => cobweb(spec.family(diagram[pickCol].r), SEED, 60), [spec, diagram, pickCol]);
  const lambdaNow = shown > 0 ? exponent(spec.family, spec.slope, rNow, 2500, 1500) : null;
  const lambdaPick = exponent(spec.family, spec.slope, diagram[pickCol].r, 2500, 1500);
  const reset = () => {
    runner.reset();
    setDrawn(0);
  };
  // what the motion of a flow does in the column shown, in words
  const behaviour = (one: string, many: string, none: string) => (knobPeriod === 1 ? word(one) : knobPeriod > 1 ? wordWith(many, { k: knobPeriod }) : word(none));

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
              {word("exp.intro")}
            </Text>
            <Choices options={NAMES} value={name} onPick={(id) => { setName(id); if (!isFlow(id)) { setFrom(FAMILY[id].full[0]); setTo(FAMILY[id].full[1]); } setPicked(null); setKnobPick(null); reset(); }} />
            <Text kind="note" as="p">
              {word("exp.choice")}
            </Text>
            {flow ? (
              <Text kind="note" as="p">
                {wordWith("exp.flow.note", { label: flow.label, knob: flow.knob, from: flow.range[0], to: flow.range[1], held: flow.held, reads: flow.reads })}
              </Text>
            ) : null}
            {!flow ? (<>
            <Slider label={word("exp.from")} min={spec.full[0]} max={spec.full[1]} step={0.0005} value={from} format={(v) => v.toFixed(4)} onChange={(v) => { setFrom(Math.min(v, to - 0.001)); reset(); }} />
            <Slider label={word("exp.to")} min={spec.full[0]} max={spec.full[1]} step={0.0005} value={to} format={(v) => v.toFixed(4)} onChange={(v) => { setTo(Math.max(v, from + 0.001)); reset(); }} />
            <Slider label={word("exp.columns")} min={200} max={1600} step={50} value={columns} format={(v) => String(Math.round(v))} onChange={(v) => { setColumns(Math.round(v)); reset(); }} />
            <Slider label={word("exp.keep")} min={40} max={400} step={10} value={keep} format={(v) => String(Math.round(v))} onChange={(v) => { setKeep(Math.round(v)); reset(); }} />
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" type="button" onClick={() => setWithExponent((v) => !v)} aria-pressed={withExponent}>
                {word("exp.lyapunov.toggle")}
              </Button>
              {found.points.length > 3 ? (
                <Button variant="outline" size="sm" type="button" onClick={() => { const last = found.points[found.points.length - 1]; setFrom(found.points[2]); setTo(last + (last - found.points[2]) * 0.08); reset(); }}>
                  {word("exp.zoom.doublings")}
                </Button>
              ) : null}
              <Button variant="outline" size="sm" type="button" onClick={() => { setFrom(spec.full[0]); setTo(spec.full[1]); reset(); }}>
                {word("exp.range.full")}
              </Button>
            </div>
            <Text kind="note" as="p">
              {word("exp.pick.note")}
            </Text>
            </>) : null}
            <PaletteBar />
          </div>
        }
        run={
          <RunBar
            running={runner.running}
            count={shown}
            what={flow ? wordWith("exp.run.what", { knob: flow.knob, value: knobNow.toFixed(2) }) : wordWith("exp.run.what", { knob: "r", value: rNow.toFixed(4) })}
            limit={total}
            onToggle={() => {
              if (!runner.running && shown >= total) reset();
              runner.toggle();
            }}
            onStep={(many) => runner.once(many)}
            onReset={reset}
            perFrame={perFrame}
            onSpeed={setPerFrame}
          />
        }
        more={flow ? null : (
          <section data-slot="panel">
            <Label>{word("exp.table.head")}</Label>
            <div data-text="caption" className="mt-2">
              <div className="flex text-muted-foreground">
                <span className="w-12">{word("exp.table.cycle")}</span>
                <span className="w-24">{word("exp.table.at")}</span>
                <span className="w-20">{word("exp.table.gap")}</span>
                <span>{word("exp.table.ratio")}</span>
              </div>
              {found.points.map((p, i) => (
                <div key={i} className="flex">
                  <span className="w-12 text-muted-foreground">{Math.pow(2, i)}</span>
                  <span className="w-24 text-foreground/80">{p.toFixed(6)}</span>
                  <span className="w-20 text-muted-foreground">{i ? found.gaps[i - 1].toFixed(6) : "-"}</span>
                  <span style={{ color: i >= 2 ? accent : undefined }} className={i >= 2 ? "" : "text-muted-foreground"}>{i >= 2 ? found.ratios[i - 2].toFixed(4) : "-"}</span>
                </div>
              ))}
            </div>
            <Text kind="note" as="p" className="mt-3">
              {wordWith("exp.table.note", { delta: DELTA.toFixed(6) })}
            </Text>
          </section>
        )}
        picture={flow ? (
          <section ref={stage} className="space-y-2">
            <div><div data-slot="plot" className="h-[min(320px,calc(100vh-34rem))] overflow-hidden">
              <Plot
                className="h-full w-full"
                box={sweepBox}
                deps={[sweep, shown, palette, sweepBox, knobCol]}
                onPick={(x) => setKnobPick(Math.max(sweepBox.x0, Math.min(sweepBox.x1, x)))}
                draw={(pen) => {
                  ticks(pen);
                  const { ctx } = pen;
                  ctx.fillStyle = accent;
                  ctx.globalAlpha = 0.55;
                  for (let i = 0; i < shown; i++) {
                    const col = sweep[i];
                    const px = pen.px(col.p);
                    for (const v of col.values) ctx.fillRect(px, pen.py(v), 1, 1);
                  }
                  ctx.globalAlpha = 1;
                  if (shown > 0 && shown < sweep.length) pen.line([[knobNow, sweepBox.y0], [knobNow, sweepBox.y1]], INK, 1);
                  if (knobCol && knobPick !== null) pen.line([[knobCol.p, sweepBox.y0], [knobCol.p, sweepBox.y1]], second, 1);
                }}
              />
            </div><Caption>{wordWith("exp.flow.caption", { label: flow.label, held: flow.held, knob: flow.knob, reads: flow.reads })}</Caption></div>
            <div><div data-slot="plot" className="h-[170px] overflow-hidden">
              <Plot
                className="h-full w-full"
                box={{ x0: 0, x1: Math.max(10, knobCol?.values.length ?? 10), y0: sweepBox.y0, y1: sweepBox.y1 }}
                deps={[knobCol, palette, sweepBox]}
                draw={(pen) => {
                  ticks(pen);
                  if (!knobCol) return;
                  pen.line(knobCol.values.map((v, i) => [i, v] as [number, number]), "#3a4048", 1);
                  knobCol.values.forEach((v, i) => pen.dot(i, v, 1.8, second));
                }}
              />
            </div><Caption>{knobCol ? `${wordWith("exp.flow.pick", { knob: flow.knob, value: knobCol.p.toFixed(2), reads: flow.reads, n: knobCol.values.length })} ${behaviour("exp.flow.one", "exp.flow.many", "exp.flow.none")}` : word("exp.flow.hint")}</Caption></div>
          </section>
        ) : (
          <section ref={stage} className="space-y-2">
            <div><div data-slot="plot" className="h-[min(300px,calc(100vh-34rem))] overflow-hidden">
              <Plot
                className="h-full w-full"
                box={box}
                deps={[diagram, shown, palette, box, rPick]}
                onPick={(x) => setPicked(Math.max(from, Math.min(to, x)))}
                draw={(pen) => {
                  ticks(pen);
                  const { ctx } = pen;
                  ctx.fillStyle = accent;
                  ctx.globalAlpha = 0.5;
                  for (let i = 0; i < shown; i++) {
                    const col = diagram[i];
                    const px = pen.px(col.r);
                    for (const v of col.values) ctx.fillRect(px, pen.py(v), 1, 1);
                  }
                  ctx.globalAlpha = 1;
                  doublings.forEach((d, i) => {
                    if (d.r > rNow) return;
                    pen.line([[d.r, reach.lo - pad], [d.r, reach.hi + pad]], "#2c3540", 1);
                    // the labels stagger so the crowded ones do not sit on each other
                    if (d.r <= edge && d.to <= 8) plate(pen, wordWith("exp.range", { from: d.from, to: d.to }), d.r, reach.hi + pad * 0.2 - (i % 2) * (reach.hi - reach.lo) * 0.06, MUTED, "center");
                  });
                  if (shown > 0 && shown < columns) pen.line([[rNow, reach.lo - pad], [rNow, reach.hi + pad]], INK, 1);
                  if (picked !== null) pen.line([[diagram[pickCol].r, reach.lo - pad], [diagram[pickCol].r, reach.hi + pad]], second, 1);
                }}
              />
            </div><Caption>{word("exp.map.caption")}</Caption></div>
            {withExponent ? (
              <div><div data-slot="plot" className="h-[170px] overflow-hidden">
                <Plot
                  className="h-full w-full"
                  box={lyapBox}
                  deps={[curve, shown, palette, lyapBox, rPick]}
                  onPick={(x) => setPicked(Math.max(from, Math.min(to, x)))}
                  draw={(pen) => {
                    ticks(pen);
                    pen.line([[from, 0], [to, 0]], "#3a4048", 1);
                    pen.line([[from, Math.LN2], [to, Math.LN2]], "#243a2c", 1);
                    plate(pen, word("exp.lyap.zero"), from + (to - from) * 0.01, 0.12, MUTED);
                    plate(pen, word("exp.lyap.ln2"), from + (to - from) * 0.01, Math.LN2 + 0.12, MUTED);
                    // the curve, clipped to the panel: the dips at superstable cycles run to minus infinity
                    const seen = curve.filter((p) => p[0] <= rNow || shown >= columns).map(([r, v]) => [r, Math.max(lyapBox.y0 + 0.05, v)] as [number, number]);
                    pen.line(seen, second, 1.4);
                    for (const [r, v] of seen) if (v > 0) pen.dot(r, v, 1.2, second);
                    if (picked !== null) pen.line([[diagram[pickCol].r, lyapBox.y0], [diagram[pickCol].r, lyapBox.y1]], INK, 1);
                  }}
                />
              </div><Caption>{word("exp.lyap.caption")}</Caption></div>
            ) : null}
            <div><div data-slot="plot" className="h-[170px] overflow-hidden">
              <Plot
                className="h-full w-full"
                box={{ x0: -0.02, x1: 1.02, y0: -0.02, y1: 1.02 }}
                equal
                deps={[web, pickCol, palette]}
                draw={(pen) => {
                  ticks(pen);
                  const f = spec.family(diagram[pickCol].r);
                  pen.line([[0, 0], [1, 1]], "#3a4048", 1);
                  const pts: [number, number][] = [];
                  for (let i = 0; i <= 300; i++) pts.push([i / 300, f(i / 300)]);
                  pen.line(pts, second, 1.4);
                  pen.line(web.flatMap((g) => [[g.x0, g.y0], [g.x1, g.y1]] as [number, number][]), accent, 0.8);
                  for (const v of diagram[pickCol].values) pen.dot(v, v, 2, INK);

                }}
              />
            </div><Caption>{wordWith("exp.cobweb.caption", { r: diagram[pickCol].r.toFixed(4), settles: periods[pickCol] ? wordWith("exp.cobweb.repeat", { k: periods[pickCol] }) : word("exp.cobweb.none"), lambda: lambdaPick.toFixed(3) })}</Caption></div>
          </section>
        )}
        result={
          <div className="space-y-2">
            <Verdict>
              {flow
                ? shown === 0
                  ? wordWith("exp.flow.start", { label: flow.label, knob: flow.knob, from: flow.range[0], to: flow.range[1], columns: flow.columns })
                  : `${wordWith("exp.flow.drawn", { shown, columns: flow.columns, knob: flow.knob, value: knobNow.toFixed(2) })} ${knobCol && knobPick === null ? behaviour("exp.flow.settle.one", "exp.flow.settle.many", "exp.flow.settle.none") : ""}${knobCol && knobPick !== null ? ` ${wordWith("exp.flow.chosen", { knob: flow.knob, value: knobCol.p.toFixed(2), settles: behaviour("exp.flow.chosen.one", "exp.flow.chosen.many", "exp.flow.chosen.none") })}` : ""} ${word("exp.flow.same")}`
                : shown === 0
                ? wordWith("exp.map.start", { from: from.toFixed(3), to: to.toFixed(3), columns })
                : `${wordWith("exp.flow.drawn", { shown, columns, knob: "r", value: rNow.toFixed(4) })} ${periodNow === 1 ? word("exp.map.settles.one") : periodNow > 1 ? (passed.length ? wordWith("exp.map.settles.last", { n: periodNow, from: passed[passed.length - 1].from, to: passed[passed.length - 1].to, r: passed[passed.length - 1].r.toFixed(4) }) : wordWith("exp.map.settles.many", { n: periodNow })) : inWindows.length ? wordWith("exp.map.chaos.windows", { n: passed.length, k: inWindows.length }) : wordWith("exp.map.chaos", { n: passed.length })}${lambdaNow !== null ? ` ${wordWith("exp.map.lyapunov", { lambda: lambdaNow.toFixed(3), meaning: lambdaNow > 0.01 ? word("exp.map.lyapunov.up") : lambdaNow < -0.01 ? word("exp.map.lyapunov.down") : word("exp.map.lyapunov.zero") })}` : ""}${picked !== null ? ` ${wordWith("exp.cobweb.for", { r: diagram[pickCol].r.toFixed(4) })}` : ""}`}
            </Verdict>
            <Readout
              rows={flow ? [
                [word("exp.read.rule"), wordWith("exp.read.rule.flow", { label: flow.label, held: flow.held })],
                [word("exp.read.knob"), wordWith("exp.read.knob.range", { knob: flow.knob, from: flow.range[0], to: flow.range[1], columns: flow.columns })],
                [word("exp.read.plotted"), flow.reads],
                [word("exp.read.chosen"), knobCol ? wordWith("exp.read.chosen.value", { knob: flow.knob, value: knobCol.p.toFixed(3), n: knobCol.values.length }) : "-"],
                [word("exp.read.behaviour"), knobCol ? behaviour("exp.read.behaviour.one", "exp.flow.chosen.many", "exp.read.behaviour.none") : "-"],
                [word("exp.read.cost"), flowName === "lorenz" ? word("exp.read.cost.lorenz") : word("exp.read.cost.rossler")],
              ] : [
                [word("exp.read.map"), spec.tex.replace(/[\\{}]/g, "")],
                [word("exp.read.shown"), wordWith("exp.range", { from: from.toFixed(5), to: to.toFixed(5) })],
                [word("exp.read.found"), passed.map((d) => `${d.r.toFixed(4)}`).join(", ") || word("exp.read.none")],
                [word("exp.read.ratios"), passed.length >= 3 ? passed.slice(2).map((d, i) => ((passed[i + 1].r - passed[i].r) / (d.r - passed[i + 1].r)).toFixed(2)).join(", ") : word("exp.read.needs")],
                [word("exp.read.lyapunov.now"), lambdaNow !== null ? lambdaNow.toFixed(4) : "-"],
                [word("exp.read.lyapunov.four"), Math.LN2.toFixed(4)],
                [word("exp.read.known"), DELTA.toFixed(5)],
                [word("exp.read.measured"), found.ratios.length ? found.ratios[found.ratios.length - 1].toFixed(5) : "-"],
                [word("exp.read.difference"), found.ratios.length ? Math.abs(found.ratios[found.ratios.length - 1] - DELTA).toExponential(1) : "-"],
                [word("exp.read.pile"), found.points.length ? found.points[found.points.length - 1].toFixed(6) : "-"],
                [word("exp.read.computed"), wordWith("exp.read.computed.value", { columns, keep })],
              ]}
            />
            <Text kind="note" as="p" className="pt-1">
              {word("exp.note.end")}
            </Text>
          </div>
        }
        below={
          <>
            <SaveImage stage={stage} name={`chaos-bifurcation-${name}`} />
            <Equations system={system} />
          </>
        }
      />
    </div>
  );
}
