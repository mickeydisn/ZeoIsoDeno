/**
 * What the next age asks for, read from the rules: its monument (`ageUp`), the researches that open it, its
 * materials and where it may stand. Pure: the windows draw it (web/gameUi/research/window/researchPanel.ts).
 */
import { nearsOf } from "../sites/move.ts";
import { costFactorOf, held, priceFactor, reservesNear, waitingStage } from "../sites/building.ts";
import { growRoom, type GrowWhy } from "../growing/room.ts";
import { sizeOf } from "../sites/levels.ts";
import { roomContext } from "../quarters/room.ts";
import { chain, type ChainResult } from "../work/chain.ts";
import { scaleCost } from "../day/difficulty.ts";
import { count, missing } from "../goods/inventory.ts";
import { ancestorsOf, missingBuilds, waitsAge, waitsStage } from "../research/research.ts";
import { availableBuilds, buildOf, monumentsOf, nameOf, unlockOf } from "../rules/lookup.ts";
import type { BuildDef, GameState, Placed, Rules, Stack, UnlockDef } from "../types.ts";
import { growsOf } from "../growing/lookup.ts";

export type NeededState = "done" | "running" | "line" | "startable" | "waiting";

export interface NeededResearch {
  id: string;
  name: string;
  state: NeededState;
  /** Its place in the line, from 1. */
  line?: number;
  /** Why it cannot start now. */
  why?: { age: number } | { auto: true } | { needs: string[] };
}

export interface NeededItem {
  id: string;
  name: string;
  /** What is already paid and what can be used, never more than `need`. */
  have: number;
  need: number;
  /** For a missing one: who gives it. */
  from?: { kind: "made" | "recipe" | "bag" | "picked"; name: string; /** The building that gives it, to show or place it. */ ref?: string };
  /** Held in a stock too far from the placed monument to pay it. */
  far?: number;
}

/** A monument that is a block of a quarter: where to order it. */
export interface MonumentBlock {
  /** The quarter that has the block: its build. */
  build: string;
  name: string;
  /** The id of the block, and its name. */
  kind: string;
  kindName: string;
  /** A quarter of that build stands: the one to order it in. */
  id?: number;
  /** Already in its order. */
  ordered: boolean;
  /** Why it may not be ordered there now. */
  why?: GrowWhy;
}

export interface MonumentGoal {
  id: string;
  name: string;
  state: "closed" | "ready" | "placed" | "done";
  /** Placed: the stage being built, the progress of the whole, and whether it waits for materials. */
  stage?: { n: number; of: number; progress: number; waiting: boolean };
  block?: MonumentBlock;
  /** The people the next stage to pay asks for, and the people it may bring (into free beds only). */
  people?: { have: number; need: number };
  families?: number;
  /** It goes near a built one of these. */
  near?: { name: string; radius: number; built: boolean };
  /** May it be placed now? Else why not (the first thing that stops it). */
  place: { ok: boolean; why?: { code: "closed" } | { code: "near" } | { code: "bag"; item: string; have: number; need: number } | { code: "placed" }
    | { code: "quarter"; name: string } | { code: "block"; reason: GrowWhy } | { code: "people"; have: number; need: number } };
}

export interface AgeGoal {
  /** The age the monument opens; null at the last age (the launch pad). */
  age: number | null;
  /** The name of that age. */
  name: string;
  monument: MonumentGoal;
  /** The researches that open the monument, what comes first before. */
  researches: NeededResearch[];
  resources: NeededItem[];
}

/** A monument of the next age still to build, or the launch pad after the last one; none: nothing more to reach. */
export function goalBuild(s: GameState, rules: Rules): BuildDef | undefined {
  if (s.ended || s.planet) return undefined;
  const next = monumentsOf(rules, s.age + 1);
  const built = (b: BuildDef) => s.placed.some((p) => p.built && p.build === b.id);
  return next.find((b) => !built(b)) ?? next[0] ?? rules.builds.find((b) => b.role === "launchpad");
}

/** The researches that must be done to do `target`, itself last: only one of those a `needsAny` lets choose. */
export function researchesFor(s: GameState, rules: Rules, target: UnlockDef): UnlockDef[] {
  const out: UnlockDef[] = [], seen = new Set<string>();
  const opener = (build: string) => rules.unlocks.find((x) => x.effects.builds?.includes(build));
  // the one already on its way, else the one with the least left to do
  const cost = (u: UnlockDef) => s.unlocks.includes(u.id) ? 0 : s.research?.unlock === u.id || s.studies.includes(u.id) ? 1
    : 2 + [...ancestorsOf(rules, u)].filter((id) => !s.unlocks.includes(id)).length;
  const walk = (u: UnlockDef) => {
    if (seen.has(u.id) || u.start) return; // what is known from the start is no research to do
    seen.add(u.id);
    for (const id of u.needs ?? []) {
      const need = unlockOf(rules, id);
      if (need) walk(need);
    }
    const builds = u.needsBuilds ?? [];
    if (!u.needsAny) {
      for (const b of builds) {
        const by = opener(b);
        if (by) walk(by);
      }
    } else if (missingBuilds(s, rules, u).length) {
      const by = builds.map(opener).filter((x) => !!x).sort((a, b) => cost(a) - cost(b))[0];
      if (by) walk(by);
    }
    out.push(u);
  };
  walk(target);
  return out;
}

function neededResearch(s: GameState, rules: Rules, u: UnlockDef): NeededResearch {
  const base = { id: u.id, name: u.name };
  if (s.unlocks.includes(u.id)) return { ...base, state: "done" };
  if (s.research?.unlock === u.id) return { ...base, state: "running" };
  const at = s.studies.indexOf(u.id);
  if (at >= 0) return { ...base, state: "line", line: at + 1 };
  const age = waitsAge(s, rules, u);
  if (age) return { ...base, state: "waiting", why: { age } };
  if (u.auto) return { ...base, state: "waiting", why: { auto: true } };
  const stage = waitsStage(s, rules, u);
  const needs = [
    ...(stage ? [`${stage.name}, étape ${stage.n}`] : []),
    ...(u.needs ?? []).filter((id) => !s.unlocks.includes(id)).map((id) => unlockOf(rules, id)?.name ?? id),
    ...missingBuilds(s, rules, u).map((id) => buildOf(rules, id)?.name ?? id),
  ];
  return needs.length ? { ...base, state: "waiting", why: { needs } } : { ...base, state: "startable" };
}

const chains = new WeakMap<Rules, ChainResult>();

/** Who gives this item, the simplest to tell: a building, a recipe, else the hands. */
function sourceOf(s: GameState, rules: Rules, item: string): NeededItem["from"] {
  let c = chains.get(rules);
  if (!c) chains.set(rules, c = chain(rules));
  const sources = c.items.find((i) => i.id === item)?.sources ?? [];
  const open = new Set(availableBuilds(s, rules).map((b) => b.id));
  const made = sources.filter((x) => x.kind === "post" || x.kind === "workshop");
  const maker = made.find((x) => s.placed.some((p) => p.built && p.build === x.ref)) ?? made.find((x) => open.has(x.ref!)) ?? made[0];
  if (maker) return { kind: "made", name: maker.label, ref: maker.ref };
  const recipe = rules.recipes.find((r) => r.out.id === item && !r.optional);
  if (recipe) return recipe.at === "hand" ? { kind: "bag", name: "" } : { kind: "recipe", name: buildOf(rules, recipe.at)?.name ?? recipe.at, ref: recipe.at };
  return sources.length ? { kind: "picked", name: "" } : undefined;
}

const total = (lists: Stack[][]): Stack[] => {
  const out = new Map<string, number>();
  for (const list of lists) for (const st of list) out.set(st.id, (out.get(st.id) ?? 0) + st.n);
  return [...out].map(([id, n]) => ({ id, n }));
};

/** The stages of a monument as it is paid here (one, for a building without stages). */
const bills = (s: GameState, rules: Rules, def: BuildDef, p?: Placed): Stack[][] => {
  const factor = p ? p.costFactor : blockOf(s, rules, def) ? priceFactor(s, rules) : costFactorOf(s, rules);
  return (def.stages?.length ? def.stages.map((x) => x.cost) : [def.cost]).map((c) => scaleCost(c, factor));
};

/** The whole cost of the monument, what of it is paid, and what can be used for the rest (the rule of building.ts). */
function neededItems(s: GameState, rules: Rules, def: BuildDef, p: Placed | undefined, anchor: Placed | undefined): NeededItem[] {
  const stages = bills(s, rules, def, p), all = total(stages);
  const paid = new Map(p ? total(def.stages?.length ? stages.slice(0, p.stage ?? 0) : stages).map((x) => [x.id, x.n]) : []);
  // a ghost still waits for a part of what its first stage asks
  for (const st of p?.due ?? []) paid.set(st.id, (paid.get(st.id) ?? 0) - st.n);
  // not placed: it will stand near its anchor, where there is one; with none, every reserve counts
  const stocks = p ? reservesNear(s, p) : anchor ? reservesNear(s, anchor) : s.placed.filter((q) => q.built && buildOf(rules, q.build)?.role === "depot");
  return all.map(({ id, n }) => {
    const done = paid.get(id) ?? 0, can = held(s, stocks, id), have = p?.built ? n : Math.min(n, done + can);
    const out: NeededItem = { id, name: nameOf(rules, id), have, need: n };
    if (have < n) {
      out.from = sourceOf(s, rules, id);
      if (p) {
        const everywhere = held(s, s.placed.filter((q) => q.built && buildOf(rules, q.build)?.role === "depot" && !stocks.includes(q)), id);
        const far = everywhere - count(s.inventory, id);
        if (far > 0) out.far = far;
      }
    }
    return out;
  });
}

/** The quarter block that holds this monument, and the best quarter standing to order it in. Null: it is placed alone. */
function blockOf(s: GameState, rules: Rules, def: BuildDef): MonumentBlock | null {
  for (const b of rules.builds) {
    const kind = b.grows?.kinds.find((k) => k.role === "monument" && k.gives?.work?.build === def.id);
    if (!kind) continue;
    const quarters = s.placed.filter((q) => q.build === b.id && q.built && q.grow);
    const ordered = quarters.find((q) => [...q.grow!.done, ...q.grow!.order?.units ?? []].some((u) => u.kind === kind.id));
    const why = (q: Placed) => growRoom(growsOf(rules, q)!, q.grow!.done, q.grow!.order?.units ?? [], s.unlocks, sizeOf(b, q), roomContext(s, rules, q)).kinds.find((k) => k.id === kind.id)!.why;
    const found = ordered ?? quarters.find((q) => !why(q)) ?? quarters[0];
    const reason = found && !ordered ? why(found) : undefined;
    return { build: b.id, name: b.name, kind: kind.id, kindName: kind.name, ...(found ? { id: found.id } : {}), ordered: !!ordered, ...(reason ? { why: reason } : {}) };
  }
  return null;
}

/** `of`: another monument of the same age than the one to do now (`monumentsOf`). */
export function ageGoal(s: GameState, rules: Rules, of?: BuildDef): AgeGoal | null {
  const def = of ?? goalBuild(s, rules);
  if (!def) return null;
  const p = s.placed.find((q) => q.build === def.id), block = blockOf(s, rules, def);
  const unlock = block ? rules.builds.find((b) => b.id === block.build)!.grows!.kinds.find((k) => k.id === block.kind)!.unlock : undefined;
  const open = block ? !unlock || s.unlocks.includes(unlock) : availableBuilds(s, rules).some((b) => b.id === def.id);
  const nears = def.near ? nearsOf(s, rules, def) : null, anchor = nears?.list[0];
  const openers = rules.unlocks.filter((u) => unlock ? u.id === unlock : u.effects.builds?.includes(def.id));
  const target = openers.find((u) => s.unlocks.includes(u.id)) ?? openers[0];
  const age = def.ageUp ?? null;
  const first = bills(s, rules, def, p)[0], lack = missing(s.inventory, first);
  const next = def.stages?.[p ? p.stage ?? 1 : 0], people = next?.people && !p?.built ? { have: s.citizens.length, need: next.people } : undefined;
  const why: MonumentGoal["place"]["why"] = p || block?.ordered ? { code: "placed" }
    : !open ? { code: "closed" }
    // a block is ordered in its quarter and its pieces are brought: the bag is not asked
    : block && block.id === undefined ? { code: "quarter", name: block.name }
    : block?.why && block.why !== "people" ? { code: "block", reason: block.why }
    : people && people.have < people.need ? { code: "people", ...people }
    : block ? undefined
    : def.near && !anchor ? { code: "near" }
    : lack ? { code: "bag", item: nameOf(rules, lack.id), have: lack.have, need: lack.need }
    : undefined;
  const stages = def.stages?.length ?? 0;
  return {
    age,
    name: age === null ? "La fusée" : rules.ages.find((a) => a.id === age)?.name ?? `Âge ${age}`,
    monument: {
      id: def.id,
      name: def.name,
      state: p?.built ? "done" : p || block?.ordered ? "placed" : open ? "ready" : "closed",
      ...(block ? { block } : {}),
      ...(people ? { people } : {}),
      ...(next?.families && !p?.built ? { families: next.families } : {}),
      ...(p && !p.built ? { stage: { n: p.stage ?? 1, of: stages || 1, progress: p.progress, waiting: !!p.due || waitingStage(def, p) } } : {}),
      ...(def.near ? { near: { name: nears!.name, radius: def.near.radius, built: !!anchor } } : {}),
      place: { ok: !why, ...(why ? { why } : {}) },
    },
    researches: target ? researchesFor(s, rules, target).map((u) => neededResearch(s, rules, u)) : [],
    resources: neededItems(s, rules, def, p, anchor ?? s.placed.find((q) => q.id === block?.id)),
  };
}
