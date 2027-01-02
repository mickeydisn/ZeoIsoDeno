/** The blocks of one quarter: their sort, size, age and what they give. */
import { tileLayer } from "@iso-engine/generator/building/config/model.ts";
import { SIGN } from "@iso-engine/generator/building/grow/blocks.ts";
import { CORE_SIZES, coreOf, drawingsOf, type SiteKind } from "@iso-engine/generator/building/grow/quarters/siteKinds.ts";
import { cap } from "@iso-engine/generator/building/grow/research/researchTiles.ts";
import { familyOf } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import { isCourtTarget, type GrowKind } from "@iso-engine/game/growing/types.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import type { Configs, Quarter, Sort } from "./quarters.ts";
import { allTiles, familyTiles, layersOf, layerTiles } from "./tiles.ts";
import { turnedLayout } from "./laid.ts";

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

export function giftsOf(k: GrowKind | undefined, kind: (SiteKind & { beds?: number }) | undefined): Gift[] {
  const g = k?.gives ?? {}, out: Gift[] = [];
  const add = (what: Gift["what"], n: number, one: string, many = one) => out.push({ what, n, text: `${n} ${n > 1 ? many : one}` });
  const beds = g.beds ?? (k ? undefined : kind?.beds);
  if (beds) add("beds", beds, "lit", "lits");
  if (g.capacity) add("room", g.capacity, "pièce rangée", "pièces rangées");
  if (g.hands) add("hands", g.hands, "place d’atelier", "places d’atelier");
  if (g.work?.porters) add("porters", g.work.porters, "porteur", "porteurs");
  else if (g.work) out.push({ what: "work", text: "travail" });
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
