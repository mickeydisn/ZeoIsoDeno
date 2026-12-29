/** Exchange villages of the later ages, shown in the inventory only: not in the rules, so not in the game yet. Pure. */
import type { NeighbourDef } from "@iso-engine/game/worldTypes.ts";

const planned = (id: string, name: string, age: number, biome: string, text: string, wants: NeighbourDef["wants"], gives: NeighbourDef["gives"], seed: number): NeighbourDef => ({
  id, name, age, biome, text, wants, gives, trust: 3, distance: [0, 0],
  buildings: [{ config: "", seed, size: "large", dx: 0, dy: 0, role: "trade" }],
});

export const PLANNED_OUTPOSTS: readonly NeighbourDef[] = [
  planned("foundry_hills", "Les Fondeurs des collines", 5, "mountain", "Leurs hauts fourneaux ne s’éteignent jamais. Ils fondent l’acier et tirent des tuyaux, contre des conserves et des caisses.",
    [{ id: "preserves", n: 8 }, { id: "crate", n: 4 }], [{ id: "steel", n: 6 }, { id: "pipe", n: 6 }], 3),
  planned("relay_station", "La Station du relais", 6, "forest", "Une station cachée sous les sapins, qui écoute au loin. Fil et cristaux contre des boîtes de conserve et de la corde.",
    [{ id: "canned_food", n: 10 }, { id: "rope", n: 4 }], [{ id: "wire", n: 10 }, { id: "crystal", n: 4 }], 3),
  planned("hidden_lab", "Le Laboratoire caché", 7, "desert", "Derrière un mur éclairé, au milieu des sables, on fabrique alliages et puces. On y manque de rations et de tissu.",
    [{ id: "ration", n: 10 }, { id: "cloth", n: 4 }], [{ id: "alloy", n: 6 }, { id: "chip", n: 2 }], 3),
];
