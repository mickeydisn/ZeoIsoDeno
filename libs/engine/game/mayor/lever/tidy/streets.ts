/** Tidying up: the stretches of street nobody walks. */
import type { Moves } from "./moves.ts";
import { courtTiles, pathLevels } from "../../../people/courts.ts";
import { type Field, type Grid } from "../../../roads/field.ts";
import { isBelt } from "../../../roads/roads.ts";
import { AROUND, keyOf, type Tile, tileOf } from "../../../streets/tiles.ts";
import type { GameState } from "../../../types.ts";
import type { Knowledge } from "../../know/knowledge.ts";
import { HABITS } from "../../know/habits.ts";
import { CITY } from "../../place/landConfig.ts";
import { idleTiles } from "../../see/occupancy.ts";
import type { Steps } from "../../act/steps.ts";
import { WORTH } from "../../wish/worth.ts";
import { dist } from "../../../common.ts";
import { doorsOf, fieldFrom, gridOf } from "../../place/walkGrid.ts";

/** A way from the middle of the city gets longer by this much at most; tiles cut off beside the stretch taken. */
const STRANDED = 6;
/** Tiles round a site where the streets stay. */
const SITE = 8;

export abstract class TidyStreets {
  protected stretches: Tile[][] = [];

  constructor(protected brain: Knowledge) {}

  protected get moves(): Moves {
    return this.brain.daily.note.moves;
  }

  protected defName = (id: string) => this.brain.p.def(id).name ?? id;

  protected write(text: string): void {
    this.moves.log.push(`minute ${Math.round(this.brain.p.s.time / 60)} : ${text}`);
  }

  // ---------- the streets ----------

  protected gridOf(paths: GameState["paths"]): Grid {
    const { p } = this.brain, s = { ...p.s, paths };
    return gridOf(p, paths, courtTiles(s, () => pathLevels(s, p.world.view)), s);
  }

  protected doors(g: Grid, id: number): number[] {
    return doorsOf(g, this.brain.p.at(id));
  }

  /** The stretches nobody walked on lately that may go, the longest first. */
  protected streets(): Tile[][] {
    const { p, daily } = this.brain, s = p.s, note = daily.note, quiet = note.turn - HABITS.lever.quiet;
    // enough reviews watched to say so
    if (note.turn - this.moves.from < HABITS.lever.quiet) return [];
    const sites = s.placed.filter((q) => !q.built || (q.grow && !q.grow.grown.length));
    const idle = new Set(idleTiles(Object.keys(s.paths), (k) => note.steps[k] > quiet).filter((k) => {
      const t = tileOf(k);
      return !isBelt(s.paths[k]) && !p.land.isOutpost(t) && Math.hypot(t.x - p.land.camp.x, t.y - p.land.camp.y) <= CITY && !sites.some((q) => dist(q, t) < SITE);
    }));
    const list: Tile[][] = [];
    while (idle.size) {
      const first = idle.values().next().value!, group = [tileOf(first)];
      idle.delete(first);
      for (const t of group) for (const [x, y] of AROUND) if (idle.delete(keyOf(t.x + x, t.y + y))) group.push({ x: t.x + x, y: t.y + y });
      if (group.length >= HABITS.lever.stretch) list.push(group);
    }
    list.sort((a, b) => b.length - a.length);
    const out: Tile[][] = [];
    for (let n = 0; n < list.length && out.length < HABITS.lever.streetsOffered && n < HABITS.lever.streetsTried; n++) {
      const tiles = list[n];
      if (this.spare(tiles)) out.push(tiles);
      // part of it leads somewhere: its two halves, along its length
      else if (tiles.length >= 2 * HABITS.lever.stretch) {
        const span = (k: "x" | "y") => Math.max(...tiles.map((t) => t[k])) - Math.min(...tiles.map((t) => t[k]));
        const k = span("x") > span("y") ? "x" : "y", sorted = [...tiles].sort((a, b) => a[k] - b[k]);
        list.push(sorted.slice(0, tiles.length >> 1), sorted.slice(tiles.length >> 1));
      }
    }
    return out;
  }

  /** May these tiles go? Nobody is cut off, no walk gets much longer, the city keeps its ways out. */
  protected spare(tiles: Tile[]): boolean {
    const { p, daily } = this.brain, s = p.s, { camp } = p.land, gone = new Set(tiles.map((t) => keyOf(t.x, t.y)));
    const paths = Object.fromEntries(Object.entries(s.paths).filter(([k]) => !gone.has(k))) as GameState["paths"];
    const before = this.gridOf(s.paths), after = this.gridOf(paths);
    // the middle of the city: the reserve nearest to the camp
    const heart = s.placed.filter((q) => q.built && p.def(q.build).role === "depot" && this.doors(before, q.id).length).sort((a, b) => dist(a, camp) - dist(b, camp))[0];
    if (!heart || !this.doors(after, heart.id).length) return false;
    const a = fieldFrom(before, this.doors(before, heart.id)), b = fieldFrom(after, this.doors(after, heart.id));
    const at = (f: Field, list: number[]) => Math.min(Infinity, ...list.map((k) => f.rank[k] < 0 ? Infinity : f.len[k]));
    for (const q of s.placed) {
      const old = this.doors(before, q.id), now = this.doors(after, q.id);
      if (old.length && !now.length) return false;
      const was = at(a, old);
      if (was < Infinity && at(b, now) > was * HABITS.lever.wayLonger + 2) return false;
    }
    for (const [i, j] of daily.note.trips) {
      const from = this.doors(before, i), to = this.doors(before, j);
      if (!from.length || !to.length) continue;
      const was = at(fieldFrom(before, from), to), then = this.doors(after, i), there = this.doors(after, j);
      if (was < Infinity && (!then.length || at(fieldFrom(after, then), there) > was * (1 + HABITS.lever.longer) + 2)) return false;
    }
    // how far the streets go on each of the eight sides
    let stranded = 0;
    const reach = (g: Grid, f: Field) => {
      const sides = new Array(8).fill(0);
      for (const i of f.order) {
        const dx = g.x[i] - camp.x, dy = g.y[i] - camp.y, side = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
        sides[side] = Math.max(sides[side], Math.hypot(dx, dy));
      }
      return sides;
    };
    for (const [k, i] of before.id) if (s.paths[k] && !gone.has(k) && a.rank[i] >= 0 && !(b.rank[after.id.get(k)!] >= 0)) stranded++;
    if (stranded > STRANDED) return false;
    const now = reach(after, b);
    return reach(before, a).map((far, side) => ({ far, side })).sort((x, y) => y.far - x.far).slice(0, 3).every((x) => now[x.side] >= x.far - 2);
  }

  protected *close(tiles: Tile[], what: string): Steps<boolean> {
    const { p } = this.brain;
    this.stretches = this.stretches.filter((x) => x !== tiles);
    const left = tiles.filter((t) => p.s.paths[keyOf(t.x, t.y)]);
    // the city changed since the review
    if (!left.length || !this.spare(left)) return false;
    yield* p.empty([]);
    if (p.send({ type: "path", tiles: left, on: false }).some((e) => e.type === "refused")) return false;
    this.moves.closed.push(...left.map((t) => keyOf(t.x, t.y)));
    this.brain.daily.given({ kind: "idle", item: `(${tiles[0].x},${tiles[0].y})`, share: WORTH.tidy() }, what);
    this.write(what);
    // the next one is tried again on what stands now
    return true;
  }
}
