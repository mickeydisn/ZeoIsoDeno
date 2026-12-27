/**
 * What the inventory shows, computed from the game rules and the building configs: the quarters, their blocks, and the
 * tiles and shapes a block is cut into. Nothing here names a block: a kind added to the code shows up by itself.
 * No DOM: the pictures are made by main.ts from these layouts.
 */
import { tileLayer } from "@iso-engine/generator/building/config/model.ts";
import { drawBlocks, shapesOf, SIGN } from "@iso-engine/generator/building/grow/blocks.ts";
import { type BodyTile, type Core, lineFits, shapeBodies } from "@iso-engine/generator/building/grow/bodies.ts";
import { grow } from "@iso-engine/generator/building/grow/grow.ts";
import { layoutOf } from "@iso-engine/generator/building/grow/layout.ts";
import { HALL_DOORS, HALL_PARTS, type SiteKind } from "@iso-engine/generator/building/grow/researchKinds.ts";
import { cap, key, spot } from "@iso-engine/generator/building/grow/researchTiles.ts";
import { familyOf } from "@iso-engine/generator/building/grow/siteFamilies.ts";
import { STORE_KINDS } from "@iso-engine/generator/building/grow/storeKinds.ts";
import type { GrowCell, GrowKind } from "@iso-engine/game/growTypes.ts";
import type { BuildDef, Rules } from "@iso-engine/game/types.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { kindLayout } from "../../../libs/web/gameUi/growPictures.ts";

export type Configs = ReadonlyMap<string, BuildingConfig>;

/** One growing building of the rules. `type`: the word of its config ("home"), `config`: the whole id. */
export interface Quarter {
  config: string;
  type: string;
  age: number;
  name: string;
  def: BuildDef;
}

/** Only the French words of the types; a type not named here shows with its own word. */
const TYPE_NAMES: Record<string, string> = { home: "Maisons", craft: "Ateliers", research: "Recherche", store: "Réserves", harvest: "Récolte", farm: "Fermes", house: "Maison à agrandir" };
export const typeName = (type: string): string => TYPE_NAMES[type] ?? cap(type);

export function quartersOf(rules: Rules): Quarter[] {
  return rules.builds.filter((b) => b.grows).map((def) => {
    const config = def.grows!.config;
    return { config, type: /^(?:grow_)?(.*?)\d*$/.exec(config)![1], age: def.age, name: def.name, def };
  }).sort((a, b) => a.age - b.age);
}

export const SORT_NAMES = {
  body: "Forme découpée",
  module: "Module 3x3",
  passage: "Passage",
  lean: "Bloc adossé",
  alone: "Bloc isolé",
  side: "Galerie",
  thing: "Décor",
  court: "Cour",
  hall: "Halle tuile par tuile",
  ground: "Surface tuile par tuile",
  single: "Tuile seule",
} as const;
export type Sort = keyof typeof SORT_NAMES;

export interface Block {
  target: string;
  name: string;
  sort: Sort;
  size: string;
  /** Levels it stands. */
  height: number | null;
  /** The age it was made for; lower than the quarter's: taken from an earlier age. */
  age: number;
  gives: string;
  /** Names of its tiles in the config. */
  tiles: string[];
}

const GIVES: Record<string, string> = { beds: "lits", garden: "jardin", seats: "places assises", thing: "décor", place: "place de travail", archive: "archives", study: "étude", link: "passage couvert" };

function givesText(k: GrowKind | undefined, kind: (SiteKind & { beds?: number }) | undefined): string {
  const g = k?.gives ?? {}, out: string[] = [];
  const beds = g.beds ?? (k ? undefined : kind?.beds);
  if (beds) out.push(`${beds} lit${beds > 1 ? "s" : ""}`);
  if (g.capacity) out.push(`range ${g.capacity} pièces`);
  if (g.hands) out.push(`${g.hands} place${g.hands > 1 ? "s" : ""} d’atelier`);
  if (g.work?.porters) out.push(`${g.work.porters} porteurs`);
  else if (g.work) out.push("travail");
  if (g.grove) out.push("plantation");
  if (k?.seats?.n) out.push(`${k.seats.n} place${k.seats.n > 1 ? "s assises" : " assise"}`);
  if (out.length) return out.join(", ");
  if (kind && kind.gives !== "beds") return GIVES[kind.gives] ?? kind.gives;
  return k ? "décor" : "—";
}

const allTiles = (cfg: BuildingConfig) => [...new Map([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => [t.name!, t])).values()];
/** The tiles of one kind of a family: `<Kind>Lone0…`, `<Kind>A`, `<Kind>Single`. */
const familyTiles = (cfg: BuildingConfig, target: string) => {
  const re = new RegExp(`^${cap(target)}(Lone|End|Line|Turn|Fork|[ABC]|Single)?\\d*$`);
  return allTiles(cfg).map((t) => t.name!).filter((n) => re.test(n));
};
/** The layers of one kind laid tile by tile: its looks, their roofs and signs; the court is the layer "FP". */
function layersOf(target: string): Set<string> {
  const looks = STORE_KINDS[target]?.looks ?? [target];
  return new Set(looks.flatMap((l) => [l, `${l}Top`, `${l}${SIGN}`]));
}
const layerTiles = (cfg: BuildingConfig, layers: ReadonlySet<string>) => allTiles(cfg).filter((t) => layers.has(tileLayer(t))).map((t) => t.name!);

/** The targets of a config laid tile by tile: what the rules order, and every layer with a lone tile (the start house…). */
function laidTargets(cfg: BuildingConfig, q: Quarter): string[] {
  const out = new Set(q.def.grows!.kinds.filter((k) => !k.way).map((k) => k.target));
  const looks = new Set(Object.values(STORE_KINDS).flatMap((k) => k.looks.slice(1)));
  for (const t of allTiles(cfg)) {
    const layer = tileLayer(t);
    if (t.name!.endsWith("Single") && !layer.endsWith(SIGN) && !layer.endsWith("Top") && !looks.has(layer)) out.add(layer);
  }
  return [...out];
}

/** Levels a layout stands: its highest picture. */
const levels = (tiles: readonly LayoutTile[]) => tiles.length ? Math.max(...tiles.flatMap((t) => t.items.map((i) => i.up))) + 1 : null;

/** Every block of one quarter. */
export function blocksOfQuarter(q: Quarter, quarters: readonly Quarter[], configs: Configs): Block[] {
  const cfg = configs.get(q.config);
  if (!cfg) return [];
  const site = familyOf(cfg);
  const kindsBy = new Map(q.def.grows!.kinds.filter((k) => !k.way).map((k) => [k.target, k]));
  const nameOf = (target: string) => (kindsBy.get(target) ?? quarters.flatMap((o) => o.def.grows!.kinds).find((k) => k.target === target && !k.way))?.name;
  const out: Block[] = [];
  if (site) {
    const { family } = site, courts = new Set(Object.values(family.courts));
    for (const [target, k] of Object.entries(family.kinds)) {
      const tiles = familyTiles(cfg, target);
      if (!tiles.length) continue;
      const body = !!family.bodies?.[target];
      const sort: Sort = body ? "body" : courts.has(target) ? "court" : k.between ? "passage" : k.how === "hall" ? "module" : k.how ?? "alone";
      out.push({
        target,
        name: nameOf(target) ?? target,
        sort,
        size: body ? `${k.w} de large, longueur libre` : `${k.w} × ${k.d}`,
        height: k.tall,
        age: k.age,
        gives: givesText(kindsBy.get(target), k as SiteKind & { beds?: number }),
        tiles,
      });
    }
    return out;
  }
  const earlier = quarters.filter((o) => o.type === q.type && o.age < q.age);
  for (const target of laidTargets(cfg, q)) {
    const tiles = layerTiles(cfg, layersOf(target));
    if (!tiles.length) continue;
    const store = STORE_KINDS[target];
    const age = store?.age ?? Math.min(q.age, ...earlier.filter((o) => {
      const c = configs.get(o.config);
      return !!c && layerTiles(c, layersOf(target)).length > 0;
    }).map((o) => o.age));
    const sort: Sort = target === "FP" ? "court" : store ? "hall" : tiles.length > 1 ? "ground" : "single";
    out.push({
      target,
      name: nameOf(target) ?? (target === "H" ? "Cœur du quartier (départ)" : target),
      sort,
      size: store ? `${store.deep} × ${store.mod} par morceau` : sort === "single" ? "1 × 1" : "case par case",
      height: store?.tall ?? levels(sampleLayout(cfg, q, target)),
      age,
      gives: kindsBy.has(target) ? givesText(kindsBy.get(target), undefined) : "—",
      tiles,
    });
  }
  return out;
}

/** A block of a quarter laid tile by tile: one unit grown as in the game, else a square drawn with its tiles. */
function sampleLayout(cfg: BuildingConfig, q: Quarter, target: string): LayoutTile[] {
  if (target === "FP") return kindLayout(cfg, target);
  const layers = layersOf(target), defs = new Map(allTiles(cfg).map((t) => [t.name!, t]));
  const mine = (name: string) => layers.has(tileLayer(defs.get(name)!));
  const store = STORE_KINDS[target], kind = q.def.grows!.kinds.find((k) => k.target === target && !k.way);
  if (store && kind) {
    const unit = { target, bias: kind.bias ?? "radial", targetFirst: kind.targetFirst ?? true, steps: kind.steps, group: kind.group };
    const a = grow(cfg, { config: q.config, seed: 3, units: [unit], blocked: [], reach: q.def.grows!.reach });
    if (a.ok) {
      const at = new Set([...a.grown, ...a.closed].filter((c) => defs.has(a.names[c[2]]) && mine(a.names[c[2]])).map((c) => key(c[0], c[1])));
      const tiles = layoutOf(cfg, a.names, a.grown, a.closed).filter((t) => at.has(key(t.x, t.y)));
      if (tiles.length) return tiles;
    }
  }
  const own = allTiles(cfg).filter((t) => tileLayer(t) === target), lone = own.find((t) => t.name!.endsWith("Single"));
  const cells = new Set<string>();
  const w = store?.deep ?? 3, d = store?.mod ?? 3;
  for (let x = 0; x < w; x++) for (let y = 0; y < d; y++) cells.add(key(x, y));
  const signs = shapesOf(allTiles(cfg).filter((t) => tileLayer(t) === target + SIGN));
  const laid = own.length > 1 ? drawBlocks(cells, shapesOf(own.filter((t) => t !== lone)), signs, new Set(), cells) : [];
  if (!laid.length) return single(cfg, (lone ?? own[0])?.name);
  return layoutOf(cfg, laid.map((t) => t.name), laid.map((t, i): GrowCell => [t.x, t.y, i, t.turn, 0]));
}

/** One tile on its own. */
export const single = (cfg: BuildingConfig, name: string | undefined): LayoutTile[] => name ? layoutOf(cfg, [name], [[0, 0, 0, 0, 0]]) : [];

/** The main picture of a block. */
export function blockLayout(cfg: BuildingConfig, q: Quarter, b: Block): LayoutTile[] {
  if (b.sort === "body") return bodyShape(cfg, b.target, shapesFor(cfg, b.target)[0])?.layout ?? [];
  if (!familyOf(cfg)) return sampleLayout(cfg, q, b.target);
  return kindLayout(cfg, b.target);
}

/* ---------------------------------------------------------------- the cut */

export const ROLES = {
  wall: { name: "mur", color: "rgba(70,140,255,.55)" },
  door: { name: "porte", color: "rgba(235,50,40,.65)" },
  corner: { name: "coin", color: "rgba(250,200,30,.6)" },
  notch: { name: "coin rentrant", color: "rgba(220,60,220,.6)" },
  gable: { name: "pignon", color: "rgba(60,190,80,.6)" },
  middle: { name: "rangée du milieu (faîte)", color: "rgba(150,150,150,.55)" },
  passage: { name: "passage", color: "rgba(255,130,20,.65)" },
  inside: { name: "intérieur", color: "rgba(150,150,150,.55)" },
  end: { name: "bout", color: "rgba(60,190,80,.6)" },
  lone: { name: "seule", color: "rgba(0,190,200,.55)" },
  roof: { name: "toit", color: "rgba(160,110,60,.6)" },
  sign: { name: "enseigne", color: "rgba(235,50,40,.65)" },
} as const;
export type Role = keyof typeof ROLES;

export const PART_NAMES: Record<string, string> = { Lone: "seul", End: "bout", Line: "ligne", Turn: "angle", Fork: "T" };

/**
 * What tile `index` (row * 3 + column, at turn 0) of a part of a hall is: from the sides the part goes on by and the
 * side of its door. `way`: the middle row of a body that is a way through.
 */
export function hallRole(part: string, index: number, way = false): Role {
  const col = index % 3, row = Math.floor(index / 3), open = HALL_PARTS[part];
  if (way && part === "Line" && row === 1) return "passage";
  // the middle tile of each side: N, E, S, W
  if (index === [1, 5, 7, 3][HALL_DOORS[part]]) return "door";
  const at = [row === 0, col === 2, row === 2, col === 0];
  const out = [0, 1, 2, 3].filter((s) => at[s] && !open.includes(s));
  // an outer tile of the square, between two arms: the walls turn inward there
  if (!out.length && [0, 1, 2, 3].some((s) => at[s] && at[(s + 1) % 4])) return "notch";
  if (part === "End" && out.includes(0)) return "gable";
  return out.length > 1 ? "corner" : out.length ? "wall" : "middle";
}

/** A shape of a body: its centre line. `n` cells long for the straight ones. */
export interface Shape {
  id: string;
  name: string;
  line: [number, number][];
}
const straight = (n: number): Shape => ({ id: `I${n}`, name: `Droit, ${n} de long`, line: Array.from({ length: n }, (_, i): [number, number] => [i, 0]) });
export const SHAPES: readonly Shape[] = [
  straight(3),
  straight(4),
  straight(5),
  straight(7),
  { id: "L", name: "En L", line: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]] },
  { id: "T", name: "En T", line: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [2, 1], [2, 2]] },
  { id: "U", name: "En U", line: [[0, 2], [0, 1], [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [5, 1], [5, 2]] },
];

/** The centre line of a shape for one kind; a way through runs across the middle of a straight one. */
export function lineOf(cfg: BuildingConfig, target: string, shape: Shape): Map<string, Core> {
  const way = !!familyOf(cfg)?.family.bodies?.[target]?.passage && shape.id.startsWith("I");
  const mid = Math.floor(shape.line.length / 2);
  return new Map(shape.line.map(([x, y], i) => [key(x, y), { kind: target, unit: 0, ...(way && i === mid ? { pass: true } : {}) }]));
}

/** The shapes the game may lay with a kind (`lineFits`); a way through only shows in those that have room for it. */
export function shapesFor(cfg: BuildingConfig, target: string): Shape[] {
  const passage = !!familyOf(cfg)?.family.bodies?.[target]?.passage;
  return SHAPES.filter((s) => {
    const line = lineOf(cfg, target, s);
    return (!passage || [...line.values()].some((c) => c.pass)) && lineFits(line, [...line.keys()]);
  });
}

export interface Cut {
  layout: LayoutTile[];
  /** Role of the tile at "x,y". */
  roles: Map<string, Role>;
  /** Tile names laid, with their role. */
  used: Map<string, { part: string; index: number; role: Role }>;
}

/** A shape as the game lays it (`shapeBodies`). Null: the config has not all of its tiles. */
export function bodyShape(cfg: BuildingConfig, target: string, shape: Shape | undefined): Cut | null {
  if (!shape) return null;
  const bodies = familyOf(cfg)?.family.bodies;
  if (!bodies?.[target]) return null;
  const line = lineOf(cfg, target, shape);
  const tiles: [string, BodyTile][] = [...shapeBodies(line, bodies).tiles];
  const have = new Set(allTiles(cfg).map((t) => t.name));
  if (tiles.some(([, t]) => !have.has(t.name))) return null;
  const roles = new Map<string, Role>(), used: Cut["used"] = new Map();
  for (const [k, t] of tiles) {
    const [, part, n] = /(Lone|End|Line|Turn|Fork)(\d+)$/.exec(t.name)!;
    // the rest of a unit with a way through is of the kind of its roof
    const role = hallRole(part, +n, !!bodies[target].passage && t.name.startsWith(cap(target)));
    roles.set(k, role);
    used.set(t.name, { part, index: +n, role });
  }
  const cells = tiles.map(([k, t], i): GrowCell => [...spot(k), i, t.turn, 0]);
  return { layout: layoutOf(cfg, tiles.map(([, t]) => t.name), cells), roles, used };
}

/** One part of a 3x3 module, assembled; null: no tile of it. */
export function moduleShape(cfg: BuildingConfig, target: string, part: string): Cut | null {
  const have = new Set(allTiles(cfg).map((t) => t.name));
  const names = Array.from({ length: 9 }, (_, i) => `${cap(target)}${part}${i}`).filter((n) => have.has(n));
  if (names.length < 9) return null;
  const roles = new Map<string, Role>(), used: Cut["used"] = new Map();
  const cells = names.map((n, i): GrowCell => {
    roles.set(key(i % 3, Math.floor(i / 3)), hallRole(part, i));
    used.set(n, { part, index: i, role: hallRole(part, i) });
    return [i % 3, Math.floor(i / 3), i, 0, 0];
  });
  return { layout: layoutOf(cfg, names, cells), roles, used };
}

/** The role of a tile laid tile by tile, from its name and its open sides at turn 0. */
export function laidRole(cfg: BuildingConfig, name: string): Role {
  const def = allTiles(cfg).find((t) => t.name === name)!;
  if (name.includes(SIGN)) return "sign";
  if (tileLayer(def).endsWith("Top")) return "roof";
  if (name.endsWith("Single")) return "lone";
  if (name.endsWith("Door")) return "door";
  const shape: string = shapesOf([def]).keys().next().value!;
  if (shape === "in") return "inside";
  if (shape.startsWith("notch")) return "notch";
  if (shape.length === 1) return "wall";
  if (shape.length === 2) return shape === "02" || shape === "13" ? "middle" : "corner";
  return shape.length === 3 ? "end" : "lone";
}

/** How many pictures of the game these blocks are cut from: the distinct sheets of their tiles. */
export function sheetsOf(cfg: BuildingConfig, blocks: readonly Block[], groups: readonly { src?: string; images?: { label: string; src?: string }[] }[]): number {
  const src = new Map<string, string>();
  for (const g of groups) for (const i of g.images ?? []) src.set(i.label, i.src ?? g.src ?? "");
  const names = new Set(blocks.flatMap((b) => b.tiles));
  const out = new Set<string>();
  for (const t of allTiles(cfg)) {
    if (!names.has(t.name!)) continue;
    for (const a of (t.variants ?? []).flatMap((v) => v.assets)) {
      const label = (a.key ?? "").split("#")[0];
      const found = src.get(label) ?? src.get(label.replace(/_(NE|NW|SE|SW)$/, ""));
      if (found) out.add(found);
    }
  }
  return out.size;
}
