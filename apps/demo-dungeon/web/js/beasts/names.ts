/** The boosts and the weapons, said: the same words in a dungeon and in « La Grande Arène ». Pure. */
import type { Arm, Boost } from "@iso-engine/generator/voxelBuilding/places/dungeonDressing.ts";
import type { DungeonId } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { FOLK } from "./catalog.ts";

export const BOOST_NAMES: Record<Boost, string> = { life: "Vie", speed: "Bottes légères", damage: "Dégâts", armor: "Bouclier", lance: "Lance", staff: "Bâton", hammer: "Marteau", boomerang: "Boomerang", fan: "Couteaux", dagger: "Dague", chain: "Foudre", bomb: "Bombes", frost: "Givre" };

/** The name a boost has in that dungeon (null: none in particular): its blade, its ward, the form of an arm. */
export function boostName(boost: Boost | "sword", dungeon: DungeonId | null): string {
  const folk = dungeon ? FOLK[dungeon] : null;
  if (boost === "sword") return folk?.blade.name ?? "Épée";
  if (boost === "armor") return folk?.ward.name ?? BOOST_NAMES.armor;
  return folk?.forms?.[boost as Arm]?.name ?? BOOST_NAMES[boost];
}
