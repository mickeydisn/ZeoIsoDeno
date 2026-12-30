/** The action `repave`: a better kind over roads that stand, the ground left as it is; and back again (undo). */
import { Refusal, finite, spend } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { tileKey } from "../graph.ts";
import { add, count } from "../inventory.ts";
import { kindOf, stockOf, tileOf } from "../roads.ts";
import { say } from "../rules.ts";
import { unused, used } from "../stats.ts";
import { addTo, amountOf, takeFrom } from "../piles.ts";
import type { PathKind, Point } from "../types.ts";
import { isRoad, stretchBill } from "./stretch.ts";
import { buildOf, nameOf, unlockOf } from "../rulesLookup.ts";

const stores = (c: Ctx) => c.s.placed.filter((p) => p.built && buildOf(c.rules, p.build)?.role === "depot");

/** What is given back goes to the bag, the rest to a reserve. */
function refund(c: Ctx, item: string, n: number, reservesOnly: boolean): void {
  let left = n;
  if (!reservesOnly) {
    const r = add(c.s.inventory, c.rules.items, item, n);
    c.s.inventory = r.inv;
    left = r.left;
  }
  if (left > 0) {
    const to = stores(c)[0];
    if (!to) throw new Refusal("bag_full");
    addTo(to.store, item, left);
  }
  unused(c, item, n);
}

function take(c: Ctx, item: string, n: number, reservesOnly: boolean): void {
  if (!reservesOnly) return spend(c, item, n);
  let left = n;
  for (const p of stores(c)) {
    const k = Math.min(left, amountOf(p.store, item));
    if (k > 0) takeFrom(p.store, item, k), left -= k;
  }
  used(c, item, n);
}

/**
 * The tiles of `tiles` that `kind` betters are laid with it and paid, half of the old kind comes back (as with `path`).
 * `back` (undo): the kind each tile had; it is laid again, half of `kind` comes back, and the half of the old one that
 * had come back is taken again, as far as it is still there. `reservesOnly`: the bag is not touched (the mayor).
 */
export function repave(c: Ctx, tiles: Point[], kind: PathKind, back?: PathKind[], reservesOnly = false): void {
  const { s, rules } = c, def = rules.settings.pathKinds[kind];
  if (!def || !Array.isArray(tiles) || !tiles.every((t) => finite(t?.x, t?.y))) throw new Refusal("unknown");
  const cost = (k: PathKind) => {
    const d = rules.settings.pathKinds[k];
    return [...(d.item ? [{ id: d.item, n: d.n ?? 0 }] : []), ...(d.also ?? [])];
  };
  const paths = { ...s.paths }; // a tick shares the paths: replace, never change
  const gives: { id: string; n: number }[] = [], takes: { id: string; n: number }[] = [];
  let n = 0;
  if (back) {
    tiles.forEach((t, i) => {
      const k = tileKey(t.x, t.y), old = paths[k], to = back[i];
      const was = to && rules.settings.pathKinds[to];
      // only downwards, and only what still is of the kind that was laid
      if (!old || kindOf(old) !== kind || !was || !isRoad(tileOf(to)) || was.speed >= def.speed) return;
      paths[k] = tileOf(to);
      n++;
      if (s.bridges[k]) return;
      for (const x of cost(kind)) addTo(gives, x.id, x.n);
      for (const x of cost(to)) addTo(takes, x.id, x.n);
    });
  } else {
    if (def.needs && !s.unlocks.includes(def.needs)) throw new Refusal("needs_first", { name: def.name ?? kind, need: unlockOf(rules, def.needs)?.name ?? def.needs });
    const bill = stretchBill(s, rules, tiles, kind);
    if (bill.tiles.length && bill.young) throw new Refusal("age_low", { build: say(rules, `ui_path_${kind}`) });
    for (const l of bill.lines) {
      const have = reservesOnly ? stores(c).reduce((a, p) => a + amountOf(p.store, l.item), 0) : stockOf(s, rules, l.item);
      if (have < l.need) throw new Refusal("not_enough", { item: nameOf(rules, l.item), need: l.need, have });
    }
    for (const t of bill.tiles) {
      const k = tileKey(t.x, t.y);
      if (!paths[k] || paths[k] === tileOf(kind)) continue; // a tile given twice
      if (!s.bridges[k]) for (const x of cost(kindOf(paths[k]))) addTo(gives, x.id, x.n);
      paths[k] = tileOf(kind);
      n++;
    }
    for (const l of bill.lines) take(c, l.item, l.need, reservesOnly);
  }
  if (!n) throw new Refusal("path_nothing");
  s.paths = paths;
  for (const st of gives) if (st.n >= 2) refund(c, st.id, Math.floor(st.n / 2), reservesOnly);
  for (const st of takes) {
    const held = count(s.inventory, st.id) + stores(c).reduce((a, p) => a + amountOf(p.store, st.id), 0);
    const half = Math.min(held, Math.floor(st.n / 2));
    if (half > 0) take(c, st.id, half, reservesOnly);
  }
  c.routes = undefined;
  c.events.push({ type: "pathChanged", on: true, n });
}
