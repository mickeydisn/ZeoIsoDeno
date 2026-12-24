/** The family of a building: for the tabs of a build menu and for the colours of the map. Pure. */
import type { BuildDef } from "@iso-engine/game/types.ts";

/** Each building has one, whatever its role: camp, home, gather, make, move, town. */
export function categoryOf(b: BuildDef): string {
  if (b.houses || b.role === "home" || b.role === "house") return "home";
  if (b.role === "post" || b.role === "nursery" || b.extractor) return "gather";
  if (b.workshop || b.power || b.pole) return "make";
  if (b.role === "relay" || b.arm) return "move";
  if (b.shop || b.role === "decor" || b.role === "school") return "town";
  return "camp";
}
