/** What one piece is and gives, for its card: its sort, its recipe (what it takes and makes) and its gains. Pure; the numbers are those of the rules. */
import type { GrowKind } from "@iso-engine/game/growTypes.ts";
import type { BuildDef, GameState, Rules, Stack } from "@iso-engine/game/types.ts";
import { kindGains } from "../../../../libs/web/gameUi/build/gains.ts";
import { tileLayer } from "@iso-engine/generator/building/config/model.ts";
import { familyOf } from "@iso-engine/generator/building/grow/siteFamilies.ts";
import { STORE_KINDS } from "@iso-engine/generator/building/grow/storeKinds.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { netGains, type SheetIcon } from "./sheet.ts";

/** The sorts of pieces and their words; sorted as the inventory does (apps/quarter-inventory/web/inventory.ts). */
export const PIECE_SORTS = {
  body: "Forme découpée",
  module: "Module 3x3",
  passage: "Passage",
  lean: "Bloc adossé",
  alone: "Bloc solo",
  side: "Galerie",
  thing: "Décor",
  field: "Champ",
  court: "Cour",
  plaza: "Place",
  way: "Chemin",
  hall: "Halle",
  ground: "Surface",
  single: "Tuile seule",
} as const;
export type PieceSort = keyof typeof PIECE_SORTS;

/** Read from the config and the families of the code: no list of kinds here. */
export function sortOf(cfg: BuildingConfig, k: Pick<GrowKind, "target" | "way">): PieceSort {
  if (k.way) return k.way === "plaza" ? "plaza" : "way";
  const { target } = k, family = familyOf(cfg)?.family, site = family?.kinds[target];
  if (family && site) {
    if (family.bodies[target]) return family.kinds[target]?.between ? "passage" : "body";
    if (Object.values(family.courts).includes(target)) return "court";
    return site.between ? "passage" : site.how === "hall" ? "module" : site.how ?? "alone";
  }
  if (target === "FP") return "court";
  if (STORE_KINDS[target]) return "hall";
  const own = new Set([...cfg.startTileOptions, ...cfg.listFaceKey].filter((t) => tileLayer(t) === target).map((t) => t.name));
  return own.size > 1 ? "ground" : "single";
}

/** What one piece gives, for its card. */
export interface Gives {
  recipe?: { in: Stack[]; out: Stack[] };
  says: Says[];
}
/** One thing given: an icon, a number and its word where there is one; `text` says it whole. */
export interface Says {
  icon: SheetIcon | "reach" | "leaf";
  value?: string;
  word?: string;
  text: string;
}

/** By key of the gain: its icon, the word beside its number (absent: said whole), a plus before the number. */
const SHOWN: Record<string, [Says["icon"], (string | [string, string])?, boolean?]> = {
  decor: ["leaf"],
  beds: ["bed", ["lit", "lits"], true],
  capacity: ["box", ["pile", "piles"], true],
  hands: ["worker", "bras", true],
  porters: ["worker", ["porteur", "porteurs"], true],
  places: ["worker", ["poste", "postes"], true],
  research: ["book", ["chercheur", "chercheurs"], true],
  seats: ["seat", ["assise", "assises"], true],
  appeal: ["star", "attrait", true],
  reach: ["reach", "cases"],
  yard: ["box"],
  grove: ["leaf"],
  plants: ["leaf"],
};
const said = (key: string, text: string, n?: number): Says => {
  const [icon, words, plus] = SHOWN[key] ?? ["star" as const];
  // the number as the text says it
  const value = words ? /\d+(?:\s\d{3})*(?:,\d+)?/.exec(text)?.[0] : undefined;
  if (!words || !value) return { icon, text };
  const word = typeof words === "string" ? words : words[value !== "1" && (n ?? 2) > 1 ? 1 : 0];
  return { icon, value: `${plus ? "+" : ""}${value}`, word, text };
};

/** The gains that the recipe already says: they go when there is one. */
const IN_RECIPE = new Set(["places", "pace", "worked", "reach"]);

export function givesOf(s: GameState, rules: Rules, def: BuildDef, k: GrowKind): Gives {
  const work = rules.builds.find((b) => b.id === k.gives?.work?.build);
  const recipe = work?.workshop
    ? { in: work.workshop.in, out: work.workshop.out }
    : work?.extractor ? { in: [], out: [{ id: work.extractor.item, n: 1 }] } : undefined;
  const gains = kindGains({ s, rules }, def, k, 0);
  const says = [...gains.filter((g) => g.key !== "decor" && !(recipe && IN_RECIPE.has(g.key))).map((g) => said(g.key, g.text, g.n)), ...(work ? netGains(work, 1) : [])];
  // « Décor » only when the piece says nothing else
  return { recipe, says: says.length ? says : gains.filter((g) => g.key === "decor").map((g) => said(g.key, g.text)) };
}
