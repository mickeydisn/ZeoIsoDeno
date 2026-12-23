/**
 * What the list shows: the voxel models (edited here), the buildings of Iso game (layers of pictures, edited in
 * Building Config) and what Iso game 2 draws by code (vehicles, bridges, rails). Pure.
 */
import type { SingleBuilding } from "@iso-game/3d/singleBuildings.ts";
import type { GameId } from "@iso-engine/registry/games.ts";
import type { GameUse } from "@iso-engine/registry/gameUse.ts";
import { lifeSheet } from "@iso-engine/registry/lifeSheets.ts";

export type Item = { id: string; label: string; games: GameId[]; /** Words the search finds too. */ words: string } & (
  | { kind: "model"; building: SingleBuilding }
  | { kind: "layers"; config: string }
  | { kind: "code"; group: string; heading: string; source: string }
);

/** The address of a building of Iso game: some models have the same name. */
export const layersId = (id: string) => `iso-game:${id}`;

export function itemsOf(buildings: SingleBuilding[], use: GameUse): Item[] {
  return [
    ...buildings.map((b): Item => ({ kind: "model", id: b.id, label: b.label, games: use.models[b.id] ?? [], words: b.rules.map((r) => r.name).join(" "), building: b })),
    ...Object.entries(use.isoBuildings).map(([id, name]): Item => ({ kind: "layers", id: layersId(id), label: name, games: ["game-iso"], words: "", config: id })),
    ...use.life.map((group): Item => {
      const { label, kind, source } = lifeSheet(group)!;
      return { kind: "code", id: group, label, games: use.sheets[group] ?? [], words: kind, group, heading: kind, source };
    }),
  ];
}
