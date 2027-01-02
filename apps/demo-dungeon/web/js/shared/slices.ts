/** A long work of the page done a little at each picture, so that nothing stands still meanwhile: each `next` is one small piece of it. */
export interface Sliced {
  readonly done: boolean;
  stop(): void;
}
/** Ms of work at each picture; a piece begun is ended. */
const SLICE = 6;
export function bySlices(work: Iterator<unknown>): Sliced {
  let frame = 0;
  const own = { done: false, stop: () => cancelAnimationFrame(frame) };
  const go = () => {
    const end = performance.now() + SLICE;
    do own.done = !!work.next().done; while (!own.done && performance.now() < end);
    if (!own.done) frame = requestAnimationFrame(go);
  };
  frame = requestAnimationFrame(go);
  return own;
}
