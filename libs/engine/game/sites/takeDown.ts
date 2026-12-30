/**
 * Taking a building down: what comes back, where it goes, and the one reason why it cannot be done now. The action
 * `dismantle` and the button of the windows ask the same function, so the button never lies. Pure.
 *
 * What comes back (the pieces paid, the goods inside, those of the parts of a growing building, of its order and of
 * the batch that runs) goes to the bag, then to the reserves: a building is never stuck because it holds too much.
 */
import { scaleCost } from "../day/difficulty.ts";
import { reachTo } from "../roads/graph.ts";
import { growSpent } from "../growing/growing.ts";
import { lodgedAt } from "../people/homes.ts";
import { add } from "../goods/inventory.ts";
import { buildOf, nameOf } from "../rules/lookup.ts";
import { roomFor } from "../goods/stacks.ts";
import type { GameState, Placed, Rules, Stack } from "../types.ts";
import { growsOf } from "../growing/lookup.ts";

/** The building and the parts that go with it. */
export const withParts = (s: GameState, p: Placed): Placed[] => [p, ...s.placed.filter((q) => q.part?.of === p.id)];

/** Everything that comes back, item by item. */
export function refundOf(s: GameState, rules: Rules, p: Placed): Stack[] {
  const def = buildOf(rules, p.build)!;
  // a monument in stages gives back only the stages already paid
  const paid = def.stages?.length && p.stage !== undefined ? def.stages.slice(0, p.stage).flatMap((x) => x.cost) : def.cost;
  // (a ghost gives back only the pieces that were brought)
  const back = scaleCost(paid, p.costFactor).map((st) => ({ id: st.id, n: st.n - (p.due?.find((x) => x.id === st.id)?.n ?? 0) }));
  const all = [...p.gift?.site ? [] : back, ...growSpent(rules, p)];
  for (const q of withParts(s, p)) {
    all.push(...q.store, ...q.input, ...q.by ?? [], ...q.rise?.got ?? []);
    const w = q.cycle === undefined ? undefined : buildOf(rules, q.build)?.workshop;
    if (w) all.push(...w.in);
  }
  const out: Stack[] = [];
  for (const st of all) {
    if (st.n <= 0) continue;
    const slot = out.find((x) => x.id === st.id);
    if (slot) slot.n += st.n;
    else out.push({ ...st });
  }
  return out;
}

/** Where the refund goes: the bag, then the reserves that stay. `left`: the first thing that fits nowhere, `lost`: all of them. */
export function stow(s: GameState, rules: Rules, p: Placed): { inventory: GameState["inventory"]; stores: { id: number; store: Stack[] }[]; left: Stack | null; lost: Stack[] } {
  return stowList(s, rules, refundOf(s, rules, p), new Set(withParts(s, p)));
}

/** `list` into the bag, then into the reserves but those of `gone`, in the order `by` if given. Nothing is changed here. */
export function stowList(s: GameState, rules: Rules, list: Stack[], gone: Set<Placed>, by?: (a: Placed, b: Placed) => number): { inventory: GameState["inventory"]; stores: { id: number; store: Stack[] }[]; left: Stack | null; lost: Stack[] } {
  const found = s.placed.filter((q) => !gone.has(q) && q.built && buildOf(rules, q.build)?.role === "depot");
  const depots = (by ? found.sort(by) : found).map((q) => ({ ...q, store: q.store.map((x) => ({ ...x })) }));
  let inventory = s.inventory;
  const lost: Stack[] = [];
  for (const st of list) {
    const r = add(inventory, rules.items, st.id, st.n);
    inventory = r.inv;
    let rest = r.left;
    for (const d of depots) {
      const put = Math.min(rest, roomFor(rules, d, st.id));
      if (put <= 0) continue;
      const slot = d.store.find((x) => x.id === st.id);
      if (slot) slot.n += put;
      else d.store.push({ id: st.id, n: put });
      rest -= put;
    }
    if (rest > 0) lost.push({ id: st.id, n: rest });
  }
  return { inventory, stores: depots.map((d) => ({ id: d.id, store: d.store })), left: lost[0] ?? null, lost };
}

/**
 * For a `removable` monument only (the town totem): `remote`, asked from the town window, wherever the player stands;
 * `lose`, the player told what fits nowhere and taking it down all the same.
 */
export interface TakeDownAsk {
  remote?: boolean;
  lose?: boolean;
}

/** Why the building cannot be taken down now (a text code and its numbers), or null. */
export function dismantleWhy(s: GameState, rules: Rules, p: Placed, ask: TakeDownAsk = {}): { code: string; vars: Record<string, string | number> } | null {
  const def = buildOf(rules, p.build);
  if (!def || def.salvage) return { code: "unknown", vars: {} }; // a wreck is searched, not taken back
  if (p.part) return { code: "part_of", vars: { name: buildOf(rules, s.placed.find((q) => q.id === p.part!.of)?.build ?? "")?.name ?? "" } };
  if (p.built && def.ageUp !== undefined && !def.removable) return { code: "keep_totem", vars: { build: def.name } };
  // its monument is begun or done: taking the quarter down would lose its stages, and give its families twice
  const kinds = growsOf(rules, p)?.kinds;
  if (withParts(s, p).some((q) => q.part && kinds?.some((k) => k.id === q.part!.kind && k.role === "monument") && (q.built || q.progress > 0))) return { code: "keep_monument", vars: { name: def.name } };
  const n = lodgedAt(s, p.id);
  if (n) return { code: "lived_in", vars: { build: def.name, n } };
  if (!(ask.remote && def.removable) && s.player && reachTo(p, s.player) > rules.settings.placeReach) return { code: "far", vars: { n: rules.settings.placeReach } };
  if (ask.lose && def.removable) return null;
  const { left } = stow(s, rules, p);
  return left ? { code: "bag_full", vars: { n: left.n, item: nameOf(rules, left.id) } } : null;
}
