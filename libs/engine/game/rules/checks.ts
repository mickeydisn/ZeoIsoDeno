/** Checks across the whole rules file: conditions, chains, no dead end, no circle of knowledge. */
import { isObject } from "../../core/json.ts";
import { type Condition, type ObjectiveDef, OBJECTIVE_LINES, type Rules, type Stack } from "../types.ts";
import { itemAge } from "../sites/levels.ts";
import type { Reader } from "./reader.ts";

export interface CondCtx {
  itemIds: Set<string>;
  recipeIds: Set<string>;
  buildIds: Set<string>;
  unlockIds: Set<string>;
}

export function checkCondition(r: Reader, v: unknown, where: string, c: CondCtx): Condition | null {
  if (!isObject(v)) return (r.bad(where, "expected an object"), null);
  const n = () => Math.floor(r.num(v.n ?? 1, `${where}.n`, 1, 0, 1e6));
  const known = (id: unknown, set: Set<string>, what: string): string | null => {
    const s = r.str(id, `${where}.${what}`);
    if (!set.has(s)) return (r.bad(`${where}.${what}`, `unknown ${what} "${s}"`), null);
    return s;
  };
  switch (v.type) {
    case "produced": {
      const item = known(v.item, c.itemIds, "item");
      return item ? { type: "produced", item, n: n() } : null;
    }
    case "crafted": {
      const recipe = known(v.recipe, c.recipeIds, "recipe");
      return recipe ? { type: "crafted", recipe, n: n() } : null;
    }
    case "built": {
      const build = known(v.build, c.buildIds, "build");
      return build ? { type: "built", build, n: n() } : null;
    }
    case "grown": {
      const build = known(v.build, c.buildIds, "build");
      return build ? { type: "grown", build, n: n(), ...(typeof v.kind === "string" && v.kind ? { kind: v.kind } : {}) } : null;
    }
    case "lit": {
      if (v.build === undefined) return { type: "lit", n: n() };
      const build = known(v.build, c.buildIds, "build");
      return build ? { type: "lit", build, n: n() } : null;
    }
    case "population":
      return { type: "population", n: n() };
    case "employed":
      return { type: "employed", n: n() };
    case "unlocked": {
      const unlock = known(v.unlock, c.unlockIds, "unlock");
      return unlock ? { type: "unlocked", unlock } : null;
    }
    case "seen": {
      const item = known(v.item, c.itemIds, "item");
      return item ? { type: "seen", item } : null;
    }
    case "salvaged": {
      const build = known(v.build, c.buildIds, "build");
      return build ? { type: "salvaged", build } : null;
    }
    case "stage": {
      const build = known(v.build, c.buildIds, "build");
      return build ? { type: "stage", build, n: n() } : null;
    }
    case "age":
    case "highBridge":
    case "flags":
      return { type: v.type, n: n() };
    case "rate": {
      const item = known(v.item, c.itemIds, "item");
      return item ? { type: "rate", item, perMin: r.num(v.perMin, `${where}.perMin`, 1, 0, 1e6) } : null;
    }
    case "automated": {
      const items = r.list(v.items, `${where}.items`).filter((i): i is string => {
        const ok = typeof i === "string" && c.itemIds.has(i);
        if (!ok) r.bad(`${where}.items`, `unknown item ${JSON.stringify(i)}`);
        return ok;
      });
      return items.length ? { type: "automated", items, perMin: r.num(v.perMin, `${where}.perMin`, 1, 0, 1e6) } : null;
    }
  }
  return (r.bad(`${where}.type`, `unknown condition ${JSON.stringify(v.type)}`), null);
}

/** Each line is one chain: one head, `next` stays in the line, no loop. The side line "grow" has one chain per building. */
export function checkChains(r: Reader, objectives: ObjectiveDef[]) {
  const byId = new Map(objectives.map((o) => [o.id, o]));
  const referenced = new Set<string>();
  for (const o of objectives) {
    if (!o.next) continue;
    const t = byId.get(o.next);
    if (!t) r.bad(`objective ${o.id}`, `next "${o.next}" does not exist`);
    else if (t.line !== o.line) r.bad(`objective ${o.id}`, `next "${o.next}" is in another line`);
    else referenced.add(o.next);
  }
  for (const line of OBJECTIVE_LINES) {
    const mine = objectives.filter((o) => o.line === line);
    const heads = mine.filter((o) => !referenced.has(o.id));
    if (mine.length && (line === "grow" ? !heads.length : heads.length !== 1)) r.bad(`objectives line "${line}"`, `needs exactly one first objective, found ${heads.length}`);
    for (const h of heads) {
      const walked = new Set<string>();
      for (let cur: ObjectiveDef | undefined = h; cur; cur = cur.next ? byId.get(cur.next) : undefined) {
        if (walked.has(cur.id)) {
          r.bad(`objective ${cur.id}`, "loop in the chain");
          break;
        }
        walked.add(cur.id);
      }
    }
  }
}

/**
 * The game must never be stuck: everything a recipe, a build or a research asks for
 * must be possible to get again, from something that comes back (a plant that regrows,
 * or a recipe made only of such things). A rock that never comes back is fine as long
 * as the same item also comes from something that does.
 */
export function checkNoDeadEnd(r: Reader, rules: Rules) {
  const renewable = new Set<string>();
  // an ore deposit (`vox_ore_*`) never grows back, but the map scatters deposits without end: the next one is farther away, never missing
  for (const h of [...rules.harvest, ...(rules.planets ?? []).flatMap((p) => p.harvest ?? [])]) if (h.gives && (h.regrow !== null || h.label?.startsWith("vox_ore_"))) renewable.add(h.gives.id);
  for (const h of rules.harvest) if (h.also && h.regrow !== null) renewable.add(h.also.id);
  // a part of the capsule is found on the map, once
  for (const p of rules.parts ?? []) renewable.add(p.item);
  // and the villages and the second towns bring theirs for ever
  for (const n of rules.neighbours ?? []) for (const x of n.exchanges) renewable.add(x.give.id);
  for (const b of (rules.biomes ?? []).filter((b) => !b.world)) for (const g of b.gives) renewable.add(g.id);
  // what a recipe or a workshop makes from things that come back comes back too
  const makers: { in: Stack[]; out: Stack[] }[] = [
    ...rules.recipes.map((rec) => ({ in: rec.in, out: [rec.out] })),
    ...rules.builds.filter((b) => b.workshop).map((b) => b.workshop!),
  ];
  for (let changed = true; changed;) {
    changed = false;
    for (const m of makers) {
      if (!m.in.every((s) => renewable.has(s.id))) continue;
      for (const o of m.out) {
        if (!renewable.has(o.id)) {
          renewable.add(o.id);
          changed = true;
        }
      }
    }
  }
  // what is needed to build, to craft, or to open a build by research. The inputs of a workshop and
  // the cost of a research that opens no build are not: a mine that runs dry only stops its chain.
  const needed = new Set<string>();
  for (const rec of rules.recipes) rec.in.forEach((s) => needed.add(s.id));
  for (const b of rules.builds) b.cost.forEach((s) => needed.add(s.id));
  for (const u of rules.unlocks) if (u.effects.builds?.length) u.cost.forEach((s) => needed.add(s.id));
  for (const id of needed) {
    if (!renewable.has(id)) r.bad(`item ${id}`, "is needed but nothing that comes back gives it: the game could get stuck");
  }
}

/**
 * "Savoir sans cercle": the vials a research asks for must be makeable without that research and
 * without the ones that need it. Otherwise the research could never start.
 */
export function checkKnowledgeCircle(r: Reader, rules: Rules) {
  for (const u of rules.unlocks) {
    // the research itself and everything that (through `needs`) comes after it
    const closed = new Set([u.id]);
    for (let changed = true; changed;) {
      changed = false;
      for (const x of rules.unlocks) {
        const shutBuild = (b: string) => rules.unlocks.some((y) => closed.has(y.id) && y.effects.builds?.includes(b));
        const builds = x.needsBuilds ?? [];
        const noBuild = x.needsAny ? builds.length > 0 && builds.every(shutBuild) : builds.some(shutBuild);
        if (!closed.has(x.id) && ((x.needs ?? []).some((n) => closed.has(n)) || noBuild)) {
          closed.add(x.id);
          changed = true;
        }
      }
    }
    const shut = rules.unlocks.filter((x) => closed.has(x.id));
    const lockedBuilds = new Set(shut.flatMap((x) => x.effects.builds ?? []));
    const lockedOres = new Set(shut.flatMap((x) => x.effects.ores ?? []));
    // what can be had with all the rest of the game
    const have = new Set<string>();
    for (const h of rules.harvest) for (const g of [h.gives, h.also]) if (g && !lockedOres.has(g.id)) have.add(g.id);
    const tables = new Set(rules.builds.filter((b) => b.role === "table" && !lockedBuilds.has(b.id)).map((b) => b.id));
    const makers: { in: Stack[]; out: Stack[] }[] = [
      ...rules.recipes.filter((x) => x.at === "hand" || tables.has(x.at)).map((x) => ({ in: x.in, out: [x.out] })),
      ...rules.builds.filter((b) => b.workshop && !lockedBuilds.has(b.id)).map((b) => b.workshop!),
    ];
    for (const b of rules.builds) {
      if (b.extractor && !lockedBuilds.has(b.id) && !lockedOres.has(b.extractor.item)) have.add(b.extractor.item);
    }
    for (let changed = true; changed;) {
      changed = false;
      for (const m of makers) {
        if (!m.in.every((st) => have.has(st.id))) continue;
        for (const o of m.out) {
          if (!have.has(o.id)) {
            have.add(o.id);
            changed = true;
          }
        }
      }
    }
    for (const st of u.cost) {
      if (!have.has(st.id)) r.bad(`unlock ${u.id}`, `asks for "${st.id}", which cannot be made without this research (a circle)`);
    }
  }
}

/** A village of an age asks and gives only what that age has. */
export function checkVillageAges(r: Reader, rules: Rules) {
  // (a copy: the ages of the items are kept by rules, and these are not finished)
  const now = { ...rules };
  for (const v of rules.neighbours ?? []) {
    for (const x of v.exchanges) {
      for (const { id } of [x.want, x.give]) {
        if (itemAge(now, id) > v.age) r.bad(`neighbours "${v.id}"`, `exchanges "${id}" of age ${itemAge(now, id)}, but the village is of age ${v.age}`);
      }
    }
  }
}
