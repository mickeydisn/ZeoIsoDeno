/** What stands on the land itself (plants, walls, grounds): all of it near, what the pictures of the land hold far away. */
import { ISO_TILE_STEP_X as SX, ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import type { GroundPictures } from "./groundPictures.ts";
import type { Hills } from "../light/hills.ts";
import type { Jobs } from "../jobs.ts";
import { LAND_SIDE, type LandThing, type SceneLand, tileKey } from "./land.ts";
import { keyX, keyY, type Mend } from "./mend.ts";
import type { Patch } from "./patches.ts";
import type { Pictures } from "../sheets/pictures.ts";
import { SceneScreen } from "../camera/screen.ts";
import { covers, FADED, type PlayerSpot } from "../light/seeThrough.ts";
import type { SceneSheets } from "../sheets/sheets.ts";
import { BEHIND_HILL, type Veil } from "../light/veil.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

export class LandThings {
  /** The plants are drawn as the pictures of the land hold them: none is seen through. */
  private whole = false;

  constructor(
    private land: SceneLand,
    private ground: GroundPictures,
    private sheets: SceneSheets,
    private jobs: Jobs,
    private pictures: Pictures,
    private hills: Hills,
    private mend: Mend,
    private veil: Veil,
  ) {}

  /** Those of the squares that no picture holds. */
  queue(screen: SceneScreen, player: PlayerSpot | undefined): void {
    for (const [cx, cy] of screen.eachSquare(LAND_SIDE)) {
      if (!screen.sees(cx * LAND_SIDE, cy * LAND_SIDE, LAND_SIDE, LAND_SIDE, 40, 40)) continue;
      if (this.ground.holds(cx, cy)) continue;
      for (const t of this.land.square(cx, cy)?.things ?? []) this.one(screen, t, player);
    }
  }

  /** What stands on the tiles before the sprites, from the squares held in pictures (the others are drawn already), in the order of these pictures. */
  again(screen: SceneScreen, player: PlayerSpot | undefined): void {
    const squares = new Map<number, [number, number]>(), { before, patches } = this.mend;
    for (const key of before.keys()) {
      const cx = Math.floor(keyX(key) / LAND_SIDE), cy = Math.floor(keyY(key) / LAND_SIDE);
      if (this.ground.holds(cx, cy)) squares.set(tileKey(cx, cy), [cx, cy]);
    }
    for (const [cx, cy] of [...squares.values()].sort((a, b) => b[0] + b[1] - a[0] - a[1] || a[0] - b[0])) {
      for (const t of this.land.square(cx, cy)?.things ?? []) {
        const inPatches = before.get(tileKey(Math.round(t.x), Math.round(t.y))), first = this.jobs.count;
        if (!inPatches) continue;
        this.one(screen, t, player, true);
        this.jobs.keepInside(first, inPatches.map((i) => patches[i]));
      }
    }
  }

  /** The plants held in the pictures of the land, alone: their shape, for the effects. `part`: only those that touch this part of the canvas. */
  alone(ctx: Ctx, screen: SceneScreen, part?: Patch): void {
    this.pictures.lit = null;
    this.jobs.clear();
    this.whole = true;
    for (const [cx, cy] of screen.eachSquare(LAND_SIDE)) {
      if (!this.ground.holds(cx, cy) || !screen.sees(cx * LAND_SIDE, cy * LAND_SIDE, LAND_SIDE, LAND_SIDE, 40, 40)) continue;
      for (const t of this.land.square(cx, cy)?.things ?? []) this.one(screen, t, undefined, true);
    }
    this.whole = false;
    if (part) this.jobs.keepTouching(part);
    this.jobs.paint(ctx, screen);
  }

  /**
   * The same as `alone`, `less` times smaller, from a picture kept beside each one of the land: on a walk far away the
   * thousands of them were drawn twice at each picture.
   */
  held(ctx: Ctx, screen: SceneScreen, less: number): void {
    for (const p of this.ground.heldPictures) {
      if (p.standing?.less !== less) {
        const canvas = new OffscreenCanvas(Math.ceil(p.canvas.width / less), Math.ceil(p.canvas.height / less)), on = canvas.getContext("2d")! as Ctx, q = p.scale / less;
        if (this.pictures.art) on.imageSmoothingEnabled = false;
        const x0 = p.cx * LAND_SIDE, y0 = p.cy * LAND_SIDE, at = { zoom: q, ox: p.ox * q - (x0 - y0) * SX * q, oy: p.oy * q + (x0 + y0) * SY * q };
        const own = new SceneScreen(screen.view, canvas.width, canvas.height, 1, at);
        this.pictures.lit = null, this.jobs.clear(), this.whole = true, this.pictures.halveAll();
        for (const t of this.land.square(p.cx, p.cy)?.things ?? []) this.one(own, t, undefined, true);
        this.whole = false;
        this.jobs.paint(on, own);
        this.ground.stood(p, { canvas, less });
      }
      const [x, y, w, h] = this.ground.placeOf(p, screen), { canvas } = p.standing!;
      // the last px of the smaller one may be a part of a px of the other
      ctx.drawImage(canvas, x, y, w * canvas.width * less / p.canvas.width, h * canvas.height * less / p.canvas.height);
    }
  }

  /** `again`: it is in the picture of the land already, drawn once more before a sprite. */
  private one(screen: SceneScreen, t: LandThing, player: PlayerSpot | undefined, again = false): void {
    const q = screen.zoom, x = screen.x(t.x, t.y), y = screen.y(t.x, t.y, t.z) - t.up * q;
    if (x < -100 * q || x > screen.w + 100 * q || y < -20 || y > screen.h + 170 * q) return;
    const cell = this.sheets.named(t.key);
    if (!cell) return;
    const pictures = this.pictures, level = t.z + t.up / LEVEL_PX;
    pictures.thing = t, pictures.level = level, pictures.faint = false;
    if (t.full) {
      const alpha = player && covers(this.land, cell, t.x, t.y, level, 1, 1, player) ? FADED : 1;
      if (t.floor) pictures.floor(screen, cell, x, y, t.x + t.y, alpha, again);
      else pictures.picture(screen, cell, x, y, 1, 1, t.x + t.y, alpha, false);
    } else {
      const tx = Math.round(t.x), ty = Math.round(t.y);
      // a plant behind a hill is not covered tile by tile (that cut its crown in two): it is faded as a whole
      const behind = this.hills.hides(tx, ty, t.z) ? BEHIND_HILL : 1;
      pictures.picture(screen, cell, x, y, 1, 1, t.x + t.y, this.whole ? 1 : Math.min(behind, this.veil.alpha(tx, ty)), false);
    }
    pictures.thing = null;
  }
}
