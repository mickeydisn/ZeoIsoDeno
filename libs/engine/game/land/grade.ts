/**
 * The relief under paths and rails (game version 2). A line is laid on whole levels: a path tile is flat and its
 * neighbours differ by one level (two where nothing can be graded); a rail changes level only by one ramp, one level over two tiles, on a
 * straight run. The levels chosen move the least ground, and the shoulders are eased by steps of one level.
 * Nothing under a building, on water, under another line or under a town (`kept`) is ever moved. A path climbing
 * beside another one puts its steps on the same row, and its sides follow. Pure.
 */
import { bridgeBanks, lowDeck } from "../water/deck.ts";
import { tileKey } from "../roads/graph.ts";
import { gradeRoad } from "../roads/profile.ts";
import type { GameState, PathKind, Point } from "../types.ts";
import { viaductParts } from "../water/viaduct.ts";
import { monoTaken } from "../mono/look.ts";
import { type Way, type Grade, type GradeOptions, type GradeLand, isRail } from "./gradeTypes.ts";
import { SIDES, chainLength, readCells, solve, why, roomFor } from "./gradeSolve.ts";
import { setBanks, offLine, noDip, gradeClimb, deckBeside, finish } from "./gradeEarth.ts";

/** The land of a game as the grading reads it: the ground of the map, the earth already moved, the buildings and lines. */
export function gradeLandOf(s: Pick<GameState, "paths" | "placed" | "earth" | "ramps" | "decks" | "canals"> & { bridges?: GameState["bridges"]; mono?: GameState["mono"] }, ground: { level(x: number, y: number): number; water(x: number, y: number): boolean }): GradeLand {
  // read only when asked: in a big city they are long to make, and who asks the levels needs neither
  let cells: Set<string> | undefined, parts: ReturnType<typeof viaductParts> | undefined;
  const taken = () => cells ??= new Set(s.placed.flatMap((p) => p.cells.map((c) => tileKey(c.x, c.y))));
  const viaducts = () => parts ??= viaductParts(s);
  const level = (x: number, y: number) => s.canals?.[tileKey(x, y)] ?? s.earth?.[tileKey(x, y)] ?? Math.round(ground.level(x, y));
  const isLow = (k: string) => !!s.bridges?.[k] && s.decks?.[k] === undefined;
  const low = (x: number, y: number) => isLow(tileKey(x, y)) ? lowDeck({ paths: s.paths, bridges: s.bridges!, decks: s.decks }, level, x, y) : undefined;
  const water = (x: number, y: number) => s.canals?.[tileKey(x, y)] !== undefined || ground.water(x, y);
  const banksOf = (line: Point[]) => {
    const own = new Set(line.map((c) => tileKey(c.x, c.y)));
    // a new way on water is a bridge
    const laid = (k: string, x: number, y: number) => isLow(k) || (own.has(k) && !s.paths[k] && water(x, y));
    const seeds = line.flatMap((c) => [c, ...SIDES.map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy }))]);
    return bridgeBanks({ level, water, low: (x, y) => laid(tileKey(x, y), x, y), way: (x, y) => own.has(tileKey(x, y)) || !!s.paths[tileKey(x, y)] }, seeds);
  };
  // while a bridge stands, the land at its ends does not move
  let fixed: Set<string> | undefined;
  const ends = () => fixed ??= new Set(banksOf(Object.keys(s.bridges ?? {}).map((k) => ({ x: Number(k.split(",")[0]), y: Number(k.split(",")[1]) }))).map((b) => tileKey(b.x, b.y)));
  return {
    // the ground under the monorail never moves (a road may still run over it)
    ...(s.mono ? { kept: (x: number, y: number) => monoTaken(s as GameState).has(tileKey(x, y)) } : {}),
    banks: banksOf,
    bank: (x, y) => ends().has(tileKey(x, y)),
    viaduct: (x, y) => viaducts().get(tileKey(x, y)),
    level,
    water,
    deck: (x, y) => s.decks?.[tileKey(x, y)] ?? low(x, y)?.level,
    afloat: (x, y) => low(x, y)?.banked === false,
    built: (x, y) => taken().has(tileKey(x, y)),
    line: (x, y) => {
      const v = s.paths[tileKey(x, y)], r = s.ramps?.[tileKey(x, y)];
      if (!v) return null;
      return { rail: v === "rail", ramp: r ? { half: r[0] === "l" ? "low" : "high", up: r.slice(1) as Way } : undefined };
    },
  };
}

/**
 * The levels of a line of `kind` along `cells` (in the order of the line, side steps). Cells that are not part
 * of the line (the width of a street) take the level of their neighbour. Refused: nothing is to be moved.
 */
export function gradeLine(kind: PathKind, cells: Point[], land: GradeLand, { high = false, road, clean }: GradeOptions = {}): Grade {
  if (!cells.length) return { levels: [], ramps: [], change: [], bridges: [] };
  if (road && !isRail(kind)) return gradeRoad(gradeLine(kind, cells, land), road, cells, land, clean);
  const rail = isRail(kind), n = chainLength(cells), line = cells.slice(0, n);
  if (rail && line.some((c) => land.viaduct?.(c.x, c.y) === "deck" || deckBeside([c], (d) => land.viaduct?.(d.x, d.y) === "deck").length)) return gradeClimb(line, land, high);
  const read = readCells(rail, line, land, true, high), banks = high ? [] : land.banks?.(cells) ?? [];
  setBanks(read, banks, land);
  const found = solve(rail, read);
  if (!found && high) {
    const room = roomFor(rail, line, land);
    const refused = room ? "bridge_room" : read.some((c) => c.built && !c.held) ? "grade_fixed" : "bridge_steep";
    return { levels: [], ramps: [], change: [], bridges: [], refused, ...(room ? { room } : {}) };
  }
  if (!found) return { levels: [], ramps: [], change: [], bridges: [], refused: banks.length ? "bridge_bank" : why(rail, line, land, read) };
  if (!rail && !high) noDip(read, found);
  if (!banks.length) return finish(cells, line, read, found, land, high, false, rail);
  const off = offLine(line, found, banks, land);
  if (!off) return { levels: [], ramps: [], change: [], bridges: [], refused: "bridge_bank" };
  return { ...finish(cells, line, read, found, land, high, false, rail, off), banks: true };
}
