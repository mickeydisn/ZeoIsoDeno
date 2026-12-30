/** What the page lays on the ground: roads, coats and other pieces, tile by tile. */
import type { SceneGround } from "@iso-game/protocol/scene.ts";
import { EARTH_WAY, LAND_SIDE, MADE_WAY, NO_WAY, tileKey, type Way, type Ways } from "./land.ts";

export class GroundPieces implements Ways {
  private pieces = new Map<number, SceneGround[]>();
  /** Of each square of land: how many times its roads changed. */
  private stamps = new Map<number, number>();

  /** `changed`: the picture of this tile is out of date. */
  constructor(private changed: (x: number, y: number) => void) {}

  at(x: number, y: number): SceneGround[] | undefined {
    return this.pieces.get(tileKey(x, y));
  }

  way(x: number, y: number): Way {
    let way: Way = NO_WAY;
    for (const { look, label } of this.pieces.get(tileKey(x, y)) ?? []) {
      if (look !== "road") continue;
      if (!label?.startsWith("path_earth_")) return MADE_WAY;
      way = EARTH_WAY;
    }
    return way;
  }

  wayStamp(cx: number, cy: number): number {
    return this.stamps.get(tileKey(cx, cy)) ?? 0;
  }

  put(g: SceneGround): void {
    this.stamp(g);
    const key = tileKey(g.x, g.y), list = this.pieces.get(key) ?? [];
    this.pieces.set(key, [...list.filter((p) => p.id !== g.id), g]);
    this.changed(g.x, g.y);
  }

  drop(g: SceneGround): void {
    this.stamp(g);
    const key = tileKey(g.x, g.y), list = (this.pieces.get(key) ?? []).filter((p) => p.id !== g.id);
    if (list.length) this.pieces.set(key, list);
    else this.pieces.delete(key);
    this.changed(g.x, g.y);
  }

  private stamp(g: SceneGround): void {
    if (g.look !== "road") return;
    const key = tileKey(Math.floor(g.x / LAND_SIDE), Math.floor(g.y / LAND_SIDE));
    this.stamps.set(key, (this.stamps.get(key) ?? 0) + 1);
  }
}
