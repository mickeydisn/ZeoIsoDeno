/**
 * What a plant of the map is called, for the player. The map's labels (vox_tree_pineTallB...)
 * become a short kind ("pine"); the French name of a kind is the rules file's text `plant_<kind>`.
 * Pure: no DOM.
 */
import { say } from "@iso-engine/game/rules.ts";
import type { Rules } from "@iso-engine/game/types.ts";

/** The kind of a plant from its sheet and label. */
export function kindOf(sheet: string, label: string): string {
  const l = label.toLowerCase();
  if (sheet === "Faune") return l.includes("peau") ? "fur" : "game";
  if (l.includes("ore_")) return l.slice(l.indexOf("ore_")).split("_").slice(0, 2).join("_"); // ore_iron, ore_copper, ore_coal
  if (l.includes("cactus")) return "cactus";
  if (l.includes("mushroom")) return "mushroom";
  if (l.includes("wheat")) return "wheat";
  if (l.includes("bamboo")) return "bamboo";
  if (l.includes("fern")) return "fern";
  if (l.includes("reed")) return "reed";
  if (l.includes("bush")) return "bush";
  if (l.includes("flower")) return "flower";
  if (l.includes("grass")) return "grass";
  if (sheet === "VoxRock" || l.includes("rock") || l.includes("stone")) return l.includes("small") ? "pebble" : "rock";
  if (l.includes("pine")) return "pine";
  if (l.includes("palm")) return "palm";
  if (sheet === "VoxTree") return "tree";
  return "plant";
}

/** The name shown for a plant. */
export function plantName(rules: Rules, sheet: string, label: string): string {
  return say(rules, `plant_${kindOf(sheet, label)}`);
}
