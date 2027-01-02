/**
 * The game told age by age, read from its rules files: the researches in the order of the story, the blocks of the
 * quarters, the quests, the monuments, the recipes. Pure: no DOM, no text of its own but names of types. Nothing here
 * names a block, a research or an item: what a rules file gains shows up by itself.
 */
import { drawingsOf } from "@iso-engine/generator/building/grow/quarters/siteKinds.ts";
import { familyOf } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import type { GrowKind } from "@iso-engine/game/growing/types.ts";
import { mergePhases, type PhaseFiles } from "@iso-engine/game/phases.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import type { BuildDef, ObjectiveDef, Rules, Stack, UnlockDef } from "@iso-engine/game/types.ts";
import { catalog, type Configs, type Entry, loneEntries, type Quarter, quartersOf } from "../blocks/inventory.ts";

/** The order of the quarters on every page. */
export const TYPES = ["research", "craft", "harvest", "mine", "farm", "store", "home", "lone"] as const;

/** One block the rules offer in the quarters of a type, whatever the number of quarters that repeat it. */
export interface GuideBlock {
  id: string;
  type: string;
  name: string;
  /** The age that brings it. */
  age: number;
  /** The first quarter that offers it, and how. A building placed alone: no kind. */
  quarter: Quarter;
  kind?: GrowKind;
  /** Every quarter that offers it. */
  used: Quarter[];
  /** Its drawings: how it is laid, its shapes and tiles. Absent: the config has none. */
  entry?: Entry;
  /** The building it works as. */
  work?: BuildDef;
}

export interface Research {
  u: UnlockDef;
  age: number;
  /** Its place in the age, from 1. */
  rank: number;
  /** The story asks for it, itself or by what it opens. */
  key: boolean;
  /** The quarter it founds, the monument it opens, the blocks it adds. */
  founds?: Quarter;
  monument?: BuildDef;
  blocks: GuideBlock[];
  /** What it opens on the map, out of the quarters. */
  builds: BuildDef[];
}
/** The researches one can pay with the same vials. `vial`: the last one needed; none: those of the ages before. */
export interface Band {
  id: string;
  vial?: string;
  monument?: BuildDef;
  list: Research[];
}

export interface Recipe {
  id: string;
  maker: BuildDef;
  block?: GuideBlock;
  age: number;
  in: Stack[];
  out: Stack[];
  seconds: number;
}

export interface Growth {
  quarter: Quarter;
  level: number;
  age: number;
  from: number;
  to: number;
  cost: Stack[];
  beds?: number;
}

export interface Guide {
  rules: Rules;
  configs: Configs;
  ages: number[];
  quarters: Quarter[];
  blocks: GuideBlock[];
  /** Every drawing of the quarters, those no rule lays included. */
  entries: Entry[];
  researches: Map<string, Research>;
  recipes: Recipe[];
  growths: Growth[];
  /** The things that pay the researches, with their age. */
  vials: Map<string, number>;
  itemAge: Map<string, number>;
  questAge: Map<string, number>;
  build: (id?: string) => BuildDef | undefined;
  item: (id: string) => string;
  bands: (age: number) => Band[];
  quests: (age: number) => ObjectiveDef[];
  monument: (age: number) => { def: BuildDef; block?: GuideBlock; research?: UnlockDef } | undefined;
}

/** The rules of the files of `iso-config/game-rules`, and the age of each thing: that of the first file that has it. */
export function readFiles(files: PhaseFiles): { rules: Rules; problems: string[]; ages: Record<"items" | "objectives" | "kinds", Map<string, number>> } {
  const r = checkRules(mergePhases(files).value);
  const ages = { items: new Map<string, number>(), objectives: new Map<string, number>(), kinds: new Map<string, number>() };
  type Part = { items?: { id: string }[]; objectives?: { id: string; text?: string }[]; builds?: { id: string; grows?: { kinds?: { id: string }[] } }[] };
  for (const [name, file] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
    const age = Number(/^age(\d+)/.exec(name)?.[1]), f = file as Part;
    if (!age) continue;
    const first = (m: Map<string, number>, id: string) => m.has(id) || m.set(id, age);
    for (const i of f.items ?? []) first(ages.items, i.id);
    for (const o of f.objectives ?? []) if (o.text) first(ages.objectives, o.id);
    for (const b of f.builds ?? []) for (const k of b.grows?.kinds ?? []) first(ages.kinds, `${b.id}/${k.id}`);
  }
  return { rules: r.rules, problems: r.problems, ages };
}

const plainKinds = (q: Quarter) => q.def.grows!.kinds.filter((k) => !k.way);

function blocksOf(rules: Rules, quarters: Quarter[], entries: Entry[], lone: Entry[], kindAge: Map<string, number>, configs: Configs): GuideBlock[] {
  const build = new Map(rules.builds.map((b) => [b.id, b])), found = new Map<string, GuideBlock>();
  // two orders of one quarter may share a drawing (the plantation and its crops): the drawing alone does not name them
  const shared = new Set<Entry>(), entryOf = new Map<GrowKind, Entry | undefined>();
  for (const q of quarters) {
    const cfg = configs.get(q.config), family = cfg && familyOf(cfg)?.family, seen = new Set<Entry>();
    for (const k of plainKinds(q)) {
      const target = drawingsOf(family, k.target)[0], e = entries.find((x) => x.used.includes(q) && x.targets.includes(target));
      entryOf.set(k, e);
      if (e && seen.has(e)) shared.add(e);
      if (e) seen.add(e);
    }
  }
  for (const q of [...quarters].sort((a, b) => a.age - b.age)) {
    for (const k of plainKinds(q)) {
      const e = entryOf.get(k), id = e && !shared.has(e) ? `${q.type}|${e.id}` : `${q.type}|${e?.id ?? ""}|${k.id}`;
      const age = Math.max(q.age, kindAge.get(`${q.def.id}/${k.id}`) ?? 0, q.opens?.get(k.target) ?? 0), old = found.get(id);
      if (old) {
        old.used.push(q), old.age = Math.min(old.age, age);
        continue;
      }
      found.set(id, { id, type: q.type, name: k.name, age, quarter: q, kind: k, used: [q], entry: e, work: build.get(k.gives?.work?.build ?? "") });
    }
  }
  const alone = lone.map((e): GuideBlock => ({ id: `lone|${e.id}`, type: "lone", name: e.name, age: e.age, quarter: e.quarter, used: [e.quarter], entry: e, work: e.quarter.def }));
  return [...found.values(), ...alone];
}

/** The minute quests of an age, one after the other. */
function chain(rules: Rules, questAge: Map<string, number>, age: number): ObjectiveDef[] {
  const mine = rules.objectives.filter((o) => o.line === "minute" && questAge.get(o.id) === age), nexts = new Set(mine.map((o) => o.next)), out: ObjectiveDef[] = [];
  const by = new Map(mine.map((o) => [o.id, o]));
  for (const first of mine.filter((o) => !nexts.has(o.id))) for (let o: ObjectiveDef | undefined = first; o && !out.includes(o); o = by.get(o.next ?? "")) out.push(o);
  return out;
}

export function makeGuide(files: PhaseFiles, configs: Configs): Guide {
  const { rules, ages: born } = readFiles(files), quarters = quartersOf(rules), known = quarters.filter((q) => configs.has(q.config));
  const entries = catalog(known, configs), lone = loneEntries(rules);
  const blocks = blocksOf(rules, quarters, entries, lone, born.kinds, configs);
  const builds = new Map(rules.builds.map((b) => [b.id, b])), names = new Map(rules.items.map((i) => [i.id, i.name]));
  const unlocks = new Map(rules.unlocks.map((u) => [u.id, u])), ages = rules.ages.map((a) => a.id);
  const locksOf = (build: string) => rules.unlocks.filter((u) => u.effects.builds?.includes(build));

  const archives = new Set(rules.builds.flatMap((b) => b.archive ?? [])), paid = new Set(rules.unlocks.flatMap((u) => u.cost.map((s) => s.id)));
  const vials = new Map([...archives].filter((i) => paid.has(i)).map((i) => [i, born.items.get(i) ?? 1]));

  const isMonument = (b: BuildDef) => !!b.ageUp || b.role === "launchpad";
  const monument = (age: number) => {
    const def = rules.builds.find((b) => b.age === age && !b.planet && isMonument(b));
    return def && { def, block: blocks.find((b) => b.work === def), research: locksOf(def.id)[0] };
  };

  // the age of a research with none of its own is that of what it opens, or of what it needs
  const ageAt = new Map<string, number>();
  const researchAge = (id: string): number => {
    const u = unlocks.get(id);
    if (!u) return 1;
    if (!ageAt.has(id)) {
      ageAt.set(id, 1);
      const opened = (u.effects.builds ?? []).map((b) => builds.get(b)?.age ?? 1), dear = u.cost.map((s) => vials.get(s.id) ?? 1);
      ageAt.set(id, u.age ?? Math.max(1, ...opened, ...dear, builds.get(u.stage?.build ?? "")?.age ?? 1, ...(u.needs ?? []).map(researchAge)));
    }
    return ageAt.get(id)!;
  };

  const researches = new Map(rules.unlocks.filter((u) => !u.auto).map((u): [string, Research] => {
    const opened = (u.effects.builds ?? []).flatMap((id) => builds.get(id) ?? []), founds = quarters.find((q) => opened.includes(q.def));
    const own = blocks.filter((b) => b.kind && (b.used.some((q) => plainKinds(q).some((k) => k.unlock === u.id && k.name === b.name)) || b.work && opened.includes(b.work)));
    const inside = new Set(own.map((b) => b.work));
    return [u.id, { u, age: researchAge(u.id), rank: 0, key: false, founds, monument: opened.find(isMonument), blocks: own, builds: opened.filter((b) => !b.grows && !inside.has(b)) }];
  }));

  /** What a quest waits for, as researches. */
  const asked = (o: ObjectiveDef): string[] => {
    const w = o.when as { build?: string; kind?: string; unlock?: string; item?: string; type: string };
    const kind = builds.get(w.build ?? "")?.grows?.kinds.find((k) => k.id === w.kind), out = [w.unlock, kind?.unlock];
    if (w.build) out.push(locksOf(w.build)[0]?.id);
    if (kind?.gives?.work) out.push(locksOf(kind.gives.work.build)[0]?.id);
    if (w.type === "produced") out.push(...rules.builds.filter((b) => !b.tableOf && b.workshop?.out.some((x) => x.id === w.item)).slice(0, 1).flatMap((b) => locksOf(b.id)[0]?.id ?? []));
    return out.filter((x): x is string => !!x);
  };
  const quests = new Map(ages.map((a) => [a, chain(rules, born.objectives, a)])), bands = new Map(ages.map((a) => [a, bandsOf(a)]));

  function bandsOf(age: number): Band[] {
    const mine = [...researches.values()].filter((r) => r.age === age), by = new Map(mine.map((r) => [r.u.id, r])), order: Research[] = [], going = new Set<string>();
    // a block waits for the quarter it goes into, when that one is founded at this age
    const homes = (r: Research) => r.founds || r.blocks.some((b) => b.used.some((q) => q.age < age)) ? [] : r.blocks.flatMap((b) => locksOf(b.quarter.def.id).map((u) => u.id));
    const before = (r: Research) => [...r.u.needs ?? [], ...homes(r)].flatMap((id) => id !== r.u.id && by.get(id) || []);
    const take = (r: Research, key: boolean) => {
      r.key ||= key;
      if (going.has(r.u.id)) return;
      going.add(r.u.id);
      before(r).forEach((x) => take(x, key));
      order.push(r);
    };
    for (const o of quests.get(age)!) for (const id of asked(o)) if (by.has(id)) take(by.get(id)!, true);
    for (const r of mine) take(r, false);
    // the vials cut the age in parts: what one can pay from the start, then with the first of the age, the second...
    const own = [...vials].filter(([, a]) => a === age).map(([i]) => i), end = monument(age)?.def;
    const at = new Map<Research, number>(), level = (r: Research): number => {
      if (!at.has(r)) {
        at.set(r, 0);
        const stage = r.u.stage && r.u.stage.build === end?.id ? own.length + 1 : 0;
        at.set(r, Math.max(stage, ...r.u.cost.map((s) => own.indexOf(s.id) + 1), ...before(r).map(level)));
      }
      return at.get(r)!;
    };
    order.forEach(level);
    const list = [undefined, ...own].map((vial, i): Band => ({ id: `${age}-${i}`, vial, list: order.filter((r) => level(r) === i) }));
    if (end) list.push({ id: `${age}-m`, monument: end, list: order.filter((r) => level(r) > own.length) });
    list.flatMap((b) => b.list).forEach((r, i) => r.rank = i + 1);
    return list.filter((b) => b.list.length);
  }

  const makers = rules.builds.filter((b) => b.workshop && !b.tableOf && !b.planet);
  const blockOf = (b: BuildDef) => blocks.find((x) => x.work === b);
  const recipes: Recipe[] = makers.map((b) => {
    const block = blockOf(b);
    return { id: b.id, maker: b, block, age: block?.age ?? b.age, in: b.workshop!.in, out: b.workshop!.out, seconds: b.workshop!.seconds };
  });
  const growths = quarters.flatMap((q) => (q.def.levels ?? []).filter((l) => l.gain === "size").map((l): Growth => ({ quarter: q, level: l.level, age: l.age ?? q.age, from: q.def.grows!.sizes![l.level - 2], to: q.def.grows!.sizes![l.level - 1], cost: l.cost, beds: l.beds })));

  return {
    rules, configs, ages, quarters, blocks, entries: [...entries, ...lone], researches, recipes, growths, vials, itemAge: born.items, questAge: born.objectives,
    build: (id) => builds.get(id ?? ""),
    item: (id) => names.get(id) ?? id,
    bands: (age) => bands.get(age) ?? [],
    quests: (age) => quests.get(age) ?? [],
    monument,
  };
}

/** The blocks of a quarter as its page lists them: those the age brings, and those it takes from the ages before. */
export function blocksAt(g: Guide, type: string, age: number): { fresh: GuideBlock[]; kept: GuideBlock[]; here?: Quarter; now?: Quarter } {
  const mine = g.blocks.filter((b) => b.type === type), here = g.quarters.find((q) => q.type === type && q.age === age);
  const now = g.quarters.filter((q) => q.type === type && q.age <= age).sort((a, b) => b.age - a.age)[0];
  return { fresh: mine.filter((b) => b.age === age), kept: here ? mine.filter((b) => b.age < age && b.used.includes(here)) : [], here, now };
}

/** The block of the same quarter a rule names (`asks`): a kind of the quarter, or a building it works as. */
export const namedBlock = (g: Guide, type: string, kind: string): GuideBlock | undefined =>
  g.blocks.find((b) => b.type === type && b.used.some((q) => q.def.grows?.kinds.some((k) => k.id === kind && k.name === b.name))) ?? g.blocks.find((b) => b.type === type && b.work?.id === kind);
