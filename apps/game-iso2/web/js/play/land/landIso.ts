/**
 * The land of the game as the iso scene reads it: `GameLand` (the one of the rules), the plants taken away, and the
 * ground made flat under what is built. The worker draws the same land (iso-game/runtime/gameLandRole.ts). Pure.
 */
import { isSnowy } from "../../../../../../libs/engine/asset/isoLife/land/trees.ts";
import { isOre } from "../../../../../../libs/engine/generator/map/plants/plants.ts";
import { GameLand, type LandPlant } from "../../../../../../libs/engine/generator/map/land.ts";
import { CHUNK_SIZE } from "../../../../../../libs/engine/core/const.ts";
import { terrace } from "../../../../../../libs/engine/iso/view.ts";
import type { Point } from "../../../../../../libs/engine/game/types.ts";
import type { PlantSeen, SceneLand } from "../../../../../../libs/web/gameUi/play/world/scene.ts";

/** Half the width of a camp, and how far a green place is looked for (tiles). */
const CAMP = 12, FAR = 180;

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

  constructor(readonly land: GameLand) {}

  // ---------- the levels, for the screen ----------

  /** The level of tile (x, y): the land's own, or the one the game gave it. */
  groundAt = (x: number, y: number): number => this.flat.get(key(x, y)) ?? this.land.lvlAt(x, y);
  /** The level drawn before any earthwork. */
  naturalAt = (x: number, y: number): number => terrace(this.land.naturalAt(x, y));
  /** The one drawn: whole steps (the cartoon ground). */
  levelAt = (x: number, y: number): number => terrace(this.groundAt(x, y));

  /** The level a building stands at: the one of its middle tile. */
  middle(cells: Point[]): number {
    const xs = cells.map((c) => c.x), ys = cells.map((c) => c.y), x = Math.min(...xs), y = Math.min(...ys);
    return this.land.lvlAt(x + Math.floor((Math.max(...xs) - x + 1) / 2), y + Math.floor((Math.max(...ys) - y + 1) / 2));
  }
  /** The game gives this tile a level of its own (a building, a path, a rail); null: the land's again. */
  setLevel(x: number, y: number, level: number | null): void {
    if (level === null) this.flat.delete(key(x, y));
    else this.flat.set(key(x, y), level);
  }

  /** Snow within a camp's width of a point. */
  cold(at: Point): boolean {
    for (let dx = -CAMP; dx <= CAMP; dx += 4) for (let dy = -CAMP; dy <= CAMP; dy += 4) if (isSnowy(this.land.colorAt(Math.floor(at.x) + dx, Math.floor(at.y) + dy))) return true;
    return false;
  }

  /** The nearest green place to start a game: dry, no snow over a camp's width. The given one when the land has none near. */
  greenSpot(at: Point): Point {
    const { land } = this, green = (x: number, y: number) => {
      for (let dx = -CAMP; dx <= CAMP; dx += 4) for (let dy = -CAMP; dy <= CAMP; dy += 4) if (land.wetTile(x + dx, y + dy)) return false;
      return !this.cold({ x, y });
    };
    for (let r = 0; r <= FAR; r += 6) {
      for (let i = 0, n = Math.max(1, r); i < n; i++) {
        const x = Math.floor(at.x + Math.cos(i / n * 2 * Math.PI) * r), y = Math.floor(at.y + Math.sin(i / n * 2 * Math.PI) * r);
        if (green(x, y)) return { x: x + 0.5, y: y + 0.5 };
      }
    }
    return at;
  }

  // ---------- the chunks ----------

  /** Makes the nearest chunk still missing within `reach` chunks of a point; false when all are there. */
  prepare(at: Point, reach: number): boolean {
    const cx = Math.floor(at.x / CHUNK_SIZE), cy = Math.floor(at.y / CHUNK_SIZE);
    for (let r = 0; r <= reach; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || this.land.keep(cx + dx, cy + dy)) continue;
          this.land.chunk(cx + dx, cy + dy);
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
  plantsNear = (x: number, y: number, radius: number) => this.land.plantsNear(x, y, radius);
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

/** One land for who keeps it, whatever the map shown: each question goes to the one of the moment. */
export const landShown = (now: () => SceneLand): SceneLand => ({
  plantAt: (x, y, withTaken) => now().plantAt(x, y, withTaken),
  plantsNear: (x, y, radius) => now().plantsNear!(x, y, radius),
  placeOf: (plant) => now().placeOf(plant),
  oreAt: (x, y) => now().oreAt(x, y),
  dryAt: (x, y) => now().dryAt(x, y),
  wetTile: (x, y) => now().wetTile(x, y),
  dryTiles: (cells) => now().dryTiles(cells),
  blocked: (cells) => now().blocked(cells),
  colorAt: (x, y) => now().colorAt(x, y),
});
