/**
 * The pieces of the ways, kept by tile: after a change, only the tiles about what changed are worked out again, the
 * others keep the very same things (the draw list skips them). The same pieces as all worked out at once (paths.ts),
 * which network_cache_test.ts compares. Pure.
 */
import type { SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import { builtTiles } from "../../../../../../libs/engine/game/sites/built.ts";
import type { GameState } from "../../../../../../libs/engine/game/types.ts";
import { viaductParts } from "../../../../../../libs/engine/game/water/viaduct.ts";
import { archTiles } from "../things/viaductThings.ts";
import { courtsOf, openGround } from "./courtSides.ts";
import { liftDecks } from "./decks.ts";
import { key, xy } from "./geo.ts";
import { Seen } from "../../../../../../libs/engine/game/saves/seen.ts";
import { mapChanges } from "./pathDiff.ts";
import { deckBeyond, familyOf, type Land, pathParts, type Ramp, spillThings } from "./paths.ts";

/** A piece depends on the tiles this far from its own, at most (borders.ts: the notches and the softened angles). */
const REACH = 7;
/** Past this share of the path tiles to work out again, all of them are. */
const ALL = 0.3;

export class PathCache {
  private paths = new Seen<GameState["paths"][string]>();
  private bridges = new Seen<boolean>();
  private earth = new Seen<number>();
  private canals = new Seen<unknown>();
  private decks = new Seen<number>();
  private maps: ReadonlyMap<string, unknown>[] = [];
  private age?: number;
  /** The place of each path tile in the state. */
  private rank = new Map<string, number>();
  private parts = new Map<string, SceneThing[]>();
  private spills = new Map<string, SceneThing[]>();
  /** Is there a rail among the ways? */
  rails = false;

  /** `land`: the land as graded. True: some piece may differ from the last time. */
  update(s: GameState, land: Land, ramps: Map<string, Ramp>): boolean {
    const first = this.age === undefined, all = first || s.age !== this.age;
    this.age = s.age;
    const paths = this.paths.changes(s.paths);
    if (paths.length) {
      this.rank = new Map(this.paths.keys.map((k, i) => [k, i]));
      // with no rail so far, only what changed may bring one
      this.rails = (this.rails ? this.paths.keys : paths).some((k) => k in s.paths && familyOf(s.paths[k]) === "rail");
    }
    const changed = [paths, this.bridges.changes(s.bridges), this.earth.changes(s.earth), this.canals.changes(s.canals), this.decks.changes(s.decks)];
    // what is read from the buildings and the paths together
    const maps: ReadonlyMap<string, unknown>[] = [
      builtTiles(s.placed),
      courtsOf(s, land),
      openGround(s),
      viaductParts(s),
      archTiles(s),
      new Map([...ramps].map(([k, r]) => [k, r.up * 2 + r.half])),
    ];
    changed.push(...maps.map((m, i) => {
      const was = this.maps[i] ?? new Map();
      // of the tiles built on, only where they are counts
      return i ? mapChanges(was, m) : was === m ? [] : [...m.keys()].filter((k) => !was.has(k)).concat([...was.keys()].filter((k) => !m.has(k)));
    }));
    this.maps = maps;
    if (!all && changed.every((l) => !l.length)) return false;
    const dirty = new Set<string>();
    if (!all) {
      for (const list of changed) for (const k of list) dirty.add(k);
      // the level of a deck and the water under it are read far from the tile that changed
      for (const k of this.bridges.keys) dirty.add(k);
      for (const k of this.canals.keys) dirty.add(k);
    }
    const out = all ? null : around(dirty, REACH, this.rank.size * ALL);
    if (!out) this.parts.clear(), this.spills.clear();
    else for (const k of out) this.parts.delete(k), this.spills.delete(k);
    const scope = out && {
      tiles: [...around(out, REACH, Infinity)!].filter((k) => this.rank.has(k)).sort((a, b) => this.rank.get(a)! - this.rank.get(b)!),
      keep: (k: string) => out.has(k),
    };
    const deck = (x: number, y: number) => deckBeyond(s, land, x, y);
    for (const [k, pieces] of pathParts(s, land, ramps, scope ?? undefined)) if (pieces.length) this.parts.set(k, liftDecks(pieces, s.decks, deck));
    for (const spill of spillThings(s, land, scope?.tiles.filter(scope.keep))) {
      // the id of a spill starts with the tile of its road
      const k = spill.id.slice(4, spill.id.indexOf(":", 4));
      const list = this.spills.get(k);
      if (list) list.push(spill);
      else this.spills.set(k, [spill]);
    }
    return true;
  }

  /** The pieces of the ways, then what spills from them. */
  things(): SceneThing[] {
    const out: SceneThing[] = [];
    for (const list of this.parts.values()) for (const t of list) out.push(t);
    for (const list of this.spills.values()) for (const t of list) out.push(t);
    return out;
  }
}

/** The tiles at most `r` from one of `tiles`, themselves included; null when they are more than `most`. */
function around(tiles: ReadonlySet<string>, r: number, most: number): Set<string> | null {
  if (tiles.size > most) return null;
  // row by row: each row of the square about a tile, once
  const rows = new Map<number, Set<number>>();
  for (const k of tiles) {
    const [x, y] = xy(k);
    for (let dy = -r; dy <= r; dy++) {
      const row = rows.get(y + dy) ?? rows.set(y + dy, new Set()).get(y + dy)!;
      for (let dx = -r; dx <= r; dx++) row.add(x + dx);
    }
  }
  const out = new Set<string>();
  for (const [y, row] of rows) for (const x of row) out.add(key(x, y));
  return out;
}
