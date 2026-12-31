/** The games of the trial, made on the real rules: the first minutes, a village of age 3, a large one. */
import { add } from "@iso-engine/game/goods/inventory.ts";
import { cellsAt, modelOf } from "@iso-engine/generator/voxelBuilding/placeable/buildingModel.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import { finishSites, welcome } from "../../../libs/web/gameUi/games/freePlay.ts";
import { ageOf } from "../../../libs/web/gameUi/research/window/researchTree.ts";
import type { GameSession } from "../../../libs/web/gameUi/games/session.ts";

export type TrialState = "debut" | "village" | "ville";

function give(session: GameSession, rules: Rules, items: [string, number][]): void {
  let inv = session.state.inventory;
  for (const [id, n] of items) if (rules.items.some((i) => i.id === id)) inv = add(inv, rules.items, id, n).inv;
  session.state = { ...session.state, inventory: inv };
}

/** Lays one building of the rules round (x, y), whatever it costs. */
export function lay(session: GameSession, id: string, x: number, y: number): boolean {
  const def = session.rules.builds.find((b) => b.id === id), model = def && modelOf(def, 0, session.state.age);
  if (!def || !model) return false;
  const before = session.state.placed.length, kept = session.state.inventory;
  session.state = { ...session.state, inventory: { ...kept, size: 200 } };
  give(session, session.rules, def.cost.map((c) => [c.id, c.n]));
  const cells = cellsAt(model, { x, z: y });
  session.dispatch({ type: "place", build: id, x: cells[0].x, y: cells[0].y, r: 0, cells });
  session.state = { ...session.state, inventory: kept };
  return session.state.placed.length > before;
}

const FIRST: [string, number, number][] = [["campfire", 0, 0], ["hut", 4, -3], ["hut", 4, 1], ["hut", 4, 5], ["woodpile", -3, 2], ["gatherer", 0, 6], ["stonepicker", -5, 6], ["fibrepicker", 6, 9]];
const MORE: [string, number, number][] = [["relay", 0, -6], ["carpenter", 9, -4], ["ropewalk", 9, 2], ["stonecutter", 9, 7], ["granary", -4, -8], ["claypit", -1, 11]];

export function prepare(session: GameSession, which: TrialState): string[] {
  const { rules } = session, missed: string[] = [];
  if (which === "debut") {
    give(session, rules, [["wood", 6], ["stone", 3]]);
    return missed;
  }
  const age = which === "village" ? 3 : 5;
  session.state = { ...session.state, age, unlocks: rules.unlocks.filter((u) => ageOf(rules, u) < age).map((u) => u.id), inventory: { ...session.state.inventory, size: 30 } };
  for (const [id, x, y] of [...FIRST, ...MORE]) if (!lay(session, id, x, y)) missed.push(id);
  for (let i = 0; i < 600 && session.state.placed.some((p) => !p.built); i++) finishSites(session);
  welcome(session, which === "village" ? 9 : 24);
  session.dispatch({ type: "path", on: true, kind: "earth", tiles: Array.from({ length: 14 }, (_, i) => ({ x: 2, y: i - 5 })) });
  give(session, rules, [["wood", 46], ["stone", 23], ["fibre", 18], ["plank", 12], ["rope", 7], ["cutstone", 9], ["clay", 14], ["brick", 5], ["iron_ore", 11]]);
  session.state = { ...session.state, tools: rules.items.filter((i) => i.tool).slice(0, 2).map((i) => i.id) };
  for (let i = 0; i < 40; i++) session.dispatch({ type: "tick", dt: 1 });
  return missed;
}
