/**
 * The plants shown or hidden: those the player took (`state.harvested`), and those under what is built.
 * It keeps what is hidden now, so that only the differences are asked of the scene.
 */
import { tileKey } from "@iso-engine/game/roads/graph.ts";
import type { GameEvent, GameState } from "@iso-engine/game/types.ts";
import type { GameScene, PlantSeen } from "./scene.ts";

/** An ore deposit: counted in pieces, it never grows back. */
export const isOre = (label: string): boolean => label.startsWith("vox_ore_");

/** A plant with no trunk, drawn like the trees: a building or a trail clears it. */
const isShrub = (p: PlantSeen | null): boolean => !!p?.tree && /bush|fern|reed/.test(p.label);

/**
 * The covered tiles are looked at again this often (ms) when nothing seems to have changed: the other towns grow too.
 */
const LOOK_AGAIN = 5000;
/** Milliseconds a look takes from a frame, at most, and the tiles between two looks at the clock. */
const SLICE = 1.5, STRIDE = 60;

const xy = (key: string) => key.split(",").map(Number) as [number, number];

export class PlantKeeper {
  /** Tiles whose plants are shown taken now ("x,y"). */
  private applied = new Set<string>();
  /** Tiles under a building or a path. */
  private covered = new Set<string>();
  /** What the last look at the covered tiles was made from, and when (ms). */
  private seen: unknown[] = [];
  private lookedAt = -Infinity;
  private looking: Generator<void> | null = null;

  constructor(private scene: GameScene) {}

  /** Another ground: every plant stands again. */
  clear(): void {
    this.applied.clear();
    this.covered.clear();
    this.looking = null;
    this.seen = [], this.lookedAt = -Infinity;
    this.scene.draw.forgetPlants();
  }

  /** The plants shown taken are the state's `harvested`; the ones that differ are hidden or grown. */
  syncTaken(s: GameState): void {
    const want = new Set(Object.keys(s.harvested)), { draw } = this.scene;
    for (const k of [...this.applied]) {
      if (want.has(k)) continue;
      this.applied.delete(k);
      draw.grow(...xy(k));
    }
    for (const k of want) {
      if (this.applied.has(k)) continue;
      this.applied.add(k);
      draw.hide(...xy(k), true);
    }
  }

  /** The plants under the buildings and the paths are hidden, and come back when these go. A long look goes on in the next frames (`go`). */
  syncCovered(s: GameState): void {
    // nothing built, dug nor paved since the last look (these lists are replaced, never changed in place)
    const now = [s.paths, s.canals, s.towns?.length, ...s.placed.flatMap((p) => [p.id, p.cells])], at = performance.now();
    if (at - this.lookedAt < LOOK_AGAIN && now.length === this.seen.length && now.every((v, i) => v === this.seen[i])) return;
    this.seen = now, this.lookedAt = at;
    this.looking = this.look(s);
    this.go();
  }

  /** The look at the covered tiles goes on for a moment, if there is one. */
  go(): void {
    const end = performance.now() + SLICE;
    while (this.looking && performance.now() < end) if (this.looking.next().done) this.looking = null;
  }

  /** Stops now and then. What it hides and shows is done at its end, all at once. */
  private *look(s: GameState): Generator<void> {
    const { land, draw } = this.scene, want = new Set([...Object.keys(s.paths), ...Object.keys(s.canals ?? {})]);
    for (const p of s.placed) for (const c of p.cells) want.add(tileKey(c.x, c.y));
    yield;
    // asked with the hidden ones: one hidden here must be found again, or it comes and goes at every look
    // a shrub stands on the corner of its tile: the ones on the far corners lean over what was built
    let n = 0;
    for (const k of [...want]) {
      const [x, y] = xy(k);
      for (const [ax, ay] of [[x + 1, y], [x, y + 1], [x + 1, y + 1]]) if (isShrub(land.plantAt(ax, ay, true))) want.add(tileKey(ax, ay));
      if (++n % STRIDE === 0) yield;
    }
    // the slabs of ore beside a paved street spread over its pavement
    for (const k of draw.streets(s)) {
      const [x, y] = xy(k);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isOre(land.plantAt(x + dx, y + dy, true)?.label ?? "")) want.add(tileKey(x + dx, y + dy));
      if (++n % STRIDE === 0) yield;
    }
    yield;
    // nor any tree inside the houses of the other towns
    for (const k of draw.covered(s)) want.add(k);
    yield;
    for (const k of [...this.covered]) {
      if (want.has(k)) continue;
      this.covered.delete(k);
      // not one taken meanwhile
      if (!(k in s.harvested) && !this.applied.has(k)) draw.grow(...xy(k));
    }
    for (const k of want) {
      if (this.covered.has(k)) continue;
      this.covered.add(k);
      draw.hide(...xy(k), true);
    }
  }

  /** A gesture, a harvest or a regrowth is seen at once. */
  event(e: GameEvent): void {
    const { draw } = this.scene;
    if (e.type === "gesture") {
      draw.shake(e.x, e.y);
      if (e.done) this.take(e.x, e.y);
    } else if (e.type === "plantTaken") {
      if (e.done) this.take(e.x, e.y);
      else draw.shake(e.x, e.y);
    } else if (e.type === "regrown") {
      for (const t of e.tiles) {
        const k = tileKey(t.x, t.y);
        this.applied.delete(k);
        if (!this.covered.has(k)) draw.grow(t.x, t.y);
      }
    }
  }

  private take(x: number, y: number): void {
    this.applied.add(tileKey(x, y));
    this.scene.draw.hide(x, y);
  }
}
