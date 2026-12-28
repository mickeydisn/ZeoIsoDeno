/**
 * The resources as the game makes and uses them today: for each item, who makes it (per minute, one building
 * at base), who uses it, and what is wrong with it. Pure: only the rules.
 *
 * Reuses chain.ts (sources, uses, rawCost), levels.ts (itemAge) and research.ts (ageOf).
 *
 * A use is "continuous" when it recurs (a workshop input, a recipe, fuel, seeds, the food of a fed village), and
 * "once" when it is paid one time (a building, a growth unit, a research, a level, the launch, a part).
 * The age of a use is the age its building or research opens (the launch: the age of the launch pad).
 */
import { chain, rawCost, type Use } from "../../../../libs/engine/game/chain.ts";
import { itemAge } from "../../../../libs/engine/game/levels.ts";
import { ageOf } from "../../../../libs/engine/game/research.ts";
import { buildOf } from "../../../../libs/engine/game/rules.ts";
import type { Rules, Stack } from "../../../../libs/engine/game/types.ts";

export type FlagCode = "noSource" | "noUse" | "usedBeforeObtainable" | "onlyOneOffUse" | "sourceExhaustible";

/** One way to get the item. `perMin` is for one building at base (0: found on the map, or from an épave). */
export interface Producer {
  kind: "hand" | "post" | "workshop" | "recipe" | "salvage";
  label: string;
  ref?: string;
  perMin: number;
}

/** One place that takes the item. `perMin` is null for a once use. */
export interface Consumer {
  kind: "continuous" | "once";
  via: "workshop" | "recipe" | "fuel" | "seeds" | "food" | "build" | "research" | "launch" | "part";
  label: string;
  ref: string;
  age: number;
  perMin: number | null;
  n: number;
}

export interface ResourceRow {
  id: string;
  name: string;
  tool: boolean;
  /** The first age the item can be had (levels.ts itemAge). */
  firstAge: number;
  producers: Producer[];
  consumers: Consumer[];
  /** Pieces paid one time, over all the once uses. */
  onceDemand: number;
  /** One piece, unfolded into raw resources (chain.ts rawCost). */
  rawCost: Stack[];
  /** Made by a workshop, a recipe or a nursery, or taken from a plant or a seam that comes back. */
  renewable: boolean;
  flags: FlagCode[];
}

export interface AgeDemand {
  age: number;
  /** The once uses whose age is this one, summed by item. */
  once: Stack[];
  /** The same, unfolded into raw resources. */
  raw: Stack[];
}

/**
 * The age of a use: its build, its research, its recipe (table, research) or the launch pad.
 * A recipe or a workshop cannot run before what it makes can be had (levels.ts itemAge, which already counts the
 * ingredients of that output): so a use is never dated before its output, and a use of an ingredient is never older
 * than the output it feeds.
 */
export function useAge(rules: Rules, use: Use): number {
  if (use.label === "La fusée") return rules.builds.find((b) => b.role === "launchpad")?.age ?? 7;
  if (use.kind === "unlock") {
    const u = rules.unlocks.find((x) => x.id === use.ref);
    return u ? ageOf(rules, u) : 1;
  }
  if (use.kind === "recipe") {
    const r = rules.recipes.find((x) => x.id === use.ref);
    if (!r) return 1;
    const at = r.at === "hand" ? 1 : buildOf(rules, r.at)?.age ?? 1;
    const research = r.needs ? rules.unlocks.find((u) => u.id === r.needs) : undefined;
    const need = research ? ageOf(rules, research) : 1;
    const out = r.out?.id ? itemAge(rules, r.out.id) : 1;
    return Math.max(at, need, out);
  }
  const build = buildOf(rules, use.ref);
  if (use.kind === "workshop" && build?.workshop) {
    const outs = Array.isArray(build.workshop.out) ? build.workshop.out : [build.workshop.out as unknown as Stack];
    return Math.max(build.age ?? 1, ...outs.map((o) => itemAge(rules, o.id)));
  }
  return build?.age ?? 1;
}

/** Plants and seams that come back: a harvest that regrows, a post with a regrowth or a rest, a made item. */
function renewableSet(rules: Rules): Set<string> {
  const set = new Set<string>();
  for (const h of rules.harvest) {
    if (h.regrow === null) continue;
    if (h.gives) set.add(h.gives.id);
    if (h.also) set.add(h.also.id);
    if (h.bonus) set.add(h.bonus.id); // the seeds of a cut tree: the tree comes back, so do they
  }
  for (const b of rules.builds) {
    const ex = b.extractor;
    if (ex && (ex.regrowPerMin || ex.restPerMin)) set.add(ex.item);
  }
  return set;
}

/** The raw resources and the made ones, every item of the rules, with its producers, consumers and flags. */
export function resourceRows(rules: Rules): ResourceRow[] {
  const ch = chain(rules);
  const renew = renewableSet(rules);
  const fed = new Map(rules.unlocks.filter((u) => u.effects.fed).map((u) => [u.id, u.effects.fed!.item]));
  const salvaged = rules.builds.filter((b) => b.salvage);
  return ch.items.map((it) => {
    const producers: Producer[] = it.sources.map((s) => ({ kind: s.kind, label: s.label, ref: s.ref, perMin: s.perMin }));
    for (const b of salvaged) {
      for (const st of b.salvage ?? []) if (st.id === it.id) producers.push({ kind: "salvage", label: `${b.name} (épave)`, ref: b.id, perMin: 0 });
    }
    const consumers: Consumer[] = it.uses.map((u) => {
      const age = useAge(rules, u);
      const fuel = u.kind === "workshop" && rules.builds.some((b) => b.id === u.ref && b.power?.fuel?.item === it.id);
      const food = u.kind === "unlock" && fed.get(u.ref) === it.id;
      const via: Consumer["via"] = food ? "food" : fuel ? "fuel" : u.kind === "recipe" ? "recipe" : u.kind === "workshop" ? "workshop" : u.kind === "unlock" ? "research" : u.label === "La fusée" ? "launch" : u.kind === "build" && u.perMin !== null ? "seeds" : u.kind === "build" ? "build" : "part";
      const recurring = food || u.perMin !== null;
      return { kind: recurring ? "continuous" : "once", via, label: u.label, ref: u.ref, age, perMin: food ? null : u.perMin, n: u.n };
    });
    const onceDemand = consumers.filter((c) => c.kind === "once").reduce((t, c) => t + c.n, 0);
    const firstAge = itemAge(rules, it.id);
    // made by a workshop or a recipe, or taken from a plant or a seam that comes back
    const made = producers.some((p) => (p.kind === "workshop" || p.kind === "recipe") && p.perMin > 0);
    const renewable = made || renew.has(it.id);
    const flags: FlagCode[] = [];
    const given = !!it.tool && rules.items.some((i) => i.id === it.id && i.ground?.length);
    if (!producers.length && !given) flags.push("noSource");
    if (!consumers.length) flags.push("noUse");
    if (consumers.some((c) => c.age < firstAge)) flags.push("usedBeforeObtainable");
    if (consumers.length && consumers.every((c) => c.kind === "once")) flags.push("onlyOneOffUse");
    if (!renewable && producers.some((p) => p.perMin > 0)) flags.push("sourceExhaustible");
    return { id: it.id, name: it.name, tool: it.tool, firstAge, producers, consumers, onceDemand, rawCost: rawCost(rules, [{ id: it.id, n: 1 }]), renewable, flags };
  });
}

/** Per age: the once uses that the age asks (its buildings, researches, growth units, launch), and what they cost in raw resources. */
export function ageDemand(rules: Rules): AgeDemand[] {
  const rows = resourceRows(rules);
  return rules.ages.map((a) => {
    const sum = new Map<string, number>();
    for (const r of rows) for (const c of r.consumers) if (c.kind === "once" && c.age === a.id) sum.set(r.id, (sum.get(r.id) ?? 0) + c.n);
    const once = [...sum].map(([id, n]) => ({ id, n }));
    return { age: a.id, once, raw: rawCost(rules, once) };
  });
}
