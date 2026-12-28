/**
 * The one "to do" line, in data only (no page): one verb, one thing, a count, and what to point at.
 * The first steps are those of the tutorial; after them it works backwards from the next goal (the
 * step-by-step quest, else the monument of the next age) down to the first thing that can be done now.
 * A thing that stands still gives a second line: why, and how to repair.
 */
import { inCapOf } from "@iso-engine/game/workshopStock.ts";
import { goalBuild } from "@iso-engine/game/ageGoal.ts";
import { missingBuilds } from "@iso-engine/game/research.ts";
import { growMissing } from "@iso-engine/game/growing.ts";
import { partsFor } from "@iso-engine/game/rulesAnalysis/quarters.ts";
import { progressOf } from "@iso-engine/game/objectives.ts";
import { isFire } from "@iso-engine/game/arrivals.ts";
import { bedsOf } from "@iso-engine/game/walking.ts";
import { count as inBag } from "@iso-engine/game/inventory.ts";
import { availableBuilds } from "@iso-engine/game/state.ts";
import { takesHands } from "@iso-engine/game/handHelp.ts";
import { HOME, planetOf } from "@iso-engine/game/planets.ts";
import { currentObjective } from "@iso-engine/game/objectives.ts";
import { waitingStage } from "@iso-engine/game/building.ts";
import { difficultyOf } from "@iso-engine/game/difficulty.ts";
import { lessonColour } from "@iso-engine/game/research.ts";
import { feteAsked, feteMinutes, shopClosed } from "@iso-engine/game/street.ts";
import { stockOf } from "@iso-engine/game/roads.ts";
import { missingInput } from "@iso-engine/game/workshops.ts";
import { buildOf, givesItem, nameOf, openBuilds, say as sayText, unlockOf, wordOf } from "@iso-engine/game/rules.ts";
import type { BuildDef, Condition, GameState, Rules, Stack } from "@iso-engine/game/types.ts";
import { depotsFull } from "./alerts.ts";
import { campLacks, worldCards } from "./travel/travelData.ts";
import { guide, type Guide } from "./tutorial.ts";

export interface Todo {
  /** The line: "Ramasse Bois". */
  line: string;
  have?: number;
  need?: number;
  /** Item whose picture is shown. */
  icon?: string;
  /** Action of settings.ts whose key is shown, or "click". */
  key?: string;
  /** What the arrow points at: the nearest source of an item, or a placed building. */
  item?: string;
  place?: number;
  /** A research to choose: "Voir" opens the researches. */
  research?: string;
  /** Squares of the windows to light up. */
  marks: string[];
  /** The line in two, for a screen that says them apart: what to do, and where or how (absent: the line is the act). */
  act?: string;
  where?: string;
}

const MAX_DEPTH = 8;
/** Under this many pieces, picking by hand is quicker than building a post. */
const BY_HAND = 30;

/** The line, and its two parts. */
const parts = (act: string, sep: string, where: string, end = "") => ({ line: `${act}${sep}${where}${end}`, act, where: `${where[0].toUpperCase()}${where.slice(1)}` });
/** The same with words before it: they go with the place. */
const led = (lead: string, todo: Todo): Todo => ({ ...todo, line: `${lead} ${todo.line}`, ...(todo.act ? { where: `${lead} ${todo.where}` } : { act: todo.line, where: lead }) });

const scaled = (s: GameState, rules: Rules, list: Stack[]) =>
  list.map((c) => ({ id: c.id, n: Math.max(1, Math.round(c.n * difficultyOf(s, rules).cost)) }));

/** The first thing to do to have `n` of `item`, or null when it is there. */
function obtain(s: GameState, rules: Rules, item: string, n: number, depth = 0): Todo | null {
  const have = stockOf(s, rules, item);
  if (have >= n) return null;
  const name = nameOf(rules, item), count = { have, need: n, icon: item, marks: [] as string[] };
  const byHand = rules.harvest.some((h) => givesItem(h, item));
  // those that make it first, then those that leave it as a by-product
  const makers = rules.builds.filter((b) => !b.tableOf && (!b.hidden || partsFor(rules, b.id).length > 0) && (b.extractor?.item === item || b.workshop?.out.some((o) => o.id === item)) && (!b.planet || b.planet === s.planet))
    .sort((a, b) => Number(!!a.workshop && a.workshop.out[0]?.id !== item) - Number(!!b.workshop && b.workshop.out[0]?.id !== item));
  const open = openBuilds(s, rules);
  const maker = makers.find((b) => s.placed.some((p) => p.build === b.id && p.built)) ?? makers.find((b) => open.includes(b));
  // picked here and there while cutting or cueing something common: better told than one rare plant far away (roots)
  const common = rules.harvest.find((h) => h.find?.id === item)?.gives?.id;
  if (common && (!maker || n - have <= BY_HAND)) return { ...count, ...parts(`Ramasse : ${wordOf(rules, common)}`, ", ", `pour trouver : ${name}`), item: common, key: "click" };
  if (byHand && (!maker || n - have <= BY_HAND)) return { ...count, ...parts(`Ramasse : ${name}`, " (", "suis la flèche", ")"), item, key: "click" };
  const recipe = rules.recipes.find((r) => r.out.id === item && !r.optional && (!r.needs || s.unlocks.includes(r.needs)));
  if (recipe && depth < MAX_DEPTH) {
    if (s.queue.some((j) => j.recipe === recipe.id)) return { ...count, line: `Attends : ${name} se fabrique dans ton sac` };
    const table = recipe.at === "hand" ? undefined : s.placed.find((p) => (p.build === recipe.at || rules.builds.some((b) => b.id === p.build && b.tableOf === recipe.at)) && p.built);
    if (recipe.at !== "hand" && !table) return build(s, rules, recipe.at, depth + 1);
    const batches = Math.ceil((n - have) / recipe.out.n);
    for (const c of recipe.in) {
      const first = obtain(s, rules, c.id, c.n * Math.min(batches, 5), depth + 1);
      if (first) return first;
    }
    const where = table ? `près de : ${rules.builds.find((b) => b.id === table.build)?.name}` : "dans ton sac";
    return { ...count, ...parts(`Fabrique : ${name}`, " ", where), key: "sac", place: table?.id, marks: [`[data-craft=${recipe.id}]`] };
  }
  if (maker && depth < MAX_DEPTH) {
    const placed = s.placed.find((p) => p.build === maker.id && p.built);
    if (!placed) return build(s, rules, maker.id, depth + 1);
    for (const c of maker.workshop?.in ?? []) {
      const first = obtain(s, rules, c.id, c.n * 2, depth + 1);
      if (first) return first;
    }
    const more = rules.settings.handHelp ? handsOn(s, rules, maker, name) : null;
    if (more) return { ...count, ...more };
    // on another world few people dig: what the workshop lacks comes first
    const lack = s.planet && rules.settings.lively && maker.workshop ? missingInput(placed, maker.workshop) : null;
    if (lack && !stockOf(s, rules, lack)) return obtain(s, rules, lack, inCapOf(s, rules, placed, lack), depth + 1);
    return { ...count, ...parts(`Attends : ${name}`, ", ", `fait à : ${maker.name}`), place: placed.id };
  }
  // closed by a research
  const gate = rules.unlocks.find((u) => !s.unlocks.includes(u.id) && (u.effects.ores?.includes(item) || makers.some((b) => u.effects.builds?.includes(b.id))));
  if (gate && depth < MAX_DEPTH) return research(s, rules, gate.id, depth + 1);
  if (byHand) return { ...count, ...parts(`Ramasse : ${name}`, " (", "suis la flèche", ")"), item, key: "click" };
  if (makers[0] && depth < MAX_DEPTH) return build(s, rules, makers[0].id, depth + 1);
  const found = rules.harvest.find((h) => h.find?.id === item)?.gives?.id;
  if (found) return { ...count, ...parts(`Ramasse : ${wordOf(rules, found)}`, ", ", `pour trouver : ${name}`), item: found, key: "click" };
  return { ...count, ...parts(`Cherche : ${name}`, " (", "dehors, autour du village", ")") };
}

/** The first thing to do to have `def` as a piece of a composed building; null: none holds it. */
function pieceOf(s: GameState, rules: Rules, def: BuildDef, depth: number): Todo | null {
  const holding = partsFor(rules, def.id).filter((p) => def.role !== "house" || p.quarter.age >= def.age);
  if (!holding.length || depth >= MAX_DEPTH) return null;
  const known = holding.filter((p) => !p.kind.unlock || s.unlocks.includes(p.kind.unlock));
  if (!known.length) return research(s, rules, holding[0].kind.unlock!, depth + 1);
  const open = availableBuilds(s, rules);
  const part = known.find((p) => s.placed.some((q) => q.build === p.quarter.id)) ?? known.find((p) => open.includes(p.quarter)) ?? known[0];
  const home = s.placed.find((p) => p.build === part.quarter.id && p.built);
  if (!home) return build(s, rules, part.quarter.id, depth + 1);
  const ordered = home.grow?.order?.units.some((u) => u.kind === part.kind.id);
  for (const c of ordered ? growMissing(rules, home, home.input) : scaled(s, rules, part.kind.cost)) {
    const first = obtain(s, rules, c.id, c.n, depth + 1);
    if (first) return first;
  }
  return { ...parts(ordered ? "Apporte de quoi faire" : "Ajoute", ` : ${part.kind.name}`, ", ", `dans : ${part.quarter.name}`), place: home.id, marks: [] };
}

/** The first thing to do to have the building `id` standing. */
function build(s: GameState, rules: Rules, id: string, depth = 0): Todo {
  const def = buildOf(rules, id) as BuildDef, name = def.name;
  // one the player no longer puts down alone: its piece of a composed building
  if (def.hidden && !s.placed.some((p) => p.build === id)) {
    const piece = pieceOf(s, rules, def, depth);
    if (piece) return piece;
  }
  const site = s.placed.find((p) => p.build === id && !p.built);
  if (site) {
    if (waitingStage(def, site)) {
      for (const c of scaled(s, rules, def.stages![site.stage!].cost)) {
        const first = obtain(s, rules, c.id, c.n, depth + 1);
        if (first) return first;
      }
    }
    const fete = feteAsked(s, rules);
    if (fete?.p.id === site.id && fete.have < fete.need) {
      // the work stands at 99 % until the town has its feast: a shop to open, or time
      const open = availableBuilds(s, rules), shops = open.filter((b) => b.shop), missing = shops.find((b) => !s.placed.some((p) => p.build === b.id));
      if (missing && depth < MAX_DEPTH) return build(s, rules, missing.id, depth + 1);
      const shut = s.placed.find((p) => shops.some((b) => b.id === p.build) && shopClosed(s, p));
      if (shut) return shut.built ? { line: `${buildOf(rules, shut.build)!.name} : ${shopClosed(s, shut)}`, key: "click", place: shut.id, marks: [] } : build(s, rules, shut.build, depth + 1);
      return { line: `Fête de la ville dans ${feteMinutes(s, rules)} min : elle finit ${name}`, have: fete.have, need: fete.need, place: site.id, marks: [] };
    }
    return { line: `Bâtis : ${name}`, have: Math.floor(site.progress * 100), need: 100, key: "click", place: site.id, marks: [] };
  }
  if (!availableBuilds(s, rules).includes(def)) {
    const gate = rules.unlocks.find((u) => u.effects.builds?.includes(id));
    if (gate && !s.unlocks.includes(gate.id) && depth < MAX_DEPTH) return research(s, rules, gate.id, depth + 1);
  }
  for (const c of scaled(s, rules, def.stages?.[0]?.cost ?? def.cost)) {
    const first = obtain(s, rules, c.id, c.n, depth + 1);
    if (first) return first;
  }
  return { line: `Pose : ${name}`, key: "construire", marks: [`[data-build=${id}]`] };
}

/** The first thing to do to get a research done. */
function research(s: GameState, rules: Rules, id: string, depth = 0): Todo {
  const u = unlockOf(rules, id)!;
  for (const need of u.needs ?? []) if (!s.unlocks.includes(need) && depth < MAX_DEPTH) return research(s, rules, need, depth + 1);
  const lack = missingBuilds(s, rules, u)[0];
  if (lack && depth < MAX_DEPTH) {
    const gate = rules.unlocks.find((x) => x.effects.builds?.includes(lack) && !s.unlocks.includes(x.id));
    return gate ? research(s, rules, gate.id, depth + 1) : { line: `Pour « ${u.name} », ouvre d’abord : ${buildOf(rules, lack)?.name ?? lack}`, marks: [] };
  }
  if (u.auto) return condition(s, rules, u.auto, depth + 1) ?? { line: `Continue : ${u.name}`, marks: [] };
  const run = s.research?.unlock === id ? s.research : null;
  const colour = lessonColour(u, run ?? { unlock: id, fed: {}, acc: 0 });
  if (colour) {
    const left = colour.n - (run?.fed[colour.id] ?? 0);
    const first = obtain(s, rules, colour.id, Math.min(left, 5), depth + 1);
    if (first) return first;
  }
  if (!run) return { ...parts(`Recherche : ${u.name}`, " (", "ouvre les recherches", ")"), key: "recherche", research: id, marks: [`[data-start=${id}]`, `[data-id=${id}]`] };
  // lessons are given with a vial in the bag, or by a school
  return { line: `Attends : la recherche « ${u.name} » avance seule`, research: id, marks: [] };
}

/** Why nobody works yet, as the one without a job sees it: the paths are only one of the reasons. */
function employLine(s: GameState, rules: Rules): string {
  const free = s.citizens.filter((z) => z.job === null);
  if (!free.length) return "Attends : un habitant arrive au feu du camp";
  const why = free.find((z) => z.why)?.why;
  if (why) return `Personne au travail. ${sayText(rules, why.code, why.vars)}`;
  if (free.every((z) => ["toSite", "build", "fetch", "haul"].includes(z.phase))) return "Attends : ton habitant finit son chantier";
  return "Relie par un sentier : hutte, Camp de récolte, réserve";
}

/** The first thing to do to make a condition of a quest true. */
function condition(s: GameState, rules: Rules, c: Condition, depth = 0): Todo | null {
  switch (c.type) {
    case "built":
    case "stage": return build(s, rules, c.build, depth);
    case "grown": {
      const def = buildOf(rules, c.build)!, kind = def.grows?.kinds.find((k) => k.id === c.kind);
      if (kind?.unlock && !s.unlocks.includes(kind.unlock)) return research(s, rules, kind.unlock, depth);
      const p = s.placed.find((p) => p.build === c.build && p.built);
      if (!p) return build(s, rules, c.build, depth);
      const what = kind ? parts(`Ajoute : ${kind.name}`, ", ", `dans : ${def.name}`) : { line: `Agrandis : ${def.name}` };
      return { ...what, ...progressOf(c, s, rules), place: p.id, marks: [] };
    }
    case "produced": return obtain(s, rules, c.item, stockOf(s, rules, c.item) + c.n - (s.stats.produced[c.item] ?? 0), depth);
    case "crafted": {
      const r = rules.recipes.find((x) => x.id === c.recipe);
      return r ? obtain(s, rules, r.out.id, stockOf(s, rules, r.out.id) + r.out.n, depth) : null;
    }
    case "unlocked": return research(s, rules, c.unlock, depth);
    case "population": {
      const beds = s.placed.reduce((n, p) => n + bedsOf(s, rules, p), 0);
      const homes = availableBuilds(s, rules).filter((b) => b.houses);
      // on another world, one that its reserves can pay: the last one asks for what is not there
      const home = s.planet ? homes.find((b) => b.cost.every((c) => stockOf(s, rules, c.id) >= c.n)) ?? homes[0] : homes.at(-1);
      if (beds <= s.citizens.length && home) return build(s, rules, home.id, depth);
      const fire = s.placed.find((p) => p.built && isFire(buildOf(rules, p.build)));
      return { line: "Attends : un habitant arrive au feu du camp", have: s.citizens.length, need: c.n, place: fire?.id, marks: [] };
    }
    case "employed": {
      const post = s.placed.find((p) => p.built && buildOf(rules, p.build)?.role === "post");
      return { line: employLine(s, rules), have: s.citizens.filter((z) => z.job !== null).length, need: c.n, key: "sentier", place: post?.id, marks: [] };
    }
    case "seen": return { ...parts(`Marche jusqu'à : ${wordOf(rules, c.item)}`, " (", "suis la flèche", ")"), icon: c.item, item: c.item, marks: [] };
    case "flags": return { line: "Repars avec la fusée : Ville, puis Partir", marks: [] };
    case "canal": return { line: "Chemins, puis Canal : pars de l'eau et tire", marks: [] };
    case "viaductTrain": return { line: "Relie des rails aux deux bouts du viaduc, puis fais partir un train", marks: [] };
    case "highBridge": return { line: "Chemins, puis Pont haut : trace d'une rive à l'autre", marks: [] };
    default: return null;
  }
}

/**
 * Whether a quest asks for what a later age gives (the chain of an age goes on into the next one): its building, its
 * research, or a thing that only a later post brings out. The way to the next age is told instead.
 */
export function laterAge(s: GameState, rules: Rules, c: Condition): boolean {
  const age = c.type === "built" || c.type === "stage" || c.type === "grown" ? buildOf(rules, c.build)?.age
    : c.type === "unlocked" ? unlockOf(rules, c.unlock)?.age
    : c.type === "seen" || c.type === "produced" ? Math.min(...rules.builds.filter((b) => b.extractor?.item === c.item || b.workshop?.out.some((o) => o.id === c.item)).map((b) => b.age))
    : undefined;
  return age !== undefined && age !== Infinity && age > s.age;
}

/** Something to do for a workshop rather than to wait for it, in a game where the hands help one (handHelp.ts): switch it on, bring what it lacks, hold the button on it. */
function handsOn(s: GameState, rules: Rules, maker: BuildDef, name: string): Partial<Todo> & { line: string } | null {
  if (!maker.workshop) return null;
  const all = s.placed.filter((p) => p.build === maker.id && p.built), on = all.filter((p) => takesHands(rules, maker, p));
  if (!on.length) return { ...parts(`Rallume : ${maker.name}`, " (", name, ")"), place: all[0].id };
  const ready = on.find((p) => p.cycle !== undefined || !missingInput(p, maker.workshop!));
  if (ready) return { ...parts(`Aide : ${maker.name}`, ", ", `garde appuyé dessus (${name})`), key: "click", place: ready.id };
  const lack = missingInput(on[0], maker.workshop)!, what = nameOf(rules, lack);
  if (inBag(s.inventory, lack)) return { ...parts(`Verse : ${what}`, ", ", `dans : ${maker.name}`), place: on[0].id };
  return stockOf(s, rules, lack) ? { ...parts(`Porte : ${what}`, ", ", `de la réserve à : ${maker.name}`), place: on[0].id } : null;
}

/** After the launch, at home: what the hold of a first camp still lacks, then the way there; null once every world has its beacon. */
function voyage(s: GameState, rules: Rules): Todo | null {
  if (planetOf(s) !== HOME) return null;
  const to = worldCards(s, rules).find((w) => w.id !== HOME && !s.worlds?.[w.id]?.flag);
  if (!to) return null;
  if (!to.visited) for (const c of campLacks(s, rules, to.id)) {
    const first = obtain(s, rules, c.id, stockOf(s, rules, c.id) + c.n);
    if (first) return led("Pour la soute.", first);
  }
  return { line: `La soute est prête : Ville, puis Partir (${to.name})`, marks: ["[data-card=travel]"] };
}

/** On another world: the first thing to do for its goals that are not done, in their order. */
export function planetTodo(s: GameState, rules: Rules): Todo | null {
  // nobody lives there yet: a post would have no one to work at it
  if (!s.flag) for (const role of ["fire", "house"]) {
    const there = (b?: BuildDef) => role === "house" ? !!b?.houses : isFire(b);
    const def = s.placed.some((p) => there(buildOf(rules, p.build))) ? undefined : availableBuilds(s, rules).find(there);
    if (def) return build(s, rules, def.id, 0);
  }
  for (const line of ["minute", "long", "phase"] as const) {
    const o = currentObjective(s, rules, line);
    if (o?.planet && o.planet === s.planet) return condition(s, rules, o.when);
  }
  return null;
}

/** The line to show now. `walked` and `tool`: as for the tutorial; `tutorial`: its cards are still on. */
export function todoOf(s: GameState, rules: Rules, say: (code: string, vars?: Record<string, string | number>) => string, walked = 0, tool: string | null = null, tutorial = false, bridge = false, skipped: readonly string[] = []): Todo & { guide?: Guide } {
  // a later age is past the first steps, even when one of them was never done
  const g = tutorial && s.age === 1 ? guide(s, rules, walked, tool, bridge, skipped) : null;
  if (g) {
    const lacking = g.needs.find((n) => n.have < n.n);
    const item = lacking?.id ?? g.item;
    return { guide: g, line: say(g.title), have: lacking?.have, need: lacking?.n, icon: item, key: g.keys.find((k) => k !== "move"), item: g.item, place: g.place, research: g.research, marks: g.marks };
  }
  // the river stops the player: the bridge comes before the rest
  const gate = bridge ? rules.unlocks.find((u) => u.effects.bridge !== undefined) : undefined;
  if (gate && !s.unlocks.some((id) => unlockOf(rules, id)?.effects.bridge !== undefined)) {
    const todo = research(s, rules, gate.id);
    return { ...led("Pour passer l'eau.", todo), research: gate.id };
  }
  // no room left anywhere: a new reserve comes before everything else
  if (depotsFull(s, rules)) {
    const store = availableBuilds(s, rules).filter((b) => b.role === "depot" && !b.archive).at(-1);
    if (store) return build(s, rules, store.id);
  }
  if (s.ended) return (rules.settings.lively ? voyage(s, rules) : null) ?? { line: "Ta ville vit : bâtis ce que tu veux", marks: [] };
  // the step-by-step quest, else the next age (the monument, or the launch pad at the end)
  const quest = currentObjective(s, rules, "minute");
  // a quest left behind is passed over: something to go and see that the village has had since
  const skip = !quest || laterAge(s, rules, quest.when) || quest.when.type === "rate" || quest.when.type === "automated" || (quest.when.type === "seen" && (s.stats.produced[quest.when.item] ?? 0) > 0);
  let todo = skip ? null : condition(s, rules, quest!.when);
  if (!todo) {
    const goal = goalBuild(s, rules);
    if (goal && !s.placed.some((p) => p.build === goal.id && p.built)) todo = build(s, rules, goal.id);
  }
  return { ...(todo ?? { line: "Répare la capsule et lance la fusée", marks: [] }) };
}
