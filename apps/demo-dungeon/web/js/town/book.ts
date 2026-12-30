/** What each block of a town is and gives, as the rules of the game say it, in the few words a card needs. Read by the server. Pure. */
import { mergePhases, type PhaseFiles } from "@iso-engine/game/phases.ts";
import type { BonusOn, KindRole } from "@iso-engine/game/quarters/types.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { targetOf, type TownId, TOWNS } from "./towns.ts";

/** A line of a card: a large word, small ones, the thing it is about. */
export interface Line { big: string; text: string; item?: string }
export interface Piece {
  id: string;
  /** What the engine grows. */
  target: string;
  name: string;
  says: string;
  /** None: it makes, holds or houses something, and takes one of the places. */
  role?: KindRole;
  /** Places it gives to others. */
  places: number;
  /** `for`: the branches it serves only. */
  bonus: { on: BonusOn; n: number; for?: string[] }[];
  beds: number;
  capacity: number;
  /** People who work there. */
  hands: number;
  seats: number;
  branch?: string;
  /** One of these must stand first; how many of it at most. */
  asks: string[];
  most: number;
  /** Points it is worth. */
  worth: number;
  lines: Line[];
}
export interface TownBook {
  pieces: Piece[];
  items: Record<string, { name: string; color: string; icon?: string }>;
  /** The names of the branches of trades, and those that go well side by side. */
  branches: Record<string, string>;
  pairs: [string, string][];
  rules: { decorPer: number; restPer: number; bonus: number; food: number; lack: number };
}

const ON: Record<BonusOn, string> = {
  speed: "de vitesse", yield: "de production", carry: "portés d’un coup", capacity: "de stock", food: "de nourriture", walk: "de marche", work: "de travail",
  research: "de recherche", harvest: "de récolte", workshops: "aux ateliers",
};
export const onWords = (on: BonusOn): string => ON[on];
const num = (n: number) => n.toLocaleString("fr-FR");
export const percent = (on: BonusOn, n: number): string => `${on === "food" ? "−" : "+"}${n} %`;
/** What a block is worth, round what the middle one of its town is. */
const WORTH = 100, ROLES: Record<KindRole, number> = { court: 40, bonus: 40, key: 40, decor: 40, rest: 50, monument: 400 };

export function townBook(id: TownId, files: PhaseFiles, icons: Record<string, string>): TownBook {
  const { rules } = checkRules(mergePhases(files).value), { trade, pool, rules: from } = TOWNS[id], set = rules.settings.quarters!;
  const builds = new Map(rules.builds.map((b) => [b.id, b])), kinds = builds.get(from)!.grows!.kinds, ids = pool.split(" "), items: TownBook["items"] = {}, used = new Set<string>();
  const branches = (set.branches as Record<string, Record<string, string>>)[trade] ?? {};
  const pieces = ids.map((kind): Piece & { much: number } => {
    const k = kinds.find((k) => k.id === kind);
    if (!k) throw new Error(`${id}: the rules have no ${kind}`);
    const work = k.gives?.work && builds.get(k.gives.work.build), beds = k.gives?.beds ?? 0, capacity = k.gives?.capacity ?? (k.role ? 0 : work?.capacity ?? 0), hands = work && (work.workshop || work.school) ? work.places ?? 1 : 0;
    const asks = (k.asks ?? []).filter((a) => ids.includes(a)), seats = k.seats?.n ?? work?.seats?.n ?? 0, bonus = (k.bonus ?? []).map((b) => ({ on: b.on, n: b.n, ...(b.for?.length ? { for: [...b.for] } : {}) }));
    const lines: Line[] = [];
    if (beds) lines.push({ big: `+${beds}`, text: beds > 1 ? "lits" : "lit" });
    if (capacity) lines.push({ big: `+${num(capacity)}`, text: "de stock" });
    for (const b of bonus) lines.push({ big: percent(b.on, b.n), text: ON[b.on] + (b.for && !b.for.includes("main") ? ` : ${b.for.map((f) => (branches[f] ?? f).toLowerCase()).join(", ")}` : "") });
    for (const { id: item } of work?.workshop?.out ?? []) {
      const i = rules.items.find((i) => i.id === item)!;
      items[item] = { name: i.name, color: i.color ?? "#b9a98a", ...(icons[item] ? { icon: icons[item] } : {}) }, used.add(item);
      lines.push({ big: "", text: i.name, item });
    }
    if (work?.school) lines.push({ big: `+${hands}`, text: "savants" });
    if (work?.porters || k.gives?.work?.porters) lines.push({ big: `+${k.gives?.work?.porters ?? work?.porters}`, text: "porteurs" });
    if (k.places) lines.push({ big: `+${k.places}`, text: "emplacements" });
    if (k.role === "monument") lines.push({ big: "Unique", text: "le monument" });
    if (k.role === "decor") lines.push({ big: "Décor", text: `pour ${set.decorPer} blocs` });
    if (k.role === "rest") lines.push({ big: "Repos", text: `pour ${set.restPer} blocs` });
    const opens = kinds.filter((o) => ids.includes(o.id) && o.asks?.includes(k.id)).map((o) => o.name);
    if (opens.length) lines.push({ big: "Ouvre", text: opens.join(", ") });
    if (!lines.length && work?.workshop === undefined && work) lines.push({ big: "", text: work.name });
    if (!lines.length) lines.push({ big: "", text: "Pièce maîtresse" });
    // how much of its own: beds, room, or how old its trade is and what it stands on
    const much = trade === "home" ? beds : trade === "store" ? capacity : 4 + (work?.age ?? 1) + (work?.workshop?.in.length ?? 0) + (asks.length ? 3 : 0);
    return { id: k.id, target: targetOf(id, k.target), name: k.name, says: k.text ?? "", ...(k.role ? { role: k.role } : {}), places: k.places ?? 0, bonus, beds, capacity, hands, seats, ...(k.branch ? { branch: k.branch } : {}), asks, most: k.most ?? (k.role === "monument" || k.role === "bonus" || k.role === "key" ? 1 : Infinity), worth: 0, lines: lines.slice(0, 3), much };
  });
  const makes = pieces.filter((p) => !p.role && p.much).map((p) => p.much).sort((a, b) => a - b), middle = makes[makes.length >> 1] || 1;
  return {
    pieces: pieces.map(({ much, ...p }) => ({ ...p, most: Math.min(p.most, 99), worth: p.role ? ROLES[p.role] : Math.round(Math.max(0.6, Math.min(1.8, ((much || middle * 0.7) / middle) ** 0.6)) * WORTH / 5) * 5 })),
    items, branches, pairs: ((set.neighbours as Record<string, [string, string][]>)[trade] ?? []).filter((p) => p.every((b) => pieces.some((k) => k.branch === b))),
    rules: { decorPer: set.decorPer, restPer: set.restPer, bonus: set.caps.bonus, food: set.caps.food, lack: set.caps.lack },
  };
}
