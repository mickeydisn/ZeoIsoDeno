/**
 * Every placeable model a game of these rules can show, with the first age that shows it: what needs an iso
 * sheet. Pure.
 */
import type { BuildDef, ItemDef } from "../../../game/types.ts";
import type { Dress } from "./levels/faces.ts";
import { familyOf } from "./levels/place.ts";
import { BLOCKS, HUTS } from "../../../game/sites/eraLook.ts";
import { isTownTotem, TOTEM_STAGES, totemProps, totemSmall, totemSquare } from "../../../game/goals/totem.ts";
import { modelOf } from "./buildingModel.ts";
import { PLACEABLES } from "./placeableData.ts";

/** The rocket on its pad: a model no rule names. Pure. */
export const ROCKET = "fusee";

/**
 * The small things of the town kit that no building of the rules shows, but a town or its port draws
 * (apps/game-iso2/web/js/play/things/townThings.ts). Those a rule already shows are not listed twice.
 */
export const TOWN_KIT = [
  "bourgade_well", "bourgade_stall", "bourgade_fence", "bourgade_gate", "bourgade_scarecrow", "bourgade_quay", "bourgade_nets", "bourgade_crane",
  "bourgade_load_crate", "bourgade_load_sacks", "bourgade_load_cask", "tas_de_bois", "barque_peche", "voilier",
];

/** `items` gives the colour of what a building makes, for the pieces of its levels. */
export function ruleModels(builds: BuildDef[], items: ItemDef[] = []): { model: string; age: number; dress?: Dress }[] {
  const dressed = new Map<string, Dress>();
  // age 99: never built by the player (the wreck of the start)
  const last = Math.max(1, ...builds.map((b) => b.age).filter((a) => a < 99)), found = new Map<string, number>();
  const take = (model: string | null, age: number, def?: BuildDef) => {
    if (model && def?.levels?.length && !dressed.has(model)) {
      const made = def.workshop?.out[0]?.id ?? def.extractor?.item;
      dressed.set(model, { family: familyOf(def), goods: items.find((i) => i.id === made)?.color });
    }
    if (model && age < (found.get(model) ?? Infinity)) found.set(model, age);
  };
  for (const def of builds) {
    for (let age = def.age; age <= last; age++) {
      const many = def.building === "campement_a" ? HUTS.length : def.building === "immeuble_a" ? BLOCKS.length : 1;
      for (let n = 0; n < many; n++) take(modelOf(def, n, age), age, def);
    }
    // the town totem: every stage, its compact form and the things of its square (game/goals/totem.ts)
    if (isTownTotem(def)) {
      for (let stage = 1; stage <= TOTEM_STAGES.length; stage++) for (const m of [totemSquare(stage), totemSmall(stage), totemProps(stage)]) take(m, stage);
    }
    // the rocket stands on it, drawn apart (Iso game 2)
    if (def.role === "launchpad") take(ROCKET, def.age);
    // a wreck draws the model of its own name (as the 3D game does)
    if (def.salvage && PLACEABLES.some((p) => p.id === def.id)) take(def.id, 1);
  }
  take("chantier", 1);
  for (const id of TOWN_KIT) take(id, 1);
  return [...found].map(([model, age]) => ({ model, age, dress: dressed.get(model) })).sort((a, b) => a.age - b.age || a.model.localeCompare(b.model));
}
