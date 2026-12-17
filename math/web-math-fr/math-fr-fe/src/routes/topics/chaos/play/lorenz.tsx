import { createFileRoute } from "@tanstack/react-router";
import { Button, Text } from "@kit/index";
import { useEffect, useMemo, useRef, useState } from "react";
import { Aim } from "@/components/Aim";
import { Choices } from "@/components/Choices";
import { Equations } from "@/components/Equations";
import { Orbit3 } from "@/components/Orbit3";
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
import { FAINT, GROUND, INK, MUTED, ONE, SKY, TWO, plate, ticks } from "@/lib/draw";
import { toned } from "@/lib/panes";
import { useRunner } from "@/lib/runner";
import { useLook } from "@/lib/store";
import { num } from "@/lib/storyline";
import { DIGITS_RANGE, HEAT_START, RUN_PACE, RUN_SPAN, YEAR_BUTTERFLY, YEAR_DESK, scene } from "@/scenes/chaos/lorenz";
import { connect } from "@/scenes/stage/connect";
import { STEPS as STORY } from "@/storylines/chaos/lorenz";
import type { Act } from "@/storylines/chaos/lorenz";
import { boxDimension, integrate, kaplanYorke, localMax, lorenz, lyapunov, meanDivergence, orbitDiagram } from "@/systems/flow";
import type { Path } from "@/systems/flow";
import { COUNT, DT as STORY_DT, EQUATIONS, GAP as STORY_GAP, HEATS, LOOK, axesOf, forecastTurns, heatNear, pathOf, sharedAt, stepsUp, tenfoldShown, tenfoldTurns, turnsOf, turnsPerTime, wingsUpTo } from "@/systems/lorenzStory";
import { L } from "@/lib/lang";

export const Route = createFileRoute("/topics/chaos/play/lorenz")({
  loader: () => api.system(TOPIC, "lorenz"),
  component: LorenzPage,
});

const START = { sigma: 10, rho: 28, beta: 8 / 3, zoom: 1, period: 48 };
const AIM = { azimuth: 0.6, elevation: 0.42 };
const DT = 0.004;
const STEPS = 90000;
/** states drawn per run step, so a run is a few thousand steps rather than ninety thousand */
const PER = 30;
const TICKS = STEPS / PER;
/** the gap at which the two are on different wings as often as not: parted for good */
const PARTED = 5;
const PRESETS = [
  { id: "rest", label: L("Weak heating: the fluid stays still"), sigma: 10, rho: 0.5, beta: 8 / 3 },
  { id: "steady", label: L("Medium heating: a steady roll"), sigma: 10, rho: 20, beta: 8 / 3 },
  { id: "attractor", label: L("Strong heating: chaos"), sigma: 10, rho: 28, beta: 8 / 3 },
];

const RHO: [number, number] = [0.5, 60];

const YEAR = 1963;
const WINGS_SIZE = 10;
const tenth = (v: number) => String(Number(v.toFixed(1)));
/** the turns of the roll the gap needs to grow tenfold, before rounding */
const perTenfold = () => turnsPerTime() * tenfoldShown();

const adapter = connect(scene, {
  desk: () => L("Lorenz, {{year}}: weather on a paper strip", { year: YEAR_DESK }),
  butterfly: () => L("Lorenz, {{year}}: the butterfly effect", { year: YEAR_BUTTERFLY }),
  model: () => L("Lorenz, {{year}}: {{n}} equations", { year: YEAR, n: EQUATIONS }),
  wings: (read) => L("Wings: ▶ anticlockwise, ◀ clockwise. Turns: {{list}}", { list: wingsUpTo(read.value("space", "tau")) }),
  question: () => L("Same start, two runs: the same bands"),
  calm: (read) => {
    const heat = read.value("space", "heat");
    return L("Heating {{rho}}: {{n}} digits shared", { rho: heat, n: sharedAt(heatNear(heat), read.value("space", "tau")) });
  },
  twin: () => L("Second start: {{gap}} away", { gap: STORY_GAP.toFixed(8) }),
  digits: () => L("Gap ×10 every {{n}} turns of the roll", { n: tenfoldTurns() }),
  gone: () => `${STORY_GAP.toFixed(8)} → ${WINGS_SIZE}: ${stepsUp()} × ${tenth(perTenfold())} = ${tenth(stepsUp() * perTenfold())} ≈ ${forecastTurns()}`,
  price: (read) => {
    const more = Math.round(read.value("scale", "sel")) - DIGITS_RANGE.min;
    return L("{{m}} times smaller: +{{d}} = {{k}} × {{t}}", { m: num(10 ** more), k: more, t: tenth(perTenfold()), d: tenth(turnsOf(DIGITS_RANGE.min + more) - turnsOf(DIGITS_RANGE.min)) });
  },
  meaning: () => L("Chaos: {{a}} digits give {{b}} turns together", { a: `${DIGITS_RANGE.min}, ${DIGITS_RANGE.max}`, b: `${Math.round(turnsOf(DIGITS_RANGE.min))}, ${Math.round(turnsOf(DIGITS_RANGE.max))}` }),
  answer: () => L("Answer: yes, after about {{n}} turns of the roll", { n: forecastTurns() }),
});

/** sets both starts going: the time of the run is the value of the act, which grows at the pace of the story */
function RunButton({ values, change }: { values: Record<string, number>; change: (next: Record<string, number>) => void }) {
  const [running, setRunning] = useState(false);
  const latest = useRef({ values, change });
  useEffect(() => {
    latest.current = { values, change };
  });
  useEffect(() => {
    if (!running) return;
    const began = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const time = Math.min(RUN_SPAN, ((now - began) / 1000) * RUN_PACE);
      latest.current.change({ ...latest.current.values, run: time });
      if (time < RUN_SPAN) frame = requestAnimationFrame(step);
      else setRunning(false);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [running]);
  return (
    <Button onClick={() => setRunning(true)} disabled={running}>
      {L("Run both starts")}
    </Button>
  );
}

function storyAct(act: Act, values: Record<string, number>, change: (next: Record<string, number>) => void) {
  switch (act) {
    case "run":
      return <RunButton values={values} change={change} />;
    case "digits":
      return (
        <div className="max-w-2xl">
          <Slider label={L("Digits measured")} min={DIGITS_RANGE.min} max={DIGITS_RANGE.max} step={DIGITS_RANGE.step} value={values.digits} format={(v) => String(Math.round(v))} onChange={(v) => change({ ...values, digits: Math.round(v) })} />
        </div>
      );
    case "heat":
    case "heatLow":
    case "heatMid":
    case "heatHigh":
      return <Choices options={PRESETS} value={PRESETS[Math.round(values[act] ?? HEAT_START)]?.id ?? ""} onPick={(id) => change({ ...values, [act]: Math.max(0, PRESETS.findIndex((p) => p.id === id)) })} />;
  }
}

/** the colour of the story's picture behind its drawing in three dimensions, so the two read as one picture */
function cardOf(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--c-card").trim() || GROUND;
}

const STORY_ZOOM = 1;
const HEAT_STEP = 0.25;
// the three axes are drawn fainter than the paths
const AXIS_ALPHA = 0.6;

const mixes = new Map<string, Path>();
/** a path of one heating turned part way into the path of another, from the page's start; worked out once for each share */
function turned(a: Path, b: Path, share: number, key: string): Path {
  const known = mixes.get(key);
  if (known) return known;
  const xs = new Float64Array(a.xs.length);
  for (let i = 0; i < xs.length; i += 1) xs[i] = a.xs[i] + (b.xs[i] - a.xs[i]) * share;
  const made: Path = { xs, dim: 3, count: a.count, dt: a.dt };
  mixes.set(key, made);
  return made;
}

/** the two paths at a heating: those of the choices, and between two choices one turned into the other */
function pathsAt(heat: number, gap: number): Path {
  const at = Math.max(HEATS[0], Math.min(HEATS[HEATS.length - 1], Math.round(heat / HEAT_STEP) * HEAT_STEP));
  const below = [...HEATS].reverse().find((h) => h <= at) ?? HEATS[0];
  const above = HEATS.find((h) => h >= at) ?? HEATS[HEATS.length - 1];
  if (above === below) return pathOf(below, gap);
  return turned(pathOf(below, gap), pathOf(above, gap), (at - below) / (above - below), `${at} ${gap}`);
}

/**
 * the page's own drawing in three dimensions, put in the space of states of the story's picture and driven by the
 * story's held values: the three axes of the heating, both paths, and both paths again for the strong trails. the aim
 * is fixed, so the names of the axes and the marks over the points stand where they are drawn; for the camera to turn,
 * the stage position of each of them would have to be worked out again every frame from the turning aim
 */
function storyLayer() {
  const v = adapter.layerValues("space");
  if (v.tau === undefined) return null;
  const alpha = v.alpha ?? 0;
  const heat = v.heat ?? HEATS[HEATS.length - 1];
  const [first, second] = [pathsAt(heat, 0), pathsAt(heat, STORY_GAP)];
  const paths = [...axesOf(heatNear(heat)), first, second, first, second];
  const share = (tau: number) => Math.max(0, Math.min(1, tau / STORY_DT / COUNT));
  const from = share(v.from ?? 0);
  const [one, two] = [v.a1 ?? 0, v.a2 ?? 0];
  const [older, trail, keep] = [v.older ?? 1, v.trail ?? 0, v.keep ?? 0];
  return (
    <div className="absolute inset-0 flex items-center justify-center [container-type:size]">
      <div className="relative aspect-[130/75] w-[min(100cqw,calc(100cqh*130/75))] max-[599px]:aspect-square max-[599px]:w-full">
        <Orbit3
          className="h-full w-full"
          paths={paths}
          colours={[INK, MUTED, SKY, ONE, TWO, ONE, TWO].map(toned)}
          back={cardOf()}
          turning={false}
          azimuth={LOOK.azimuth}
          elevation={LOOK.elevation}
          zoom={STORY_ZOOM}
          period={START.period}
          ranges={[null, null, null, [from, share(v.tau)], [from, share(v.tau2 ?? 0)], [share(v.tau - keep), share(v.tau)], [share((v.tau2 ?? 0) - keep), share(v.tau2 ?? 0)]]}
          heads
          lineAlpha={[alpha * AXIS_ALPHA, alpha * AXIS_ALPHA, alpha * AXIS_ALPHA, alpha * one * older, alpha * two * older, alpha * one * trail, alpha * two * trail]}
          headAlpha={[0, 0, 0, alpha * (v.h1 ?? 0), alpha * (v.h2 ?? 0), 0, 0]}
          version={Math.round(heat / HEAT_STEP)}
          fit
          port={[v.fx0 ?? 0, v.fy0 ?? 0, (v.fx1 ?? 1) - (v.fx0 ?? 0), (v.fy1 ?? 1) - (v.fy0 ?? 0)]}
        />
      </div>
    </div>
  );
}

function LorenzPage() {
  const system = Route.useLoaderData();
  const palette = useLook((s) => s.palette);
  const stage = useRef<HTMLElement | null>(null);

  const [look, setLook] = useState(START);
  const [aim, setAim] = useState(AIM);
  const [turning, setTurning] = useState(true);
  const [twin, setTwin] = useState(true);
  const [gap, setGap] = useState(1e-8);
  const [shown, setShown] = useState(0);
  const [perFrame, setPerFrame] = useState(2);

  const [limit, setLimit] = useState(Math.round(TICKS * PER * DT));
  const runner = useRunner((n) => setShown(n), { perFrame, stopAt: Math.min(TICKS, Math.round(limit / (PER * DT))) });
  const upTo = Math.min(shown, TICKS) * PER;
  const t = upTo * DT;

  const f = useMemo(() => lorenz(look.sigma, look.rho, look.beta), [look.sigma, look.rho, look.beta]);
  const paths = useMemo(() => {
    const first = integrate(f, [1, 1, 1], DT, STEPS, "rk4", 4000);
    if (!twin) return [first];
    return [first, integrate(f, [1 + gap, 1, 1], DT, STEPS, "rk4", 4000)];
  }, [f, twin, gap]);

  const apart = useMemo(() => {
    if (paths.length < 2) return [];
    const a = paths[0];
    const b = paths[1];
    const out: [number, number][] = [];
    for (let i = 0; i < a.count; i += 8) {
      const d = Math.hypot(b.xs[i * 3] - a.xs[i * 3], b.xs[i * 3 + 1] - a.xs[i * 3 + 1], b.xs[i * 3 + 2] - a.xs[i * 3 + 2]);
      out.push([i * DT, Math.log10(Math.max(d, 1e-18))]);
    }
    return out;
  }, [paths]);
  const distanceNow = useMemo(() => {
    if (paths.length < 2 || upTo === 0) return gap;
    const i = Math.min(paths[0].count - 1, upTo - 1);
    const a = paths[0].xs;
    const b = paths[1].xs;
    return Math.hypot(b[i * 3] - a[i * 3], b[i * 3 + 1] - a[i * 3 + 1], b[i * 3 + 2] - a[i * 3 + 2]);
  }, [paths, upTo, gap]);
  const partedAt = useMemo(() => apart.find((p) => p[1] >= Math.log10(PARTED))?.[0] ?? null, [apart]);

  const measured = useMemo(() => {
    const l = lyapunov(f, [1, 1, 1], DT, 0.5, 3000, 3000);
    const md = meanDivergence(f, paths[0]);
    return { l, md, ky: kaplanYorke(l.lambda, md), box: boxDimension(paths[0], 8) };
  }, [f, paths]);
  const horizon = measured.l.lambda > 0 ? Math.log(1 / gap) / measured.l.lambda : null;
  const tenfold = measured.l.lambda > 0 ? Math.LN10 / measured.l.lambda : null;

  const set = <K extends keyof typeof START>(name: K) => (v: number) => setLook((was) => ({ ...was, [name]: v }));
  const colours = [palette.roles[0] ?? palette.ink, palette.roles[2] ?? "#c75ab0"];
  const reset = () => {
    runner.reset();
    setShown(0);
  };

  const seriesBox: Box = useMemo(() => {
    const floor = Math.min(-2, Math.floor(Math.log10(gap)) - 1);
    if (!apart.length) return { x0: 0, x1: 1, y0: floor, y1: 2 };
    const top = apart.reduce((m, p) => Math.max(m, p[1]), -Infinity);
    const full = apart[apart.length - 1][0];
    const saturated = apart.find((p) => p[1] >= top - 0.2);
    const x1 = saturated ? Math.min(full, saturated[0] * 1.6 + 2) : full;
    return { x0: 0, x1, y0: floor, y1: top + 0.8 };
  }, [apart, gap]);

  // the diagram over rho with sigma and beta held: each peak of z is one dot above its rho
  const sweep = useMemo(
    () => orbitDiagram((rho) => lorenz(look.sigma, rho, look.beta), RHO[0], RHO[1], 300, [1, 1, 1], 0.01, 3000, 6000, localMax(2)),
    [look.sigma, look.beta],
  );
  const sweepBox = useMemo<Box>(() => {
    const all = sweep.flatMap((c) => c.values);
    const hi = all.length ? Math.max(...all) : 60;
    return { x0: RHO[0], x1: RHO[1], y0: 0, y1: hi * 1.05 };
  }, [sweep]);
  const preset = PRESETS.find((p) => p.sigma === look.sigma && p.rho === look.rho && Math.abs(p.beta - look.beta) < 1e-9)?.id ?? "";
  const settled = look.rho < 1 ? "rest" : look.rho < 24.74 ? "steady" : "attractor";

  return (
    <div>
      <TaskPage
        title={system?.name ?? L("The Lorenz system")}
        where={L("Two quantities could only come to rest or circle a loop. Here there are three.")}
        job={L("Can a rule with no chance in it still be impossible to forecast?")}
        lead={L("Yes. Two starts that no instrument could tell apart end up with nothing in common.")}
        story={<StoryOf steps={STORY} scene={adapter} act={storyAct} layer={storyLayer} />}
        input={
          <div className="space-y-3">
            <Text kind="note" as="p">
              {L("The three unknowns x, y and z describe how fast the fluid rolls and how its temperature is spread. This page follows two starts that differ by 0.00000001 at first and draws both paths in space. The run button sets them going.")}
            </Text>
            <Choices options={PRESETS} value={preset} onPick={(id) => { const p = PRESETS.find((x) => x.id === id)!; setLook((was) => ({ ...was, sigma: p.sigma, rho: p.rho, beta: p.beta })); reset(); }} />
            <Slider label="Sigma" min={1} max={20} step={0.1} value={look.sigma} format={(v) => v.toFixed(1)} onChange={(v) => { set("sigma")(v); reset(); }} />
            <Slider label="Rho" min={0.5} max={60} step={0.1} value={look.rho} format={(v) => v.toFixed(1)} onChange={(v) => { set("rho")(v); reset(); }} />
            <Slider label="Beta" min={0.5} max={6} step={0.01} value={look.beta} format={(v) => v.toFixed(2)} onChange={(v) => { set("beta")(v); reset(); }} />
            <Text kind="note" as="p">
              {L("The three sliders are the three fixed numbers in the equations: sigma, rho and beta. Rho is how strongly the layer is heated. Below 1 the fluid stays still. Above 1 it rolls steadily, one way or the other. Above about 24.7 neither steady roll can last, and the state never settles. Sigma depends on the fluid and beta on the shape of the layer. The usual values are sigma = 10, rho = 28 and beta = 8/3.")}
            </Text>
            <Choices options={[{ id: "two", label: L("Follow two starts") }, { id: "one", label: L("Follow one start") }]} value={twin ? "two" : "one"} onPick={(id) => { setTwin(id === "two"); reset(); }} />
            {twin ? (
              <Slider label={L("Starting gap between the two")} min={-14} max={-2} step={0.5} value={Math.log10(gap)} format={(v) => `1e${v.toFixed(1)}`} onChange={(v) => { setGap(Math.pow(10, v)); reset(); }} />
            ) : null}
            <PaletteBar />
          </div>
        }
        run={
          <RunBar
            running={runner.running}
            count={Math.round(t * 10) / 10}
            what={L("time units")}
            limit={limit}
            onLimit={(v) => setLimit(v)}
            limitRange={{ min: 20, max: 360, step: 10 }}
            onToggle={() => {
              if (!runner.running && shown >= Math.min(TICKS, Math.round(limit / (PER * DT)))) reset();
              runner.toggle();
            }}
            onStep={(many) => runner.once(many)}
            onReset={reset}
            perFrame={perFrame}
            onSpeed={setPerFrame}
          />
        }
        more={
          <Aim
            turning={turning}
            onTurning={setTurning}
            azimuth={aim.azimuth}
            elevation={aim.elevation}
            onAim={(a, e) => setAim({ azimuth: a, elevation: e })}
            period={look.period}
            onPeriod={set("period")}
            onReset={() => {
              setAim(AIM);
              setLook((was) => ({ ...was, zoom: 1 }));
            }}
          />
        }
        picture={
          <section ref={stage} className="space-y-2">
            <div data-slot="plot" className="h-[min(420px,calc(100vh-24rem))] overflow-hidden">
              <Orbit3
                className="h-full w-full"
                paths={paths}
                colours={colours}
                back={palette.back}
                turning={turning}
                azimuth={aim.azimuth}
                elevation={aim.elevation}
                zoom={look.zoom}
                period={look.period}
                reveal={upTo / STEPS}
                heads
                onAim={(a, e) => {
                  setTurning(false);
                  setAim({ azimuth: a, elevation: e });
                }}
                onZoom={(z) => setLook((was) => ({ ...was, zoom: z }))}
              />
            </div>
            <div><div data-slot="plot" className="h-[170px] overflow-hidden">
              <Plot
                className="h-full w-full"
                box={sweepBox}
                deps={[sweep, look.rho, palette, sweepBox]}
                onPick={(x) => {
                  set("rho")(Math.round(Math.max(RHO[0], Math.min(RHO[1], x)) * 10) / 10);
                  reset();
                }}
                draw={(pen) => {
                  ticks(pen);
                  const { ctx } = pen;
                  ctx.fillStyle = colours[0];
                  ctx.globalAlpha = 0.55;
                  for (const col of sweep) {
                    const px = pen.px(col.p);
                    for (const v of col.values) ctx.fillRect(px, pen.py(v), 1, 1);
                  }
                  ctx.globalAlpha = 1;
                  pen.line([[look.rho, sweepBox.y0], [look.rho, sweepBox.y1]], INK, 1);
                }}
              />
            </div><Caption>{L("Middle chart: what the motion does at each amount of heating. Along the bottom: rho, from 0.5 to 60. Up the side: the height of each peak that z reaches as the state goes round. One dot above a value of rho: the fluid settles into one steady roll. A few dots: the motion repeats the same cycle. A smeared column: chaos, with narrow gaps where a cycle returns. The vertical line marks the current rho, and a click on the chart sets a new one. A chart of this kind is called a bifurcation diagram.")}</Caption></div>
            <div><div data-slot="plot" className="h-[150px] overflow-hidden">
              <Plot
                className="h-full w-full"
                box={seriesBox}
                deps={[apart, palette, seriesBox, t]}
                draw={(pen) => {
                  const stride = Math.max(1, Math.round((seriesBox.y1 - seriesBox.y0) / 6));
                  for (let g = Math.ceil(seriesBox.y0); g <= seriesBox.y1; g += stride) {
                    pen.line([[seriesBox.x0, g], [seriesBox.x1, g]], FAINT, 1);
                    pen.text(`1e${g}`, seriesBox.x1 * 0.985, g + 0.16, "#3f4650", "right");
                  }
                  if (!apart.length) {
                    plate(pen, L("This chart needs two starts, not one"), seriesBox.x1 * 0.28, (seriesBox.y0 + seriesBox.y1) / 2, MUTED);
                    return;
                  }
                  pen.line(apart.filter((p) => p[0] <= t), colours[1], 1.6);
                  pen.line(apart.filter((p) => p[0] >= t), "#2a2330", 1);
                  pen.line([[seriesBox.x0, Math.log10(PARTED)], [seriesBox.x1, Math.log10(PARTED)]], "#3a3f47", 1);
                  if (upTo > 0) pen.dot(Math.min(t, seriesBox.x1), Math.log10(Math.max(distanceNow, 1e-18)), 4, colours[1]);
                  const decades = measured.l.lambda / Math.LN10;
                  const from = Math.log10(gap);
                  const until = Math.min(seriesBox.x1, (seriesBox.y1 - from) / Math.max(decades, 1e-9));
                  pen.line([[0, from], [until, from + decades * until]], "#6f7883", 1);
                }}
              />
            </div><Caption>{L("Bottom chart: the distance between the two states, against time. The grid labels are powers of ten: 1e-8 means 0.00000001, 1e0 means 1, 1e1 means 10. Thick line: the measured distance, faint ahead of the current time. Flat line: a distance of 5, from which the two are parted for good. Thin straight sloping line: growth at the steady measured rate")}</Caption></div>
          </section>
        }
        result={
          <div className="space-y-2">
            <Verdict good={upTo === 0 ? undefined : twin && distanceNow >= PARTED ? false : undefined}>
              {upTo === 0
                ? twin
                  ? L("Two starting states, {{gap}} apart. No instrument could measure a difference this small. The run button sets both going. The two moving dots in the picture show where they are.", { gap: gap.toExponential(0) })
                  : L("One starting state. The run button sets it going. It circles one wing of the shape, crosses to the other wing, circles there, and crosses back. Its path never crosses itself and never repeats.")
                : !twin
                  ? `${L("After {{t}} time units.", { t: t.toFixed(1) })} ${settled === "attractor" ? L("The state keeps switching from one wing to the other, with no pattern in when it switches, and its path never closes. The path lies on a shape called the attractor. The state never leaves this shape and never repeats a loop on it. The shape has no volume at all: it is thinner than any solid.") : settled === "steady" ? L("The state spirals in to one of the two steady rolls and stays there. The fluid turns over at a steady pace.") : L("The state falls to the point (0, 0, 0) and stays there: the fluid does not move.")}`
                  : distanceNow >= PARTED
                    ? L("After {{t}} time units, the two states are {{distance}} apart. That is as wide as the whole shape, and they are often on different wings. They separated for good at about {{parted}} time units. From then on, knowing the first start to within {{gap}} tells nothing about where the second state is.", { t: t.toFixed(1), distance: distanceNow.toFixed(1), parted: partedAt?.toFixed(1) ?? "undefined", gap: gap.toExponential(0) })
                    : distanceNow > gap * 30
                      ? tenfold
                        ? L("After {{t}} time units, the gap has grown from {{gap}} to {{distance}}. It grows tenfold every {{tenfold}} time units, which shows as a straight climb on the bottom chart. The two dots still look like one, but not for long.", { t: t.toFixed(1), gap: gap.toExponential(0), distance: distanceNow.toExponential(1), tenfold: tenfold.toFixed(1) })
                        : L("After {{t}} time units, the gap has grown from {{gap}} to {{distance}}. The two dots still look like one, but not for long.", { t: t.toFixed(1), gap: gap.toExponential(0), distance: distanceNow.toExponential(1) })
                      : L("After {{t}} time units, the two dots are {{distance}} apart and still look like one. In any system, two close starts stay close at first. What makes this one different is what happens next.", { t: t.toFixed(1), distance: distanceNow.toExponential(1) })}
            </Verdict>
            <Readout
              rows={[
                [L("Largest Lyapunov exponent: how fast a tiny gap grows"), measured.l.lambda.toFixed(4)],
                [L("Time for a tiny gap to grow tenfold"), tenfold ? L("{{n}} time units", { n: tenfold.toFixed(2) }) : L("Never: tiny gaps shrink here")],
                [L("Prediction horizon: how long a forecast stays useful"), horizon ? L("{{n}} time units, if the start is known to within {{gap}}", { n: horizon.toFixed(1), gap: gap.toExponential(0) }) : L("No limit: close starts stay close")],
                [L("Extra forecast time from a start measured 10 times more precisely"), measured.l.lambda > 0 ? L("{{n}} time units more", { n: (Math.LN10 / measured.l.lambda).toFixed(2) }) : "-"],
                [L("Mean divergence: how fast a small blob of states loses volume"), measured.md.toFixed(4)],
                [L("The exact value, from the equations"), `-(sigma + 1 + beta) = ${(-(look.sigma + 1 + look.beta)).toFixed(4)}`],
                [L("Third Lyapunov exponent: how fast the most squeezed direction shrinks"), measured.ky.lambda3.toFixed(4)],
                [L("Kaplan-Yorke dimension: computed from the three exponents"), Number.isFinite(measured.ky.dimension) ? measured.ky.dimension.toFixed(3) : "-"],
                [L("Box-counting dimension of the computed path"), L("{{dimension}}, from boxes of size {{from}} to {{to}}", { dimension: measured.box.dimension.toFixed(3), from: measured.box.sizes[measured.box.window[1]].toFixed(2), to: measured.box.sizes[measured.box.window[0]].toFixed(1) })],
                [L("Path computed"), L("{{steps}} states, {{dt}} time units apart; {{drawn}} drawn so far", { steps: STEPS.toLocaleString("en"), dt: DT, drawn: upTo.toLocaleString("en") })],
              ]}
            />
            <Text kind="note" as="p" className="pt-1">
              {L("How the numbers are measured. The Lyapunov exponent is the slope of the climb on the bottom chart: the rate at which a tiny gap grows. The page measures it by following a second state very close to the first and moving it back close each time it drifts away. The divergence is the rate at which a small blob of states loses volume. For these equations it is the same everywhere, so the shape the state ends on has no volume at all. Dimension says how much room a shape fills: a line has dimension 1, a surface 2, a solid 3. Box counting covers the path with small boxes and sees how fast the count grows as the boxes shrink. Measured in two ways, this shape comes out a little above 2: more than a surface, much less than a solid.")}
            </Text>
          </div>
        }
        below={
          <>
            <SaveImage stage={stage} name="chaos-lorenz" />
            <Equations system={system} />
          </>
        }
      />
    </div>
  );
}
