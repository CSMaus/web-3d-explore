/** a value worked out the first time it is asked for, and not before; `ready` says whether that has happened */
export type Lazy<T> = { (): T; ready: boolean };

export function lazyOf<T>(make: () => T): Lazy<T> {
  let value: T;
  const get = (() => {
    if (!get.ready) {
      value = make();
      get.ready = true;
    }
    return value;
  }) as Lazy<T>;
  get.ready = false;
  return get;
}

/**
 * works out the data of a step and of the step after it, each once: on opening the page that is the first step and
 * the second; on reaching a step it is the one after it, one step ahead of the reader. `done` holds the steps
 * already prepared and is the caller's, so one page keeps one
 */
export function prepareAhead(steps: { needs?: Lazy<unknown>[] }[], step: number, done: Set<number>): void {
  for (const k of [step, step + 1]) {
    if (k < 0 || k >= steps.length || done.has(k)) continue;
    done.add(k);
    for (const need of steps[k].needs ?? []) need();
  }
}
