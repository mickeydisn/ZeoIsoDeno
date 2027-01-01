/**
 * Every mechanic of the dungeon games, from the game's own book (web/js/docs/book.ts), and the links between the games.
 * Command: imported by run.ts. Output: lines, the game × game matrix, what is unique, and alerts in French.
 */
import { AGELESS, AGES, BOOK, type BookId, KINDS, type Line, LINES } from "../../../apps/demo-dungeon/web/js/docs/book.ts";
import { placesOf } from "../../../apps/demo-dungeon/web/js/meta/places.ts";
import { SIGNS } from "../../../apps/demo-dungeon/web/js/shared/signs.ts";
import { DECK_IDS, DECKS } from "../../../apps/demo-dungeon/web/js/decks/decks.ts";
import { carriedOf } from "../../../apps/demo-dungeon/web/js/items/items.ts";
import { CITY_LINKS, HORDE_LINKS, type Link, opensOf } from "../../../apps/demo-dungeon/web/js/items/links.ts";
import { POWERS } from "../../../apps/demo-dungeon/web/js/city/table.ts";
import { SAYS as NIGHT } from "../../../apps/demo-dungeon/web/js/horde/table.ts";

export { AGELESS, BOOK, KINDS, LINES };

/** The buildings of the decks: what each carries, and what that opens in the games played in an arena (items/). */
export interface Carries {
  /** Per deck: its buildings, its different things, those that open something elsewhere by their name. */
  decks: { id: string; name: string; buildings: number; things: number; named: number }[];
  /** Per bonus of the other games: the things that open it, and how many buildings carry one. */
  opens: { game: string; bonus: string; same: boolean; base: boolean; of: string[]; buildings: number }[];
}
export function carries(): Carries {
  const decks = DECK_IDS.map((id) => {
    const list = carriedOf(id), things = new Map(list.map((c) => [c.item.key, c.item]));
    return { id, name: DECKS[id].name, buildings: new Set(list.map((c) => c.target)).size, things: things.size, named: [...things.values()].filter((i) => opensOf({ name: i.name }).length).length };
  });
  const all = DECK_IDS.flatMap(carriedOf);
  const opens = ([["city", "Les Mauvais Coups", CITY_LINKS], ["horde", "Sept âges, une nuit", HORDE_LINKS]] as const).flatMap(([game, title, table]) =>
    Object.entries(table as Record<string, Link>).map(([bonus, l]) => ({
      game: title, bonus: game === "city" ? POWERS[bonus as keyof typeof POWERS].name : NIGHT[bonus as keyof typeof NIGHT].does,
      same: !!l.same, base: !!l.base, of: [...l.of], buildings: new Set(all.filter((c) => l.of.includes(c.item.name)).map((c) => `${c.deck}/${c.target}`)).size,
    })));
  return { decks, opens };
}
export type { BookId, Line };

export interface Alert {
  kind: string;
  where: string;
  text: string;
}
export interface Links {
  games: { id: BookId; name: string; lines: number; own: number }[];
  /** Lines two games have in common; on the diagonal, all their lines. */
  matrix: number[][];
  shared: Line[];
  /** Places, with what is found nowhere else. */
  places: { game: BookId; id: string; name: string; age?: number; lines: number; own: string[] }[];
  ages: number[];
  alerts: Alert[];
  carries: Carries;
}

export const nameOf = (id: BookId): string =>
  id in AGELESS ? AGELESS[id as keyof typeof AGELESS].name : ({ dungeon: "Donjon", mission: "Mission", fire: "Incendie", feast: "Fête", haul: "Livraison" } as Record<string, string>)[id] ?? id;
export const gamesOf = (l: Line): BookId[] => [...new Set(l.uses.map((u) => u.game))];

const words = (s: string) => new Set(s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z]{3,}/g) ?? []);
function alike(a: Set<string>, b: Set<string>): number {
  const both = [...a].filter((w) => b.has(w)).length;
  return both / (a.size + b.size - both || 1);
}
/** What is said, without the seconds and the numbers, which differ with the place. */
const plain = (s: string) => s.toLowerCase().replace(/\([^)]*\)/g, "").replace(/[\d.,×+]/g, "").replace(/\s+/g, " ").trim();

export function links(): Links {
  const games = BOOK.map((id) => {
    const mine = LINES.filter((l) => l.uses.some((u) => u.game === id));
    return { id, name: nameOf(id), lines: mine.length, own: mine.filter((l) => gamesOf(l).length === 1).length };
  });
  const matrix = BOOK.map((a) => BOOK.map((b) => LINES.filter((l) => l.uses.some((u) => u.game === a) && l.uses.some((u) => u.game === b)).length));
  const shared = LINES.filter((l) => gamesOf(l).length > 1);

  const places = BOOK.flatMap((game) => {
    const list = game in AGELESS ? [{ id: game as string, name: nameOf(game), age: undefined }] : placesOf(game as "dungeon").map((p) => ({ id: p.id as string, name: p.name, age: p.age as number | undefined }));
    return list.map((p) => {
      const mine = LINES.filter((l) => l.uses.some((u) => u.game === game && u.place.id === p.id));
      return { game, ...p, lines: mine.length, own: mine.filter((l) => l.uses.every((u) => u.game === game && u.place.id === p.id)).map((l) => l.name) };
    });
  });

  const alerts: Alert[] = [];
  for (const l of shared) {
    const says = new Map<string, BookId[]>();
    for (const u of l.uses) says.set(plain(u.says), [...new Set([...says.get(plain(u.says)) ?? [], u.game])]);
    // (a monster or a loot is told by what it does there: only the things one takes or uses must be alike)
    if (says.size < 2 || l.kind === "foe") continue;
    const texts = [...says.keys()].map(words), least = Math.min(...texts.flatMap((a, i) => texts.slice(i + 1).map((b) => alike(a, b))));
    if (least < 0.2) {
      const told = [...new Map(l.uses.map((u) => [u.game, u.says])).entries()].map(([g, s]) => `${nameOf(g)} : ${s}`).join(" — ");
      alerts.push({ kind: "Même nom, textes très différents", where: l.name, text: told });
    }
  }
  const told = LINES.filter((l) => !["foe", "boss", "seal", "loot"].includes(l.kind)).map((l) => ({ l, w: words(l.uses[0].says) })).filter((t) => t.w.size >= 4);
  for (const [i, a] of told.entries()) {
    for (const b of told.slice(i + 1)) {
      if (alike(a.w, b.w) >= 0.75) alerts.push({ kind: "Deux noms, presque le même texte", where: `${a.l.name} / ${b.l.name}`, text: `${a.l.uses[0].says} — ${b.l.uses[0].says}` });
    }
  }
  const drawn = new Set(Object.keys(SIGNS));
  for (const l of shared) {
    if ((l.kind === "bonus" || l.kind === "tool") && !drawn.has(l.name)) {
      alerts.push({ kind: "Partagé, sans dessin commun (shared/signs.ts)", where: l.name, text: gamesOf(l).map(nameOf).join(", ") });
    }
  }
  for (const p of places) {
    if (!(p.game in AGELESS) && p.own.length <= 1) alerts.push({ kind: "Lieu avec peu à lui", where: `${nameOf(p.game)} · ${p.name}`, text: p.own.length ? `Seul « ${p.own[0]} » est propre à ce lieu.` : "Rien n’est propre à ce lieu." });
  }
  const told2 = carries();
  for (const o of told2.opens) if (!o.base && !o.buildings) alerts.push({ kind: "Bonus qu’aucun bâtiment n’ouvre", where: `${o.game} · ${o.bonus}`, text: o.of.join(", ") });
  for (const id of ["arena", "mine"]) alerts.push({ kind: "Absent de la documentation du jeu", where: id === "arena" ? "La Grande Arène" : "Mes arènes", text: "book.ts ne le décrit pas : ses règles ne sont ni dans la page Documentation ni dans cet audit des mécaniques." });

  return { games, matrix, shared, places, ages: [...AGES], alerts, carries: told2 };
}

if (import.meta.main) {
  const l = links();
  console.log(LINES.length, "lines,", l.shared.length, "shared,", l.alerts.length, "alerts", l.alerts.map((a) => `${a.kind} | ${a.where}`).join("\n"));
}
