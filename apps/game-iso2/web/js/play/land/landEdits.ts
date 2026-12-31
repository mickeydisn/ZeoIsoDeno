/** What the game changes on the drawn land: plants hidden, levels given by the paths and the buildings, the earth moved. */
import type { LandChange } from "../../../../../../iso-game/protocol/scene.ts";
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import type { Point } from "../../../../../../libs/engine/game/types.ts";
import { plantPicture } from "../../../../../../libs/engine/asset/isoLife/land/trees.ts";
import type { GameLand } from "../../../../../../libs/engine/generator/map/land.ts";
import type { PlantSeen } from "../../../../../../libs/web/gameUi/play/world/scene.ts";
import { Banks2D } from "./earthThings.ts";
import type { Effects } from "../scene/effects.ts";
import type { LandIso } from "./landIso.ts";

/** A tile and its level, in levels of the land. */
export type TileLevel = { x: number; y: number; level: number };

type Changes = Required<Omit<LandChange, "paint" | "things" | "coat" | "town">>;

export class LandEdits {
  readonly hidden = new Set<string>();
  /** Changes of the land since the last picture. */
  changed: Changes = { hide: [], show: [], level: [], wet: [] };
  /** The tiles whose level the game changed, by who asked (`bld-<id>`, `earth`: the paths and the rails). */
  readonly flats = new Map<string, TileLevel[]>();
  readonly sides = new Banks2D();
  /** The tiles whose level changed since the sides of the earth were last drawn. */
  readonly touched = new Set<string>();
  /** The levels of the earth, by tile: tens of thousands in a big city, so only those the land moved are written again. */
  private earthLevels = new Map<string, TileLevel>();

  constructor(private parts: { land: LandIso }, private effects: Effects) {}

  private get gradedLand(): GameLand {
    return this.parts.land.land;
  }

  /** Another land is drawn. */
  reset(): void {
    this.hidden.clear();
    this.flats.clear();
    this.changed = { hide: [], show: [], level: [], wet: [] };
  }

  hide(x: number, y: number): void {
    this.hidden.add(tileKey(x, y));
    this.parts.land.hide(x, y);
    this.changed.hide.push([x, y]);
  }
  show(x: number, y: number): void {
    this.hidden.delete(tileKey(x, y));
    this.parts.land.show(x, y);
    this.changed.hide = this.changed.hide.filter((t) => t[0] !== x || t[1] !== y);
    this.changed.show.push([x, y]);
  }

  pictureOf(p: PlantSeen): string {
    return plantPicture(p.label, p.x, p.y, this.parts.land.colorAt(p.x, p.y));
  }

  /** A plant sways: its own picture is replaced by one that moves, for a moment. */
  sway(x: number, y: number): void {
    const p = this.parts.land.plantAt(x, y);
    if (!p) return;
    this.changed.hide.push([x, y]);
    this.effects.sway(x, y, this.pictureOf(p), () => !this.hidden.has(tileKey(x, y)) && this.changed.show.push([x, y]));
  }

  /** The level another than `owner` gives to a tile (the last one who does). The earth is looked up by tile, not walked. */
  private heldBy(owner: string, x: number, y: number): number | undefined {
    let kept: number | undefined;
    for (const [other, list] of this.flats) if (other !== owner) kept = (other === "earth" ? this.earthLevels.get(tileKey(x, y)) : list.find((t) => t.x === x && t.y === y))?.level ?? kept;
    return kept;
  }

  /** The levels `owner` gives to some tiles, in the place of those it gave before; none: the land as it was. Only what changes is drawn again. */
  setLevels(owner: string, tiles: TileLevel[]): void {
    const { land } = this.parts, now = new Set(tiles.map((t) => tileKey(t.x, t.y))), old = new Map(this.flats.get(owner)?.map((t) => [tileKey(t.x, t.y), t]));
    for (const { x, y } of old.values()) {
      if (now.has(tileKey(x, y))) continue;
      // another owner may hold this tile, or the game's earth: the drawing does not go back to the map's ground
      const kept = this.heldBy(owner, x, y);
      land.setLevel(x, y, kept ?? null);
      this.touched.add(tileKey(x, y));
      this.changed.level.push({ x, y, level: kept ?? land.land?.movedAt?.(x, y) ?? null });
    }
    for (const t of tiles) {
      if (old.get(tileKey(t.x, t.y))?.level === t.level) continue;
      land.setLevel(t.x, t.y, t.level);
      this.touched.add(tileKey(t.x, t.y));
      this.changed.level.push({ ...t });
    }
    if (owner === "earth") this.firstEarth(tiles);
    if (tiles.length) this.flats.set(owner, tiles);
    else this.flats.delete(owner);
  }

  /** The first levels of the earth seen: all of them. */
  firstEarth(works: TileLevel[]): void {
    this.earthLevels = new Map(works.map((t) => [tileKey(t.x, t.y), t]));
  }

  moveEarth(moved: readonly Point[]): void {
    const { land } = this.parts;
    for (const { x, y } of moved) {
      const k = tileKey(x, y), level = this.gradedLand.movedAt(x, y), was = this.earthLevels.get(k);
      // the land has moved, whether the drawing had this level already or not
      this.touched.add(k);
      if (level === was?.level) continue;
      if (level === undefined) {
        this.earthLevels.delete(k);
        // as setLevels: another owner may hold this tile
        const kept = this.heldBy("earth", x, y);
        land.setLevel(x, y, kept ?? null);
        this.changed.level.push({ x, y, level: kept ?? null });
        continue;
      }
      this.earthLevels.set(k, { x, y, level });
      land.setLevel(x, y, level);
      this.changed.level.push({ x, y, level });
    }
    if (this.earthLevels.size) this.flats.set("earth", [...this.earthLevels.values()]);
    else this.flats.delete("earth");
  }
}
