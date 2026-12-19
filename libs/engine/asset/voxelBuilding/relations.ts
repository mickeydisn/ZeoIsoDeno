/**
 * What a look reads, from the raw values (for the config graph, which must not
 * fail on a bad file): its kits, the Voxel Environment models their yards cite
 * (`env:<model>` items), and its building of generator-building. Pure.
 */
export const VOXEL_BUILDING_GEN_DIR = "voxel-building";

const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {});

/** The kit names a look cites (its layers' and tiles'). */
export function lookKits(look: unknown): Set<string> {
  const out = new Set<string>();
  for (const group of [rec(rec(look).layers), rec(rec(look).tiles)]) {
    for (const e of Object.values(group)) if (typeof rec(e).kit === "string") out.add(rec(e).kit as string);
  }
  return out;
}

/** The Voxel Environment models a kit's yard cites. */
export function kitEnvModels(kit: unknown): string[] {
  const items = rec(rec(kit).params).items;
  return typeof items === "string"
    ? items.split(",").map((s) => s.trim()).filter((s) => s.startsWith("env:")).map((s) => s.slice(4))
    : [];
}

export function lookReads(look: unknown, kitValue: (name: string) => unknown): { kits: Set<string>; models: Set<string>; building: string } {
  const kits = lookKits(look);
  const models = new Set<string>();
  for (const k of kits) kitEnvModels(kitValue(k)).forEach((m) => models.add(m));
  return { kits, models, building: String(rec(look).building ?? "") };
}
