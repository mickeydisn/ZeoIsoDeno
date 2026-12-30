/** The depots: deposits and takes of the items of a building (moved from state.ts). */

import { inCapOf } from "../goods/workshopStock.ts";
import { ageWhy, roomFor as storeRoom, takes } from "../goods/stacks.ts";
import { intakeOf } from "../work/tableWork.ts";
import { growDeposit } from "../growing/growing.ts";
import type { Ctx } from "../ctx.ts";
import { add, count, remove, room } from "../goods/inventory.ts";
import { reachTo } from "../roads/graph.ts";
import { buildOf, itemOf, nameOf } from "../rules/lookup.ts";
import { amountOf, depotRoom } from "../goods/piles.ts";
import { finite, placedOf, Refusal } from "../common.ts";
import { padRoom } from "../goals/ending.ts";

// ---------- depot ----------

/** A reserve or a workshop built and near enough: what the hands can deposit in and take from. */
function depotOf(c: Ctx, id: number) {
  const p = placedOf(c.s, id);
  const def = p && buildOf(c.rules, p.build);
  if (!p || !def || !p.built || (def.role !== "depot" && def.role !== "workshop" && def.role !== "school" && def.role !== "launchpad" && !def.power?.fuel && !def.grows)) throw new Refusal("no_depot");
  if (c.s.player && reachTo(p, c.s.player) > c.rules.settings.tableReach) throw new Refusal("far", { n: c.rules.settings.tableReach });
  return { p, def };
}

export function deposit(c: Ctx, id: number, item: string, n: number) {
  const { s, rules } = c;
  const { p, def } = depotOf(c, id);
  if (!itemOf(rules, item) || !finite(n) || n <= 0) throw new Refusal("unknown");
  const have = count(s.inventory, item);
  if (have <= 0) throw new Refusal("not_enough", { item: nameOf(rules, item), need: Math.floor(n), have });
  if (def.grows) {
    const put = growDeposit(c, p, item, n, have);
    if (put > 0) {
      s.inventory = remove(s.inventory, item, put)!;
      c.events.push({ type: "deposited", id, item, n: put });
      return;
    }
    if (def.role !== "depot") throw new Refusal("not_input", { build: def.name, item: nameOf(rules, item) });
  }
  // a generator takes its fuel
  // a workshop takes only its inputs, up to its input stock; a school takes the vials, up to its stock of each colour;
  // a reserve takes anything, up to its capacity
  let space: number;
  if (def.workshop) {
    const w = intakeOf(rules, p)!;
    if (!w.in.some((x) => x.id === item)) throw new Refusal("not_input", { build: def.name, item: nameOf(rules, item) });
    space = Math.max(0, inCapOf(c.s, rules, p, item, w) - (p.input.find((x) => x.id === item)?.n ?? 0));
  } else if (def.school) {
    if (!rules.unlocks.some((u) => u.cost.some((st) => st.id === item))) throw new Refusal("not_input", { build: def.name, item: nameOf(rules, item) });
    space = Math.max(0, def.school.inCap - amountOf(p.input, item));
  } else if (def.power?.fuel) {
    if (def.power.fuel.item !== item) throw new Refusal("not_input", { build: def.name, item: nameOf(rules, item) });
    space = Math.max(0, rules.settings.fuelCap - amountOf(p.input, item));
  } else if (def.role === "launchpad") space = padRoom(rules, p, item);
  else if (def.role === "depot") {
    const aged = ageWhy(rules, [p], item);
    if (aged) throw new Refusal(aged.code, aged.vars);
    if (!takes(rules, p, item)) throw new Refusal("not_input", { build: def.name, item: nameOf(rules, item) });
    space = storeRoom(rules, p, item);
  } else space = depotRoom(p, def);
  const put = Math.min(Math.floor(n), have, space);
  if (put <= 0) throw new Refusal("depot_full", { build: def.name });
  s.inventory = remove(s.inventory, item, put)!;
  const list = def.workshop || def.school || def.power?.fuel ? p.input : p.store;
  const slot = list.find((x) => x.id === item);
  if (slot) slot.n += put;
  else list.push({ id: item, n: put });
  c.events.push({ type: "deposited", id, item, n: put });
}

export function take(c: Ctx, id: number, item: string, n: number) {
  const { s, rules } = c;
  const { p, def } = depotOf(c, id);
  if (!itemOf(rules, item) || !finite(n) || n <= 0) throw new Refusal("unknown");
  const taking = def.school || def.power?.fuel ? p.input : p.store; // a school gives its vials back, a generator its fuel
  const slot = taking.find((x) => x.id === item);
  if (!slot || slot.n <= 0) throw new Refusal("depot_empty", { item: nameOf(rules, item) });
  const got = Math.min(Math.floor(n), slot.n, room(s.inventory, rules.items, item));
  if (got <= 0) throw new Refusal("bag_full");
  s.inventory = add(s.inventory, rules.items, item, got).inv;
  slot.n -= got;
  if (slot.n <= 0) {
    if (def.school || def.power?.fuel) p.input = p.input.filter((x) => x !== slot);
    else p.store = p.store.filter((x) => x !== slot);
  }
  c.events.push({ type: "taken", id, item, n: got });
  c.events.push({ type: "gain", item, n: got });
}
