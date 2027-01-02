/**
 * The town of a night on the engine of the arenas (decks/ground.ts, as « À la main » of « Mes belles arènes »): the landmark of
 * one deck in the middle (3 by 3 tiles at least), then the blocks it grows by itself, at places it picks. It tells the tiles of each block, about the heart, the ground with its
 * heights and ways in (ground.ts), and the mesh of it all (pack.ts), which only animates what is new, with the fence and gates of the outposts (fence.ts). Pure: the kits are given.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { ArenaGrowing } from "../decks/ground.ts";
import { WAYS } from "../decks/types.ts";
import type { Drawings, Kits } from "../fire/stage.ts";
import { KINDS, type Packed, packArena, RISE, type Stood } from "../pack.ts";
import { fence, peopleOf } from "./fence.ts";
import { Ground, type Land, rectOf } from "./ground.ts";
import type { Plan } from "./plan.ts";

/** Tiles along a side of a heart: at least, and at most if a landmark is that small. */
const BIG = 3, COMPACT = 6;
/** The town grows outward: tiles from the heart of its first block, how much farther by the root of their number, and at most. */
const NEAR = 6, WIDER = 2.6, OUT = 34;
/** Places tried for the next piece, then for each one after it, and pieces tried for one block: a town may refuse many in a row. */
const PLACES = 4, AFTER = 2, PIECES = 12;
/** Faces under this, square tiles, are not seen from where one looks. */
const TINY = 0.0025;
/** A tile without ground, in a land. */
const NONE = -999;
/** What a tile of the mesh stands on, kinds under this are of one tile, not of a whole house (pack.ts). */
const HOUSE = 160;
/** Tiles about the hero, a monster or the heart where new ground is there at once. */
const AT_ONCE = 3;
/** Tiles about the heart where the ground lies from the start, so that one sees the fence gain on it. */
const WIDE_GROUND = 22;

/** All as it stands: the ground, and its mesh. */
export interface Stands { land: Land; mesh: Packed }
export type Added = Stands & { cells: number[] };

export class Growing {
  private arena: ArenaGrowing;
  private draw: Drawings;
  private was: Stood | undefined;
  /** The tile of the engine that is (0, 0) of the night. */
  private cx = 0;
  private cy = 0;
  /** The level of the ground of the engine under the heart. */
  private base: number | null = null;
  private step = 0;
  /** The pieces in the order they grow, and how many were taken. */
  private queue: string[];
  private taken = 0;
  /** The tiles of the heart, x then y, and its piece: it is not grown again. */
  readonly heart: number[];
  readonly mark: Plan["hearts"][number];

  /** `whole`: of a 3D night, the mesh is seen from all sides. */
  constructor(private plan: Plan, kits: Kits, private whole = false) {
    const pieces = [...new Set([...plan.hearts.map((h) => h.target), ...plan.chapters.flatMap((c) => c.pieces.map((p) => p.target))])];
    this.arena = new ArenaGrowing({ seed: plan.seed, relief: plan.relief, site: plan.site, decks: plan.decks, pieces });
    this.draw = this.arena.drawings(kits, TINY);
    this.mark = this.heartOf();
    if (!this.arena.add({ target: this.mark.target, at: [0, 0] })) throw new Error(`horde ${plan.seed}: no heart`);
    const cells = this.owned(0), xs = cells.filter((_, i) => !(i % 2)), ys = cells.filter((_, i) => i % 2);
    this.cx = Math.round((Math.min(...xs) + Math.max(...xs)) / 2), this.cy = Math.round((Math.min(...ys) + Math.max(...ys)) / 2);
    this.heart = this.shifted(cells);
    this.queue = plan.chapters.flatMap((c) => {
      const rng = subRng(plan.seed, `grow ${c.deck}`), list = c.pieces.map((p) => p.target).filter((t) => t !== this.mark.target);
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      return list;
    });
  }
  /** A compact landmark of 3 by 3 or more, else the smallest such landmark, else the same of any piece of the chapters. */
  private heartOf(): Plan["hearts"][number] {
    let most = this.plan.hearts[0], low = 0;
    for (const list of [this.plan.hearts, this.plan.chapters.flatMap((c) => c.pieces)]) {
      let best: Plan["hearts"][number] | null = null, wide = Infinity;
      for (const h of list) {
        const [thin, long] = this.sides(h.target);
        if (thin > low) low = thin, most = h;
        if (thin < BIG || long >= wide) continue;
        best = h, wide = long;
        if (long <= COMPACT) break;
      }
      if (best) return best;
    }
    return most;
  }
  /** The short and the long side of a piece alone, its streets apart; 0: it finds no room. */
  private sides(target: string): [number, number] {
    const cells = this.ask(target, [0, 0], false), had = this.streets(), xs: number[] = [], ys: number[] = [];
    for (let i = 0; cells && i < cells.length; i += 2) {
      if (!had.has(`${cells[i] + this.cx},${cells[i + 1] + this.cy}`)) xs.push(cells[i]), ys.push(cells[i + 1]);
    }
    this.back(0);
    if (!xs.length) return [0, 0];
    const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1;
    return [Math.min(w, h), Math.max(w, h)];
  }
  /** The tiles the engine laid for its block `n`. */
  private owned(n: number): number[] {
    const out: number[] = [];
    for (const [k, of] of this.arena["owner"]) if (of === n) out.push(...k.split(",").map(Number));
    return out;
  }
  private shifted(cells: number[]): number[] {
    return cells.map((v, i) => v - (i % 2 ? this.cy : this.cx));
  }
  /**
   * The town grows by one block: the next piece of the queue (else one after it), at a place about the heart, farther out as
   * the town fills. Its tiles and the whole; null: none found room. The new ground is not yet timed (`lies`).
   */
  grow(): (Added & { target: string }) | null {
    for (let p = 0; p < PIECES && this.queue.length; p++) {
      const n = this.taken++, target = this.queue[n % this.queue.length], rng = subRng(this.plan.seed, `grow at ${n}`);
      // (the golden angle: two blocks in a row are on two sides)
      const turn = n * 2.4 + rng() * 0.8, far = NEAR + WIDER * Math.sqrt(n) + rng() * 3;
      for (let k = 0; k < (p ? AFTER : PLACES); k++) {
        const a = turn + k * 1.9, r = Math.min(OUT, far + k * 2);
        const got = this.build(target, [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)]);
        if (got) return { ...got, target };
      }
    }
    return null;
  }
  /** A block asked for there; null: there is no room, or no way would lead to the heart. */
  private build(target: string, at: [number, number]): Added | null {
    const n = this.arena.blocks.length, had = this.streets();
    let cells = this.ask(target, at, false);
    // then a street or a court after it, if it brought none: it moves nothing of the block
    if (cells && ![...this.streets()].some((k) => !had.has(k))) this.road(at);
    cells ??= this.ask(target, at, true);
    if (!cells) return null;
    const was = this.was, step = this.step;
    try {
      const all = this.stands(), ground = new Ground();
      ground.set(all.land), ground.heart = rectOf(this.heart);
      if (ground.reached()) return { cells, ...all };
    } catch (e) {
      // (the engine finds no way out of such a town)
      console.warn(e);
    }
    this.back(n), this.was = was, this.step = step;
    return null;
  }
  /** A long street toward there, or a street and its court, in turn. */
  private road([x, y]: [number, number]): void {
    this.arena.add({ target: WAYS[this.arena.built % 2], at: [Math.floor(x) + this.cx, Math.floor(y) + this.cy] });
  }
  /** The tiles of the streets as the engine has them. */
  private streets(): Set<string> {
    const { names, grown, closed } = this.arena["made"], out = new Set<string>();
    for (const [x, y, n] of [...grown, ...closed]) if (this.draw.layer(names[n]) === "path") out.add(`${x},${y}`);
    else out.delete(`${x},${y}`);
    return out;
  }
  /** All laid since there were `n` blocks is taken away. */
  private back(n: number): void {
    while (this.arena.blocks.length > n) this.arena.undo();
  }
  /** The block, with the streets the engine lays by itself; `ways`: a street, or a street and its court, in turn, before it. */
  private ask(target: string, [x, y]: [number, number], ways: boolean): number[] | null {
    const { arena } = this, n = arena.blocks.length, to: [number, number] = [Math.floor(x) + this.cx, Math.floor(y) + this.cy];
    // (not before the heart: it stands in the middle)
    if (n && ways) this.road([x, y]);
    const own = arena.blocks.length;
    if (arena.add({ target, at: to })) {
      const cells = this.owned(own);
      if (cells.length) return this.shifted(cells);
    }
    this.back(n);
    return null;
  }
  /** Places about the heart, three tiles apart: the engine lays its ground round each. */
  private beyond(): [number, number][] {
    const out: [number, number][] = [];
    for (let y = -WIDE_GROUND; y <= WIDE_GROUND; y += 3) for (let x = -WIDE_GROUND; x <= WIDE_GROUND; x += 3) if (Math.hypot(x, y) <= WIDE_GROUND) out.push([this.cx + x, this.cy + y]);
    return out;
  }
  /** All as it stands, about the heart, its ground at 0; what is new in the mesh rises. */
  /** `half`: told once the ground is laid, before its mesh is made. */
  stands(half?: () => void): Stands {
    const stage = this.arena.stage(this.draw, false, this.beyond());
    half?.();
    const inside = fence(stage, peopleOf(this.plan.decks[0]), this.plan.seed), { packed, stood } = packArena(stage, this.plan.seed, "medium", this.plan.decks, this.was, this.whole);
    this.was = stood;
    const { grid: g, position, tile, color, puffs } = packed;
    this.base ??= g.level[(this.heart[1] + this.cy - g.y) * g.w + this.heart[0] + this.cx - g.x];
    const base = this.base, z = base * LEVEL_Z;
    for (let i = 0; i < position.length; i += 3) position[i] -= this.cx, position[i + 1] -= this.cy, position[i + 2] -= z;
    for (let i = 0; i < tile.length / 4; i++) {
      tile[i * 4 + 2] -= z;
      // (of a house the two first are how tall it is)
      if (color[i * 4 + 3] < HOUSE) tile[i * 4] -= this.cx, tile[i * 4 + 1] -= this.cy;
    }
    for (const p of puffs) p.x -= this.cx, p.y -= this.cy, p.z -= z;
    const middle = ([a, b]: { x: number; y: number }[]) => ({ x: (a.x + b.x + 1) / 2 - this.cx, y: a.y + 0.5 - this.cy });
    const path = new Uint8Array(g.w * g.h);
    for (const k of this.streets()) {
      const [x, y] = k.split(",").map(Number), px = x - g.x, py = y - g.y;
      if (px >= 0 && py >= 0 && px < g.w && py < g.h) path[py * g.w + px] = 1;
    }
    const land: Land = {
      path,
      x: g.x - this.cx, y: g.y - this.cy, w: g.w, h: g.h, none: NONE, level: g.level.map((l) => l < 0 ? NONE : l - base), solid: g.solid, walls: g.walls ?? new Uint8Array(g.w * g.h),
      inside: inside.map((v, i) => v - (i % 2 ? this.cy : this.cx)), gates: [middle(stage.entrances), middle(stage.out)],
    };
    return { land, mesh: { ...packed, grows: { step: this.step, wanted: this.step++ } } };
  }
  /** When the new ground appears: at once about the hero, the monsters and the heart, else outward from the hero, the nearest first, all of it by the time pack.ts gave. */
  lies({ tile, color }: Packed, near: number[]): void {
    const at = new Set<string>(), [hx, hy] = near, fresh: number[] = [];
    for (const list of [near, this.heart]) for (let k = 0; k < list.length; k += 2) {
      for (let dy = -AT_ONCE; dy <= AT_ONCE; dy++) for (let dx = -AT_ONCE; dx <= AT_ONCE; dx++) at.add(`${Math.floor(list[k]) + dx},${Math.floor(list[k + 1]) + dy}`);
    }
    let last = 0, far = 1;
    for (let i = 0; i < tile.length; i += 4) {
      // (ground that was there appeared long ago: its time is under 0)
      if (color[i + 3] >= KINDS.gone / 2 || tile[i + 3] < 0) continue;
      fresh.push(i);
      last = Math.max(last, tile[i + 3]), far = Math.max(far, Math.hypot(tile[i] - hx, tile[i + 1] - hy));
    }
    for (const i of fresh) {
      tile[i + 3] = at.has(`${Math.floor(tile[i])},${Math.floor(tile[i + 1])}`) ? -2 * RISE : last * Math.max(0, Math.hypot(tile[i] - hx, tile[i + 1] - hy) - AT_ONCE) / far;
    }
  }
}
