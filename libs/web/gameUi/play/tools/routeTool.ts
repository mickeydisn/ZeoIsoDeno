/** The path tool: the route drawn while the button is held (left: lay, right: erase), then asked of the rules in one go. */
import { newJoints, openingsOf } from "@iso-engine/game/people/courts.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { tileKey } from "@iso-engine/game/roads/graph.ts";
import { say } from "@iso-engine/game/rules.ts";
import { kindOf, pathBill, stockOf, tileOf } from "@iso-engine/game/roads/roads.ts";
import type { PathKind, PathTile, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import type { HudView } from "../screen/screen.ts";
import { type Block, follow, heldBy, planErase, planRoute, type Route, type RouteInput } from "../../paths/routing.ts";
import { FlatRouter, type Heights, type Kept } from "../../paths/flatRoute.ts";
import { isOre } from "../world/plants.ts";
import { isRoadKind, roadShape, roadWorkOf } from "@iso-engine/game/roads/works.ts";
import { earthBack, type LaidLine } from "../../paths/undo.ts";
import { earthOf } from "@iso-engine/game/land/gradeEarth.ts";
import { streetTiles } from "@iso-engine/game/streets/route.ts";
import type { GameSession } from "../../games/session.ts";
import { beltEnds, KIND_NAME, openKinds } from "../../build/pathKinds.ts";
import type { RouteHand, StreetWidths } from "./route.ts";
import type { GameScene } from "../world/scene.ts";
import { isBelt } from "@iso-engine/game/roads/roads.ts";
import { monoGround, monoTaken, roadMayPass } from "@iso-engine/game/mono/look.ts";
import { bridgeLimit } from "@iso-engine/game/research/effects.ts";
import { nameOf, wordOf } from "@iso-engine/game/rules/lookup.ts";
import type { Grade } from "@iso-engine/game/land/gradeTypes.ts";

const GOLD = 0xffd36b;
/** A search of route slower than this (ms) is not made again at once: the mouse moving fast stays smooth. */
const SLOW_SEARCH = 12, REST = 4;
const JOINT = 0x8fe07a;

/** Why the trail cannot be laid, in words; "no_way" is ours, not a text of the rules. */
const whyNot = (rules: Rules, st: GameSession["state"], reason: string): string => reason === "no_way" ? "Pas de chemin possible." : say(rules, reason, { n: bridgeLimit(st, rules) });

let blocks: { from: unknown[]; list: Block[] } | null = null;
/** The buildings as the route search reads them: the same list while they stand as they are (time makes `placed` anew at each step). */
function blocksOf(placed: GameSession["state"]["placed"]): Block[] {
  const from = placed.flatMap((p) => [p.id, p.build, p.cells, p.x, p.y, p.grow?.closed]);
  if (blocks?.from.length === from.length && from.every((v, i) => v === blocks!.from[i])) return blocks.list;
  const list = placed.map((p) => ({ id: p.id, cells: p.cells, ...(p.grow ? { doors: openingsOf(p) ?? undefined } : {}) }));
  blocks = { from, list };
  return list;
}

export class RouteTool implements RouteHand {
  private stroke: { on: boolean; start: Point; trail: Point[] } | null = null;
  /** By default the trail follows the mouse. R: the game draws a bend, R again: the other bend. Shift held: a straight line. */
  bend: "hand" | "one" | "other" = "hand";
  straight = false;
  erasing = false;
  private kind: PathKind = "earth";
  private plan: { route: Route | null; erase: Point[]; key: string } = { route: null, erase: [], key: "" };

  /** Set by a page that grades its land: the preview shows the earth to move. */
  earthworks?: WorldView["grade"];
  /** « Aplanir le terrain »: the route follows the land, and the path is laid as works (roadWorks.ts). */
  flatten = false;
  /** The road in hand is two tiles wide: laid as works, the ground made ready across it. */
  wide = false;
  /** Set by a page that offers `flatten`: the levels of its land. */
  heights?: (s: GameSession["state"]) => Heights;
  kept?: (s: GameSession["state"]) => Kept | undefined;
  private router = new FlatRouter();
  /** No new search before this time (ms); `search`: the one put off, done at the release at the latest. */
  private searchAfter = 0;
  private search: (() => void) | null = null;
  /** The bridges of the line are high, well above the water (`settings.highBridge`). */
  high = false;
  onLaid: (line: LaidLine) => void = () => {};
  private grade: Grade | null = null;

  /** A trail was drawn over water before the bridge is known. */
  onNeedBridge: () => void = () => {};

  /** `streets`: ruelle, rue, boulevard, offered with the stone path once the town is open. */
  constructor(private scene: GameScene, private streets: StreetWidths) {}

  pick(tile: PathTile): void {
    this.kind = kindOf(tile);
  }

  get kindInHand(): PathKind {
    return this.kind;
  }
  pickKind(kind: PathKind): void {
    this.kind = kind;
  }

  /** The path key pressed again with the path in hand: the next kind open at this age. */
  nextKind(rules: Rules, age: number, unlocks: readonly string[] = []): void {
    const open = openKinds(rules, age, unlocks);
    this.kind = open[(open.indexOf(this.kind) + 1) % open.length];
  }

  private nameOfKind(rules: Rules): string {
    return rules.texts[`ui_path_${this.kind}`] ?? KIND_NAME[this.kind];
  }

  get drawing(): boolean {
    return !!this.stroke;
  }

  /** The button goes down on `tile`; the right one during a stroke undoes it. */
  start(button: number, tile: Point | null): void {
    if (this.stroke && (this.stroke.on || this.erasing) && button === 2) return this.cancel();
    if (!tile) return;
    this.stroke = { on: button === 0 && !this.erasing, start: tile, trail: [tile] };
  }

  turn(): void {
    this.bend = this.bend === "hand" ? "one" : this.bend === "one" ? "other" : "hand";
  }

  cancel(): void {
    this.streets.picker.show(false);
    this.stroke = this.search = null;
    this.scene.draw.route(null);
  }

  private routeWorld(rules: Rules, st: GameSession["state"], barred = new Set<string>()) {
    const water = (p: Point) => this.scene.land.dryTiles([p]) === false;
    const bridge = (() => {
      let cost: number | undefined;
      for (const id of st.unlocks) {
        const b = rules.unlocks.find((u) => u.id === id)?.effects.bridge;
        if (b !== undefined) cost = Math.min(cost ?? b, b);
      }
      return { cost, max: bridgeLimit(st, rules), wood: count(st.inventory, "wood") };
    })();
    return {
      buildings: blocksOf(st.placed),
      hasPath: (p: Point) => !!st.paths[tileKey(p.x, p.y)],
      reasonOf: (p: Point) => {
        if (barred.has(tileKey(p.x, p.y)) || !this.passes(st, st, p)) return "ground_taken";
        if (isRoadKind(this.kind) && isOre(this.scene.land.plantAt(p.x, p.y)?.label ?? "")) return "grade_deposit";
        const r = this.scene.land.blocked([p]);
        return r === "water_here" || (r === "too_steep" && this.earthworks) ? null : r;
      },
      isWater: water,
      bridge,
    };
  }

  private read: { paths?: object; n: number } = { n: 0 };
  /** A number that changes with the paths: they are replaced, never changed in place. */
  private pathsNow(paths: object): number {
    if (this.read.paths !== paths) this.read = { paths, n: this.read.n + 1 };
    return this.read.n;
  }

  private passes(st: GameSession["state"], ahead: GameSession["state"], p: Point): boolean {
    if (!monoTaken(st).has(tileKey(p.x, p.y))) return true;
    return roadMayPass(ahead, p.x, p.y, this.heights?.(st)(p.x, p.y) ?? monoGround(st)(p.x, p.y));
  }

  /** The route, found again round the line where it would run along it (a tile alone cannot tell that). */
  private clearOfMono(rules: Rules, input: RouteInput, st: GameSession["state"]): Route {
    const barred = new Set<string>();
    for (let n = 0;; n++) {
      const world = this.routeWorld(rules, st, barred), found = this.routeFor({ ...input, ...world }, st);
      const lines = monoTaken(st);
      if (!found.all.some((t) => lines.has(tileKey(t.x, t.y)))) return found;
      const paths = { ...st.paths };
      for (const t of found.all) paths[tileKey(t.x, t.y)] ??= tileOf(this.kind);
      const along = found.all.filter((t) => !st.paths[tileKey(t.x, t.y)] && !this.passes(st, { ...st, paths }, t));
      if (!along.length) return found;
      if (n === 3) return { ...found, ok: false, bad: [...found.bad, ...along.map((tile) => ({ tile, reason: "ground_taken" }))] };
      for (const t of along) barred.add(tileKey(t.x, t.y));
    }
  }

  /** May the path in hand be laid with `flatten`? Not the rails nor the belts. It is laid two tiles wide. */
  canFlatten(st: GameSession["state"]): boolean {
    return !!this.heights && !!this.earthworks && isRoadKind(this.kind) && this.width(st) <= 2;
  }

  /** May the path in hand be two tiles wide? Not the rails nor the belts, nor a street that has its own widths. */
  canWiden(st: GameSession["state"]): boolean {
    return !!this.earthworks && isRoadKind(this.kind) && this.width(st) === 1;
  }

  /** Laid two tiles wide: asked for, or flattening. */
  doubled(st: GameSession["state"]): boolean {
    return this.wide && this.canWiden(st) || this.flattening(st);
  }

  private flattening(st: GameSession["state"]): boolean {
    return this.flatten && this.canFlatten(st);
  }

  /** The route found over the land; the bend the player chose (R) or a straight line (Shift) stay theirs. */
  private routeFor(input: RouteInput, st: GameSession["state"]): Route {
    if (!this.flattening(st) || this.bend !== "hand" || this.straight) return planRoute(input);
    return this.router.route(input, this.heights!(st), this.kept?.(st));
  }

  /** The width laid now: a street only in stone, in an open town. */
  private width(st: GameSession["state"]): number {
    return this.kind === "stone" && st.unlocks.includes(this.streets.unlock) ? this.streets.picker.width : 1;
  }

  private widened(route: Route, width: number, world: ReturnType<RouteTool["routeWorld"]>, shape?: Point[]): Route {
    if ((width === 1 && !shape) || route.bad.length) return route;
    const taken = heldBy(world.buildings);
    const tiles = (shape ?? this.streets.widen(route.all, width)).filter((t) => !world.hasPath(t) && !taken.has(tileKey(t.x, t.y)) && !world.reasonOf(t));
    // a wide street crosses the water on a bridge as wide as itself
    const wet = tiles.filter((t) => world.isWater(t)), wood = wet.length * (world.bridge.cost ?? 0), short = wood > world.bridge.wood;
    const bad = wet.length > world.bridge.max ? wet.map((tile) => ({ tile, reason: "too_much_water" })) : [];
    return { ...route, tiles, bad, water: wet.length, wood, short, ok: tiles.length > 0 && !short && !bad.length, dangling: false };
  }

  /** Chaque image avec l'outil sentier : la case visée, ou le tracé entier (fantôme) tant que le bouton est tenu. */
  update(rules: Rules, s: GameSession, hud: HudView, tile: Point | null, mx: number, my: number): void {
    const st = s.state;
    this.streets.picker.grow = { on: !st.noGrowth, set: (on) => s.dispatch({ type: "growth", on }) };
    this.streets.picker.show(this.kind === "stone" && st.unlocks.includes(this.streets.unlock));
    if (this.stroke && !tile) return;
    if (!this.stroke || !tile) {
      this.plan = { route: null, erase: [], key: "" };
      this.scene.draw.route(null);
      // the brush: the tile, or the square of two by two it is the lowest corner of
      this.scene.draw.squares(!tile ? [] : this.doubled(st) ? streetTiles([tile]) : [tile], GOLD);
      if (this.erasing) return hud.tip(tile ? { name: "Effacer", gives: "Tiens le clic et glisse sur le chemin", hint: "", far: false, item: null } : null, mx, my);
      const def = rules.settings.pathKinds[this.kind]!;
      const each = def.item ? [{ id: def.item, n: def.n ?? 0 }, ...(def.also ?? [])] : [];
      const cost = each.length ? each.map((e) => say(rules, "ui_path_each", { n: e.n, item: nameOf(rules, e.id) })).join(" · ") : say(rules, "ui_path_free");
      return hud.tip(tile ? { name: this.nameOfKind(rules), gives: cost, more: [say(rules, "ui_path_speed", { n: def.speed.toLocaleString("fr-FR") })], hint: say(rules, "ui_path_switch"), far: false, item: null } : null, mx, my);
    }
    this.stroke.trail = follow(this.stroke.trail, tile);
    const world = this.routeWorld(rules, st), { start, on } = this.stroke;
    const flat = this.flattening(st) && on;
    const trail = this.bend === "hand" && !this.straight && !flat ? this.stroke.trail : undefined;
    const two = this.doubled(st);
    const key = JSON.stringify([flat, two, this.kind, !!(st as { mono?: unknown }).mono, this.high, this.width(st), start, tile, on, this.bend, this.straight, trail?.length, this.pathsNow(st.paths), st.placed.length, world.bridge.wood]);
    if (key !== this.plan.key) {
      const compute = () => {
      const under = on && isBelt(this.kind) ? rules.settings.underMax : undefined;
      const input = { start, end: tile, flip: this.bend === "other", straight: this.straight, trail, ...world, under, belt: isBelt(this.kind) };
      const began = performance.now();
      let shape: ReturnType<typeof roadShape> | undefined;
      if (on) {
        const found = this.clearOfMono(rules, input, st);
        if (two) shape = roadShape(st, found.line ?? found.all, 2);
        this.plan = { route: this.widened(found, this.width(st), world, shape?.road), erase: [], key };
      } else {
        const under = planErase(input), erase = two ? streetTiles(under).filter((t) => world.hasPath(t)) : under;
        this.plan = { route: null, erase, key };
      }
      const r = this.plan.route;
      const high = !!r && !r.bad.length && !!this.earthworks && this.lifts(r, st, world.isWater);
      this.grade = !r || r.bad.length || !this.earthworks ? null : shape && !high ? this.earthworks(this.kind, shape.read, st, { road: shape.middle, clean: true }) : this.earthworks(this.kind, this.line(r, st).filter((t) => !heldBy(world.buildings).has(tileKey(t.x, t.y))), st, high ? { high } : undefined);
      const room = this.grade?.room; // no room to climb: the tiles missing, or what stands there
      const refused = !!this.grade?.refused; // the ground cannot be made ready: nothing would be laid
      this.scene.draw.route({
        // flattening tints the ground that will move; a road simply two wide is shown alone
        ...(this.grade && !this.grade.refused && (flat || !two) ? { earth: { ...earthOf(this.grade), bridges: this.grade.bridges } } : {}),
        good: refused ? [] : on ? r!.tiles.filter((t) => !r!.bad.some((b) => b.tile.x === t.x && b.tile.y === t.y)) : this.plan.erase,
        ...(this.grade?.decks?.length ? { decks: this.grade.decks } : {}),
        ...(this.grade?.banks && !two ? { levels: this.grade.change.map((c) => ({ x: c.x, y: c.y, level: c.to })) } : {}),
        bad: refused ? room ? room.stuck.length ? room.stuck : room.missing : r!.tiles : on ? r!.bad.map((b) => b.tile) : [],
        wet: on && !refused ? r!.tiles.filter((t) => world.isWater(t)) : [],
        erase: !on,
        ...(on ? { kind: this.kind } : {}),
        links: (r?.linked ?? []).map((id) => st.placed.find((p) => p.id === id)?.cells ?? []).filter((c) => c.length),
        on: (x, y) => !!st.paths[tileKey(x, y)],
      });
      // the joints the quarters will open to this line (engine/game/roads/joints.ts)
      if (on && !isBelt(this.kind)) {
        const laid = r!.bad.length ? [] : r!.tiles;
        let made: typeof st.paths | undefined;
        const ahead = () => made ??= { ...st.paths, ...Object.fromEntries(laid.map((t) => [tileKey(t.x, t.y), tileOf(this.kind)])) };
        this.scene.draw.squares(st.placed.flatMap((p) => p.grow ? newJoints(st, p, laid, ahead) : []).map((k) => ({ x: Number(k.split(",")[0]), y: Number(k.split(",")[1]) })), JOINT);
      }
      // a belt carries from its start (green) to its end
      if (isBelt(this.kind) && on && !r!.bad.length) this.scene.draw.squares([start], 0x5ad16a);
      const took = performance.now() - began;
      this.searchAfter = flat && took > SLOW_SEARCH ? performance.now() + REST * took : 0;
      };
      if (flat && performance.now() < this.searchAfter) this.search = compute;
      else this.search = null, compute();
    }
    const r = this.plan.route;
    if (!r) {
      hud.tip({ name: say(rules, "ui_route_erase", { n: this.plan.erase.length }), gives: "", hint: "", far: true, item: null }, mx, my);
      return;
    }
    const names = r.linked.map((id) => rules.builds.find((b) => b.id === st.placed.find((p) => p.id === id)?.build)?.name ?? "").filter(Boolean);
    // a deep hollow is bridged like water
    const hollow = new Set((this.grade?.bridges ?? []).map((b) => tileKey(b.x, b.y)));
    const bill = pathBill(st, rules, r.tiles, this.kind, (p) => world.isWater(p) || hollow.has(tileKey(p.x, p.y)), r.under.length);
    const lines = bill.item ? [{ item: bill.item, need: bill.need, have: bill.have }, ...(bill.also ?? [])] : [];
    const short = lines.filter((l) => l.have < l.need), lack = short.length > 0;
    const cost = lines.map((l) => say(rules, "ui_path_bill", { n: l.need, item: nameOf(rules, l.item), have: l.have })).join(" · ");
    const ends = isBelt(this.kind) ? [beltEnds(rules, st, start, tile)] : [];
    const raised = (this.grade?.decks ?? []).filter((d) => st.decks?.[tileKey(d.x, d.y)] === undefined).length;
    if (raised) ends.push(`Pont haut : ${(rules.settings.highBridge?.cost ?? []).map((c) => `${c.n * raised} ${wordOf(rules, c.id)} (tu en as ${stockOf(st, rules, c.id)})`).join(" · ")}`);
    if (r.under.length) ends.push(say(rules, "ui_route_under", { n: r.under.length }));
    const hint = this.grade?.refused ? say(rules, this.grade.refused) : lack ? short.map((l) => say(rules, "ui_path_missing", { n: l.need - l.have, item: nameOf(rules, l.item) })).join(" · ") : r.bad.length ? whyNot(rules, st, r.bad[0].reason) : r.short ? say(rules, "ui_route_wood", { n: r.wood, have: world.bridge.wood }) : r.water ? say(rules, "ui_route_bridge", { n: r.wood, have: world.bridge.wood }) : r.dangling ? say(rules, "ui_route_dangling") : "";
    hud.tip({ name: `${this.nameOfKind(rules)} · ${say(rules, "ui_route_cells", { n: r.tiles.length })}`, gives: cost, more: [...ends, ...(names.length ? [say(rules, "ui_route_links", { names: names.join(", ") })] : [])], hint, far: lack || !!this.grade?.refused || !r.ok && (r.bad.length > 0 || r.short), item: null }, mx, my);
  }

  /** Le bouton est relâché : le tracé est posé d'un coup, ou refusé en disant pourquoi. */
  end(rules: Rules, s: GameSession, hud: HudView): void {
    this.search?.();
    this.search = null;
    const st = this.stroke, p = this.plan;
    this.stroke = null;
    this.scene.draw.route(null);
    this.plan = { route: null, erase: [], key: "" };
    if (!st) return;
    if (!st.on) {
      if (p.erase.length) s.dispatch({ type: "path", tiles: p.erase, on: false });
      return;
    }
    const r = p.route;
    const high = !!r && this.lifts(r, s.state, (t) => this.scene.land.dryTiles([t]) === false);
    if (!r || (!r.tiles.length && !high)) return;
    if (r.bad.some((b) => b.reason === "need_bridge")) this.onNeedBridge();
    if (r.bad.length) hud.message(whyNot(rules, s.state, r.bad[0].reason), "bad");
    else if (r.short) hud.message(say(rules, "ui_route_wood", { n: r.wood, have: count(s.state.inventory, "wood") }), "bad");
    // The engine needs the whole stroke: what a belt goes under, and grading without gaps.
    else if (this.doubled(s.state) && !high) this.order(s, r);
    else {
      const tiles = this.earthworks ? this.line(r, s.state) : r.under.length ? r.all : r.tiles, before = s.state;
      s.dispatch({ type: "path", tiles, on: true, kind: this.kind, ...(high ? { high } : {}) }); // what is missing is said by the refusal
      if (this.earthworks) this.laid(before, s.state, tiles, high);
    }
  }

  /** The road ordered as works; undoing it stops them and takes back what they did. */
  private order(s: GameSession, r: Route): void {
    const before = s.state, events = s.dispatch({ type: "road", tiles: r.line ?? r.all, width: 2, kind: this.kind, flat: true });
    const made = events.find((e) => e.type === "roadOrdered");
    const work = made?.type === "roadOrdered" ? roadWorkOf(s.state, made.id) : undefined;
    if (!work) return;
    const earth = Array.from({ length: work.earth.length / 5 }, (_, i): [number, number, number | null] => {
      const x = work.earth[5 * i], y = work.earth[5 * i + 1];
      return [x, y, before.earth?.[tileKey(x, y)] ?? null];
    });
    const laid = roadShape(before, r.line ?? r.all, 2).road.filter((t) => !before.paths[tileKey(t.x, t.y)]);
    this.onLaid({ tiles: laid, kind: this.kind, earth, road: { id: work.id, line: r.line ?? r.all, width: 2 } });
  }

  private lifts(r: Route, st: GameSession["state"], wet: (p: Point) => boolean): boolean {
    return !isBelt(this.kind) && this.high && this.line(r, st).some(wet);
  }

  private line(r: Route, st: GameSession["state"]): Point[] {
    return r.under.length || this.width(st) === 1 && !this.doubled(st) ? r.all : r.tiles;
  }

  private laid(before: GameSession["state"], after: GameSession["state"], tiles: Point[], high = false): void {
    const added = tiles.filter((t) => !before.paths[tileKey(t.x, t.y)] && after.paths[tileKey(t.x, t.y)]);
    if (!added.length) return;
    this.onLaid({ tiles: added, kind: this.kind, earth: earthBack(before.earth, after.earth) ?? [], ...(high ? { high } : {}) });
  }
}
