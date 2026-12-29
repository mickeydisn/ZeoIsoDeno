/**
 * The sites laid out by research.ts, written once: the graph and the building of age N hold the kinds of ages 1 to N of
 * their family. The research buildings are named here. The files of iso-config are written
 * from here. Pure.
 */
import { ASSEMBLE_VERSION, type BuildingGraph, type BuildingLayer, type BuildingRecipe, type BuildingTile, type GraphTile } from "../../assemble/types.ts";
import type { Face, Phase } from "../../types.ts";
import type { Body } from "../research/bodies.ts";
import { SLIM_PARTS } from "../research/slim.ts";
import { pieceFace } from "../../assemble/pieces.ts";
import { turnSides } from "../../../voxelBuilding/edges.ts";
import { FIELD_SHAPES } from "../../../voxelBuilding/kits/blockCells.ts";
import { cap, GROUND_SHAPES, SIDES } from "../research/researchTiles.ts";
import { CORE_SIZES, coreOf, COURT_SIZE, type Family, HALL_PARTS, LOOKS, RESEARCH, type ResearchAge, type SiteKind } from "./researchKinds.ts";

/** How a family is written: its kits are `<kit><age>_<kind>`, its files `<id><age>`. */
export interface SiteNames {
  family: Family;
  kit: string;
  id: string;
  /** `does`: the kind its growth aims at by itself. */
  ages: Readonly<Record<number, { name: string; text: string; does: string }>>;
  /** The colour of what a kind gives, in the graph. */
  hues: Readonly<Record<string, string>>;
  /** Tiles in one kit, when its sheets would be too high with all an album holds; or that number for the kits of an age. */
  album?: number | ((age: number) => number);
  /** Kinds whose own kit has another name than theirs. */
  art?: Readonly<Record<string, string>>;
  /** The tiles of the court that are walked. */
  paved?: readonly number[];
  /** The age whose paving and plants are laid whatever the age of what stands there. */
  ground?: number;
  /** A kind drawn with the pieces of older kits: for each of its tiles the kit, the piece and its turn. */
  old?: (kind: string) => readonly { kit: string; piece: string; turn: number }[] | null;
  /** Pictures laid over a tile (`<Kind><part><i>`), as `[kit, place in it]`; in 3D it draws them itself, told by `also`. */
  over?: Readonly<Record<string, readonly [string, number]>>;
  /**
   * Kinds (the ground and the plants too, "sign": the start) drawn with a kit that is not their own: `at`, the place in it
   * of each of their tiles (absent: the same). `flat`: a kit that has no model cell by cell. `more`: the
   * kit of its tiles from the 25th on, a kit holding 24. `album`: its tiles go on in the sheets `_b`, `_c`... of the kit,
   * that many in each.
   */
  borrow?: Readonly<Record<string, { kit: string; at?: readonly number[]; flat?: true; faces?: readonly Face[]; more?: string; album?: number }>>;
}
const NAMES: Record<ResearchAge, { name: string; text: string; does: string }> = {
  1: { name: "Le cercle des anciens", text: "Age 1: standing stones about a fire, the elder's hut, painted hides and drying herbs.", does: "elder" },
  2: { name: "La maison du savoir", text: "Age 2: carved halls and a covered gallery about a garden of simples, a tower to watch the stars.", does: "long" },
  3: { name: "Le scriptorium", text: "Age 3: a cloister, writing halls with tall windows, the library and its bell, the alchemist's tower.", does: "script" },
  4: { name: "L'académie", text: "Age 4: a paved court with colonnades, the domed library, lecture wings, the amphitheatre and the glasshouse.", does: "wing" },
};
const SITES: SiteNames = { family: RESEARCH, kit: "research", id: "grow_research", ages: NAMES, hues: { place: "#4a3fa0", archive: "#d9b05a", garden: "#6fae5a", study: "#8a7fd0", link: "#a59478", thing: "#8a6a50" } };
/** The joints a tower is drawn for. */
const jointsOf = (k: SiteKind): string[] => k.only ? [k.only] : ["Turn", "Fork"];
/** Tiles in one kit (voxelBuilding/kits/research.ts), and its pieces in order. */
const ALBUM = 24, PIECES = ["wall", "door", "corner", "inner-corner", "inside", "single", "single-door", "corner-door"];
const SHEETS = ["", "_b", "_c", "_d", "_e", "_f", "_g", "_h"], albumOf = (of: SiteNames, age: number, kind = "") => of.family.kinds[kind]?.tower ? 9 * jointsOf(of.family.kinds[kind]).length : (typeof of.album === "function" ? of.album(age) : of.album) ?? ALBUM;
const kitOf = (of: SiteNames, age: number, kind: string, i: number) => `${of.kit}${of.ground && /^(ground|plants)/.test(kind) ? of.ground : age}_${of.art?.[kind] ?? kind.replace(/\d$/, "")}${SHEETS[Math.floor(i / albumOf(of, age, kind))]}`;

const phases = (target: string): Phase[] => [{ kind: "grow", count: 0, target, bias: "reach", targetFirst: true }, { kind: "close", maxSteps: 750, select: "nearestToNull", margin: 3, repairs: 50, repairRadius: 4 }];
const tile = (name: string, layer: string, face: Face, weight = 0): GraphTile => ({ name, layer, face, weight, allowMove: true, isFrise: true, functions: [{ func: "lvlAvgSquare", size: 5 }, { func: "lvlAvgSquare", size: 7 }] });
const all = (label: string): Face => [label, label, label, label];

/** The way in and between the parts. */
const PAVED = /^ground/;
/** The way through a passage house: the middle row of its tiles, when it stands in a row. */
const PASSAGE = [3, 4, 5];
/** `cell`: its place in the whole model, in 3D. */
/** `on`: a tile of a tower, over a crossing or a podium the tile of its house whose levels it keeps, and the tile of its top from the level `up`. */
interface One { name: string; layer: string; kit: string; at: number; cell?: number; on?: { tile?: string; top: string; at: number; up: number }; flat?: true; old?: { piece: string; turn: number }; face?: Face }
/**
 * The faces of the tile `i` of a module of a hall laid tile by tile (bodies.ts), at turn 0. `out`: the edge of the house.
 * `in`: between two tiles of one cross-section. Where the house goes on, the place of the tile across it as seen looking
 * out of that face, `l`, `eq` (under the ridge) or `r`: two tiles face each other, so `l` meets `r`, however they are
 * turned. `way`: the row of a way through, open at both its ends.
 */
function bodyFace(roof: string, part: string, i: number, way: boolean, rows: number): Face {
  const at = [i % 3 - 1, Math.floor(i / 3) - 1];
  return SIDES.map(([x, y], d) => {
    // a head: the house begins behind its last row
    if (part === "Head") return y === 1 && i >= 3 * rows - 3 ? `${roof}_${["r", "eq", "l"][at[0] + 1]}` : `${roof}_${(y === -1 && i < 3) || at[0] * x === 1 ? "out" : "in"}`;
    const [rx, ry] = SIDES[(d + 1) % 4], edge = at[0] * x + at[1] * y === 1, across = at[0] * rx + at[1] * ry;
    // a free length: every row of an End or a Line goes on to the next one, but past the gable
    const along = (part === "End" || part === "Line") && x === 0 && !(part === "End" && i < 3 && d === 0);
    if (along || (edge && HALL_PARTS[part].includes(d))) return `${roof}_${["l", "eq", "r"][across + 1]}`;
    return way && x !== 0 ? "path" : `${roof}_${edge ? "out" : "in"}`;
  }) as Face;
}
/**
 * The faces of a part of a slim house (slim.ts) at turn 0. `out`, `outD`: the edge of the house, plain or with the door.
 * `l`, `r`: the edge of the house is to the left or right of who looks out of that face, so `l` meets `r`; `in`: between
 * two tiles with no edge on either side.
 */
const SLIM_FACES: Readonly<Record<string, readonly string[]>> = {
  Head0: ["out", "l", "r", "out"], Head1: ["outD", "out", "l", "r"], Tail0: ["out", "l", "r", "out"], Tail1: ["out", "out", "l", "r"],
  Line: ["out", "l", "in", "r"], Door: ["outD", "l", "in", "r"], Bend: ["out", "l", "r", "out"], Notch: ["l", "in", "in", "r"],
};
/** Is this tile of a hall ever laid: of its `End` only the gable, of a way through only its rows. `Lone` is what its card shows. */
const laid = (body: Body, part: string, i: number) => body.passage ? part === "Line" : part !== "End" || i < 3;
/** Every tile of the models of an age and before: its name, and which tile of which kit draws it. */
function models(site: SiteNames, age: number): One[] {
  const { kinds, courts } = site.family, out: One[] = [], add = (kind: string, of: number, w: number, d: number, parts: string[]) => {
    // a lent picture stands for the whole model: the older tiles are not asked for
    const older = site.borrow?.[kind] ? null : site.old?.(kind);
    // its layer wears its kit, and its sides say which piece each tile is
    if (older) return older.forEach((o, i) => out.push({ name: `${cap(kind)}Lone${i}`, layer: /_sign$/.test(o.kit) ? `${kind}Sign` : kind, kit: o.kit, at: 0, old: o }));
    const body = site.family.bodies[kind], lent = site.borrow?.[kind];
    const drawn = (kind: string, of: number, n: number) => lent?.album ? { kit: `${lent.kit}${SHEETS[Math.floor(n / lent.album)]}`, at: n % lent.album } : lent ? { kit: lent.more && n >= 24 ? lent.more : lent.kit, at: lent.more && n >= 24 ? n - 24 : lent.at?.[n] ?? n, ...(lent.flat ? { flat: true as const } : {}) } : { kit: kitOf(site, of, kind, n), at: n % albumOf(site, of, kind) };
    parts.forEach((part, p) => {
      const slim = kinds[kind]?.how === "slim" ? SLIM_FACES[part].map((s) => `${kinds[kind].roof}_${s}`) as Face : null;
      for (let i = 0; i < w * d; i++) if (!body || laid(body, part, i)) out.push({ ...(slim ? { face: slim } : {}), ...(lent?.faces ? { face: lent.faces[i] } : {}), ...(body ? { face: bodyFace(body.roof, part, i, !!body.passage && part === "Line" && PASSAGE.includes(i), d) } : {}), name: `${cap(kind)}${part}${w * d > 1 ? i : ""}`, layer: PAVED.test(kind) || (kind === courts[age] && site.paved?.includes(i)) || (kinds[kind]?.between && part === "Line" && PASSAGE.includes(i)) ? "path" : kind, ...drawn(kind, of, p * w * d + i) });
    });
  };
  /** A tower: a kit for each house it is drawn with that this age knows, its joints one after the other; its tops have their own. */
  const addTower = (kind: string, k: SiteKind) => Object.entries(k.tower!).forEach(([host, { at: up, top = 0, flat }], h) => {
    if ((kinds[host]?.age ?? Infinity) > age) return;
    jointsOf(k).forEach((part, p) => {
      for (let i = 0; i < 9; i++) {
        const cell = 9 * (h * jointsOf(k).length + p) + i;
        out.push({ face: bodyFace(host, part, i, false, 3), name: `${cap(kind)}${part}${9 * h + i}`, layer: kind, kit: kitOf(site, k.age, kind, cell), at: cell % albumOf(site, k.age, kind), cell, ...(up ? { on: { ...(part === "Fork" || flat ? { tile: `${cap(host)}${part}${i}` } : {}), top: `${kitOf(site, k.age, kind, 0)}_top${SHEETS[Math.min(top, (k.tops ?? 1) - 1)]}`, at: 9 * p + i, up } } : {}) });
      }
    });
  });
  add(courts[age], age, COURT_SIZE, COURT_SIZE, ["Lone"]);
  add(coreOf(age), age, CORE_SIZES[age].w, CORE_SIZES[age].d, ["Lone"]);
  for (const [kind, k] of Object.entries(kinds)) {
    if (k.age > age || Object.values(courts).includes(kind)) continue;
    // a slim house: one tile of each part, in the order of its kit
    if (k.tower) addTower(kind, k);
    else if (k.how === "slim") add(kind, k.age, 1, 1, SLIM_PARTS.map((p) => p.part));
    else add(kind, k.age, k.w, k.d, k.head ? ["Head"] : k.how === "hall" ? Object.keys(HALL_PARTS) : k.how === "side" ? ["Lone", "Turn"] : k.how === "thing" ? LOOKS : ["Lone"]);
    // the tiles of a field by their neighbours, one of each shape in its kit
    if (k.how === "field") FIELD_SHAPES.forEach((_, i) => out.push({ name: `${cap(kind)}Plot${i}`, layer: kind, kit: site.borrow?.[kind]?.kit ?? kitOf(site, k.age, kind, i), at: i }));
  }
  for (let a = 1; a <= age; a++) add(`plants${a}`, a, 1, 1, LOOKS), add(`ground${a}`, a, 1, 1, Object.keys(GROUND_SHAPES).flatMap((s) => LOOKS.map((l) => `${s}${l}`)));
  return out;
}

/** The graph of the site of this age. */
export function siteGraph(site: SiteNames, age: number): BuildingGraph {
  const own = models(site, age), { name, text, does } = site.ages[age];
  const listFaceKey: GraphTile[] = [
    { ...tile("X1", "X", ["X", null, null, null], 4), isFrise: false }, { ...tile("X4", "X", all("X"), 1), isFrise: false },
    tile("Grass", "grass", all("0_all")), ...LOOKS.map((l) => tile(`Grove${l}`, "grove", all("0_all"))),
    ...own.map((o) => tile(o.name, o.layer, o.old ? turnSides(pieceFace(o.old.piece), o.old.turn).map((f) => f && f.replace("K_", `${o.layer}_`)) as Face : o.face ?? all(/^(path|gallery)/.test(o.layer) ? "path" : `${o.layer}_out`))),
  ];
  const startTileOptions = [tile("HouseStart", "H", ["H_outD", "H_out", "H_out", "H_out"], 1)];
  const labels = [...new Set([...startTileOptions, ...listFaceKey].flatMap((t) => t.face).filter((f) => f !== null))];
  const faceLinks: [string, string][] = [
    ...labels.map((l): [string, string] => ["X", l]), ["path", "path"], ["0_all", "0_all"],
    ...[...new Set(Object.values(site.family.bodies).map((b) => b.roof))].filter((r) => labels.includes(`${r}_eq`)).flatMap((r): [string, string][] => [[`${r}_l`, `${r}_r`], [`${r}_eq`, `${r}_eq`], [`${r}_in`, `${r}_in`]]),
    ...[...new Set(Object.values(site.family.kinds).flatMap((k) => k.how === "slim" ? [k.roof!] : []))].filter((r) => labels.includes(`${r}_in`)).flatMap((r): [string, string][] => [[`${r}_l`, `${r}_r`], [`${r}_in`, `${r}_in`]]),
  ];
  const courts = Object.values(site.family.courts), hue = (l: string) => ({ path: "#c8b48c", grass: "#8fb56a", grove: "#6f9a4a", H: "#d9b05a", X: "#5c6b7a" })[l] ?? site.hues[courts.includes(l) ? "" : site.family.kinds[l.replace(/Sign$/, "")]?.gives] ?? "#8fb56a";
  return {
    version: ASSEMBLE_VERSION, name, description: text,
    layerColor: Object.fromEntries([...new Set([...startTileOptions, ...listFaceKey].map((t) => t.layer!))].map((l) => [l, hue(l)])),
    edgeColor: { out: "#d9534f", r: "#4a90d9", l: "#e0a030", in: "#3fa34d", outD: "#a64ca6", all: "#3baece", eq: "#ce453b" },
    edgeFactor: Object.fromEntries(labels.map((l) => [l, l === "X" ? 0 : 1])),
    phases: phases(does), startTileOptions, listFaceKey, faceLinks, retryUnresolved: 3, blockUnits: 2, blockGap: 0,
  };
}

/** The building of this age: the picture of each tile. `levels`: the levels a tile of a 2D kit has pictures of ("wall_0"). */
export function siteRecipe(site: SiteNames, age: number, levels: (kit: string, tile: string) => number[] = () => [0]): BuildingRecipe {
  const { name, text, does } = site.ages[age], layers: Record<string, BuildingLayer> = {}, tiles: Record<string, BuildingTile> = {};
  const draw = (kit: string, pieces: string[]) => ({ variants: pieces.map((p) => ({ weight: 1, assets: levels(kit, p).map((h) => ({ key: `3d-${kit}_${p}_${h}`, keyR: 0, h })) })) });
  const one = (kit: string, at: number, cell = at + albumOf(site, Number(/\d/.exec(kit)?.[0])) * Math.max(0, SHEETS.indexOf(kit.slice(-2)))): BuildingTile => ({ draw: draw(kit, [`${PIECES[Math.floor(at / 3)]}_${at % 3}`]), look3d: { kit, overrides: { cell } } });
  for (const o of models(site, age)) {
    layers[o.layer] ??= { kit3d: { kit: o.kit } };
    if (!o.old) tiles[o.name] = o.flat ? { draw: one(o.kit, o.at).draw } : one(o.kit, o.at, o.cell);
  }
  // a tower: what its kit draws from its lowest level up, the levels of the house under it, its top over them
  for (const { name, on } of models(site, age)) {
    if (!on) continue;
    const drawn = tiles[name].draw!.variants[0], from = Math.min(...drawn.assets.map((a) => a.h ?? 0)), house = on.tile ? tiles[on.tile].draw!.variants[0].assets.filter((a) => (a.h ?? 0) < from) : [];
    drawn.assets = [...house, ...drawn.assets, ...one(on.top, on.at).draw!.variants[0].assets.map((a) => ({ ...a, h: (a.h ?? 0) + on.up }))].sort((a, b) => (a.h ?? 0) - (b.h ?? 0));
  }
  for (const [name, [kit, at]] of Object.entries(site.over ?? {})) {
    const t = tiles[name], more = one(kit, at).draw!.variants[0].assets;
    if (t) t.draw!.variants[0].assets.push(...more), t.look3d!.overrides!.also = at;
  }
  LOOKS.forEach((l, i) => tiles[`Grove${l}`] = one("research1_trees", i));
  const sign = site.borrow?.sign, signKit = sign?.kit ?? `${site.kit}${age}_sign`, start = one(signKit, sign?.at?.[0] ?? 0);
  tiles.HouseStart = sign?.flat ? { draw: start.draw } : start;
  layers.path = { kit3d: { kit: site.borrow?.[`ground${age}`]?.kit ?? `${site.kit}${age}_ground` } }, layers.H = { kit3d: { kit: signKit } };
  layers.grove = { kit3d: { kit: "research1_trees" } };
  return { version: ASSEMBLE_VERSION, name, description: text, graph: `${site.id}${age}`, layers, tiles, growth: { phases: phases(does), sizes: [{ name: "small", grow: 1 }] }, seed3d: 1 };
}

export const researchGraph = (age: ResearchAge): BuildingGraph => siteGraph(SITES, age);
export const researchRecipe = (age: ResearchAge, levels?: (kit: string, tile: string) => number[]): BuildingRecipe => siteRecipe(SITES, age, levels);
