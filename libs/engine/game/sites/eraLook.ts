/**
 * The looks that follow the ages: the wall and some decorations have several models (all existing ones). A placed
 * building keeps the look of the age it was built in (`Placed.age`); the menus and the hand show the current age.
 */

/** By build id: [first age of the look, model], oldest first. */
const LOOKS: Record<string, readonly (readonly [number, string])[]> = {
  mur: [[1, "mur_age1"], [2, "mur_age2"], [3, "mur_age3"], [4, "mur_age4"], [5, "mur_age5"]],
  banc: [[1, "rondins_sieges"], [3, "tas_de_bois"], [5, "pierre_plate"]],
  fontaine: [[1, "pierre_plate"], [4, "mortier"], [6, "lavoir_sable"]],
  jetty: [[1, "ponton"], [4, "quai_pierre"]],
  street_lamp: [[1, "feu_de_camp"], [3, "torchere"], [6, "lampadaire"]],
};

/** The camp's huts and the town's blocks: building number `n` gets one of them, always the same. */
export const HUTS = ["hutte", "hutte_tipi", "hutte_mammouth"];
export const BLOCKS = ["immeuble_a", "immeuble_b", "immeuble_c", "immeuble_d", "immeuble_e"];

/** Every 3D model the build `def` can take, over all ages and variants. */
export function modelsOfBuild(def: { id: string; building: string }): string[] {
  if (def.building === "campement_a") return HUTS;
  if (def.building === "immeuble_a") return BLOCKS;
  const eras = LOOKS[def.id];
  return eras ? [...new Set(eras.map(([, model]) => model))] : [def.building];
}

/** The model to draw for the build `def` in the age `age`. */
export function eraModel(def: { id: string; building: string }, age: number): string {
  const looks = LOOKS[def.id];
  if (!looks) return def.building;
  return looks.reduce((model, [from, next]) => (age >= from ? next : model), looks[0][1]);
}
