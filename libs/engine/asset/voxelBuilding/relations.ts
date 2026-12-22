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

/** It is drawn in 2D. */
export const kitIn2d = (kit: unknown): boolean => Array.isArray(rec(kit).in2d) && (rec(kit).in2d as unknown[]).length > 0;
