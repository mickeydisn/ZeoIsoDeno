/**
 * The monorail of a state as things to draw (MONORAIL.md): track, pylons, galleries, level crossings, signals,
 * stations and depots; its trains are monoTrains.ts. Also the ghost of what is planned, and what one is pushed out of. Pure.
 *
 * A drawing of the kits is cut in slices of one height unit (3 levels): a slice is a sprite raised by 3 more levels.
 * Its column r (`SIDES[r].dir`) is the drawing turned r quarters: (x, y) -> (-y, x).
 */
import { type MonoKit, monoSlices } from "../../../../../../libs/engine/registry/monoLabels.ts";
import { LEVEL_PX } from "../../../../../../libs/engine/iso/view.ts";
import { crossingAt, DECK_LEVELS, galleryAt, nextKey, opposite, pylonAt, sidesOf, stationCells, xyOf } from "../../../../../../libs/engine/game/mono/net.ts";
import { holds, signalFree } from "../../../../../../libs/engine/game/mono/run.ts";
import { climbName, piece } from "../../../../../../libs/engine/game/mono/shape.ts";
import type { Mono, MonoSignal, MonoStation, MonoStep, Side, StationKind } from "../../../../../../libs/engine/game/mono/types.ts";
import type { Box } from "../../../../../../libs/engine/game/solids.ts";
import type { GameState } from "../../../../../../libs/engine/game/types.ts";
import type { SceneGround, SceneMark, SceneSprite, SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import { type Ground, key as keyOf, SIDES } from "./geo.ts";

export type MonoState = GameState & { mono?: Mono };

/** Sorted this many tiles farther: over who is on its tile or behind it, under who is nearer. A car goes over it. */
const TRACK = -0.3, SIGNAL = -0.35, NEAR_SIGNAL = -0.95, CROSSING = 0.5;
/** On a gallery: the beam and the frame under it go over the four posts, a car (-0.9) over them all. */
const BEAM = -0.65, FRAME = -0.62, GALLERY_SIGNAL = -0.7;
/** By quarter turn of the post (drawn at the +x, +y corner): the far one behind who is on the tile, the near one over. */
const POSTS = [0.6, 0, -0.6, 0];

/** A drawing on the tile (x, y), turned `r` quarters, its ground `up` levels above the ground of the tile. */
export interface Drawing {
  kit: MonoKit;
  name: string;
  r: number;
  up: number;
  /** Lies flat on the ground, under everything. */
  flat?: boolean;
  /** Its sort, when not the one of the track. */
  behind?: number;
}

const quarter = (n: number): Side => (((n % 4) + 4) % 4) as Side;
/** (x, y) turned `r` quarters. */
export function turned(x: number, y: number, r: number): [number, number] {
  for (let n = 0; n < quarter(r); n++) [x, y] = [0 - y, x];
  return [x, y];
}

/** What stands on a tile of track. `s`: the state that holds this track (roads: pylons, crossings). */
export function tileDrawings(s: MonoState, key: string, ground: number, closed = false): Drawing[] {
  const track = s.mono!.track, tile = track[key];
  const over = tile.h - ground, links = sidesOf(tile.links);
  // the station brings its beam
  if (tile.station !== undefined) return [];
  if (tile.up !== undefined) {
    const name = climbName(track, key), r = tile.up;
    if (over <= 0) return [{ kit: "sol", name: name === "debut" ? "rampe_1" : `pente_${name}`, r, up: over }];
    if (over < DECK_LEVELS) return [{ kit: "sol", name: over === 1 ? "rampe_2" : "rampe_3", r, up: over - (over === 1 ? 1 : 2) }];
    return [{ kit: pylonAt(s, key, ground) ? "pylones" : "voie", name: `pente_${name}`, r, up: over - DECK_LEVELS }];
  }
  const flat = over <= 0;
  if (flat && links.length === 2 && links[1] === opposite(links[0]) && crossingAt(s, key, ground)) {
    return [{ kit: "sol", name: closed ? "passage_ferme" : "passage_ouvert", r: links[0] % 2, up: over }];
  }
  const shapes: [string, number][] = [];
  if (links.length === 4) shapes.push(["croisement", 0]);
  else if (links.length === 3) {
    // the straight pair, and the turn from each of its ends to the third side
    const third = links.find((l) => !links.includes(opposite(l)))!;
    shapes.push(["bifurcation", quarter(third - 1)], ["bifurcation_droite", quarter(third + 1)]);
  } else if (links.length === 2) {
    const p = piece(track, key, links[0], links[1]);
    shapes.push([p.name, p.turn]);
  } else if (links.length === 1) shapes.push(["terminus", quarter(links[0] + 2)]);
  else shapes.push(["droite", 0]);
  const beams = shapes.map(([name, r]): Drawing => {
    if (flat) return { kit: "sol", name, r, up: over, flat: true };
    const tall = over - DECK_LEVELS;
    if (pylonAt(s, key, ground)) {
      if (tall <= 0) return { kit: "pylones", name, r, up: tall };
      const high = name === "droite" || name === "diagonale" ? `${name}_haute_${tall}` : name === "virage" ? `virage_haut_${tall}` : null;
      if (high && tall <= 2) return { kit: "pylones", name: high, r, up: 0 };
    }
    return { kit: "voie", name, r, up: tall };
  });
  if (!galleryAt(s, key, ground)) return beams;
  // the four posts and their frame stand on the ground, the usual beam over them
  const high = Math.min(5, over);
  return [
    ...POSTS.map((behind, r): Drawing => ({ kit: "galerie", name: `poteau_${high}`, r, up: 0, behind })),
    { kit: "galerie", name: `cadre_${high}`, r: 0, up: 0, behind: FRAME },
    ...beams.map((d): Drawing => ({ ...d, behind: BEAM })),
  ];
}

interface Placed extends Drawing {
  id: string;
  x: number;
  y: number;
  behind: number;
  fades?: boolean;
}

/** The sprites of a drawing, one a slice. */
export function sprites(d: Placed): SceneSprite[] {
  return monoSlices(d.kit, d.name).map(({ label, slice }): SceneSprite => {
    const lift = d.up + DECK_LEVELS * slice;
    return {
      kind: "sprite", id: `${d.id}:${slice}`, label, x: d.x, y: d.y, w: 1, h: 1, dir: SIDES[quarter(d.r)].dir,
      behind: d.behind - slice / 1000, ...(lift ? { lift } : {}), ...(d.fades ? { fades: true } : {}),
    };
  });
}

/** The track, its pylons and buffers. */
export function trackThings(s: MonoState, ground: Ground): SceneThing[] {
  const out: SceneThing[] = [];
  for (const key in s.mono?.track) {
    const [x, y] = xyOf(key), z = ground.level(x, y);
    // the level crossings change with the trains: apart
    if (crossingAt(s, key, z)) continue;
    tileDrawings(s, key, z).forEach((d, n) => {
      const id = `net:mono:${key}:${n}`;
      if (!d.flat) return void out.push(...sprites({ ...d, id, x, y, behind: d.behind ?? TRACK }));
      const [slice] = monoSlices(d.kit, d.name);
      out.push({ kind: "ground", id, x, y, look: "rail", joins: s.mono!.track[key].links, label: slice.label, dir: SIDES[quarter(d.r)].dir } satisfies SceneGround);
    });
  }
  return out;
}

/** The level crossings, closed while a train holds their tile. */
export function crossingThings(s: MonoState, ground: Ground, keys: string[], held: Set<string>): SceneSprite[] {
  return keys.flatMap((key) => {
    const [x, y] = xyOf(key);
    return tileDrawings(s, key, ground.level(x, y), held.has(key)).flatMap((d) => sprites({ ...d, id: `net:mono:crossing:${key}`, x, y, behind: CROSSING }));
  });
}

/** Where the post of a diagonal piece stands in the drawing (ON_DIAGONAL of the kit). */
const DIAGONAL: [number, number] = [-0.25, 0.25];

/** The signal of a tile, green when `free`; with `both`, a second one for the other way. */
export function signalThings(s: MonoState, key: string, signal: MonoSignal, ground: number, free: boolean): SceneSprite[] {
  const track = s.mono!.track, tile = track[key];
  if (!tile) return [];
  const links = sidesOf(tile.links), [x, y] = xyOf(key);
  const over = tile.h - ground + (tile.up !== undefined ? 0.5 : 0), high = over >= 1.5;
  const bent = tile.up === undefined && links.length === 2 ? piece(track, key, links[0], links[1]) : null;
  const diagonal = bent?.name === "diagonale" ? bent.turn : null;
  const back = links.find((l) => l !== signal.side) ?? opposite(signal.side);
  return (signal.both ? [signal.side, back] : [signal.side]).flatMap((side, n) => {
    let r: number = side, px = x, py = y;
    if (diagonal !== null) {
      // the drawing leaves by its side 1 when turned `diagonal`: else turned half, and put back on the line
      r = side === quarter(diagonal + 1) ? diagonal : quarter(diagonal + 2);
      const on = turned(...DIAGONAL, diagonal), drawn = turned(...DIAGONAL, r);
      px += on[0] - drawn[0], py += on[1] - drawn[1];
    }
    // a post on the side of the eye stays over the car that passes
    const [ax, ay] = turned(diagonal !== null ? 0.3 : 0, diagonal !== null ? -0.3 : -0.42, r);
    const front = ax + ay < -0.1 ? NEAR_SIGNAL : SIGNAL, behind = galleryAt(s, key, ground) ? Math.min(front, GALLERY_SIGNAL) : front;
    const name = `${signal.kind === "block" ? "bloc" : "chemin"}_${free ? "vert" : "rouge"}_${high ? "haut" : "sol"}${diagonal !== null ? "_diagonale" : ""}`;
    return sprites({ kit: diagonal !== null ? "feux_diagonale" : "feux", name, r, up: high ? over - DECK_LEVELS : over, id: `net:mono:signal:${key}:${n}`, x: px, y: py, behind });
  });
}

/** Is the line of a station joined at its far end only (the closed end is then i = 2)? */
function isTerminus(mono: Mono, st: MonoStation): boolean {
  if (st.kind !== "station") return false;
  const line = stationCells(st.kind, st.x, st.y, st.turn).filter((c) => c.j === 0);
  const joined = (c: { x: number; y: number }, side: Side) => {
    const key = keyOf(c.x, c.y);
    return !!(mono.track[key]?.links! & (1 << side)) && !!mono.track[nextKey(key, side)];
  };
  return joined(line[0], opposite(st.turn)) && !joined(line[line.length - 1], st.turn);
}

const prefix = (kind: StationKind, closed: boolean) => kind === "stop" ? "arret" : kind === "depot" ? "depot" : closed ? "terminus" : "gare";
const kitOf = (kind: StationKind): MonoKit => kind === "stop" ? "arrets" : kind === "depot" ? "depots" : "gares";

/** The buildings of the stations and depots, with their names. */
export function stationThings(s: MonoState, ground: Ground): SceneThing[] {
  return (s.mono?.stations ?? []).flatMap((st): SceneThing[] => {
    const cells = stationCells(st.kind, st.x, st.y, st.turn), name = prefix(st.kind, isTerminus(s.mono!, st));
    const xs = cells.map((c) => c.x), ys = cells.map((c) => c.y), x = Math.min(...xs), y = Math.min(...ys);
    return [
      ...cells.flatMap((c) =>
        sprites({ kit: kitOf(st.kind), name: `${name}_${c.i}${c.j}`, r: st.turn, up: st.level - ground.level(c.x, c.y), id: `net:mono:station:${st.id}:${c.i}${c.j}`, x: c.x, y: c.y, behind: 0, fades: true })
      ),
      { kind: "mark", id: `net:mono:station-name:${st.id}`, shape: "text", text: st.name, x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1, up: 9 * LEVEL_PX } satisfies SceneMark,
    ];
  });
}

/** The static things (track and stations), and the live ones (signals, crossings), each made again only when needed. */
export class MonoThings {
  private madeFrom: unknown[] = [];
  private live = "";
  private moved = "";
  private crossings: string[] = [];

  /** The owners of the draw list that changed. */
  update(s: MonoState, ground: Ground): Record<string, SceneThing[]> {
    const mono = s.mono, groups: Record<string, SceneThing[]> = {};
    const from = [mono?.track, mono?.signals, mono?.stations, s.paths, s.earth, s.canals];
    // nothing of it: only the empty lists, once
    if (!mono && !this.madeFrom[0]) return groups;
    const still = from.every((v, i) => v === this.madeFrom[i]);
    if (!still) {
      this.madeFrom = from;
      this.live = "\0";
      this.crossings = Object.keys(mono?.track ?? {}).filter((k) => crossingAt(s, k, ground.level(...xyOf(k))));
      groups["net:mono"] = mono ? [...trackThings(s, ground), ...stationThings(s, ground)] : [];
    }
    const moved = mono?.trains.map((t) => `${t.id}:${Math.floor(t.at * 4)}:${t.clear}:${t.tiles[0]}:${t.wagons}`).join() ?? "";
    if (still && moved === this.moved) return groups;
    this.moved = moved;
    const signals = Object.entries(mono?.signals ?? {}).map(([k, v]) => [k, v, signalFree(mono!, k)] as const);
    const held = new Set(mono?.trains.flatMap((t) => holds(mono.track, t)));
    const live = `${signals.map(([, , free]) => free ? 1 : 0).join("")}|${this.crossings.filter((k) => held.has(k)).join()}`;
    if (live === this.live) return groups;
    this.live = live;
    groups["net:mono-live"] = [
      ...signals.flatMap(([k, v, free]) => signalThings(s, k, v, ground.level(...xyOf(k)), free)),
      ...crossingThings(s, ground, this.crossings, held),
    ];
    return groups;
  }
}

// ---------- the ghosts ----------

const ghosts = (id: string, d: Drawing, x: number, y: number, ok: boolean): SceneMark[] =>
  monoSlices(d.kit, d.name).map(({ label, slice }) => ({
    kind: "mark", id: `${id}:${slice}`, shape: "ghost", label, x, y, w: 1, h: 1, dir: SIDES[quarter(d.r)].dir, ok, up: (d.up + DECK_LEVELS * slice) * LEVEL_PX,
  }));

/** A line being planned (plan.ts), over the track of `s`; the tiles of `bad` (or all, with true) are refused. */
export function monoGhost(steps: MonoStep[], bad: boolean | ReadonlySet<string>, ground: Ground, s?: MonoState): SceneMark[] {
  const track = { ...s?.mono?.track };
  for (const step of steps) track[step.key] = step.tile;
  const planned = { ...s, paths: s?.paths ?? {}, mono: { signals: {}, stations: [], trains: [], ...s?.mono, track } } as MonoState;
  return steps.flatMap(({ key }) => {
    const [x, y] = xyOf(key), ok = typeof bad === "boolean" ? !bad : !bad.has(key);
    return tileDrawings(planned, key, ground.level(x, y)).flatMap((d, n) => ghosts(`mono-ghost:${key}:${n}`, d, x, y, ok));
  });
}

/** A station or depot not built yet, on ground of level `level`. */
export function stationGhost(kind: StationKind, x: number, y: number, turn: Side, level: number, ok: boolean, ground: Ground = { level: () => level }): SceneMark[] {
  return stationCells(kind, x, y, turn).flatMap((c) =>
    ghosts(`mono-ghost:station:${c.i}${c.j}`, { kit: kitOf(kind), name: `${prefix(kind, false)}_${c.i}${c.j}`, r: turn, up: level - ground.level(c.x, c.y) }, c.x, c.y, ok)
  );
}

// ---------- what one does not walk through ----------

const PYLON = 0.2, MARGIN = 0.18;
/** A post of a gallery, and where it stands from the middle of its tile (CORNER of the kit). */
const POST = 0.07, CORNER = 0.455;

/** Round a point of the ground (tile (i, j) spans i..i+1): the pylons, the posts of the galleries, the cells of the stations. */
export function monoSolids(s: MonoState, ground: Ground, x: number, y: number): { discs: { x: number; z: number; r: number }[]; boxes: Box[] } {
  const discs: { x: number; z: number; r: number }[] = [], boxes: Box[] = [];
  if (!s.mono) return { discs, boxes };
  for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) {
    for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
      if (pylonAt(s, keyOf(i, j), ground.level(i, j))) discs.push({ x: i + 0.5, z: j + 0.5, r: PYLON });
      if (galleryAt(s, keyOf(i, j), ground.level(i, j))) {
        for (const [dx, dy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) discs.push({ x: i + 0.5 + dx * CORNER, z: j + 0.5 + dy * CORNER, r: POST });
      }
    }
  }
  for (const st of s.mono.stations) {
    if (Math.abs(st.x - x) > 5 || Math.abs(st.y - y) > 5) continue;
    const cells = stationCells(st.kind, st.x, st.y, st.turn), xs = cells.map((c) => c.x), ys = cells.map((c) => c.y);
    boxes.push({ x0: Math.min(...xs) + MARGIN, z0: Math.min(...ys) + MARGIN, x1: Math.max(...xs) + 1 - MARGIN, z1: Math.max(...ys) + 1 - MARGIN });
  }
  return { discs, boxes };
}
