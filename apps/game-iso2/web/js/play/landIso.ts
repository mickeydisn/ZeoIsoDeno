/**
 * The land of the game as the iso scene reads it: `GameLand` (the one of the rules), the plants taken away, and the
 * ground made flat under what is built. The worker draws the same land (iso-game/runtime/gameLandRole.ts). Pure.
 */
import { isOre } from "../../../../../libs/engine/generator/map/plants.ts";
import { GameLand, type LandPlant } from "../../../../../libs/engine/generator/map/land.ts";
import { CHUNK_SIZE } from "../../../../../libs/engine/core/const.ts";
import { terrace } from "../../../../../libs/engine/iso/view.ts";
import type { Point } from "../../../../../libs/engine/game/types.ts";
import type { PlantSeen, SceneLand } from "../../../../../libs/web/gameUi/play/scene.ts";

const key = (x: number, y: number) => `${x},${y}`;

/** How tall the picture of a plant is, in tiles (64 px at zoom 1). */
export function plantHeight(p: { sheet: string; label: string }): number {
  if (isOre(p.label)) return 0.4;
  if (p.sheet === "VoxTree") return /bush|fern|reed/.test(p.label) ? 0.8 : /cactus/.test(p.label) ? 1 : 1.9;
  return p.sheet === "VoxRock" ? 0.55 : 0.4;
}

const seen = (p: LandPlant): PlantSeen => ({ ...p, height: plantHeight(p) });

export class LandIso implements SceneLand {
  private flat = new Map<string, number>();
  private ready = new Set<string>();

  constructor(readonly land: GameLand) {}

  // ---------- the levels, for the screen ----------

  /** The level of tile (x, y): the land's own, or the flat one under a building. */
  groundAt = (x: number, y: number): number => this.flat.get(key(x, y)) ?? this.land.lvlAt(x, y);
  /** The one drawn: whole steps (the cartoon ground). */
  levelAt = (x: number, y: number): number => terrace(this.groundAt(x, y));

  /** The ground of these tiles is drawn at one level: the one of the middle tile, where the building stands. */
  flatten(cells: Point[]): number {
    const xs = cells.map((c) => c.x), ys = cells.map((c) => c.y), x = Math.min(...xs), y = Math.min(...ys);
    const level = this.land.lvlAt(x + Math.floor((Math.max(...xs) - x + 1) / 2), y + Math.floor((Math.max(...ys) - y + 1) / 2));
    for (const c of cells) this.flat.set(key(c.x, c.y), level);
    return level;
  }
  /** The ground of these tiles is the land's own again. */
  unflatten(cells: Point[]): void {
    for (const c of cells) this.flat.delete(key(c.x, c.y));
  }

  // ---------- the chunks ----------

  /** Makes the nearest chunk still missing within `reach` chunks of a point; false when all are there. */
  prepare(at: Point, reach: number): boolean {
    const cx = Math.floor(at.x / CHUNK_SIZE), cy = Math.floor(at.y / CHUNK_SIZE);
    for (let r = 0; r <= reach; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          const k = key(cx + dx, cy + dy);
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || this.ready.has(k)) continue;
          this.land.chunk(cx + dx, cy + dy);
          this.ready.add(k);
          return true;
        }
      }
    }
    return false;
  }

  // ---------- the questions of the game ----------

  plantAt = (x: number, y: number, withTaken = false): PlantSeen | null => {
    const p = this.land.plantAt(x, y, withTaken);
    return p && seen(p);
  };
  /** Every plant stands in the middle of its tile. */
  placeOf = (p: PlantSeen): Point => ({ x: p.x + 0.5, y: p.y + 0.5 });
  oreAt = (x: number, y: number) => this.land.oreAt(x, y);
  /** As drawn: the tile under the point. */
  dryAt = (x: number, y: number): boolean => !this.land.wetTile(Math.floor(x), Math.floor(y));
  wetTile = (x: number, y: number): boolean => this.land.wetTile(x, y);
  dryTiles = (cells: Point[]): boolean => this.land.groundOf(cells).dry;
  blocked = (cells: Point[]): string | null => this.land.blocked(cells);
  colorAt = (x: number, y: number) => this.land.colorAt(Math.floor(x), Math.floor(y));

  hide(x: number, y: number): void {
    this.land.hideTiles([{ x, y }]);
  }
  show(x: number, y: number): void {
    this.land.showTiles([{ x, y }]);
  }
}
