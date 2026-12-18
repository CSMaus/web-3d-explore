import { Label, Input, Textarea, Text } from "@kit/index";
import { useCallback, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Chips } from "@/components/Chips";
import { Equations } from "@/components/Equations";
import { Frame } from "@/components/Frame";
import { PaletteBar } from "@/components/PaletteBar";
import { Readout } from "@/components/Readout";
import { SaveImage } from "@/components/SaveImage";
import { Slider } from "@/components/Slider";
import { PageTop, PlayColumns } from "@/components/TaskPage";
import type { System } from "@/lib/api";
import { L } from "@/lib/lang";
import { useLook } from "@/lib/store";
import { LSYS_PRESETS, expand, parseRules, rngFrom, turtle } from "@/systems/lsystem";

/**
 * the experiment under the story of the lsystem page: the word, its rules, the pen, and the drawing. its texts are the keys of the dictionaries of
 * the site, so they stand in every language; the head and the story of the page are given to it
 */
type Head = { title: string; where: string; job: string; lead: string };

const CAP = 900000;

/** the chip name of each preset, in sentence case */
const NAME: Record<string, string> = { plant: "Branching plant", dragon: "Dragon curve" };
const nameOf = (key: string) => L(NAME[key] ?? key);

export function LsystemExperiment({ system, head, story }: { system: System | null; head: Head; story: ReactNode }) {
  const palette = useLook((s) => s.palette);
  const stage = useRef<HTMLElement | null>(null);
  const [preset, setPreset] = useState("plant");
  const [axiom, setAxiom] = useState(LSYS_PRESETS.plant.axiom);
  const [rules, setRules] = useState(LSYS_PRESETS.plant.rules);
  const [angle, setAngle] = useState(LSYS_PRESETS.plant.angle);
  const [passes, setPasses] = useState(LSYS_PRESETS.plant.passes);
  const [jitter, setJitter] = useState(0);
  const [seed, setSeed] = useState(7);

  const grown = useMemo(
    () => expand(axiom, parseRules(rules), passes, CAP),
    [axiom, rules, passes],
  );
  const segs = useMemo(
    () => turtle(grown.word, angle, jitter, rngFrom(seed)),
    [grown.word, angle, jitter, seed],
  );

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      ctx.fillStyle = palette.back;
      ctx.fillRect(0, 0, w, h);
      if (!segs.length) return;
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      let deep = 0;
      for (const s of segs) {
        x0 = Math.min(x0, s.x0, s.x1);
        x1 = Math.max(x1, s.x0, s.x1);
        y0 = Math.min(y0, s.y0, s.y1);
        y1 = Math.max(y1, s.y0, s.y1);
        if (s.depth > deep) deep = s.depth;
      }
      const pad = 0.06;
      const sx = x1 - x0 || 1;
      const sy = y1 - y0 || 1;
      const k = Math.min((w * (1 - 2 * pad)) / sx, (h * (1 - 2 * pad)) / sy);
      const ox = (w - sx * k) / 2 - x0 * k;
      const oy = h - (h - sy * k) / 2 + y0 * k;
      const thin = segs.length > 40000;
      const roles = palette.roles;
      ctx.lineCap = "round";
      for (const s of segs) {
        const t = deep ? s.depth / deep : 0;
        ctx.strokeStyle = roles[Math.min(roles.length - 1, Math.floor(t * roles.length))];
        ctx.lineWidth = thin ? 0.6 : Math.max(0.7, 2.4 - 1.7 * t);
        ctx.beginPath();
        ctx.moveTo(s.x0 * k + ox, oy - s.y0 * k);
        ctx.lineTo(s.x1 * k + ox, oy - s.y1 * k);
        ctx.stroke();
      }
    },
    [segs, palette],
  );

  const pickPreset = (name: string) => {
    const cfg = LSYS_PRESETS[name];
    setPreset(name);
    setAxiom(cfg.axiom);
    setRules(cfg.rules);
    setAngle(cfg.angle);
    setPasses(cfg.passes);
  };

  const deepest = segs.reduce((a, s) => Math.max(a, s.depth), 0);

  return (
    <div>
      <PageTop title={head.title} where={head.where} job={head.job} lead={head.lead} story={story} />
      <Text kind="body" as="p" className="mt-2 max-w-2xl">
        {L("How can a short word grow into a plant? This page starts from a short word of letters. One pass replaces every letter of the word at once by its replacement from the rules, so the word grows. After several passes the page reads the word as orders for a pen: F draws one step forward, plus and minus turn the pen, and brackets make side branches. At first the word is X, and six passes of two short rules turn it into a branching plant. The chips load other shapes, and the rules can be typed by hand. The thing to look for: the drawing after each pass holds smaller copies of the drawing before it.")}
      </Text>
      <PlayColumns
        input={<>
          <section data-slot="panel">
            <Label>{L("READY-MADE SHAPES")}</Label>
            <div className="mt-3">
              <Chips items={Object.keys(LSYS_PRESETS).map(nameOf)} active={nameOf(preset)} onPick={(item) => pickPreset(Object.keys(LSYS_PRESETS).find((k) => nameOf(k) === item) ?? item)} />
            </div>
          </section>

          <section data-slot="panel">
            <Label>{L("STARTING WORD AND RULES")}</Label>
            <div className="mt-3 space-y-2">
              <Input
                value={axiom}
                onChange={(e) => setAxiom(e.target.value)}
                spellCheck={false}
                aria-label={L("Starting word")}
              />
              <Textarea
                value={rules}
                onChange={(e) => setRules(e.target.value)}
                spellCheck={false}
                rows={3}
                aria-label={L("Rules, one on each line")}
              />
              <Text kind="note" as="p">
                {L("The first box holds the starting word, called the axiom. The second holds the rules, one on each line, written as letter = replacement, for example F = FF. Every capital letter draws one step, except X and Y: they draw nothing and only grow by their rules. A small f moves one step without drawing. Plus turns the pen left by the angle, minus turns it right. An opening bracket saves the place and direction of the pen, and the closing bracket brings the pen back there.")}
              </Text>
            </div>
          </section>

          <section data-slot="panel">
            <Label>{L("PEN")}</Label>
            <div className="mt-3 space-y-2">
              <Slider
                label={L("Turn angle")}
                min={0}
                max={120}
                step={0.5}
                value={angle}
                format={(v) => L("{{v}} deg", { v: v.toFixed(1) })}
                onChange={setAngle}
              />
              <Slider
                label={L("Rewriting passes")}
                min={0}
                max={14}
                step={1}
                value={passes}
                format={(v) => String(Math.round(v))}
                onChange={(v) => setPasses(Math.round(v))}
              />
              <Slider
                label={L("Wobble")}
                min={0}
                max={0.6}
                step={0.01}
                value={jitter}
                format={(v) => v.toFixed(2)}
                onChange={setJitter}
              />
              <Slider
                label={L("Wobble pattern")}
                min={1}
                max={200}
                step={1}
                value={seed}
                format={(v) => String(Math.round(v))}
                onChange={(v) => setSeed(Math.round(v))}
              />
              <PaletteBar />
              <Text kind="note" as="p">
                {L("The turn angle is how far plus and minus turn the pen, in degrees. Rewriting passes is how many times the rules are applied to the word. Wobble makes each turn larger or smaller at random, by up to the share set: 0.20 means up to 20 per cent. The pattern number picks a different set of random wobbles. When the drawing has no more than 40,000 steps, branches inside more brackets are drawn with thinner lines.")}
              </Text>
            </div>
          </section>

          <Equations system={system} />
        </>}

        output={<>
          <section
            ref={stage}
            data-slot="plot"
            className="h-[min(620px,calc(100vh-12rem))] overflow-hidden"
            style={{ background: palette.back }}
          >
            <Frame draw={draw} className="block h-full w-full" />
          </section>
          <SaveImage stage={stage} name="rewriting" />
          <Readout
            rows={[
              [L("Letters in the final word"), grown.word.length.toLocaleString()],
              [L("Steps drawn"), segs.length.toLocaleString()],
              [L("Passes completed"), L("{{reached}} of {{passes}}", { reached: grown.reached, passes })],
              [L("Deepest nesting of brackets"), String(deepest)],
            ]}
          />
          {grown.capped ? (
            <Text kind="warning" as="p">
              {L("The word grew past 900,000 letters, so the rewriting stopped early. Fewer passes keep the word under this limit.")}
            </Text>
          ) : null}
        </>}
      />
    </div>
  );
}
