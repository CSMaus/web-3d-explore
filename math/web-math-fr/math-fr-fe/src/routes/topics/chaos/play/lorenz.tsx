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
import { DIGITS_RANGE, HEAT_START, RUN_PACE, RUN_SPAN, scene } from "@/scenes/chaos/lorenz";
import { pageWord, word, wordWith } from "@/scenes/chaos/lorenzText";
import { connect } from "@/scenes/stage/connect";
import { STEPS as STORY } from "@/storylines/chaos/lorenz";
import type { Act } from "@/storylines/chaos/lorenz";
import { boxDimension, integrate, kaplanYorke, localMax, lorenz, lyapunov, meanDivergence, orbitDiagram } from "@/systems/flow";
import type { Path } from "@/systems/flow";
import { COUNT, DT as STORY_DT, GAP as STORY_GAP, HEATS, LOOK, axesOf, heatNear, pathOf } from "@/systems/lorenzStory";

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
  { id: "rest", label: word("exp.rest"), sigma: 10, rho: 0.5, beta: 8 / 3 },
  { id: "steady", label: word("exp.steady"), sigma: 10, rho: 20, beta: 8 / 3 },
  { id: "attractor", label: word("exp.chaos"), sigma: 10, rho: 28, beta: 8 / 3 },
];
// the three heatings the reader chooses from under the story, in the order of the heatings of the picture
const HEAT_OPTIONS = [
  { id: "rest", label: word("heat.low") },
  { id: "steady", label: word("heat.mid") },
  { id: "attractor", label: word("heat.high") },
];

const RHO: [number, number] = [0.5, 60];
const SPREAD = 1e-8;

const adapter = connect(scene);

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
      {word("run.button")}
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
          <Slider label={word("digits.slider")} min={DIGITS_RANGE.min} max={DIGITS_RANGE.max} step={DIGITS_RANGE.step} value={values.digits} format={(v) => String(Math.round(v))} onChange={(v) => change({ ...values, digits: Math.round(v) })} />
        </div>
      );
    case "heat":
    case "heatLow":
    case "heatMid":
    case "heatHigh":
      return <Choices options={HEAT_OPTIONS} value={HEAT_OPTIONS[Math.round(values[act] ?? HEAT_START)]?.id ?? ""} onPick={(id) => change({ ...values, [act]: Math.max(0, HEAT_OPTIONS.findIndex((p) => p.id === id)) })} />;
  }
}

/** the colour of the story's picture behind its drawing in three dimensions, so the two read as one picture */
function cardOf(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--c-card").trim() || GROUND;
}

const STORY_ZOOM = 1;
const HEAT_STEP = 0.25;
// the three axes are drawn fainter than the paths
const AXIS_ALPHA = 0.85;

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
 * the page's own drawing in three dimensions, put in the space of states of the story's picture and driven by the story's held values: the three axes of
 * the heating, both paths, and both paths again for the strong trails. the aim is fixed, so the names of the axes and the marks over the points stand where
 * they are drawn. the box of the item in the stage is put in the part of the canvas it stands in by the view of the camera of the scene, so the drawing goes
 * where the camera takes the box
 */
function storyLayer() {
  const v = adapter.layerValues("space");
  const view = adapter.layerValues("camera");
  if (v.tau === undefined || view.x0 === undefined) return null;
  const [wide, high] = [view.x1 - view.x0, view.y1 - view.y0];
  const alpha = v.alpha ?? 0;
  const heat = v.heat ?? HEATS[HEATS.length - 1];
  const [first, second] = [pathsAt(heat, 0), pathsAt(heat, STORY_GAP)];
  const paths = [...axesOf(heatNear(heat)), first, second, first, second];
  const share = (tau: number) => Math.max(0, Math.min(1, tau / STORY_DT / COUNT));
  const from = share(v.from ?? 0);
  const [one, two] = [v.a1 ?? 0, v.a2 ?? 0];
  const [older, trail, keep] = [v.older ?? 1, v.trail ?? 0, v.keep ?? 0];
  // the three axes are drawn at this share of the strength of the paths, and not at all on a step that sets the item's `axes` to 0
  const axes = AXIS_ALPHA * (v.axes ?? 1);
  return (
    <div className="absolute inset-0">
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
        lineAlpha={[alpha * axes, alpha * axes, alpha * axes, alpha * one * older, alpha * two * older, alpha * one * trail, alpha * two * trail]}
        headAlpha={[0, 0, 0, alpha * (v.h1 ?? 0), alpha * (v.h2 ?? 0), 0, 0]}
        version={Math.round(heat / HEAT_STEP)}
        fit
        port={[(v.x0 - view.x0) / wide, 1 - (v.y1 - view.y0) / high, (v.x1 - v.x0) / wide, (v.y1 - v.y0) / high]}
      />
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
  const [gap, setGap] = useState(SPREAD);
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
  const spread = gap.toExponential(0);

  return (
    <div>
      <TaskPage
        title={pageWord("title")}
        where={pageWord("where")}
        job={pageWord("question")}
        lead={pageWord("leads")}
        story={<StoryOf steps={STORY} scene={adapter} act={storyAct} layer={storyLayer} />}
        input={
          <div className="space-y-3">
            <Text kind="note" as="p">
              {word("exp.intro")}
            </Text>
            <Choices options={PRESETS} value={preset} onPick={(id) => { const p = PRESETS.find((x) => x.id === id)!; setLook((was) => ({ ...was, sigma: p.sigma, rho: p.rho, beta: p.beta })); reset(); }} />
            <Slider label={word("exp.sigma")} min={1} max={20} step={0.1} value={look.sigma} format={(v) => v.toFixed(1)} onChange={(v) => { set("sigma")(v); reset(); }} />
            <Slider label={word("exp.rho")} min={0.5} max={60} step={0.1} value={look.rho} format={(v) => v.toFixed(1)} onChange={(v) => { set("rho")(v); reset(); }} />
            <Slider label={word("exp.beta")} min={0.5} max={6} step={0.01} value={look.beta} format={(v) => v.toFixed(2)} onChange={(v) => { set("beta")(v); reset(); }} />
            <Text kind="note" as="p">
              {word("exp.sliders")}
            </Text>
            <Choices options={[{ id: "two", label: word("exp.two") }, { id: "one", label: word("exp.one") }]} value={twin ? "two" : "one"} onPick={(id) => { setTwin(id === "two"); reset(); }} />
            {twin ? (
              <Slider label={word("exp.gap")} min={-14} max={-2} step={0.5} value={Math.log10(gap)} format={(v) => `1e${v.toFixed(1)}`} onChange={(v) => { setGap(Math.pow(10, v)); reset(); }} />
            ) : null}
            <PaletteBar />
          </div>
        }
        run={
          <RunBar
            running={runner.running}
            count={Math.round(t * 10) / 10}
            what={word("exp.units")}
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
            onAim={(a, e) => {
              setAim({ azimuth: a, elevation: e });
            }}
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
            </div><Caption>{word("exp.sweep")}</Caption></div>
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
                    plate(pen, word("exp.needTwo"), seriesBox.x1 * 0.28, (seriesBox.y0 + seriesBox.y1) / 2, MUTED);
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
            </div><Caption>{word("exp.apart")}</Caption></div>
          </section>
        }
        result={
          <div className="space-y-2">
            <Verdict good={upTo === 0 ? undefined : twin && distanceNow >= PARTED ? false : undefined}>
              {upTo === 0
                ? twin
                  ? wordWith("exp.v.two", { gap: spread })
                  : word("exp.v.one")
                : !twin
                  ? `${wordWith("exp.v.after", { t: t.toFixed(1) })} ${settled === "attractor" ? word("exp.v.attractor") : settled === "steady" ? word("exp.v.settled") : word("exp.v.fallen")}`
                  : distanceNow >= PARTED
                    ? wordWith("exp.v.parted", { t: t.toFixed(1), distance: distanceNow.toFixed(1), parted: partedAt?.toFixed(1) ?? "undefined", gap: spread })
                    : distanceNow > gap * 30
                      ? tenfold
                        ? wordWith("exp.v.growing", { t: t.toFixed(1), gap: spread, distance: distanceNow.toExponential(1), tenfold: tenfold.toFixed(1) })
                        : wordWith("exp.v.growingShort", { t: t.toFixed(1), gap: spread, distance: distanceNow.toExponential(1) })
                      : wordWith("exp.v.near", { t: t.toFixed(1), distance: distanceNow.toExponential(1) })}
            </Verdict>
            <Readout
              rows={[
                [word("exp.r.lyapunov"), measured.l.lambda.toFixed(4)],
                [word("exp.r.tenfold"), tenfold ? wordWith("exp.r.time", { n: tenfold.toFixed(2) }) : word("exp.r.never")],
                [word("exp.r.horizon"), horizon ? wordWith("exp.r.horizonTime", { n: horizon.toFixed(1), gap: spread }) : word("exp.r.noLimit")],
                [word("exp.r.extra"), measured.l.lambda > 0 ? wordWith("exp.r.extraTime", { n: (Math.LN10 / measured.l.lambda).toFixed(2) }) : "-"],
                [word("exp.r.divergence"), measured.md.toFixed(4)],
                [word("exp.r.exact"), `-(sigma + 1 + beta) = ${(-(look.sigma + 1 + look.beta)).toFixed(4)}`],
                [word("exp.r.third"), measured.ky.lambda3.toFixed(4)],
                [word("exp.r.ky"), Number.isFinite(measured.ky.dimension) ? measured.ky.dimension.toFixed(3) : "-"],
                [word("exp.r.box"), wordWith("exp.r.boxValue", { dimension: measured.box.dimension.toFixed(3), from: measured.box.sizes[measured.box.window[1]].toFixed(2), to: measured.box.sizes[measured.box.window[0]].toFixed(1) })],
                [word("exp.r.path"), wordWith("exp.r.pathValue", { steps: STEPS.toLocaleString("en"), dt: DT, drawn: upTo.toLocaleString("en") })],
              ]}
            />
            <Text kind="note" as="p" className="pt-1">
              {word("exp.r.how")}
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
