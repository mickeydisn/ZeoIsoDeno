/**
 * The city on the shared map: `MapCityWorld` gives the city algorithm tiles
 * from a `MapStore` and runs its tile actions with `MapActions`. The game
 * and the City editor both use it; only the building maker and the region differ.
 *
 * With a `region` (the editor) every change of level, colour and frise is also
 * written to the open journal, as (tile index in the region, value): the
 * replay rebuilds any step from the terrain and the journals before it.
 */
import type { MapStore } from "../../map/store.ts";
import type { MapActions } from "../../map/actions/mapActions.ts";
import type { MapAction } from "../../map/actions/actions/registry.ts";
import type { Tile } from "../../map/tile.ts";
import { createRng as rng } from "../../core/rng.ts";
import { type CityWorld, type Journal, packRgb, type TileAction } from "./sim/world.ts";

/** A square of the map the editor shows. */
export interface Region {
  x: number;
  y: number;
  size: number;
}

/** Builds a building of `type` at (x, y); returns the number of tiles it covers. */
export type BuildingMaker = (world: MapCityWorld, x: number, y: number, id: number, type: string) => number;

interface Shadow {
  lvl: number;
  color: number;
  frise: boolean;
}

export class MapCityWorld implements CityWorld {
  journal: Journal | null = null;
  private readonly shadow = new Map<Tile, Shadow>();

  /** `region`: also journal the changes inside it (the listener lives as long as the map). */
  constructor(
    readonly map: MapStore,
    private readonly actions: MapActions,
    private readonly makeBuilding: BuildingMaker,
    readonly region?: Region,
  ) {
    if (region) map.onChange((tile) => this.changed(tile));
  }

  getTile(x: number, y: number): Tile {
    return this.map.getTile(x, y);
  }

  doActions(actions: TileAction[]): void {
    this.actions.doActions(actions as MapAction[]);
  }

  createBuilding(x: number, y: number, id: number, type: string): number {
    return this.makeBuilding(this, x, y, id, type);
  }

  /** Index of a tile in the region, -1 when it is outside. */
  index(tile: Tile): number {
    const r = this.region;
    if (!r) return -1;
    const dx = tile.x - r.x, dy = tile.y - r.y;
    return dx < 0 || dy < 0 || dx >= r.size || dy >= r.size ? -1 : dy * r.size + dx;
  }

  /** Writes a building mark to the journal (the editor's building layer). */
  noteBuild(tile: Tile, value: number): void {
    const i = this.index(tile);
    if (i >= 0) this.journal?.build.push(i, value);
  }

  private changed(tile: Tile): void {
    let s = this.shadow.get(tile);
    if (!s) {
      // First change: before it the tile was as its source made it.
      s = { lvl: tile.cell.lvl, color: packRgb(tile.genColor), frise: false };
      this.shadow.set(tile, s);
    }
    const i = this.index(tile);
    const j = this.journal;
    const lvl = tile.lvl, color = packRgb(tile.color), frise = tile.isFrise;
    if (lvl !== s.lvl) {
      s.lvl = lvl;
      if (j && i >= 0) j.lvl.push(i, lvl);
    }
    if (color !== s.color) {
      s.color = color;
      if (j && i >= 0) j.color.push(i, color);
    }
    if (frise !== s.frise) {
      s.frise = frise;
      if (j && i >= 0) j.frise.push(i, frise ? 1 : 0);
    }
  }
}

/**
 * The editor's stand-in for the building generator: covers `size` free tiles
 * grown at random from (x, y), flattened to the level of (x, y).
 */
export function previewBuildings(size: number, seed: number): BuildingMaker {
  return (world, x, y, id) => coverTiles(world, x, y, id, size, seed * 7919 + id);
}

function coverTiles(world: MapCityWorld, x: number, y: number, id: number, size: number, seed: number): number {
  const start = world.getTile(x, y);
  if (!start.isLoaded || start.building) return 0;
  const random = rng(seed);
  const lvl = start.lvl;
  let taken = 0;
  const seen = new Set<Tile>([start]);
  const frontier: Tile[] = [start];
  while (frontier.length && taken < size) {
    const t = frontier.splice(Math.floor(random() * frontier.length), 1)[0];
    if (t !== start && (t.isBlock || t.isFrise || t.building || Math.abs(t.lvl - lvl) > 2)) continue;
    t.building = { toJsonInfo: () => ({ possibleFace: [], isFaceConfigured: false, isFaceConfiguredType: "", computePosibleFace: [], score: 0, building: null }) };
    world.noteBuild(t, id + 1);
    t.lvl = lvl;
    taken++;
    for (const n of t.nearTiles) {
      if (n.isLoaded && !seen.has(n)) {
        seen.add(n);
        frontier.push(n);
      }
    }
  }
  return taken;
}
