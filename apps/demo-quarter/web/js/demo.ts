/**
 * The demonstrator without its page: the rules of the game where nothing costs, waits or is locked, and the one quarter
 * of the world placed, enlarged, steered and taken apart by the actions of the game. No growth of its own: the reducer
 * asks, the generator answers (`grow`), as in the game. Pure: tested without a browser.
 *
 *   demo.create("grow_home6", { age: 6, fill: true });   // a new world: its quarter is placed and built by itself
 *   demo.add(id, "ring6"); demo.random(id, 5, 6); demo.stop(id); demo.flag(id, at);
 *   demo.cutPlan(id, unit, (plan) => demo.demolish(id, plan.units));
 *   demo.resize(total, 6);                                 // what a size button asks: empty, go on, or anew
 *   demo.removals(id); demo.demolishKind(id, "ring6");   // one building of a kind, when the game lets it leave
 *   demo.additions(id, 6);                                 // the pieces the list may add now, and why not
 */
import { counted, isWayKind } from "../../../../libs/engine/game/growFree.ts";
import { askUnits, nextAsk, startAsk } from "@iso-engine/game/growLand.ts";
import { roomContext } from "@iso-engine/game/quarterRoom.ts";
import { sizeOf } from "@iso-engine/game/levels.ts";
import { growFinal } from "@iso-engine/game/growLimits.ts";
import { cutAsk, cutLoss, growRemovable, stillFits } from "@iso-engine/game/growRemove.ts";
import { say as rulesSay } from "@iso-engine/game/rules.ts";
import type { GrowAnswer, GrowAsk, GrowKind, GrowsDef } from "@iso-engine/game/growTypes.ts";
import { reduce } from "@iso-engine/game/state.ts";
import type { Action, BuildDef, GameEvent, GameState, Placed, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import { modelOf } from "@iso-engine/generator/voxelBuilding/placeable/buildingModel.ts";
import { footprintSize } from "@iso-engine/generator/voxelBuilding/placeable/placeable.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { unitsOfTiles } from "@iso-engine/generator/building/grow/shrink.ts";
import { tileKey } from "@iso-engine/game/graph.ts";
import { freeRules } from "../../../../libs/web/gameUi/freePlay.ts";
import { GameSession, type Store } from "../../../../libs/web/gameUi/session.ts";
import { tilesAround } from "../../../../libs/web/gameUi/play/tiles.ts";
import { growsOf, merged, unitsOf } from "@iso-engine/game/growLookup.ts";
import { growRoom, type GrowRoom } from "@iso-engine/game/growRoom.ts";
import { settledOf } from "@iso-engine/game/growPay.ts";

export type Family = "craft" | "home" | "research" | "store";
export const FAMILIES: { id: Family; name: string }[] = [{ id: "craft", name: "Ateliers" }, { id: "home", name: "Maisons" }, { id: "research", name: "Savoir" }, { id: "store", name: "Stockage" }];

/** The builds of a family, the newest first: `grow_home6`, `grow_home5`... */
export function levelsOfFamily(rules: Rules, family: Family): { level: number; def: BuildDef }[] {
  return rules.builds.flatMap((def) => {
    const m = /^grow_([a-z]+)(\d)$/.exec(def.id);
    return m?.[1] === family && def.grows ? [{ level: Number(m[2]), def }] : [];
  }).sort((a, b) => b.level - a.level);
}

/** The rules of the demonstrator: those of the "Tout débloqué" mode, the pieces of the quarters free, at once and open. Adding and demolishing both keep the shape limits of the game (tiers, yards). */
export function demoRules(base: Rules): Rules {
  const rules = freeRules(base);
  for (const b of rules.builds) {
    const g = b.grows;
    if (!g) continue;
    if (g.sizes) g.sizes = g.sizes.map(() => g.max);
    for (const k of g.kinds) {
      k.cost = [], k.seconds = 0;
      delete k.unlock, delete k.dearer;
    }
  }
  return rules;
}

/** The ages a quarter may come from. */
export const AGES = [1, 2, 3, 4, 5, 6];

/** The kinds that are the ground of a quarter (its court, its decorations): they are of the age of the quarter. */
const GROUND_OF = ["FP", "patio2", "patio3", "worker"];

/** What a piece may work as and still be a decoration, and the pieces that give nothing and are buildings all the same. */
const DECOR_WORK = ["jardin", "banc", "street_lamp", "village_well", "pole"];
const TALL = ["cool6", "signal6", "canteen4", "canteen5", "scope", "theatre", "glass", "sky6", "basin5"];

/** The age of each piece, by build: the last figure of its name, or else the first quarter of the family that has it. */
export function kindAges(rules: Rules): Map<string, Map<string, number>> {
  const all = new Map<string, Map<string, number>>();
  for (const f of FAMILIES) {
    const since = new Map<string, number>();
    for (const { level, def } of levelsOfFamily(rules, f.id).reverse()) {
      all.set(def.id, new Map(def.grows!.kinds.map((k) => {
        const figure = /(\d)$/.exec(k.id)?.[1], same = `${k.id} ${k.name}`;
        if (!since.has(same)) since.set(same, level);
        return [k.id, figure ? Number(figure) : GROUND_OF.includes(k.target) ? level : since.get(same)!];
      })));
    }
  }
  return all;
}

/** What a size button asks of a quarter of `have` pieces that was last asked for `wish`, `total` being its own count (0: empty): take everything down, go on growing from what stands, or make it anew. */
export function sizeRule(total: number, have: number, wish: number | null): "empty" | "grow" | "anew" {
  if (!total) return "empty";
  return total > have && total !== wish ? "grow" : "anew";
}

/** Grows off the page; `done` is called once. */
export type GrowOff = (ask: GrowAsk, done: (answer: GrowAnswer) => void) => void;

export interface Say {
  text: string;
  bad?: boolean;
}

/** What taking some units down of a quarter would do: `units` are all that leave, the one asked for first. */
export interface CutPlan {
  ok: boolean;
  units: number[];
  name: string;
  /** How many leave with it. */
  also: number;
  /** Neighbours built again. */
  again: number;
  why?: string;
}

/** One kind of piece a quarter has: may one leave it now? */
export interface Removal {
  kind: string;
  n: number;
  /** "asking": the generator has not answered yet, or something is being built. "held": it stays, `why` says it. */
  state: "ok" | "asking" | "held";
  why?: string;
}

/** One kind of piece the list offers: may one be added now? "held": not now, `why` says it. */
export interface Addition {
  kind: string;
  state: "ok" | "held";
  why?: string;
}

/** The generator's answers on the room of a quarter, for the key it was asked in (see additions). */
type RoomMemo = { id: number; key: string; answers: Map<string, boolean>; wanted: string[]; asking: boolean; carried: Set<string>; base?: GrowAsk };

export interface DemoParts {
  /** The rules as the server gives them. */
  rules: Rules;
  /** The land, as the rules ask it. */
  view: WorldView;
  /** The ground this game is on: each has its own save. */
  world: string;
  store: Store;
  grow: GrowOff;
  random?: () => number;
  /** Waits a moment between two pieces « au hasard », for each to be seen; absent: none. */
  pause?: (go: () => void) => void;
  /** While true, no piece « au hasard » is ordered: `settle` is called once it is not. */
  hold?: () => boolean;
}

const NO_ROOM = "Pas la place ici : essaie un peu plus loin.";
const TIED = "Ce morceau tient tout le quartier : il ne peut pas partir seul.";
/** Tries of « au hasard » for one piece asked, before it says there is no room left. */
const TRIES = 3;
/** Pieces of a quarter that fills itself. */
export const FILL = 20;
/** Seconds of a step of the rules: next to nothing, no time goes by. */
const STEP = 0.001;
/** Where a new quarter is tried, one spot after the other: the centre, then points round it. */
const SPOTS: Point[] = [[0, 0], [45, 0], [0, 45], [-45, 0], [0, -45], [45, 45], [-45, -45], [45, -45], [-45, 45], [90, 0], [0, 90], [-90, 0]].map(([x, y]) => ({ x, y }));
export class Demo {
  readonly rules: Rules;
  readonly session: GameSession;
  /** The quarter whose sheet is open. */
  open: number | null = null;
  /** Something is to be shown again. */
  onChange: () => void = () => {};
  say: (s: Say) => void = () => {};

  /** The same builds as the game gives them: their first piece. */
  private usual = new Map<string, GrowsDef>();
  private grow: GrowOff;
  private dice: () => number;
  /** Bumped by each new world: a spot found for an older one is dropped. */
  private aims = 0;
  /** Pieces « au hasard » still to order, by quarter, the tries left and the only age they come from. */
  private luck = new Map<number, { left: number; tries: number; age?: number }>();
  /** The count of the size asked last, until the pieces are changed by hand. */
  wished: number | null = null;
  /** The build of the quarter that looks for its place: the world has none meanwhile. */
  making: string | null = null;
  /** The world to give back when its quarter finds no place again. */
  private kept: { state: GameState; open: number | null } | null = null;
  /** The quarters whose next piece « au hasard » waits a moment. */
  private resting = new Set<number>();
  private ages: Map<string, Map<string, number>>;
  private closed = false;
  /** The kinds that found no room, by quarter, until it changes. */
  private full = new Map<number, Set<string>>();
  /** The generator's answers on which kind may leave, for the quarter as it is (see removals). */
  private removable: { key: string; answers: Map<string, number[] | null>; asking: string | null } | null = null;
  /** The generator's answers on the room for each kind of the quarter, as it is (see additions). */
  private room: RoomMemo | null = null;
  /** The tiles of each unit of a quarter, by the building's config. */
  private owned: { key: string; of: Map<string, number | "heart"> } | null = null;

  constructor(private parts: DemoParts) {
    this.rules = demoRules(parts.rules);
    for (const b of parts.rules.builds) if (b.grows) this.usual.set(b.id, b.grows);
    this.ages = kindAges(this.rules);
    this.grow = parts.grow;
    this.dice = parts.random ?? Math.random;
    this.session = new GameSession(this.rules, `demo-${parts.world}`, parts.store, parts.view, { seed: 1 + Math.floor(this.dice() * 1e6) });
    this.session.onEvents = (events) => events.forEach((e) => this.heard(e));
    this.unlock();
  }

  get state(): GameState {
    return this.session.state;
  }
  /** The quarter of the world, if there is one. */
  get town(): Placed | undefined {
    return this.quarters()[0];
  }
  private unlock(): void {
    Object.assign(this.session.state, { age: this.rules.age, unlocks: this.rules.unlocks.map((u) => u.id), player: null });
  }

  /** Another game takes its place: nothing is built nor written any more. */
  close(): void {
    this.closed = true;
    this.luck.clear();
  }

  // ---------- the ages ----------

  ageOf(build: string, kind: string): number {
    return this.ages.get(build)?.get(kind) ?? 1;
  }
  /** The ages a quarter holds pieces of, the newest first. */
  agesIn(build: string): number[] {
    return [...new Set(this.ages.get(build)?.values())].sort((a, b) => b - a);
  }
  /** The quarter of a family for an age: its own, or the one that covers it (knowledge and storage of ages 5 and 6 are one). */
  quarterOf(family: Family, age: number): BuildDef | undefined {
    const levels = levelsOfFamily(this.rules, family);
    return (levels.find((l) => l.level === age) ?? levels.find((l) => this.agesIn(l.def.id).includes(age)))?.def;
  }
  /** The piece a quarter begins with at an age. */
  firstOf(def: BuildDef, age?: number): GrowKind {
    // the free pieces of way are no picture of a quarter
    const kinds = def.grows!.kinds.filter((k) => !k.way), usual = this.usual.get(def.id)!.first, own = kinds.find((k) => k.id === usual);
    if (age === undefined || (own && this.ageOf(def.id, own.id) === age)) return own ?? kinds[0];
    const mine = kinds.filter((k) => this.ageOf(def.id, k.id) === age);
    return mine.find((k) => !GROUND_OF.includes(k.target)) ?? mine[0] ?? own ?? kinds[0];
  }

  // ---------- the quarters ----------

  quarters(): Placed[] {
    return this.state.placed.filter((p) => p.grow && !p.part);
  }
  quarter(id: number | null): Placed | undefined {
    return id === null ? undefined : this.quarters().find((p) => p.id === id);
  }
  def(build: string): BuildDef {
    return this.rules.builds.find((b) => b.id === build)!;
  }
  kinds(p: Placed): GrowKind[] {
    return growsOf(this.rules, p)!.kinds;
  }
  /** The pieces it has, one by one, and those still to come. */
  size(p: Placed): { done: number; coming: number; max: number } {
    const g = growsOf(this.rules, p)!;
    return { done: counted(g, p.grow!.done), coming: counted(g, p.grow!.order?.units ?? []) + (this.luck.get(p.id)?.left ?? 0), max: g.max };
  }
  /** The counts of the three levels of a quarter (small, medium, large): those the game gives it, else one third, two thirds and all of it. */
  levels(p: Placed): number[] {
    const { max } = this.size(p), sizes = this.usual.get(p.build)!.sizes;
    return (sizes?.length === 3 ? sizes : [1, 2, 3].map((n) => Math.ceil(max * n / 3))).map((n) => Math.min(n, max));
  }
  count(p: Placed, kind: string): number {
    return unitsOf(p.grow!.done).filter((k) => k === kind).length;
  }
  /** This kind has no room there: it was ordered in vain, or the generator says so of the quarter as it is, else (not asked yet) as it was. */
  noRoom(id: number, kind: string): boolean {
    if (this.full.get(id)?.has(kind)) return true;
    const p = this.quarter(id), memo = this.room?.id === id ? this.room : null;
    const answer = memo && p && memo.key === this.roomKey(p) ? memo.answers.get(kind) : undefined;
    if (answer !== undefined) return !answer;
    return !!memo?.carried.has(kind);
  }
  /** A building (it houses, stores, works or stands tall) or a decoration (a garden, lamps, a bench...). */
  groupOf(k: GrowKind): "building" | "decor" {
    const { work, beds, capacity, hands } = k.gives ?? {};
    const useful = !!(beds || capacity || hands || (work && !DECOR_WORK.includes(work.build)));
    return useful || TALL.includes(k.id) ? "building" : "decor";
  }

  // ---------- a new world ----------

  /** A new world: the old one goes, and a quarter of this build is placed by itself, at the first spot the rules and the generator take. `fill`: it fills itself with the pieces of its age, up to this count (true: FILL). */
  create(build: string, { age, fill = false }: { age?: number; fill?: boolean | number } = {}): void {
    this.remake(build, age, fill, null);
  }

  private remake(build: string, age: number | undefined, fill: boolean | number, kept: Demo["kept"]): void {
    this.empty();
    this.kept = kept, this.making = build;
    this.wished = typeof fill === "number" ? fill : null;
    const def = this.def(build);
    // the rules build its first piece by themselves
    if (this.usual.get(build)?.first) def.grows!.first = this.firstOf(def, age).id;
    this.seek(this.aims, build, age, fill, [...SPOTS]);
    // a quarter made again stays in sight until the new one stands
    if (!kept) this.settle();
  }

  /** What a size button asks of the quarter (see sizeRule): `total` pieces (0: its heart and its first piece), those to come of `age`. A newer ask replaces the older one. */
  resize(total: number, age?: number): void {
    const p = this.town, build = p?.build ?? this.making;
    if (!build) return;
    if (p) {
      // the piece in hand is finished, the others to come are asked anew
      const have = counted(growsOf(this.rules, p)!, [...p.grow!.done, ...p.grow!.order?.units ?? []]);
      if (sizeRule(total, have, this.wished) === "grow") {
        this.luck.delete(p.id);
        this.wished = total;
        return this.random(p.id, total - have, age);
      }
    }
    this.remake(build, age, total, p ? { state: structuredClone(this.state), open: this.open } : this.kept);
    this.wished = total;
    this.onChange();
  }

  /** Looks at the spots one after the other: the first that the rules and the generator take is built. */
  private seek(n: number, build: string, age: number | undefined, fill: boolean | number, spots: Point[]): void {
    if (n !== this.aims) return;
    const at = spots.shift();
    if (!at) {
      if (this.kept) Object.assign(this.session.state, this.kept.state), this.open = this.kept.open, this.kept = null, this.settle();
      this.making = this.wished = null;
      return void this.say({ text: NO_ROOM, bad: true });
    }
    const { state, rules } = this, { view } = this.parts;
    const cells = tilesAround({ size: footprintSize, modelOf }, modelOf(this.def(build), state.nextId, state.age)!, { x: at.x + 0.5, y: at.y + 0.5 }), [{ x, y }] = cells;
    const refused = reduce(state, { type: "place", build, x, y, r: 0, cells }, rules, view).events.some((e) => e.type === "refused");
    const ask = refused ? null : startAsk(state, rules, view.growLand?.(state), build, 0, cells);
    if (!ask) return this.seek(n, build, age, fill, spots);
    this.grow(ask, (answer) => {
      // a newer world took its place meanwhile
      if (n !== this.aims) return;
      if (answer.ok) this.build(build, cells, age, fill);
      else this.seek(n, build, age, fill, spots);
    });
  }

  /** Places the quarter at the spot the rules and the generator took; it is its sheet that opens. */
  private build(build: string, cells: Point[], age: number | undefined, fill: boolean | number): void {
    const [{ x, y }] = cells, id = this.state.nextId;
    this.making = null;
    if (!this.act({ type: "place", build, x, y, r: 0, cells })) return;
    this.act({ type: "work", id, dt: 1 });
    this.open = id, this.kept = null;
    if (fill !== false) {
      const g = this.def(build).grows!, left = Math.min(fill === true ? FILL : fill, g.max) - (g.first ? 1 : 0);
      if (left > 0) this.luck.set(id, { left, tries: left * TRIES, age });
    }
    this.settle();
  }

  // ---------- its pieces ----------

  add(id: number, kind: string): boolean {
    const p = this.quarter(id);
    if (!p) return false;
    const { done, coming, max } = this.size(p);
    if (done + coming >= max && !isWayKind(growsOf(this.rules, p), kind)) return this.say({ text: `Ce quartier est complet : ${max} morceaux.`, bad: true }), false;
    const no = this.additions(id, this.ageOf(p.build, kind)).find((a) => a.kind === kind);
    if (no?.state === "held") return this.say({ text: no.why!, bad: true }), false;
    this.wished = null;
    const ok = this.act({ type: "growOrder", id, units: merged([...unitsOf(p.grow!.order?.units ?? []), kind]) });
    this.settle();
    return ok;
  }

  /** Pieces drawn one after the other; `age`: of this age only. */
  random(id: number, n: number, age?: number): void {
    const p = this.quarter(id);
    if (!p) return;
    const { done, coming, max } = this.size(p), left = Math.min(n, max - done - coming);
    if (left <= 0) return this.say({ text: `Ce quartier est complet : ${max} morceaux.`, bad: true });
    const was = this.luck.get(id);
    this.luck.set(id, { left: (was?.left ?? 0) + left, tries: (was?.tries ?? 0) + left * TRIES, age });
    this.settle();
  }
  /** Pieces « au hasard » still to come. */
  lucky(id: number): number {
    return this.luck.get(id)?.left ?? 0;
  }
  /** No more pieces « au hasard »: the one that grows now is finished. */
  stop(id: number): void {
    if (this.luck.delete(id)) this.wished = null, this.onChange();
  }

  /** What the game lets a quarter take now: judged as an order would be, with the places, the branches, the trades and the pieces asked first. */
  private judged(p: Placed): GrowRoom {
    return growRoom(growsOf(this.rules, p)!, p.grow!.done, p.grow!.order?.units ?? [], this.state.unlocks, sizeOf(this.def(p.build), p), roomContext(this.state, this.rules, p, this.parts.view));
  }
  /** Why the game refuses one more of `k`, in its own words; undefined when it gave no reason of its quarters. */
  private refusal(p: Placed, k: GrowKind, room: GrowRoom): string | undefined {
    const r = room.kinds.find((x) => x.id === k.id)!, g = growsOf(this.rules, p)!, q = room.quarter, quoted = (names: string[]) => names.map((n) => `« ${n} »`).join(" ou ");
    if (!r.why) return undefined;
    const code = r.why === "near" ? k.near === "water" ? "grow_near_water" : "grow_near_ore" : `grow_${r.why}`;
    return rulesSay(this.rules, code, {
      name: k.name, branch: k.branch ? (g.family && this.rules.settings.quarters?.branches[g.family]?.[k.branch]) || k.branch : "",
      used: q?.places.used ?? 0, max: q?.places.max ?? room.max, n: r.why === "full" ? room.max : q?.trades?.used ?? 0,
      asks: quoted(r.asks ?? []), keys: quoted(g.kinds.filter((x) => x.opens === "branch").map((x) => x.name)), have: r.people?.have ?? 0, need: r.people?.need ?? "",
    });
  }

  /** The kinds a quarter may take next, of `age` when some are allowed: another age comes only when the chosen one has nothing left the game allows (some tiers need older pieces). */
  private offers(p: Placed, age?: number): string[] {
    const { next } = this.judged(p);
    const open = next.filter((k) => !this.noRoom(p.id, k)), of = open.filter((k) => age === undefined || this.ageOf(p.build, k) === age);
    return of.length ? of : open;
  }

  /** The next piece « au hasard » when drawn: one the game lets come now, the newest ones more often, or of one age only. */
  private draw(p: Placed, age?: number): string | undefined {
    const ids = this.offers(p, age);
    if (!ids.length) return undefined;
    const weight = ids.map((id) => 3 ** (this.ageOf(p.build, id) - 6));
    let at = this.dice() * weight.reduce((a, w) => a + w, 0);
    return ids.find((_, i) => (at -= weight[i]) < 0) ?? ids.at(-1);
  }

  /** Something grows or leaves now: an order or a cut in hand. */
  busy(id: number): boolean {
    const g = this.quarter(id)?.grow;
    return !!g && (!!g.order || !!g.cut);
  }

  flag(id: number, at: Point | null): void {
    // a kind with no room toward the last flag may find some toward this one
    if (this.act({ type: "growFlag", id, at: at && { x: Math.floor(at.x), y: Math.floor(at.y) } })) this.full.delete(id);
    this.room = null;
    this.settle();
  }

  // ---------- taking pieces down ----------

  /** The tiles of each unit of a quarter, from the counts the rules keep for the last ones (the last tiles of `grown` are theirs, in order). */
  private unitCells(p: Placed): Point[][] {
    const n = unitsOf(p.grow!.done).length, out: Point[][] = Array.from({ length: n }, () => []);
    if (!n) return out;
    const counts = (p.grow!.tiles ?? []).slice(-n), first = n - counts.length;
    let at = p.grow!.grown.length;
    for (let k = counts.length - 1; k >= 0; k--) {
      out[first + k] = p.grow!.grown.slice(at - counts[k], at).map(([x, y]) => ({ x, y }));
      at -= counts[k];
    }
    return out;
  }

  /** The unit and the later units that touch it, and those touching them in turn: what can only leave with it. */
  private leaving(p: Placed, unit: number): number[] {
    const cells = this.unitCells(p), group = new Set([unit]), touch = (a: Point[], b: Point[]) => a.some((c) => b.some((d) => Math.abs(c.x - d.x) <= 1 && Math.abs(c.y - d.y) <= 1));
    for (let grew = true; grew;) {
      grew = false;
      cells.forEach((cs, j) => {
        if (j > unit && !group.has(j) && [...group].some((i) => touch(cells[i], cs))) group.add(j), grew = true;
      });
    }
    return [...group].sort((a, b) => a - b);
  }

  /** What taking this unit down would take with it: asked of the generator, nothing changes. `done` is called once. */
  cutPlan(id: number, unit: number, done: (plan: CutPlan) => void): void {
    const p = this.quarter(id), name = p ? this.nameOfUnit(p, unit) : "";
    const plan = (ok: boolean, units: number[], extra: Partial<CutPlan> = {}): CutPlan => ({ ok, units, name, also: Math.max(0, units.length - 1), again: 0, ...extra });
    if (!p?.grow) return done(plan(false, [unit], { why: "Ce morceau n’existe plus." }));
    if (this.busy(id)) return done(plan(false, [unit], { why: "Attends la fin du chantier." }));
    const was = this.shape(p), { state, rules } = this;
    // the answer is for the quarter as it is asked: a change meanwhile makes it void
    const finish = (out: CutPlan) => done(this.shape(this.quarter(id)) === was ? out : plan(false, [unit], { why: "Le quartier a changé : essaie encore." }));
    // the reason of the game, as the window of the game says it
    const refused = (units: number[]): string | null => {
      const no = cutLoss(state, this.rules, p, units).why;
      return no ? rulesSay(rules, no.code, no.vars) : null;
    };
    const ask = (units: number[], then: (undone: { out: number[]; tiles: number[]; again: number[] } | null) => void) => {
      const a = cutAsk(state, rules, this.parts.view.growLand?.(state), p, units);
      this.grow(a, (answer) => then(answer.ok && answer.undone && stillFits(a, answer) ? answer.undone : null));
    };
    const why = refused([unit]);
    if (why) return finish(plan(false, [unit], { why }));
    ask([unit], (undone) => {
      if (undone) return finish(plan(true, [...undone.out], { also: undone.out.length - 1, again: undone.again.length }));
      const group = this.leaving(p, unit);
      if (group.length < 2) return finish(plan(false, [unit], { why: TIED }));
      const no = refused(group);
      if (no) return finish(plan(false, [unit], { why: no }));
      ask(group, (more) => finish(more ? plan(true, [...more.out], { also: more.out.length - 1, again: more.again.length }) : plan(false, [unit], { why: TIED })));
    });
  }

  /** The kind of a unit of a quarter, by its name. */
  private nameOfUnit(p: Placed, unit: number): string {
    const kind = unitsOf(p.grow!.done)[unit];
    return this.kinds(p).find((k) => k.id === kind)?.name ?? kind ?? "";
  }

  /** What the quarter is as far as a cut goes: its pieces and cuts, and its grown tiles. */
  private shape(p?: Placed): string {
    return JSON.stringify(p && [p.grow!.done, p.grow!.cuts ?? 0, p.grow!.grown.length]);
  }

  /** Takes these units of the quarter down, as the rules and the generator allow. */
  demolish(id: number, units: number[]): boolean {
    const p = this.quarter(id);
    this.luck.delete(id);
    if (!p?.grow || this.busy(id)) return false;
    this.wished = null;
    const ok = this.act({ type: "growRemove", id, units });
    this.full.delete(id);
    if (this.room?.id === id) this.room = null;
    this.settle();
    return ok;
  }

  /**
   * For each kind a quarter has: may one unit of it leave now? The game judges first (`cutLoss`), then the generator is
   * asked, one kind at a time, for the unit that would leave. Nothing is asked while a piece grows or leaves, nor
   * while « au hasard » still draws pieces: every kind is "asking" then.
   */
  removals(id: number): Removal[] {
    const p = this.quarter(id);
    if (!p?.grow) return [];
    const every = growRemovable(this.rules, p);
    if (this.busy(id) || this.lucky(id) > 0) return every.map(({ kind, n }): Removal => ({ kind, n, state: "asking" }));
    const memo = this.answersOf(p), all = settledOf(p);
    // the answers are asked after this run, never in its middle
    queueMicrotask(() => this.askNext(id));
    return every.map(({ kind, n, why }): Removal => {
      const no = cutLoss(this.state, this.rules, p, [all.findLastIndex((x) => x === kind)]).why ?? why;
      if (no) return { kind, n, state: "held", why: rulesSay(this.rules, no.code, no.vars) };
      if (!memo.answers.has(kind)) return { kind, n, state: "asking" };
      return memo.answers.get(kind) ? { kind, n, state: "ok" } : { kind, n, state: "held", why: rulesSay(this.rules, "grow_cut_shape") };
    });
  }

  /** Takes one building of a kind down, when `removals` says it may leave; otherwise says why. */
  demolishKind(id: number, kind: string): boolean {
    const r = this.removals(id).find((x) => x.kind === kind);
    if (!r) return false;
    if (r.state !== "ok") {
      if (r.why) this.say({ text: r.why, bad: true });
      return false;
    }
    const out = this.removable?.answers.get(kind);
    return !!out && this.demolish(id, out);
  }

  /** The answers kept for a quarter as it is: a change of its pieces, cuts or tiles starts them anew. */
  private answersOf(p: Placed): { key: string; answers: Map<string, number[] | null>; asking: string | null } {
    const key = this.keyOf(p);
    if (this.removable?.key !== key) this.removable = { key, answers: new Map(), asking: null };
    return this.removable;
  }

  private keyOf(p: Placed): string {
    return `${p.id}:${this.shape(p)}`;
  }

  /** Asks the generator about the next kind not answered yet: one at a time, the next one once an answer came. */
  private askNext(id: number): void {
    const p = this.quarter(id), memo = this.removable;
    if (!p?.grow || !memo || memo.asking !== null || this.closed || this.busy(id) || this.lucky(id) > 0 || memo.key !== this.keyOf(p)) return;
    const all = settledOf(p), unitOf = (kind: string) => all.findLastIndex((x) => x === kind);
    const next = growRemovable(this.rules, p).find(({ kind, why }) => !memo.answers.has(kind) && !(cutLoss(this.state, this.rules, p, [unitOf(kind)]).why ?? why));
    if (!next) return;
    const ask = cutAsk(this.state, this.rules, this.parts.view.growLand?.(this.state), p, [unitOf(next.kind)], true);
    memo.asking = next.kind;
    this.grow(ask, (answer) => {
      memo.asking = null;
      const now = this.quarter(id);
      // an answer for an old quarter, an old world or a closed demo is dropped
      if (this.closed || this.removable !== memo || !now || memo.key !== this.keyOf(now)) return;
      // one building leaves: the unit the generator takes out, when it fits where the quarter is
      const out = answer.ok && answer.undone && answer.undone.out.length === 1 && stillFits(ask, answer) ? answer.undone.out : null;
      memo.answers.set(next.kind, out);
      this.onChange();
      this.askNext(id);
    });
  }

  /** The room asked for a quarter as it is: its pieces, cuts, tiles and flag. */
  private roomKey(p: Placed): string {
    return this.keyOf(p) + JSON.stringify(p.grow?.flag ?? null);
  }

  /** The room memo of a quarter as it is asked: a new key starts it anew, its former "no" answers are carried over until answered. */
  private roomOf(p: Placed): RoomMemo {
    const key = this.roomKey(p), old = this.room?.id === p.id ? this.room : null;
    if (old?.key === key) return old;
    const carried = new Set(old?.carried);
    for (const [k, ok] of old?.answers ?? []) ok ? carried.delete(k) : carried.add(k);
    return (this.room = { id: p.id, key, answers: new Map(), wanted: [], asking: false, carried });
  }

  /**
   * The pieces a quarter's list offers for an age, one by one: may one be added now, and if not, why. The game judges
   * first (the quarter, its maximum, its tiers, the pieces that must come before); then the generator is asked, one
   * kind at a time, whether there is room on the ground for it, as an order would ask.
   */
  additions(id: number, age: number): Addition[] {
    const p = this.quarter(id);
    if (!p?.grow) return [];
    const g = growsOf(this.rules, p)!, units = p.grow.order?.units ?? [], done = p.grow.done;
    // the memo first: the offers read its answers
    const memo = this.roomOf(p), room = this.judged(p), final = growFinal(g, done, units), offered = new Set(this.offers(p, age));
    const named = (kind: string) => g.kinds.find((k) => k.id === kind)?.name ?? kind;
    const byRules = (k: GrowKind): string | undefined => {
      const r = room.kinds.find((x) => x.id === k.id)!;
      if (room.total >= room.max && !k.way) return `Quartier complet : ${room.max} morceaux.`;
      if (final.has(k.id)) return "C’est le maximum pour ce morceau.";
      if (r.can) return undefined;
      const said = this.refusal(p, k, room);
      if (said) return said;
      if (r.limit === 0 && r.opens) return `À partir de ${r.opens} morceaux.`;
      if (room.next.length && room.next.length <= 2) return `Ajoute d’abord ${room.next.map((x) => `« ${named(x)} »`).join(" ou ")}.`;
      return "Ajoute d’abord d’autres morceaux.";
    };
    const listed = g.kinds.filter((k) => this.ageOf(p.build, k.id) === age || offered.has(k.id));
    memo.wanted = listed.filter((k) => !byRules(k)).map((k) => k.id);
    queueMicrotask(() => this.askRoom(id));
    return listed.map((k): Addition => {
      const why = byRules(k);
      if (why) return { kind: k.id, state: "held", why };
      if (this.noRoom(id, k.id)) return { kind: k.id, state: "held", why: "Plus de place autour." };
      return { kind: k.id, state: "ok" };
    });
  }

  /** Asks the generator about the next wanted kind without an answer: one at a time, the next once an answer came. */
  private askRoom(id: number): void {
    const p = this.quarter(id), memo = this.room;
    if (!p?.grow || !memo || memo.id !== id || memo.asking || this.closed || this.busy(id) || this.lucky(id) > 0 || memo.key !== this.roomKey(p)) return;
    const next = memo.wanted.find((k) => !memo.answers.has(k));
    if (!next) return;
    const g = growsOf(this.rules, p)!;
    // the ground is asked once per quarter as it is: the others only change their unit
    const ask = memo.base ? { ...memo.base, units: askUnits(g, [next]) } : nextAsk(this.state, this.rules, this.parts.view.growLand?.(this.state), { ...p, grow: { ...p.grow, order: { units: [{ kind: next, n: 1 }], got: [] } } });
    if (!ask) return;
    memo.base ??= ask;
    memo.asking = true;
    this.grow(ask, (answer) => {
      memo.asking = false;
      const now = this.quarter(id);
      if (this.closed || this.room !== memo || !now || memo.key !== this.roomKey(now)) return;
      memo.answers.set(next, answer.ok && answer.steps.length > 0);
      this.onChange();
      this.askRoom(id);
    });
  }

  /** The unit that owns a tile of a quarter: its neighbour's when it only closes it (a wall, a fence). "heart": the start; null: none. */
  unitOfTile(p: Placed, x: number, y: number, cfg: BuildingConfig): number | "heart" | null {
    const of = this.owners(p, cfg);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const unit = of.get(tileKey(x + dx, y + dy));
      if (unit !== undefined) return unit;
    }
    return null;
  }

  /** The owner of each tile of a quarter, "x,y" of the map, kept while the quarter does not change. */
  private owners(p: Placed, cfg: BuildingConfig): Map<string, number | "heart"> {
    const g = growsOf(this.rules, p)!, key = `${p.id}:${p.grow!.cuts ?? 0}:${p.grow!.grown.length}:${unitsOf(p.grow!.done).length}`;
    if (this.owned?.key === key) return this.owned.of;
    const built = unitsOfTiles(cfg, p.grow!, askUnits(g, unitsOf(p.grow!.done)), p.grow!.tiles);
    const of = new Map<string, number | "heart">([
      ...(built?.start ?? []).map(([x, y]): [string, "heart"] => [tileKey(p.x + x, p.y + y), "heart"]),
      ...(built?.units ?? []).flatMap((cells, i) => cells.map(([x, y]): [string, number] => [tileKey(p.x + x, p.y + y), i])),
    ]);
    this.owned = { key, of };
    return of;
  }

  // ---------- the world ----------

  /** Everything goes: no quarter, no luck, no answer nor wait kept. */
  private empty(): void {
    this.luck.clear(), this.full.clear(), this.removable = null, this.room = null, this.aims++, this.kept = null;
    this.resting.clear();
    this.wished = this.making = null;
    this.open = null;
    this.session.restart({ seed: 1 + Math.floor(this.dice() * 1e6) });
    this.unlock();
    this.session.save();
  }

  restart(): void {
    this.empty();
    this.onChange();
  }

  // ---------- the rules ----------

  private act(a: Action): boolean {
    return !this.session.dispatch(a).some((e) => e.type === "refused");
  }

  /** Steps the rules while a quarter has something to ask the generator, then writes the save. Call it once after a save is read. */
  settle(): void {
    if (this.closed) return;
    for (const [id, luck] of this.luck) {
      if (this.parts.hold?.()) break;
      const p = this.quarter(id);
      if (!p?.grow!.grown.length || p.grow!.order || p.grow!.cut || this.resting.has(id)) continue;
      let kind = luck.left > 0 && luck.tries > 0 ? this.draw(p, luck.age) : undefined;
      // refused all the same: another one is drawn, this one waits until the quarter changes
      while (kind && !this.act({ type: "growOrder", id, units: [{ kind, n: 1 }] })) {
        this.full.set(id, (this.full.get(id) ?? new Set()).add(kind));
        kind = --luck.tries > 0 ? this.draw(p, luck.age) : undefined;
      }
      if (!kind && luck.left > 0) this.say({ text: "Plus de place pour d’autres morceaux.", bad: true });
      // the last one asked for stays until it stands: with no room, another is tried
      if (kind) luck.left--;
      else this.luck.delete(id);
    }
    const waits = (p: Placed) => (!p.grow!.grown.length && !p.grow!.order?.asked) || (p.grow!.order && !p.grow!.order.asked) || (p.grow!.cut && !p.grow!.cut.asked);
    if (this.quarters().some(waits)) this.act({ type: "tick", dt: STEP });
    this.session.save();
    this.onChange();
  }

  private heard(e: GameEvent): void {
    const name = (id: number, kind: string) => this.quarter(id) && this.kinds(this.quarter(id)!).find((k) => k.id === kind)?.name;
    if (e.type === "refused") this.say({ text: e.text, bad: true });
    if (e.type === "growReady") {
      const { session } = this, game = this.state.seed;
      // after the action that asked: the answer is an action too
      queueMicrotask(() => this.grow(e.ask, (answer) => {
        if (this.closed || this.session !== session || this.state.seed !== game || !this.quarter(e.id)) return;
        this.act({ type: "grown", id: e.id, answer });
        const p = this.quarter(e.id);
        // a new quarter with no start: nothing is left to show
        if (p && !p.grow!.grown.length) this.say({ text: NO_ROOM, bad: true }), this.restart();
        else this.settle();
      }));
    }
    if (e.type === "grown" || e.type === "growCut") this.full.delete(e.id);
    // while it fills itself nothing is asked again: an old "no" would shut a piece for good. A piece gone leaves room.
    if ((e.type === "growCut" || e.type === "grown" && this.luck.has(e.id)) && this.room?.id === e.id) this.room = null;
    if (e.type === "grown" && this.parts.pause && this.luck.has(e.id)) {
      const { id } = e, world = this.aims;
      this.resting.add(id);
      // a wait of an older world ends nothing
      this.parts.pause(() => world === this.aims && (this.resting.delete(id), this.settle()));
    }
    if (e.type === "growCutFailed") this.say({ text: "Ce morceau ne peut pas partir : un autre tient à lui.", bad: true });
    if (e.type === "growFailed") {
      const luck = this.luck.get(e.id), kinds = e.units.map((u) => u.kind), tried = this.full.get(e.id) ?? new Set();
      kinds.forEach((k) => tried.add(k));
      this.full.set(e.id, tried);
      // « au hasard » tries another one
      if (luck && --luck.tries > 0) luck.left += kinds.length;
      else this.say({ text: `Plus de place pour « ${name(e.id, kinds[0]) ?? kinds[0]} ». Essaie un autre morceau.`, bad: true });
    }
  }
}
