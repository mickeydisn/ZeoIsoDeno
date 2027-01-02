/** What a 3D kit reads and writes, from its raw value (for the config graph, which must not fail on a bad file). Pure. */
/** The folder of img/asset-gen (and of img/asset-opti) the kits drawn in 2D go to. */
export const VOXEL_KIT_GEN_DIR = "voxel-kit";

const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {});

/** The Voxel Environment models a kit's yard cites (`env:<model>` items). */
export function kitEnvModels(kit: unknown): string[] {
  const items = rec(rec(kit).params).items;
  return typeof items === "string"
    ? items.split(",").map((s) => s.trim()).filter((s) => s.startsWith("env:")).map((s) => s.slice(4))
    : [];
}

/** The kit's own palette, as a set of colours. */
export const OWN_COLORS = "own";
/** The sets of colours of a kit: its own, then the named ones. Each is drawn in 2D. */
export const colorSets = (kit: unknown): string[] => [OWN_COLORS, ...Object.keys(rec(rec(kit).colors))];

/** The name of the 2D version of a 3D kit: its 2D kit, its sheet and its Asset Manager group. */
export const kit2dName = (kit: string, colors = OWN_COLORS): string => `3d-${kit}${colors === OWN_COLORS ? "" : `-${colors}`}`;

/** A house kit as high as the building asks; one that sets its own height keeps it. */
export const canStack = (kit: unknown): boolean => rec(kit).archetype === "house" && rec(rec(kit).params).storeys === undefined;
