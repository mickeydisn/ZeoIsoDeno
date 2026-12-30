/**
 * What a click on a square or a button of a building's window means (the windows are drawn by machine.ts): the crew,
 * the settings, what a reserve takes, what goes in and out. Shared by the bag of the 3D game and the dialog of the
 * iso game. Pure: it reads the state and calls `on`.
 */
import { chosenItems } from "@iso-engine/game/goods/stacks.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import type { BuildConfSet, GameState, Rules } from "@iso-engine/game/types.ts";
import { clickAmount } from "../windows/bagLogic.ts";
import { nextKeep } from "../windows/machine.ts";

export interface BuildingHandlers {
  take(id: number, item: string, n: number): void;
  deposit(id: number, item: string, n: number): void;
  set(id: number, set: BuildConfSet): void;
}

/** `d`: the data of the button clicked. `all`: with Shift. `right`: a right click. True when it was for the building `id`. */
export function buildingClick(s: GameState, rules: Rules, id: number, d: DOMStringMap, all: boolean, right: boolean, on: BuildingHandlers): boolean {
  const p = s.placed.find((q) => q.id === id);
  if (!p) return false;
  const stored = (item: string) => p.store.find((x) => x.id === item)?.n ?? 0;
  if (d.crew) on.set(id, { crew: Number(d.crew) });
  else if (d.beds) on.set(id, { beds: Number(d.beds) });
  else if (d.filter !== undefined) on.set(id, { only: d.filter ? [d.filter] : null });
  else if (d.set) {
    const [what, n] = d.set.split(":");
    on.set(id, what === "off" ? { off: n === "1" } : what === "priority" ? { priority: Number(n) as 0 | 1 | 2 } : what === "flow" ? { flow: n === "in" || n === "out" ? n : null } : { stopAt: Number(n) || null });
  } else if (d.all) on.set(id, { only: null, keep: null });
  else if (d.accept) {
    if (right) on.set(id, { keep: Object.fromEntries(Object.entries({ ...p.conf?.keep, [d.accept]: nextKeep(Number(d.keep)) }).filter(([, n]) => n > 0)) });
    else {
      // the first click on "everything" keeps this item alone; the next ones add and take away
      const only = chosenItems(p), item = d.accept, next = !only ? [item] : only.includes(item) ? only.filter((x) => x !== item) : [...only, item];
      on.set(id, { only: next.length ? next : null });
    }
  } else if (d.pour) on.deposit(id, d.pour, count(s.inventory, d.pour));
  else if (d.empty) on.take(id, d.empty, stored(d.empty));
  else if (d.take) on.take(id, d.take, clickAmount(rules, d.take, stored(d.take), all));
  else if (d.deposit) on.deposit(id, d.deposit, clickAmount(rules, d.deposit, count(s.inventory, d.deposit), all));
  else return false;
  return true;
}
