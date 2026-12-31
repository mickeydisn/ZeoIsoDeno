/** The queue of one picture: a job for a drawImage or for a tile of hill, sorted far to near, then painted. */
import type { MarkWire } from "@iso-game/protocol/scene.ts";
import { drawShape, type GrowShape } from "../../../libs/engine/generator/building/growEffect/mod.ts";
import type { Hills } from "./light/hills.ts";
import type { SceneLand } from "./ground/land.ts";
import type { LightFaces, Stand } from "./light/lightFaces.ts";
import { inside, type Patch } from "./ground/patches.ts";
import type { SceneScreen } from "./camera/screen.ts";
import { paintWire } from "./life/wire.ts";
import type { SeeThrough } from "./light/seeThrough.ts";

type Ctx = OffscreenCanvasRenderingContext2D;

/** Kept from frame to frame: nothing is allocated while drawing. */
export interface Job {
  image: CanvasImageSource | null;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
  alpha: number;
  /** A wire to draw instead of a picture. */
  wire: MarkWire | null;
  /** A cloud, a stake, a pile... of a building that grows, its ground point at (dx, dy). */
  shape: GrowShape | null;
  /** For the lamps. */
  stand: Stand | null;
  /** Held by the picture of the land already, drawn again before a sprite. */
  held: boolean;
}

export class Jobs {
  private jobs: Job[] = [];
  private order = new Float64Array(4096);
  count = 0;
  /** For the lamps, of the jobs queued from now. */
  stand: Stand | null = null;
  /** The jobs of the player, how many are pictures of him, and where what is seen of him is painted too (null: nowhere). */
  who: { from: number; to: number; own: number; on: Ctx | null; patch: Patch } | null = null;
  /** Jobs of the last picture painted. */
  drawn = 0;

  constructor(private land: SceneLand, private hills: Hills) {}

  clear(): void {
    this.count = 0;
    this.who = null;
  }

  /** The next free job, sorted by depth (large first); in one tile the ground (rank 0) comes before what stands on it. */
  next(depth: number, rank: number): Job {
    const i = this.count++;
    if (i >= this.order.length) {
      const more = new Float64Array(this.order.length * 2);
      more.set(this.order);
      this.order = more;
    }
    // an integer: the depth in 1/64 tile, the rank, the number of the job
    this.order[i] = ((0x400000 - Math.round(depth * 64)) * 2 + rank) * 0x100000 + i;
    const job = this.jobs[i] ??= { image: null, sx: 0, sy: 0, sw: 0, sh: 0, dx: 0, dy: 0, dw: 0, dh: 0, alpha: 1, wire: null, shape: null, stand: null, held: false };
    job.stand = this.stand;
    job.wire = job.shape = null;
    job.held = false;
    return job;
  }

  /** The job queued last. */
  last(): Job {
    return this.jobs[this.count - 1];
  }

  /** The hills are left out (before `paint`, which sorts). */
  dropHills(): void {
    const order = this.order.subarray(0, this.count);
    let n = 0;
    for (const o of order) if (this.jobs[o % 0x100000].image) order[n++] = o;
    this.count = n;
  }

  /** The jobs queued since `first` are the player's. */
  isWho(first: number, on: (patch: Patch) => Ctx | null): void {
    const patch = this.patchSince(first);
    let own = 0;
    for (let i = first; i < this.count; i++) if (this.jobs[i].image) own++;
    this.who = { from: first, to: this.count, own, on: on(patch), patch };
  }

  /** What is nearer than the player: may it hide him? */
  private nearer(through: SeeThrough, screen: SceneScreen, j: Job): void {
    if (j.wire || j.shape || (j.image && !j.dw)) return;
    if (j.image) return through.before(j.dx, j.dy, j.dx + j.dw, j.dy + j.dh);
    const { dx: x, dy: y } = j;
    through.before(screen.x(x, y + 1), screen.y(x + 1, y + 1, this.land.level(x, y)), screen.x(x + 1, y), Infinity);
  }

  /** What comes before the player hides him. */
  private hideWho(on: Ctx, screen: SceneScreen, j: Job): void {
    const p = this.who!.patch;
    if (j.wire || j.shape) return;
    if (j.image ? !(j.dx < p.r && j.dx + j.dw > p.l && j.dy < p.b && j.dy + j.dh > p.t) : screen.x(j.dx + 1, j.dy) <= p.l || screen.x(j.dx, j.dy + 1) >= p.r) return;
    on.globalCompositeOperation = "destination-out";
    if (j.image) on.globalAlpha = j.alpha, on.drawImage(j.image, j.sx, j.sy, j.sw, j.sh, j.dx, j.dy, j.dw, j.dh);
    else on.globalAlpha = this.hills.alpha(j.dx, j.dy), this.hills.paint(on, screen, j.dx, j.dy);
    on.globalCompositeOperation = "source-over";
  }

  /** What does not touch this part of the canvas is not drawn. */
  keepTouching(part: Patch): void {
    for (let i = 0; i < this.count; i++) {
      const j = this.jobs[i];
      if (j.dx >= part.r || j.dx + j.dw <= part.l || j.dy >= part.b || j.dy + j.dh <= part.t) j.dw = 0;
    }
  }

  /** The rectangle of the pictures queued since `first`. */
  patchSince(first: number): Patch {
    const p = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
    for (let i = first; i < this.count; i++) {
      const j = this.jobs[i];
      if (j.image) p.l = Math.min(p.l, j.dx), p.t = Math.min(p.t, j.dy), p.r = Math.max(p.r, j.dx + j.dw), p.b = Math.max(p.b, j.dy + j.dh);
    }
    return { l: Math.floor(p.l), t: Math.floor(p.t), r: Math.ceil(p.r), b: Math.ceil(p.b) };
  }

  /** The pictures queued since `first` are held by the picture of the land, and only what is inside the patches stays. */
  keepInside(first: number, patches: Patch[]): void {
    for (let i = first, end = this.count; i < end; i++) {
      this.jobs[i].held = true;
      const { image, sx, sy, sw, sh, dx, dy, dw, dh, alpha } = this.jobs[i], place = this.order[i] - i, kx = sw / dw, ky = sh / dh;
      const parts = inside({ l: dx, t: dy, r: dx + dw, b: dy + dh }, patches);
      if (!parts.length) this.jobs[i].dw = 0;
      parts.forEach((p, k) => {
        const j = k ? this.next(0, 1) : this.jobs[i];
        if (k) this.order[this.count - 1] = place + this.count - 1;
        j.image = image, j.alpha = alpha, j.stand = this.jobs[i].stand, j.held = true;
        j.sx = sx + (p.l - dx) * kx, j.sy = sy + (p.t - dy) * ky, j.sw = (p.r - p.l) * kx, j.sh = (p.b - p.t) * ky;
        j.dx = p.l, j.dy = p.t, j.dw = p.r - p.l, j.dh = p.b - p.t;
      });
    }
  }

  /**
   * `apart`: on a canvas that holds only what stands, laid later on the picture of the land. The hills and the held plants
   * before a sprite are in that picture already: they take away what they hide of it. Painted again they would be things
   * too, a rectangle without shadow nor grass that follows the walker.
   * `lamps`: of a picture of the night. `through`: the player is seen through what is in front of him.
   */
  paint(ctx: Ctx, screen: SceneScreen, apart = false, lamps: LightFaces | null = null, through: SeeThrough | null = null): void {
    let out = false;
    const hides = (on: boolean) => {
      if (on === out) return;
      out = on;
      ctx.globalCompositeOperation = on ? "destination-out" : "source-over";
    };
    const order = this.order.subarray(0, this.count).sort();
    const { who } = this;
    let alpha = 1, left = who ? who.own : 0;
    for (let i = 0; i < order.length; i++) {
      const n = order[i] % 0x100000, j = this.jobs[n];
      const his = !!who && !!j.image && n >= who.from && n < who.to;
      if (his && who.on) who.on.globalAlpha = j.alpha, who.on.drawImage(j.image!, j.sx, j.sy, j.sw, j.sh, j.dx, j.dy, j.dw, j.dh);
      else if (who && !his && left < who.own) {
        if (!left && through) this.nearer(through, screen, j);
        // seen through, he is taken whole
        if (who.on && !(through && through.open > 0.5)) this.hideWho(who.on, screen, j);
      }
      hides(apart && !j.wire && !j.shape && (!j.image || j.held));
      if (j.wire) {
        if (alpha !== 1) ctx.globalAlpha = alpha = 1;
        paintWire(ctx, screen, this.land, j.wire);
        continue;
      }
      if (j.shape) {
        if (alpha !== 1) ctx.globalAlpha = alpha = 1;
        drawShape(ctx, j.shape, j.dx, j.dy, screen.zoom);
        continue;
      }
      if (!j.image) {
        const hill = this.hills.alpha(j.dx, j.dy);
        if (alpha !== hill) ctx.globalAlpha = alpha = hill;
        this.hills.paint(ctx, screen, j.dx, j.dy);
        continue;
      }
      // nothing of it is in a patch
      if (j.dw !== 0) {
        if (j.alpha !== alpha) ctx.globalAlpha = alpha = j.alpha;
        ctx.drawImage(j.image, j.sx, j.sy, j.sw, j.sh, j.dx, j.dy, j.dw, j.dh);
        if (j.stand) lamps?.lay(j.stand, screen.zoom, j.dx, j.dy, j.dw, j.dh);
      }
      if (his && !--left) through?.keep(ctx);
    }
    hides(false);
    ctx.globalAlpha = 1;
    through?.lay(ctx, apart);
    this.drawn = this.count;
  }
}
