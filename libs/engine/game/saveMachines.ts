/** What a save keeps of the machines: the fuel burning, the belts, the wear of the grass, the robots. */
import { isObject } from "../core/json.ts";
import type { Belt, GameState } from "./types.ts";

const TILE = /^-?\d+,-?\d+$/;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** The belts, the wear, and the fuel of the generators of `raw`, put into `state` (absent in an older save). */
export function loadMachines(raw: Record<string, unknown>, state: GameState) {
  const belts: Belt[] = [];
  for (const e of Array.isArray(raw.belts) ? raw.belts : []) {
    if (!isObject(e) || !Array.isArray(e.tiles)) continue;
    // only the tiles that are still belts
    const tiles = e.tiles.filter((k): k is string => typeof k === "string" && TILE.test(k) && state.paths[k] === "belt");
    if (tiles.length) belts.push({ tiles, acc: isNum(e.acc) ? Math.min(1, Math.max(0, e.acc)) : 0 });
  }
  if (belts.length) state.belts = belts;
  if (isObject(raw.wear)) {
    const wear: Record<string, number> = {};
    for (const [k, n] of Object.entries(raw.wear)) if (TILE.test(k) && isNum(n) && n > 0) wear[k] = n;
    if (Object.keys(wear).length) state.wear = wear;
  }
  // the robots come back by themselves at the next step: what one carried returns where it was loaded
  for (const e of Array.isArray(raw.robots) ? raw.robots : []) {
    const from = isObject(e) && state.placed.find((q) => q.id === e.from);
    if (!from || !isObject(e) || !isObject(e.carry) || typeof e.carry.id !== "string" || !isNum(e.carry.n) || e.carry.n <= 0) continue;
    const id = e.carry.id, slot = from.store.find((x) => x.id === id);
    if (slot) slot.n += Math.floor(e.carry.n);
    else from.store.push({ id, n: Math.floor(e.carry.n) });
  }
  for (const e of Array.isArray(raw.placed) ? raw.placed : []) {
    const p = isObject(e) && state.placed.find((q) => q.id === e.id);
    if (p && isNum(e.burn) && e.burn > 0) p.burn = e.burn;
  }
}
