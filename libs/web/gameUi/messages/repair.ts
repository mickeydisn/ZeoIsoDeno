/**
 * Why a building stands still, in five words at most, and the one button that repairs it. Used by the window of a
 * building (machine.ts) and by the production panel (flowsPanel.ts). Draws nothing: it only reads.
 */
import { inCapOf } from "@iso-engine/game/goods/workshopStock.ts";
import { reachTo } from "@iso-engine/game/roads/graph.ts";
import { placesOf, type BuildingFlow } from "@iso-engine/game/goods/flows.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { wordOf, openBuilds } from "@iso-engine/game/rules/lookup.ts";
import { inQuarter } from "@iso-engine/game/quarters/open.ts";
import { askedOf, wantedOf } from "@iso-engine/game/conf.ts";
import { linkedTo } from "@iso-engine/game/roads/graph.ts";
import { firesOf, isFire } from "@iso-engine/game/people/arrivals.ts";
import { dist } from "@iso-engine/game/common.ts";
import { homeAway } from "@iso-engine/game/sites/placeAdvice.ts";
import { bedsOf } from "@iso-engine/game/research/effects.ts";
import type { BuildConfSet, BuildDef, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { emit } from "../events.ts";

/** What the button does. */
export type Fix =
  | { do: "build"; build: string }
  | { do: "path" }
  /** Opens the window of a composed building, where the part is ordered. */
  | { do: "open"; id: number }
  | { do: "set"; id: number; set: BuildConfSet }
  | { do: "deposit"; id: number; item: string; n: number };

/** What the page can do for a button (the handlers of the HUD). */
export interface Fixer {
  build(id: string): void;
  path(): void;
  set(id: number, set: BuildConfSet): void;
  deposit(id: number, item: string, n: number): void;
}

export interface Repair {
  label: string;
  fix: Fix;
}

const SHORT: Record<string, string> = {
  crew_short: "Il manque du monde.",
  no_citizen: "Personne ne travaille ici.",
  no_depot_built: "Il faut une réserve.",
  no_path_reserve: "Pas de sentier.",
  no_path_depot: "Pas de sentier.",
  no_path_home: "Une hutte sans sentier.",
  home_age: "Le logement ne convient pas.",
  reserve_not_linked: "Pas de sentier.",
  no_relay: "Il faut un relais.",
  no_porter: "Personne ne porte.",
  no_picker: "Personne ne ramasse.",
  no_seed: "Il manque des graines.",
  grove_full: "La plantation est pleine.",
  plot_full: "Le champ est plein.",
  depot_full: "La réserve est pleine.",
  reserve_full: "La réserve est pleine.",
  store_no_age: "Aucune place pour cet âge.",
  store_age_full: "Les places de cet âge sont pleines.",
  store_no_kind: "Aucune place pour ce bien.",
  store_kind_full: "Les places de ce bien sont pleines.",
  output_full: "Plus de place pour ranger.",
  byproduct_full: "Plus de place pour ranger.",
  enough_stock: "Tu en as assez.",
  switched_off: "Il est en pause.",
  no_power: "Pas de courant.",
  power_low: "Pas assez de courant.",
  under_construction: "En construction.",
  post_taken: "La place est prise.",
  research_wait: "Il attend le savoir.",
  plants_regrow: "Les plantes repoussent.",
  seam_low: "Le filon s'épuise.",
  jam: "Le tapis est bouché.",
};

/** The state in five words at most. */
export function shortWhy(rules: Rules, def: BuildDef | undefined, f: BuildingFlow): string {
  if (!f.why) return def?.role === "depot" ? "Tout va bien." : "Ça travaille.";
  if (f.why.code === "input_empty") {
    const item = def?.workshop?.in[0]?.id;
    return item ? `Il manque : ${wordOf(rules, item)}.` : "Il manque quelque chose.";
  }
  return SHORT[f.why.code] ?? "Quelque chose coince.";
}

/** From this far of the homes (tiles), a post gets its own hut and not a trail. */
const FAR_POST = 25;

/** The one button that helps most, or null when there is nothing to do but wait. */
export function repairOf(s: GameState, rules: Rules, f: BuildingFlow, p: Placed): Repair | null {
  const def = rules.builds.find((b) => b.id === p.build);
  if (!def || f.status === "building") return null;
  const open = openBuilds(s, rules);
  const place = (label: string, test: (b: BuildDef) => boolean): Repair | null => {
    const b = open.find(test);
    // a composed building does its work: that one, or its part; "à côté" wants it near a far building
    const q = b && !isFire(b) && !label.endsWith("à côté") ? inQuarter(s, rules, b.id) : null;
    if (q?.placed) return { label: `${q.quarter.name} : ajouter « ${q.kind.name} »`, fix: { do: "open", id: q.placed.id } };
    if (q) return { label: `Poser « ${q.quarter.name} »`, fix: { do: "build", build: q.quarter.id } };
    return b && !b.hidden ? { label, fix: { do: "build", build: b.id } } : null;
  };
  const crew = s.citizens.filter((z) => z.job === p.id).length, wanted = askedOf(rules, def, p, crew);
  const free = s.citizens.some((z) => z.job === null);
  // said only when the click gives one at once: somebody is free and a place is open
  const more: Repair = { label: "Ajouter un habitant", fix: { do: "set", id: p.id, set: { crew: wanted + 1 } } };
  const trail: Repair = { label: "Tracer un sentier", fix: { do: "path" } };
  const code = f.why?.code;
  if (!code) return free && crew >= wanted && wanted < placesOf(def, p) ? more : null;
  if (code === "switched_off") return { label: "Envoyer du monde", fix: { do: "set", id: p.id, set: { off: false } } };
  // nobody free: a hut, unless a bed is already empty (then somebody is on the way: nothing to do)
  const hut = () => bedFree(s, rules) ? firesOf(s, rules).length ? null : place("Bâtir un feu", isFire) : place("Poser une hutte", (b) => !!b.houses);
  if (code === "crew_short" || code === "no_citizen") {
    if (!free) return bedFree(s, rules) ? hut() : lend(s, rules, p) ?? hut();
    if (crew >= wanted) return wanted < placesOf(def, p) ? more : null;
    return trail; // somebody is free and asked for, yet does not come
  }
  // a far post, over a river maybe: a hut then a reserve next to it, and it works alone there
  // the ways of a big town are long to read: once, and only when the reason asks for them
  const linked = code === "no_path_home" ? linkedTo(s, p.id, rules) : null;
  const homes = linked ? s.placed.filter((q) => q.built && rules.builds.find((b) => b.id === q.build)?.houses && linked.has(q.id)) : [];
  const lodged = linked ? s.citizens.filter((z) => homes.some((q) => q.id === z.home)) : [];
  if (code === "no_path_depot" || lodged.some((z) => z.why?.code === "no_path_depot")) {
    const near = s.placed.some((q) => rules.builds.find((b) => b.id === q.build)?.role === "depot" && dist(q, p) <= FAR_POST);
    return near ? trail : place("Poser une réserve à côté", (b) => b.role === "depot" && !b.archive) ?? trail;
  }
  if (code === "no_path_home" && homes.length) return hut(); // its people are on their way, or it needs one more home
  if (code === "no_path_home" && homeAway(s, rules, p) > FAR_POST) return place("Poser une hutte à côté", (b) => !!b.houses) ?? trail;
  if (/^no_path|not_linked/.test(code)) return trail;
  if (/depot|reserve|output_full|byproduct_full/.test(code)) return place("Poser une réserve", (b) => b.role === "depot" && !b.archive);
  const relay = s.placed.find((q) => q.built && rules.builds.find((b) => b.id === q.build)?.role === "relay" && !rules.builds.find((b) => b.id === q.build)?.carry);
  if (code === "no_porter" && relay) {
    const its = rules.builds.find((b) => b.id === relay.build)!;
    return free ? { label: "Ajouter un porteur", fix: { do: "set", id: relay.id, set: { crew: wantedOf(its, relay) + 1 } } } : hut();
  }
  if (code === "no_relay" || code === "no_porter") return place("Poser un relais", (b) => b.role === "relay" && !b.carry);
  // the bag fills a building only from close by (the rules refuse from further): no button from far
  if (code === "input_empty" && (!s.player || reachTo(p, s.player) <= rules.settings.tableReach)) {
    const i = def.workshop?.in.find((x) => count(s.inventory, x.id) > 0 && (p.input.find((y) => y.id === x.id)?.n ?? 0) < x.n);
    return i ? { label: "Remplir", fix: { do: "deposit", id: p.id, item: i.id, n: Math.min(count(s.inventory, i.id), inCapOf(s, rules, p, i.id)) } } : null;
  }
  return null;
}

/**
 * Nobody is free: one click takes a worker from another building (one too many first, then the one whose store holds
 * the most), and he comes to this one, which has nobody.
 */
function lend(s: GameState, rules: Rules, to: Placed): Repair | null {
  const crewOf = (id: number) => s.citizens.filter((z) => z.job === id).length;
  if (crewOf(to.id)) return null;
  const held = (p: Placed) => p.store.reduce((n, i) => n + i.n, 0);
  // one who carries something puts it down first (far, or into a full reserve): the click would seem to do nothing
  const atOnce = (p: Placed) => !s.citizens.some((z) => z.job === p.id && (z.carry?.n ?? 0) > 0);
  // and the one who leaves must have a path from his home to here, or he stays idle
  const linked = s.paths && linkedTo(s, to.id, rules);
  const reaches = (p: Placed) => !linked || s.citizens.every((z) => z.job !== p.id || z.home == null || linked.has(z.home));
  const [from] = s.placed.filter((p) => p.built && p.id !== to.id && crewOf(p.id))
    .sort((a, b) => Number(reaches(b)) - Number(reaches(a)) || Number(atOnce(b)) - Number(atOnce(a)) || Number(crewOf(b.id) > 1) - Number(crewOf(a.id) > 1) || held(b) - held(a));
  if (!from) return null;
  return { label: `Prendre un habitant (${rules.builds.find((b) => b.id === from.build)?.name ?? from.build})`, fix: { do: "set", id: from.id, set: { crew: Math.min(crewOf(from.id) - 1, placesOf(rules.builds.find((b) => b.id === from.build)!, from)) } } };
}

/** Is a bed of the camp still empty? */
export const bedFree = (s: GameState, rules: Rules): boolean => s.placed.reduce((n, p) => n + bedsOf(s, rules, p), 0) > s.citizens.length;

/** The window of a building that stands (the HUD listens). */
export const openBuilding = (id: number): void => emit("zeoiso-building", id);

export function runFix(f: Fix, on: Fixer): void {
  if (f.do === "open") openBuilding(f.id);
  else if (f.do === "build") on.build(f.build);
  else if (f.do === "path") on.path();
  else if (f.do === "set") on.set(f.id, f.set);
  else on.deposit(f.id, f.item, f.n);
}
