/**
 * The actions on a building that stands: `upgrade` (extend, improve) and `reconvert` (a mine whose
 * vein is empty), and `actionsOf`: what the player may do with a building now.
 */
import { dist, give, placedOf, Refusal } from "./common.ts";
import { isOff, placesOf } from "./conf.ts";
import type { Ctx } from "./ctx.ts";
import { centerOf, tileKey } from "./graph.ts";
import { missing, pay } from "./inventory.ts";
import { buildOf, goneCode, nameOf } from "./rules.ts";
import { used } from "./stats.ts";
import { addTo, release, stockTotal } from "./walking.ts";
import type { BuildDef, GameState, Placed, Point, Rules, Stack } from "./types.ts";

/** What changing `from` into `to` costs: the new cost minus a share of the old; `back` is what returns. */
export function upgradeBill(rules: Rules, from: BuildDef, to: BuildDef): { pay: Stack[]; back: Stack[] } {
  const net: Stack[] = [];
  for (const st of to.cost) addTo(net, st.id, st.n);
  for (const st of from.cost) {
    const n = Math.floor(st.n * rules.settings.upgradeBack);
    if (n > 0) addTo(net, st.id, -n);
  }
  return { pay: net.filter((x) => x.n > 0), back: net.filter((x) => x.n < 0).map((x) => ({ id: x.id, n: -x.n })) };
}

/** A monument or a wreck is never changed. */
const isMonument = (d: BuildDef) => !!(d.stages || d.aura || d.near || d.ageUp !== undefined || d.salvage);

/** The builds this one may become: by upgrade, or by reconversion when its vein is empty. */
function targets(rules: Rules, p: Placed, kind: "upgrade" | "reconvert"): string[] {
  const def = buildOf(rules, p.build);
  if (!def || !p.built || isMonument(def)) return [];
  if (kind === "upgrade") return def.upgrades ?? [];
  const empty = def.extractor && p.empty === goneCode(def.extractor);
  return empty ? def.reconvert ?? [] : [];
}

/** Puts `into` in the place of `p`: pays the difference, keeps the people, the stock and the settings. */
export function change(c: Ctx, p: Placed, into: BuildDef, cells: Point[] | undefined) {
  const { s, rules } = c;
  const old = buildOf(rules, p.build)!;
  if (s.player && dist(s.player, centerOf(p)) > rules.settings.placeReach) throw new Refusal("far", { n: rules.settings.placeReach });
  if (cells?.length) {
    const taken = new Set<string>();
    for (const q of s.placed) if (q !== p) for (const k of q.cells) taken.add(tileKey(k.x, k.y));
    if (cells.some((k) => taken.has(tileKey(k.x, k.y)) || s.paths[tileKey(k.x, k.y)])) throw new Refusal("ground_taken");
    const blocked = c.view?.blocked?.(cells);
    if (blocked) throw new Refusal(blocked);
  }
  const bill = upgradeBill(rules, old, into);
  const miss = missing(s.inventory, bill.pay);
  if (miss) throw new Refusal("not_enough", { item: nameOf(rules, miss.id), need: miss.need, have: miss.have });
  s.inventory = pay(s.inventory, bill.pay)!;
  for (const st of bill.pay) used(c, st.id, st.n);
  if (into.role === "depot" && stockTotal(p) > (into.capacity ?? 0)) throw new Refusal("depot_full", { build: into.name });
  for (const st of bill.back) give(c, st.id, st.n);
  // the batch in progress goes back to the input
  if (p.cycle !== undefined) for (const st of old.workshop?.in ?? []) addTo(p.input, st.id, st.n);
  delete p.cycle;
  delete p.enough;
  delete p.empty;
  delete p.stage;
  // what the new building cannot hold goes back to the bag
  const takes = new Set([...(into.workshop?.in.map((x) => x.id) ?? []), ...(into.power?.fuel ? [into.power.fuel.item] : [])]);
  for (const st of p.input) if (!into.school && !takes.has(st.id)) give(c, st.id, st.n);
  p.input = p.input.filter((x) => into.school || takes.has(x.id));
  if (into.role !== "depot" && !into.workshop) {
    for (const st of p.store) give(c, st.id, st.n);
    p.store = [];
  }
  p.build = into.id;
  p.supply = null;
  if (cells?.length) {
    p.cells = cells.map((k) => ({ x: k.x, y: k.y }));
    p.x = cells[0].x;
    p.y = cells[0].y;
  }
  if (into.role !== old.role) delete p.conf;
  // the crew stays, as far as the new building has places
  const crew = s.citizens.filter((z) => z.job === p.id);
  const keep = into.role === old.role && !isOff(p) ? placesOf(into) : 0;
  for (const z of crew.slice(keep)) release(c, z);
}

export function upgrade(c: Ctx, id: number, build: string, cells: Point[] | undefined, available: (id: string) => boolean) {
  const { s, rules } = c;
  const p = placedOf(s, id);
  const def = p && buildOf(rules, p.build);
  if (!p || !def) throw new Refusal("unknown");
  if (isMonument(def)) throw new Refusal("upgrade_monument", { build: def.name });
  const into = buildOf(rules, build);
  if (!into || !targets(rules, p, "upgrade").includes(build)) throw new Refusal("upgrade_no", { build: def.name });
  if (!available(build)) throw new Refusal("age_low", { build: into.name });
  change(c, p, into, cells);
  c.events.push({ type: "upgraded", id, build });
}

export function reconvert(c: Ctx, id: number, build: string, cells: Point[] | undefined, available: (id: string) => boolean) {
  const { s, rules } = c;
  const p = placedOf(s, id);
  const def = p && buildOf(rules, p.build);
  if (!p || !def) throw new Refusal("unknown");
  const into = buildOf(rules, build);
  if (!into || !targets(rules, p, "reconvert").includes(build)) throw new Refusal("reconvert_no", { build: def.name });
  if (!available(build)) throw new Refusal("age_low", { build: into.name });
  change(c, p, into, cells);
  c.events.push({ type: "reconverted", id, build });
}

export interface BuildingAction {
  action: "upgrade" | "reconvert" | "dismantle" | "inspect";
  build?: string;
  cost?: Stack[];
}

/** What the player may do with the building `id`: extend or improve, reconvert, take apart, inspect. */
export function actionsOf(s: GameState, rules: Rules, id: number): BuildingAction[] {
  const p = placedOf(s, id);
  const def = p && buildOf(rules, p.build);
  if (!p || !def) return [];
  const out: BuildingAction[] = [{ action: "inspect" }];
  for (const kind of ["upgrade", "reconvert"] as const) {
    for (const t of targets(rules, p, kind)) {
      const into = buildOf(rules, t);
      if (into) out.push({ action: kind, build: t, cost: upgradeBill(rules, def, into).pay });
    }
  }
  if (!def.salvage && !(p.built && def.ageUp !== undefined) && !s.citizens.some((z) => z.home === id)) out.push({ action: "dismantle" });
  return out;
}
