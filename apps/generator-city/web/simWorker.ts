/// <reference lib="webworker" />
/**
 * Runs simulations off the main thread (bundled on request like main.ts).
 * worker.ts is the map block worker of the nav map.
 *   in:  { id, inputs: SimInput[] }
 *   out: { id, results: SimResult[] } | { id, error }
 */
import { runSimulation, type SimInput } from "../../../libs/engine/generator/city/sim/run.ts";

self.onmessage = (ev: MessageEvent<{ id: number; inputs: SimInput[] }>) => {
  const { id, inputs } = ev.data;
  try {
    postMessage({ id, results: inputs.map(runSimulation) });
  } catch (e) {
    postMessage({ id, error: (e as Error).stack ?? String(e) });
  }
};
