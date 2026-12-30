/**
 * What the player has won, over all the games: the stars and the medal of each place, the best scores, the relics, the
 * level, the challenges of the day, the trophies. All the numbers of it are here. Pure but for the storage it is given.
 */
import type { Level } from "../beasts/hero.ts";
import type { DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { badgesOf, countOf, EACH } from "./badges.ts";
import type { DungeonRelief } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { type GameId, GAME_IDS, keyOf, type Place, type PlaceId, placeOf, PLACES, placesOf, RELICS } from "./places.ts";
import { plural } from "../shared/plural.ts";

/** As much of a browser's storage as is needed. */
export type Store = Pick<Storage, "getItem" | "setItem">;
export const PROGRESS = "demo-dungeon:progress";

/** The stars of its game that open each place, the first first: always fewer than those before it can give. A town is opened by a place of another game (keyOf). */
export const OPENS = [0, 1, 3, 5, 8, 11, 14, 17];
/** What the points of a run are worth, by difficulty; and the medal it gives. */
export const WORTH: Record<Level, number> = { easy: 0.75, normal: 1, hard: 1.5 };
export const MEDALS: Record<Level, 1 | 2 | 3> = { easy: 1, normal: 2, hard: 3 };
export const MEDAL_NAMES = ["", "Bronze", "Argent", "Or"];
/** The experience each thing gives. */
export const XP = { play: 20, win: 80, star: 50, medal: 40, badge: 25, record: 25, relic: 75, again: 20, daily: 150, trophy: 60 };
/** To go from this level to the next. */
export const xpFor = (level: number): number => 100 + 60 * (level - 1);
const TITLES: [number, string][] = [[1, "Débutant"], [3, "Apprenti"], [5, "Éclaireur"], [8, "Aventurier"], [12, "Vétéran"], [16, "Champion"], [21, "Héros"], [28, "Légende"]];
export const titleOf = (level: number): string => TITLES.findLast(([from]) => level >= from)![1];
/** The level, what it has toward the next, and what the next takes. */
export function levelOf(xp: number): { level: number; had: number; of: number } {
  let level = 1, had = xp;
  while (had >= xpFor(level)) had -= xpFor(level), level++;
  return { level, had, of: xpFor(level) };
}

/** The clothes of the player, and the level each comes at: colours by the parts of its body (libs/3d/character). */
export interface Outfit { id: string; name: string; from: number; top?: string; legs?: string; shoes?: string }
export const OUTFITS: readonly Outfit[] = [
  { id: "worker", name: "Ouvrier", from: 1 },
  { id: "forest", name: "Forestier", from: 2, top: "#3f8f4e", legs: "#5a4630", shoes: "#33261a" },
  { id: "sea", name: "Marin", from: 4, top: "#f2f2ee", legs: "#22508a", shoes: "#1a2433" },
  { id: "ember", name: "Braise", from: 6, top: "#d8481e", legs: "#3a2622", shoes: "#1d1512" },
  { id: "night", name: "Ombre", from: 9, top: "#4b3a86", legs: "#201c33", shoes: "#12101c" },
  { id: "snow", name: "Givre", from: 13, top: "#a8e2f5", legs: "#e9f4f8", shoes: "#5d8ea3" },
  { id: "gold", name: "Or massif", from: 18, top: "#ffc94a", legs: "#d99a1e", shoes: "#8a5a10" },
];

/** What is counted, run after run. */
export type Stat = "plays" | "wins" | "dungeon" | "mission" | "fire" | "haul" | "feast" | "town" | "stars" | "badges" | "ghosts" | "beasts" | "dodges" | "loot" | "flames" | "people" | "parcels" | "guests" | "relics" | "wishes" | "dailies";
export type Counts = Partial<Record<Stat, number>>;

export interface Trophy { id: string; name: string; says: (n: number) => string; tiers: [number, number, number]; glyph: string; now: (p: Progress) => number }
const many = (n: number, one: string, more?: string) => `${n} ${plural(n, one, more)}`;
export const TROPHIES: readonly Trophy[] = [
  { id: "wins", name: "Vainqueur", glyph: "cup", tiers: [3, 20, 60], says: (n) => `Gagne ${many(n, "partie")}`, now: (p) => p.count("wins") },
  { id: "stars", name: "Chasseur d’étoiles", glyph: "star", tiers: [6, 30, 80], says: (n) => `Réunis ${many(n, "étoile")}`, now: (p) => p.stars() },
  { id: "boss", name: "Tueur de boss", glyph: "sword", tiers: [1, 7, 20], says: (n) => `Bats ${many(n, "boss", "boss")}`, now: (p) => p.count("dungeon") },
  { id: "dodges", name: "Insaisissable", glyph: "roll", tiers: [5, 30, 100], says: (n) => `Réussis ${many(n, "esquive parfaite", "esquives parfaites")}`, now: (p) => p.count("dodges") },
  { id: "ghost", name: "Fantôme", glyph: "eye", tiers: [1, 6, 16], says: (n) => `Finis ${many(n, "mission")} sans être repéré`, now: (p) => p.count("ghosts") },
  { id: "flames", name: "Soldat du feu", glyph: "flame", tiers: [50, 400, 1500], says: (n) => `Éteins ${many(n, "flamme")}`, now: (p) => p.count("flames") },
  { id: "people", name: "Sauveteur", glyph: "people", tiers: [3, 25, 80], says: (n) => `Sauve ${many(n, "habitant")}`, now: (p) => p.count("people") },
  { id: "parcels", name: "Livreur d’élite", glyph: "box", tiers: [6, 60, 200], says: (n) => `Fais ${many(n, "livraison")}`, now: (p) => p.count("parcels") },
  { id: "guests", name: "Boute-en-train", glyph: "feast", tiers: [40, 300, 1000], says: (n) => `Amène ${many(n, "invité")} à la fête`, now: (p) => p.count("guests") },
  { id: "towns", name: "Bâtisseur", glyph: "town", tiers: [1, 8, 28], says: (n) => `Réussis ${many(n, "ville différente", "villes différentes")}`, now: (p) => placesOf("town").filter((t) => p.of(t.id).medal).length },
  { id: "wishes", name: "Bien-aimé", glyph: "heart", tiers: [3, 30, 100], says: (n) => `Comble ${many(n, "vœu", "vœux")} du conseil`, now: (p) => p.count("wishes") },
  { id: "relics", name: "Explorateur", glyph: "gem", tiers: [2, 12, RELICS.length], says: (n) => `Trouve ${many(n, "relique")}`, now: (p) => p.kept.relics.length },
  { id: "badges", name: "Collectionneur", glyph: "grid", tiers: [9, 90, PLACES.length * EACH], says: (n) => `Réunis ${many(n, "badge")}`, now: (p) => p.badges() },
  { id: "gold", name: "Tout en or", glyph: "medal", tiers: [1, 8, PLACES.length], says: (n) => `Gagne ${many(n, "médaille")} d’or`, now: (p) => Object.values(p.kept.places).filter((o) => o.medal === 3).length },
  { id: "daily", name: "Défi relevé", glyph: "calendar", tiers: [1, 7, 30], says: (n) => `Gagne ${many(n, "carte")} du jour`, now: (p) => p.count("dailies") },
  { id: "all", name: "Touche-à-tout", glyph: "play", tiers: [1, 4, 12], says: (n) => `Gagne ${n} fois à chacun des ${GAME_IDS.length} jeux`, now: (p) => Math.min(...GAME_IDS.map((g) => p.count(g))) },
];

/** The challenges a day may bring: one of each list. */
interface Ask { stat: Stat; n: number; says: string; xp: number }
const ASKS: Ask[][] = [
  [
    { stat: "plays", n: 2, says: "Joue 2 parties", xp: 60 }, { stat: "wins", n: 1, says: "Gagne une partie", xp: 60 }, { stat: "wins", n: 2, says: "Gagne 2 parties", xp: 90 },
    { stat: "stars", n: 2, says: "Réussis 2 objectifs", xp: 70 }, { stat: "badges", n: 2, says: "Gagne 2 nouveaux badges", xp: 90 },
  ],
  [
    { stat: "dungeon", n: 1, says: "Bats un boss", xp: 100 }, { stat: "mission", n: 1, says: "Réussis une mission", xp: 100 }, { stat: "fire", n: 1, says: "Sauve un quartier du feu", xp: 100 }, { stat: "haul", n: 1, says: "Finis une journée de livraisons", xp: 100 }, { stat: "town", n: 1, says: "Réussis une ville", xp: 100 }, { stat: "feast", n: 1, says: "Réussis une fête", xp: 100 },
  ],
  [
    { stat: "beasts", n: 15, says: "Bats 15 monstres", xp: 110 }, { stat: "dodges", n: 5, says: "Réussis 5 esquives parfaites", xp: 120 }, { stat: "loot", n: 6, says: "Prends 6 objets en mission", xp: 110 },
    { stat: "flames", n: 60, says: "Éteins 60 flammes", xp: 110 }, { stat: "people", n: 4, says: "Sauve 4 habitants", xp: 110 }, { stat: "parcels", n: 10, says: "Fais 10 livraisons", xp: 110 }, { stat: "guests", n: 40, says: "Amène 40 invités à la fête", xp: 110 }, { stat: "relics", n: 1, says: "Ramasse une relique", xp: 120 }, { stat: "wishes", n: 4, says: "Comble 4 vœux du conseil", xp: 110 },
  ],
];
export interface Quest extends Ask { had: number; taken: boolean }

/** The day of a date where the player is: 2026-12-29. */
export const dayOf = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const before = (day: string): string => { const [y, m, d] = day.split("-").map(Number); return dayOf(new Date(y, m - 1, d - 1, 12)); };
/** A whole number of a day, the same for all. */
function dice(day: string, salt: string): number {
  let n = 2166136261;
  for (const c of day + salt) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  n = Math.imul(n ^ n >>> 15, 2246822507), n = Math.imul(n ^ n >>> 13, 3266489909);
  return (n ^ n >>> 16) >>> 0;
}
/** The map of the day: the same for all, open to all. */
export const dailyOf = (day: string): { place: Place; seed: number } => {
  const all = placesOf(GAME_IDS[dice(day, "game") % GAME_IDS.length]);
  return { place: all[dice(day, "place") % all.length], seed: 1 + dice(day, "seed") % 1e6 };
};
const questsOf = (day: string): Quest[] => ASKS.map((list, i) => ({ ...list[dice(day, `quest ${i}`) % list.length], had: 0, taken: false }));

export interface Best { score: number; level: Level; size: DungeonSize; time: number }
interface Kept {
  xp: number;
  /** `stars`: one bit for each goal; `badges`: one for each way it was won (badges.ts), missing in what was kept before there were any. */
  places: Record<string, { stars: number; medal: number; badges?: number; plays: number; best: Best[] }>;
  relics: string[];
  stats: Counts;
  trophies: Record<string, number>;
  day: string;
  /** Days played one after the other; whether one was played that day. */
  row: number;
  played: boolean;
  quests: Quest[];
  /** The day whose map was won. */
  daily: string;
  outfit: string;
  /** The place played last. */
  last: string;
}
const NEW = (): Kept => ({ xp: 0, places: {}, relics: [], stats: {}, trophies: {}, day: "", row: 0, played: false, quests: [], daily: "", outfit: "worker", last: "" });
/** Best scores kept of a place. */
const MOST = 3;

/** A game played to its end. */
export interface Result {
  place: PlaceId;
  level: Level;
  size: DungeonSize;
  relief: DungeonRelief;
  won: boolean;
  /** Its goals; nothing counts unless it is won. */
  goals: boolean[];
  /** Before what the difficulty makes of it. */
  score: number;
  time: number;
  relic: boolean;
  counts: Counts;
  daily: boolean;
}
/** What it brought. */
export interface Gains {
  score: number;
  /** The record there was; 0: none. */
  was: number;
  record: boolean;
  /** The goals reached now, and those reached for the first time. */
  stars: boolean[];
  fresh: boolean[];
  /** 0, or the medal that is new. */
  medal: number;
  /** The badges that are new, as bits. */
  badges: number;
  relic: "" | "new" | "again";
  xp: { from: number; to: number; why: [string, number][] };
  opened: Place[];
  hard: boolean;
  trophies: { trophy: Trophy; tier: number }[];
  outfits: Outfit[];
  daily: boolean;
  quests: Quest[];
}

const ones = (n: number): number => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1);

export class Progress {
  kept: Kept;
  constructor(private store: Store, public all = false) {
    let had: Partial<Kept> | null = null;
    try {
      had = JSON.parse(store.getItem(PROGRESS) ?? "null");
    } catch { /* it cannot be read: from the start */ }
    this.kept = { ...NEW(), ...(had && typeof had === "object" ? had : {}) };
  }
  private save(): void {
    try {
      this.store.setItem(PROGRESS, JSON.stringify(this.kept));
    } catch { /* private mode, quota */ }
  }
  clear(): void {
    this.kept = NEW(), this.save();
  }

  /** The stars of a game, or of all. */
  stars(game?: GameId): number {
    let n = 0;
    for (const [id, o] of Object.entries(this.kept.places)) if (!game || placeOf(id)?.game === game) n += ones(o.stars);
    return n;
  }
  count = (s: Stat): number => this.kept.stats[s] ?? 0;
  of = (id: PlaceId): Kept["places"][string] => this.kept.places[id] ?? { stars: 0, medal: 0, plays: 0, best: [] };
  starsAt = (id: PlaceId): number => ones(this.of(id).stars);
  /** The badges of a place, as bits: of before there were any, that of its medal. */
  badgesAt = (id: PlaceId): number => { const { badges, medal } = this.of(id); return badges ?? (medal ? 1 << (medal - 1) : 0); };
  /** How many of a game, or of all. */
  badges = (game?: GameId): number => (game ? placesOf(game) : PLACES).reduce((n, p) => n + countOf(this.badgesAt(p.id)), 0);
  /** Games of one kind played to their end. */
  plays = (game: GameId): number => placesOf(game).reduce((n, p) => n + this.of(p.id).plays, 0);
  /** Stars still wanted before it opens, of its game, or of the place that opens a town; 0: it is open. */
  shut = (p: Place): number => {
    const key = keyOf(p);
    return this.all ? 0 : p.game === "town" ? key && !this.starsAt(key.id) ? 1 : 0 : Math.max(0, OPENS[p.rank] - this.stars(p.game));
  };
  /** The highest difficulty of a game is for who won one of its places at the middle one. */
  hardAt = (game: GameId): boolean => this.all || placesOf(game).some((p) => this.of(p.id).medal >= MEDALS.normal);
  /** What is worth playing next in a game: the first open place not won yet, else the first with a star left, else the last. */
  next(game: GameId): Place {
    const open = placesOf(game).filter((p) => !this.shut(p));
    return open.find((p) => !this.of(p.id).medal) ?? open.find((p) => this.starsAt(p.id) < 3) ?? open.at(-1)!;
  }
  /** The next one after a place, if it is open. */
  after = ({ game, rank }: Place): Place | null => {
    if (game === "town") return placesOf(game).find((p) => !this.shut(p) && !this.of(p.id).medal) ?? null;
    const p = placesOf(game)[rank + 1];
    return p && !this.shut(p) ? p : null;
  };
  /** The game to propose first: that played last. */
  get going(): GameId {
    return placeOf(this.kept.last)?.game ?? "dungeon";
  }
  outfits = (): Outfit[] => OUTFITS.filter((o) => this.all || o.from <= levelOf(this.kept.xp).level);
  get outfit(): Outfit {
    return this.outfits().find((o) => o.id === this.kept.outfit) ?? OUTFITS[0];
  }
  wear(id: string): void {
    this.kept.outfit = id, this.save();
  }

  /** The challenges of that day, new ones on a new day. */
  quests(day: string): Quest[] {
    if (this.kept.day !== day) this.kept.row = this.kept.day === before(day) && this.kept.played ? this.kept.row : 0, this.kept.day = day, this.kept.quests = questsOf(day), this.kept.played = false, this.save();
    return this.kept.quests;
  }
  /** Days played in a row, that one with them if one played. */
  row = (day: string): number => (this.quests(day), this.kept.row);
  won = (day: string): boolean => this.kept.daily === day;
  /** Its reward, once it is done. */
  take(q: Quest): { from: number; to: number } | null {
    if (q.taken || q.had < q.n) return null;
    const from = this.kept.xp;
    q.taken = true, this.kept.xp += q.xp, this.save();
    return { from, to: this.kept.xp };
  }
  /** Things to look at among the challenges. */
  waiting = (day: string): number => this.quests(day).filter((q) => q.had >= q.n && !q.taken).length;

  add(r: Result, day: string): Gains {
    const quests = this.quests(day), { kept } = this, place = placeOf(r.place), had = this.of(r.place), from = kept.xp, why: [string, number][] = [];
    const opened = PLACES.filter((p) => this.shut(p) > 0), hard = this.hardAt(place.game), dressed = this.outfits();
    const score = Math.round(r.score * WORTH[r.level]), was = had.best[0]?.score ?? 0, record = score > was;
    const stars = r.goals.map((g) => g && r.won), fresh = stars.map((g, i) => g && !(had.stars >> i & 1)), medal = r.won && MEDALS[r.level] > had.medal ? MEDALS[r.level] : 0;
    const owned = this.badgesAt(r.place), badges = r.won ? badgesOf(r) & ~owned : 0;
    const relic = !r.relic ? "" : kept.relics.includes(r.place) ? "again" : "new", daily = r.daily && r.won && !this.won(day);
    const give = (says: string, n: number) => { if (n) why.push([says, n]), kept.xp += n; };
    kept.places[r.place] = {
      stars: stars.reduce((all, on, i) => on ? all | 1 << i : all, had.stars), medal: Math.max(had.medal, medal), badges: owned | badges, plays: had.plays + 1,
      best: [...had.best, { score, level: r.level, size: r.size, time: r.time }].sort((a, b) => b.score - a.score).slice(0, MOST),
    };
    kept.last = r.place;
    if (relic === "new") kept.relics.push(r.place);
    if (daily) kept.daily = day;
    if (!kept.played) kept.played = true, kept.row++;
    const counts: Counts = { ...r.counts, plays: 1, wins: r.won ? 1 : 0, [place.game]: r.won ? 1 : 0, stars: stars.filter(Boolean).length, badges: countOf(badges), relics: r.relic ? 1 : 0, dailies: daily ? 1 : 0 };
    for (const [s, n] of Object.entries(counts) as [Stat, number][]) kept.stats[s] = this.count(s) + n;
    const done: Quest[] = [];
    for (const q of quests) {
      const open = q.had < q.n;
      q.had = Math.min(q.n, q.had + (counts[q.stat] ?? 0));
      if (open && q.had >= q.n) done.push(q);
    }
    give(r.won ? "Victoire" : "Partie jouée", r.won ? Math.round((XP.play + XP.win) * WORTH[r.level]) : XP.play);
    give("Nouvelles étoiles", XP.star * fresh.filter(Boolean).length);
    give("Médaille", medal && XP.medal * medal);
    give("Nouveaux badges", XP.badge * countOf(badges));
    give("Record battu", was && record ? XP.record : 0);
    give("Relique", relic === "new" ? XP.relic : relic ? XP.again : 0);
    give("Carte du jour", daily ? XP.daily : 0);
    const trophies: Gains["trophies"] = [];
    for (const trophy of TROPHIES) {
      const tier = trophy.tiers.filter((n) => trophy.now(this) >= n).length;
      if (tier <= (kept.trophies[trophy.id] ?? 0)) continue;
      kept.trophies[trophy.id] = tier, trophies.push({ trophy, tier }), give(`Trophée « ${trophy.name} »`, XP.trophy * tier);
    }
    this.save();
    return {
      score, was, record, stars, fresh, medal, badges, relic, trophies, daily, quests: done, xp: { from, to: kept.xp, why },
      opened: opened.filter((p) => !this.shut(p)), hard: !hard && this.hardAt(place.game), outfits: this.outfits().filter((o) => !dressed.includes(o)),
    };
  }
}
