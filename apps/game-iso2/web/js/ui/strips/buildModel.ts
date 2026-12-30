/** "Bâtir", sorted: the composed buildings by family, the special ones, the decor, and those a composed one already holds. Pure. */
import { type BuildDef, DECO_KINDS, type DecoKind, type GameState, type Rules } from "@iso-engine/game/types.ts";
import type { ClosedBuild } from "../../../../../../libs/web/gameUi/build/buildList.ts";
import { groupPieces } from "../../../../../../libs/web/gameUi/build/groupPieces.ts";

export type TabId = "main" | "special" | "decor" | "unit";
export const TABS: readonly { id: TabId; label: string }[] = [
  { id: "main", label: "Principaux" },
  { id: "special", label: "Spéciaux" },
  { id: "decor", label: "Déco" },
  { id: "unit", label: "À l'unité" },
];

/** The composed families, always in this order: what each is for, in a line. */
export const FAMILIES = [
  { id: "home", label: "Habiter", purpose: "Des lits pour dormir" },
  { id: "harvest", label: "Récolter", purpose: "Bois, pierre et vivres" },
  { id: "mine", label: "Creuser", purpose: "Pierre et minerais" },
  { id: "farm", label: "Cultiver", purpose: "Champs et bêtes" },
  { id: "craft", label: "Fabriquer", purpose: "Fabrique les objets" },
  { id: "store", label: "Stocker", purpose: "Garde les réserves" },
  { id: "research", label: "Chercher", purpose: "Découvre des savoirs" },
] as const;
export type FamilyId = typeof FAMILIES[number]["id"];

const GROUPS = {
  monument: "Monuments",
  village: "Monuments et vie du village",
  home: "Logis",
  gather: "Récolte",
  craft: "Ateliers",
  store: "Réserves",
  power: "Énergie",
  move: "Transport",
} as const;
/** The headings of "Déco", in their order (BuildDef.deco). */
const DECO: Record<DecoKind, string> = { light: "Lumières", seat: "Bancs", plant: "Fleurs et arbres", statue: "Statues et fontaines", thing: "Objets" };
export type GroupId = keyof typeof GROUPS | DecoKind;
/** The order of the headings in each tab. */
const ORDER: Record<"special" | "decor" | "unit", readonly GroupId[]> = {
  special: ["move", "gather", "village", "home", "craft", "store", "power"],
  decor: DECO_KINDS,
  unit: ["store", "gather", "craft", "home"],
};

export interface Family {
  id: FamilyId;
  label: string;
  purpose: string;
  /** Open ones, the newest age first. */
  open: BuildDef[];
  /** Closed ones, the next one first. */
  later: ClosedBuild[];
}
export interface Group {
  id: GroupId;
  label: string;
  open: BuildDef[];
  later: ClosedBuild[];
}
export interface BuildMenu {
  families: Family[];
  special: Group[];
  decor: Group[];
  unit: Group[];
}

/** What a composed building is for, by what it gives. */
export function familyOf(b: BuildDef, builds: readonly BuildDef[]): FamilyId {
  if (b.grows?.family) return b.grows.family;
  if (b.houses || b.role === "home" || b.role === "house") return "home";
  if (b.archive) return "research";
  if (b.role === "depot") return "store";
  const works = (b.grows?.kinds ?? []).map((k) => builds.find((x) => x.id === k.gives?.work?.build)).filter((x): x is BuildDef => !!x);
  // the harvest camp and the farm are one family: what the land gives
  if (works.filter((w) => w.role === "post").length * 2 > works.length) return "harvest";
  return works.some((w) => w.role === "nursery") ? "harvest" : "craft";
}

const PORTS = ["port", "caravanserai", "station", "airport"];
/** A shipyard is written as decor, but it is a place to work: one alone, on the water. */
const isDecor = (b: BuildDef): boolean => b.role === "decor" && !(b.needWater && b.max !== undefined);

/** How a lamp lights, in two words: how far, and how warm. */
export function lightSays({ radius, color }: NonNullable<BuildDef["light"]>): string {
  const [r, , b] = [1, 3, 5].map((i) => parseInt((color ?? "#ffc27a").slice(i, i + 2), 16));
  return `${radius < 8 ? "Douce" : radius < 13 ? "Moyenne" : "Forte"}, ${b > r ? "froide" : b >= 0x90 ? "claire" : b < 0x48 ? "très chaude" : "chaude"}`;
}

/** The heading of a classic building, by its use. */
export function groupOf(b: BuildDef): GroupId {
  if (b.role === "totem") return "monument";
  if (b.power?.gives || b.pole || b.boost) return "power";
  if (b.role === "relay" || b.arm || b.role === "launchpad" || PORTS.includes(b.id) || (b.role === "decor" && !isDecor(b))) return "move";
  if (b.role === "depot") return "store";
  if (b.role === "home" || b.role === "house" || b.houses) return "home";
  if (b.role === "post" || b.role === "nursery" || b.extractor || b.workshop?.in.length === 0) return "gather";
  return b.workshop ? "craft" : "village";
}

/** Among the special ones, the monuments go with the life of the village. */
const special = (b: BuildDef): GroupId => {
  const g = groupOf(b);
  return g === "monument" ? "village" : g;
};

/** In "À l'unité", tables and porters go with what they serve. */
const unitGroup = (b: BuildDef): GroupId => {
  const g = groupOf(b);
  return g === "village" ? "craft" : g === "move" ? "store" : g === "power" ? "craft" : g;
};

/** Whether a composed building open now already holds this classic one. A closed one: by any piece of it. */
function coveredBy(s: GameState, rules: Rules, composed: readonly BuildDef[]): (b: BuildDef, closed: boolean) => boolean {
  const all = new Set(composed.flatMap((c) => (c.grows?.kinds ?? []).map((k) => k.gives?.work?.build)));
  const open = new Set(composed.flatMap((c) => groupPieces(c, s.unlocks).open.map((k) => k.gives?.work?.build)));
  const families = composed.map((c) => ({ family: familyOf(c, rules.builds), age: c.age }));
  // the composed storages take items up to their age: the depots of later ages stay apart
  const stored = Math.max(0, ...rules.builds.filter((b) => b.grows && !b.hidden && familyOf(b, rules.builds) === "store").map((b) => b.age));
  return (b, closed) => {
    if ((closed ? all : open).has(b.id)) return true;
    if (b.role === "depot") return b.age <= stored && families.some((f) => f.family === "store");
    if (b.role === "home" || b.role === "house") return families.some((f) => f.family === "home" && f.age >= b.age);
    return false;
  };
}

/** Sorts what `buildList` gives: every building goes to one place only. `composed`: those open now, whatever is searched. */
export function buildModel(s: GameState, rules: Rules, list: { now: readonly BuildDef[]; later: readonly ClosedBuild[] }, composed: readonly BuildDef[]): BuildMenu {
  const covered = coveredBy(s, rules, composed.filter((b) => b.grows));
  const families: Family[] = FAMILIES.map((f) => ({ ...f, open: [], later: [] }));
  const groups = { special: new Map<string, Group>(), decor: new Map<string, Group>(), unit: new Map<string, Group>() };
  // a monument that is a block of a quarter is ordered there, not placed from this menu
  const blocks = new Set(rules.settings.quarters ? rules.builds.flatMap((q) => (q.grows?.kinds ?? []).flatMap((k) => k.role === "monument" ? [k.gives?.work?.build] : [])) : []);
  const put = (b: BuildDef, c: ClosedBuild | null) => {
    if (blocks.has(b.id)) return;
    if (b.grows) {
      const f = families.find((x) => x.id === familyOf(b, rules.builds))!;
      return void (c ? f.later.push(c) : f.open.push(b));
    }
    const tab = isDecor(b) ? "decor" : covered(b, !!c) ? "unit" : "special";
    const id = tab === "decor" ? b.deco ?? "thing" : tab === "unit" ? unitGroup(b) : special(b);
    let g = groups[tab].get(id);
    if (!g) groups[tab].set(id, g = { id, label: { ...GROUPS, ...DECO }[id], open: [], later: [] });
    c ? g.later.push(c) : g.open.push(b);
  };
  for (const b of list.now) put(b, null);
  // age 99: never built, only found
  for (const c of list.later) if (!c.def.tableOf && c.def.age < 99) put(c.def, c);
  for (const f of families) f.open.sort((a, b) => b.age - a.age), f.later.sort((a, b) => a.def.age - b.def.age);
  const sorted = (tab: "special" | "decor" | "unit") => ORDER[tab].flatMap((id) => {
    const g = groups[tab].get(id);
    // the monuments first in their group
    const rank = (b: BuildDef) => (b.role === "totem" ? 0 : 1);
    return g ? [{ ...g, open: g.open.toSorted((a, b) => rank(a) - rank(b) || a.age - b.age), later: g.later.toSorted((a, b) => rank(a.def) - rank(b.def)) }] : [];
  });
  return { families: families.filter((f) => f.open.length || f.later.length), special: sorted("special"), decor: sorted("decor"), unit: sorted("unit") };
}
