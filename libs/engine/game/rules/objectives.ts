/**
 * The objectives, orders, texts, start and text codes of a rules file (the last blocks before the cross-system checks).
 */
import type { RulesCtx } from "./context.ts";
import { REQUIRED_TEXTS } from "./context.ts";
import { isObject } from "../../core/json.ts";
import { type ObjectiveDef, type OrderDef, OBJECTIVE_LINES, type ObjectiveLine } from "../types.ts";
import { checkCondition } from "../rulesChecks.ts";

/** The objectives: each one a line of the story, a condition, and the next step. */
export function checkObjectives(ctx: RulesCtx): void {
  const { r, src, rules, itemIds, recipeIds, buildIds, unlockIds } = ctx;
  const objIds = new Set<string>();
  const condCtx = { itemIds, recipeIds, buildIds, unlockIds };
  r.list(src.objectives, "objectives").forEach((e, i) => {
    const w = `objectives[${i}]`;
    if (!isObject(e)) return r.bad(w, "expected an object");
    const id = r.str(e.id, `${w}.id`);
    if (!id || objIds.has(id)) return r.bad(w, `objective id "${id}" empty or twice`);
    const line = e.line as ObjectiveLine;
    if (!OBJECTIVE_LINES.includes(line)) return r.bad(`${w}.line`, `expected ${OBJECTIVE_LINES.join(", ")}`);
    const when = checkCondition(r, e.when, `${w}.when`, condCtx);
    if (!when) return;
    objIds.add(id);
    const o: ObjectiveDef = { id, line, text: r.str(e.text, `${w}.text`, id), when };
    if (e.next !== undefined) o.next = r.str(e.next, `${w}.next`);
    rules.objectives.push(o);
  });
}

/** The orders of the capsule (optional): an item at a rate, and the researches that may plan it. */
export function checkOrders(ctx: RulesCtx): void {
  const { r, src, rules, itemIds, unlockIds } = ctx;
  // orders of the capsule (optional)
  if (src.orders !== undefined) {
    const orders: OrderDef[] = [];
    const ids = new Set<string>();
    r.list(src.orders, "orders").forEach((e, i) => {
      const w = `orders[${i}]`;
      if (!isObject(e)) return r.bad(w, "expected an object");
      const id = r.str(e.id, `${w}.id`);
      if (!id || ids.has(id)) return r.bad(w, `order id "${id}" empty or twice`);
      ids.add(id);
      const item = typeof e.item === "string" && itemIds.has(e.item) ? e.item : "";
      if (!item) r.bad(`${w}.item`, `unknown item ${JSON.stringify(e.item)}`);
      const plans = r.list(e.plans, `${w}.plans`).filter((p): p is string => {
        const ok = typeof p === "string" && unlockIds.has(p);
        if (!ok) r.bad(`${w}.plans`, `unknown unlock ${JSON.stringify(p)}`);
        return ok;
      });
      orders.push({
        id,
        text: r.str(e.text, `${w}.text`, id),
        age: Math.floor(r.num(e.age, `${w}.age`, 1, 1, 100)),
        item,
        perMin: r.num(e.perMin, `${w}.perMin`, 1, 0.1, 1e6),
        seconds: r.num(e.seconds, `${w}.seconds`, 60, 1, 36000),
        plans,
      });
    });
    rules.orders = orders;
    for (const code of orders.length ? ["order_unknown", "order_busy", "order_none", "order_choose", "plan_unknown"] : []) {
      if (!isObject(src.texts) || !(code in src.texts)) r.bad(`texts.${code}`, "missing (the file has orders)");
    }
  }
}

/** The texts of the file: each one a string. */
export function checkTexts(ctx: RulesCtx): void {
  const { r, src, rules } = ctx;
  // texts
  if (isObject(src.texts)) {
    for (const [k, v] of Object.entries(src.texts)) {
      if (typeof v === "string") rules.texts[k] = v;
      else r.bad(`texts.${k}`, "expected a text");
    }
  } else r.bad("texts", "missing");
}

/** The start: the wreck beside the player. */
export function checkStart(ctx: RulesCtx): void {
  const { r, src, rules, buildIds } = ctx;
  // start: the wreck beside the player
  if (src.start !== undefined) {
    const st = isObject(src.start) ? src.start : {};
    if (!isObject(src.start)) r.bad("start", "expected an object");
    const wr = isObject(st.wreck) ? st.wreck : null;
    if (wr) {
      const build = typeof wr.build === "string" && buildIds.has(wr.build) ? wr.build : null;
      if (!build) r.bad("start.wreck.build", "unknown build");
      else rules.start = { wreck: { build, dx: Math.floor(r.num(wr.dx, "start.wreck.dx", 2, -50, 50)), dy: Math.floor(r.num(wr.dy, "start.wreck.dy", 0, -50, 50)) } };
    }
  }
}

/** The texts the game needs for the builds, the by-products and the ores, and the codes every file must have. */
export function checkTextCodes(ctx: RulesCtx): void {
  const { r, rules } = ctx;
  for (const code of REQUIRED_TEXTS) if (!(code in rules.texts)) r.bad(`texts.${code}`, "missing");
  for (const b of rules.builds) {
    const code = b.extractor?.fewCode;
    if (code && !(code in rules.texts)) r.bad(`texts.${code}`, `missing (used by ${b.id})`);
    if (b.extractor?.restPerMin) for (const k of ["seam_low", "seam_slow"]) if (!(k in rules.texts)) r.bad(`texts.${k}`, `missing (used by ${b.id})`);
    if (b.extractor?.vein && !("vein_empty" in rules.texts)) r.bad("texts.vein_empty", `missing (used by ${b.id})`);
  }

  // an ore that a research opens: in one research only, and the refusal needs its text
  const oreOf = new Map<string, string>();
  for (const u of rules.unlocks) {
    for (const item of u.effects.ores ?? []) {
      const other = oreOf.get(item);
      if (other) r.bad(`unlock ${u.id}`, `ore "${item}" is already opened by "${other}"`);
      else oreOf.set(item, u.id);
    }
  }
  if (rules.builds.some((b) => b.workshop?.byCap !== undefined) && !("byproduct_full" in rules.texts)) r.bad("texts.byproduct_full", "missing (some workshop has a by-product)");
  if (rules.builds.some((b) => b.workshop?.byCap !== undefined) && !("byproduct_near" in rules.texts)) r.bad("texts.byproduct_near", "missing (some workshop has a by-product)");
  if (oreOf.size && !("ore_unknown" in rules.texts)) r.bad("texts.ore_unknown", "missing (some research opens an ore)");
}
