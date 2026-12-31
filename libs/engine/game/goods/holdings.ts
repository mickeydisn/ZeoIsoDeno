/** Where the pieces of the game are: held by a building, or on the move. */
import type { Citizen, GameState, Stack } from "../types.ts";

type Put = (item: string, n: number) => void;
const each = (put: Put, list?: readonly Stack[]) => list?.forEach((x) => put(x.id, x.n));

/** Carried by people, robots, trains, belts, arms, trade trips and docks, and the bags of the player and of the mayor. */
export function eachMoving(s: GameState, put: Put): void {
  const carriers: readonly Citizen[] = s.robots ? [...s.citizens, ...s.robots] : s.citizens;
  for (const z of carriers) if (z.carry) put(z.carry.id, z.carry.n);
  for (const t of s.mono?.trains ?? []) each(put, t.cargo);
  for (const v of Object.values(s.neighbours ?? {})) each(put, v.dock);
  for (const b of s.belts ?? []) for (const [item] of b.line ?? []) put(item, 1);
  for (const p of s.placed) {
    if (p.arm?.item) put(p.arm.item, 1);
    for (const r of p.trade ?? []) for (const t of r.trips ?? []) each(put, t.load);
  }
  each(put, s.inventory.slots);
  each(put, s.mayor?.self?.bag.slots);
}

/** In the buildings: reserves, inputs, outputs, heaps, and what was brought to sites and orders. */
export function eachStored(s: GameState, put: Put): void {
  for (const p of s.placed) each(put, p.store), each(put, p.input), each(put, p.by), each(put, p.grow?.order?.got), each(put, p.rise?.got);
}
