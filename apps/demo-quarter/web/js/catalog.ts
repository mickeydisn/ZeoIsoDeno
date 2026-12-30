/** What the demonstrator offers: its families and ages, and the rules it plays by. */
import type { BuildDef, Rules } from "@iso-engine/game/types.ts";
import { freeRules } from "../../../../libs/web/gameUi/freePlay.ts";

export type Family = "craft" | "home" | "research" | "store";
export const FAMILIES: { id: Family; name: string }[] = [{ id: "craft", name: "Ateliers" }, { id: "home", name: "Maisons" }, { id: "research", name: "Savoir" }, { id: "store", name: "Stockage" }];

/** The builds of a family, the newest first: `grow_home6`, `grow_home5`... */
export function levelsOfFamily(rules: Rules, family: Family): { level: number; def: BuildDef }[] {
  return rules.builds.flatMap((def) => {
    const m = /^grow_([a-z]+)(\d)$/.exec(def.id);
    return m?.[1] === family && def.grows ? [{ level: Number(m[2]), def }] : [];
  }).sort((a, b) => b.level - a.level);
}

/** The rules of the demonstrator: those of the "Tout débloqué" mode, the pieces of the quarters free, at once and open. Adding and demolishing both keep the shape limits of the game (tiers, yards). */
export function demoRules(base: Rules): Rules {
  const rules = freeRules(base);
  for (const b of rules.builds) {
    const g = b.grows;
    if (!g) continue;
    if (g.sizes) g.sizes = g.sizes.map(() => g.max);
    for (const k of g.kinds) {
      k.cost = [], k.seconds = 0;
      delete k.unlock, delete k.dearer;
    }
  }
  return rules;
}

/** The ages a quarter may come from. */
export const AGES = [1, 2, 3, 4, 5, 6];

/** The kinds that are the ground of a quarter (its court, its decorations): they are of the age of the quarter. */
export const GROUND_OF = ["FP", "patio2", "patio3", "worker"];

/** What a piece may work as and still be a decoration, and the pieces that give nothing and are buildings all the same. */
export const DECOR_WORK = ["jardin", "banc", "street_lamp", "village_well", "pole"];
export const TALL = ["cool6", "signal6", "canteen4", "canteen5", "scope", "theatre", "glass", "sky6", "basin5"];

/** The age of each piece, by build: the last figure of its name, or else the first quarter of the family that has it. */
export function kindAges(rules: Rules): Map<string, Map<string, number>> {
  const all = new Map<string, Map<string, number>>();
  for (const f of FAMILIES) {
    const since = new Map<string, number>();
    for (const { level, def } of levelsOfFamily(rules, f.id).reverse()) {
      all.set(
        def.id,
        new Map(def.grows!.kinds.map((k) => {
          const figure = /(\d)$/.exec(k.id)?.[1], same = `${k.id} ${k.name}`;
          if (!since.has(same)) since.set(same, level);
          return [k.id, figure ? Number(figure) : GROUND_OF.includes(k.target) ? level : since.get(same)!];
        })),
      );
    }
  }
  return all;
}

/** What a size button asks of a quarter of `have` pieces that was last asked for `wish`, `total` being its own count (0: empty): take everything down, go on growing from what stands, or make it anew. */
export function sizeRule(total: number, have: number, wish: number | null): "empty" | "grow" | "anew" {
  if (!total) return "empty";
  return total > have && total !== wish ? "grow" : "anew";
}
