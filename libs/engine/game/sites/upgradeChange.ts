/** What a building may become, whether it can now, and the change itself (upgrade.ts orders it, rise.ts pays for it). */

import { startLimit } from "../goods/limits.ts";
import { clearGround, siteRefused } from "../land/clearing.ts";
import { keepGrade } from "../land/gradeEarth.ts";
import { capacityOf } from "./levels.ts";
import { Refusal } from "../common.ts";
import { stowStacks } from "../growing/pay.ts";
import { isOff, placesOf } from "../conf.ts";
import { turnInto } from "../growing/from.ts";
import { forgetKinds } from "../kinds.ts";
import type { Ctx } from "../ctx.ts";
import { tileKey } from "../roads/graph.ts";
import { buildOf, goneCode } from "../rules/lookup.ts";
import { addTo, stockTotal } from "../goods/piles.ts";
import { release } from "../people/leaving.ts";
import type { BuildDef, Placed, Point, Rules, Stack } from "../types.ts";
import { monoTaken } from "../mono/look.ts";

/** The builds this one may become: by upgrade, or by reconversion when its vein is empty. */
export function targets(rules: Rules, p: Placed, kind: "upgrade" | "reconvert"): string[] {
  if (p.part) return []; // a part of a growing building is not changed alone
  const def = buildOf(rules, p.build);
  if (!def || !p.built || isMonument(def)) return [];
  if (kind === "upgrade") return def.upgrades ?? [];
  const empty = def.extractor && p.empty === goneCode(def.extractor);
  return empty ? def.reconvert ?? [] : [];
}

/** Whether `into` can take the place of `p` there now (materials apart); the plot it would be graded on. */
export function changeCheck(c: Ctx, p: Placed, into: BuildDef, cells: Point[] | undefined) {
  const { s } = c;
  if (cells?.length) {
    const taken = new Set<string>();
    for (const q of s.placed) if (q !== p) for (const k of q.cells) taken.add(tileKey(k.x, k.y));
    if (cells.some((k) => taken.has(tileKey(k.x, k.y)) || s.paths[tileKey(k.x, k.y)] || monoTaken(s).has(tileKey(k.x, k.y)))) throw new Refusal("ground_taken");
    const blocked = siteRefused(c.view, cells);
    if (blocked) throw new Refusal(blocked);
  }
  // a wider footprint is graded again, with the same limits
  const wider = cells?.some((k) => !p.cells.some((o) => o.x === k.x && o.y === k.y));
  const plot = wider ? c.view?.plot?.(cells!, { ...s, placed: s.placed.filter((q) => q !== p) }, p.r) : undefined;
  if (plot?.refused) throw new Refusal(plot.refused, { gap: plot.gap, allowed: plot.allowed });
  if (!into.grows && into.role === "depot" && stockTotal(p) > capacityOf(into, p)) throw new Refusal("depot_full", { build: into.name });
  return plot;
}

/** The change itself, paid already: keeps the people, the stock and the settings. */
export function changeApply(c: Ctx, p: Placed, into: BuildDef, cells: Point[] | undefined, plot: ReturnType<typeof changeCheck>, bill: { pay: Stack[]; back: Stack[] }) {
  const { s, rules } = c;
  const old = buildOf(rules, p.build)!;
  // what goes back: the bag, then the reserves
  const back = (item: string, n: number) => {
    if (stowStacks(c, [{ id: item, n }], p).left.length) throw new Refusal("bag_full");
  };
  if (cells?.length) clearGround(s, c.view, cells);
  if (into.grows) {
    // it grows where the old one stands; the people come back to its places as soon as there are some
    for (const z of s.citizens.filter((z) => z.job === p.id)) release(c, z);
    return turnInto(c, p, into, bill);
  }
  for (const st of bill.back) back(st.id, st.n);
  // the batch in progress goes back to the input
  if (p.cycle !== undefined) for (const st of old.workshop?.in ?? []) addTo(p.input, st.id, st.n);
  delete p.cycle;
  delete p.enough;
  delete p.stopped;
  delete p.empty;
  delete p.stage;
  // what the new building cannot hold goes back to the bag
  const takes = new Set([...(into.workshop?.in.map((x) => x.id) ?? []), ...(into.power?.fuel ? [into.power.fuel.item] : [])]);
  for (const st of p.input) if (!into.school && !takes.has(st.id)) back(st.id, st.n);
  p.input = p.input.filter((x) => into.school || takes.has(x.id));
  if (into.role !== "depot" && !into.workshop) {
    for (const st of p.store) back(st.id, st.n);
    p.store = [];
  }
  if (plot) keepGrade(s, plot);
  p.build = into.id;
  forgetKinds(s);
  p.supply = null;
  if (cells?.length) {
    p.cells = cells.map((k) => ({ x: k.x, y: k.y }));
    p.x = cells[0].x;
    p.y = cells[0].y;
  }
  if (into.role !== old.role) delete p.conf, startLimit(c.rules, p);
  // the crew stays, as far as the new building has places
  const crew = s.citizens.filter((z) => z.job === p.id);
  const keep = into.role === old.role && !isOff(p) ? placesOf(into) : 0;
  for (const z of crew.slice(keep)) release(c, z);
}

/** A monument or a wreck is never changed. */
export const isMonument = (d: BuildDef) => !!(d.stages || d.aura || d.near || d.ageUp !== undefined || d.salvage);
