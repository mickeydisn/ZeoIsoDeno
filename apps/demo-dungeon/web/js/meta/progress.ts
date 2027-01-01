/**
 * What the player has won, over all the games: the stars and the medal of each place, the best scores, the relics, the
 * level, the challenges of the day, the trophies. All the numbers of it are here. Pure but for the storage it is given.
 */
import type { Level } from "../beasts/hero.ts";
import type { DeckId, DeckTier } from "../decks/types.ts";
import type { DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { badgesOf, cellOf, countOf, EACH, LEVEL_BITS, manyBits, type StarsAt, THIRD, type Way, wayOfBadges, withEasier, wonAt } from "./badges.ts";
import type { DungeonRelief } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { type GameId, type Place, type PlaceId, placeOf, PLACES, placesOf, PLAYED, type PlayedId, RELICS } from "./places.ts";
import { plural } from "../shared/plural.ts";

/** As much of a browser's storage as is needed. */
export type Store = Pick<Storage, "getItem" | "setItem">;
export const PROGRESS = "demo-dungeon:progress";

/** What the points of a run are worth, by difficulty; and the medal it gives. */
export const WORTH: Record<Level, number> = { easy: 0.75, normal: 1, hard: 1.5 };
export const MEDALS: Record<Level, 1 | 2 | 3> = { easy: 1, normal: 2, hard: 3 };
export const MEDAL_NAMES = ["", "Bronze", "Argent", "Or"];
/** The track a place is played on: a difficulty, or « 3D » (the camera behind the hero, the rules of normal). Two tracks: a win on one opens nothing on the other, the 3D one being kept as its own badge (THIRD). */
export type Track = Level | "3d";
export const trackOf = (c: { level: Level; third?: true }): Track => c.third ? "3d" : c.level;
/** The experience each thing gives. */
export const XP = { play: 20, win: 80, star: 50, medal: 40, badge: 25, record: 25, relic: 75, again: 20, trophy: 60 };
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
export type Stat = "plays" | "wins" | "dungeon" | "mission" | "fire" | "haul" | "feast" | "arenas" | "stars" | "badges" | "ghosts" | "beasts" | "dodges" | "loot" | "flames" | "people" | "parcels" | "guests" | "relics" | "dailies";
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
  { id: "arenas", name: "Bâtisseur", glyph: "arena", tiers: [1, 5, 15], says: (n) => `Finis ${many(n, "arène")}`, now: (p) => p.count("arenas") },
  { id: "relics", name: "Explorateur", glyph: "gem", tiers: [2, 12, RELICS.length], says: (n) => `Trouve ${many(n, "relique")}`, now: (p) => p.kept.relics.length },
  { id: "badges", name: "Collectionneur", glyph: "grid", tiers: [9, 90, PLACES.length * EACH], says: (n) => `Réunis ${many(n, "badge")}`, now: (p) => p.badges() },
  { id: "gold", name: "Tout en or", glyph: "medal", tiers: [1, 8, PLACES.length], says: (n) => `Gagne ${many(n, "médaille")} d’or`, now: (p) => PLACES.filter((o) => p.of(o.id).medal === 3).length },
  { id: "daily", name: "Défi relevé", glyph: "calendar", tiers: [1, 7, 30], says: (n) => `Gagne ${many(n, "arène")} surprise${n > 1 ? "s" : ""}`, now: (p) => p.count("dailies") },
  { id: "all", name: "Touche-à-tout", glyph: "play", tiers: [1, 4, 12], says: (n) => `Gagne ${n} fois à chacun des ${PLAYED.length} jeux`, now: (p) => Math.min(...PLAYED.map((g) => p.count(g))) },
];

/** The challenges a day may bring: one of each list. */
interface Ask { stat: Stat; n: number; says: string; xp: number }
const ASKS: Ask[][] = [
  [
    { stat: "plays", n: 2, says: "Joue 2 parties", xp: 60 }, { stat: "wins", n: 1, says: "Gagne une partie", xp: 60 }, { stat: "wins", n: 2, says: "Gagne 2 parties", xp: 90 },
    { stat: "stars", n: 2, says: "Réussis 2 objectifs", xp: 70 }, { stat: "badges", n: 2, says: "Gagne 2 nouveaux badges", xp: 90 },
  ],
  [
    { stat: "dungeon", n: 1, says: "Bats un boss", xp: 100 }, { stat: "mission", n: 1, says: "Réussis une mission", xp: 100 }, { stat: "fire", n: 1, says: "Sauve un quartier du feu", xp: 100 }, { stat: "haul", n: 1, says: "Finis une journée de livraisons", xp: 100 }, { stat: "feast", n: 1, says: "Réussis une fête", xp: 100 },
  ],
  [
    { stat: "beasts", n: 15, says: "Bats 15 monstres", xp: 110 }, { stat: "dodges", n: 5, says: "Réussis 5 esquives parfaites", xp: 120 }, { stat: "loot", n: 6, says: "Prends 6 objets en mission", xp: 110 },
    { stat: "flames", n: 60, says: "Éteins 60 flammes", xp: 110 }, { stat: "people", n: 4, says: "Sauve 4 habitants", xp: 110 }, { stat: "parcels", n: 10, says: "Fais 10 livraisons", xp: 110 }, { stat: "guests", n: 40, says: "Amène 40 invités à la fête", xp: 110 }, { stat: "relics", n: 1, says: "Ramasse une relique", xp: 120 },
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
const questsOf = (day: string): Quest[] => ASKS.map((list, i) => ({ ...list[dice(day, `quest ${i}`) % list.length], had: 0, taken: false }));

export interface Best { score: number; level: Level; size: DungeonSize; time: number }
/** What happened on a world of a place: runs won and lost, the highest difficulty won (a medal, 0: none), its best score; `by`: the tracks it was won on, `played`: those it was played on (kept from now on; old progress has none, see wonOn and playedOn). */
export interface WorldRun { won: number; lost: number; medal: number; score: number; by?: Track[]; played?: Track[] }
const TRACKS: readonly Track[] = ["easy", "normal", "hard", "3d"];
/** Whether a world is won on a track: as kept, else as its medal tells (a difficulty and the easier ones, never « 3D »). */
export const wonOn = (w: WorldRun | undefined, track: Track): boolean => !!w && (w.by ? w.by.includes(track) : track !== "3d" && MEDALS[track] <= w.medal);
/** Whether a world was played on a track and not won there: as kept, else every loss of old progress counts on every track. */
export const playedOn = (w: WorldRun | undefined, track: Track): boolean => !!w && (wonOn(w, track) || (w.played ? w.played.includes(track) : w.lost > 0));

/** The games played to their end on a track, and those lost. */
export interface Try { played: number; lost: number }
/** « Les Mauvais Coups » in one arena on one track: the nights played and won, the best points and stars. */
export interface CityRun { plays: number; wins: number; score: number; stars: number }
interface Kept {
  xp: number;
  /** `stars`: one bit for each goal; `badges`: one for each way it was won (badges.ts), missing in what was kept before there were any; `at`: the stars for each way (badges.ts), `stars` being all of them. */
  places: Record<string, { stars: number; medal: number; badges?: number; at?: StarsAt; plays: number; best: Best[]; worlds?: Record<number, WorldRun>; tries?: Partial<Record<Track, Try>> }>;
  relics: string[];
  /** By arena id; missing in what was kept before there were any. */
  city?: Record<string, Partial<Record<Track, CityRun>>>;
  stats: Counts;
  trophies: Record<string, number>;
  day: string;
  /** Days played one after the other; whether one was played that day. */
  row: number;
  played: boolean;
  quests: Quest[];
  outfit: string;
  /** The place played last. */
  last: string;
}
const NEW = (): Kept => ({ xp: 0, places: {}, relics: [], stats: {}, trophies: {}, day: "", row: 0, played: false, quests: [], outfit: "worker", last: "" });
/** Best scores kept of a place. */
const MOST = 3;

/** A game played to its end. */
export interface Result {
  place: PlaceId;
  level: Level;
  /** Played in « 3D » (then `level` is normal). */
  third?: true;
  size: DungeonSize;
  relief: DungeonRelief;
  won: boolean;
  /** Its goals; nothing counts unless it is won. */
  goals: boolean[];
  /** Before what the difficulty makes of it. */
  score: number;
  /** The number of the world that was played. */
  world?: number;
  time: number;
  relic: boolean;
  counts: Counts;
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
  quests: Quest[];
  /** The deck of the place, if the run changed its tier on the way it was played; `fresh`: there was none on any way. */
  deck: { id: DeckId; was: DeckTier; tier: DeckTier; way: Way; fresh: boolean } | null;
}
const TIERS: readonly DeckTier[] = ["shut", "bronze", "silver", "gold"];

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
    // (what was kept of places that are no more counts for nothing)
    for (const p of game ? placesOf(game) : PLACES) n += ones(this.of(p.id).stars);
    return n;
  }
  count = (s: Stat): number => this.kept.stats[s] ?? 0;
  of = (id: PlaceId): Kept["places"][string] => this.kept.places[id] ?? { stars: 0, medal: 0, plays: 0, best: [] };
  starsAt = (id: PlaceId): number => ones(this.of(id).stars);
  /** The stars of each way; of before they were kept so: all on the hardest its badges tell of. */
  private waysOf = (id: PlaceId): StarsAt => this.of(id).at ?? wonAt([], this.of(id).stars, wayOfBadges(this.badgesAt(id)));
  /** The stars of a place that count on that way, as bits: won there, or on a harder one. */
  starsOn = (id: PlaceId, way: Way): number => this.waysOf(id)[cellOf(way)];
  /** The tier of a deck where one plays that way. */
  tierOn = (id: DeckId, way: Way): DeckTier => TIERS[this.all ? 3 : ones(this.starsOn(id, way))];
  /** The tier of a deck at its best, from the stars of its place: each is won in its own game. */
  tierOf = (id: DeckId): DeckTier => TIERS[this.all ? 3 : this.starsAt(id)];
  /** The badges of a place, as bits: of before there were any, that of its medal. */
  badgesAt = (id: PlaceId): number => { const { badges, medal } = this.of(id); return withEasier(badges ?? (medal ? 1 << (medal - 1) : 0)) | manyBits(this.wonWorlds(id)) | ((badges ?? 0) & THIRD); };
  /** Whether a place is won on a track: a difficulty by its medal, « 3D » by its own badge. */
  wonIn = (id: PlaceId, track: Track): boolean => track === "3d" ? (this.badgesAt(id) & THIRD) !== 0 : this.of(id).medal >= MEDALS[track];
  /** The worlds of a place one played, by their number. */
  worlds = (id: PlaceId): Record<number, WorldRun> => this.of(id).worlds ?? {};
  wonWorlds = (id: PlaceId): number => Object.values(this.worlds(id)).filter((w) => w.won).length;
  /** On a track (a difficulty, or « 3D »): whether a world is won there, and whether it was played there. */
  worldWon = (id: PlaceId, n: number, track: Track): boolean => wonOn(this.worlds(id)[n], track);
  worldPlayed = (id: PlaceId, n: number, track: Track): boolean => playedOn(this.worlds(id)[n], track);
  /** On a track: the worlds won, and the worlds played. */
  worldsWon = (id: PlaceId, track: Track): number => Object.values(this.worlds(id)).filter((w) => wonOn(w, track)).length;
  worldsPlayed = (id: PlaceId, track: Track): number => Object.values(this.worlds(id)).filter((w) => playedOn(w, track)).length;
  /** The runs of a place as won or not on a track, as the lists of worlds.ts read them. */
  runsIn = (id: PlaceId, track: Track): Record<number, { won: number }> => Object.fromEntries(Object.keys(this.worlds(id)).map((n) => [n, { won: this.worldWon(id, Number(n), track) ? 1 : 0 }]));
  /** On a track, the first world not won: the only one open of those not won, the worlds won stay replayable. */
  frontier = (id: PlaceId, track: Track): number => {
    let n = 1;
    while (this.worldWon(id, n, track)) n++;
    return n;
  };
  /** Whether a world can be played on a track: won there, or the frontier. */
  worldOpen = (id: PlaceId, n: number, track: Track): boolean => this.worldWon(id, n, track) || n === this.frontier(id, track);
  /** The world to play after the one just played (`after`), on a track: the frontier, so a locked world is never proposed; after a loss it is the same world again. */
  nextWorld(id: PlaceId, after = 0, track: Track = "easy"): number {
    void after;
    return this.frontier(id, track);
  }
  /** How many of a game, or of all. */
  badges = (game?: GameId): number => (game ? placesOf(game) : PLACES).reduce((n, p) => n + countOf(this.badgesAt(p.id)), 0);
  /** Games of one kind played to their end. */
  plays = (game: GameId): number => placesOf(game).reduce((n, p) => n + this.of(p.id).plays, 0);
  /** Games of one kind played to their end on a track (a difficulty, or « 3D »), and those lost; old progress counts for nothing. */
  triesOf = (game: GameId, track: Track): Try => placesOf(game).reduce((t, p) => { const one = this.of(p.id).tries?.[track]; return { played: t.played + (one?.played ?? 0), lost: t.lost + (one?.lost ?? 0) }; }, { played: 0, lost: 0 });
  /** A place opens at a difficulty once a world of the one before was won there, or at a harder one. */
  shut = (p: Place, track: Track = "easy"): boolean => !this.all && p.rank > 0 && !this.wonIn(placesOf(p.game)[p.rank - 1].id, track);
  /** The highest difficulty of a game is for who won one of its places at the middle one. */
  hardAt = (game: PlayedId): boolean => this.all || placesOf(game).some((p) => this.of(p.id).medal >= MEDALS.normal);
  /** What is worth playing next in a game: the first open place not won yet, else the first with a star left, else the last. */
  next(game: PlayedId, track: Track = "easy"): Place {
    const open = placesOf(game).filter((p) => !this.shut(p, track));
    return open.find((p) => !this.wonIn(p.id, track)) ?? open.find((p) => this.starsAt(p.id) < 3) ?? open.at(-1)!;
  }
  /** The next one after a place, if it is open. */
  after = ({ game, rank }: Place, track: Track = "easy"): Place | null => {
    const p = placesOf(game)[rank + 1];
    return p && !this.shut(p, track) ? p : null;
  };
  /** The game to propose first: that played last. */
  get going(): PlayedId {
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
    // (a challenge that is asked no more: new ones)
    if (this.kept.day === day && this.kept.quests.some((q) => !ASKS.some((list) => list.some((a) => a.stat === q.stat)))) this.kept.quests = questsOf(day), this.save();
    if (this.kept.day !== day) this.kept.row = this.kept.day === before(day) && this.kept.played ? this.kept.row : 0, this.kept.day = day, this.kept.quests = questsOf(day), this.kept.played = false, this.save();
    return this.kept.quests;
  }
  /** Days played in a row, that one with them if one played. */
  row = (day: string): number => (this.quests(day), this.kept.row);
  /** Its reward, once it is done. */
  take(q: Quest): { from: number; to: number } | null {
    if (q.taken || q.had < q.n) return null;
    const from = this.kept.xp;
    q.taken = true, this.kept.xp += q.xp, this.save();
    return { from, to: this.kept.xp };
  }
  /** Things to look at among the challenges. */
  waiting = (day: string): number => this.quests(day).filter((q) => q.had >= q.n && !q.taken).length;

  /** The trophies it has just reached. */
  private reached(give: (says: string, n: number) => void): Gains["trophies"] {
    const { kept } = this, trophies: Gains["trophies"] = [];
    for (const trophy of TROPHIES) {
      const tier = trophy.tiers.filter((n) => trophy.now(this) >= n).length;
      if (tier <= (kept.trophies[trophy.id] ?? 0)) continue;
      kept.trophies[trophy.id] = tier, trophies.push({ trophy, tier }), give(`Trophée « ${trophy.name} »`, XP.trophy * tier);
    }
    return trophies;
  }
  /** One arena more was finished: the trophies it brings. */
  built(): Gains["trophies"] {
    this.kept.stats.arenas = this.count("arenas") + 1;
    const won = this.reached((_, n) => this.kept.xp += n);
    return this.save(), won;
  }

  /** A night in « La Grande Arène »: experience as for a game, but no star of a place. `ofDay`: an arena of the day, not won before. */
  night(won: boolean, level: Level, day: string, ofDay = false): { from: number; to: number; trophies: Gains["trophies"] } {
    const quests = this.quests(day), { kept } = this, from = kept.xp, counts: Counts = { plays: 1, wins: won ? 1 : 0, dailies: won && ofDay ? 1 : 0 };
    if (!kept.played) kept.played = true, kept.row++;
    for (const [s, n] of Object.entries(counts) as [Stat, number][]) kept.stats[s] = this.count(s) + n;
    for (const q of quests) q.had = Math.min(q.n, q.had + (counts[q.stat] ?? 0));
    kept.xp += won ? Math.round((XP.play + XP.win) * WORTH[level]) : XP.play;
    const trophies = this.reached((_, n) => kept.xp += n);
    this.save();
    return { from, to: kept.xp, trophies };
  }

  /** What « Les Mauvais Coups » kept of an arena, on each track. */
  cityOf = (id: string): Partial<Record<Track, CityRun>> => this.kept.city?.[id] ?? {};
  /** A night of « Les Mauvais Coups » is over: kept apart from the grand arena, and counted as a game. `best`: the points are a record. */
  cityNight(id: string, track: Track, r: { score: number; stars: number; won: boolean }): { best: boolean } {
    const all = this.cityOf(id), had = all[track] ?? { plays: 0, wins: 0, score: 0, stars: 0 }, best = r.score > had.score;
    this.kept.city = { ...this.kept.city, [id]: { ...all, [track]: { plays: had.plays + 1, wins: had.wins + (r.won ? 1 : 0), score: Math.max(had.score, r.score), stars: Math.max(had.stars, r.stars) } } };
    this.night(r.won, track === "3d" ? "normal" : track, dayOf(new Date()));
    return { best };
  }

  add(r: Result, day: string): Gains {
    const quests = this.quests(day), { kept } = this, place = placeOf(r.place), had = this.of(r.place), from = kept.xp, why: [string, number][] = [];
    const track = trackOf(r), third = r.third === true;
    const opened = PLACES.filter((p) => this.shut(p, track)), hard = this.hardAt(place.game), dressed = this.outfits(), tiered = this.tierOn(r.place, r), none = this.tierOf(r.place) === "shut";
    const score = Math.round(r.score * WORTH[r.level]), was = had.best[0]?.score ?? 0, record = score > was;
    const stars = r.goals.map((g) => g && r.won), before = this.starsOn(r.place, r), fresh = stars.map((g, i) => g && !(before >> i & 1)), now = stars.reduce((all, on, i) => on ? all | 1 << i : all, 0), medal = r.won && !third && MEDALS[r.level] > had.medal ? MEDALS[r.level] : 0;
    const owned = this.badgesAt(r.place), worlds = { ...this.worlds(r.place) };
    if (r.world) {
      const w = worlds[r.world] ?? { won: 0, lost: 0, medal: 0, score: 0 };
      worlds[r.world] = { ...w, won: w.won + (r.won ? 1 : 0), lost: w.lost + (r.won ? 0 : 1), medal: r.won && !third ? Math.max(w.medal, MEDALS[r.level]) : w.medal, score: r.won ? Math.max(w.score, score) : w.score, by: TRACKS.filter((t) => wonOn(w, t) || (r.won && t === track)), played: TRACKS.filter((t) => playedOn(w, t) || t === track) };
    }
    // (a win in 3D gives its own badge, and the ground and size of the world; not a difficulty)
    const earned = third ? (badgesOf(r) & ~LEVEL_BITS) | THIRD : badgesOf(r);
    const badges = r.won ? (earned | manyBits(Object.values(worlds).filter((w) => w.won).length)) & ~owned : 0;
    const relic = !r.relic ? "" : kept.relics.includes(r.place) ? "again" : "new";
    const give = (says: string, n: number) => { if (n) why.push([says, n]), kept.xp += n; };
    const tried = had.tries?.[track] ?? { played: 0, lost: 0 };
    kept.places[r.place] = {
      stars: had.stars | now, at: wonAt(this.waysOf(r.place), now, r), medal: Math.max(had.medal, medal), badges: owned | badges, plays: had.plays + 1, worlds,
      best: [...had.best, { score, level: r.level, size: r.size, time: r.time }].sort((a, b) => b.score - a.score).slice(0, MOST),
      tries: { ...had.tries, [track]: { played: tried.played + 1, lost: tried.lost + (r.won ? 0 : 1) } },
    };
    kept.last = r.place;
    if (relic === "new") kept.relics.push(r.place);
    if (!kept.played) kept.played = true, kept.row++;
    const counts: Counts = { ...r.counts, plays: 1, wins: r.won ? 1 : 0, [place.game]: r.won ? 1 : 0, stars: stars.filter(Boolean).length, badges: countOf(badges), relics: r.relic ? 1 : 0 };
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
    const trophies = this.reached(give);
    this.save();
    const tier = this.tierOn(r.place, r);
    return {
      deck: tier === tiered ? null : { id: r.place, was: tiered, tier, way: { level: r.level, relief: r.relief, size: r.size }, fresh: none },
      score, was, record, stars, fresh, medal, badges, relic, trophies, quests: done, xp: { from, to: kept.xp, why },
      opened: opened.filter((p) => !this.shut(p, track)), hard: !hard && this.hardAt(place.game), outfits: this.outfits().filter((o) => !dressed.includes(o)),
    };
  }
}
