/** Reading the monorail track: neighbours, sections, station cells, pylons, level crossings (MONORAIL.md). Pure. */
import { isBelt } from "../roads/roads.ts";
import type { GameState } from "../types.ts";
import type { Mono, MonoTile, Side, StationKind } from "./types.ts";
import { ESWN } from "../../core/sides.ts";

/** Levels between the ground and the lowest line a person walks under. */
export const DECK_LEVELS = 3;
/** The step to the neighbour, by `Side`. */
export const SIDE_STEP: readonly [number, number][] = ESWN;
const SIDES: Side[] = [0, 1, 2, 3];

export const opposite = (side: Side): Side => ((side + 2) % 4) as Side;
export const sidesOf = (links: number): Side[] => SIDES.filter((s) => links & (1 << s));
export function xyOf(key: string): [number, number] {
  const at = key.indexOf(",");
  return [Number(key.slice(0, at)), Number(key.slice(at + 1))];
}
export function nextKey(key: string, side: Side): string {
  const [x, y] = xyOf(key);
  return `${x + SIDE_STEP[side][0]},${y + SIDE_STEP[side][1]}`;
}

/** The level of the line where it leaves the tile by `side`. */
export const levelAt = (tile: MonoTile, side: Side): number => tile.up === side ? tile.h + 1 : tile.h;

/** The sides a train come in by `from` may leave by: a crossing goes straight, a switch takes any other. */
export function exits(tile: MonoTile, from: Side): Side[] {
  const sides = sidesOf(tile.links);
  if (sides.length === 4) return [opposite(from)];
  return sides.filter((s) => s !== from);
}

/** The tiles of a station, first (i, j) = (0, 0); the line runs over j = 0. */
export function stationCells(kind: StationKind, x: number, y: number, turn: Side): { x: number; y: number; i: number; j: number }[] {
  const out: { x: number; y: number; i: number; j: number }[] = [];
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < (kind === "stop" ? 2 : 3); i++) {
      let dx = i, dy = j;
      for (let n = 0; n < turn; n++) [dx, dy] = [0 - dy, dx];
      out.push({ x: x + dx, y: y + dy, i, j });
    }
  }
  return out;
}

const SECTIONS = new WeakMap<Mono["track"], { signals: Mono["signals"]; of: Map<string, number> }>();
/** Each tile of track with the number of its section: what stays joined between signals. Cached: the rules replace `track` and `signals`, never change them. */
export function sections(mono: Mono): Map<string, number> {
  const known = SECTIONS.get(mono.track);
  if (known?.signals === mono.signals) return known.of;
  const of = new Map<string, number>();
  const cut = (a: string, b: string, s: Side) => mono.signals[a]?.side === s || mono.signals[b]?.side === opposite(s);
  let n = 0;
  for (const start in mono.track) {
    if (of.has(start)) continue;
    of.set(start, n);
    const open = [start];
    while (open.length) {
      const k = open.pop()!;
      for (const s of sidesOf(mono.track[k].links)) {
        const to = nextKey(k, s);
        if (!mono.track[to] || of.has(to) || cut(k, to, s)) continue;
        of.set(to, n);
        open.push(to);
      }
    }
    n++;
  }
  SECTIONS.set(mono.track, { signals: mono.signals, of });
  return of;
}

const roadOn = (state: GameState, key: string) => !!state.paths[key] && !isBelt(state.paths[key]);

/** Does the line run over the street on the four posts of a gallery here (people walk between them)? Every third flat tile over a road, and every switch. */
export function galleryAt(state: GameState & { mono?: Mono }, key: string, ground: number): boolean {
  const tile = state.mono?.track[key];
  if (!tile || tile.station !== undefined || tile.up !== undefined || tile.h - ground < DECK_LEVELS || !roadOn(state, key)) return false;
  const [x, y] = xyOf(key);
  return (x + y) % 3 === 0 || sidesOf(tile.links).length > 2;
}

/** Does a pylon stand on this tile? Raised track, no road under it: every third tile, and under every switch. */
export function pylonAt(state: GameState & { mono?: Mono }, key: string, ground: number): boolean {
  const tile = state.mono?.track[key];
  if (!tile || tile.station !== undefined || tile.h <= ground || roadOn(state, key)) return false;
  const [x, y] = xyOf(key);
  return (x + y) % 3 === 0 || sidesOf(tile.links).length === 3;
}

/** A level crossing: flat track on the ground that a road crosses. */
export function crossingAt(state: GameState & { mono?: Mono }, key: string, ground: number): boolean {
  const tile = state.mono?.track[key];
  return !!tile && tile.h === ground && tile.up === undefined && roadOn(state, key);
}
