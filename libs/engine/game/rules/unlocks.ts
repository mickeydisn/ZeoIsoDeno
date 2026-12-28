/**
 * The researches of a rules file, and the links between them, the recipes and the builds.
 */
import type { RulesCtx } from "./context.ts";
import { isObject } from "../../core/json.ts";
import { type UnlockDef } from "../types.ts";
import { checkCondition } from "../rulesChecks.ts";
import { stageWait } from "./quarters.ts";

/** The researches: what each one costs, opens and needs, and its automatic milestone. */
export function checkUnlocks(ctx: RulesCtx): void {
  const { r, src, rules, itemIds, buildIds, unlockIds } = ctx;
  r.list(src.unlocks, "unlocks").forEach((e, i) => {
    const w = `unlocks[${i}]`;
    if (!isObject(e)) return r.bad(w, "expected an object");
    const id = r.str(e.id, `${w}.id`);
    if (!id || unlockIds.has(id)) return r.bad(w, `unlock id "${id}" empty or twice`);
    unlockIds.add(id);
    const fx = isObject(e.effects) ? e.effects : {};
    if (!isObject(e.effects)) r.bad(`${w}.effects`, "expected an object");
    const effects: UnlockDef["effects"] = {};
    if (fx.brush !== undefined) effects.brush = Math.floor(r.num(fx.brush, `${w}.effects.brush`, 3, 1, 9));
    if (fx.carry !== undefined) effects.carry = Math.floor(r.num(fx.carry, `${w}.effects.carry`, 4, 1, 1000));
    if (fx.bag !== undefined) effects.bag = Math.floor(r.num(fx.bag, `${w}.effects.bag`, 12, 1, 200));
    if (fx.bridge !== undefined) effects.bridge = Math.floor(r.num(fx.bridge, `${w}.effects.bridge`, 2, 0, 100));
    if (fx.bridgeMax !== undefined) effects.bridgeMax = Math.floor(r.num(fx.bridgeMax, `${w}.effects.bridgeMax`, 16, 1, 500));
    if (fx.houses !== undefined) effects.houses = Math.floor(r.num(fx.houses, `${w}.effects.houses`, 1, 1, 100));
    if (fx.builders !== undefined) effects.builders = Math.floor(r.num(fx.builders, `${w}.effects.builders`, 1, 1, 100));
    if (fx.fed !== undefined) {
      const f = isObject(fx.fed) ? fx.fed : {};
      const item = r.str(f.item, `${w}.effects.fed.item`);
      if (!itemIds.has(item)) r.bad(`${w}.effects.fed.item`, `unknown item "${item}"`);
      effects.fed = { item, bonus: r.num(f.bonus, `${w}.effects.fed.bonus`, 0.25, 0.01, 10) };
      if (f.slow !== undefined) effects.fed.slow = r.num(f.slow, `${w}.effects.fed.slow`, 0.1, 0.01, 0.9);
    }
    if (fx.ores !== undefined) {
      effects.ores = r.list(fx.ores, `${w}.effects.ores`).filter((i): i is string => {
        const ok = typeof i === "string" && itemIds.has(i);
        if (!ok) r.bad(`${w}.effects.ores`, `unknown item ${JSON.stringify(i)}`);
        return ok;
      });
    }
    if (fx.tools !== undefined) {
      effects.tools = r.list(fx.tools, `${w}.effects.tools`).filter((i): i is string => {
        const ok = typeof i === "string" && !!rules.items.find((x) => x.id === i)?.tool;
        if (!ok) r.bad(`${w}.effects.tools`, `not a tool ${JSON.stringify(i)}`);
        return ok;
      });
    }
    if (fx.walk !== undefined) effects.walk = r.num(fx.walk, `${w}.effects.walk`, 0.4, 0.01, 10);
    if (fx.posts !== undefined) effects.posts = r.num(fx.posts, `${w}.effects.posts`, 0.5, 0.01, 10);
    if (fx.builds !== undefined) {
      effects.builds = r.list(fx.builds, `${w}.effects.builds`).filter((b): b is string => {
        const ok = typeof b === "string" && buildIds.has(b);
        if (!ok) r.bad(`${w}.effects.builds`, `unknown build ${JSON.stringify(b)}`);
        return ok;
      });
    }
    const needs = e.needs === undefined ? [] : r.list(e.needs, `${w}.needs`).filter((n): n is string => typeof n === "string");
    const needsBuilds = e.needsBuilds === undefined ? [] : r.list(e.needsBuilds, `${w}.needsBuilds`).filter((b): b is string => {
      const ok = typeof b === "string" && buildIds.has(b);
      if (!ok) r.bad(`${w}.needsBuilds`, `unknown build ${JSON.stringify(b)}`);
      return ok;
    });
    const group = e.group === undefined ? [] : r.list(e.group, `${w}.group`).filter((n): n is string => typeof n === "string");
    rules.unlocks.push({
      id,
      name: r.str(e.name, `${w}.name`, id),
      text: r.optStr(e.text, `${w}.text`),
      cost: r.stacks(e.cost, `${w}.cost`, itemIds),
      ...(e.start === true ? { start: true as const } : {}),
      ...(needs.length ? { needs } : {}),
      ...(needsBuilds.length ? { needsBuilds } : {}),
      ...(e.needsAny === true && needsBuilds.length ? { needsAny: true } : {}),
      ...(group.length ? { group } : {}),
      ...stageWait(r, e.stage, `${w}.stage`, rules),
      ...(e.age !== undefined ? { age: Math.floor(r.num(e.age, `${w}.age`, 1, 1, 99)) } : {}),
      seconds: r.num(e.seconds, `${w}.seconds`, 3, 0.1, 600),
      effects,
    });
    if (e.start !== undefined && (e.start !== true || rules.unlocks.at(-1)!.cost.length || needs.length || needsBuilds.length || e.auto !== undefined)) {
      r.bad(`${w}.start`, "`true`, for a research with no cost, no need and no milestone");
    }
    if (e.auto !== undefined) {
      // a production milestone (a build or an unlock it names must come before in the file)
      const when = checkCondition(r, e.auto, `${w}.auto`, { itemIds, recipeIds: new Set(), buildIds, unlockIds });
      if (when) rules.unlocks[rules.unlocks.length - 1].auto = when;
    }
  });
}

/** The links between researches, recipes and builds: each name must exist, and no research may loop. */
export function checkUnlockLinks(ctx: RulesCtx): void {
  const { r, rules, buildIds, unlockIds } = ctx;
  for (const rec of rules.recipes) {
    if (rec.needs !== undefined && !unlockIds.has(rec.needs)) r.bad(`recipe ${rec.id}`, `needs "${rec.needs}", which does not exist`);
  }
  for (const b of rules.builds) {
    for (const k of b.grows?.kinds ?? []) {
      const of = k.gives?.work && rules.builds.find((q) => q.id === k.gives!.work!.build);
      if (k.gives?.work && (!of || of.grows)) r.bad(`build ${b.id}`, `kind "${k.id}" works as "${k.gives.work.build}", which is not a building that works`);
      else if (k.gives?.work?.worked && of && of.role !== "table") r.bad(`build ${b.id}`, `kind "${k.id}": \`worked\` is for a craft table, not "${of.id}"`);
    }
    if (b.countsAs && !buildIds.has(b.countsAs)) r.bad(`build ${b.id}`, `countsAs "${b.countsAs}", which does not exist`);
    for (const k of b.grows?.kinds ?? []) if (k.unlock && !unlockIds.has(k.unlock)) r.bad(`build ${b.id}`, `kind "${k.id}" needs "${k.unlock}", which does not exist`);
  }
  // the researches that a research needs must exist, and not loop
  for (const u of rules.unlocks) {
    for (const n of u.needs ?? []) {
      if (!unlockIds.has(n)) r.bad(`unlock ${u.id}`, `needs "${n}", which does not exist`);
      else if (n === u.id) r.bad(`unlock ${u.id}`, "needs itself");
    }
    for (const n of u.group ?? []) {
      if (!unlockIds.has(n)) r.bad(`unlock ${u.id}`, `group "${n}", which does not exist`);
      else if (n === u.id || u.needs?.includes(n)) r.bad(`unlock ${u.id}`, `group "${n}": a research cannot be both optional and needed`);
    }
  }
  for (const u of rules.unlocks) {
    const seen = new Set<string>();
    for (const todo = [...(u.needs ?? [])]; todo.length;) {
      const id = todo.pop()!;
      if (id === u.id) {
        r.bad(`unlock ${u.id}`, "needs itself through other researches (a loop)");
        break;
      }
      if (seen.has(id)) continue;
      seen.add(id);
      todo.push(...(rules.unlocks.find((x) => x.id === id)?.needs ?? []));
    }
  }
}
