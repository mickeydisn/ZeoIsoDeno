/**
 * The ground of « Ma belle arène »: the pieces of 3 or 4 decks as one family, grown block after block, and
 * made into a scene. The same seed and list of blocks give the same arena. Pure: the kits are given.
 */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import type { GrowAnswer } from "@iso-engine/game/growing/types.ts";
import type { DungeonRelief } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { landOf } from "@iso-engine/generator/building/grow/dungeons/dungeonGrowing.ts";
import { QUARTERS } from "@iso-engine/generator/building/grow/quarters/quarters.ts";
import { type Family, familyWith, type SiteKind } from "@iso-engine/generator/building/grow/quarters/siteKinds.ts";
import { researchGrow } from "@iso-engine/generator/building/grow/research.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { MANNERS } from "../fire/quarters.ts";
import { drawnApart } from "../fire/widen.ts";
import { type Drawings, drawingsOf, inOrder, type Kits, laySite, LIGHT } from "../fire/stage.ts";
import { gate, type House, housesOf, spots } from "../haul/stage.ts";
import type { OutpostStage } from "../outpost.ts";
import { DECK_IDS, DECKS, quarterOf, quartersOf, withHosts } from "./decks.ts";
import type { Door } from "../horde/fence.ts";
import type { Floor } from "./floors.ts";
import { together } from "./effects.ts";
import { familyAt, isPlace, placeDrawings } from "./places.ts";
import { type ActionId, type ArenaBlock, type ArenaSave, type DeckId, type Effect, type Role, WAYS } from "./types.ts";

type Made = Extract<GrowAnswer, { ok: true }>;
/** `floor`, `lead`: the ground of a linked game, and the deck whose streets it has (base.ts). */
export type ArenaFrom = Pick<ArenaSave, "seed" | "relief" | "site" | "decks" | "pieces"> & { floor?: Floor; lead?: DeckId };
/** The effects of two lists, the greater of each. */
const both = (a: readonly Effect[], b: readonly Effect[]): Effect[] => [...a.map((e) => ({ ...e, n: Math.max(e.n, ...b.filter((o) => o.id === e.id && o.what === e.what).map((o) => o.n)) })), ...b.filter((o) => !a.some((e) => e.id === o.id && e.what === o.what))];
export interface Dealt { target: string; deck: DeckId; name: string; roles: readonly Role[]; does: readonly Effect[]; quarter: string }
export interface ArenaHouseAt extends House { target: string; deck: DeckId | null; roles: readonly Role[]; does: readonly Effect[] }
export interface ArenaStage extends OutpostStage {
  houses: ArenaHouseAt[];
  ways: { x: number; y: number }[];
  /** The dry grass and the plants. */
  grass: { x: number; y: number }[];
  /** The two tiles of the way out, on the other side. */
  out: { x: number; y: number }[];
  tall: number;
  age: number;
  /** Buildings asked for, streets apart. */
  blocks: number;
  /** Of a linked game (walled.ts): the tiles within its fence; its doors: what comes in, what goes out, then those of the monsters. */
  yard?: { x: number; y: number }[];
  doors?: Door[];
}
/** Tiles from the middle where one may point, and that nothing passes. */
export const FAR_AT = 38, REACH = 54;
/** Where the blocks of a deck go by themselves, each deck on its own side: how far out, so much farther with each one, how far off that line (radians, tiles). A dungeon spreads out, an outpost keeps close together. */
const SPREAD: Record<ActionId, { near: number; wider: number; turn: number; off: number }> = {
  dungeon: { near: 13, wider: 2.2, turn: 0.62, off: 3 }, mission: { near: 17, wider: 0.25, turn: 0.12, off: 4 },
  fire: { near: 8, wider: 1.5, turn: 0.34, off: 2 }, haul: { near: 9, wider: 1.5, turn: 0.34, off: 2 }, feast: { near: 8, wider: 1.4, turn: 0.38, off: 2 },
};
/** An arena that is played: tiles wanted between two buildings, and lines at most each way. */
const ROOMY = { room: 6, most: 14 };
/** Tiles from all that stands, from which a street and a square come first. */
const APART = 8;
type Unit = Parameters<typeof researchGrow>[1]["units"][number];
const ONE = { bias: "reach", targetFirst: true, steps: 1 } as const, WIDE: Unit = { ...ONE, target: "", way: "wide", group: 8 }, PLAZA: Unit = { ...ONE, target: "", way: "plaza", group: 5 };
const GROUNDS = ["", "forest_folk", "reed_fishers", "high_miners", "coast_salters", "foundry_hills", "relay_station", "launchsite"];

/** Lent to decks that are all dungeons and outposts: a court and its ground are of a town, the youngest one. */
const LENT = DECK_IDS.filter((d) => !isPlace(DECKS[d].from)).sort((a, b) => QUARTERS[DECKS[a].from].age - QUARTERS[DECKS[b].from].age)[0];
/** The decks whose drawings an arena of these is drawn with. */
export const kitDecksOf = (decks: readonly DeckId[]): DeckId[] => decks.flatMap(quartersOf).every(isPlace) ? [...decks, LENT] : [...decks];

export class ArenaGrowing {
  readonly blocks: ArenaBlock[] = [];
  readonly dealt = new Map<string, Dealt>();
  readonly family: Family;
  /** The age the engine is asked at, and the quarter whose court and ground are laid. */
  readonly age: number;
  readonly base: string;
  readonly quarters: string[];
  private made!: Made;
  private start: Made;
  private done: { kind: string; n: number }[] = [];
  /** What stood before each block, to take it away. */
  private past: { made: Made; done: { kind: string; n: number }[] }[] = [];
  private land: number[];
  private site?: string;
  private floor?: Floor;
  /** The quarter whose streets are laid, if it is not that of the court. */
  private streets?: string;
  /** The block each tile was laid for. */
  private owner = new Map<string, number>();
  readonly seed: number;
  readonly decks: DeckId[];

  constructor({ seed, relief, site, decks, pieces, floor, lead }: ArenaFrom) {
    this.seed = seed, this.site = site, this.floor = floor, this.streets = lead && !isPlace(DECKS[lead].from) ? DECKS[lead].from : undefined, this.decks = [...decks];
    for (const target of pieces) for (const deck of decks) {
      const p = DECKS[deck].pieces.find((p) => p.target === target);
      const had = this.dealt.get(target);
      // (a kind of two decks does what both say; the same deck twice says it once)
      if (p && had?.deck === deck) continue;
      if (p && had) this.dealt.set(target, { ...had, roles: [...new Set([...had.roles, ...p.roles])], does: both(had.does, p.does) });
      else if (p) this.dealt.set(target, { target, deck, name: p.name, roles: p.roles, does: p.does, quarter: quarterOf(deck, target) });
    }
    const kinds: Record<string, SiteKind> = {};
    for (const { target, quarter } of this.dealt.values()) {
      const own = familyAt(quarter);
      for (const k of withHosts(quarter, [target])) if (!Object.values(own.courts).includes(k)) kinds[k] ??= own.kinds[k];
    }
    const oldest = Math.max(1, ...Object.values(kinds).map((k) => k.age)), towns = [...new Set(kitDecksOf(decks).flatMap(quartersOf))].filter((q) => !isPlace(q)), fit = towns.filter((q) => QUARTERS[q].age >= oldest), able = fit.length ? fit : towns;
    this.age = Math.min(...able.map((q) => QUARTERS[q].age));
    const bases = able.filter((q) => QUARTERS[q].age === this.age);
    this.base = bases.includes(this.streets!) ? this.streets! : bases[Math.abs(seed) % bases.length];
    this.quarters = [...new Set([this.base, ...[...this.dealt.values()].map((d) => d.quarter), ...decks.flatMap(quartersOf)])];
    const family = familyWith(kinds, QUARTERS[this.base].family.courts, MANNERS), bodies = Object.assign({}, ...this.quarters.filter(isPlace).map((q) => familyAt(q).bodies)) as Family["bodies"];
    this.family = { ...family, bodies: { ...family.bodies, ...Object.fromEntries(Object.entries(bodies).filter(([k]) => Object.hasOwn(kinds, k))) } };
    this.land = landOf("arena" as Parameters<typeof landOf>[0], seed, relief as DungeonRelief, REACH);
    const start = researchGrow(this.age, this.ask([]), this.family);
    if (!start.ok) throw new Error(`arena ${seed}: no start`);
    this.start = start, this.reset();
  }
  private ask = (units: Parameters<typeof researchGrow>[1]["units"]) => ({ config: "", seed: this.seed, reach: REACH, blocked: [], units, land: this.land });
  private reset(): void {
    this.made = this.start, this.done = [], this.blocks.length = this.past.length = 0, this.owner.clear();
  }

  /** Where a block goes by itself: on the side of its deck, by the manner of its game. */
  aimOf(target: string): [number, number] {
    const deck = this.dealt.get(target)?.deck ?? this.decks[0], i = this.decks.indexOf(deck), had = this.blocks.filter((b) => this.dealt.get(b.target)?.deck === deck).length;
    const { near, wider, turn, off } = SPREAD[DECKS[deck].game], rng = subRng(this.seed, `aim ${deck} ${had}`), sway = (most: number) => (rng() * 2 - 1) * most;
    const a = (this.seed % 360) * Math.PI / 180 + i * 2 * Math.PI / this.decks.length + sway(turn), far = Math.min(FAR_AT, near + had * wider + sway(off));
    return [Math.round(Math.cos(a) * far + sway(off)), Math.round(Math.sin(a) * far + sway(off))];
  }
  /** Tiles from there to the nearest that stands. */
  private farFrom([x, y]: [number, number]): number {
    let d = Infinity;
    for (const [a, b] of this.made.grown) d = Math.min(d, Math.hypot(a - x, b - y));
    return d;
  }
  /** One block more, at its place if one is asked for: how far it stands from there (tiles); false: there is no room. The streets come with the blocks. */
  add({ target, at }: ArenaBlock): { far: number } | false {
    const road = WAYS.includes(target);
    if (!road && !this.dealt.has(target)) return false;
    const n = this.blocks.length, k = at ? Math.min(1, FAR_AT / Math.max(1, Math.hypot(...at))) : 1;
    const aim: [number, number] = at ? [Math.round(at[0] * k), Math.round(at[1] * k)] : this.aimOf(target), was = { made: this.made, done: this.done };
    const grow = (units: Unit[], more: { flag?: [number, number]; heart?: [number, number] }) => {
      const { names, grown, closed, relief } = this.made;
      const next = researchGrow(this.age, { ...this.ask(units), from: { names, grown, closed, relief, done: this.done }, ...more }, this.family);
      return next.ok && next.steps.length ? { next, far: at ? Math.min(...next.steps.map((s) => Math.hypot(s.cell[0] - at[0], s.cell[1] - at[1]))) : 0 } : null;
    };
    // the streets first: a long one and a square to a new side, then a piece with every other block
    const lay = (units: Unit[]) => {
      const got = grow(units, { flag: aim });
      if (got) this.made = got.next, this.done = [...this.done, ...units.map((u) => ({ kind: u.way!, n: 1 }))];
      return got;
    };
    if (road) {
      const got = lay(target === "way" ? [WIDE, WIDE] : [WIDE, PLAZA]);
      if (!got) return false;
      return this.past.push(was), this.blocks.push({ target, at }), { far: got.far };
    }
    const away = this.farFrom(aim);
    if (away > APART) lay([...Array.from({ length: Math.min(4, Math.ceil(away / 7)) }, () => WIDE), PLAZA]);
    else if (n % 2) lay([WIDE]);
    const unit = [{ ...ONE, target }];
    let best = grow(unit, { flag: aim });
    if (at && (!best || best.far > 2)) {
      const heart = grow(unit, { flag: aim, heart: aim });
      if (heart && (!best || heart.far < best.far)) best = heart;
    }
    best ??= grow(unit, {});
    if (!best) return this.made = was.made, this.done = was.done, false;
    for (const s of best.next.steps) this.owner.set(`${s.cell[0]},${s.cell[1]}`, n);
    this.made = best.next, this.done = [...this.done, { kind: target, n: 1 }], this.past.push(was), this.blocks.push({ target, at });
    return { far: best.far };
  }
  /** The arena of these blocks, from the start. */
  grow(blocks: readonly ArenaBlock[]): this {
    const list = [...blocks];
    this.reset();
    for (const b of list) this.add(b);
    return this;
  }
  /** How many buildings, streets apart. */
  get built(): number {
    return this.blocks.filter((b) => !WAYS.includes(b.target)).length;
  }
  undo(): void {
    const was = this.past.pop();
    if (!was) return;
    this.blocks.pop(), this.made = was.made, this.done = was.done;
    for (const [k, n] of this.owner) if (n === this.blocks.length) this.owner.delete(k);
  }

  /** What draws its tiles: each dealt kind by its own quarter, the rest by that of the court, else by any that has it. */
  drawings(kits: Kits, tiny = LIGHT): Drawings {
    const all = new Map(this.quarters.map((q) => [q, isPlace(q) ? placeDrawings(q, tiny) : drawingsOf(q, kits, tiny)])), base = all.get(this.base)!, streets = this.streets ? all.get(this.streets) : undefined, had = new Map<string, Drawings>();
    const owner = new Map([...this.dealt.values()].flatMap((d) => withHosts(d.quarter, [d.target]).map((k): [string, string] => [k, d.quarter])));
    for (const d of this.dealt.values()) owner.set(d.target, d.quarter);
    const of = (name: string): Drawings => {
      let got = had.get(name);
      if (!got) {
        const sort = streets?.layer(name) ?? "";
        got = sort === "path" || sort === "grass" ? streets! : [...all].find(([q, draw]) => owner.get(draw.layer(name)) === q)?.[1] ?? (base.layer(name) ? base : [...all.values()].find((d) => d.layer(name)) ?? base);
        had.set(name, got);
      }
      return got;
    };
    return { layer: (name) => of(name).layer(name), faces: (name, turn) => of(name).faces(name, turn) };
  }

  /** `roomy`: its buildings drawn apart, to be played in; as it is built, a touch asks for the very tile. */
  stage(draw: Drawings, roomy = false, beyond: readonly [number, number][] = []): ArenaStage {
    const things = Object.keys(this.family.kinds).filter((k) => this.family.kinds[k].how === "thing");
    const { made, from } = roomy ? drawnApart([this.made], (name) => things.includes(draw.layer(name)), ROOMY)[0] : { made: this.made, from: null };
    const { tiles, stand, ways, loose } = laySite(this.site ?? GROUNDS[this.age], this.family, this.seed, { made, land: this.land }, draw, REACH, beyond, this.floor);
    const built = stand.filter((s) => Object.hasOwn(this.family.kinds, s.kind) && !Object.values(this.family.courts).includes(s.kind));
    const houses = housesOf(built).map((h): ArenaHouseAt => {
      const d = this.dealt.get(h.kind), mine = h.cells.map((c) => `${c.x},${c.y}`).map((k) => this.owner.get(from?.get(k) ?? k)).filter((i) => i !== undefined && this.blocks[i].target === h.kind);
      return { ...h, target: h.kind, deck: d?.deck ?? null, roles: d?.roles ?? [], does: together(d?.does ?? [], Math.max(1, new Set(mine).size)) };
    }).filter((h) => h.does.length);
    // the court the arena starts with: a well and a place to mend
    const court = this.family.courts[this.age], yard = [...made.grown, ...made.closed].filter(([, , n]) => draw.layer(made.names[n]) === court);
    const cells = [...new Map(yard.map(([x, y]) => [`${x},${y}`, { x, y }])).values()];
    if (cells.length) houses.push({ kind: court, cells, top: 0.2, target: court, deck: null, roles: [], does: [{ id: "water", n: 1 }, { id: "heals", n: 1 }] });
    return {
      tiles: inOrder(tiles), entrances: gate(-1, tiles, stand, ways), out: gate(1, tiles, stand, ways), houses, ways: spots(ways), grass: loose.map(({ x, y }) => ({ x, y })),
      tall: Math.max(0, ...stand.map((s) => s.level * LEVEL_Z + s.top)), age: this.age, blocks: this.built,
    };
  }
}
