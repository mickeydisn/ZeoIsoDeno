/**
 * The tutorial, in data only (no page): from the state of the game, the one thing to do now. It follows the first
 * quests of the rules, and splits each into what the player lacks: a thing to gather, a building to place, a site
 * to build, a thing to make. A game that goes another way is never blocked: a step already done is passed.
 */
import { count } from "@iso-engine/game/inventory.ts";
import { buildOf, recipeOf } from "@iso-engine/game/rules.ts";
import type { GameState, Rules, Stack } from "@iso-engine/game/types.ts";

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
  /** What is needed, with what the bag holds. */
  needs: { id: string; n: number; have: number }[];
  /** Point at the nearest source of this item, or at this building. */
  item?: string;
  place?: number;
  /** The squares of the windows to light up. */
  marks: string[];
}

interface Step {
  id: string;
  /** Done when this quest is done (none: see `moved`). */
  quest?: string;
  build?: string;
  recipe?: string;
  /** The tab of the bag where the recipe is. */
  tab?: string;
  gather?: Stack;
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
  { id: "fire", quest: "m_fire", build: "campfire" },
  { id: "hut", quest: "m_hut", build: "hut" },
  { id: "pile", quest: "m_pile", build: "woodpile" },
  { id: "post", quest: "m_post", build: "gatherer" },
  { id: "path", quest: "m_path" },
  { id: "crew" },
  { id: "stonepost", build: "stonepicker" },
];

/** How far the player walks before the first step is done, in tiles. */
export const WALK = 6;

/** The step to show now; null: the tutorial is over. `walked`: tiles walked since the start; `tool`: what is in hand. */
export function guide(s: GameState, rules: Rules, walked: number, tool: string | null): Guide | null {
  // a quest waits for the one before it (the citizen on its way): what already stands is done all the same
  const stands = (st: Step) => !!st.build && s.placed.some((p) => p.build === st.build && p.built);
  const sent = s.placed.some((p) => (p.conf?.crew ?? 0) > 1);
  const i = STEPS.findIndex((st) => {
    if (st.id === "capsule") return s.placed.some((p) => p.build === rules.start?.wreck?.build && !p.built);
    if (st.id === "walk") return walked < WALK && !s.done.length;
    if (st.id === "crew") return !sent;
    return !stands(st) && !(st.quest && s.done.includes(st.quest));
  });
  if (i < 0) return null;
  const st = STEPS[i];
  const g: Guide = { id: st.id, at: i + 1, of: STEPS.length, title: `tuto_${st.id}`, text: `tuto_${st.id}_do`, keys: [], needs: [], marks: [] };
  const lacks = (list: readonly Stack[]) => {
    g.needs = list.map((c) => ({ id: c.id, n: c.n, have: count(s.inventory, c.id) }));
    return g.needs.find((c) => c.have < c.n);
  };
  const gather = (item: string): Guide => {
    // what is missing is made before it is gathered (the ropes of a post)
    const made = rules.recipes.find((r) => r.out.id === item && r.at === "hand");
    if (made && made.in.every((c) => count(s.inventory, c.id) >= c.n)) return { ...g, text: "tuto_make", keys: ["sac"], marks: ["[data-tab=matter]", `[data-craft=${made.id}]`] };
    return { ...g, text: "tuto_gather", keys: ["click"], item: made ? made.in.find((c) => count(s.inventory, c.id) < c.n)!.id : item };
  };

  if (st.id === "capsule") return { ...g, keys: ["click"], place: s.placed.find((p) => p.build === rules.start?.wreck?.build)?.id };
  if (st.id === "walk") return { ...g, keys: ["move", "courir"] };
  if (st.gather) {
    const have = Math.min(st.gather.n, s.stats.produced[st.gather.id] ?? 0);
    return { ...g, keys: ["click"], needs: [{ ...st.gather, have }], item: st.gather.id };
  }
  if (st.id === "crew") {
    const post = s.placed.find((p) => p.build === "gatherer" && p.built);
    return { ...g, keys: ["click"], place: post?.id, marks: ["[data-crew]:last-of-type"] };
  }
  if (st.build) {
    const site = s.placed.find((p) => p.build === st.build && !p.built);
    if (site) return { ...g, text: "tuto_site", keys: ["click"], place: site.id };
    const missing = lacks(buildOf(rules, st.build)?.cost ?? []);
    if (missing) return gather(missing.id);
    if (tool === st.build) return { ...g, text: `tuto_${st.id}_where`, keys: ["click", "tourner"] };
    return { ...g, keys: ["construire"], marks: [`[data-build=${st.build}]`] };
  }
  if (st.recipe) {
    if (s.queue.some((j) => j.recipe === st.recipe)) return { ...g, text: "tuto_wait" };
    const rec = recipeOf(rules, st.recipe), missing = lacks(rec?.in ?? []);
    if (missing) return gather(missing.id);
    const table = rec && rec.at !== "hand" ? s.placed.find((p) => p.build === rec.at && p.built) : undefined;
    return { ...g, keys: ["sac"], place: table?.id, marks: [`[data-tab=${st.tab}]`, `[data-craft=${st.recipe}]`] };
  }
  // the trail from the hut to the post, then to the reserve
  const post = s.placed.find((p) => p.build === "gatherer" && p.built);
  return { ...g, text: !s.citizens.length ? "tuto_arriving" : tool === "path" ? "tuto_path_where" : "tuto_path_do", keys: s.citizens.length ? ["sentier"] : [], place: post?.id };
}
