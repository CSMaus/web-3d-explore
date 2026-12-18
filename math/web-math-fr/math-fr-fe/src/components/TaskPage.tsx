import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import type { AnyRouter } from "@tanstack/react-router";
import type { JSX, ReactNode } from "react";
import { Button, Text, Heading, Panel, Verdict as KitVerdict } from "@kit/index";
import { L } from "@/lib/lang";
import { nextPage } from "@/lib/sequence";

const LAB = "lab";
const REDUCED = "(prefers-reduced-motion: reduce)";

/**
 * the shape every play page in an applied topic has, in the same places every
 * time: what goes in on the left, then run, then what came out beside the
 * picture. a reader learns where to look once.
 *
 * `result` comes first in the right column and is the visible outcome of the
 * job, in words a person can check against the picture. the measured numbers
 * follow it, never lead it. `lead`, when given, is one sentence under the question saying where
 * the page leads.
 */
type Props = {
  title: string;
  job: string;
  lead?: string;
  /** the line above the question saying where the page stands in its topic */
  where?: string;
  input: ReactNode;
  run: ReactNode;
  picture: ReactNode;
  result: ReactNode;
  more?: ReactNode;
  below?: ReactNode;
  story?: ReactNode;
};

/**
 * the two columns of a play page: what goes in on the left, the picture and what came out on the
 * right, held in view on a wide screen. on a narrow screen the picture comes first (styles.css,
 * task-in and task-out). every play page lays itself out with this, through TaskPage or directly.
 */
export function PlayColumns({ input, output }: { input: ReactNode; output: ReactNode }) {
  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
      {/* min-w-0 on both columns: a long row inside never widens the column past the screen */}
      <div data-slot="task-in" className="min-w-0 space-y-4">
        {input}
      </div>
      <div data-slot="task-out" className="min-w-0 space-y-3 lg:sticky lg:top-24 lg:self-start">
        {output}
      </div>
    </div>
  );
}

export function ToLab(): JSX.Element {
  const go = () => {
    const lab = document.getElementById(LAB);
    if (!lab) return;
    const reduced = window.matchMedia?.(REDUCED)?.matches ?? false;
    if (typeof lab.scrollIntoView === "function") {
      lab.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    }
    lab.focus({ preventScroll: true });
  };
  return (
    <Button variant="outline" onClick={go}>
      {L("Go to the experiment")}
    </Button>
  );
}

function NextLink(): JSX.Element | null {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const next = nextPage(path);
  if (!next) return null;
  return (
    <span data-slot="story-next">
      <Button variant="outline" asChild>
        <Link to={next.to}>{L("Next page")}</Link>
      </Button>
    </span>
  );
}

/** the link to the next page of the topic, at the end of a story; nothing after a topic's last page or outside a router */
export function ToNext(): JSX.Element | null {
  const router: AnyRouter | undefined = useRouter({ warn: false });
  return router ? <NextLink /> : null;
}

/**
 * the head of a play page: the title, the line saying where the page stands, the question, the lead, and the story with the heading of the
 * experiment under it. TaskPage opens with it, and so does a page whose experiment has a layout of its own
 */
export function PageTop({ title, job, lead, where, story }: Pick<Props, "title" | "job" | "lead" | "where" | "story">) {
  return (
    <>
      <Heading className="mt-4">{title}</Heading>
      {where ? (
        <Text kind="note" as="p" data-slot="task-where" className="mt-2 max-w-2xl">
          {where}
        </Text>
      ) : null}
      <Text kind="body" as="p" data-slot="task-job" className={`${where ? "mt-1" : "mt-2"} max-w-2xl`}>{job}</Text>
      {lead ? (
        <Text kind="note" as="p" data-slot="task-lead" className="mt-1 max-w-2xl">
          {lead}
        </Text>
      ) : null}
      {story ? (
        <>
          <div className="mt-4">{story}</div>
          <Heading level={2} id={LAB} tabIndex={-1} className="mt-10 scroll-mt-24">
            {L("The experiment")}
          </Heading>
        </>
      ) : null}
    </>
  );
}

export function TaskPage({ title, job, lead, where, input, run, picture, result, more, below, story }: Props) {
  return (
    <>
      <PageTop title={title} job={job} lead={lead} where={where} story={story} />

      <PlayColumns
        input={
          <>
            <Panel label={L("WHAT GOES IN")}>{input}</Panel>
            <Panel label={L("RUN")} tone="primary">{run}</Panel>
            {more}
          </>
        }
        output={
          <>
            {picture}
            <Panel label={L("WHAT CAME OUT")}>{result}</Panel>
            {below}
          </>
        }
      />
    </>
  );
}

/** the first line of a result: the outcome in one sentence, large enough to read across the room. */
export function Verdict({ children, good }: { children: ReactNode; good?: boolean }) {
  return <KitVerdict good={good}>{children}</KitVerdict>;
}
