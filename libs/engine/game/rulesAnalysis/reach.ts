/**
 * What can be had, age by age: a fixpoint from a new game. Each relation follows what the game code does
 * (state.ts, research.ts, objectives.ts, parts.ts, neighbours.ts, towns.ts, planets.ts).
 */
import { monumentsOf } from "../rules/lookup.ts";
import { ageOf } from "../research/research.ts";
import { partsFor } from "./quarters.ts";
import type { BuildDef, Condition, Stack } from "../types.ts";
import type { AnalyzeOptions, Kind, Reach, Rules } from "./types.ts";

export const key = (kind: Kind, id: string | number) => `${kind}:${id}`;

/** One way to get a node: all of `needs` together (`where`: for the message). */
export interface Way {
  needs: string[];
  /** Lowest age this way opens in. */
  age?: number;
  /** A way the node cannot take at all (a thing missing from the rules). */
  never?: string;
}

export interface Model {
  ways: Map<string, Way[]>;
  reach: Map<string, Reach>;
  /** The node to require for `n` pieces of an item. */
  ask: Ask;
  /** Items a building brings in by itself (what "rate", "automated" and the orders measure). */
  automatic: Set<string>;
}

/**
 * What is given once only, piece by piece (the wreck, the parts, the relics). Asking for more than that needs a
 * source that lasts: the node `lasting:<item>`; else the node `item:<item>` is enough.
 */
function givenOnce(rules: Rules, opts: AnalyzeOptions): Map<string, number> {
  const out = new Map<string, number>();
  const give = (id: string, n: number) => out.set(id, (out.get(id) ?? 0) + n);
  const wreck = opts.wreck !== false ? rules.builds.find((b) => b.id === rules.start?.wreck?.build) : undefined;
  wreck?.salvage?.forEach((s) => give(s.id, s.n));
  rules.parts?.forEach((p) => give(p.item, 1));
  rules.relics?.forEach((r) => r.gives?.forEach((g) => give(g.id, g.n)));
  return out;
}

type Ask = (id: string, n: number) => string;
const asker = (once: Map<string, number>): Ask => (id, n) => n <= (once.get(id) ?? 0) ? key("item", id) : `lasting:${id}`;

/** `known`: only these researches may be had (none other opens anything). */
export function buildModel(rules: Rules, opts: AnalyzeOptions = {}, known?: ReadonlySet<string>): Model {
  const ways = new Map<string, Way[]>();
  const add = (node: string, way: Way) => (ways.get(node) ?? ways.set(node, []).get(node)!).push(way);
  const node = (n: string) => ways.has(n) || ways.set(n, []);
  /** A source that lasts, and one that gives once. */
  const gives = (id: string, way: Way) => (add(key("item", id), way), add(`lasting:${id}`, way));
  const once = (id: string, way: Way) => add(key("item", id), way);
  const ask = asker(givenOnce(rules, opts));
  const ids = (list: readonly Stack[] | undefined) => (list ?? []).map((s) => ask(s.id, s.n));
  const costsOf = (b: BuildDef) => {
    const total = new Map<string, number>();
    for (const s of b.stages?.length ? b.stages.flatMap((x) => x.cost) : b.cost) total.set(s.id, (total.get(s.id) ?? 0) + s.n);
    return [...total].map(([id, n]) => ask(id, n));
  };

  for (const i of rules.items) node(key("item", i.id));
  for (const a of rules.ages) node(key("age", a.id));
  node(key("age", rules.age));
  add(key("age", rules.age), { needs: [] });

  // people: somebody comes to a fire when a bed is free
  for (const b of rules.builds) {
    if (b.role === "fire" || b.fire) add("has:fire", { needs: [key("build", b.id)] });
    if (b.houses) add("has:home", { needs: [key("build", b.id)] });
    if (b.shop) add("has:shop", { needs: [key("build", b.id)] });
    if (b.power?.gives) add(`grid:${b.power.grid}`, { needs: [key("build", b.id), ...(b.power.fuel ? [`lasting:${b.power.fuel.item}`] : [])] });
  }
  add("has:people", { needs: ["has:fire", "has:home"] });

  const oreGate = new Map<string, string>();
  for (const u of rules.unlocks) for (const item of u.effects.ores ?? []) oreGate.set(item, key("unlock", u.id));
  const open = (item: string) => oreGate.has(item) ? [oreGate.get(item)!] : [];

  // what grows and lies around
  const harvest = (h: Rules["harvest"][number], needs: string[]) => {
    if (!h.gives) return;
    const from = [...needs, ...open(h.gives.id)];
    for (const g of [h.gives, h.also, h.find]) if (g) gives(g.id, { needs: from });
    if (h.bonus) gives(h.bonus.id, { needs: [...from, key("unlock", h.bonus.needs)] });
    add(`ground:${h.gives.id}`, { needs });
    add(`plant:${h.gives.id}`, { needs: from });
    if (h.also) add(`plant:${h.also.id}`, { needs: from });
  };
  rules.harvest.forEach((h) => harvest(h, []));

  const gated = new Map<string, string[]>();
  for (const u of rules.unlocks) {
    for (const b of u.effects.builds ?? []) (gated.get(b) ?? gated.set(b, []).get(b)!).push(u.id);
    if (u.effects.towns) add("has:towns", { needs: [key("unlock", u.id)] });
  }

  /** A hidden single the player has as a piece of a composed building; a home: the piece of the same research. */
  const piecesFor = (b: BuildDef) => !b.hidden ? [] : partsFor(rules, b.id)
    .filter((p) => b.role !== "house" || (gated.has(b.id) ? gated.get(b.id)!.includes(p.kind.unlock!) : p.quarter.age >= (b.age ?? 1)));

  for (const b of rules.builds) {
    const self = key("build", b.id);
    node(self);
    if (b.salvage) {
      // the wreck is put down by the new game, never built
      if (opts.wreck !== false && rules.start?.wreck?.build === b.id) add(self, { needs: [] });
      for (const s of b.salvage) once(s.id, { needs: [self] });
      continue;
    }
    const needs = [
      ...costsOf(b),
      ...(b.near ? [key("build", b.near.of)] : []),
      ...(b.fete && !b.shop ? ["has:shop"] : []),
      ...(b.planet ? [`planet:${b.planet}`] : []),
    ];
    // an age opens the build, unless a research holds it: then the research opens it, whatever the age
    const by = gated.get(b.id), pieces = piecesFor(b);
    if (pieces.length) {
      for (const { quarter, kind } of pieces) {
        add(self, { needs: [key("build", quarter.id), ...ids(kind.cost), ...(kind.unlock ? [key("unlock", kind.unlock)] : [])], age: b.age });
      }
    } else if (by) for (const u of by) add(self, { needs: [...needs, key("unlock", u)] });
    else add(self, { needs, age: b.age });
    // an age comes with all its monuments: said once, by the first of them
    if (b.ageUp !== undefined && monumentsOf(rules, b.ageUp)[0].id === b.id) add(key("age", b.ageUp), { needs: monumentsOf(rules, b.ageUp).map((m) => key("build", m.id)) });

    const worked = [self, "has:people", ...(b.power?.needs ? [`grid:${b.power.grid}`] : [])];
    if (b.workshop) {
      const needsIn = [...worked, ...ids(b.workshop.in)];
      for (const o of b.workshop.out) {
        gives(o.id, { needs: needsIn });
        add(`auto:${o.id}`, { needs: needsIn });
      }
    }
    if (b.extractor) {
      const needsPlant = [...worked, `plant:${b.extractor.item}`];
      gives(b.extractor.item, { needs: needsPlant });
      add(`auto:${b.extractor.item}`, { needs: needsPlant });
    }
  }

  for (const r of rules.recipes) {
    const self = key("recipe", r.id);
    add(self, { needs: [...ids(r.in), ...(r.at === "hand" ? [] : [key("build", r.at)]), ...(r.needs ? [key("unlock", r.needs)] : [])] });
    gives(r.out.id, { needs: [self] });
  }

  for (const u of rules.unlocks) {
    const self = key("unlock", u.id);
    node(self);
    if (u.auto) add(self, { needs: conditionNeeds(rules, u.auto, ask), ...conditionAge(u.auto) });
    else {
      // one way per build when one is enough
      const builds = u.needsBuilds ?? [];
      // as missingBuilds: a hidden one is had once its research is known and its age come, not once it stands
      const had = (id: string) => {
        if (!rules.builds.find((b) => b.id === id)?.hidden) return [key("build", id)];
        return gated.has(id) ? [key("unlock", gated.get(id)![0])] : [];
      };
      for (const some of u.needsAny ? builds.map((b) => [b]) : [builds]) {
        add(self, { needs: [...(u.needs ?? []).map((n) => key("unlock", n)), ...some.flatMap(had), ...ids(u.cost)], age: ageOf(rules, u) });
      }
    }
  }
  // a research may hand tools over at once (ownedTools of land/terraform.ts)
  for (const u of rules.unlocks) for (const tool of u.effects.tools ?? []) gives(tool, { needs: [key("unlock", u.id)] });
  // a plan of the capsule gives a research at once
  for (const o of rules.orders ?? []) {
    add(key("order", o.id), { needs: [`auto:${o.item}`], age: o.age });
    for (const plan of o.plans) add(key("unlock", plan), { needs: [key("order", o.id)] });
  }

  // the world around the camp
  for (const p of rules.parts ?? []) once(p.item, { needs: [], age: p.age });
  for (const r of rules.relics ?? []) for (const g of r.gives ?? []) once(g.id, { needs: [], age: r.age });
  // a larger outpost only exists from the age it may grow
  for (const n of rules.neighbours ?? []) {
    for (const x of n.exchanges) gives(x.give.id, { needs: ids([x.want]), age: (x.size ?? 1) > 1 ? Math.max(n.age, rules.settings.trade?.growFrom ?? 3) : n.age });
  }
  for (const l of rules.links ?? []) add("has:link", { needs: [...ids(l.cost), ...(l.needs ? [key("unlock", l.needs)] : [])] });
  for (const b of rules.biomes ?? []) {
    const needs = b.world ? [`planet:${b.world}`] : b.home ? [] : ["has:towns", "has:link"];
    for (const g of b.gives) {
      gives(g.id, { needs });
      if (!b.home) add(`auto:${g.id}`, { needs });
    }
  }

  // the rocket, then the other worlds
  const pads = rules.builds.filter((b) => b.role === "launchpad");
  if (rules.launch) {
    for (const pad of pads) {
      add("has:launch", { needs: [key("build", pad.id), ...ids(rules.launch.needs), ...(rules.parts ?? []).map((p) => ask(p.fixed, 1))] });
    }
  }
  // planets.ts: the launch is over, a pad stands, and the fuel is in the reserves (the pad only takes its own needs)
  for (const b of rules.builds) if (b.role === "depot") add("has:depot", { needs: [key("build", b.id)] });
  for (const p of rules.planets ?? []) {
    const t = rules.travel;
    add(`planet:${p.id}`, { needs: t ? ["has:launch", ...(t.fuel ? ["has:depot", ask(t.item, t.fuel)] : [])] : ["never:the rules have no `travel`"] });
    p.harvest?.forEach((h) => harvest(h, [`planet:${p.id}`]));
  }

  for (const o of rules.objectives) {
    add(key("objective", o.id), { needs: [...conditionNeeds(rules, o.when, ask), ...(o.planet ? [`planet:${o.planet}`] : [])], ...conditionAge(o.when) });
  }

  if (known) { for (const u of rules.unlocks) if (!known.has(u.id) && !u.start) ways.set(key("unlock", u.id), []); }

  return { ways, ask, ...fixpoint(rules, ways) };
}

const conditionAge = (c: Condition): { age?: number } => c.type === "age" ? { age: c.n } : {};

/** What must be had for a condition to become true (objectives.ts, progressOf). */
export function conditionNeeds(rules: Rules, c: Condition, ask: Ask): string[] {
  const ids = (list: readonly Stack[]) => list.map((s) => ask(s.id, s.n));
  const never = (why: string) => [`never:${why}`];
  switch (c.type) {
    case "produced":
      return [ask(c.item, c.n)];
    case "seen":
      // a refused gesture on a closed ore is enough
      return rules.harvest.some((h) => h.gives?.id === c.item) ? [`ground:${c.item}`] : [key("item", c.item)];
    case "crafted":
      return [key("recipe", c.recipe)];
    case "built": {
      const def = rules.builds.find((b) => b.id === c.build);
      if (def?.max !== undefined && c.n > def.max) return never(`asks for ${c.n} of "${c.build}" but at most ${def.max} may be placed`);
      return [key("build", c.build)];
    }
    case "grown":
      return [key("build", c.build)];
    case "stage": {
      const n = rules.builds.find((b) => b.id === c.build)?.stages?.length ?? 0;
      return c.n > n ? never(`asks for stage ${c.n} of "${c.build}", which has ${n}`) : [key("build", c.build)];
    }
    case "salvaged":
    case "age":
      return [];
    case "population":
      return ["has:people"];
    case "employed":
      return ["has:people"];
    case "unlocked":
      return [key("unlock", c.unlock)];
    case "rate":
      return [`auto:${c.item}`];
    case "automated":
      return c.items.map((i) => `auto:${i}`);
    case "canal": {
      const x = rules.settings.canal;
      return x ? [...ids(x.cost), key("age", x.age)] : never("canals are not in the settings");
    }
    case "highBridge": {
      const x = rules.settings.highBridge;
      return x ? [...ids(x.cost), ...(x.needs && rules.unlocks.some((u) => u.id === x.needs) ? [key("unlock", x.needs)] : [])] : never("high bridges are not in the settings");
    }
    case "flags": {
      const flags = [...new Set(rules.builds.filter((b) => b.flag && b.planet).map((b) => b.id))];
      return c.n > (rules.planets?.length ?? 0) || !flags.length ? never(`asks for ${c.n} beacons`) : flags.slice(0, c.n).map((b) => key("build", b));
    }
  }
}

/**
 * Saturates age after age: an age only goes up once nothing more can be had in the one before, so `firstAge`
 * is the lowest age a thing needs.
 */
function fixpoint(rules: Rules, ways: Map<string, Way[]>): { reach: Map<string, Reach>; automatic: Set<string> } {
  const reach = new Map<string, Reach>();
  const automatic = new Set<string>();
  let age = rules.age;
  for (let depth = 0;; depth++) {
    const now: string[] = [];
    for (const [node, list] of ways) {
      if (reach.has(node)) continue;
      if (list.some((w) => (w.age ?? 0) <= age && w.needs.every((n) => reach.has(n)))) now.push(node);
    }
    for (const node of now) {
      reach.set(node, { reachable: true, depth, firstAge: String(age) });
      if (node.startsWith("auto:")) automatic.add(node.slice(5));
    }
    if (now.length) continue;
    const next = rules.ages.map((a) => a.id).filter((id) => id > age && reach.has(key("age", id)));
    if (!next.length) break;
    age = Math.min(...next);
  }
  return { reach, automatic };
}

/** A node as a message says it. */
export const said = (node: string) => node.startsWith("never:") ? node.slice(6) : node.replace(/^lasting:/, "a lasting source of item:");

/** The kinds of node that are things of the rules (the others are steps of the reasoning). */
export const KINDS = ["item", "recipe", "build", "unlock", "order", "objective", "age", "planet"];
const kindOf = (node: string) => node.slice(0, node.indexOf(":"));
/** The id an issue names a node by; null for a step of the reasoning. */
export function publicId(node: string): string | null {
  const n = node.replace(/^lasting:/, "item:");
  if (!KINDS.includes(kindOf(n))) return null;
  return kindOf(n) === "age" ? n : n.slice(n.indexOf(":") + 1);
}

/** What an unreachable node waits for. */
export function blockers(m: Pick<Model, "ways" | "reach">, node: string): string[] {
  const top = Math.max(0, ...[...m.reach.values()].map((r) => Number(r.firstAge)));
  return [...new Set((m.ways.get(node) ?? []).flatMap((w) => {
    const lacks = w.needs.filter((n) => !m.reach.has(n));
    if ((w.age ?? 0) > top) lacks.push(key("age", w.age!));
    return lacks;
  }))].filter((n) => n !== node);
}

/**
 * The root causes of the unreachable nodes. A circle (or a single thing) that waits for nothing outside itself
 * is a root; everything that waits for it, directly or not, is its consequence.
 */
export function rootFinder(m: Pick<Model, "ways" | "reach">): (node: string) => string[] {
  const roots = new Map<string, string[]>();
  const index = new Map<string, number>(), low = new Map<string, number>(), stack: string[] = [];
  const visit = (v: string) => {
    index.set(v, index.size);
    low.set(v, index.get(v)!);
    stack.push(v);
    for (const w of blockers(m, v)) {
      if (!index.has(w)) visit(w);
      if (!roots.has(w)) low.set(v, Math.min(low.get(v)!, low.get(w)!));
    }
    if (low.get(v) !== index.get(v)) return;
    const group = stack.splice(stack.indexOf(v));
    const own = [...new Set(group.flatMap((n) => publicId(n) ?? []))];
    const below = [...new Set(group.flatMap((n) => blockers(m, n)).filter((n) => !group.includes(n)).flatMap((n) => roots.get(n) ?? []))];
    for (const n of group) roots.set(n, below.length ? below : own);
  };
  return (node) => {
    if (!index.has(node)) visit(node);
    return roots.get(node)!;
  };
}

/** The groups of unreachable nodes that wait for one another (Tarjan). */
export function cycles(ways: Map<string, Way[]>, reach: Map<string, Reach>): string[][] {
  const next = (n: string) => [...new Set((ways.get(n) ?? []).flatMap((w) => w.needs).filter((x) => !reach.has(x) && ways.has(x)))];
  const index = new Map<string, number>(), low = new Map<string, number>(), stack: string[] = [], on = new Set<string>(), out: string[][] = [];
  const visit = (v: string) => {
    index.set(v, index.size);
    low.set(v, index.get(v)!);
    stack.push(v);
    on.add(v);
    for (const w of next(v)) {
      if (!index.has(w)) {
        visit(w);
        low.set(v, Math.min(low.get(v)!, low.get(w)!));
      } else if (on.has(w)) low.set(v, Math.min(low.get(v)!, index.get(w)!));
    }
    if (low.get(v) !== index.get(v)) return;
    const group: string[] = [];
    for (let w = ""; w !== v;) {
      w = stack.pop()!;
      on.delete(w);
      group.push(w);
    }
    if (group.length > 1) out.push(group);
  };
  for (const n of ways.keys()) if (!reach.has(n) && !index.has(n)) visit(n);
  return out;
}

