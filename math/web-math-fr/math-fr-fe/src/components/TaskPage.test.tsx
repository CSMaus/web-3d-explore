import { RouterProvider, createMemoryHistory, createRootRoute, createRouter } from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TaskPage, ToLab, ToNext } from "@/components/TaskPage";
import { routeTree } from "@/routeTree.gen";
import { STEPS as DICE } from "@/storylines/probability/dice";
import { STEPS as RUIN } from "@/storylines/probability/ruin";

const JOB = "How often do two dice add up to seven?";
const LEAD = "The page ends with the share of each sum.";

function show(story?: ReactNode, lead?: string) {
  render(
    <TaskPage
      title="Two dice"
      job={JOB}
      lead={lead}
      story={story}
      input={<p>Number of throws</p>}
      run={<button type="button">Run</button>}
      picture={<canvas />}
      result={<p>Nothing thrown yet.</p>}
    />,
  );
}

const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`) as HTMLElement | null;
const follows = (first: Node, second: Node) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("The task page", () => {
  it("has no experiment heading without a story, and names its question", () => {
    show();
    expect(document.getElementById("lab")).toBeNull();
    expect(slot("task-job")?.textContent).toBe(JOB);
    expect(slot("task-job")?.tagName).toBe("P");
    expect(screen.getByText("WHAT GOES IN")).toBeTruthy();
  });

  it("puts the story between the question and the experiment heading, above the panels", () => {
    show(<div data-testid="tale">A story of three steps.</div>);
    const job = slot("task-job") as HTMLElement;
    const tale = screen.getByTestId("tale");
    const lab = document.getElementById("lab") as HTMLElement;
    const panel = screen.getByText("WHAT GOES IN");
    expect(job.textContent).toBe(JOB);
    expect(lab.tagName).toBe("H2");
    expect(lab.textContent).toBe("The experiment");
    expect(follows(job, tale)).toBe(true);
    expect(follows(tale, lab)).toBe(true);
    expect(follows(lab, panel)).toBe(true);
  });

  it("keeps the experiment heading reachable by a script and out of the tab order", () => {
    show(<div>A story.</div>);
    expect(document.getElementById("lab")?.getAttribute("tabindex")).toBe("-1");
  });

  it("says where the page leads under the question when a lead is given", () => {
    show(<div data-testid="tale">A story.</div>, LEAD);
    const job = slot("task-job") as HTMLElement;
    const lead = slot("task-lead") as HTMLElement;
    expect(lead.textContent).toBe(LEAD);
    expect(lead.tagName).toBe("P");
    expect(lead.getAttribute("data-text")).toBe("note");
    expect(job.nextElementSibling).toBe(lead);
    expect(follows(lead, screen.getByTestId("tale"))).toBe(true);
  });

  it("has no lead when none is given", () => {
    show(<div>A story.</div>);
    expect(slot("task-lead")).toBeNull();
  });
});

async function pageAt(path: string) {
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [path] }), defaultPendingMs: 0 });
  await router.load();
  return render(<RouterProvider router={router as never} />);
}

async function nextAt(path: string) {
  const root = createRootRoute({ component: ToNext });
  const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: [path] }) });
  await router.load();
  return render(<RouterProvider router={router as never} />);
}

async function storyEnd(path: string, count: number) {
  const view = await pageAt(path);
  await waitFor(() => expect(document.querySelector('[data-slot="story"]')).toBeTruthy());
  const story = document.querySelector('[data-slot="story"]') as HTMLElement;
  expect(story.querySelector('[data-slot="story-next"]')).toBeNull();
  for (let i = 1; i < count; i += 1) fireEvent.click(within(story).getByRole("button", { name: "Next step" }));
  expect(within(story).getByRole("button", { name: "Go to the experiment" })).toBeTruthy();
  return { view, story };
}

describe("The link to the next page", () => {
  it("stands beside the button to the experiment on the last step of a story", async () => {
    const { view, story } = await storyEnd("/topics/probability/play/dice", DICE.length);
    const next = within(story).getByRole("link", { name: "Next page" });
    expect(next.getAttribute("href")).toBe("/topics/probability/play/birthdays");
    expect(next.getAttribute("data-slot")).toBe("button");
    const holder = next.closest('[data-slot="story-next"]') as HTMLElement;
    const nav = story.querySelector('[data-slot="story-nav"]') as HTMLElement;
    expect(holder.parentElement).toBe(nav);
    expect(within(nav).getByRole("button", { name: "Go to the experiment" }).nextElementSibling).toBe(holder);
    view.unmount();
  });

  it("is not there on the last page of a topic", async () => {
    const { view, story } = await storyEnd("/topics/probability/play/ruin", RUIN.length);
    expect(story.querySelector('[data-slot="story-next"]')).toBeNull();
    expect(within(story).queryByRole("link", { name: "Next page" })).toBeNull();
    view.unmount();
  });

  it("leads from each page to the next one of its topic, and from nowhere else", async () => {
    const a = await nextAt("/topics/probability/play/walks");
    expect(screen.getByRole("link", { name: "Next page" }).getAttribute("href")).toBe("/topics/probability/play/ruin");
    a.unmount();
    const b = await nextAt("/topics/probability/play/ruin");
    expect(screen.queryByRole("link")).toBeNull();
    b.unmount();
    const c = await nextAt("/topics/probability/play");
    expect(screen.queryByRole("link")).toBeNull();
    c.unmount();
  });

  it("shows nothing outside a router", () => {
    const { container } = render(<ToNext />);
    expect(container.childNodes.length).toBe(0);
  });
});

describe("The button to the experiment", () => {
  const press = () => fireEvent.click(screen.getByRole("button", { name: "Go to the experiment" }));

  it("moves the focus to the experiment heading where the page cannot scroll", () => {
    show(<ToLab />);
    const lab = document.getElementById("lab") as HTMLElement;
    Object.defineProperty(lab, "scrollIntoView", { value: undefined, configurable: true });
    expect(() => press()).not.toThrow();
    expect(document.activeElement).toBe(lab);
  });

  it("scrolls the heading to the top smoothly, then moves the focus to it", () => {
    show(<ToLab />);
    const lab = document.getElementById("lab") as HTMLElement;
    const scroll = vi.fn();
    Object.defineProperty(lab, "scrollIntoView", { value: scroll, configurable: true });
    press();
    expect(scroll).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
    expect(document.activeElement).toBe(lab);
  });

  it("scrolls at once for a reader who asked for less motion", () => {
    vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({ matches: true, media: query }) as MediaQueryList);
    show(<ToLab />);
    const lab = document.getElementById("lab") as HTMLElement;
    const scroll = vi.fn();
    Object.defineProperty(lab, "scrollIntoView", { value: scroll, configurable: true });
    press();
    expect(scroll).toHaveBeenCalledWith({ behavior: "auto", block: "start" });
  });

  it("does nothing on a page that has no experiment heading", () => {
    render(<ToLab />);
    expect(() => press()).not.toThrow();
  });
});
