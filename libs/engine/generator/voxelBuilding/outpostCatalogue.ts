/**
 * Every piece an outpost is made of, alone on its own tiles, for the inventory page: its blocks and
 * ornaments, the fence, the gate and the ground, drawn as outpostScene.ts draws them. Pure.
 */
import { subRng } from "../../asset/voxelEnv/params.ts";
import { outline } from "../building/grow/outposts/outpostGraph.ts";
import { OUTPOSTS, type OutpostPeople } from "../building/grow/outposts/outpostConfig.ts";
import { OUTPOST_DECOR } from "./kits/outpostsDecor.ts";
import { OUTPOST_PALETTE, OUTPOST_STYLES, outpostGround } from "./kits/outposts.ts";
import { outpostPaint, outpostThing } from "./outpostScene.ts";
import type { ColoredFace } from "./types.ts";

type V = [number, number, number];
type Tile = [number, number];

export type OutpostPieceType = "turret" | "block" | "yard" | "decor" | "fence" | "ground";
export const OUTPOST_PIECE_TYPES: Record<OutpostPieceType, string> = {
  turret: "tourelle", block: "bloc", yard: "bloc où l’on marche", decor: "cour et décor",
  fence: "clôture et porte", ground: "sol",
};

export interface OutpostPiece {
  id: string;
  people: OutpostPeople;
  type: OutpostPieceType;
  name: string;
  w: number;
  h: number;
  tiles: Tile[];
  /** In tiles from the corner of the footprint. */
  faces(seed: number): ColoredFace[];
}

const NAMES: Record<string, string> = {
  turret: "Tourelle",
  reedFire: "Feu des pêcheurs", reedClay: "Argile et jarres", reedSheaves: "Gerbes de lin", reedWood: "Bois rangé", reedPit: "Fosse d’argile", reedJetty: "Ponton", reedWalk: "Passerelle",
  forestFire: "Feu de camp", forestLogs: "Grumes", forestResin: "Résine", forestSaw: "Scie", forestCut: "Coupe de bois", forestTaps: "Pins saignés", forestYard: "Cour de sciage",
  mineFire: "Feu des mineurs", mineTimber: "Étais", mineMason: "Taille de pierre", mineCopper: "Cuivre", mineAdit: "Entrée de mine", mineHeap: "Terril", mineRails: "Rails et wagonnet",
  saltFire: "Feu des sauniers", saltStore: "Réserve de sel", saltDrift: "Bois flotté", saltBoil: "Bouilloire à sel", saltPans: "Marais salants", saltBeach: "Plage", saltWalk: "Planches",
  duneFire: "Feu des nomades", duneLoads: "Ballots", duneSacks: "Sacs", duneBricks: "Briques", duneQuarry: "Carrière", dunePit: "Fosse à sable", duneWell: "Puits",
  fdyFire: "Brasero de fonderie", fdyOre: "Minerai", fdyCast: "Coulée", fdyBoiler: "Chaudière", fdyHead: "Chevalement", fdyCool: "Bassin de trempe", fdyRails: "Rails",
  rlyFire: "Foyer de la station", rlyBattery: "Accumulateurs", rlyWorkshop: "Établi", rlyPump: "Pompe", rlyDishes: "Paraboles", rlyPines: "Sapins et mât", rlyPath: "Allée",
  labCore: "Noyau", labTanks: "Cuves", labPod: "Capsule", labServers: "Serveurs", labSolar: "Panneaux solaires", labDish: "Parabole", labWalk: "Coursive",
};

const rect = (x: number, y: number, w: number, h: number): Tile[] => Array.from({ length: w * h }, (_, i): Tile => [x + (i % w), y + Math.floor(i / w)]);

const span = (tiles: Tile[]) => ({ w: Math.max(...tiles.map((c) => c[0])) + 1, h: Math.max(...tiles.map((c) => c[1])) + 1 });
const shift = (faces: ColoredFace[], dx: number, dy: number): ColoredFace[] => faces.map((f) => ({ ...f, pts: f.pts.map(([x, y, z]): V => [x + dx, y + dy, z]) }));

/** The fence round an L of tiles: straight runs, outer and inner corners. */
function fenceFaces(people: OutpostPeople, seed: number, tiles: Tile[]): ColoredFace[] {
  const style = OUTPOST_STYLES[people], rng = subRng(seed, `piece ${people} fence`), IN = 0.14;
  const runs = outline(new Set(tiles.map((c) => c.join()))), before = new Map(runs.map((r) => [r.b.join(), r]));
  const turnOf = (c: "outer" | "inner" | null | undefined) => c === "outer" ? -IN : c === "inner" ? IN : 0;
  return runs.flatMap((r) => {
    const ux = r.b[0] - r.a[0], uy = r.b[1] - r.a[1], end = 0.5 + turnOf(r.corner);
    const mx = (r.a[0] + r.b[0]) / 2 - uy * IN, my = (r.a[1] + r.b[1]) / 2 + ux * IN;
    const place = ([x, y, z]: V): V => [mx + x * ux - y * uy, my + x * uy + y * ux, z];
    const out = outpostPaint(style.fence(subRng(seed, `fence ${r.a} ${r.b}`), -0.5 - turnOf(before.get(r.a.join())?.corner), end), rng, place);
    if (!r.corner) return out;
    const [px, py] = place([end, 0, 0]);
    return [...out, ...outpostPaint(style.post(subRng(seed, `post ${r.b}`)), rng, ([x, y, z]) => [x + px, y + py, z])];
  });
}

/** The pieces of one people, in the order of the types. */
export function outpostPieces(people: OutpostPeople): OutpostPiece[] {
  const style = OUTPOST_STYLES[people], out: OutpostPiece[] = [];
  const add = (type: OutpostPieceType, id: string, name: string, tiles: Tile[], faces: OutpostPiece["faces"]) => out.push({ id, people, type, name, ...span(tiles), tiles, faces });
  const paint = (seed: number, what: string, prims: Parameters<typeof outpostPaint>[0], dx: number, dy: number) => shift(outpostPaint(prims, subRng(seed, `piece ${people} ${what}`)), dx, dy);
  const soil = (seed: number, tiles: Tile[], what: "open" | "path" | "square", key: string) => tiles.flatMap(([x, y]) => paint(seed, `${key} ${x},${y}`, outpostGround(style, what, subRng(seed, `${key} ${x},${y}`), true), x + 0.5, y + 0.5));

  for (const { thing, size: [w, h], walked } of Object.values(OUTPOSTS[people].things)) {
    const decor = OUTPOST_DECOR[people].find((d) => d.id === thing), name = decor?.name ?? NAMES[thing];
    add(decor ? "decor" : walked ? "yard" : thing === "turret" ? "turret" : "block", thing, name, rect(0, 0, w, h), (seed) => paint(seed, thing, outpostThing(people, thing)(subRng(seed, thing)), w / 2, h / 2));
  }
  const ell = [...rect(0, 0, 2, 4), ...rect(2, 2, 2, 2)];
  add("fence", "fence", "Clôture : côtés, angles sortants et rentrant", ell, (seed) => [...soil(seed, ell, "open", "fence"), ...fenceFaces(people, seed, ell)]);
  add("fence", "gate", "Porte d’entrée", rect(0, 0, 2, 1), (seed) => [...soil(seed, rect(0, 0, 2, 1), "path", "gate"), ...paint(seed, "gate", style.gate(subRng(seed, "gate")), 1, 0.14)]);
  for (const [what, name] of [["open", "Sol : terre libre"], ["path", "Sol : chemin"], ["square", "Sol : cour"]] as const) {
    add("ground", what, name, rect(0, 0, 3, 3), (seed) => soil(seed, rect(0, 0, 3, 3), what, what));
  }
  return out;
}

/** The colour of the ground a piece stands on. */
export const outpostSoil = (people: OutpostPeople): string => OUTPOST_PALETTE[OUTPOST_STYLES[people].soil] ?? "#8a8a6a";
