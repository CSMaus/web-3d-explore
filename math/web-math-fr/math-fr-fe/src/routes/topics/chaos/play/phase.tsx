import { createFileRoute } from "@tanstack/react-router";
import { Label, Button, Text } from "@kit/index";
import { useMemo, useRef, useState } from "react";
import { Choices } from "@/components/Choices";
import { Equations } from "@/components/Equations";
import { PaletteBar } from "@/components/PaletteBar";
import { Plot, type Box } from "@/components/Plot";
import { MUTED, TWO, ticks as axisTicks } from "@/lib/draw";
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

import { useRunner } from "@/lib/runner";
import { useLook } from "@/lib/store";
import { FRICTION_RANGE, KEEP, PLACES, scene, slotAt, slotOf } from "@/scenes/chaos/phase";
import { pageWord, word, wordWith } from "@/scenes/chaos/phaseText";
import { connect } from "@/scenes/stage/connect";
import { decimalOf } from "@/scenes/stage/plain";
import { STEPS } from "@/storylines/chaos/phase";
import type { Act, Fade, Top } from "@/storylines/chaos/phase";
import { divergence, equilibria, integrate, oscillator, predatorPrey, vanDerPol, type Field } from "@/systems/flow";

export const Route = createFileRoute("/topics/chaos/play/phase")({
  loader: () => api.system(TOPIC, "phase"),
  component: PhasePage,
});

type Values = Record<string, number>;

/** the value of a slider with this many digits, with the true minus sign and the decimal sign of the language of the page */
const fixed = (v: number, digits: number): string => v.toFixed(digits).replace("-", "−").replace(".", decimalOf());

const adapter = connect(scene);

/** a start placed on the plane of the story, in the place after the one placed last; the oldest of the starts kept is given up */
const placed = (values: Values, slot: number): Values => ({ ...values, click: values.click + 1, latest: slot, [`s${values.click % KEEP}`]: slot });

function storyAct(act: Act, values: Values, change: (next: Values) => void) {
  switch (act) {
    case "friction":
      return (
        <div className="max-w-2xl">
          <Slider label={word("friction.slider")} min={FRICTION_RANGE.min} max={FRICTION_RANGE.max} step={FRICTION_RANGE.step} value={values.friction} format={(v) => fixed(v, 2)} onChange={(v) => change({ ...values, friction: Number((Math.round(v / FRICTION_RANGE.step) * FRICTION_RANGE.step).toFixed(2)) })} />
        </div>
      );
    case "click":
      return <Button onClick={() => change(placed(values, slotOf(PLACES[values.click % PLACES.length])))}>{word("click.button")}</Button>;
    case "hares":
      return (
        <div className="flex flex-wrap gap-2">
          <Button variant={values.hares === 0 ? "default" : "outline"} aria-pressed={values.hares === 0} onClick={() => change({ ...values, hares: 0 })}>{word("hares.swing")}</Button>
          <Button variant={values.hares === 1 ? "default" : "outline"} aria-pressed={values.hares === 1} onClick={() => change({ ...values, hares: 1 })}>{word("hares.hunt")}</Button>
        </div>
      );
  }
}

type Where = At<Fade, Record<string, number | string>, Top, Act, Values>;

// whether the pointer is held down on the story's picture, so a press places one start and a drag adds no more
const held = { down: false };

/** on the click step a press on the plane places a start under the pointer; the button does the same from the keyboard */
const storyPointer = {
  onDrag: (sx: number, sy: number, at: Where) => {
    if (at.step.act !== "click" || held.down) return;
    held.down = true;
    const place = adapter.pointOf(sx, sy);
    const slot = slotAt(place.x, place.y, place.narrow);
    if (slot !== null) at.change(placed(at.values, slot));
  },
  onRelease: () => {
    held.down = false;
  },
};

const KIND = {
  oscillator: {
    label: word("exp.kind.swing"),
    make: (p: number): Field => oscillator(p, 1),
    knob: { label: word("exp.knob.friction"), min: -0.6, max: 1.6, step: 0.01, at: 0 },
    box: { x0: -2.4, x1: 2.4, y0: -2.4, y1: 2.4 } as Box,
    note: word("exp.note.swing"),
  },
  vanderpol: {
    label: word("exp.kind.driven"),
    make: (p: number): Field => vanDerPol(p),
    knob: { label: "Mu", min: 0.1, max: 4, step: 0.01, at: 1 },
    box: { x0: -4, x1: 4, y0: -6, y1: 6 } as Box,
    note: word("exp.note.driven"),
  },
  predator: {
    label: word("exp.kind.hunt"),
    make: (p: number): Field => predatorPrey(1, 0.5, p, 0.25),
    knob: { label: word("exp.knob.hunt"), min: 0.2, max: 1.6, step: 0.01, at: 0.75 },
    box: { x0: -0.5, x1: 8, y0: -0.5, y1: 5 } as Box,
    note: word("exp.note.hunt"),
  },
} as const;
type KindId = keyof typeof KIND;
const KINDS = (Object.keys(KIND) as KindId[]).map((id) => ({ id, label: KIND[id].label }));
const DT = 0.004;
/** the names of the kinds of rest point, as the page shows them */
const KIND_NAME: Record<string, string> = {
  "stable node": word("exp.node.stable"),
  "unstable node": word("exp.node.unstable"),
  saddle: word("exp.node.saddle"),
  "stable spiral": word("exp.spiral.stable"),
  "unstable spiral": word("exp.spiral.unstable"),
  centre: word("exp.centre"),
  "borderline case": word("exp.borderline"),
};
const kindName = (kind: string) => KIND_NAME[kind] ?? kind;
const PER = 5;

function PhasePage() {
  const system = Route.useLoaderData();
  const palette = useLook((s) => s.palette);
  const stage = useRef<HTMLElement | null>(null);

  const [kind, setKind] = useState<KindId>("oscillator");
  const [knob, setKnob] = useState<number>(KIND.oscillator.knob.at);
  const [span, setSpan] = useState(24);
  const [seeds, setSeeds] = useState<[number, number][]>([[1.6, 0], [0.5, 0.8]]);
  const [shown, setShown] = useState(0);
  const [perFrame, setPerFrame] = useState(2);

  const spec = KIND[kind];
  const box = spec.box;
  const f = useMemo(() => spec.make(knob), [spec, knob]);
  const total = Math.round(span / DT);
  const ticks = Math.ceil(total / PER);
  const runner = useRunner((n) => setShown(n), { perFrame, stopAt: ticks });
  const upTo = Math.min(shown * PER, total);
  const t = upTo * DT;

  const rest = useMemo(() => equilibria(f, [box.x0, box.x1, box.y0, box.y1]), [f, box.x0, box.x1, box.y0, box.y1]);
  const trails = useMemo(
    () =>
      seeds.map((s) => {
        const p = integrate(f, [s[0], s[1]], DT, total + 1, "rk4");
        const pts: [number, number][] = [];
        for (let i = 0; i <= total; i++) pts.push([p.xs[i * 2], p.xs[i * 2 + 1]]);
        return pts;
      }),
    [f, seeds, total],
  );
  const div = divergence(f, [0.001, 0.001]);
  const accent = palette.roles[0] ?? palette.ink;
  // keyed by the names the rest point finder gives (systems/flow.ts)
  const KINDCOLOUR: Record<string, string> = {
    "stable node": palette.roles[1] ?? accent,
    "unstable node": TWO,
    saddle: palette.roles[2] ?? accent,
    "stable spiral": palette.roles[1] ?? accent,
    "unstable spiral": TWO,
    centre: palette.roles[3] ?? accent,
    "not hyperbolic": MUTED,
  };
  const reset = () => {
    runner.reset();
    setShown(0);
  };
  // how far each state is from where it started, and from the nearest rest point, now
  const nowPoints = trails.map((pts) => pts[Math.min(upTo, pts.length - 1)]);
  const nearestRest = (p: [number, number]) => rest.reduce((b, r) => (b === null || Math.hypot(r.at[0] - p[0], r.at[1] - p[1]) < Math.hypot(b.at[0] - p[0], b.at[1] - p[1]) ? r : b), null as (typeof rest)[number] | null);
  const stableRest = rest.find((r) => r.kind === "stable spiral" || r.kind === "stable node");
  const closing = stableRest ? nowPoints.every((p) => Math.hypot(p[0] - stableRest.at[0], p[1] - stableRest.at[1]) < 0.15) : false;
  const spreading = nowPoints.some((p, i) => Math.hypot(p[0], p[1]) > 1.5 * Math.hypot(seeds[i][0], seeds[i][1]) && !stableRest);
  const after = wordWith("exp.v.after", { t: t.toFixed(1) });

  return (
    <div>
      <TaskPage
        title={system?.name ?? pageWord("title")}
        where={pageWord("where")}
        job={pageWord("question")}
        lead={pageWord("leads")}
        story={<StoryOf steps={STEPS} scene={adapter} act={storyAct} pointer={storyPointer} />}
        input={
          <div className="space-y-3">
            <Text kind="note" as="p">
              {word("exp.intro")}
            </Text>
            <Choices options={KINDS} value={kind} onPick={(id) => { setKind(id); setKnob(KIND[id].knob.at); setSeeds([[(KIND[id].box.x1 * 2) / 3, 0], [KIND[id].box.x1 / 5, KIND[id].box.y1 / 4]]); reset(); }} />
            <Text kind="note" as="p">{spec.note}</Text>
            <Slider label={spec.knob.label} min={spec.knob.min} max={spec.knob.max} step={spec.knob.step} value={knob} format={(v) => fixed(v, 2)} onChange={(v) => { setKnob(v); reset(); }} />
            <Slider label={word("exp.span")} min={4} max={80} step={1} value={span} format={(v) => wordWith("exp.span.value", { n: Math.round(v) })} onChange={(v) => { setSpan(Math.round(v)); reset(); }} />
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" type="button" onClick={() => { setSeeds([]); reset(); }}>{word("exp.clear")}</Button>
            </div>
            <Text kind="note" as="p">{word("exp.click")}</Text>
            <PaletteBar />
          </div>
        }
        run={
          <RunBar
            running={runner.running}
            count={Math.round(t * 10) / 10}
            what={word("exp.units")}
            limit={span}
            onToggle={() => {
              if (!runner.running && upTo >= total) reset();
              runner.toggle();
            }}
            onStep={(many) => runner.once(many)}
            onReset={reset}
            perFrame={perFrame}
            onSpeed={setPerFrame}
          />
        }
        more={
          <section data-slot="panel">
            <Label>{word("exp.rest.head")}</Label>
            {rest.length === 0 ? (
              <Text kind="note" as="p" className="mt-2">{word("exp.rest.none")}</Text>
            ) : (
              <div className="mt-2 space-y-2">
                {rest.map((r, i) => (
                  <div key={i} data-text="caption">
                    <div style={{ color: KINDCOLOUR[r.kind] }}>{kindName(r.kind)}</div>
                    <div className="text-muted-foreground">{wordWith("exp.rest.at", { x: r.at[0].toFixed(3), y: r.at[1].toFixed(3), eigen: r.eigen.map((e) => (e.im ? `${e.re.toFixed(3)} ${e.im > 0 ? "+" : "-"} ${Math.abs(e.im).toFixed(3)}i` : e.re.toFixed(3))).join(", ") })}</div>
                  </div>
                ))}
              </div>
            )}
            <Text kind="note" as="p" className="mt-3">
              {word("exp.rest.note")}
            </Text>
          </section>
        }
        picture={
          <section ref={stage} className="space-y-1"><div data-slot="plot" className="h-[min(560px,calc(100vh-16rem))] overflow-hidden">
            <Plot
              className="h-full w-full"
              box={box}
              equal
              deps={[kind, knob, trails, upTo, rest, palette]}
              onPick={(x, y) => {
                setSeeds((was) => [...was.slice(-11), [x, y]]);
                reset();
              }}
              draw={(pen) => {
                axisTicks(pen);
                pen.axes("#23262c", 8);
                const view = pen.box;
                const cols = 25;
                const rows = 25;
                for (let i = 0; i < cols; i++) {
                  for (let k = 0; k < rows; k++) {
                    const x = view.x0 + ((view.x1 - view.x0) * (i + 0.5)) / cols;
                    const y = view.y0 + ((view.y1 - view.y0) * (k + 0.5)) / rows;
                    const [dx, dy] = f([x, y], 0);
                    const len = Math.hypot(dx, dy) || 1e-9;
                    const reach = ((view.x1 - view.x0) / cols) * 0.8;
                    pen.arrow(x, y, (dx / len) * reach, (dy / len) * reach, "#333c47");
                  }
                }
                trails.forEach((pts, i) => {
                  const colour = palette.roles[i % palette.roles.length];
                  pen.line(pts.slice(0, upTo + 1), colour, 1.4);
                  pen.ring(pts[0][0], pts[0][1], 4, colour, 1.2);
                  const now = pts[Math.min(upTo, pts.length - 1)];
                  pen.dot(now[0], now[1], 4.5, colour);
                });
                for (const r of rest) {
                  const colour = KINDCOLOUR[r.kind];
                  pen.ring(r.at[0], r.at[1], 6, colour, 2);
                  pen.dot(r.at[0], r.at[1], 2, colour);
                }
              }}
            />
          </div><Caption>{word("exp.caption")}</Caption></section>
        }
        result={
          <div className="space-y-2">
            <Verdict>
              {seeds.length === 0
                ? word("exp.v.none")
                : upTo === 0
                  ? seeds.length === 1
                    ? wordWith("exp.v.wait.one", { n: seeds.length })
                    : wordWith("exp.v.wait.many", { n: seeds.length })
                  : closing && stableRest
                    ? wordWith("exp.v.closing", { t: t.toFixed(1), kind: kindName(stableRest.kind), x: stableRest.at[0].toFixed(2), y: stableRest.at[1].toFixed(2) })
                    : kind === "oscillator" && Math.abs(knob) < 1e-9
                      ? wordWith("exp.v.loop", { t: t.toFixed(1) })
                      : kind === "vanderpol"
                        ? `${after} ${t > span * 0.4 ? word("exp.v.driven.late") : word("exp.v.driven.early")}`
                        : kind === "predator"
                          ? `${after} ${word("exp.v.hunt")} ${rest.some((r) => r.kind === "centre") ? word("exp.v.centre") : ""}`
                          : spreading
                            ? wordWith("exp.v.spread", { t: t.toFixed(1) })
                            : `${after} ${stableRest ? wordWith("exp.v.spiral", { x: stableRest.at[0].toFixed(2), y: stableRest.at[1].toFixed(2) }) : wordWith("exp.v.follow", { kind: nearestRest(nowPoints[0]) ? kindName(nearestRest(nowPoints[0])!.kind) : word("exp.v.nonefound") })}`}
            </Verdict>
            <Readout
              rows={[
                [word("exp.r.placed"), String(seeds.length)],
                [word("exp.r.rests"), rest.map((r) => kindName(r.kind)).join(", ") || word("exp.r.none")],
                [word("exp.r.div"), div.toFixed(4)],
                [word("exp.r.patch"), div < -1e-9 ? word("exp.r.shrink") : div > 1e-9 ? word("exp.r.grow") : word("exp.r.keep")],
                [word("exp.r.time"), wordWith("exp.r.time.value", { t: t.toFixed(2), span, dt: DT })],
              ]}
            />
            <Text kind="note" as="p" className="pt-1">
              {word("exp.div.note")}
            </Text>
          </div>
        }
        below={
          <>
            <SaveImage stage={stage} name={`chaos-phase-${kind}`} />
            <Equations system={system} />
          </>
        }
      />
    </div>
  );
}
