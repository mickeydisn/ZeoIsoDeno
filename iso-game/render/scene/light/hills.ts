/** The hills in front of what stands: found tile by tile, then painted again over what they hide. */
import { ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import type { GroundPictures } from "../ground/groundPictures.ts";
import type { Jobs } from "../jobs.ts";
import { type SceneLand, tileKey } from "../ground/land.ts";
import { keyX, keyY, mark, type Mend } from "../ground/mend.ts";
import type { SceneScreen } from "../camera/screen.ts";
import { HILL_SEEN_THROUGH, type Veil } from "./veil.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

/** A tile must hide this much of a sprite behind it to be painted again (px), and rise at least so many levels. */
// steps of one level are not painted again: the lone tile bit the crowns of the trees behind it, and no wall showed why
const HILL_PX = 6, HILL = 1.5;
/** How many tiles in front a hill is looked for. */
const HILL_REACH = 7;
/** Under this size (device px per px at zoom 1) hills are not painted again: nothing would be seen. */
const HILL_ZOOM = 0.4;

export class Hills {
  /** By tile: the hills before it; null: none. */
  private known = new Map<number, number[] | null>();
  /** The hills painted again in this picture, and far away the patches they are painted in. */
  private now = new Map<number, number[]>();
  /** The least rise that counts at this zoom, by steps. */
  private least = HILL;
  /** The zoom as the eye sees it, in this picture. */
  private sight = 1;

  constructor(private land: SceneLand, private ground: GroundPictures, private veil: Veil, private mend: Mend) {}

  clear(): void {
    this.known.clear();
  }

  /** Before each picture. `sight`: the zoom as the eye sees it. */
  begin(sight: number): void {
    this.sight = sight;
    this.now.clear();
    const least = Math.max(HILL, Math.ceil(HILL_PX / (LEVEL_PX * sight) * 4) / 4);
    // the known hills are searched again when it changes
    if (least !== this.least) this.least = least, this.known.clear();
  }

  /** Is this tile, standing at level z, behind a hill that is painted? */
  hides(x: number, y: number, z: number): boolean {
    return this.sight >= HILL_ZOOM && !!this.of(x, y, z);
  }

  /** Queues the hills in front of a thing standing on tile (x, y) at level z. */
  queueBefore(jobs: Jobs, x: number, y: number, z: number, patch: number): void {
    if (this.sight < HILL_ZOOM) return;
    for (const key of this.of(x, y, z) ?? []) {
      // what stands on it is in the picture of the land: it comes back over it
      if (this.ground.far) mark(this.mend.before, key, patch);
      if (mark(this.now, key, patch)) continue;
      const hx = keyX(key), hy = keyY(key);
      const j = jobs.next(hx + hy, 0);
      j.image = null;
      j.dx = hx;
      j.dy = hy;
    }
  }

  /** A hill in front of what must stay in sight is seen through. */
  alpha(x: number, y: number): number {
    return this.veil.alpha(x, y) < 1 ? HILL_SEEN_THROUGH : 1;
  }

  /** Far away: over the sprites behind it, and over nothing else of the picture of the land. */
  paint(ctx: Ctx, screen: SceneScreen, x: number, y: number): void {
    if (!this.ground.far) return this.ground.paintOver(ctx, screen, x, y);
    ctx.save();
    ctx.beginPath();
    for (const i of this.now.get(tileKey(x, y)) ?? []) {
      const { l, t, r, b } = this.mend.patches[i];
      ctx.rect(l, t, r - l, b - t);
    }
    ctx.clip();
    this.ground.paintOver(ctx, screen, x, y);
    ctx.restore();
  }

  /** Tiles nearer than (x, y) that rise over its ground enough to hide something, and those that hide them in turn. */
  private of(x: number, y: number, z: number): number[] | null {
    const own = tileKey(x, y), known = this.known.get(own);
    if (known !== undefined) return known;
    const found = new Set<number>(), todo: [number, number, number][] = [[x, y, z]], { misses } = this.land;
    for (let next = todo.pop(); next; next = todo.pop()) {
      const [tx, ty, tz] = next;
      for (let a = 0; a <= HILL_REACH; a++) {
        for (let b = Math.max(0, a - 1); b <= a + 1; b++) {
          if (a + b === 0) continue;
          const key = tileKey(tx - a, ty - b), hz = this.land.level(tx - a, ty - b), rise = hz - tz;
          if (rise < this.least || rise * LEVEL_PX <= (a + b - 2) * SY || found.has(key)) continue;
          found.add(key);
          todo.push([tx - a, ty - b, hz]);
        }
      }
    }
    const tiles = found.size ? [...found] : null;
    // some of the land is still to come: looked for again
    if (this.land.misses === misses) this.known.set(own, tiles);
    return tiles;
  }
}
