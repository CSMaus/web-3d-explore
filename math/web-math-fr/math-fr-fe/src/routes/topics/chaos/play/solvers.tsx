import { createFileRoute } from "@tanstack/react-router";
import { Button, Text } from "@kit/index";
import { useMemo, useRef, useState } from "react";
import { Equations } from "@/components/Equations";
import { PaletteBar } from "@/components/PaletteBar";
import { Plot } from "@/components/Plot";
import { Caption } from "@/components/Caption";
import { Readout } from "@/components/Readout";
import { RunBar } from "@/components/RunBar";
import { SaveImage } from "@/components/SaveImage";
import { Slider } from "@/components/Slider";
import { StoryOf } from "@/components/StoryOf";
import { TaskPage, Verdict } from "@/components/TaskPage";
import { api } from "@/lib/api";
import { TOPIC } from "@/lib/chaos";
import { INK, ticks } from "@/lib/draw";
import { useRunner } from "@/lib/runner";
import { useLook } from "@/lib/store";
import { HALVE_MOST, PIECES_MOST, scene } from "@/scenes/chaos/solvers";
import { pageWord, word, wordWith } from "@/scenes/chaos/solversText";
import { connect } from "@/scenes/stage/connect";
import { plainTo } from "@/scenes/stage/plain";
import { STEPS } from "@/storylines/chaos/solvers";
import type { Act } from "@/storylines/chaos/solvers";
import type { Method } from "@/systems/flow";
import { AIMS, METHODS, TURN, errorAfter, slopeOf } from "@/systems/solvers";

export const Route = createFileRoute("/topics/chaos/play/solvers")({
  loader: () => api.system(TOPIC, "solvers"),
  component: SolversPage,
});

const ORDER: Record<Method, number> = { euler: 1, midpoint: 2, rk4: 4 };
const NAME: Record<Method, string> = { euler: word("euler.name"), midpoint: word("mid.name"), rk4: word("rk.name") };
const LAST_AIM = AIMS.length - 1;
// the accuracy of the slider is written in the decimal sign of the page, with as many digits as the smallest accuracy asks for
const AIM_DIGITS = 4;
// the first picture of the experiment: the steps a turn it starts at, and the most turns, the range of the steps a turn and of the step lengths the sliders give
const START_TURNS = 1;
const START_COARSE = 16;
const START_LEVELS = 7;
const TURNS_RANGE = { min: 1, max: 8, step: 1 };
const COARSE_RANGE = { min: 8, max: 64, step: 4 };
const LEVELS_RANGE = { min: 3, max: 12, step: 1 };
const START_PACE = 0.04;
// the drawing of the experiment: the points of the circle, the weights of the lines, the sizes of the dots, the rounding limit of a computer and the room round a plot
const CIRCLE_POINTS = 200;
const FLOOR_ERROR = 1e-16;
const ROUNDING_LIMIT = 2.2e-16;
// an error under this is the rounding of the computer, and the text then says so
const RK_FLOOR = 1e-13;
const MIN_RADIUS = 1.3;
const ROOM = 1.1;
const EULER_WEIGHT = 1.4;
const PATH_WEIGHT = 1;
const END_DOT = 3.5;
const START_DOT = 4;
const ERROR_WEIGHT = 1.6;
const ERROR_DOT = 3;
const ROOM_X = 0.2;
const ROOM_Y = 0.4;
const SHOWN_DIGITS = 3;
const ERROR_DIGITS = 2;
const ONE_DIGIT = 1;
// the colours of the experiment's lines that are not those of the palette
const AXIS_COLOUR = "#23262c";
const RING_COLOUR = "#3a4048";
const GRID_COLOUR = "#191d23";
const NUMBER_COLOUR = "#4a525e";
const FLOOR_LINE_COLOUR = "#4a3a3a";
const FLOOR_TEXT_COLOUR = "#7a5a5a";

const adapter = connect(scene);

function storyAct(act: Act, values: Record<string, number>, change: (next: Record<string, number>) => void) {
  switch (act) {
    case "piece":
      return (
        <Button onClick={() => change({ ...values, piece: values.piece + 1 })} disabled={values.piece >= PIECES_MOST}>
          {word("step.button")}
        </Button>
      );
    case "halve":
      return (
        <Button onClick={() => change({ ...values, halve: values.halve + 1 })} disabled={values.halve >= HALVE_MOST}>
          {word("halve.button")}
        </Button>
      );
    case "aim":
      return (
        <div className="max-w-2xl">
          <Slider label={word("aim.slider")} min={0} max={LAST_AIM} step={1} value={values.aim} format={(v) => plainTo(AIMS[Math.round(v)], AIM_DIGITS)} onChange={(v) => change({ ...values, aim: Math.round(v) })} />
        </div>
      );
  }
}

function SolversPage() {
  const system = Route.useLoaderData();
  const palette = useLook((s) => s.palette);
  const stage = useRef<HTMLElement | null>(null);
  const [turns, setTurns] = useState(START_TURNS);
  const [coarsest, setCoarsest] = useState(START_COARSE);
  const [levels, setLevels] = useState(START_LEVELS);
  const [done, setDone] = useState(0);
  const [perFrame, setPerFrame] = useState(START_PACE);

  const runner = useRunner((n) => setDone(n), { perFrame, stopAt: levels });
  const shown = Math.min(done, levels);

  const table = useMemo(
    () =>
      METHODS.map((how) => {
        const rows: { steps: number; error: number; dt: number; energy: number; trail: [number, number][] }[] = [];
        for (let i = 0; i < levels; i++) {
          const steps = Math.round(coarsest * Math.pow(2, i)) * turns;
          rows.push({ steps, ...errorAfter(how, steps, turns) });
        }
        const gains = rows.slice(1).map((r, i) => Math.log2(rows[i].error / r.error));
        return { how, rows, gains, slope: slopeOf(rows) };
      }),
    [turns, coarsest, levels],
  );
  const colourOf = (i: number) => palette.roles[i % palette.roles.length];
  const bounds = useMemo(() => {
    const all = table.flatMap((t) => t.rows);
    const dts = all.map((r) => Math.log10(r.dt));
    const es = all.map((r) => Math.log10(Math.max(r.error, FLOOR_ERROR)));
    return { x0: Math.min(...dts) - ROOM_X, x1: Math.max(...dts) + ROOM_X, y0: Math.min(...es) - ROOM_Y, y1: Math.max(...es) + ROOM_Y };
  }, [table]);
  const level = Math.max(0, shown - 1);
  const row = (how: Method) => table.find((t) => t.how === how)!.rows[level];
  const reset = () => {
    runner.reset();
    setDone(0);
  };
  const circleBox = useMemo(() => {
    const r = Math.max(MIN_RADIUS, ...table[0].rows.slice(0, Math.max(1, shown)).flatMap((x) => x.trail.map((p) => Math.hypot(p[0], p[1]))));
    return { x0: -r * ROOM, x1: r * ROOM, y0: -r * ROOM, y1: r * ROOM };
  }, [table, shown]);
  const gain = (t: (typeof table)[number]) => plainTo(Math.pow(2, t.gains[level - 1]), ONE_DIGIT);
  const rkSays = (t: (typeof table)[number]) => (t.rows[level].error > RK_FLOOR ? wordWith("exp.v.times", { n: gain(t) }) : word("exp.v.limit"));

  return (
    <div>
      <TaskPage
        title={pageWord("title")}
        where={pageWord("where")}
        job={pageWord("question")}
        lead={pageWord("leads")}
        story={<StoryOf steps={STEPS} scene={adapter} act={storyAct} />}
        input={
          <div className="space-y-3">
            <Text kind="note" as="p">
              {word("exp.intro")}
            </Text>
            <Slider label={word("exp.turns")} min={TURNS_RANGE.min} max={TURNS_RANGE.max} step={TURNS_RANGE.step} value={turns} format={(v) => String(Math.round(v))} onChange={(v) => { setTurns(Math.round(v)); reset(); }} />
            <Slider label={word("exp.coarse")} min={COARSE_RANGE.min} max={COARSE_RANGE.max} step={COARSE_RANGE.step} value={coarsest} format={(v) => wordWith("exp.perturn", { n: Math.round(v) })} onChange={(v) => { setCoarsest(Math.round(v)); reset(); }} />
            <Slider label={word("exp.levels")} min={LEVELS_RANGE.min} max={LEVELS_RANGE.max} step={LEVELS_RANGE.step} value={levels} format={(v) => String(Math.round(v))} onChange={(v) => { setLevels(Math.round(v)); reset(); }} />
            <Text kind="note" as="p">
              {word("exp.stops")}
            </Text>
            <PaletteBar />
          </div>
        }
        run={
          <RunBar
            running={runner.running}
            count={shown}
            what={word("exp.what")}
            limit={levels}
            onToggle={() => {
              if (!runner.running && shown >= levels) reset();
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
          <section ref={stage} className="grid gap-2 lg:grid-cols-[300px_minmax(0,1fr)]">
            <div><div data-slot="plot" className="h-[min(400px,calc(100vh-24rem))] overflow-hidden">
              <Plot
                className="h-full w-full"
                box={circleBox}
                equal
                deps={[table, shown, palette, circleBox]}
                draw={(pen) => {
                  ticks(pen);
                  pen.axes(AXIS_COLOUR);
                  const circle: [number, number][] = [];
                  for (let i = 0; i <= CIRCLE_POINTS; i++) circle.push([Math.cos((i / CIRCLE_POINTS) * TURN), Math.sin((i / CIRCLE_POINTS) * TURN)]);
                  pen.line(circle, RING_COLOUR, 1);
                  if (shown > 0) {
                    METHODS.forEach((how, i) => {
                      const r = row(how);
                      pen.line(r.trail, colourOf(i), how === "euler" ? EULER_WEIGHT : PATH_WEIGHT);
                      const last = r.trail[r.trail.length - 1];
                      pen.dot(last[0], last[1], END_DOT, colourOf(i));
                    });
                  }
                  pen.dot(1, 0, START_DOT, INK);
                }}
              />
            </div><Caption>{shown > 0 ? wordWith("exp.cap.paths", { steps: row("euler").steps / turns, turns }) : word("exp.cap.loop")}</Caption></div>
            <div><div data-slot="plot" className="h-[min(400px,calc(100vh-24rem))] overflow-hidden">
              <Plot
                className="h-full w-full"
                box={bounds}
                deps={[table, shown, palette, bounds]}
                draw={(pen) => {
                  pen.axes(AXIS_COLOUR);
                  for (let g = Math.ceil(bounds.y0); g <= bounds.y1; g++) {
                    pen.line([[bounds.x0, g], [bounds.x1, g]], GRID_COLOUR, 1);
                    pen.text(`1e${g}`, bounds.x0 + 0.05, g + 0.08, NUMBER_COLOUR);
                  }
                  for (let g = Math.ceil(bounds.x0); g <= bounds.x1; g++) {
                    pen.line([[g, bounds.y0], [g, bounds.y1]], GRID_COLOUR, 1);
                    pen.text(`h=1e${g}`, g + 0.03, bounds.y0 + 0.12, NUMBER_COLOUR);
                  }
                  pen.line([[bounds.x0, Math.log10(ROUNDING_LIMIT)], [bounds.x1, Math.log10(ROUNDING_LIMIT)]], FLOOR_LINE_COLOUR, 1);
                  pen.text(word("exp.round"), bounds.x0 + 0.05, Math.log10(ROUNDING_LIMIT) + 0.1, FLOOR_TEXT_COLOUR);
                  table.forEach((t, i) => {
                    const colour = colourOf(i);
                    const pts: [number, number][] = t.rows.slice(0, shown).map((r) => [Math.log10(r.dt), Math.log10(Math.max(r.error, FLOOR_ERROR))]);
                    pen.line(pts, colour, ERROR_WEIGHT);
                    for (const [x, y] of pts) pen.dot(x, y, ERROR_DOT, colour);
                    if (pts.length) {
                      const last = pts[pts.length - 1];
                      pen.text(`  ${NAME[t.how]}`, last[0], last[1], colour);
                    }
                  });
                }}
              />
            </div><Caption>{word("exp.cap.errors")}</Caption></div>
          </section>
        }
        result={
          <div className="space-y-2">
            <Verdict>
              {shown === 0
                ? wordWith("exp.v.start", { coarsest, halvings: levels - 1 })
                : shown === 1
                  ? wordWith("exp.v.first", { steps: row("euler").steps / turns, euler: plainTo(row("euler").error, SHOWN_DIGITS), midpoint: row("midpoint").error.toExponential(ONE_DIGIT), rk4: row("rk4").error.toExponential(ONE_DIGIT) })
                  : wordWith("exp.v.next", { steps: row("euler").steps / turns, euler: gain(table[0]), midpoint: gain(table[1]), rk4: rkSays(table[2]) })}
            </Verdict>
            <Readout
              rows={[
                [word("exp.r.turns"), String(turns)],
                [word("exp.r.tried"), wordWith("exp.r.of", { n: shown, total: levels })],
                ...table.map((t) => [wordWith("exp.r.order", { how: NAME[t.how] }), wordWith("exp.r.slope", { slope: Number.isNaN(t.slope) ? "-" : plainTo(t.slope, SHOWN_DIGITS), order: ORDER[t.how] })] as [string, string]),
                ...(shown > 0 ? table.map((t) => [wordWith("exp.r.error", { how: NAME[t.how] }), t.rows[level].error.toExponential(ERROR_DIGITS)] as [string, string]) : []),
                [word("exp.r.energy"), shown > 0 ? table.map((t) => `${NAME[t.how]} ${plainTo(t.rows[level].energy, SHOWN_DIGITS + 1)}`).join(", ") : "-"],
              ]}
            />
            <Text kind="note" as="p" className="pt-1">
              {word("exp.note")}
            </Text>
          </div>
        }
        below={
          <>
            <SaveImage stage={stage} name="chaos-solvers" />
            <Equations system={system} />
          </>
        }
      />
    </div>
  );
}
