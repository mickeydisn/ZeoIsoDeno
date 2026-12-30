/** The checks on top of the fixpoint: references, items, what cannot be had, goals and tutorial. */
import { monumentsOf } from "../rulesLookup.ts";
import { isObject } from "../../core/json.ts";
import { DEFAULT_SETTINGS } from "../rulesDefaults.ts";
import { OBJECTIVE_LINES, type ObjectiveDef, type Stack } from "../types.ts";
import { blockers, conditionNeeds, cycles, key, KINDS, type Model, publicId, rootFinder, said } from "./reach.ts";
import type { AnalyzeOptions, Emit, Rules } from "./types.ts";

const bare = (node: string) => node.startsWith("age:") ? node : node.slice(node.indexOf(":") + 1);

/** What the reader of the rules found (rules.ts): it drops a bad entry, so these come first. */
export function readerIssues(emit: Emit, problems: string[], raw: unknown) {
  const goals = rawGoals(raw);
  for (const p of problems) {
    const code = / twice|empty or twice/.test(p) ? "duplicate_id" : /unknown (item|build|recipe|unlock|research|planet|biome)|does not exist/.test(p) ? "dangling_reference" : "rules_check";
    const ref = /^(?:item|build|recipe|unlock|objective|part) ([\w-]+)/.exec(p)?.[1] ?? /"([\w-]+)"/.exec(p)?.[1];
    // the objective the reader drops for it: what breaks in its chain names it
    const goal = goals[Number(/^objectives\[(\d+)\]/.exec(p)?.[1] ?? NaN)]?.id;
    emit("error", code, p, [...new Set([ref, goal].filter((x): x is string => !!x))]);
  }
}

const rawGoals = (raw: unknown): { id: string; line?: string; planet?: string }[] =>
  isObject(raw) && Array.isArray(raw.objectives) ? raw.objectives : [];

/** References the reader does not check. */
export function extraReferences(emit: Emit, rules: Rules, raw: unknown) {
  const has = {
    item: new Set(rules.items.map((i) => i.id)),
    build: new Set(rules.builds.map((b) => b.id)),
    unlock: new Set(rules.unlocks.map((u) => u.id)),
  };
  const need = (kind: keyof typeof has, id: unknown, where: string, from: string) => {
    if (typeof id === "string" && !has[kind].has(id)) emit("error", "dangling_reference", `${where}: unknown ${kind} "${id}"`, [from, id]);
  };
  for (const p of rules.planets ?? []) for (const b of p.without ?? []) need("build", b, `planet ${p.id} without`, p.id);
  for (const h of rules.harvest) need("unlock", h.bonus?.needs, `harvest ${h.sheet}/${h.label ?? ""} bonus.needs`, h.bonus?.id ?? h.sheet);
  for (const b of rules.builds) {
    need("build", b.near?.of, `build ${b.id} near.of`, b.id);
    for (const only of b.boost?.only ?? []) need("build", only, `build ${b.id} boost.only`, b.id);
    if (b.planter && !rules.harvest.some((h) => h.sheet === b.planter!.sheet && (h.label === b.planter!.label || h.label === undefined || h.label.endsWith("*") && b.planter!.label.startsWith(h.label.slice(0, -1))))) {
      emit("error", "dangling_reference", `build ${b.id} plants "${b.planter.label}", which no harvest rule takes`, [b.id], b.age);
    }
  }
  need("build", rules.settings.viaduct?.build, "settings.viaduct.build", String(rules.settings.viaduct?.build));
  need("unlock", rules.settings.highBridge?.needs, "settings.highBridge.needs", String(rules.settings.highBridge?.needs));
  // only what the file itself writes: the default kinds name items a small set of rules may not have
  const settings = isObject(raw) && isObject(raw.settings) ? raw.settings : {};
  // the reader silently drops an unknown food
  for (const f of Array.isArray(settings.foods) ? settings.foods : []) need("item", f, "settings.foods", String(f));
  for (const [kind, p] of Object.entries(isObject(settings.pathKinds) ? settings.pathKinds : {})) {
    const item = (p as { item?: string }).item;
    // a checked `Rules` carries the default kinds too: they are not the file's
    if (item !== (DEFAULT_SETTINGS.pathKinds as Record<string, { item?: string }>)[kind]?.item) need("item", item, `settings.pathKinds.${kind}`, kind);
  }
}

/** The ids of the items some rule asks for, takes, or counts. */
function consumers(rules: Rules): Set<string> {
  const out = new Set<string>();
  const use = (...lists: (readonly Stack[] | undefined)[]) => lists.forEach((l) => l?.forEach((s) => out.add(s.id)));
  const one = (id: string | undefined) => id && out.add(id);
  rules.recipes.forEach((r) => use(r.in));
  for (const b of rules.builds) {
    use(b.cost, b.workshop?.in, b.herd?.buy, ...(b.stages ?? []).map((s) => s.cost));
    one(b.workshop?.aux?.item);
    one(b.power?.fuel?.item);
    one(b.planter?.item);
  }
  rules.unlocks.forEach((u) => (use(u.cost), one(u.effects.fed?.item)));
  rules.harvest.forEach((h) => one(h.tool?.item));
  (rules.orders ?? []).forEach((o) => one(o.item));
  for (const c of [...rules.objectives.map((o) => o.when), ...rules.unlocks.flatMap((u) => u.auto ? [u.auto] : [])]) {
    if ("item" in c) one(c.item);
    if ("items" in c) c.items.forEach(one);
  }
  (rules.neighbours ?? []).forEach((n) => use(n.wants));
  (rules.townLevels ?? []).forEach((l) => use(l.wants));
  (rules.links ?? []).forEach((l) => use(l.cost));
  (rules.levelCosts ?? []).forEach((l) => Object.values(l).forEach((v) => Array.isArray(v) && use(v as Stack[])));
  use(rules.launch?.needs, rules.settings.highBridge?.cost, rules.settings.canal?.cost, rules.settings.canal?.deep);
  (rules.parts ?? []).forEach((p) => (one(p.fixed), one(p.item)));
  one(rules.travel?.item);
  (rules.settings.foods ?? []).forEach(one);
  Object.values(rules.settings.pathKinds ?? {}).forEach((p) => one((p as { item?: string }).item));
  return out;
}

/**
 * The roots to name on an issue about `ids` that waits for `lacks`; undefined when it is a root itself.
 * A thing inside a root circle follows from it: the `dependency_cycle` issue is the root.
 */
function causes(find: (node: string) => string[], lacks: string[], ids: string[]): string[] | undefined {
  const all = [...new Set(lacks.flatMap(find))];
  const others = all.filter((x) => !ids.includes(x));
  return others.length ? all : undefined;
}

export function itemChecks(emit: Emit, rules: Rules, m: Model) {
  const used = consumers(rules);
  const asked = new Set([...m.ways.values()].flat().flatMap((w) => w.needs).filter((n) => n.startsWith("lasting:")));
  for (const o of rules.objectives) conditionNeeds(rules, o.when, m.ask).forEach((n) => n.startsWith("lasting:") && asked.add(n));
  for (const i of rules.items) {
    const sources = m.ways.get(key("item", i.id))?.length ?? 0, isUsed = used.has(i.id) || !!i.tool;
    if (!sources && !used.has(i.id)) emit("warning", "isolated_item", `item "${i.id}" is linked to nothing: no source and no use`, [i.id]);
    else if (!sources) emit("error", "never_producible", `item "${i.id}" is asked for but nothing produces it`, [i.id]);
    else if (asked.has(`lasting:${i.id}`) && !m.ways.has(`lasting:${i.id}`)) emit("error", "never_producible", `item "${i.id}" is only given once, and more of it is asked for than that`, [i.id]);
    else if (!isUsed) emit("warning", "never_used", `item "${i.id}" can be had but no rule uses it`, [i.id]);
  }
}

/** The things that never come, each with what it waits for; then the circles among them. */
export function unreachable(emit: Emit, rules: Rules, m: Model, opts: AnalyzeOptions) {
  const ageOf = new Map<string, number>([
    ...rules.builds.map((b) => [key("build", b.id), b.age] as const),
    ...rules.unlocks.flatMap((u) => u.age ? [[key("unlock", u.id), u.age] as const] : []),
    ...(rules.orders ?? []).map((o) => [key("order", o.id), o.age] as const),
  ]);
  const find = rootFinder(m);
  const why = (node: string) => {
    const list = m.ways.get(node) ?? [];
    if (!list.length) return "nothing gives it";
    const lacks = list.map((w) => {
      const l = w.needs.filter((n) => !m.reach.has(n)).map(said);
      return l.length ? l.join(" + ") : `age ${w.age}`;
    });
    return `waits for ${[...new Set(lacks)].slice(0, 3).join(" or ")}`;
  };
  for (const node of m.ways.keys()) {
    const kind = node.slice(0, node.indexOf(":"));
    if (!KINDS.includes(kind) || kind === "objective" || m.reach.has(node)) continue;
    // goalChecks tells of an order no building serves
    if (kind === "order" && (rules.orders ?? []).some((o) => key("order", o.id) === node && !m.automatic.has(o.item))) continue;
    // an item with no source is told by itemChecks; a wreck is not built
    if (kind === "item" && !m.ways.get(node)!.length) continue;
    if (kind === "build" && opts.wreck === false && rules.builds.find((b) => key("build", b.id) === node)?.salvage) continue;
    emit("error", `unreachable_${kind}`, `${kind} "${bare(node)}" can never be had: ${why(node)}`, [bare(node)], kind === "age" ? Number(node.slice(4)) : ageOf.get(node), causes(find, blockers(m, node), [publicId(node)!]));
  }
  for (const group of cycles(m.ways, m.reach)) {
    const named = [...new Set(group.map((n) => n.replace(/^lasting:/, "item:")).filter((n) => KINDS.includes(n.slice(0, n.indexOf(":")))))];
    const refs = [...new Set(named.map(bare))];
    if (named.length > 1) emit("error", "dependency_cycle", `these wait for one another: ${named.reverse().join(" -> ")}`, refs, undefined, causes(find, group, refs));
  }
}

/** The chains of objectives (three lines, per planet) and the orders of the capsule. */
export function goalChecks(emit: Emit, rules: Rules, m: Model, raw: unknown) {
  const byId = new Map(rules.objectives.map((o) => [o.id, o]));
  const find = rootFinder(m);
  const ageOf = (o: ObjectiveDef) => Number(m.reach.get(key("objective", o.id))?.firstAge ?? NaN);
  const dropped = rawGoals(raw).filter((g) => !byId.has(g.id));
  for (const o of rules.objectives) {
    if (m.reach.has(key("objective", o.id))) continue;
    const missing = blockers(m, key("objective", o.id));
    emit("error", "goal_unachievable", `objective "${o.id}" (line ${o.line}) can never be done: ${missing.map(said).join(", ")}; the line stops there`, [o.id], undefined,
      // a condition that can never hold ("never:") is the objective's own fault
      causes(find, missing.filter((n) => !n.startsWith("never:")), [o.id]));
  }
  let unchecked = 0;
  for (const planet of new Set(rules.objectives.map((o) => o.planet))) {
    for (const line of OBJECTIVE_LINES) {
      const mine = rules.objectives.filter((o) => o.line === line && o.planet === planet);
      const named = new Set(mine.map((o) => o.next));
      // one chain, but for the side line "grow" which has one per building
      const heads = mine.filter((x) => !named.has(x.id)).slice(0, line === "grow" ? undefined : 1);
      const chains = heads.map((head) => {
        const chain: ObjectiveDef[] = [];
        for (let o: ObjectiveDef | undefined = head; o && !chain.includes(o); o = o.next ? byId.get(o.next) : undefined) chain.push(o);
        return chain;
      });
      const gone = dropped.filter((g) => g.line === line && g.planet === planet).map((g) => g.id);
      for (const o of mine) {
        if (!chains.some((c) => c.includes(o))) emit("error", "goal_orphan", `objective "${o.id}" (line ${line}) is never shown: the chain does not lead to it`, [o.id], undefined, gone.length ? gone : undefined);
      }
      // the age the player has for sure when a step is shown: the one the steps before it asked for, or opened
      const had = new Map<string, number>();
      for (const chain of chains) {
        let top = 0;
        const raised = new Set<string>();
        for (const o of chain) {
          had.set(o.id, top);
          const w = o.when, up = w.type === "built" ? rules.builds.find((b) => b.id === w.build)?.ageUp : undefined;
          if (w.type === "built") raised.add(w.build);
          // an age comes once all its monuments stand
          const opens = up !== undefined && monumentsOf(rules, up).every((m) => raised.has(m.id)) ? up : undefined;
          top = Math.max(top, ageOf(o) || 0, opens ?? 0);
        }
      }
      // a step that needs a later age than the player has holds back the one right after it, if that one needs
      // less; the pieces of a broken chain are read too, but nothing is said across the break, nor of a step
      // whose age is not known
      for (const before of mine) {
        const o = before.next ? byId.get(before.next) : undefined;
        const age = ageOf(before), then = o ? ageOf(o) : NaN;
        if (before.next && (Number.isNaN(age) || Number.isNaN(then))) unchecked++;
        else if (o && age > then && age > (had.get(before.id) ?? 0)) emit("warning", "goal_age_order", `objective "${before.id}" (line ${line}) needs age ${age} but holds back "${o.id}", which needs age ${then} only`, [before.id, o.id], age);
      }
    }
  }
  if (unchecked) emit("info", "goal_order_incomplete", `the order of the goals could not be fully checked: ${unchecked} steps are broken or out of reach (see the errors)`, []);
  const helps = Object.keys(rules.texts).some((k) => k.startsWith("quest_help_"));
  for (const type of helps ? new Set(rules.objectives.map((o) => o.when.type)) : []) {
    if (!(`quest_help_${type}` in rules.texts)) emit("info", "missing_text", `no text "quest_help_${type}" for the quest journal`, [`quest_help_${type}`]);
  }
  for (const o of rules.orders ?? []) {
    if (!m.automatic.has(o.item)) emit("error", "order_unachievable", `order "${o.id}" asks for a rate of "${o.item}", which no building brings in`, [o.id, o.item], o.age, causes(find, [`auto:${o.item}`], [o.id]));
    if (!o.plans.length) emit("warning", "order_without_plan", `order "${o.id}" offers no research: it is never shown`, [o.id], o.age);
  }
}

/** The steps of the tutorial, which runs in the first age only (libs/web/gameUi/tutorial.ts). */
export function tutorialChecks(emit: Emit, rules: Rules, m: Model, opts: AnalyzeOptions, raw: unknown) {
  const steps = opts.tutorial ?? [];
  if (!steps.length) return;
  const byId = new Map(rules.objectives.map((o) => [o.id, o]));
  const chain: string[] = [];
  const minute = rules.objectives.filter((o) => o.line === "minute" && !o.planet), named = new Set(minute.map((o) => o.next));
  for (let o = minute.find((x) => !named.has(x.id)); o && !chain.includes(o.id); o = o.next ? byId.get(o.next) : undefined) chain.push(o.id);
  const dropped = rawGoals(raw).filter((g) => g.line === "minute" && !g.planet && !byId.has(g.id)).map((g) => g.id);
  const seen = new Set<string>();
  const find = rootFinder(m);
  let at = -1;
  for (const st of steps) {
    if (seen.has(st.id)) emit("error", "duplicate_id", `tutorial step "${st.id}" twice`, [st.id], 1);
    seen.add(st.id);
    for (const code of [`tuto_${st.id}`, `tuto_${st.id}_do`]) {
      if (!(code in rules.texts)) emit("warning", "missing_text", `tutorial step "${st.id}" has no text "${code}"`, [code], 1);
    }
    if (st.quest) {
      const i = chain.indexOf(st.quest);
      if (i < 0) emit("error", "tutorial_dangling", `tutorial step "${st.id}" follows "${st.quest}", which is not in the minute line`, [st.id, st.quest], 1,
        dropped.length && rawGoals(raw).some((g) => g.id === st.quest) ? dropped : undefined);
      else if (i < at) emit("warning", "tutorial_order", `tutorial step "${st.id}" comes after steps whose objectives follow "${st.quest}" in the chain`, [st.id, st.quest], 1);
      else at = i;
    }
    const wants: [string, string | undefined, string][] = [
      ["build", st.build, "build"], ["recipe", st.recipe, "recipe"], ["unlock", st.unlock, "unlock"], ["item", st.gather?.id, "item"],
      ["objective", st.quest && byId.has(st.quest) ? st.quest : undefined, "objective"],
    ];
    for (const [kind, id] of wants) {
      if (id === undefined) continue;
      const node = `${kind}:${id}`;
      if (!m.ways.has(node)) emit("error", "tutorial_dangling", `tutorial step "${st.id}": unknown ${kind} "${id}"`, [st.id, id], 1);
      else if (m.reach.get(node)?.firstAge !== String(rules.age)) {
        emit("error", "tutorial_unachievable", `tutorial step "${st.id}": ${kind} "${id}" cannot be had in the first age`, [st.id, id], rules.age, m.reach.has(node) ? undefined : causes(find, [node], [st.id]));
      }
    }
  }
}

