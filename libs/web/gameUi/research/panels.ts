/**
 * The panels of the research window: every age card holds the same seven, at the same places and in the same order. A
 * research is put in one by what it opens or changes (its buildings' roles, what they make, its effects), never by its
 * id, so a research added to the rules finds its panel by itself. Pure.
 */
import type { BuildDef, Rules, UnlockDef } from "@iso-engine/game/types.ts";

export type PanelId = "school" | "harvest" | "food" | "work" | "store" | "home" | "town";

/** Column by column, top to bottom: the knowledge first. */
export const COLUMNS: readonly (readonly PanelId[])[] = [["school", "harvest", "food"], ["work", "store"], ["home", "town"]];

export const PANEL_NAME: Record<PanelId, string> = {
  school: "Savoir",
  harvest: "Récolte",
  food: "Nourriture",
  work: "Ateliers",
  store: "Stockage",
  home: "Résidences",
  town: "Ville",
};

/** The panels in the order they are read (and stand on a phone, in one column). */
export const PANELS: readonly PanelId[] = COLUMNS.flat();

const meals = new WeakMap<Rules, Set<string>>();
/** What is eaten: by the citizens, or by the animals of a pen. */
function eaten(rules: Rules): Set<string> {
  let out = meals.get(rules);
  if (!out) meals.set(rules, out = eatenOf(rules));
  return out;
}

function eatenOf(rules: Rules): Set<string> {
  const out = new Set<string>(rules.settings.foods ?? []);
  for (const u of rules.unlocks) if (u.effects.fed) out.add(u.effects.fed.item);
  for (const b of rules.builds) if (b.herd) for (const i of b.workshop?.in ?? []) out.add(i.id);
  return out;
}

/** Does this item end up eaten: it is, or a workshop makes food out of it (grain for the bread). */
function feeds(rules: Rules, item: string): boolean {
  const food = eaten(rules);
  return food.has(item) || rules.builds.some((b) => b.workshop?.in.some((i) => i.id === item) && b.workshop.out.some((o) => food.has(o.id)));
}

const placed = new WeakMap<Rules, Map<BuildDef, PanelId | undefined>>();
/** The panel of one building; undefined for a kind of building these rules do not know yet. */
export function panelOfBuild(rules: Rules, b: BuildDef): PanelId | undefined {
  let known = placed.get(rules);
  if (!known) placed.set(rules, known = new Map());
  if (!known.has(b)) known.set(b, findPanel(rules, b));
  return known.get(b);
}

function findPanel(rules: Rules, b: BuildDef): PanelId | undefined {
  if (b.ageUp || b.role === "totem" || b.role === "launchpad") return "town";
  if (b.houses || b.role === "home" || b.role === "house" || b.role === "fire") return "home";
  if (b.archive || b.school || b.role === "school") return "school";
  if (b.grows) {
    // a composed building stands with what most of its working parts are (its benches and wells say nothing)
    const n = new Map<PanelId, number>();
    for (const k of b.grows.kinds) {
      const part = rules.builds.find((x) => x.id === k.gives?.work?.build);
      const panel = part && part !== b && part.role !== "decor" ? panelOfBuild(rules, part) : undefined;
      if (panel && panel !== "town") n.set(panel, (n.get(panel) ?? 0) + 1);
    }
    const best = [...n].sort((a, c) => c[1] - a[1])[0];
    if (best) return best[0];
    return b.role === "depot" ? "store" : "town";
  }
  // animals, and what only helps them (the fence of their pen)
  if (b.herd || b.boost?.only?.some((id) => rules.builds.some((x) => x.id === id && x.herd))) return "food";
  // an ornament stands by the houses; a "decor" nobody sits by or looks at is a work of the town (a yard)
  if (b.role === "decor") return b.appeal || b.seats || b.light ? "home" : "town";
  if (b.planter) return feeds(rules, b.planter.item) ? "food" : "harvest";
  if (b.role === "post" || b.extractor) return "harvest";
  if (b.workshop) return b.workshop.out.some((o) => eaten(rules).has(o.id)) ? "food" : "work";
  if (b.role === "depot" || b.role === "relay" || b.role === "trade") return "store";
  if (b.role === "table") return "work";
  if (b.role === "nursery") return "harvest";
  // an arm carries; what gives power or speeds the work is of the workshops; the rest is the town's great works
  if (b.role === "other") return b.arm ? "store" : b.power || b.boost || b.pole ? "work" : "town";
  return undefined;
}

/**
 * The panel of a research. With buildings: the first that is not the town's (a jetty beside the fisher). With none, the
 * panel its improvement serves: moving and carrying to the storage, production to the workshops, comfort to the houses.
 */
export function panelOf(rules: Rules, u: UnlockDef): PanelId {
  const found = (u.effects.builds ?? []).flatMap((id) => {
    const b = rules.builds.find((x) => x.id === id), panel = b ? panelOfBuild(rules, b) : undefined;
    return panel ? [panel] : [];
  });
  if (found.length) return found.find((p) => p !== "town") ?? "town";
  const e = u.effects;
  if (e.ores?.length) return "harvest";
  if (e.fed) return "food";
  const road = rules.settings.mono?.needs === u.id || Object.values(rules.settings.pathKinds ?? {}).some((p) => p.needs === u.id);
  if (road || e.carry !== undefined || e.bag !== undefined || e.walk !== undefined || e.bridge !== undefined || e.bridgeMax !== undefined) return "store";
  if (e.posts !== undefined || e.builders !== undefined) return "work";
  if (e.houses !== undefined || e.brush !== undefined || e.tools !== undefined) return "home";
  return "town";
}
