/**
 * What the parts of a building are made of. A kit names the material of its
 * colour roles (`"materials": { "wall": "plaster", "post": "wood" }`), over its
 * archetype's; the 3D world draws each material's pattern (game-world3d,
 * wallFx.ts). A role with no material keeps the plain bricks and tiles. The 2D
 * sheets ignore them.
 */
export const MATERIALS = [
  "none", "plain", "hide", "bone", "rock", "bark", "wood", "thatch", "plaster", "masonry", "tiles", "leaf", "fire", "glass", "lit", "soil",
  // age 1, drawn like the paintings: stripped weathered wood, worn paint, sewn skin, dry stone, wicker
  "stripped", "paint", "skin", "dryrock", "wicker",
  // age 2 wood: straw thatch with fine strands, twisted rope, rounded boulders
  "straw", "twine", "boulder",
  // ages 6 to 9 (wallFxWorks.ts): bricks, slates, riveted paint, seamed sheets, concrete slabs, asphalt, setts, crushed stone
  "brickwork", "slate", "metal", "zinc", "concrete", "asphalt", "paving", "ballast",
  // a shop front: a window that is always lit at night
  "shopglass",
] as const;
export type Material = typeof MATERIALS[number];

/** The number of a material in the 3D shaders (0: none given). */
export const materialId = (m: string | undefined): number => Math.max(0, MATERIALS.indexOf((m ?? "none") as Material));

export const isMaterial = (v: unknown): v is Material => typeof v === "string" && (MATERIALS as readonly string[]).includes(v);

/** The material of a Voxel Environment model's role ("env.<model>.<role>"). */
export function envMaterial(role: string): Material {
  const r = role.split(".")[2] ?? "";
  if (/bark|trunk|stem/i.test(r)) return "bark";
  if (/leaf|grass|needle/i.test(r)) return "leaf";
  return /rock|stone/i.test(r) ? "rock" : "plain";
}
