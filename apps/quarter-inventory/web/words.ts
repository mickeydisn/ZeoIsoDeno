/** What a block, a research or a recipe gives, in short lines with a picture. Read in the rules; pure. */
import type { BonusOn, KindBonus, KindRole, QuarterFamily } from "@iso-engine/game/quarterTypes.ts";
import type { BuildDef, UnlockDef } from "@iso-engine/game/types.ts";
import type { Growth, Guide, GuideBlock, Research } from "./guide.ts";

/** `icon`: a drawing of icons.ts. `items`: the things it is about. */
export interface Gain {
  icon: string;
  big: string;
  text: string;
  items?: string[];
}

export const TYPE_WORDS: Record<string, string> = { research: "Centre du savoir", craft: "Ateliers", harvest: "Récolte végétale", mine: "Mines", farm: "Ferme et cuisine", store: "Stockage", home: "Maisons", lone: "Hors quartier" };

const n = (x: number, one: string, many: string) => x > 1 ? many : one;
export const number = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const pct = (x: number) => `${x < 0 ? "−" : "+"}${number(Math.abs(x))} %`;

/* ---------------------------------------------------------------- the role of a block */

const ROLES: Record<KindRole, [string, string]> = { court: ["garden", "Cour"], bonus: ["bonus", "Bonus"], key: ["key", "Clé"], decor: ["decor", "Décor"], rest: ["seat", "Repos"], monument: ["town", "Monument"] };

/** The sign and the word of a block's role: what the rules say of it, else what it gives. */
export function roleOf(g: Guide, b: GuideBlock): [icon: string, word: string] {
  const k = b.kind, w = b.work, gives = k?.gives;
  if (k?.role) return ROLES[k.role];
  if (w?.workshop?.out.some((o) => g.vials.has(o.id))) return ["study", "Fabrique de fioles"];
  if (w?.extractor) return ["harvest", "Récolte"];
  if (w?.planter || gives?.grove) return ["grove", "Culture"];
  if (w?.workshop) return ["craft", "Atelier"];
  if (w?.school) return ["study", "Recherche"];
  if (gives?.beds || w?.houses) return ["bed", "Logement"];
  if (gives?.capacity || w?.capacity) return ["store", "Stockage"];
  if (gives?.work?.porters || w?.porters) return ["porters", "Porteurs"];
  if (gives?.hands) return ["hands", "Bras en plus"];
  if (w?.power) return ["bonus", "Machine"];
  if (w) return ["work", "Service"];
  // laid for itself: a piece of the last great work
  return k?.seats ? ["seat", "Repos"] : ["town", "Ouvrage"];
}

/** The branch of trades it belongs to, or the group of things it holds. */
export const branchOf = (g: Guide, b: GuideBlock): string | undefined => b.kind?.branch && branchName(g, b.type, b.kind.branch);
export const branchName = (g: Guide, family: string, id: string): string =>
  id === "main" ? "la branche principale" : g.rules.settings.quarters?.branches[family as QuarterFamily]?.[id] ?? id;

/* ---------------------------------------------------------------- bonuses */

const ON: Record<BonusOn, [string, string]> = {
  speed: ["bonus", "de vitesse"], yield: ["bonus", "de production"], carry: ["porters", "d’objets par porteur"], capacity: ["store", "de places"], food: ["bonus", "de nourriture mangée"],
  walk: ["worker", "de marche"], work: ["worker", "de travail"], research: ["research", "de recherche"], harvest: ["harvest", "sur les récoltes"], workshops: ["craft", "sur les ateliers"],
};
/** `food` is taken off what is eaten. */
const bonusGain = (b: KindBonus): Gain => ({ icon: ON[b.on][0], big: pct(b.on === "food" ? -b.n : b.n), text: ON[b.on][1] });
export const isFaster = (b: GuideBlock) => !!b.kind?.bonus?.some((x) => ["speed", "yield", "carry"].includes(x.on));
export const bonusLine = (b: KindBonus): string => `${bonusGain(b).big} ${bonusGain(b).text}`;

/** Whom the block serves. */
export function reachOf(g: Guide, b: GuideBlock): string {
  if (b.type === "lone") return "—";
  const only = [...new Set((b.kind?.bonus ?? []).flatMap((x) => x.for ?? []))];
  if (only.length) return only.map((x) => branchName(g, b.type, x)).join(", ");
  if (b.type === "home" && b.kind?.role) return "ses habitants";
  if (b.type === "research" && b.kind?.bonus?.length) return "toute la ville";
  return b.kind?.role === "decor" || b.kind?.role === "rest" ? "ceux qui y travaillent" : "le quartier";
}

/* ---------------------------------------------------------------- gains */

/** What a building does by itself. `inside`: it works in a quarter, whose block says the beds, the places and the seats. */
function buildGains(g: Guide, b: BuildDef | undefined, inside = false): Gain[] {
  const out: Gain[] = [];
  if (!b) return out;
  const add = (icon: string, big: string, text: string, items?: string[]) => out.push({ icon, big, text, items });
  for (const o of b.workshop?.out ?? []) add(g.vials.has(o.id) ? "study" : "craft", "", g.vials.has(o.id) ? "Nouvelle fiole" : "Fabrique", [o.id]);
  if (b.extractor) add("harvest", "", "Récolte", [b.extractor.item]);
  if (b.planter) add("grove", "", "Fait pousser", [b.planter.item]);
  if (b.school) add("study", `+${b.places ?? 1}`, n(b.places ?? 1, "place pour chercher", "places pour chercher"));
  if (b.houses && !inside) add("bed", `+${b.houses}`, n(b.houses, "lit", "lits"));
  if (b.capacity && !inside) add("store", `+${number(b.capacity)}`, "places de stock");
  if (b.porters && !inside) add("porters", `+${b.porters}`, n(b.porters, "porteur", "porteurs"));
  if (b.boost) add("bonus", pct(b.boost.bonus * 100), b.boost.only ? "pour ses voisins" : "pour les ateliers voisins");
  if (b.power?.gives) add("bonus", `+${number(b.power.gives)}`, "de force");
  if (b.power?.needs) add("bonus", `−${number(b.power.needs)}`, "de force demandée");
  if (b.role === "table") add("craft", "", "Établi : tu y fabriques à la main");
  if (b.role === "launchpad") add("bonus", "", "La fusée se pose dessus");
  if (b.ageUp) add("town", "", `Ouvre l’âge ${b.ageUp}`);
  if (b.seats && !inside) add("seat", `+${b.seats.n}`, n(b.seats.n, "place de repos", "places de repos"));
  return out;
}

/** The first line of a text that says what a thing is for, without its full stop. */
const said = (text: string | undefined): string => (/^.*?[.!?](?=\s|$)/.exec(text ?? "")?.[0] ?? text ?? "").replace(/\.$/, "");

export function blockGains(g: Guide, b: GuideBlock): Gain[] {
  const k = b.kind, out: Gain[] = [];
  if (!k) return buildGains(g, b.work).length ? buildGains(g, b.work) : [{ icon: "work", big: "", text: "Bâtiment" }];
  const v = k.gives ?? {};
  if (k.places) out.push({ icon: "size", big: `+${k.places}`, text: n(k.places, "bloc utile dans le quartier", "blocs utiles dans le quartier") });
  for (const x of k.bonus ?? []) out.push(bonusGain(x));
  if (k.opens) out.push({ icon: "key", big: "", text: "Ouvre une 2e branche dans le quartier" });
  if (v.beds) out.push({ icon: "bed", big: `+${v.beds}`, text: n(v.beds, "lit", "lits") });
  if (v.capacity) out.push({ icon: "store", big: `+${number(v.capacity)}`, text: k.accepts ? "places pour" : v.storeAge ? `places pour les objets de l’âge ${v.storeAge}` : "places de stock", items: k.accepts });
  out.push(...buildGains(g, b.work, true));
  if (v.grove) out.push({ icon: "grove", big: "", text: "Terrain où l’on plante" });
  if (v.hands) out.push({ icon: "hands", big: `+${v.hands}`, text: n(v.hands, "place d’atelier", "places d’atelier") });
  if (v.work?.porters) out.push({ icon: "porters", big: `+${v.work.porters}`, text: n(v.work.porters, "porteur", "porteurs") });
  const seats = k.seats?.n ?? b.work?.seats?.n;
  if (seats) out.push({ icon: "seat", big: `+${seats}`, text: n(seats, "place de repos", "places de repos") });
  if (!out.length) out.push(k.role === "decor" ? { icon: "decor", big: "", text: "Décor de son âge" } : { icon: "work", big: "", text: said(k.text) || "Embellit le quartier" });
  return out;
}

function effectGains(e: UnlockDef["effects"]): Gain[] {
  const out: Gain[] = [], add = (icon: string, big: string, text: string, items?: string[]) => out.push({ icon, big, text, items });
  if (e.carry) add("porters", `${e.carry}`, "objets par porteur");
  if (e.bag) add("bag", `${e.bag}`, "cases dans ton sac");
  if (e.walk) add("worker", pct(e.walk * 100), "de vitesse de marche");
  if (e.posts) add("harvest", pct(e.posts * 100), "sur toutes les récoltes");
  if (e.fed) add("worker", pct(e.fed.bonus * 100), "de travail, village nourri", [e.fed.item]);
  if (e.houses) add("bed", `+${e.houses}`, "lit dans chaque maison");
  if (e.builders) add("worker", `×${e.builders}`, "vitesse des chantiers");
  if (e.bridge) add("map", "", "Traverser la rivière");
  if (e.bridgeMax) add("map", `${e.bridgeMax}`, "cases d’eau d’un coup");
  if (e.brush) add("size", `${e.brush}`, "cases de large pour les outils du sol");
  if (e.tools?.length) add("craft", "", "Nouveaux outils", e.tools);
  if (e.ores?.length) add("mine", "", "Reconnaître", e.ores);
  if (e.towns) add("town", "", "Fonder une seconde ville");
  return out;
}

export function researchGains(g: Guide, r: Research): Gain[] {
  if (r.founds) return [{ icon: "size", big: `${r.founds.def.grows!.sizes?.[0] ?? r.founds.def.grows!.max}`, text: "blocs à poser" }];
  const all = [...r.blocks.flatMap((b) => blockGains(g, b)), ...r.builds.flatMap((b) => buildGains(g, b)), ...effectGains(r.u.effects)];
  const once = [...new Map(all.map((x) => [JSON.stringify(x), x])).values()];
  return once.length ? once : [{ icon: "bonus", big: "", text: said(r.u.text) }];
}

export const growthGains = (x: Growth): Gain[] => [
  { icon: "size", big: `+${x.to - x.from}`, text: `blocs (${x.from} → ${x.to})` },
  ...(x.beds ? [{ icon: "bed", big: `+${x.beds}`, text: `${n(x.beds, "lit", "lits")} par maison` }] : []),
];
