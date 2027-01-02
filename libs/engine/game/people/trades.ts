/** The trade of a citizen, from where it works: the 3D gives each one its look. */
import type { BuildDef, Citizen, GameState, Rules } from "../types.ts";

export type Trade = "miner" | "carrier" | "builder" | "farmer" | "cook" | "smith" | "scholar" | "fisher" | "none";

/** What the fields and the woods give (the other posts dig: miners). */
const GROWN = ["wood", "fiber", "grain", "flax", "root", "resin", "meat", "hide"];

export function tradeOf(def: BuildDef | undefined, foods: readonly string[] = []): Trade {
  if (!def) return "none";
  if (def.role === "relay") return "carrier";
  if (def.role === "school") return "scholar";
  if (def.role === "nursery") return "farmer";
  if (def.extractor?.item === "fish") return "fisher";
  if (def.extractor) return GROWN.includes(def.extractor.item) || foods.includes(def.extractor.item) ? "farmer" : "miner";
  if (def.workshop) return def.workshop.out.some((o) => foods.includes(o.id)) ? "cook" : "smith";
  return "none";
}

export function citizenTrade(s: GameState, rules: Rules, z: Citizen): Trade {
  if (z.phase === "toSite" || z.phase === "build" || z.phase === "fetch" || z.phase === "haul") return "builder";
  const job = z.job === null ? undefined : s.placed.find((p) => p.id === z.job);
  return tradeOf(job && rules.builds.find((b) => b.id === job.build), rules.settings.foods);
}
