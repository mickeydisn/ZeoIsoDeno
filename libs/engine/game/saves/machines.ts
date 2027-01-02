/** What a save keeps of the machines: the fuel burning, the belts, the wear of the grass, the robots. */
import { isBelt } from "../roads/roads.ts";
import { cutUnder } from "../roads/tunnels.ts";
import { isObject, isNum } from "../../core/json.ts";
import { savedCitizen } from "./citizens.ts";
import type { Belt, BeltPiece, GameState } from "../types.ts";

const TILE = /^-?\d+,-?\d+$/;

/** The belts, the wear, and the fuel of the generators of `raw`, put into `state` (absent in an older save). */
export function loadMachines(raw: Record<string, unknown>, state: GameState) {
  const belts: Belt[] = [];
  for (const e of Array.isArray(raw.belts) ? raw.belts : []) {
    if (!isObject(e) || !Array.isArray(e.tiles)) continue;
    // only the tiles that are still belts, and the hidden ones between two of them
    const isKey = (k: unknown): k is string => typeof k === "string" && TILE.test(k);
    const all = e.tiles.filter(isKey), hidden = (Array.isArray(e.under) ? e.under : []).filter(isKey);
    const under = cutUnder({ tiles: all, under: hidden, acc: 0 }, (k) => isBelt(state.paths[k]));
    const tiles = all.filter((k) => under.has(k) || (!hidden.includes(k) && isBelt(state.paths[k])));
    const line = (Array.isArray(e.line) ? e.line : []).filter((x): x is BeltPiece => Array.isArray(x) && typeof x[0] === "string" && isNum(x[1]) && x[1] >= 0 && x[1] < tiles.length);
    const more = { ...(under.size ? { under: [...under] } : {}), ...(typeof e.item === "string" ? { item: e.item } : {}), ...(line.length ? { line } : {}), ...(e.turn === true ? { turn: true } : {}) };
    if (tiles.length) belts.push({ tiles, acc: isNum(e.acc) ? Math.min(1, Math.max(0, e.acc)) : 0, ...more });
  }
  if (Array.isArray(raw.belts)) state.belts = belts;
  if (isObject(raw.wear)) {
    const wear: Record<string, number> = {};
    for (const [k, n] of Object.entries(raw.wear)) if (TILE.test(k) && isNum(n) && n > 0) wear[k] = n;
    state.wear = wear;
  }
  // the robots go on where they were (one whose relay is gone is dropped)
  if (Array.isArray(raw.robots)) {
    const ids = new Set(state.placed.map((p) => p.id));
    state.robots = raw.robots.map((e) => savedCitizen(e, ids)).filter((z) => z !== null);
  }
  for (const e of Array.isArray(raw.placed) ? raw.placed : []) {
    const p = isObject(e) && state.placed.find((q) => q.id === e.id);
    if (p && isNum(e.burn) && e.burn > 0) p.burn = e.burn;
    if (p && isObject(e.arm) && isNum(e.arm.k)) {
      const k = Math.min(1, Math.max(0, e.arm.k));
      p.arm = typeof e.arm.item === "string" ? { k, item: e.arm.item } : { k };
    }
  }
}
