/**
 * What the list shows, the two kinds of building: the buildings of Iso game 2 (one picture each: with a voxel model
 * edited here, or drawn by code like vehicles and bridges) with the sheets they are drawn from, and the wave collapse
 * buildings (grown by layers: Building Config). Pure.
 */
import type { SingleBuilding } from "@iso-game/3d/singleBuildings.ts";
import type { GameId } from "@iso-engine/registry/games.ts";
import type { GameUse } from "@iso-engine/registry/gameUse.ts";
import { lifeSheet } from "@iso-engine/registry/lifeSheets.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";

/** A sheet of the Asset Manager and the rows of it that draw an item (null: all of them). */
export interface ItemSheet {
  config: TypeAssetGroupConfig;
  labels: ReadonlySet<string> | null;
}

/** A wave collapse building of Building Config. */
export interface Wave {
  id: string;
  name: string;
  /** Placed by hand in the creation mode. */
  game: boolean;
  /** The villages of Iso game 2 (rules `neighbours[].buildings`) where it stands. */
  villages: string[];
}

export type Item = { id: string; label: string; games: GameId[]; /** Words the search finds too. */ words: string } & (
  | { kind: "model"; building: SingleBuilding; sheets: ItemSheet[] }
  | { kind: "code"; group: string; heading: string; source: string; sheets: ItemSheet[] }
  | { kind: "wave"; config: string; uses: string[] }
);

/** The address of a building of Building Config: some models have the same name. */
export const waveId = (id: string) => `wave:${id}`;

/** The rows of the groups that draw the voxel model `id`: its Single_ sheet whole, and the sheets naming it. */
export function sheetsOf(id: string, groups: TypeAssetGroupConfig[]): ItemSheet[] {
  const named = new RegExp(`^(bld|veh|base|fill|lit|lvl|part|stage)_${id}(_\\d+)?$`);
  return groups.flatMap((config): ItemSheet[] => {
    if (config.group === `Single_${id}`) return [{ config, labels: null }];
    const labels = config.images.map((i) => i.label).filter((l) => named.test(l));
    return labels.length ? [{ config, labels: new Set(labels) }] : [];
  });
}

export function itemsOf(buildings: SingleBuilding[], use: GameUse, groups: TypeAssetGroupConfig[], waves: Wave[] = []): Item[] {
  /** The things of Iso game 2 that are code, by the model of the same name when there is one. */
  const code = new Map(use.life.map((group) => [group.replace(/^life_veh_/, ""), group]));
  const models = buildings.flatMap((b): Item[] => {
    const games = use.models[b.id] ?? [];
    const sheets = sheetsOf(b.id, groups);
    // Iso game 2 draws it from a sheet made by code, not from this model
    if (code.has(b.id) && !sheets.some((s) => s.config.group === `Single_${b.id}`)) return [];
    code.delete(b.id);
    return [{ kind: "model", id: b.id, label: b.label, games, words: b.rules.map((r) => r.name).join(" "), building: b, sheets }];
  });
  const drawn = [...code].map(([id, group]): Item => {
    const { label, kind, source } = lifeSheet(group)!;
    const model = buildings.find((b) => b.id === id);
    return {
      kind: "code", id: model ? id : group, label: model?.label ?? label, games: use.sheets[group] ?? [], words: `${kind} ${group}`, group, heading: kind, source,
      sheets: groups.filter((g) => g.group === group).map((config) => ({ config, labels: null })),
    };
  });
  return [
    ...models,
    ...drawn,
    ...waves.map((w): Item => ({
      kind: "wave", id: waveId(w.id), label: w.name, games: w.game || w.villages.length ? ["game-iso2"] : [], words: w.villages.join(" "), config: w.id,
      uses: [...w.villages.length ? [`Trade village of Iso game 2: ${w.villages.join(", ")}`] : [], ...w.game ? ["Creation mode"] : []],
    })),
  ];
}
