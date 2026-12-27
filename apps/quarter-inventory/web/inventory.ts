/**
 * What the inventory shows, computed from the game rules and the building configs: the quarters, their blocks (each
 * once), the shapes and tiles of the cut ones and the others seen from their four turns. Nothing here names a block: a kind added to the code shows up by itself.
 * No DOM: the pictures are made by main.ts from these layouts.
 */
import { tileLayer } from "@iso-engine/generator/building/config/model.ts";
import { drawBlocks, shapesOf, SIGN } from "@iso-engine/generator/building/grow/blocks.ts";
import { type BodyTile, type Core, lineFits, shapeBodies } from "@iso-engine/generator/building/grow/bodies.ts";
import { grow } from "@iso-engine/generator/building/grow/grow.ts";
import { layoutOf } from "@iso-engine/generator/building/grow/layout.ts";
import { CORE_SIZES, coreOf, HALL_DOORS, HALL_PARTS, type SiteKind } from "@iso-engine/generator/building/grow/researchKinds.ts";
import { cap, key, spot } from "@iso-engine/generator/building/grow/researchTiles.ts";
import { familyOf } from "@iso-engine/generator/building/grow/siteFamilies.ts";
import { STORE_KINDS } from "@iso-engine/generator/building/grow/storeKinds.ts";
import { isCourtTarget } from "@iso-engine/game/growTypes.ts";
import type { GrowCell, GrowKind } from "@iso-engine/game/growTypes.ts";
import type { BuildDef, Rules } from "@iso-engine/game/types.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { kindCells } from "../../../libs/web/gameUi/growPictures.ts";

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

/**
 * The sorts, by what one sees and what it is for: a block is in one only. `about`: the line that says it. The order of
 * the groups is the order of the page. A sort with no block is not shown.
 */
export const SORTS = {
  trade: { name: "Métier de récolte", about: "Bâtiment à toit d’un métier de cueillette, de chasse ou de ferme" },
  body: { name: "Forme découpée", about: "Bâtiment de 3 de large : droit, en L, en T, en U" },
  grow: { name: "Case par case", about: "Bâtiment qui s’agrandit morceau par morceau" },
  passage: { name: "Passage", about: "On passe dessous : porche ou galerie couverte" },
  lean: { name: "Bloc adossé", about: "Posé contre le mur d’un bâtiment" },
  head: { name: "Bout d’aile", about: "Termine l’aile d’un bâtiment" },
  alone: { name: "Bloc isolé", about: "Bâtiment seul, d’une taille fixe" },
  thing: { name: "Décor", about: "Jardin, petit objet ou abri que l’on pose dehors" },
  garden: { name: "Champ et plantation", about: "Ce qui pousse : blé et arbres" },
  yard: { name: "Travail en plein air", about: "Sans toit : foyer, pierres, relais" },
  court: { name: "Place et cour", about: "Le sol aménagé au cœur du quartier" },
} as const;
export type Sort = keyof typeof SORTS;

export const GROUPS: readonly { id: string; name: string; sorts: readonly Sort[] }[] = [
  { id: "batiments", name: "Bâtiments", sorts: ["trade", "body", "grow", "passage", "lean", "head", "alone"] },
  { id: "dehors", name: "Dehors", sorts: ["thing", "garden", "yard", "court"] },
];

/** Names of sorts an address saved before may still hold. */
export const OLD_SORTS: Readonly<Record<string, readonly Sort[]>> = {
  side: ["passage"],
  hall: ["grow"],
  ground: ["grow", "garden", "yard"],
  single: ["thing", "garden"],
};

/** "<type>.<target>": the few blocks whose data does not tell what one sees. */
const BY_HAND: Readonly<Record<string, Sort>> = {
  "home.play6": "thing", // a playground: tall, but open air
  "craft.hearth1": "yard", // the age 1 trades as a 2 × 2 block: still open air, no roof
  "craft.slab1": "yard",
  "craft.school1": "yard",
  "research.stars": "yard", // a ring of stones under the sky
  "store.relay": "yard", // the porters' halt: open ground, one shelter
};

/** The blocks no order of the rules asks for, so the rules have no name for them. */
const UNORDERED: Readonly<Record<string, string>> = { "farm.sower": "semeur", "farm.posy": "massif de fleurs" };

/** A kind of a family, from how it is laid; a fixed block with no bed nor trade that is an object, or low, is not a building. */
function sortOfKind(k: SiteKind & { beds?: number; work?: string }, body: { passage?: unknown } | undefined, court: boolean, lands: boolean): Sort {
  if (court) return "court";
  if (k.how === "field") return "garden";
  if (k.head) return "head";
  if (body?.passage || k.between || k.how === "side") return "passage";
  if (body) return "body";
  if (k.how === "lean" || k.how === "thing") return k.how;
  // `lands`: a quarter of gathering or farm, whose trades have no bench of the crafts
  if (lands && k.gives === "work") return "trade";
  if (!k.beds && !k.work) {
    const low = k.tall <= 1.5;
    if (k.gives === "thing" || low && (k.gives === "seats" || k.gives === "garden")) return "thing";
  }
  return "alone";
}

/** A target laid tile by tile: its rooms and floors and the stores are buildings, a tile or two is a thing. */
function sortOfLaid(target: string, name: string, tiles: number, height: number, gives: readonly Gift[]): Sort {
  if (/^jardin/i.test(name)) return "thing";
  if (target === "FP") return "court";
  if (/^H\d?$/.test(target) || STORE_KINDS[target]) return "grow";
  if (tiles <= 2) return "thing";
  if (height >= 3) return "grow";
  return gives.some((g) => g.what === "grove") ? "garden" : "yard";
}

/** One thing a block gives: what (its icon), how many if it counts, and the words that say it. */
export interface Gift {
  what: "beds" | "room" | "hands" | "porters" | "work" | "grove" | "seats" | "garden" | "study" | "link" | "decor";
  n?: number;
  text: string;
}

export interface Block {
  target: string;
  name: string;
  sort: Sort;
  size: string;
  /** Levels it stands. */
  height: number | null;
  /** The age it was made for; lower than the quarter's: taken from an earlier age. */
  age: number;
  gives: Gift[];
  /** Names of its tiles in the config. */
  tiles: string[];
}

const WORDS: Record<string, [Gift["what"], string]> = {
  seats: ["seats", "places assises"],
  garden: ["garden", "jardin"],
  thing: ["decor", "décor"],
  place: ["work", "place de travail"],
  work: ["work", "travail"],
  archive: ["room", "archives"],
  study: ["study", "étude"],
  link: ["link", "passage couvert"],
};

function giftsOf(k: GrowKind | undefined, kind: (SiteKind & { beds?: number }) | undefined): Gift[] {
  const g = k?.gives ?? {}, out: Gift[] = [];
  const add = (what: Gift["what"], n: number, one: string, many = one) => out.push({ what, n, text: `${n} ${n > 1 ? many : one}` });
  const beds = g.beds ?? (k ? undefined : kind?.beds);
  if (beds) add("beds", beds, "lit", "lits");
  if (g.capacity) add("room", g.capacity, "pièce rangée", "pièces rangées");
  if (g.hands) add("hands", g.hands, "place d’atelier", "places d’atelier");
  if (g.work?.porters) add("porters", g.work.porters, "porteur", "porteurs");
  else if (g.work) out.push({ what: "work", text: "travail" });
  if (g.grove) out.push({ what: "grove", text: "plantation" });
  if (k?.seats?.n) add("seats", k.seats.n, "place assise", "places assises");
  if (out.length) return out;
  const plain = kind && kind.gives !== "beds" ? WORDS[kind.gives] ?? ["decor", kind.gives] : k ? WORDS.thing : null;
  return plain ? [{ what: plain[0], text: plain[1] }] : [];
}

const allTiles = (cfg: BuildingConfig) => [...new Map([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => [t.name!, t])).values()];
/** The tiles of one kind of a family: `<Kind>Lone0…`, `<Kind>A`, `<Kind>Single`. */
const familyTiles = (cfg: BuildingConfig, target: string) => {
  const re = new RegExp(`^${cap(target)}(Lone|End|Line|Turn|Fork|Head|[ABC]|Single)?\\d*$`);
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
  // a target of the rules that is no tile name stands for the kind it asks for
  const kindsBy = new Map(q.def.grows!.kinds.filter((k) => !k.way).map((k) => [site?.family.alias?.[k.target] ?? k.target, k]));
  // the name of a kind the quarter does not order: from its own type first, the latest age first
  const others = [...quarters].sort((a, b) => Number(b.type === q.type) - Number(a.type === q.type) || b.age - a.age);
  const nameOf = (target: string) => (kindsBy.get(target) ?? others.flatMap((o) => o.def.grows!.kinds).find((k) => k.target === target && !k.way))?.name;
  const out: Block[] = [];
  if (site) {
    const { family } = site, courts = new Set(Object.values(family.courts));
    for (const [target, k] of Object.entries(family.kinds)) {
      // the place that only names the family: no order asks for it, so no player ever sees it
      if (courts.has(target) && !kindsBy.has(target)) continue;
      const tiles = familyTiles(cfg, target);
      if (!tiles.length) continue;
      const body = family.bodies?.[target];
      const sort = BY_HAND[`${q.type}.${target}`] ?? sortOfKind(k, body, courts.has(target) || isCourtTarget(target), q.type === "harvest" || q.type === "farm");
      out.push({
        target,
        name: cap(nameOf(target) ?? UNORDERED[`${q.type}.${target}`] ?? target),
        sort,
        size: body && !k.head ? `${k.w} de large, longueur libre` : `${k.w} × ${k.d}`,
        height: k.tall,
        age: k.age,
        gives: giftsOf(kindsBy.get(target), k as SiteKind & { beds?: number }),
        tiles,
      });
    }
    // what stands in the middle of the start, as the game lays it
    const core = coreOf(site.age), { w, d } = CORE_SIZES[site.age], tiles = familyTiles(cfg, core);
    if (tiles.length) out.push({ target: core, name: "Cœur du quartier (départ)", sort: "court", size: `${w} × ${d}`, height: 1, age: site.age, gives: [], tiles });
    return out;
  }
  const earlier = quarters.filter((o) => o.type === q.type && o.age < q.age);
  const ordered = new Set(quarters.filter((o) => o.type === q.type).flatMap((o) => o.def.grows!.kinds.map((k) => k.target)));
  for (const target of laidTargets(cfg, q)) {
    // tiles of a config that no quarter of the type orders are no block a player can get (but the start and the court)
    if (!ordered.has(target) && !/^(FP|H\d?)$/.test(target)) continue;
    const tiles = layerTiles(cfg, layersOf(target));
    if (!tiles.length) continue;
    const store = STORE_KINDS[target];
    const first = Math.min(q.age, ...earlier.filter((o) => {
      const c = configs.get(o.config);
      return !!c && layerTiles(c, layersOf(target)).length > 0;
    }).map((o) => o.age));
    const height = store?.tall ?? levels(turnedLayout(cfg, q, { target }, 0));
    const gives = kindsBy.has(target) ? giftsOf(kindsBy.get(target), undefined) : [];
    const name = cap(kindsBy.get(target)?.name ?? (target === "H" ? "Cœur du quartier (départ)" : nameOf(target) ?? target));
    const sort = BY_HAND[`${q.type}.${target}`] ?? sortOfLaid(target, name, tiles.length, height ?? 0, gives);
    out.push({
      target,
      name,
      sort,
      size: store ? `${store.deep} × ${store.mod} par morceau` : tiles.length === 1 ? "1 × 1" : "case par case",
      height,
      age: Math.min(first, store?.age ?? first),
      gives,
      tiles,
    });
  }
  return out;
}

/** A block shown as an older quarter has it: the relay laid tile by tile has no one picture, that of age 2 is one scene. */
const SHOWN_FROM: Readonly<Record<string, string>> = { "store.relay": "grow_store2" };

/** A block once, whatever the number of configs that hold it: as the newest of them has it. */
export interface Entry extends Block {
  /** "<type>.<target>": its own address. */
  id: string;
  /** The newest quarter that holds it: its pictures are drawn from that config. */
  quarter: Quarter;
  /** Every quarter that holds it, the youngest first. */
  used: Quarter[];
  /** Every target it goes by in those quarters. */
  targets: string[];
  /** When another block shows the same name, age and type: what tells them apart. */
  twin?: string;
}

const layoutSign = (tiles: readonly LayoutTile[]) => JSON.stringify(tiles.map((t) => [t.x, t.y, ...t.items.map((i) => `${i.key}:${i.up}:${i.ox}:${i.oy}`)]).sort());

/**
 * Every block of every quarter, each once. Within a type, one target is one block, unless a later quarter gave it both
 * another name and another picture (the iron furnace, then the copper one). Two targets, of one type or two, are one block
 * when they have the same name, sort and picture.
 */
export function catalog(quarters: readonly Quarter[], configs: Configs): Entry[] {
  const found = new Map<string, { block: Block; quarter: Quarter }[]>();
  for (const q of [...quarters].sort((a, b) => a.age - b.age)) {
    for (const block of blocksOfQuarter(q, quarters, configs)) {
      const id = `${q.type}.${block.target}`;
      found.set(id, [...found.get(id) ?? [], { block, quarter: q }]);
    }
  }
  const sign = (e: { block: Block; quarter: Quarter }) => layoutSign(cardLayout(configs.get(e.quarter.config)!, e.quarter, e.block));
  const byType: Entry[] = [];
  for (const [id, list] of found) {
    const newest = list[list.length - 1], signs = new Map<string, typeof list>();
    for (const e of list) {
      const key = e.block.name === newest.block.name ? "" : sign(e) === sign(newest) ? "" : e.block.name;
      signs.set(key, [...signs.get(key) ?? [], e]);
    }
    for (const [key, same] of signs) {
      const last = same.find((e) => e.quarter.config === SHOWN_FROM[id]) ?? same[same.length - 1];
      byType.push({ ...last.block, age: Math.min(...same.map((e) => e.block.age)), id: key ? `${id}.${last.quarter.age}` : id, quarter: last.quarter, used: same.map((e) => e.quarter), targets: [last.block.target] });
    }
  }
  const same = new Map<string, Entry[]>();
  for (const e of byType) {
    const k = `${e.name}|${e.sort}`;
    same.set(k, [...same.get(k) ?? [], e]);
  }
  const out: Entry[] = [];
  for (const list of same.values()) {
    if (list.length === 1) {
      out.push(list[0]);
      continue;
    }
    const bySign = new Map<string, Entry[]>();
    for (const e of list) {
      const sign = layoutSign(cardLayout(configs.get(e.quarter.config)!, e.quarter, e));
      bySign.set(sign, [...bySign.get(sign) ?? [], e]);
    }
    for (const twins of bySign.values()) {
      const newest = twins.reduce((a, b) => b.quarter.age > a.quarter.age ? b : a);
      out.push({ ...newest, id: twins[0].id, age: Math.min(...twins.map((e) => e.age)), used: twins.flatMap((e) => e.used).sort((a, b) => a.age - b.age), targets: [...new Set(twins.flatMap((e) => e.targets))] });
    }
  }
  const shown = new Map<string, Entry[]>();
  for (const e of out) {
    const k = `${e.name}|${e.age}|${e.quarter.type}`;
    shown.set(k, [...shown.get(k) ?? [], e]);
  }
  for (const list of shown.values()) if (list.length > 1) for (const e of list) e.twin = formOf(e);
  const order = Object.keys(SORTS), types = Object.keys(TYPE_NAMES);
  return out.sort((a, b) => a.age - b.age || types.indexOf(a.quarter.type) - types.indexOf(b.quarter.type) || order.indexOf(a.sort) - order.indexOf(b.sort) || a.name.localeCompare(b.name, "fr"));
}

/** How a block is made and which quarters have it: "Bloc 2 × 2 · quartiers 4 à 6". */
function formOf(e: Entry): string {
  const ages = e.used.map((q) => q.age), from = Math.min(...ages), to = Math.max(...ages);
  const form = e.size !== "case par case" ? `Bloc ${e.size}` : e.sort === "grow" ? "Case par case" : "Terrain ouvert";
  return `${form} · ${from === to ? `quartier ${from}` : `quartiers ${from} à ${to}`}`;
}

/** Where the tiles of a block stand. `keep`: only these cells are its own (a block laid in a grown unit). */
interface Cells {
  names: readonly string[];
  cells: GrowCell[];
  keep?: Set<string>;
}

/** A block of a quarter laid tile by tile: one unit grown as in the game, else a rectangle drawn with its tiles. */
function laidCells(cfg: BuildingConfig, q: Quarter, target: string): Cells {
  if (target === "FP") return kindCells(cfg, target);
  const layers = layersOf(target), defs = new Map(allTiles(cfg).map((t) => [t.name!, t]));
  const mine = (name: string) => layers.has(tileLayer(defs.get(name)!));
  const store = STORE_KINDS[target], kind = q.def.grows!.kinds.find((k) => k.target === target && !k.way);
  if (store && kind) {
    const unit = { target, bias: kind.bias ?? "radial", targetFirst: kind.targetFirst ?? true, steps: kind.steps, group: kind.group };
    const a = grow(cfg, { config: q.config, seed: 3, units: [unit], blocked: [], reach: q.def.grows!.reach });
    if (a.ok) {
      const cells = [...new Map([...a.grown, ...a.closed].map((c) => [key(c[0], c[1]), c])).values()];
      const keep = new Set(cells.filter((c) => defs.has(a.names[c[2]]) && mine(a.names[c[2]])).map((c) => key(c[0], c[1])));
      if (keep.size) return { names: a.names, cells, keep };
    }
  }
  const own = allTiles(cfg).filter((t) => tileLayer(t) === target), lone = own.find((t) => t.name!.endsWith("Single"));
  const square = new Set<string>();
  const w = store?.deep ?? 3, d = store?.mod ?? 3;
  for (let x = 0; x < w; x++) for (let y = 0; y < d; y++) square.add(key(x, y));
  const signs = shapesOf(allTiles(cfg).filter((t) => tileLayer(t) === target + SIGN));
  const laid = own.length > 1 ? drawBlocks(square, shapesOf(own.filter((t) => t !== lone)), signs, new Set(), square) : [];
  const one = (lone ?? own[0])?.name;
  if (!laid.length) return { names: one ? [one] : [], cells: one ? [[0, 0, 0, 0, 0]] : [] };
  return { names: laid.map((t) => t.name), cells: laid.map((t, i): GrowCell => [t.x, t.y, i, t.turn, 0]) };
}

/** A quarter turn of a cell, as `shapeBodies` turns a module. */
const turned = (x: number, y: number, q: number): [number, number] => {
  for (let i = 0; i < q; i++) [x, y] = [-y, x];
  return [x, y];
};

/** A block that is not cut, as it stands after `turn` quarter turns. */
export function turnedLayout(cfg: BuildingConfig, q: Quarter, b: Pick<Block, "target">, turn: number): LayoutTile[] {
  const at = familyOf(cfg) ? kindCells(cfg, b.target) as Cells : laidCells(cfg, q, b.target);
  const cells = at.cells.map(([x, y, n, t, look]): GrowCell => [...turned(x, y, turn), n, (t + turn) % 4, look]);
  const tiles = layoutOf(cfg, at.names, cells);
  if (!at.keep) return tiles;
  const keep = new Set([...at.keep].map((k) => key(...turned(...spot(k), turn))));
  return tiles.filter((t) => keep.has(key(t.x, t.y)));
}

/** Is the block cut into shapes of any length (the config has bodies of it, that are not the end of a wing)? */
export function isCut(cfg: BuildingConfig, target: string): boolean {
  const body = familyOf(cfg)?.family.bodies?.[target];
  return !!body && !body.head;
}

/** The picture of a card: a cut shape straight and short (3 long, more for a way through), the others as they are. */
export function cardLayout(cfg: BuildingConfig, q: Quarter, b: Pick<Block, "target">): LayoutTile[] {
  if (isCut(cfg, b.target)) return bodyShape(cfg, b.target, shapesFor(cfg, b.target)[0])?.layout ?? [];
  return turnedLayout(cfg, q, b, 0);
}

/** One tile on its own. */
export const single = (cfg: BuildingConfig, name: string | undefined): LayoutTile[] => name ? layoutOf(cfg, [name], [[0, 0, 0, 0, 0]]) : [];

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

/** How many pictures of the game these blocks are cut from: the distinct sheets of their tiles. */
export function sheetsOf(entries: readonly Entry[], configs: Configs, groups: readonly { src?: string; images?: { label: string; src?: string }[] }[]): number {
  const src = new Map<string, string>();
  for (const g of groups) for (const i of g.images ?? []) src.set(i.label, i.src ?? g.src ?? "");
  const out = new Set<string>();
  for (const e of entries) {
    const names = new Set(e.tiles);
    for (const t of allTiles(configs.get(e.quarter.config)!)) {
      if (!names.has(t.name!)) continue;
      for (const a of (t.variants ?? []).flatMap((v) => v.assets)) {
        const label = (a.key ?? "").split("#")[0];
        const found = src.get(label) ?? src.get(label.replace(/_(NE|NW|SE|SW)$/, ""));
        if (found) out.add(found);
      }
    }
  }
  return out.size;
}
