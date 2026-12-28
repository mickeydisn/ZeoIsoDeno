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
import { shapeSlim, SLIM_PARTS, type SlimCell, slimExample, slimMates, type SlimPart } from "@iso-engine/generator/building/grow/slim.ts";
import { CORE_SIZES, coreOf, drawingsOf, HALL_DOORS, HALL_PARTS, type SiteKind } from "@iso-engine/generator/building/grow/researchKinds.ts";
import { cap, key, spot } from "@iso-engine/generator/building/grow/researchTiles.ts";
import { familyOf } from "@iso-engine/generator/building/grow/siteFamilies.ts";
import { isCourtTarget } from "@iso-engine/game/growTypes.ts";
import type { GrowCell, GrowKind } from "@iso-engine/game/growTypes.ts";
import type { BuildDef, Rules } from "@iso-engine/game/types.ts";
import { eraModel } from "@iso-engine/game/eraLook.ts";
import { footprintOf } from "@iso-engine/game/footprints.ts";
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
  /** The age of the research that opens each target: only for a type with one quarter for all the ages (camp, farm, mine). */
  opens?: ReadonlyMap<string, number>;
}

/** Only the French words of the types; a type not named here shows with its own word. */
const TYPE_NAMES: Record<string, string> = { home: "Maisons", craft: "Ateliers", research: "Recherche", store: "Réserves", harvest: "Récolte", farm: "Fermes", mine: "Mines", house: "Maison à agrandir", lone: "Bâtiments isolés" };
export const typeName = (type: string): string => TYPE_NAMES[type] ?? cap(type);

export function quartersOf(rules: Rules): Quarter[] {
  // a research with no age of its own opens with what it needs, and with the monument it waits for
  const research = new Map(rules.unlocks.map((u) => [u.id, u])), known = new Map<string, number>();
  const ageOf = (id: string | undefined): number => {
    const u = research.get(id ?? "");
    if (!u) return 0;
    if (!known.has(u.id)) {
      known.set(u.id, 0);
      const kinds = (b: BuildDef) => b.grows?.kinds.some((k) => k.target === u.stage?.build);
      const at = u.stage ? Math.min(...rules.builds.filter((b) => b.id === u.stage!.build || kinds(b)).map((b) => b.age)) : 0;
      known.set(u.id, u.age ?? Math.max(Number.isFinite(at) ? at : 0, ...(u.needs ?? []).map(ageOf)));
    }
    return known.get(u.id)!;
  };
  const quarters = rules.builds.filter((b) => b.grows).map((def): Quarter => {
    const config = def.grows!.config;
    return { config, type: /^(?:grow_)?(.*?)\d*$/.exec(config)![1], age: def.age, name: def.name, def };
  }).sort((a, b) => a.age - b.age);
  return quarters.map((q) => {
    if (quarters.some((o) => o !== q && o.type === q.type)) return q;
    const opens = new Map<string, number>();
    for (const k of q.def.grows!.kinds) opens.set(k.target, Math.min(opens.get(k.target) ?? 99, Math.max(q.age, ageOf(k.unlock))));
    return { ...q, opens };
  });
}

/**
 * The sorts, by how the town generator lays a block (growing quarters, generator/building/grow/): a block is in one
 * only. `about`: the line that says how. The order of the groups is the order of the page. A sort with no block is not shown.
 */
export const SORTS = {
  body: { name: "Forme découpée", about: "Posé case par case, 3 de large : droit, en L, en T, en U" },
  passage: { name: "Passage", about: "Posé au milieu d’une forme découpée : on passe dessous" },
  head: { name: "Bout d’aile", about: "Termine l’aile d’une forme découpée" },
  nook: { name: "Annexe d’angle", about: "Fait partie d’une forme découpée : son angle, sa croisée, ou un bloc contre ses murs" },
  slim: { name: "Forme découpée, 2 de large", about: "Un métier est un bout à deux coins et son extension ; la maison continue avec les métiers de même toit" },
  alone: { name: "Bloc isolé", about: "Taille fixe, une case libre tout autour" },
  grow: { name: "Case par case", about: "S’agrandit morceau par morceau" },
  gallery: { name: "Galerie de cour", about: "Couvre un côté de l’allée qui fait le tour de la cour" },
  path: { name: "Au bord d’un chemin", about: "Petit objet posé dans un creux, contre un chemin ou un mur" },
  lone: { name: "Bâtiment à placer", about: "Hors des quartiers : le joueur choisit sa place sur la carte" },
  thing: { name: "Décor isolé", about: "Décor bas de taille fixe, posé comme un bloc isolé" },
  garden: { name: "Champ en morceaux", about: "Plusieurs morceaux d’un coup, la plupart collés entre eux" },
  yard: { name: "Travail en plein air", about: "Sans toit, posé comme un bloc isolé" },
  court: { name: "Place et cour", about: "Le sol aménagé au cœur du quartier" },
} as const;
export type Sort = keyof typeof SORTS;

export const GROUPS: readonly { id: string; name: string; sorts: readonly Sort[] }[] = [
  { id: "batiments", name: "Bâtiments", sorts: ["body", "passage", "head", "nook", "slim", "alone", "grow", "gallery", "lone"] },
  { id: "dehors", name: "Dehors", sorts: ["path", "thing", "garden", "yard", "court"] },
];

/** Names of sorts an address saved before may still hold. */
export const OLD_SORTS: Readonly<Record<string, readonly Sort[]>> = {
  trade: ["slim"],
  stick: ["slim"],
  side: ["passage", "gallery"],
  hall: ["grow"],
  ground: ["grow", "garden", "yard"],
  single: ["path", "thing", "garden"],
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
const UNORDERED: Readonly<Record<string, string>> = { "farm.sower": "semeur", "farm.posy": "massif de fleurs", "store.bay6": "halle de fret",
  // the other drawings of a block of age 7
  "home.pod7": "Tour claire, la nacelle", "store.port7": "Hangar, la porte du port", "store.robotbay7": "Base des robots, au hangar", "store.robottank7": "Base des robots, aux sphères", "research.arch7": "Salle des ingénieurs, l’arche",
};

/**
 * A kind of a family, from how it is laid (`SiteKind`); a fixed block with no bed
 * nor work that is an object, or low, is not a building.
 */
function sortOfKind(k: SiteKind & { beds?: number; work?: string }, court: boolean): Sort {
  if (court) return "court";
  if (k.how === "field") return "garden";
  if (k.head) return "head";
  if (k.tower) return "nook";
  if (k.between) return "passage";
  if (k.how === "side") return "gallery";
  if (k.how === "hall") return "body";
  if (k.how === "slim") return "slim";
  if (k.how === "lean") return "nook";
  if (k.how === "thing") return "path";
  if (!k.beds && !k.work) {
    const low = k.tall <= 1.5;
    if (k.gives === "thing" || low && (k.gives === "seats" || k.gives === "garden")) return "thing";
  }
  return "alone";
}

/** A target laid tile by tile: its rooms and floors and the stores are buildings, a tile or two is a thing. */
function sortOfLaid(target: string, name: string, tiles: number, height: number, gives: readonly Gift[]): Sort {
  if (/^jardin/i.test(name)) return "path";
  if (target === "FP") return "court";
  if (/^H\d?$/.test(target)) return "grow";
  // a tile or two, beside a way
  if (tiles <= 2) return "path";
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
  /** What it is for in a quarter where some blocks work the land and others help them. */
  part?: string;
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

const BONUS_ON: Record<string, string> = { speed: "vitesse", yield: "production", carry: "charge des porteurs", capacity: "capacité", food: "nourriture", walk: "marche", work: "travail", research: "recherche", harvest: "récolte", workshops: "ateliers" };
/** In the camp, the mines and the farm: does the block take from the land, or help those that do? */
function partOf(k: GrowKind | undefined, land: boolean): string | undefined {
  if (!k || !land) return;
  if (k.role === "bonus" || k.role === "key") return `Bonus${(k.bonus ?? []).map((b) => ` : ${BONUS_ON[b.on]} +${b.n} %`).join("")}`;
  if (k.role === "court") return "Donne de la place";
  if (k.role === "decor") return "Décor";
  if (k.role === "rest") return "Repos";
  if (k.near === "ore") return "Extrait, sur un gisement";
  if (k.near === "water") return "Récolte, au bord de l’eau";
  return k.gives?.work ? "Récolte" : undefined;
}

const allTiles = (cfg: BuildingConfig) => [...new Map([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => [t.name!, t])).values()];
/** The tiles of one kind of a family: `<Kind>Lone0…`, `<Kind>A`, `<Kind>Single`. */
const familyTiles = (cfg: BuildingConfig, target: string) => {
  const re = new RegExp(`^${cap(target)}(Lone|End|Line|Turn|Fork|Head|Tail|Door|Bend|Notch|[ABC]|Single)?\\d*$`);
  return allTiles(cfg).map((t) => t.name!).filter((n) => re.test(n));
};
/** The layers of one kind laid tile by tile: its looks, their roofs and signs; the court is the layer "FP". */
function layersOf(target: string): Set<string> {
  return new Set([target, `${target}Top`, `${target}${SIGN}`]);
}
const layerTiles = (cfg: BuildingConfig, layers: ReadonlySet<string>) => allTiles(cfg).filter((t) => layers.has(tileLayer(t))).map((t) => t.name!);

/** The targets of a config laid tile by tile: what the rules order, and every layer with a lone tile (the start house…). */
function laidTargets(cfg: BuildingConfig, q: Quarter): string[] {
  const out = new Set(q.def.grows!.kinds.filter((k) => !k.way).map((k) => k.target));
  for (const t of allTiles(cfg)) {
    const layer = tileLayer(t);
    if (t.name!.endsWith("Single") && !layer.endsWith(SIGN) && !layer.endsWith("Top")) out.add(layer);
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
  const targetOf = (k: GrowKind) => drawingsOf(site?.family, k.target)[0];
  // several orders may share one target (the grove and its fields): the first one names it
  const kindsBy = new Map(q.def.grows!.kinds.filter((k) => !k.way).map((k) => [targetOf(k), k] as const).reverse());
  // a later age may grow another quarter on the same config: a block only the other orders is the other's
  const elsewhere = new Set(quarters.filter((o) => o !== q && o.config === q.config).flatMap((o) => o.def.grows!.kinds.map(targetOf)));
  const opens = new Map([...kindsBy].map(([target, k]) => [target, q.opens?.get(k.target) ?? 0]));
  // the name of a kind the quarter does not order: from its own type first, the latest age first
  const others = [...quarters].sort((a, b) => Number(b.type === q.type) - Number(a.type === q.type) || b.age - a.age);
  const nameOf = (target: string) => (kindsBy.get(target) ?? others.flatMap((o) => o.def.grows!.kinds).find((k) => k.target === target && !k.way))?.name;
  const out: Block[] = [];
  if (site) {
    const { family } = site, courts = new Set(Object.values(family.courts));
    for (const [target, k] of Object.entries(family.kinds)) {
      // the place that only names the family: no order asks for it, so no player ever sees it
      if (courts.has(target) && !kindsBy.has(target)) continue;
      if (elsewhere.has(target) && !kindsBy.has(target)) continue;
      const tiles = familyTiles(cfg, target);
      if (!tiles.length) continue;
      const body = family.bodies?.[target];
      const sort = BY_HAND[`${q.type}.${target}`] ?? sortOfKind(k, courts.has(target) || isCourtTarget(target));
      out.push({
        target,
        name: cap(nameOf(target) ?? UNORDERED[`${q.type}.${target}`] ?? target),
        sort,
        size: k.how === "slim" ? "2 de large, longueur libre" : body && !k.head ? `${k.w} de large, longueur libre` : `${k.w} × ${k.d}`,
        height: k.tall,
        age: Math.max(k.age, opens.get(target) ?? 0),
        gives: giftsOf(kindsBy.get(target), k as SiteKind & { beds?: number }),
        part: partOf(kindsBy.get(target), ["harvest", "mine", "farm"].includes(q.type)),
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
    const first = Math.min(q.age, ...earlier.filter((o) => {
      const c = configs.get(o.config);
      return !!c && layerTiles(c, layersOf(target)).length > 0;
    }).map((o) => o.age));
    const height = levels(turnedLayout(cfg, q, { target }, 0));
    const gives = kindsBy.has(target) ? giftsOf(kindsBy.get(target), undefined) : [];
    const name = cap(kindsBy.get(target)?.name ?? (target === "H" ? "Cœur du quartier (départ)" : nameOf(target) ?? target));
    const sort = BY_HAND[`${q.type}.${target}`] ?? sortOfLaid(target, name, tiles.length, height ?? 0, gives);
    out.push({
      target,
      name,
      sort,
      size: tiles.length === 1 ? "1 × 1" : "case par case",
      height,
      age: first,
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
  /** A building out of the quarters: the label of its picture in the Asset Manager. It has no config. */
  label?: string;
}

/**
 * The buildings a player places alone, out of the quarters: those of the rules that do not grow and are still offered
 * (`hidden`: a quarter took their place; an id with a dot or "~": a recipe of a quarter).
 */
export function loneEntries(rules: Rules): Entry[] {
  const planet = (def: BuildDef) => rules.planets?.find((p) => p.id === def.planet)?.name;
  const defs = rules.builds.filter((b) => !b.grows && !b.hidden && !/[.~]/.test(b.id) && rules.ages.some((a) => a.id === b.age));
  return defs.map((def): Entry => {
    const quarter: Quarter = { config: `lone:${def.id}`, type: "lone", age: def.age, name: def.name, def };
    const model = eraModel(def, def.age), at = footprintOf(model);
    const gives = giftsOf({ target: def.id, name: def.name, gives: { beds: def.houses, capacity: def.capacity, work: def.porters ? { porters: def.porters } : def.workshop || def.extractor ? {} : undefined }, seats: def.seats } as GrowKind, undefined);
    const same = defs.some((o) => o !== def && o.name === def.name && o.age === def.age);
    return {
      id: `lone.${def.id}`,
      target: def.id,
      name: def.name,
      sort: "lone",
      size: at && at.w ? `${at.w} × ${at.h}` : "sans case",
      height: null,
      age: def.age,
      gives,
      tiles: [],
      quarter,
      used: [quarter],
      targets: [def.id],
      ...(same ? { twin: planet(def) ?? def.id } : {}),
      label: `bld_${model}`,
    };
  }).sort((a, b) => a.age - b.age || a.name.localeCompare(b.name, "fr"));
}

/** The four pictures of its sheet, the door side first, as the menu of the game shows it. */
const SHEET_TURNS = ["SE", "NE", "NW", "SW"];
export const loneLayout = (label: string, turn: number): LayoutTile[] => [{ x: 0, y: 0, items: [{ key: `${label}_${SHEET_TURNS[turn]}`, up: 0, ox: 0, oy: 0 }], solid: null }];

/** An entry after `turn` quarter turns, with a config or not. */
export const entryLayout = (configs: Configs, e: Entry, turn: number): LayoutTile[] =>
  e.label ? loneLayout(e.label, turn) : turnedLayout(configs.get(e.quarter.config)!, e.quarter, e, turn);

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
  const own = allTiles(cfg).filter((t) => tileLayer(t) === target), lone = own.find((t) => t.name!.endsWith("Single"));
  const square = new Set<string>();
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) square.add(key(x, y));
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

/** Is the block cut into shapes of any length (the config has bodies of it, that are not the end of a wing or a tower)? */
export function isCut(cfg: BuildingConfig, target: string): boolean {
  const body = familyOf(cfg)?.family.bodies?.[target];
  return !!body && !body.head && !body.tower;
}

/** The picture of a card: a cut shape straight and short (3 long, more for a way through), the others as they are. */
export function cardLayout(cfg: BuildingConfig, q: Quarter, b: Pick<Block, "target">): LayoutTile[] {
  if (isSlim(cfg, b.target)) return slimCut(cfg, slimShapes(cfg, b.target)[0].cells)?.layout ?? [];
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

/* ---------------------------------------------------------------- the houses two wide */

export const isSlim = (cfg: BuildingConfig, target: string): boolean => kindOf(cfg, target)?.how === "slim";

export const SLIM_NAMES: Readonly<Record<SlimPart, string>> = {
  Head0: "coin à enseigne", Head1: "coin à porte", Tail0: "coin du fond, gauche", Tail1: "coin du fond, droit",
  Line: "façade à échoppe", Door: "façade à porte", Bend: "angle d’un L ou d’un U", Notch: "coin rentrant",
};
const SLIM_ROLES: Readonly<Record<SlimPart, Role>> = { Head0: "corner", Head1: "door", Tail0: "corner", Tail1: "corner", Line: "wall", Door: "door", Bend: "corner", Notch: "notch" };

/** The kinds that may share a house with `target`, and those of its quarter that never do. */
export function matesOf(cfg: BuildingConfig, target: string): { share: string[]; never: string[] } {
  const family = familyOf(cfg)!.family, share = slimMates(family, target);
  return { share, never: Object.entries(family.kinds).flatMap(([t, k]) => k.how === "slim" && t !== target && !share.includes(t) ? [t] : []) };
}

/** The small houses a detail shows: one trade alone first, then with a second one of its roof when there is one. */
export function slimShapes(cfg: BuildingConfig, target: string): { id: string; name: string; cells: SlimCell[] }[] {
  const mate = matesOf(cfg, target).share[0], alone = slimExample([target], "I"), both = mate ? [target, mate] : [target];
  return [
    { id: "I", name: "Seul, 2 × 2", cells: alone },
    // the second trade takes the free end, one row further
    ...(mate ? [{ id: "I3", name: "Deux métiers, 2 × 3", cells: [...alone, { x: 0, y: 2, kind: mate, unit: 1 }, { x: 1, y: 2, kind: mate, unit: 1 }] }] : []),
    { id: "L", name: "En L", cells: slimExample(both, "L") },
    // one trade alone never grows long enough for a U
    ...(mate ? [{ id: "U", name: "En U", cells: slimExample(both, "U") }] : []),
  ];
}

/** A house as the game draws it (`shapeSlim`). Null: the config has not all of its tiles. */
export function slimCut(cfg: BuildingConfig, cells: SlimCell[]): Cut | null {
  const { tiles } = shapeSlim(cells), have = new Set(allTiles(cfg).map((t) => t.name));
  if (tiles.some((t) => !have.has(t.name))) return null;
  const roles = new Map<string, Role>(), used: Cut["used"] = new Map();
  for (const t of tiles) {
    roles.set(key(t.x, t.y), SLIM_ROLES[t.part]);
    used.set(t.name, { part: t.part, index: 0, role: SLIM_ROLES[t.part] });
  }
  const at = tiles.map((t, i): GrowCell => [t.x, t.y, i, t.turn, 0]);
  return { layout: layoutOf(cfg, tiles.map((t) => t.name), at), roles, used };
}

/** The 8 tiles of a trade. */
export const slimTiles = (target: string) => SLIM_PARTS.map(({ part }) => ({ name: `${cap(target)}${part}`, part, role: SLIM_ROLES[part] }));

/** How many pictures of the game these blocks are cut from: the distinct sheets of their tiles. */
export function sheetsOf(entries: readonly Entry[], configs: Configs, groups: readonly { src?: string; images?: { label: string; src?: string }[] }[]): number {
  const src = new Map<string, string>();
  for (const g of groups) for (const i of g.images ?? []) src.set(i.label, i.src ?? g.src ?? "");
  const out = new Set<string>();
  for (const e of entries) {
    if (e.label) {
      const found = src.get(e.label);
      if (found) out.add(found);
      continue;
    }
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

/* ---------------------------------------------------------------- how the town lays it */

/** What the sentence and the caption need of a block. */
type Placed = Pick<Entry, "target" | "name" | "sort" | "size" | "quarter">;

const kindOf = (cfg: BuildingConfig, target: string): SiteKind | undefined => familyOf(cfg)?.family.kinds[target];

/** One French sentence: how the generator lays this block. `nameOf`: the shown name of another target of its quarter. */
export function placingOf(cfg: BuildingConfig, b: Placed, nameOf: (target: string) => string): string {
  const k = kindOf(cfg, b.target), manners = familyOf(cfg)?.family.manners, named = (t: string) => `« ${nameOf(t)} »`;
  const shape = `une ${SORTS.body.name.toLowerCase()}`, size = k ? `${k.w} × ${k.d} cases` : "";
  if (!k) {
    if (b.target === "H" || b.sort === "court" && b.target !== "FP") return "Posé au départ, au milieu du quartier : le reste pousse autour.";
    if (b.target === "FP") return "Posée case par case, surtout dans les angles entre les halles et les chemins.";
    if (b.sort === "path") return "Posé sur une case libre, au bord d’un chemin ou d’un angle de cour, sans couper le passage.";
    return `Posé case par case (${SORTS[b.sort].name.toLowerCase()}), à la place que le quartier trouve.`;
  }
  const also = k.with ? ` Un ${named(k.with)} vient avec.` : "";
  switch (b.sort) {
    case "body":
      return "Posé case par case, sur 3 cases de large et de n’importe quelle longueur (droit, en L, en T ou en U), avec une case libre autour.";
    case "passage":
      return `Posé au milieu de ${named(k.roof!)} (${shape}) : on passe dessous et la maison continue des deux côtés.`;
    case "head":
      return `Termine une aile de ${named(k.roof!)} (${shape}) sur ${k.head} rangées ; si aucune aile n’a de place, il en commence une courte.`;
    case "nook": {
      if (k.tower) {
        const joint = k.only === "Turn" ? "l’angle (L)" : k.only === "Fork" ? "la croisée (T)" : "l’angle (L) ou la croisée (T)", hosts = Object.keys(k.tower).filter((t) => familyTiles(cfg, t).length > 0);
        return `C’est ${joint} d’${shape} de ${hosts.map(named).join(" ou ")} : la tour monte là où la maison tourne ou se croise déjà, ou la maison pousse une aile courte pour elle. Sans maison qui ait la place, elle en commence une petite.`;
      }
      const how = k.joint !== undefined ? "le dos contre le mur, son passage entrant dans" : manners?.lean ? "le dos contre le mur d’" : "un côté (jamais celui de la porte) contre le mur d’";
      return `Bloc de ${size} posé ${how}${k.joint !== undefined ? " " : ""}${shape} ; seul si aucune n’a de place.`;
    }
    case "slim":
      return `Posé par bouts de maison de 2 cases de large : seul 2 × 2, puis il allonge sa maison à son bout (droit, en L ou en U), ou prend le bout libre d’une maison de même toit ; une case libre sépare les maisons.${also}`;
    case "gallery":
      return "Couvre un côté de l’allée qui fait le tour de la cour, jamais celui de devant.";
    case "path":
      return `Posé sur ${k.w * k.d > 1 ? size : "une case libre"}, dans un creux au bord d’un chemin ou d’un mur.${also}`;
    case "garden": {
      const [from, to] = k.patch ?? [1, 1];
      return `Une commande pose ${from} à ${to} morceaux de ${size} : la plupart collés entre eux${k.beside ? ` ou à ${named(k.beside)}` : ""}, un à part.${also}`;
    }
    case "court":
      return `Posée d’un seul morceau de ${size}, avec une case libre autour.`;
    case "yard":
      return `Sans toit, posé comme un ${SORTS.alone.name.toLowerCase()} : ${size} avec une case libre autour.`;
    case "thing":
      return `Décor de ${size}, posé comme un ${SORTS.alone.name.toLowerCase()} : une case libre tout autour.`;
    default:
      return `Bloc de ${size}, toujours posé avec une case libre tout autour.`;
  }
}

/** A real piece of a quarter made by the generator, round one block. */
export interface Scene {
  layout: LayoutTile[];
  /** The cells of the block, "x,y". */
  own: Set<string>;
  /** Is what its sort says really there (against a hall, a neighbour...)? Null: the sort claims nothing to look for. */
  found: boolean | null;
}

/** The kinds the block needs laid before it, and whether a laid scene shows its relation with them. */
function neighboursOf(cfg: BuildingConfig, target: string): { before: string[]; with: string[]; opposite?: true } {
  const onto = kindOf(cfg, target)?.onto?.kind;
  if (onto) return { before: [onto], with: [] };
  const { family } = familyOf(cfg)!, k = family.kinds[target], courts = new Set(Object.values(family.courts));
  const has = (t: string) => t !== target && familyTiles(cfg, t).length > 0;
  // a slim house: `roof` is its group, not a kind
  if (k.how === "slim") {
    const mates = slimMates(family, target).filter(has);
    return { before: mates.slice(0, 1), with: mates };
  }
  if (k.roof) return { before: [k.roof, k.roof], with: [k.roof], ...(k.between ? { opposite: true } : {}) };
  if (k.how === "lean") {
    const halls = Object.entries(family.kinds).filter(([t, h]) => h.how === "hall" && !h.roof && h.age <= k.age && has(t)).sort(([, a], [, b]) => b.age - a.age);
    // any hall it may lean on will do
    return { before: halls.length ? [halls[0][0], halls[0][0], halls[0][0]] : [], with: halls.map(([t]) => t) };
  }
  if (k.how === "field") return k.beside ? { before: [k.beside], with: [k.beside] } : { before: [], with: [] };
  return { before: [], with: [] };
}

/** The tiles a kind is laid with: its own, and those of a field (`<Kind>Plot5`), drawn by their neighbours. */
function laidNames(cfg: BuildingConfig, target: string): string[] {
  const plot = new RegExp(`^${cap(target)}Plot\\d*$`);
  return [...familyTiles(cfg, target), ...allTiles(cfg).map((t) => t.name!).filter((n) => plot.test(n))];
}

const SEEDS = 12;
/** Tiles kept round the block. */
const AROUND_BLOCK = 4;

/**
 * The block laid by the real generator after the neighbours it needs, cut to the tiles round it. Null: a block with no
 * kind of a family (the core, the old stores) or none of the draws laid it. About 30 ms a draw.
 */
export function sceneOf(cfg: BuildingConfig, q: Quarter, target: string): Scene | null {
  if (!kindOf(cfg, target)) return null;
  const need = neighboursOf(cfg, target);
  const unit = (t: string) => ({ target: t, bias: "radial" as const, targetFirst: true, steps: 1 });
  const mine = new Set(laidNames(cfg, target)), others = new Set(need.with.flatMap((t) => laidNames(cfg, t)));
  let first: Scene | null = null;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const a = grow(cfg, { config: q.config, seed, units: [...need.before, target].map(unit), blocked: [], reach: q.def.grows!.reach });
    if (!a.ok) continue;
    const cells = new Map([...a.grown, ...a.closed].map((c) => [key(c[0], c[1]), a.names[c[2]]]));
    const own = new Set([...cells].filter(([, n]) => mine.has(n)).map(([k]) => k));
    if (!own.size) continue;
    /** The sides (0 to 3) on which the block touches what it needs. */
    const sides = new Set([...own].flatMap((k) => {
      const [x, y] = spot(k);
      return [[0, -1], [1, 0], [0, 1], [-1, 0]].flatMap(([dx, dy], s) => others.has(cells.get(key(x + dx, y + dy)) ?? "") ? [s] : []);
    }));
    const found = !need.with.length ? null
      : need.opposite ? sides.has(0) && sides.has(2) || sides.has(1) && sides.has(3)
      : sides.size > 0;
    if (found === false && first) continue;
    const at = [...own].map(spot);
    const layout = layoutOf(cfg, a.names, a.grown, a.closed).filter((t) => at.some(([x, y]) => Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) <= AROUND_BLOCK));
    const scene = { layout, own, found };
    if (found !== false) return scene;
    first = scene;
  }
  return first;
}

/** The line under the picture of a scene: it claims the relation only when it is there. */
export function captionOf(cfg: BuildingConfig, b: Placed, scene: Scene, nameOf: (target: string) => string): string {
  const k = kindOf(cfg, b.target), beside = k?.beside;
  const there: Partial<Record<Sort, string>> = {
    passage: "au milieu d’une maison",
    head: "au bout d’une aile",
    nook: k?.tower ? k.only === "Turn" ? "à l’angle d’une maison" : k.only === "Fork" ? "à la croisée d’une maison" : "à l’angle ou à la croisée d’une maison" : "adossé à une forme découpée",
    slim: "dans la même maison qu’un autre métier",
    garden: beside ? `contre « ${nameOf(beside)} »` : "",
  };
  return `En teinte : « ${b.name} », ${scene.found && there[b.sort] || "posé par la ville"}.`;
}
