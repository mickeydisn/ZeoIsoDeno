/**
 * Every piece the dungeons are made of, one at a time on its own tiles, for the inventory page and the tests: the same
 * drawings as dungeonScene.ts, laid as it lays them. Pure, the same for the same (piece, seed).
 */
import { subRng } from "../../asset/voxelEnv/params.ts";
import { modelFaces } from "../../asset/voxelEnv/stylize.ts";
import { GROUND_SETS } from "../../game/groundSets.ts";
import type { Raster } from "../../raster/raster.ts";
import { type Cell, CELL, cellTiles, CUT_KINDS, DUNGEONS, type DungeonId, partsOf, rect, TALL_SHAPES, turnCells } from "../building/grow/dungeonGraph.ts";
import { ANNEX_TALL, paint, tone } from "./dungeonScene.ts";
import { DUNGEON_PALETTE, DUNGEON_RUINS, DUNGEON_STYLES, DUNGEON_THINGS } from "./kits/dungeons.ts";
import { FORECOURTS } from "./kits/dungeonsCourts.ts";
import { LATE_TALL, ruinCell } from "./kits/dungeonsLate.ts";
import { TALL_ANNEXES, tallCell, TALLS } from "./kits/dungeonsTall.ts";
import { framedPicture } from "./pieceFrame.ts";
import type { ColoredFace } from "./types.ts";

type V = [number, number, number];
type Prims = Parameters<typeof modelFaces>[0];

export type PieceType = "composed" | "tall" | "annex" | "addon" | "isolated" | "work" | "court" | "decor" | "mass" | "wall" | "gate" | "ground";
export const PIECE_TYPES: Record<PieceType, string> = {
  composed: "bâtiment composé", tall: "bâtiment haut", annex: "annexe d’angle", addon: "ajout d’aile", isolated: "bloc isolé", work: "grand ouvrage",
  court: "parvis, place", decor: "parvis, décor", mass: "massif", wall: "muraille", gate: "porte", ground: "sol",
};

/** One drawing laid in the piece: turned by `a`, drawn `tall` times higher; x and y from the corner of the footprint. */
export interface Placed {
  prims: Prims;
  x: number;
  y: number;
  a?: number;
  tall?: number;
}
export interface Piece {
  id: string;
  dungeon: DungeonId;
  age: number;
  type: PieceType;
  name: string;
  /** Its box and the tiles of it that it stands on. */
  w: number;
  h: number;
  tiles: Cell[];
  draw(seed: number): Placed[];
  /** Flat faces of its ground, in tiles of the footprint. */
  floor?: ColoredFace[];
  /** The footprint in words, when the box says it badly. */
  size?: string;
  /** The room of its picture, px. */
  room?: [number, number];
}

const NAMES: Record<string, string> = {
  // great works
  circle: "Grand cercle de pierres", cave: "Gueule de la grotte", pit: "Grande fosse", beast: "Ossements de la bête", pavilion: "Pavillon", court: "Tombeau et ses socles",
  temple: "Temple englouti", pyramid: "Pyramide à degrés", colossus: "Colosse", needle: "Aiguille noire", automaton: "Colosse de métal", reactor: "Réacteur mort", skyring: "Anneau brisé",
  // composed buildings
  howe: "Tertre habité", lodge: "Loge des anciens", henge: "Enclos de pierres", peristyle: "Péristyle", tombhall: "Salle des tombes", archive: "Archives",
  hall: "Halle", kiln: "Four", shed: "Hangar", turbine: "Salle des turbines", vault: "Caveau d’alliage", tower: "Tour de bureaux",
  hab: "Quartier d’habitation", bunker: "Casemate", array: "Station d’antennes",
  // tall buildings and their annexes
  sepulchre: "Maison des mille morts", clergy: "Maison forte du clergé", millworks: "Manufacture", highrise: "Tour éventrée", control: "Centre de contrôle",
  pylon: "Pylône des rois", domeTomb: "Tour tombeau à coupole", steeple: "Grand clocher", apse: "Chapelle ronde", crucible: "Creuset géant", derrick: "Tour-grue", liftShaft: "Cage d’ascenseur",
  pylonGrid: "Pylône électrique", radar: "Donjon radar", gantryTower: "Portique de lancement",
};
const ADDON_NAMES: Record<string, string> = {
  barrow: "Long tumulus", dolmen: "Grand dolmen", totem: "Autel des idoles", cairn: "Cairn à degrés", bonehut: "Hutte d’os", menhirs: "Assemblée de menhirs", ossuary: "Charnier", greatTotem: "Grand totem",
  wagon: "Cercle de chariots", fire: "Cuisines",
  mausoleum: "Mausolée", obelisk: "Obélisques", shrine: "Sanctuaire", head: "Tête tombée", columns: "Colonnes brisées", arch: "Arche", sarcophagi: "Sarcophages",
  relic: "Machine enfouie", furnace: "Haut fourneau", chimney: "Cheminée", boiler: "Chaudières", coil: "Bobine", horn: "Tour de refroidissement",
  core: "Cœur d’anneau", wreck: "Étage de fusée", mast: "Antenne tombée", module: "Modules",
};
const DECOR_NAMES: Record<DungeonId, [string, string]> = {
  barrows: ["Perches à crânes", "Parterre aux pierres levées"], camp: ["Ballots et jarres", "Étendoir"], necropolis: ["Bassin", "Palmier"], cathedral: ["Stèles", "Bassin clos"],
  foundry: ["Ferraille", "Rigole de métal"], junction: ["Conduites de cuivre", "Cristaux violets"], launchsite: ["Panneau solaire", "Réservoir"],
};

const at = (prims: Prims, w: number, h: number, tall = 1): Placed => ({ prims, x: w / 2, y: h / 2, tall });
const box = (w: number, h: number) => ({ w, h, tiles: rect(0, 0, w, h) });
/** Cells of CELL tiles from (0, 0): their tiles and box. */
const spread = (cells: Cell[]) => {
  const tiles = cellTiles(cells);
  return { tiles, w: Math.max(...tiles.map((c) => c[0])) + 1, h: Math.max(...tiles.map((c) => c[1])) + 1 };
};
/** The modules of a building, by their joined sides (+x, +y, -x, -y), turned so that their ends face the eye. */
const MODULES: boolean[][] = [[false, true, false, false], [true, false, true, false], [true, true, false, false], [true, true, true, false], [true, true, true, true]];
/** The two assembled examples: an L and a cross. */
const ELL: Cell[] = [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]];
const CROSS: Cell[] = [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]];
type CellDraw = (joined: boolean[], rng: () => number) => Prims;

/** The modules set side by side as seen, each on its own nine tiles. */
function strip(cell: CellDraw, rng: (what: string) => () => number) {
  const at = MODULES.map((_, i): Cell => [i * (CELL + 1), (MODULES.length - 1 - i) * (CELL + 1)]);
  const tiles = at.flatMap(([x, y]) => rect(x, y, CELL, CELL)), side = (MODULES.length - 1) * (CELL + 1) + CELL;
  return {
    size: { w: side, h: side, tiles },
    draw: () => MODULES.map((joined, i) => ({ prims: cell(joined, rng(`module ${i}`)), x: at[i][0] + CELL / 2, y: at[i][1] + CELL / 2 })),
  };
}
const assembled = (cells: Cell[], cell: CellDraw, rng: (what: string) => () => number): Placed[] =>
  partsOf(cells, 0, 0).map((p) => ({ prims: cell(p.joined, rng(`${p.x},${p.y}`)), x: p.x + CELL / 2, y: p.y + CELL / 2 }));

/** The pieces of one dungeon, in the order of the types. */
export function dungeonPieces(id: DungeonId): Piece[] {
  const def = DUNGEONS[id], style = DUNGEON_STYLES[id], front = FORECOURTS[id], out: Piece[] = [];
  const add = (type: PieceType, kind: string, name: string, size: { w: number; h: number; tiles: Cell[] }, draw: Piece["draw"], floor?: ColoredFace[]) =>
    out.push({ id: `${id}:${type}:${kind}`, dungeon: id, age: def.age, type, name, ...size, draw, floor });
  const rng = (seed: number, what: string) => subRng(seed, `piece ${id} ${what}`);

  const great = [def.middle, ...def.ends];
  /** The modules of a building, then its L and its cross. */
  const building = (type: PieceType, kind: string, cell: CellDraw) => {
    const parts = (seed: number) => (what: string) => rng(seed, `${kind} ${what}`);
    const one = strip(cell, parts(0));
    out.push({ id: `${id}:${type}:${kind}-modules`, dungeon: id, age: def.age, type, name: `${NAMES[kind]} : les modules (bout, droit, angle, T, croix)`, ...one.size, draw: (seed) => strip(cell, parts(seed)).draw(), size: "5 modules de 3 × 3", room: [1000, 460] });
    add(type, `${kind}-l`, `${NAMES[kind]} : assemblé en L`, spread(ELL), (seed) => assembled(ELL, cell, parts(seed)));
    add(type, `${kind}-cross`, `${NAMES[kind]} : assemblé en croix`, spread(CROSS), (seed) => assembled(CROSS, cell, parts(seed)));
  };
  // (the cut ruins are shown tile by tile, on their own)
  for (const kind of new Set([...def.ruins.types, ...great.filter((l) => l.blocks || l.grown).map((l) => l.kind)].filter((k) => !CUT_KINDS.has(k)))) building("composed", kind, (joined, r) => ruinCell(DUNGEON_RUINS[kind], joined, r));
  if (def.tall) {
    const { kind, annexes } = def.tall, shape = TALL_SHAPES[0], turned = turnCells([...shape.wings, ...shape.corners], 2);
    const wings = turned.slice(0, shape.wings.length), corners = turned.slice(shape.wings.length);
    building("tall", kind, (joined, r) => tallCell(TALLS[kind], joined, r));
    add("tall", kind, `${NAMES[kind]} : en T avec ses annexes d’angle`, spread([...wings, ...corners]), (seed) => [
      ...assembled(wings, (joined, r) => tallCell(TALLS[kind], joined, r), (what) => rng(seed, `${kind} ${what}`)),
      ...corners.map(([a, b], i) => ({ prims: TALL_ANNEXES[annexes[i % 2]](rng(seed, annexes[i % 2]), CELL), x: (a + 0.5) * CELL, y: (b + 0.5) * CELL, tall: ANNEX_TALL })),
    ]);
    for (const a of annexes) add("annex", a, NAMES[a], box(CELL, CELL), (seed) => [at(TALL_ANNEXES[a](rng(seed, a), CELL), CELL, CELL, ANNEX_TALL)]);
  }
  for (const a of new Set([...def.ruins.addons, ...great.flatMap((l) => l.addon ?? [])])) add(great.some((l) => l.grown) ? "isolated" : "addon", a, ADDON_NAMES[a], box(CELL, CELL), (seed) => [at(DUNGEON_THINGS[a](rng(seed, a), CELL), CELL, CELL)]);
  for (const l of great.filter((l) => !l.blocks && !l.grown)) add("work", l.kind, NAMES[l.kind], box(l.w, l.h), (seed) => [at(DUNGEON_THINGS[l.kind](rng(seed, l.kind), l.w), l.w, l.h, LATE_TALL[l.kind])]);

  // a forecourt, three tiles by two, as dungeonScene lays it
  const m = (1 - front.wide) / 2;
  const flat = (x: number, y: number, z: number, hex: string, k: number, side: number): ColoredFace => ({ pts: [[x, y, z], [x + side, y, z], [x + side, y + side, z], [x, y + side, z]], color: tone(hex, k) });
  add("court", "court", "Dallage des parvis", box(3, 2), () => [], rect(0, 0, 3, 2).flatMap(([x, y]) => [
    flat(x, y, -0.012, DUNGEON_PALETTE[front.joint], 1, 1), flat(x + 0.08, y + 0.08, -0.01, DUNGEON_PALETTE[front.slab], (x + y) % 2 ? 1 : 0.93, 0.84), flat(x + m, y + m, -0.008, DUNGEON_PALETTE[front.mark], 1, front.wide),
  ]));
  front.decor.forEach((draw, i) => add("decor", `${i}`, DECOR_NAMES[id][i], box(3, 1), (seed) => [0, 1, 2].map((x) => ({ prims: draw(rng(seed, `decor ${i} ${x}`)), x: x + 0.5, y: 0.5 }))));

  // the rock: three tiles of rim, two further in, one in the middle
  add("mass", "mass", "Massif de roche", box(5, 5), (seed) => rect(0, 0, 5, 5).map(([x, y]) => ({ prims: style.mass(rng(seed, `mass ${x},${y}`), Math.min(2, x, y, 4 - x, 4 - y)), x: x + 0.5, y: y + 0.5 })));
  // a run of five tiles of wall with an angle
  const run: Cell[] = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2]];
  add("wall", "wall", "Muraille et poteaux", { w: 4, h: 3, tiles: run }, (seed) => run.flatMap(([x, y], n) => [
    ...[[1, 0], [0, 1], [-1, 0], [0, -1]].filter(([dx, dy]) => run.some(([a, b]) => a === x + dx && b === y + dy)).map(([dx, dy]) => ({ prims: style.wall(rng(seed, `wall ${x},${y},${dx},${dy}`), n), x: x + 0.5, y: y + 0.5, a: Math.atan2(dy, dx) })),
    { prims: style.post(rng(seed, `post ${x},${y}`), n), x: x + 0.5, y: y + 0.5 },
  ]));
  // two open tiles and the pier on the wall tile at each side
  add("gate", "gate", "Porte", box(4, 1), (seed) => [{ prims: style.gate(rng(seed, "gate")), x: 2, y: 0.5 }]);

  const set = GROUND_SETS.find((s) => s.id === id) ?? GROUND_SETS.find((s) => s.id === "camp")!;
  const ground = [...set.shades, DUNGEON_PALETTE[style.path[0]], DUNGEON_PALETTE[style.path[1]], style.plaza];
  add("ground", "ground", `Sol : ${set.name} (trois teintes, chemin, place)`, box(6, 3), () => [], rect(0, 0, 6, 3).map(([x, y]) => flat(x, y, -0.012, ground[x], y % 2 ? 0.97 : 1, 1)));
  return out;
}

/** The faces of a piece, in tiles from the corner of its footprint. */
export function pieceFaces(p: Piece, seed: number): ColoredFace[] {
  const rng = subRng(seed, `shade ${p.id}`), out: ColoredFace[] = [...p.floor ?? []];
  for (const { prims, x, y, a = 0, tall = 1 } of p.draw(seed)) {
    const c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
    for (const f of paint(prims, rng, ([px, py, pz]) => [px * c - py * s + x, px * s + py * c + y, pz * tall])) out.push(f);
  }
  return out;
}

/** The piece on its ground, the grid of its tiles under it and its footprint outlined; `width` by `height` at most. */
export function piecePicture(p: Piece, seed: number, width = 460, height = 460, turns = 0): Raster {
  return framedPicture(pieceFaces(p, seed), p.tiles, pieceSoil(p), width, height, turns);
}

/** The colour of the ground a piece stands on. */
export const pieceSoil = (p: Piece): string => (GROUND_SETS.find((s) => s.id === p.dungeon) ?? GROUND_SETS.find((s) => s.id === "camp")!).shades[0];
