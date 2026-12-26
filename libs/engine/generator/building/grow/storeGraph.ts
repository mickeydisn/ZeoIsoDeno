/**
 * The storages the player grows, written once: the graph and the building of age N are those of age N - 1 with the kinds
 * of age N (storeKinds.ts) and their paving. The files iso-config/generator-building-graph/grow_store<N>.json and
 * iso-config/building-config/grow_store<N>.json are what these functions return (tests/grow_store_test.ts compares
 * them): change them here. Pure.
 */
import { ASSEMBLE_VERSION, type BuildingGraph, type BuildingLayer, type BuildingRecipe, type BuildingTile, type GraphTile } from "../assemble/types.ts";
import type { Face, Phase } from "../types.ts";
import { kindsUpTo, STORE_KINDS, STORE_ROOFS, type StoreAge } from "./storeKinds.ts";

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

const NAMES: Record<StoreAge, { name: string; text: string; does: string }> = {
  1: { name: "Growing Depot", text: "Age 1: a depot the player grows: open stacks and stilt huts about a main alley, with benches and a flowered well.", does: "reserve" },
  2: { name: "Growing Granaries", text: "Age 2: granaries, some of them tall, the player grows about a main alley beside the open stacks of age 1, with a carriers’ relay, benches, lamps and a well.", does: "granary" },
  3: { name: "Growing Warehouses", text: "Age 3: timber halls, metal stores and great barns the player grows about a main alley, beside the storage of ages 1 and 2.", does: "timber" },
  4: { name: "Growing Emporium", text: "Age 4: salt stores, market halls and brick warehouses the player grows about a main alley, beside the storage of ages 1 to 3.", does: "market" },
};

/** The layers a storage of this age is built from, beside its ground. The first depot calls its open stacks `reserve`. */
const halls = (age: StoreAge): string[] => age === 1 ? ["reserve"] : kindsUpTo(age).flatMap((k) => STORE_KINDS[k].looks);
const things = (age: StoreAge): string[] => age === 1 ? ["bench", "well"] : ["bench", "well", "lamp"];
/** The parts that have shapes and a marker (blocks.ts). */
const blocks = (age: StoreAge): string[] => [...halls(age), ...(age === 1 ? [] : ["relay"])];
const gears = (age: StoreAge): number[] => [3, 4].filter((a) => a <= age);
/** The halls three or four tiles deep of this age: their roof goes on over the tiles inside, in a layer of its own. */
const deepOf = (layer: string): number => Object.values(STORE_KINDS).find((k) => k.looks.includes(layer))?.deep ?? 0;
const tops = (age: StoreAge): string[] => halls(age).filter((l) => deepOf(l) > 2 && STORE_ROOFS[l].roof === l);
/** What stands about the halls, one tile each: goods by kind of hall, sheds that lean on a wall, trees, covered links. */
const goods = (age: StoreAge): string[] => [`goods${Math.min(age, 2)}`, ...(age === 2 ? ["goods1"] : age > 2 ? ["goods1", ...halls(age).filter((l) => deepOf(l) > 2 && l !== "archive" && l !== "wareLow").map((l) => `goods${cap(l)}`)] : [])];
const about = (age: StoreAge): string[] => [...goods(age), ...gears(age).flatMap((a) => [`gear${a}`, `lean${a}`]), "tree"];
/** The ground: a tile for each way its sides are open to the grass, in the paving of each age (dense.ts chooses them). */
const WAYS: [string, string, string, string, string, string][] = [
  // name, sides N to W, piece of the kit
  ["In", "eq", "eq", "eq", "eq", "inside"], ["Side", "eq", "eq", "eq", "out", "junction"], ["Turn", "eq", "eq", "out", "out", "turn"], ["Line", "eq", "out", "eq", "out", "path"], ["End", "outD", "out", "eq", "out", "entrance"], ["Lone", "out", "out", "out", "out", "single"],
];
const ways = (age: StoreAge): number[] => [1, 2, 3, 4].filter((a) => a <= age);
const wayKit = (a: number): string => `${a < 3 ? "store" : "warehouse"}${a}_way`;
/** Does look `v` of a thing one tile wide reach the second level? (Its kit has a slice for it.) */
const tall = (kit: string, v: number): boolean => /(_base|_lamp|(store2|warehouse\d)_well)$/.test(kit) || (kit.endsWith("_gear") && v === 1);
/** What may stand in the middle of the ground: drawn with the ground under it there (tile `<Name>On`). */
const onGround = (age: StoreAge): string[] => [...things(age), ...goods(age), ...gears(age).map((a) => `gear${a}`)];
const nameOf = (l: string): string => /^(bench|well|lamp)$/.test(l) ? `${cap(l)}Single` : cap(l);
/** The paving of the storages built before `WAYS`, as they are saved: by age, all but the building's. */
const paths = (age: StoreAge): number[] => [1, 2, 3, 4].filter((a) => a < age);


const phases = (target: string): Phase[] => [
  { kind: "grow", count: 0, target, bias: "reach", targetFirst: true },
  { kind: "close", maxSteps: 750, select: "nearestToNull", margin: 3, repairs: 50, repairRadius: 4 },
];

function tile(name: string, layer: string, face: Face, weight: number, frieze = true): GraphTile {
  return { name, layer, face, weight, allowMove: true, isFrise: frieze, functions: [{ func: "lvlAvgSquare", size: 5 }, { func: "lvlAvgSquare", size: 7 }] };
}
const around = (label: string): Face => [label, label, label, label];

/** The shapes of a part, and its marker: a door in a corner; in a long wall too for the halls three or four tiles deep. */
function shapesOf(layer: string): GraphTile[] {
  const l = (type: string, own = layer) => `${own}_${type}`, name = cap(layer), sign = `${layer}Sign`;
  const deep = Object.values(STORE_KINDS).some((k) => k.deep > 2 && k.looks.includes(layer));
  return [
    tile(`${name}Single`, layer, around(l("out")), 0),
    tile(`${name}Corner`, layer, [l("out"), l("out"), l("r"), l("l")], 50),
    tile(`${name}Wall`, layer, [l("eq"), l("l"), l("out"), l("r")], 100),
    tile(`${name}CornerInner`, layer, [l("eq"), l("eq"), l("l"), l("r")], 50),
    tile(`${name}In`, layer, around(l("eq")), 60),
    deep
      ? tile(`${name}SignDoor`, sign, [l("eq", sign), l("l", sign), l("outD", sign), l("r", sign)], 0)
      : tile(`${name}SignCorner`, sign, [l("out", sign), l("out", sign), l("r", sign), l("l", sign)], 0),
  ];
}

/** The top of a roof: over a hall four tiles deep two tiles wide, a house without walls; over one of three a line that turns and forks. */
function topOf(layer: string): GraphTile[] {
  const own = `${layer}Top`, name = cap(own), l = (type: string) => `${own}_${type}`;
  if (deepOf(layer) === 4) return shapesOf(own).filter((t) => t.layer === own && !/(Single|In)$/.test(t.name!));
  return ([["End", "outD", "out", "eq", "out"], ["Line", "eq", "out", "eq", "out"], ["Turn", "eq", "eq", "out", "out"], ["Fork", "eq", "eq", "eq", "out"], ["Cross", "eq", "eq", "eq", "eq"], ["Single", "out", "out", "out", "out"]])
    .map(([what, ...sides]) => tile(`${name}${what}`, own, sides.map(l) as Face, 0));
}

const COLORS: Record<string, string> = {
  "0": "#808080", X: "#5c6b7a", FP: "#d8b97f", H: "#b1ce3b", booth: "#b1ce3b", path: "#a8905c", bench: "#8a6a50", well: "#4f8ad0", lamp: "#f2d15a", relay: "#6f9fc9",
  stock: "#b98a52", reserve: "#c9a06a", granary: "#d9b05a", loft: "#b0703c", timber: "#b5623c", carts: "#c47a4a", strong: "#8f949a", barn: "#6d5a48",
  link3: "#8f6b45", link4: "#a59478", lean3: "#a08258", lean4: "#8da79a", tree: "#6f9a4a", wareLow: "#b4604f",
  market: "#7fb0a0", archive: "#a9c2b4", salt: "#d5d0c4", ware: "#a5483a", gear3: "#7d6a55", gear4: "#5f7d8a",
};

/** The graph of the storage of this age. */
export function storeGraph(age: StoreAge): BuildingGraph {
  const parts = blocks(age), single = [...things(age), ...about(age)], links = gears(age).map((a) => `link${a}`);
  const listFaceKey: GraphTile[] = [
    ...([["X1", ["X", null, null, null], 4], ["X2", ["X", "X", null, null], 4], ["X2opp", ["X", null, "X", null], 4], ["X3", ["X", "X", "X", null], 4], ["X4", around("X"), 1]] as [string, Face, number][])
      .map(([name, face, weight]) => tile(name, "X", face, weight, false)),
    tile("YardIn", "FP", around("FP_in"), 0),
    tile("YardCorner", "FP", ["FP_out", "FP_out", "FP_r", "FP_l"], 100),
    tile("YardWall", "FP", ["FP_in", "FP_l", "FP_out", "FP_r"], 100),
    tile("YardCornerInner", "FP", ["FP_in", "FP_in", "FP_l", "FP_r"], 100),
    tile("PathIn", "path", around("path"), 0),
    ...paths(age).map((a) => tile(`Path${a}`, "path", around("path"), 0)),
    { ...tile("Prop", "0", around("0_all"), 100), empty: true },
    ...ways(age).flatMap((a) => WAYS.map(([name, ...sides]) => tile(`Way${a}${name}`, "path", sides.slice(0, 4).map((s) => `path_${s}`) as Face, 0))),
    // the first tile of the way in: its turn is read, one of the above is drawn on it
    tile("Entry", "path", around("path"), 0),
    ...single.map((l) => tile(things(age).includes(l) ? `${cap(l)}Single` : cap(l), l, around(`${l}_out`), 0)),
    ...onGround(age).map((l) => tile(`${nameOf(l)}On`, l, around(`${l}_out`), 0)),
    // the booth of the start, once there is ground all round it
    tile("HouseStartOn", "booth", around("booth_out"), 0),
    ...parts.flatMap(shapesOf),
    ...tops(age).flatMap(topOf),
    ...links.map((l) => tile(cap(l), l, [`${l}_eq`, `${l}_out`, `${l}_eq`, `${l}_out`], 0)),
  ];
  const startTileOptions = [tile("HouseStart", "H", ["H_outD", "H_out", "H_out", "H_out"], 1)];
  const labels = [...new Set([...startTileOptions, ...listFaceKey].flatMap((t) => t.face).filter((f) => f !== null))];
  const faceLinks: [string, string][] = [
    ["X", "X"], ["FP_r", "FP_l"], ["FP_in", "FP_in"], ["FP_in", "0_all"], ["0_all", "0_all"], ["X", "FP_out"], ["X", "FP_in"], ["X", "0_all"],
    ["X", "H_outD"], ["X", "H_out"], ["FP_in", "H_outD"], ["0_all", "H_outD"], ["FP_out", "0_all"], ["FP_in", "H_out"], ["0_all", "H_out"], ["path", "path"], ["path_eq", "path_eq"], ["X", "path_out"], ["X", "path_outD"], ["X", "booth_out"],
    ...[...single, ...parts].flatMap((l): [string, string][] => [["FP_in", `${l}_out`], ["0_all", `${l}_out`], ["H_out", `${l}_out`], ["X", `${l}_out`]]),
    ...parts.flatMap((l) => [l, `${l}Sign`]).flatMap((l): [string, string][] => [[`${l}_r`, `${l}_l`], [`${l}_eq`, `${l}_eq`]]),
    ...[...tops(age).map((l) => `${l}Top`), ...links].flatMap((l): [string, string][] => [[`${l}_eq`, `${l}_eq`], ["X", `${l}_out`], ["X", `${l}_outD`], [`${l}_r`, `${l}_l`]]).filter((ls) => ls.every((l) => l === "X" || labels.includes(l))),
    ...parts.flatMap((l) => [`${l}Sign_out`, `${l}Sign_outD`]).filter((f) => labels.includes(f)).map((f): [string, string] => ["X", f]),
  ];
  const layers = [...new Set([...startTileOptions, ...listFaceKey].map((t) => t.layer!))];
  return {
    version: ASSEMBLE_VERSION, name: NAMES[age].name, description: NAMES[age].text,
    layerColor: Object.fromEntries(layers.map((l) => [l, COLORS[l] ?? COLORS[l.replace(/Sign|Top/, "")] ?? "#a08a60"])),
    edgeColor: { out: "#d9534f", r: "#4a90d9", l: "#e0a030", in: "#3fa34d", outD: "#a64ca6", all: "#3baece", eq: "#ce453b" },
    edgeFactor: Object.fromEntries(labels.map((l) => [l, l === "X" ? 0 : 1])),
    phases: phases(NAMES[age].does), startTileOptions, listFaceKey, faceLinks, retryUnresolved: 3, blockUnits: 2, blockGap: 0,
  };
}

/** The kits of the ground, the booth and the things of a storage: those of its age, else of the age before. */
const OWN: Record<StoreAge, Record<string, string>> = {
  1: { yard: "store1_yard", base: "store1_base", path: "store1_path", bench: "store1_bench", well: "store1_well" },
  2: { yard: "store2_yard", base: "store2_base", path: "store2_path", bench: "store2_bench", well: "store2_well", lamp: "store2_lamp", relay: "store2_relay" },
  3: { yard: "warehouse3_yard", base: "warehouse3_base", path: "warehouse3_path", bench: "warehouse3_bench", well: "warehouse3_well", lamp: "warehouse3_lamp", relay: "warehouse3_relay" },
  4: { yard: "warehouse4_yard", base: "warehouse4_base", path: "warehouse4_path", bench: "warehouse4_bench", well: "warehouse4_well", lamp: "warehouse4_lamp", relay: "warehouse4_relay" },
};
/** The kit of a hall; `sign`: of its marker (the halls of ages 3 and 4 have a door in the same kit). */
function hallKit(layer: string, sign: boolean): string {
  const kind = Object.values(STORE_KINDS).find((k) => k.looks.includes(layer))!;
  if (kind.age > 2) return `warehouse${kind.age}_${layer.toLowerCase()}`;
  return `${layer === "stock" ? "store1_reserve" : `store2_${layer}`}${sign ? "_sign" : ""}`;
}

/** The building of the storage of this age: which kit draws each layer. */
export function storeRecipe(age: StoreAge): BuildingRecipe {
  const own = OWN[age], layers: Record<string, BuildingLayer> = {}, tiles: Record<string, BuildingTile> = {};
  const wear = (layer: string, kit: string) => layers[layer] = { kit3d: { kit } };
  for (const [layer, part] of [["0", "yard"], ["H", "base"], ["FP", "yard"], ["path", "path"]]) wear(layer, own[part]);
  for (const l of things(age)) wear(l, own[l]);
  for (const l of halls(age)) wear(l, age === 1 ? "store1_reserve" : hallKit(l, false)), wear(`${l}Sign`, age === 1 ? "store1_reserve_sign" : hallKit(l, true));
  if (own.relay) wear("relay", own.relay), wear("relaySign", `${own.relay}_sign`);
  for (const a of gears(age)) for (const l of ["gear", "lean", "link"]) wear(`${l}${a}`, `warehouse${a}_${l}`);
  for (const l of tops(age)) wear(`${l}Top`, `${hallKit(l, false)}_top`);
  wear("booth", own.base);
  wear("tree", `warehouse${Math.max(3, age)}_tree`);
  for (const l of goods(age)) wear(l, /\d$/.test(l) ? `store${l.slice(-1)}_pile` : `${hallKit(l[5].toLowerCase() + l.slice(6), false)}_goods`);
  /** The pictures of a kit's pieces, by weight. */
  const draw = (kit: string, pieces: [string, number][]) => ({ variants: pieces.map(([p, weight]) => ({ weight, assets: [{ key: `3d-${kit}_${p}_0`, keyR: 0, h: 0 }] })) });
  tiles.YardIn = { draw: draw(own.yard, age < 3 ? [["inside_0", 4], ["inside_1", 1], ["inside_2", 4]] : [["inside_0", 6], ["inside_1", 2], ["inside_2", 1]]) };
  tiles.Prop = { draw: draw(own.yard, [["inside_0", 1], ["inside_2", 1]]) };
  tiles.PathIn = { draw: draw(own.path, [["inside_0", 1], ["inside_1", 1]]) };
  tiles.Entry = tiles.PathIn;
  for (const a of ways(age)) for (const [name, , , , , piece] of WAYS) tiles[`Way${a}${name}`] = { draw: draw(wayKit(a), [0, 1, 2].map((v) => [`${piece}_${v}`, 1])), look3d: { kit: wayKit(a) } };
  for (const a of paths(age)) tiles[`Path${a}`] = { draw: draw(OWN[a as StoreAge].path, [["inside_0", 1], ["inside_1", 1]]), look3d: { kit: OWN[a as StoreAge].path } };
  for (const l of goods(age)) if (/\d$/.test(l)) tiles[cap(l)] = { draw: draw(`store${l.slice(-1)}_pile`, [0, 1, 2].map((v) => [`single_${v}`, 1])) };
  /** The looks of a thing one tile wide, all their slices. */
  const looks = (kit: string, pieces = ["single"]) => pieces.flatMap((p) => [0, 1, 2].map((v) => ({ weight: 1, assets: (tall(kit, v) ? [0, 1] : [0]).map((h) => ({ key: `3d-${kit}_${p}_${v}_${h}`, keyR: 0, h })) })));
  for (const l of things(age)) tiles[`${cap(l)}Single`] = { draw: { variants: looks(own[l], ["single", "single-door"]) } };
  for (const l of ["booth", ...onGround(age)]) {
    const one = tiles[nameOf(l)]?.draw?.variants ?? looks((layers[l] as { kit3d: { kit: string } }).kit3d.kit);
    tiles[l === "booth" ? "HouseStartOn" : `${nameOf(l)}On`] = { draw: { variants: one.map((v, i) => ({ ...v, assets: [...draw(wayKit(age), [[`inside_${i % 3}`, 1]]).variants[0].assets, ...v.assets] })) } };
  }
  return {
    version: ASSEMBLE_VERSION, name: NAMES[age].name, description: NAMES[age].text, graph: `grow_store${age}`, layers, tiles,
    growth: { phases: phases(NAMES[age].does), sizes: [{ name: "small", grow: 1 }] }, seed3d: 1,
  };
}
