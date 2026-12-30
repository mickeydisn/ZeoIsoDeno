/**
 * The tutorial, in data only (no page): from the state of the game, the one thing to do now. It follows the first
 * quests of the rules, and splits each into what the player lacks: a thing to gather, a building to place, a site
 * to build, a thing to make. A game that goes another way is never blocked: a step already done is passed.
 */
import { growMissing } from "@iso-engine/game/growing/pay.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { centerOf } from "@iso-engine/game/roads/graph.ts";
import { difficultyOf } from "@iso-engine/game/day/difficulty.ts";
import { buildOf, recipeOf, standsAs, unlockOf } from "@iso-engine/game/rules/lookup.ts";
import { tabOf } from "../windows/bagLogic.ts";
import type { GameState, Point, Recipe, Rules, Stack } from "@iso-engine/game/types.ts";

/** What the page must show: a text of the rules, the keys, and what to point at. */
export interface Guide {
  id: string;
  /** This step, and how many there are. */
  at: number;
  of: number;
  /** Codes of the rules' texts: the title, and what to do. */
  title: string;
  text: string;
  /** Actions of settings.ts whose keys are shown, or "click", "move". */
  keys: string[];
  /** The gesture is a click that is held: the card draws it. */
  hold?: boolean;
  /** How far the site pointed at is built, in percent. */
  done?: number;
  /** A research the step asks for (the "Voir" of the card opens the researches). */
  research?: string;
  /** What is needed, with what the bag holds. */
  needs: { id: string; n: number; have: number }[];
  /** Point at the nearest source of this item, or at this building. */
  item?: string;
  place?: number;
  /** The post in hand: the arrow shows a place where the rules would find enough around it. */
  post?: string;
  /** This step needs what the land may not have (trees, rocks): the card offers to pass it. */
  skippable?: boolean;
  /** The squares of the windows to light up. */
  marks: string[];
}

interface Step {
  id: string;
  /** Done when this quest is done (none: see `moved`). */
  quest?: string;
  build?: string;
  /** `build` is had as this kind of that composed building (`GrowKind.id`), not put down alone. */
  part?: { of: string; kind: string };
  /** A post whose ground the arrow looks for when the building is put down. */
  near?: string;
  recipe?: string;
  /** The tab of the bag where the recipe is. */
  tab?: string;
  gather?: Stack;
  /** How many of the recipe (default 1). */
  n?: number;
  /** A research to have done. */
  unlock?: string;
}

/** The steps, in order. `quest` ids are those of the rules' step-by-step line. */
export const STEPS: readonly Step[] = [
  // the capsule is searched first (a game with no wreck, an old save: already done)
  { id: "capsule", quest: "m_capsule" },
  { id: "walk" },
  { id: "wood", quest: "m_wood", gather: { id: "wood", n: 5 } },
  { id: "stone", quest: "m_stone", gather: { id: "stone", n: 3 } },
  { id: "slab", quest: "m_slab", build: "slab" },
  { id: "rope", quest: "m_rope", recipe: "rope", tab: "matter" },
  { id: "axe", quest: "m_axe", recipe: "axe", tab: "tools" },
  { id: "pick", quest: "m_pick", recipe: "pickaxe", tab: "tools" },
  { id: "knife", quest: "m_knife", recipe: "knife", tab: "tools" },
  { id: "hut", quest: "m_hut", build: "grow_home1" },
  // nobody comes without a fire: it is the square of the hamlet
  { id: "fire", quest: "m_fire", build: "campfire", part: { of: "grow_home1", kind: "hearth" } },
  { id: "pile", quest: "m_pile", build: "woodpile" },
  { id: "vials", quest: "m_tablet", recipe: "tablet", tab: "know", n: 5 },
  { id: "camp", quest: "m_camp", unlock: "camp_recolte" },
  { id: "harvest", quest: "g_camp", build: "grow_harvest1", near: "gatherer" },
  { id: "post", quest: "m_post", build: "gatherer", part: { of: "grow_harvest1", kind: "wood" } },
  { id: "path", quest: "m_path" },
  { id: "research", quest: "m_research", unlock: "hotte" },
  { id: "school", quest: "m_school", build: "grow_research1" },
  { id: "bridge", quest: "m_bridge", unlock: "pont" },
];

/** The steps that depend on what grows around: the player may pass them. */
export const SKIPPABLE: readonly string[] = ["post", "path"];

/** How far the player walks before the first step is done, in tiles. */
export const WALK = 6;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Whether a step is behind the player: read from the state itself, so a game that went another way goes on. */
function passed(st: Step, s: GameState, rules: Rules, walked: number, skipped: readonly string[]): boolean {
  if (skipped.includes(st.id)) return true;
  // without the wood post there is nothing to join nor to staff
  if (st.id === "path" && skipped.includes("post") && !s.placed.some((p) => p.build === "gatherer" && p.built)) return true;
  if (st.id === "capsule") return !s.placed.some((p) => p.build === rules.start?.wreck?.build && !p.built);
  if (st.id === "walk") return walked >= WALK || s.done.length > 0;
  if (st.quest && s.done.includes(st.quest)) return true;
  if (st.unlock) return s.unlocks.includes(st.unlock);
  // a quest waits for the one before it (the citizen on its way): what already stands is done all the same
  if (st.build) return s.placed.some((p) => p.built && (standsAs(rules, p.build, st.build!) || (st.id === "school" && !!rules.builds.find((b) => b.id === p.build)?.school)));
  if (st.gather) return (s.stats.produced[st.gather.id] ?? 0) >= st.gather.n;
  if (st.recipe) {
    const out = recipeOf(rules, st.recipe)!.out.id;
    // the vials are spent by the research: once it is done they are not asked for again
    return (s.stats.crafted[st.recipe] ?? 0) >= (st.n ?? 1) || s.tools.includes(out) || (st.id === "vials" && s.unlocks.includes("camp_recolte"));
  }
  return s.citizens.some((c) => c.job !== null);
}

/** The step to show now; null: the tutorial is over. `walked`: tiles walked since the start; `tool`: what is in hand. */
export function guide(s: GameState, rules: Rules, walked: number, tool: string | null, bridge = false, skipped: readonly string[] = []): Guide | null {
  // a player stopped by the river hears of the bridge before the school
  const steps = bridge ? [...STEPS.filter((x) => x.id !== "school" && x.id !== "bridge"), ...STEPS.filter((x) => x.id === "bridge"), ...STEPS.filter((x) => x.id === "school")] : STEPS;
  const i = steps.findIndex((st) => !passed(st, s, rules, walked, skipped));
  if (i < 0) return null;
  const st = steps[i];
  const g: Guide = { id: st.id, at: i + 1, of: STEPS.length, title: `tuto_${st.id}`, text: `tuto_${st.id}_do`, keys: [], needs: [], marks: [] };
  if (SKIPPABLE.includes(st.id)) g.skippable = true;
  const lacks = (list: readonly Stack[]) => {
    g.needs = list.map((c) => ({ id: c.id, n: c.n, have: count(s.inventory, c.id) }));
    return g.needs.find((c) => c.have < c.n);
  };
  const standing = (build: string) => s.placed.find((p) => p.build === build && p.built);
  /** How to make `rec` at least once: what it lacks first, else the squares of the bag to click. */
  const make = (rec: Recipe, out: Guide, depth: number): Guide => {
    if (s.queue.some((j) => j.recipe === rec.id)) return { ...out, text: "tuto_wait" };
    const short = rec.in.find((c) => count(s.inventory, c.id) < c.n);
    if (short && depth < 4) return gather(short.id, short.n, depth + 1);
    const tab = tabOf(rec, rules), table = rec.at === "hand" ? undefined : standing(rec.at);
    // one makes things beside the table, not from anywhere
    if (table && s.player && distance(s.player, centerOf(table)) > rules.settings.tableReach) return { ...out, text: "tuto_near", place: table.id };
    return { ...out, keys: ["sac"], place: table?.id, marks: [`[data-tab=${tab}]`, `[data-craft=${rec.id}]`] };
  };
  /** Where to get `item`: by hand in the world, or made from what is gathered. */
  const gather = (item: string, need: number, depth = 0): Guide => {
    const lack = { ...g, needs: [{ id: item, n: need, have: count(s.inventory, item) }] };
    const made = rules.recipes.find((r) => r.out.id === item && !r.optional);
    if (made) return make(made, { ...lack, text: "tuto_make" }, depth);
    return { ...lack, text: "tuto_gather", keys: ["click"], item, hold: true };
  };

  if (st.id === "capsule") return { ...g, keys: ["click"], hold: true, place: s.placed.find((p) => p.build === rules.start?.wreck?.build)?.id };
  if (st.id === "walk") return { ...g, keys: ["move", "courir"] };
  if (st.gather) {
    const have = Math.min(st.gather.n, s.stats.produced[st.gather.id] ?? 0);
    return { ...g, keys: ["click"], hold: true, needs: [{ ...st.gather, have }], item: st.gather.id };
  }
  if (st.part) {
    const home = standing(st.part.of);
    // without its camp (taken down since): put it down again
    const put = `tuto_${STEPS.find((x) => x.build === st.part!.of)!.id}`;
    if (!home) return { ...g, title: put, text: `${put}_do`, keys: ["construire"], marks: [`[data-build=${st.part.of}]`] };
    if (home.grow?.order) {
      const short = lacks(growMissing(rules, home, home.input));
      if (short) return gather(short.id, short.n);
      const bring = growMissing(rules, home, home.input).length > 0;
      return { ...g, text: bring ? `tuto_${st.id}_where` : "tuto_wait", keys: bring ? ["click"] : [], place: home.id };
    }
    const kind = buildOf(rules, st.part.of)!.grows!.kinds.find((k) => k.id === st.part!.kind)!;
    const short = lacks(kind.cost.map((c) => ({ id: c.id, n: Math.max(1, Math.round(c.n * difficultyOf(s, rules).cost)) })));
    if (short) return { ...gather(short.id, short.n), place: undefined };
    return { ...g, keys: ["click"], place: home.id, marks: [`[data-dialog=grow] [data-kind=${kind.id}]`] };
  }
  if (st.build) {
    const site = s.placed.find((p) => p.build === st.build && !p.built);
    if (site) return { ...g, text: "tuto_site", keys: ["click"], hold: true, place: site.id, done: Math.floor(site.progress * 100) };
    const cost = (buildOf(rules, st.build)?.cost ?? []).map((c) => ({ id: c.id, n: Math.max(1, Math.round(c.n * difficultyOf(s, rules).cost)) }));
    const missing = lacks(cost);
    if (missing) return gather(missing.id, missing.n);
    if (tool === st.build) {
      const ex = st.near ? buildOf(rules, st.near)?.extractor : buildOf(rules, st.build)?.extractor;
      return { ...g, text: `tuto_${st.id}_where`, keys: ["click", "tourner"], item: ex?.item, post: ex ? st.near ?? st.build : undefined };
    }
    return { ...g, keys: ["construire"], marks: [`[data-build=${st.build}]`] };
  }
  if (st.recipe) {
    const rec = recipeOf(rules, st.recipe)!;
    const out = make(rec, g, 0);
    // how many are made, of how many
    return st.n && out.text === g.text ? { ...out, needs: [{ id: rec.out.id, n: st.n, have: s.stats.crafted[rec.id] ?? 0 }] } : out;
  }
  if (st.unlock) {
    const u = unlockOf(rules, st.unlock)!, run = s.research?.unlock === u.id ? s.research : null;
    const fed = run?.fed ?? s.kept?.[u.id] ?? {};
    // the vials come first: a research without them stands still
    const short = u.cost.find((c) => count(s.inventory, c.id) < c.n - (fed[c.id] ?? 0));
    if (short) return { ...gather(short.id, short.n - (fed[short.id] ?? 0)), research: u.id };
    if (run) return { ...g, text: "tuto_wait", research: u.id };
    return { ...g, keys: ["recherche"], research: u.id, marks: [`[data-start=${u.id}]`] };
  }
  // the trail from the hut to the post, then to the reserve
  const post = standing("gatherer");
  // a trail is there but someone cannot walk from home to work: say which end is missing
  if (tool !== "path" && Object.keys(s.paths).length && s.citizens.some((c) => c.why?.code === "no_path_home")) {
    const home = s.placed.find((p) => p.built && buildOf(rules, p.build)?.houses);
    return { ...g, text: "tuto_path_home", keys: ["sentier"], place: home?.id };
  }
  return { ...g, text: !s.citizens.length ? "tuto_arriving" : tool === "path" ? "tuto_path_where" : "tuto_path_do", keys: s.citizens.length ? ["sentier"] : [], hold: tool === "path", place: post?.id };
}
