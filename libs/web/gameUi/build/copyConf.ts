/**
 * Copy and paste of the settings of a building: what was copied is turned into the `configure` action of
 * another one, keeping only what that building can take. The rules still check it.
 */
import { placesOf } from "@iso-engine/game/conf.ts";
import type { BuildConf, BuildConfSet, BuildDef } from "@iso-engine/game/types.ts";

/** What was copied last, by the keys or by a window. */
export const clip: { conf: BuildConf | null } = { conf: null };

/** Can something be set on a building of this kind? */
export const hasSettings = (def: BuildDef): boolean => ["post", "workshop", "relay", "school", "depot"].includes(def.role) || !!def.arm;

/** What to ask of a `def` building so that it is set like `from`; null when it has nothing to set. */
export function pasteSet(from: BuildConf, def: BuildDef): BuildConfSet | null {
  if (!hasSettings(def)) return null;
  if (def.arm) return { only: from.only ?? null };
  if (def.role === "depot") return { stacks: from.stacks ?? null, refuse: from.refuse ?? null, keep: from.keep ?? null, priority: from.priority ?? 1, flow: from.flow ?? null };
  const places = placesOf(def);
  return {
    off: !!from.off,
    priority: from.priority ?? 1,
    crew: from.crew === undefined ? null : Math.min(places, from.crew),
    ...(def.workshop || def.extractor ? { stopAt: from.stopAt ?? null } : {}),
    ...(def.tableOf && from.stopAts ? { stopAts: from.stopAts } : {}),
  };
}
