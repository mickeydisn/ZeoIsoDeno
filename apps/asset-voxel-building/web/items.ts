/**
 * What the list shows, the two kinds of building: the buildings of Iso game 2 (one picture each: with a voxel model
 * edited here, or drawn by code like vehicles and bridges) with the sheets they are drawn from, and the wave collapse
 * buildings (grown by layers: Building Config, and the frozen ones of Iso game). Game 3D is not shown. Pure.
 */
import type { SingleBuilding } from "@iso-game/3d/singleBuildings.ts";
import type { GameId } from "@iso-engine/registry/games.ts";
import type { GameUse } from "@iso-engine/registry/gameUse.ts";
import { lifeSheet } from "@iso-engine/registry/lifeSheets.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";

/** The games this app speaks of. */
export const SHOWN_GAMES = ["game-iso", "game-iso2"] as const;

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
  | { kind: "wave"; config: string; /** The copy Iso game keeps (iso-config/v1). */ frozen: boolean; uses: string[] }
);

/** The address of a building of Iso game, and of one of Building Config: some models have the same name. */
export const layersId = (id: string) => `iso-game:${id}`;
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
  const seen = (games: readonly GameId[] = []) => games.filter((g) => (SHOWN_GAMES as readonly GameId[]).includes(g));
  /** The things of Iso game 2 that are code, by the model of the same name when there is one. */
  const code = new Map(use.life.map((group) => [group.replace(/^life_veh_/, ""), group]));
  const models = buildings.flatMap((b): Item[] => {
    const all = use.models[b.id] ?? [], games = seen(all);
    // only the 3D game draws it
    if (all.length && !games.length) return [];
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
      kind: "code", id: model ? id : group, label: model?.label ?? label, games: seen(use.sheets[group]), words: `${kind} ${group}`, group, heading: kind, source,
      sheets: groups.filter((g) => g.group === group).map((config) => ({ config, labels: null })),
    };
  });
  return [
    ...models,
    ...drawn,
    ...waves.map((w): Item => ({
      kind: "wave", id: waveId(w.id), label: w.name, games: w.game || w.villages.length ? ["game-iso2"] : [], words: w.villages.join(" "), config: w.id, frozen: false,
      uses: [...w.villages.length ? [`Trade village of Iso game 2: ${w.villages.join(", ")}`] : [], ...w.game ? ["Creation mode"] : []],
    })),
    ...Object.entries(use.isoBuildings).map(([id, name]): Item => ({ kind: "wave", id: layersId(id), label: name, games: ["game-iso"], words: "", config: id, frozen: true, uses: ["Iso game"] })),
  ];
}
