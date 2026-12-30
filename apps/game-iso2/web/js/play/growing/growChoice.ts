/**
 * What the player wants to take down of a growing building: units chosen on the building or by their kind, the answer
 * of the generator to exactly that, its impact in colours and in numbers. The order leaves a little after the last
 * click (`WAIT`), once the answer is there. The answer shown is the one given to the rules when they ask (`reply`).
 */
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import { askUnits, type GrowGround } from "../../../../../../libs/engine/game/growing/land.ts";
import { cutAsk, type CutLoss, cutLoss, stillFits } from "../../../../../../libs/engine/game/growing/remove.ts";
import type { GrowAnswer, GrowAsk } from "../../../../../../libs/engine/game/growing/types.ts";
import type { Action, GameState, Placed, Rules } from "../../../../../../libs/engine/game/types.ts";
import { unitsOfTiles } from "../../../../../../libs/engine/generator/building/grow/shrink.ts";
import type { BuildingConfig } from "../../../../../../libs/engine/generator/building/types.ts";
import type { LayoutTile } from "../../../../../../libs/engine/generator/building/villageLayout.ts";
import type { GrowOff } from "../../../../../../iso-game/page/growings.ts";
import { growsOf } from "../../../../../../libs/engine/game/growing/lookup.ts";
import { settledOf } from "../../../../../../libs/engine/game/growing/pay.ts";

/** Leaves; built again or closed anew because of it; pointed at; pointed at but cannot leave. */
export const CHOICE_COLORS = { gone: "#ff3020", again: "#ff9a2e", over: "#ffe27a", held: "#6a6a78" };

export interface ChoiceHost {
  state(): GameState | null;
  rules(): Rules | null;
  ground(s: GameState): GrowGround | undefined;
  config(build: string): BuildingConfig | undefined;
  /** The tiles drawn of a building, on the map, and those of an answer, from its start tile. */
  tiles(id: number): readonly LayoutTile[];
  layout(config: string, a: GrowAnswer & { ok: true }): Promise<LayoutTile[]>;
  grow: GrowOff;
  /** Milliseconds; replaced in the tests. */
  now?(): number;
}

/** How long a choice can still be taken back, from the last click. */
export const CUT_WAIT = 3000;
/** Ms after which an answer that did not come is no longer waited for. */
const LOST = 10_000;

export interface ChoiceView {
  /** The next click on the building chooses a piece. */
  picking: boolean;
  units: number[];
  loss: CutLoss | null;
  /** `no_shape`: the building cannot be closed without them. */
  state: "none" | "refused" | "asking" | "ready" | "no_shape";
  /** Tiles left and tiles built again or closed anew. */
  gone: number;
  again: number;
}

type Shown = { key: string; ask: GrowAsk; answer?: GrowAnswer; gone: Set<string>; again: Set<string> };

const lookOf = (t: LayoutTile): string => t.items.map((i) => `${i.key}:${i.up}:${i.ox}:${i.oy}`).join();

export class GrowChoice {
  id: number | null = null;
  picking = false;
  private units: number[] = [];
  /** One unit asked by its kind: another one of the kind does as well. */
  private same = false;
  private over: number | null = null;
  private stamp = "";
  private owned: { key: string; of: Map<string, number> } | null = null;
  private shown: Shown | null = null;
  /** Grows with each change, for who draws it. */
  version = 0;
  /** Where the order goes (the window of the building). */
  send: ((a: Action) => void) | null = null;
  private since = 0;
  private sent = false;
  /** The window shut while the answer was still to come: it goes as soon as it is there. */
  private leaving = false;

  /** Whether the generator takes down these units ("2,5"), on the ground of `testedFor`. */
  private tried = new Map<string, boolean>();
  private testedFor = "";
  private wanted: number[][] = [];
  private testing: number | null = null;
  private turn = 0;

  constructor(private host: ChoiceHost) {}

  /** May these units leave together? Absent: not known yet. */
  takes(units: number[]): boolean | undefined {
    return this.tried.get(`${[...units].sort((a, b) => a - b)}`);
  }

  /** The choices the window offers: each is asked once for the ground as it is, one at a time, off the page. */
  test(choices: number[][]): void {
    const p = this.placed;
    this.wanted = choices.map((u) => [...u].sort((a, b) => a - b));
    if (p?.grow?.grown.length && this.wanted.length) this.testNext(p);
  }

  private testNext(p: Placed): void {
    const s = this.host.state()!, rules = this.host.rules()!, base = cutAsk(s, rules, this.host.ground(s), p, [], false);
    const key = JSON.stringify([p.id, p.grow!.cuts ?? 0, p.grow!.grown.length, base.blocked, base.roads]);
    if (key !== this.testedFor) this.testedFor = key, this.tried.clear(), this.testing = null, this.turn++, this.version++;
    if (this.testing !== null && this.now() - this.testing < LOST) return;
    const units = this.wanted.find((u) => !this.tried.has(`${u}`));
    if (!units) return;
    const turn = ++this.turn, ask = { ...base, undo: { ...base.undo!, out: units, ...(units.length === 1 ? { same: true as const } : {}) } };
    this.testing = this.now();
    this.host.grow(ask, (a) => {
      if (turn !== this.turn) return;
      this.testing = null;
      this.tried.set(`${units}`, a.ok && !!a.undone && stillFits(ask, a));
      this.version++;
      const now = this.placed;
      if (now?.grow?.grown.length) this.testNext(now);
    });
  }

  private get placed(): Placed | undefined {
    return this.id === null ? undefined : this.host.state()?.placed.find((p) => p.id === this.id);
  }

  /** The building whose window is open; null: none. Another one starts anew. */
  open(id: number | null): void {
    this.leaving = false;
    if (id === this.id) return;
    this.id = id, this.picking = false, this.owned = null, this.stamp = "";
    this.tried.clear(), this.testedFor = "", this.wanted = [], this.testing = null, this.turn++;
    this.set([]);
  }

  private set(units: number[], same = false): void {
    this.units = [...units].sort((a, b) => a - b), this.same = same, this.shown = null;
    this.since = this.now(), this.sent = false;
    this.version++;
  }

  private now(): number {
    return this.host.now?.() ?? performance.now();
  }

  /** Seconds before the choice is ordered; null: nothing waits. */
  left(): number | null {
    return this.units.length && !this.sent ? Math.max(0, Math.ceil((this.since + CUT_WAIT - this.now()) / 1000)) : null;
  }

  /** Orders the choice, if the answer is there. */
  private dispatch(): void {
    if (this.sent || !this.send) return;
    const a = this.confirm();
    if (!a) return;
    this.sent = true;
    this.send(a);
  }

  /** The window shuts: what waits goes at once, or as soon as its answer is there. */
  close(): void {
    if (!this.units.length || this.sent) return this.open(null);
    this.leaving = true;
    this.picking = false, this.over = null;
    this.update();
  }

  pick(on: boolean): void {
    this.picking = on, this.over = null;
    this.version++;
  }
  clear(): void {
    this.picking = false, this.over = null;
    this.set([]);
  }

  /** The last unit of a kind, with what is chosen already. */
  less(kind: string): void {
    const p = this.placed, all = p ? settledOf(p) : [], i = all.findLastIndex((k, n) => k === kind && !this.units.includes(n));
    if (i >= 0) this.set([...this.units, i], !this.units.length);
  }

  /** Which unit owns each tile of the building ("x,y" of the map). A tile of the start or of the close belongs to none. */
  private owners(p: Placed): Map<string, number> {
    const g = growsOf(this.host.rules()!, p)!, cfg = this.host.config(p.build), key = `${p.id}:${p.grow!.cuts ?? 0}:${p.grow!.grown.length}`;
    if (this.owned?.key === key) return this.owned.of;
    const all = p.grow!.done.flatMap((u) => Array<string>(u.n).fill(u.kind)), built = cfg && unitsOfTiles(cfg, p.grow!, askUnits(g, all), p.grow!.tiles);
    const of = new Map(built?.units.flatMap((cells, i) => cells.map(([x, y]) => [tileKey(p.x + x, p.y + y), i] as const)) ?? []);
    if (cfg) this.owned = { key, of };
    return of;
  }

  /** The unit a tile belongs to; its neighbour's when it is only a wall or a fence that closes the building. */
  unitAt(x: number, y: number): number | null {
    const p = this.placed;
    if (!p?.grow) return null;
    const of = this.owners(p);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const unit = of.get(tileKey(x + dx, y + dy));
      if (unit !== undefined) return unit;
    }
    return null;
  }

  hover(unit: number | null): void {
    if (unit !== this.over) this.over = unit, this.version++;
  }
  toggle(unit: number): void {
    this.set(this.units.includes(unit) ? this.units.filter((u) => u !== unit) : [...this.units, unit]);
  }

  /** Each frame: the building may have changed since. A unit grown meanwhile only adds itself, a removal changes the places. */
  update(): void {
    const p = this.placed;
    if (!p?.grow) return;
    const stamp = `${p.grow.cuts ?? 0}:${p.grow.redo?.length ?? 0}`;
    if (this.stamp && stamp !== this.stamp) this.set([]);
    this.stamp = stamp;
    if (this.units.length && !this.why()) this.preview(p);
    if (this.units.length && (this.leaving || this.now() - this.since >= CUT_WAIT)) this.dispatch();
    // shut, and nothing left to wait for: sent, or it cannot be done
    if (this.leaving && (this.sent || this.view().state !== "asking")) this.open(null);
  }

  private loss(p = this.placed): CutLoss | null {
    return p && this.units.length ? cutLoss(this.host.state()!, this.host.rules()!, p, this.units) : null;
  }
  private why = () => this.loss()?.why ?? null;

  /** What the generator makes of it, asked once for each choice. */
  private preview(p: Placed): void {
    const s = this.host.state()!, rules = this.host.rules()!, key = `${this.units}|${this.same}|${p.grow!.cuts ?? 0}|${p.grow!.grown.length}`;
    if (this.shown?.key === key) return;
    const ask = cutAsk(s, rules, this.host.ground(s), p, this.units, this.same), shown: Shown = this.shown = { key, ask, gone: new Set(), again: new Set() };
    this.version++;
    this.host.grow(ask, async (answer) => {
      if (this.shown !== shown) return;
      if (answer.ok && answer.undone) {
        const to = new Map((await this.host.layout(ask.config, answer)).map((t) => [tileKey(t.x + p.x, t.y + p.y), t]));
        if (this.shown !== shown) return;
        for (const t of this.host.tiles(p.id)) {
          const k = tileKey(t.x, t.y), next = to.get(k);
          if (!next) shown.gone.add(k);
          else if (lookOf(next) !== lookOf(t)) shown.again.add(k);
        }
        // the one that goes may be another of the kind
        const { out, tiles, again } = answer.undone;
        this.units = [...out], this.same = false;
        shown.key = `${this.units}|false|${key.split("|").slice(2).join("|")}`;
        let from = answer.grown.length - tiles.reduce((a, n) => a + n, 0);
        tiles.forEach((n, i) => {
          if (again.includes(i)) for (const [x, y] of answer.grown.slice(from, from + n)) shown.again.add(tileKey(p.x + x, p.y + y));
          from += n;
        });
      }
      shown.answer = answer;
      this.version++;
    });
  }

  view(): ChoiceView {
    const loss = this.loss(), a = this.shown?.answer;
    const state = !loss ? "none" : loss.why ? "refused" : !a ? "asking" : a.ok ? "ready" : "no_shape";
    return { picking: this.picking, units: this.units, loss, state, gone: this.shown?.gone.size ?? 0, again: this.shown?.again.size ?? 0 };
  }

  /** The colours of the tiles; `kind`: a line of the window pointed at, all its units are lit. */
  colors(kind: string | null): Map<string, string> {
    const out = new Map<string, string>(), p = this.placed;
    if (!p?.grow || !(kind || this.units.length || this.picking && this.over !== null)) return out;
    const of = this.owners(p), all = settledOf(p), s = this.host.state()!, rules = this.host.rules()!;
    const held = this.over !== null && this.picking && !this.units.includes(this.over) && !!cutLoss(s, rules, p, [...this.units, this.over]).why;
    for (const [k, unit] of of) {
      if (this.units.includes(unit)) out.set(k, CHOICE_COLORS.gone);
      else if (this.picking && unit === this.over) out.set(k, held ? CHOICE_COLORS.held : CHOICE_COLORS.over);
      else if (this.over === null && kind && all[unit] === kind) out.set(k, CHOICE_COLORS.over);
    }
    if (this.shown?.answer) {
      for (const k of this.shown.again) out.set(k, CHOICE_COLORS.again);
      for (const k of this.shown.gone) out.set(k, CHOICE_COLORS.gone);
    }
    return out;
  }

  /** Why the piece pointed at cannot leave by itself (a text code), null: it can, or none is. */
  overWhy(): { kind: string; why: CutLoss["why"] } | null {
    const p = this.placed;
    if (!p?.grow || !this.picking || this.over === null) return null;
    const kind = settledOf(p)[this.over];
    return kind === undefined ? null : { kind, why: this.units.includes(this.over) ? null : cutLoss(this.host.state()!, this.host.rules()!, p, [...this.units, this.over]).why };
  }

  /** The ground given back, on the map. */
  freed(): [number, number][] {
    return this.shown?.answer?.ok ? [...this.shown.gone].map((k) => k.split(",").map(Number) as [number, number]) : [];
  }

  /** What to ask of the rules to take them down; null: not ready. The choice stays until they do. */
  confirm(): Action | null {
    if (this.id === null || this.view().state !== "ready") return null;
    this.picking = false, this.over = null, this.version++;
    return { type: "growRemove", id: this.id, units: [...this.units] };
  }

  /** The rules ask the generator: the answer shown, when it still fits. */
  reply(id: number, ask: GrowAsk): GrowAnswer | null {
    const shown = this.shown, a = shown?.answer;
    if (id !== this.id || !ask.undo || !a?.ok || a.undone?.out.join() !== ask.undo.out.join()) return null;
    const same = JSON.stringify([shown!.ask.from?.grown, shown!.ask.undo?.units.length]) === JSON.stringify([ask.from?.grown, ask.undo.units.length]);
    return same && stillFits(ask, a) ? a : null;
  }
}
