/** Lists of pieces the hands and the crews build up. */
import type { Stack } from "../../types.ts";

/** Adds `list`, `times` over, to what `to` holds: one line for each thing. */
export function addStacks(to: Stack[], list: readonly Stack[], times = 1): void {
  for (const c of list) {
    const k = to.findIndex((x) => x.id === c.id);
    if (k < 0) to.push({ id: c.id, n: c.n * times });
    else to[k] = { id: c.id, n: to[k].n + c.n * times };
  }
}

/** Gives `n` more stacks of a pile to these things, one each in turn. */
export function inTurn(stacks: Record<string, number>, items: readonly string[], n: number): void {
  for (let i = 0; i < n; i++) stacks[items[i % items.length]] = (stacks[items[i % items.length]] ?? 0) + 1;
}
