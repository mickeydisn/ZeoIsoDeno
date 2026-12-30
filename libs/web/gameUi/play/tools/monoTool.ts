/**
 * The monorail tool in hand: a line drawn while the button is held (left: lay, right: erase), or a signal set by a
 * click, or a line of signals set by a drag along the track. It says what to draw (`MonoShown`, given to the page) and asks the rules; no element of the page, no scene.
 */
import { tileKey } from "@iso-engine/game/roads/graph.ts";
import { bill } from "@iso-engine/game/mono/lay.ts";
import { monoGround } from "@iso-engine/game/mono/look.ts";
import { nextKey, opposite, sections, SIDE_STEP, sidesOf, xyOf } from "@iso-engine/game/mono/net.ts";
import { groundAfter, onGround } from "@iso-engine/game/mono/earth.ts";
import { planLand, planLine } from "@iso-engine/game/mono/plan.ts";
import { holds } from "@iso-engine/game/mono/run.ts";
import type { Mono, MonoLevel, MonoSignal, MonoStep, MonoTile, Side } from "@iso-engine/game/mono/types.ts";
import { stockOf } from "@iso-engine/game/roads/roads.ts";
import { say } from "@iso-engine/game/rules.ts";
import { reduce } from "@iso-engine/game/state.ts";
import type { GameState, Point, Rules, Stack, WorldView } from "@iso-engine/game/types.ts";
import { follow, straightLine } from "../../paths/routing.ts";
import type { GameSession } from "../../games/session.ts";
import { earthBack, type LaidLine } from "../../paths/undo.ts";
import type { RouteHand } from "./route.ts";
import type { HudView } from "../screen/screen.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";

/** What the tool does: draw track, set a signal of one kind, or take signals off. */
export type MonoUse = "track" | "block" | "path" | "remove";

/** What the page draws for the tool. */
export interface MonoShown {
  state: GameState & { mono?: Mono };
  ground(x: number, y: number): number;
  /** The line in hand, all refused when `bad`. */
  steps: MonoStep[];
  bad: boolean;
  /** Tiles refused, or to be erased. */
  red: Point[];
  aim: Point[];
  /** The track tiles of the free sections, one list a colour; those of the sections a train holds. */
  sections: Point[][];
  held: Point[];
  /** The way of each one-way signal: its tile and the next ones. */
  ways: Point[][];
  /** The signals as the click or the drag would leave them. */
  signals?: { key: string; signal: MonoSignal }[];
}

/** A search slower than this (ms) is not made again at once. */
const SLOW_SEARCH = 12, REST = 4, COLOURS = 4;
/** Tiles between two signals of a drag, and most of them at once; tiles an arrow covers after its signal. */
const SPACING = 6, MOST = 100, ARROW = 2;
/** Why the planner found no line, in words. */
const WHY: Record<string, string> = {
  blocked: "Il y a quelque chose sur le trajet.",
  too_far: "C'est trop loin en une fois.",
  no_way: "Pas de chemin possible.",
  steep: "La pente est trop raide.",
  water: "Il faut passer en hauteur au-dessus de l'eau.",
};

/** The words of the rules when they refuse this track, or "". */
function refusal(st: GameState, rules: Rules, view: WorldView, steps: MonoStep[]): string {
  const no = reduce(st, { type: "mono", op: "track", steps }, rules, view).events.find((e) => e.type === "refused");
  return no?.type === "refused" ? no.text : "";
}

const KIND_NAMES = { block: "Feu de section", path: "Feu de trajet", remove: "Retirer un feu" };

/** The exit side of a tile nearest to the pointer (a point on the ground; tile (x, y) spans x to x + 1). */
export function nearSide(tile: MonoTile, at: Point, point: Point): Side {
  const dx = point.x - at.x - 0.5, dy = point.y - at.y - 0.5;
  const score = (s: Side) => SIDE_STEP[s][0] * dx + SIDE_STEP[s][1] * dy;
  return sidesOf(tile.links).reduce<Side>((best, s) => score(s) > score(best) ? s : best, sidesOf(tile.links)[0] ?? 0);
}

/** May a signal stand on this tile? */
export const takesSignal = (tile: MonoTile | undefined): boolean => !!tile && tile.station === undefined && tile.up === undefined && sidesOf(tile.links).length === 2;

/** A click with `kind`: a new signal, another kind, else one way, the other, both, and the first again. */
export function nextSignal(tile: MonoTile, had: MonoSignal | undefined, kind: MonoSignal["kind"], near: Side): MonoSignal {
  if (!had) return { side: near, kind };
  if (had.kind !== kind) return { ...had, kind };
  const [one, two] = sidesOf(tile.links);
  if (had.both) return { side: one, kind };
  return had.side === one ? { side: two, kind } : { side: one, kind, both: true };
}

const point = (key: string): Point => {
  const [x, y] = xyOf(key);
  return { x, y };
};

/** The tiles of track from `from` to `to`, the shortest way, both included; none when they are not joined. */
function wayAlong(mono: Mono, from: string, to: string): string[] {
  const came = new Map([[from, ""]]), open = [from];
  for (let n = 0; n < open.length && !came.has(to) && n < 2000; n++) {
    for (const s of sidesOf(mono.track[open[n]].links)) {
      const next = nextKey(open[n], s);
      if (mono.track[next] && !came.has(next)) came.set(next, open[n]), open.push(next);
    }
  }
  const out: string[] = [];
  for (let k = came.has(to) ? to : ""; k; k = came.get(k)!) out.unshift(k);
  return out;
}

/** The signals of a drag over `keys`: one every `SPACING` tiles, facing the way of the drag; those there are kept. */
export function signalLine(mono: Mono, keys: string[], kind: MonoSignal["kind"], both: boolean): { key: string; signal: MonoSignal }[] {
  const out: { key: string; signal: MonoSignal }[] = [];
  let last = -SPACING;
  keys.forEach((key, i) => {
    if (mono.signals[key]) return void (last = i);
    if (i - last < SPACING || out.length >= MOST || !takesSignal(mono.track[key])) return;
    const side = sidesOf(mono.track[key].links).find((s) => i + 1 < keys.length ? nextKey(key, s) === keys[i + 1] : nextKey(key, s) !== keys[i - 1]);
    if (side === undefined) return;
    out.push({ key, signal: { side, kind, ...(both ? { both: true as const } : {}) } });
    last = i;
  });
  return out;
}

/** The tiles an arrow covers: the signal's, then those its side leads to. */
function wayAfter(mono: Mono, key: string, side: Side): Point[] {
  const out = [point(key)];
  for (let n = 0, at = key, to: Side | undefined = side; n < ARROW && to !== undefined; n++) {
    at = nextKey(at, to);
    const tile = mono.track[at];
    if (!tile) break;
    out.push(point(at));
    const back = opposite(to), sides = sidesOf(tile.links);
    to = sides.length === 4 ? to : sides.find((s) => s !== back);
  }
  return out;
}

export class MonoTool implements RouteHand {
  use: MonoUse = "track";
  level: MonoLevel = "auto";
  /** The "Effacer" switch: the left button erases, as the right one does. */
  erasing = false;
  straight = false;
  /** What the rules ask of the world. */
  view: WorldView = {};
  onNeedBridge: () => void = () => {};
  onLaid: (line: LaidLine) => void = () => {};
  private stroke: { erase: boolean; from: Point; trail: Point[] } | null = null;
  private plan: { key: string; track?: object; steps: MonoStep[]; fresh: string[]; erase: string[]; red: Point[]; why: string; refused: boolean; tip: Parameters<HudView["tip"]>[0] } | null = null;
  private clicked: number | null = null;
  private aimed: { key: string; signal: MonoSignal | null; had: boolean; line?: { key: string; signal: MonoSignal }[] } | null = null;
  /** The signal drag: the tile pressed, the track followed from it. */
  private drag: { from: Point; keys: string[] } | null = null;
  private searchAfter = 0;
  private search: (() => void) | null = null;
  private split: { track?: object; signals?: object; busy: string; lists: Point[][]; held: Point[]; ways: Point[][] } = { busy: "", lists: [], held: [], ways: [] };

  /** `show`: draws (null: nothing); `point`: the point of the ground under the mouse. */
  constructor(private show: (shown: MonoShown | null) => void, private point: () => Point | null) {}

  get drawing(): boolean {
    return !!this.stroke || this.clicked !== null;
  }

  turn(): void {}
  pick(): void {}
  nextKind(): void {}

  start(button: number, tile: Point | null): void {
    if (this.use !== "track") {
      this.drag = tile && button === 0 && this.use !== "remove" ? { from: tile, keys: [] } : null;
      return void (this.clicked = tile ? button : null);
    }
    if (this.stroke && !this.stroke.erase && button === 2) return this.cancel();
    if (tile) this.stroke = { erase: button === 2 || this.erasing, from: tile, trail: [tile] };
  }

  cancel(): void {
    this.stroke = this.plan = this.search = this.aimed = this.drag = null;
    this.clicked = null;
    this.show(null);
  }

  private shown(st: GameState & { mono?: Mono }, more: Partial<MonoShown>): void {
    const ground = monoGround(st, this.view), mono = st.mono;
    // the numbers of the sections a train holds
    const of = mono ? sections(mono) : new Map<string, number>();
    const taken = new Set(mono?.trains.flatMap((t) => holds(mono.track, t)).map((k) => of.get(k)));
    const busy = [...taken].sort().join();
    if (this.split.track !== mono?.track || this.split.signals !== mono?.signals || this.split.busy !== busy) {
      const lists: Point[][] = Array.from({ length: COLOURS }, () => []), held: Point[] = [];
      for (const [key, n] of of) (taken.has(n) ? held : lists[n % COLOURS]).push(point(key));
      const ways = Object.entries(mono?.signals ?? {}).filter(([k, v]) => !v.both && mono!.track[k]).map(([k, v]) => wayAfter(mono!, k, v.side)).filter((w) => w.length > 1);
      this.split = { track: mono?.track, signals: mono?.signals, busy, lists, held, ways };
    }
    const { lists, held, ways } = this.split;
    this.show({ state: st, ground, steps: [], bad: false, red: [], aim: [], sections: lists, held, ways, ...more });
  }

  private each(rules: Rules, list: Stack[]): string {
    return list.map((c) => say(rules, "ui_path_each", { n: c.n, item: nameOf(rules, c.id) })).join(" · ") || say(rules, "ui_path_free");
  }

  /** The price lines of a bill, and what is missing of it. */
  private price(rules: Rules, st: GameState, cost: Stack[]): { gives: string; lacks: string } {
    const gives = cost.map((c) => say(rules, "ui_path_bill", { n: c.n, item: nameOf(rules, c.id), have: stockOf(st, rules, c.id) })).join(" · ");
    const lacks = cost.filter((c) => stockOf(st, rules, c.id) < c.n).map((c) => say(rules, "ui_path_missing", { n: c.n - stockOf(st, rules, c.id), item: nameOf(rules, c.id) })).join(" · ");
    return { gives, lacks };
  }

  update(rules: Rules, s: GameSession, hud: HudView, tile: Point | null, mx: number, my: number): void {
    const st = s.state as GameState & { mono?: Mono }, set = rules.settings.mono;
    if (!set) return;
    if (this.use !== "track") return this.aim(rules, st, hud, tile, mx, my);
    // the mouse left the land: what is drawn stays
    if (this.stroke && !tile) return;
    if (!this.stroke || !tile) {
      this.plan = null;
      this.shown(st, { aim: tile ? [tile] : [] });
      const gives = this.erasing ? "Tiens le clic et glisse sur la voie" : `Au sol : ${this.each(rules, set.ground)}`;
      return hud.tip(tile ? { name: this.erasing ? "Effacer" : "Monorail", gives, more: this.erasing ? [] : [`En hauteur : ${this.each(rules, set.raised)}`], hint: "", far: false, item: null } : null, mx, my);
    }
    this.stroke.trail = follow(this.stroke.trail, tile);
    const { from, erase } = this.stroke;
    const key = JSON.stringify([from, tile, erase, this.straight, this.level, set.ground.concat(set.raised).map((c) => stockOf(st, rules, c.id))]);
    if (key !== this.plan?.key || this.plan.track !== st.mono?.track) {
      const compute = () => {
        const began = performance.now();
        this.plan = { key, track: st.mono?.track, ...(erase ? this.erasePlan(rules, st, tile) : this.linePlan(rules, st, tile)) };
        const took = performance.now() - began;
        this.searchAfter = took > SLOW_SEARCH ? performance.now() + REST * took : 0;
      };
      if (!erase && performance.now() < this.searchAfter) this.search = compute;
      else this.search = null, compute();
    }
    const p = this.plan;
    if (!p) return;
    this.shown(st, { steps: p.steps, bad: p.refused, red: p.red });
    hud.tip(p.tip, mx, my);
  }

  private erasePlan(rules: Rules, st: GameState & { mono?: Mono }, tile: Point) {
    const trail = this.straight ? straightLine(this.stroke!.from, tile) : this.stroke!.trail;
    const red = trail.filter((t) => {
      const there = st.mono?.track[tileKey(t.x, t.y)];
      return there && there.station === undefined;
    });
    const erase = [...new Set(red.map((t) => tileKey(t.x, t.y)))];
    return { steps: [], fresh: [], erase, red, why: "", refused: false, tip: { name: say(rules, "ui_route_erase", { n: erase.length }), gives: "", hint: "", far: true, item: null } };
  }

  private linePlan(rules: Rules, st: GameState & { mono?: Mono }, tile: Point) {
    const none = { steps: [] as MonoStep[], fresh: [] as string[], erase: [] as string[], red: [] as Point[], why: "", refused: false };
    const from = this.stroke!.from;
    const tip = (name: string, gives: string, hint: string) => ({ name, gives, hint, far: !!hint, item: null });
    if (from.x === tile.x && from.y === tile.y) return { ...none, tip: tip("Monorail", "Glisse jusqu'au bout de la voie", "") };
    const got = planLine(planLand(st, rules, this.view), from, tile, { level: this.level, straight: this.straight });
    if ("why" in got) {
      const why = WHY[got.why] ?? say(rules, got.why);
      return { ...none, red: [got.at ?? tile], why, refused: true, tip: tip("Monorail", "", why) };
    }
    const set = rules.settings.mono!, ground = groundAfter(monoGround(st, this.view), got.steps, st.mono?.track);
    const fresh = got.steps.filter((x) => !st.mono?.track[x.key]);
    const low = fresh.filter((x) => onGround(x.tile, ground(...xyOf(x.key)))).length;
    const { gives, lacks } = this.price(rules, st, bill([set.ground, low], [set.raised, fresh.length - low]));
    // the rules have the last word: the hand never promises more
    const why = lacks || refusal(st, rules, this.view, got.steps);
    return { ...none, steps: got.steps, fresh: fresh.map((x) => x.key), why, refused: !!why, tip: tip(`Monorail · ${say(rules, "ui_route_cells", { n: fresh.length })}`, gives, why) };
  }

  /** The signal tool: what a click would do on the tile pointed at. */
  private aim(rules: Rules, st: GameState & { mono?: Mono }, hud: HudView, tile: Point | null, mx: number, my: number): void {
    const use = this.use as Exclude<MonoUse, "track">;
    if (this.drag && use !== "remove") {
      // the mouse left the land: what is followed stays
      if (tile) this.follow(st.mono, tile);
      if (this.drag.keys.length > 1) return this.aimLine(rules, st, hud, use, mx, my);
    }
    if (!tile) {
      this.aimed = null;
      this.shown(st, {});
      return hud.tip(null, mx, my);
    }
    const key = tileKey(tile.x, tile.y), there = st.mono?.track[key], had = st.mono?.signals[key];
    const can = takesSignal(there);
    const near = there ? nearSide(there, tile, this.point() ?? { x: tile.x + 0.5, y: tile.y + 0.5 }) : 0;
    const signal = use === "remove" ? null : there ? nextSignal(there, had, use, near) : { side: near, kind: use };
    this.aimed = { key, signal, had: !!had };
    this.shown(st, { aim: [tile], ...(can && signal ? { signals: [{ key, signal }] } : {}) });
    const cost = use !== "remove" && can && !had ? this.price(rules, st, rules.settings.mono!.signal) : { gives: "", lacks: "" };
    const wrong = !there ? "Vise une voie." : use === "remove" ? had ? "" : "Pas de feu ici." : can ? cost.lacks : say(rules, there.station !== undefined ? "mono_in_station" : "mono_signal_place");
    hud.tip({ name: KIND_NAMES[use], gives: cost.gives, more: had && use !== "remove" ? ["Clic : le tourner. Clic droit : le retirer."] : [], hint: wrong, far: !!wrong, item: null }, mx, my);
  }

  private follow(mono: Mono | undefined, tile: Point): void {
    const drag = this.drag!, start = tileKey(drag.from.x, drag.from.y), to = tileKey(tile.x, tile.y);
    if (!mono?.track[start] || !mono.track[to]) return;
    if (!drag.keys.length || !drag.keys.every((k) => mono.track[k])) drag.keys = [start];
    for (const key of wayAlong(mono, drag.keys.at(-1)!, to).slice(1)) {
      // back over its own steps: the drag is shortened
      const had = drag.keys.indexOf(key);
      if (had < 0) drag.keys.push(key);
      else drag.keys.length = had + 1;
    }
  }

  /** A drag along the track: the signals it would set, their number and price. */
  private aimLine(rules: Rules, st: GameState & { mono?: Mono }, hud: HudView, use: MonoSignal["kind"], mx: number, my: number): void {
    const line = signalLine(st.mono!, this.drag!.keys, use, this.straight);
    this.aimed = { key: "", signal: null, had: false, line };
    this.shown(st, { aim: this.drag!.keys.map(point), signals: line });
    const { gives, lacks } = this.price(rules, st, bill([rules.settings.mono!.signal, line.length]));
    const wrong = line.length ? lacks : "Pas de place pour un feu ici.";
    hud.tip({ name: `${KIND_NAMES[use]} × ${line.length}`, gives, more: [this.straight ? "Double sens." : "Sens du glissé. Maj : double sens."], hint: wrong, far: !!wrong, item: null }, mx, my);
  }

  end(rules: Rules, s: GameSession, hud: HudView): void {
    if (this.use !== "track") {
      const button = this.clicked, aimed = this.aimed;
      this.clicked = this.drag = null;
      if (button === null || !aimed) return;
      if (aimed.line) {
        this.aimed = null;
        if (!aimed.line.length) return hud.message("Pas de place pour un feu ici.", "info");
        return void s.dispatch({ type: "mono", op: "signals", set: aimed.line });
      }
      if (button === 2 || aimed.signal === null) {
        if (!aimed.had) return hud.message("Pas de feu ici.", "info");
        return void s.dispatch({ type: "mono", op: "signal", key: aimed.key, signal: null });
      }
      return void s.dispatch({ type: "mono", op: "signal", key: aimed.key, signal: aimed.signal });
    }
    this.search?.();
    const p = this.plan, stroke = this.stroke;
    this.cancel();
    if (!p || !stroke) return;
    if (stroke.erase) {
      if (p.erase.length) s.dispatch({ type: "mono", op: "erase", tiles: p.erase });
    } else if (!p.steps.length) {
      if (p.why) hud.message(p.why, "bad");
    } else {
      const before = s.state.earth, events = s.dispatch({ type: "mono", op: "track", steps: p.steps }); // a refusal is said by the page
      if (p.fresh.length && !events.some((e) => e.type === "refused")) this.onLaid({ tiles: [], kind: "earth", earth: earthBack(before, s.state.earth) ?? [], mono: { steps: p.steps, fresh: p.fresh } });
    }
  }
}
