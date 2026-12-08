import type { JSX, KeyboardEvent, ReactNode, Ref } from "react";
import { Button, Panel, Text } from "@kit/index";
import { cn } from "@/lib/cn";
import { L } from "@/lib/lang";

type Props = {
  count: number;
  step: number;
  onStep: (n: number) => void;
  say: string;
  says?: string[];
  top?: ReactNode;
  /** the explanation buttons that stand under the sentence of the step */
  explain?: ReactNode;
  picture: ReactNode;
  aside?: ReactNode;
  tune?: ReactNode;
  act?: ReactNode;
  acts?: ReactNode[];
  end: ReactNode;
  playing: boolean;
  onToggle: () => void;
  hostRef?: Ref<HTMLElement>;
  stepId?: string;
  /** a picture that is at least as tall as it is wide on a phone, for a scene with a narrow stage */
  tall?: boolean;
  /** the story of a scene with a camera: no card, a thin border round the picture, which is 786 by 360 pixels (131 to 60) from 900 pixels of window and as tall as it is wide narrower; the buttons, the text and the explanations stand right under it. the numbers are those of `scenes/stage/field.ts` */
  field?: boolean;
};

/** the elements that use the arrow keys themselves, so the story leaves the keys to them */
const FIELDS = 'input, textarea, select, [role="slider"]';

/**
 * a story read one step at a time: a line above the picture, the picture, the sentence of the
 * step, the one action of the step, and the buttons that move between steps. the slots keep
 * their heights from step to step, so the buttons stay where they are: the sentences of every
 * step (`says`) stand hidden in the same place as the shown one, so the slot is as tall as the
 * longest of them at any width. the actions of every step (`acts`) stand hidden and inert in the
 * place of the action in the same way, so that place is as tall as the tallest action. the
 * buttons of the last step stand hidden behind the row from the small breakpoint up, so there the
 * row is as tall on every step as on the last; on a phone the row wraps on every step and keeps
 * its own height.
 */
export function Story({
  count,
  step,
  onStep,
  say,
  says = [],
  top,
  explain,
  picture,
  aside,
  tune,
  act,
  acts = [],
  end,
  playing,
  onToggle,
  hostRef,
  stepId,
  tall = false,
  field = false,
}: Props): JSX.Element {
  const last = step >= count - 1;
  const toggle = playing ? L("Stop the picture") : L("Move the picture");
  const counted = L("Step {{n}} of {{m}}", { n: step + 1, m: count });

  const onKeys = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    if (event.target instanceof Element && event.target.matches(FIELDS)) return;
    event.preventDefault();
    onStep(event.key === "ArrowRight" ? Math.min(step + 1, count - 1) : Math.max(step - 1, 0));
  };

  // a scene with a camera: no card around the story, one thin border round the picture, and the buttons, the step text and the
  // explanations standing right under it at the small sizes of the kit, with no room kept for the longest text or the tallest action
  if (field) {
    return (
      <section
        data-slot="story"
        data-step={stepId}
        aria-label={L("The story of this page")}
        ref={hostRef}
        onKeyDown={onKeys}
        className="w-full min-[900px]:max-w-[786px]"
      >
        <Text kind="caption" as="div" data-slot="story-top" className="min-h-[1.25rem]">
          {top}
        </Text>
        <div
          data-slot="story-picture"
          className="relative isolate mt-2 overflow-hidden rounded-lg border border-border max-[899px]:aspect-square min-[900px]:aspect-[131/60]"
        >
          <div data-slot="plot" className="h-full overflow-hidden rounded-[inherit]">
            {picture}
          </div>
          {aside ? (
            <div data-slot="story-aside" className="absolute top-2 right-2">
              <Panel>{aside}</Panel>
            </div>
          ) : null}
        </div>
        <div data-slot="story-nav" className="mt-2 flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => onStep(step - 1)} disabled={step === 0}>
            {L("Back")}
          </Button>
          <Button variant="outline" size="sm" onClick={onToggle}>
            {toggle}
          </Button>
          {last ? (
            <>
              <Button variant="outline" size="sm" onClick={() => onStep(0)}>
                {L("Start the story again")}
              </Button>
              {end}
            </>
          ) : (
            <Button size="sm" data-story="next" onClick={() => onStep(step + 1)}>
              {L("Next step")}
            </Button>
          )}
          <Text kind="counter" as="span" data-slot="story-count">
            {counted}
          </Text>
        </div>
        {act ? (
          <div data-slot="story-act" className="mt-2 w-full">
            {act}
          </div>
        ) : null}
        {tune ? (
          <div data-slot="story-tune" className="mt-2">
            {tune}
          </div>
        ) : null}
        <Text kind="verdict" as="p" data-slot="story-say" aria-live="polite" className="mt-2">
          {say}
        </Text>
        {explain}
      </section>
    );
  }

  return (
    <Panel>
      <section
        data-slot="story"
        data-step={stepId}
        aria-label={L("The story of this page")}
        ref={hostRef}
        onKeyDown={onKeys}
      >
        <Text kind="caption" as="div" data-slot="story-top" className="min-h-[1.75rem]">
          {top}
        </Text>
        <div
          data-slot="story-picture"
          className={cn(
            "relative mt-2 h-[min(460px,calc(100vh-18rem))] min-h-[260px]",
            tall && "max-[599px]:aspect-square max-[599px]:h-auto max-[599px]:min-h-0",
          )}
        >
          <div data-slot="plot" className="h-full overflow-hidden">
            {picture}
          </div>
          {aside ? (
            <div data-slot="story-aside" className="absolute top-2 right-2">
              <Panel>{aside}</Panel>
            </div>
          ) : null}
        </div>
        <div data-slot="story-text" className="mt-3 grid">
          {says.map((text, i) => (
            <Text key={i} kind="intro" as="p" data-slot="story-room" aria-hidden="true" className="invisible col-start-1 row-start-1">
              {text}
            </Text>
          ))}
          <Text kind="intro" as="p" data-slot="story-say" aria-live="polite" className="col-start-1 row-start-1 min-h-[3.4em]">
            {say}
          </Text>
        </div>
        {explain}
        {tune ? (
          <div data-slot="story-tune" className="mt-2">
            {tune}
          </div>
        ) : null}
        <div className="mt-2 grid">
          <div data-slot="story-act" className="col-start-1 row-start-1 min-h-[2.75rem]">
            {act}
          </div>
          {acts.map((each, i) => (
            <div key={i} data-slot="story-act-room" aria-hidden="true" inert className="invisible col-start-1 row-start-1">
              {each}
            </div>
          ))}
        </div>
        <div className="mt-2 grid">
          <div data-slot="story-nav" className="col-start-1 row-start-1 flex flex-wrap items-center gap-2 self-start">
            <Button variant="outline" onClick={() => onStep(step - 1)} disabled={step === 0}>
              {L("Back")}
            </Button>
            <Button variant="outline" onClick={onToggle}>
              {toggle}
            </Button>
            {last ? (
              <>
                <Button variant="outline" onClick={() => onStep(0)}>
                  {L("Start the story again")}
                </Button>
                {end}
              </>
            ) : (
              <Button data-story="next" onClick={() => onStep(step + 1)}>{L("Next step")}</Button>
            )}
            <Text kind="note" as="span" data-slot="story-count">
              {counted}
            </Text>
          </div>
          <div data-slot="story-nav-room" aria-hidden="true" className="invisible col-start-1 row-start-1 hidden flex-wrap items-center gap-2 sm:flex">
            {[L("Back"), toggle, L("Start the story again"), L("Go to the experiment"), L("Next page")].map((name) => (
              <Button key={name} variant="outline" tabIndex={-1}>
                {name}
              </Button>
            ))}
            <Text kind="note" as="span">
              {L("Step {{n}} of {{m}}", { n: count, m: count })}
            </Text>
          </div>
        </div>
      </section>
    </Panel>
  );
}
