/**
 * The demonstrator without its page: the rules of the game where nothing costs, waits or is locked, and the quarters
 * placed, enlarged, steered and taken back by the actions of the game. No growth of its own: the reducer asks, the
 * generator answers (`grow`), as in the game. Pure: tested without a browser.
 *
 *   demo.choose("grow_home6"); demo.aim(at); demo.build();   // a place, seen first, then built
 *   demo.add(id, "ring6"); demo.random(id, 5); demo.undo(id); demo.flag(id, at); demo.remove(id);
 */
import { growRoom, growsOf, merged, startAsk, unitsOf } from "@iso-engine/game/growing.ts";
import type { GrowAnswer, GrowAsk, GrowKind, GrowsDef } from "@iso-engine/game/growTypes.ts";
import { reduce } from "@iso-engine/game/state.ts";
import type { Action, BuildDef, GameEvent, GameState, Placed, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import { modelOf } from "@iso-engine/generator/voxelBuilding/placeable/buildingModel.ts";
import { footprintSize } from "@iso-engine/generator/voxelBuilding/placeable/placeable.ts";
import { freeRules } from "../../../../libs/web/gameUi/freePlay.ts";
import { GameSession, type Store } from "../../../../libs/web/gameUi/session.ts";
import { tilesAround } from "../../../../libs/web/gameUi/play/tiles.ts";

export type Family = "craft" | "home" | "research" | "store";
export const FAMILIES: { id: Family; name: string }[] = [{ id: "craft", name: "Ateliers" }, { id: "home", name: "Maisons" }, { id: "research", name: "Savoir" }, { id: "store", name: "Stockage" }];

/** The builds of a family, the newest first: `grow_home6`, `grow_home5`... */
export function levelsOfFamily(rules: Rules, family: Family): { level: number; def: BuildDef }[] {
  return rules.builds.flatMap((def) => {
    const m = /^grow_([a-z]+)(\d)$/.exec(def.id);
    return m?.[1] === family && def.grows ? [{ level: Number(m[2]), def }] : [];
  }).sort((a, b) => b.level - a.level);
}

/** The rules of the demonstrator: those of the "Tout débloqué" mode, and the pieces of the quarters free, at once and all open. */
export function demoRules(base: Rules): Rules {
  const rules = freeRules(base);
  for (const b of rules.builds) {
    const g = b.grows;
    if (!g) continue;
    delete g.tiers;
    if (g.sizes) g.sizes = g.sizes.map(() => g.max);
    for (const k of g.kinds) {
      k.cost = [], k.seconds = 0;
      delete k.unlock, delete k.dearer, delete k.perYard;
    }
  }
  return rules;
}

/** The age a piece comes from: the last figure of its name. */
export const ageOfKind = (k: GrowKind): number => Number(/(\d)$/.exec(k.id)?.[1] ?? 1);

/** Grows off the page; `done` is called once. */
export type GrowOff = (ask: GrowAsk, done: (answer: GrowAnswer) => void) => void;

export interface Say {
  text: string;
  bad?: boolean;
}

/** The place looked at before it is built. */
export interface Place {
  build: string;
  cells: Point[];
  ok: boolean;
  /** Why not. */
  why?: string;
  ask?: GrowAsk;
  answer?: GrowAnswer;
}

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
}

const NO_ROOM = "Pas la place ici : essaie un peu plus loin.";
/** Tries of « au hasard » for one piece asked, before it says there is no room left. */
const TRIES = 3;
/** Seconds of a step of the rules: next to nothing, no time goes by. */
const STEP = 0.001;

export class Demo {
  readonly rules: Rules;
  readonly session: GameSession;
  /** The build in hand, not placed yet. */
  hand: string | null = null;
  place: Place | null = null;
  /** The quarter whose sheet is open. */
  open: number | null = null;
  /** Something is to be shown again. */
  onChange: () => void = () => {};
  say: (s: Say) => void = () => {};

  /** The same builds with the limits of the game: « au hasard » follows them, for a quarter with a bit of everything. */
  private usual = new Map<string, GrowsDef>();
  private grow: GrowOff;
  private dice: () => number;
  private aims = 0;
  /** Pieces « au hasard » still to order, by quarter, and the tries left. */
  private luck = new Map<number, { left: number; tries: number }>();
  /** The kinds that found no room, by quarter, until it changes. */
  private full = new Map<number, Set<string>>();

  constructor(private parts: DemoParts) {
    this.rules = demoRules(parts.rules);
    for (const b of parts.rules.builds) if (b.grows) this.usual.set(b.id, b.grows);
    this.grow = parts.grow;
    this.dice = parts.random ?? Math.random;
    this.session = new GameSession(this.rules, `demo-${parts.world}`, parts.store, parts.view, { seed: 1 + Math.floor(this.dice() * 1e6) });
    this.session.onEvents = (events) => events.forEach((e) => this.heard(e));
    this.unlock();
  }

  get state(): GameState {
    return this.session.state;
  }
  private unlock(): void {
    Object.assign(this.session.state, { age: this.rules.age, unlocks: this.rules.unlocks.map((u) => u.id), player: null });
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
    return { done: unitsOf(p.grow!.done).length, coming: unitsOf(p.grow!.order?.units ?? []).length + (this.luck.get(p.id)?.left ?? 0), max: growsOf(this.rules, p)!.max };
  }
  count(p: Placed, kind: string): number {
    return unitsOf(p.grow!.done).filter((k) => k === kind).length;
  }
  /** This kind found no room there, and nothing changed since. */
  noRoom(id: number, kind: string): boolean {
    return !!this.full.get(id)?.has(kind);
  }

  // ---------- a place ----------

  choose(build: string | null): void {
    this.hand = build, this.place = null, this.aims++;
    if (build) this.open = null;
    this.onChange();
  }

  /** Looks at a place for the build in hand: the rules first, then its first house is grown there. */
  aim(at: Point): void {
    const build = this.hand;
    if (!build) return;
    const { state, rules } = this, { view } = this.parts;
    const cells = tilesAround({ size: footprintSize, modelOf }, modelOf(this.def(build), state.nextId, state.age)!, { x: at.x + 0.5, y: at.y + 0.5 }), [{ x, y }] = cells, n = ++this.aims;
    const refused = reduce(state, { type: "place", build, x, y, r: 0, cells }, rules, view).events.find((e) => e.type === "refused");
    const ask = refused ? null : startAsk(state, rules, view.growLand?.(state), build, 0, cells);
    const place = this.place = { build, cells, ok: false, ...(refused?.type === "refused" ? { why: refused.reason === "ground_taken" ? "Il y a déjà un quartier ici." : refused.text } : {}) } as Place;
    this.onChange();
    if (!ask) return;
    this.grow(ask, (answer) => {
      if (n !== this.aims) return;
      Object.assign(place, { ask, answer, ok: answer.ok }, answer.ok ? {} : { why: NO_ROOM });
      this.onChange();
    });
  }

  /** Builds at the place looked at; its sheet opens. */
  build(): boolean {
    const p = this.place;
    if (!p?.ok) return false;
    const [{ x, y }] = p.cells, id = this.state.nextId;
    this.choose(null);
    if (!this.act({ type: "place", build: p.build, x, y, r: 0, cells: p.cells })) return false;
    this.act({ type: "work", id, dt: 1 });
    this.open = id;
    this.settle();
    return true;
  }

  // ---------- its pieces ----------

  add(id: number, kind: string): boolean {
    const p = this.quarter(id);
    if (!p) return false;
    const { done, coming, max } = this.size(p);
    if (done + coming >= max) return this.say({ text: `Ce quartier est complet : ${max} morceaux.`, bad: true }), false;
    const ok = this.act({ type: "growOrder", id, units: merged([...unitsOf(p.grow!.order?.units ?? []), kind]) });
    this.settle();
    return ok;
  }

  random(id: number, n: number): void {
    const p = this.quarter(id);
    if (!p) return;
    const { done, coming, max } = this.size(p), left = Math.min(n, max - done - coming);
    if (left <= 0) return this.say({ text: `Ce quartier est complet : ${max} morceaux.`, bad: true });
    const was = this.luck.get(id);
    this.luck.set(id, { left: (was?.left ?? 0) + left, tries: (was?.tries ?? 0) + left * TRIES });
    this.settle();
  }

  /** The next piece « au hasard »: one the game would allow at this size, the newest ones more often. */
  private draw(p: Placed): string | undefined {
    const g = growsOf(this.rules, p)!, usual = this.usual.get(p.build)!, tried = this.full.get(p.id);
    const open = usual.kinds.flatMap((k) => k.unlock ? [k.unlock] : []), free = (ids: string[]) => ids.filter((k) => !tried?.has(k));
    const next = free(growRoom({ ...usual, max: g.max }, p.grow!.done, [], open).next), ids = next.length ? next : free(g.kinds.map((k) => k.id));
    const weight = ids.map((id) => 3 ** (ageOfKind(g.kinds.find((k) => k.id === id)!) - 6));
    let at = this.dice() * weight.reduce((a, w) => a + w, 0);
    return ids.find((_, i) => (at -= weight[i]) < 0) ?? ids.at(-1);
  }

  /** The last piece goes: one that is still to come first. */
  undo(id: number): boolean {
    const p = this.quarter(id), units = unitsOf(p?.grow?.order?.units ?? []);
    if (!p) return false;
    if (this.luck.delete(id)) return this.onChange(), true;
    // the one that grows now is not taken back in its middle
    if (units.length > 1 || (units.length && !p.grow!.order!.asked)) {
      const ok = this.act({ type: "growOrder", id, units: merged(units.slice(0, -1)) });
      return this.settle(), ok;
    }
    const n = unitsOf(p.grow!.done).length;
    if (!n || units.length || p.grow!.cut) return false;
    const ok = this.act({ type: "growRemove", id, units: [n - 1] });
    this.settle();
    return ok;
  }

  flag(id: number, at: Point | null): void {
    // a kind with no room toward the last flag may find some toward this one
    if (this.act({ type: "growFlag", id, at: at && { x: Math.floor(at.x), y: Math.floor(at.y) } })) this.full.delete(id);
    this.settle();
  }

  remove(id: number): boolean {
    this.luck.delete(id), this.full.delete(id);
    if (this.open === id) this.open = null;
    const ok = this.act({ type: "dismantle", id });
    // its ground is free for the others
    this.full.clear();
    this.settle();
    return ok;
  }

  /** Everything goes. */
  restart(): void {
    this.luck.clear(), this.full.clear(), this.aims++;
    this.hand = this.place = this.open = null;
    this.session.restart({ seed: 1 + Math.floor(this.dice() * 1e6) });
    this.unlock();
    this.session.save();
    this.onChange();
  }

  // ---------- the rules ----------

  private act(a: Action): boolean {
    return !this.session.dispatch(a).some((e) => e.type === "refused");
  }

  /** Steps the rules while a quarter has something to ask the generator, then writes the save. Call it once after a save is read. */
  settle(): void {
    for (const [id, luck] of this.luck) {
      const p = this.quarter(id);
      if (!p || p.grow!.order || p.grow!.cut) continue;
      const kind = luck.left > 0 && luck.tries > 0 ? this.draw(p) : undefined;
      if (kind) this.act({ type: "growOrder", id, units: [{ kind, n: 1 }] });
      if (!kind || !--luck.left) this.luck.delete(id);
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
        if (this.session !== session || this.state.seed !== game || !this.quarter(e.id)) return;
        this.act({ type: "grown", id: e.id, answer });
        const p = this.quarter(e.id);
        if (p && !p.grow!.grown.length) {
          this.say({ text: NO_ROOM, bad: true });
          this.remove(e.id);
        } else this.settle();
      }));
    }
    if (e.type === "grown" || e.type === "growCut") this.full.delete(e.id);
    if (e.type === "growCutFailed") this.say({ text: "Ce morceau ne peut pas partir : un autre tient à lui.", bad: true });
    if (e.type === "growFailed") {
      const luck = this.luck.get(e.id), kinds = e.units.map((u) => u.kind), tried = this.full.get(e.id) ?? new Set();
      kinds.forEach((k) => tried.add(k));
      this.full.set(e.id, tried);
      // « au hasard » tries another one
      if (luck && --luck.tries > 0) luck.left += kinds.length;
      else this.say({ text: `Plus de place pour « ${name(e.id, kinds[0]) ?? kinds[0]} ». Essaie un autre morceau, ou plante le drapeau ailleurs.`, bad: true });
    }
  }
}

