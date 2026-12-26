/** The path tool: the route drawn while the button is held (left: lay, right: erase), then asked of the rules in one go. */
import { count } from "@iso-engine/game/inventory.ts";
import { tileKey } from "@iso-engine/game/graph.ts";
import { nameOf, say, wordOf } from "@iso-engine/game/rules.ts";
import { kindOf, pathBill, stockOf } from "@iso-engine/game/roads.ts";
import type { PathKind, PathTile, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import type { HudView } from "./screen.ts";
import { follow, planErase, planRoute, type Route } from "../routing.ts";
import { earthBack, type LaidLine } from "../undo.ts";
import { earthOf, type Grade } from "@iso-engine/game/grade.ts";
import type { GameSession } from "../session.ts";
import { beltEnds, KIND_NAME, openKinds } from "../build/pathKinds.ts";
import type { RouteHand, StreetWidths } from "./route.ts";
import type { GameScene } from "./scene.ts";
import { isBelt } from "@iso-engine/game/roads.ts";
import { meetsViaduct } from "@iso-engine/game/viaduct.ts";
import { bridgeLimit } from "@iso-engine/game/walking.ts";

const GOLD = 0xffd36b;

/** Why the trail cannot be laid, in words; "no_way" is ours, not a text of the rules. */
const whyNot = (rules: Rules, st: GameSession["state"], reason: string): string => reason === "no_way" ? "Pas de chemin possible." : say(rules, reason, { n: bridgeLimit(st, rules) });

export class RouteTool implements RouteHand {
  /** Un tracé en cours (bouton gauche : poser, bouton droit : effacer), parti de cette case. */
  private stroke: { on: boolean; start: Point; trail: Point[] } | null = null;
  /** By default the trail follows the mouse. R: the game draws a bend, R again: the other bend. Shift held: a straight line. */
  bend: "hand" | "one" | "other" = "hand";
  straight = false;
  /** A page's "Effacer" switch: the left button takes off, as the right one does. */
  erasing = false;
  /** The kind of path the tool lays. */
  private kind: PathKind = "earth";
  /** Le dernier tracé calculé (pour le poser au relâchement) et sa clé. */
  private plan: { route: Route | null; erase: Point[]; key: string } = { route: null, erase: [], key: "" };

  /**
   * Set by a page that grades its land (the land's `view.grade`): the preview then shows the earth to move.
   * Unset: paths follow the ground as it is.
   */
  earthworks?: WorldView["grade"];
  /** The bridges of the line are high: boats pass under (a page that has them, `settings.highBridge`). */
  high = false;
  /** A line was laid and moved earth: what undoing it takes. */
  onLaid: (line: LaidLine) => void = () => {};
  private grade: Grade | null = null;

  /** A trail was drawn over water before the bridge is known. */
  onNeedBridge: () => void = () => {};

  /** `streets`: ruelle, rue, boulevard, offered with the stone path once the town is open. */
  constructor(private scene: GameScene, private streets: StreetWidths) {}

  /** The kind of the path tile picked with the middle button: the tool lays that one. */
  pick(tile: PathTile): void {
    this.kind = kindOf(tile);
  }

  /** The kind in hand, and the one a page's own buttons choose. */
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

  /** A stroke is being drawn. */
  get drawing(): boolean {
    return !!this.stroke;
  }

  /** The button goes down on `tile`; the right one during a stroke undoes it. */
  start(button: number, tile: Point | null): void {
    if (this.stroke && (this.stroke.on || this.erasing) && button === 2) return this.cancel();
    if (!tile) return;
    this.stroke = { on: button === 0 && !this.erasing, start: tile, trail: [tile] };
  }

  /** R: by hand, a bend, the other bend. */
  turn(): void {
    this.bend = this.bend === "hand" ? "one" : this.bend === "one" ? "other" : "hand";
  }

  cancel(): void {
    this.streets.picker.show(false);
    this.stroke = null;
    this.scene.draw.route(null);
  }

  /** Le monde vu par le calcul du tracé : bâtiments, chemins, sol, eau, pont. */
  private routeWorld(rules: Rules, st: GameSession["state"]) {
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
      buildings: st.placed.map((p) => ({ id: p.id, cells: p.cells })),
      hasPath: (p: Point) => !!st.paths[tileKey(p.x, p.y)],
      reasonOf: (p: Point) => {
        const r = this.scene.land.blocked([p]);
        // water is counted apart (log bridge); where lines are graded, the slope is the grading's matter
        return r === "water_here" || (r === "too_steep" && this.earthworks) ? null : r;
      },
      isWater: water,
      bridge,
    };
  }

  /** The width laid now: a street only in stone, in an open town. */
  private width(st: GameSession["state"]): number {
    return this.kind === "stone" && st.unlocks.includes(this.streets.unlock) ? this.streets.picker.width : 1;
  }

  /** The drawn line made as wide as chosen; what is built on or under water is left out of the sides. */
  private widened(route: Route, width: number, world: ReturnType<RouteTool["routeWorld"]>): Route {
    if (width === 1 || route.bad.length) return route;
    const taken = new Set(world.buildings.flatMap((b) => b.cells.map((c) => tileKey(c.x, c.y))));
    const tiles = this.streets.widen(route.all, width).filter((t) => !world.hasPath(t) && !taken.has(tileKey(t.x, t.y)) && !world.reasonOf(t));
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
    // the mouse left the land (a window, the edge of the screen): what is drawn stays
    if (this.stroke && !tile) return;
    if (!this.stroke || !tile) {
      this.plan = { route: null, erase: [], key: "" };
      this.scene.draw.route(null);
      this.scene.draw.squares(tile ? [tile] : [], GOLD);
      if (this.erasing) return hud.tip(tile ? { name: "Effacer", gives: "Tiens le clic et glisse sur le chemin", hint: "", far: false, item: null } : null, mx, my);
      const def = rules.settings.pathKinds[this.kind]!;
      const each = def.item ? [{ id: def.item, n: def.n ?? 0 }, ...(def.also ?? [])] : [];
      const cost = each.length ? each.map((e) => say(rules, "ui_path_each", { n: e.n, item: nameOf(rules, e.id) })).join(" · ") : say(rules, "ui_path_free");
      return hud.tip(tile ? { name: this.nameOfKind(rules), gives: cost, more: [say(rules, "ui_path_speed", { n: def.speed.toLocaleString("fr-FR") })], hint: say(rules, "ui_path_switch"), far: false, item: null } : null, mx, my);
    }
    this.stroke.trail = follow(this.stroke.trail, tile);
    const world = this.routeWorld(rules, st), { start, on } = this.stroke;
    const trail = this.bend === "hand" && !this.straight ? this.stroke.trail : undefined;
    const key = JSON.stringify([this.kind, this.high, this.width(st), start, tile, on, this.bend, this.straight, trail?.length, Object.keys(st.paths).length, st.placed.length, world.bridge.wood]);
    if (key !== this.plan.key) {
      const under = on && isBelt(this.kind) ? rules.settings.underMax : undefined;
      const input = { start, end: tile, flip: this.bend === "other", straight: this.straight, trail, ...world, under, belt: isBelt(this.kind) };
      if (on) this.plan = { route: this.widened(planRoute(input), this.width(st), world), erase: [], key };
      else this.plan = { route: null, erase: planErase(input), key };
      const r = this.plan.route;
      this.grade = r && !r.bad.length && this.earthworks ? this.earthworks(this.kind, this.line(r, st).filter((t) => !world.buildings.some((b) => b.cells.some((c) => c.x === t.x && c.y === t.y))), st, this.lifts(rules, r, st, world.isWater) ? { high: true } : undefined) : null;
      const room = this.grade?.room; // no room to climb: the tiles missing, or what stands there
      const refused = !!this.grade?.refused; // the ground cannot be made ready: nothing would be laid
      this.scene.draw.route({
        ...(this.grade && !this.grade.refused ? { earth: { ...earthOf(this.grade), bridges: this.grade.bridges } } : {}),
        good: refused ? [] : on ? r!.tiles.filter((t) => !r!.bad.some((b) => b.tile.x === t.x && b.tile.y === t.y)) : this.plan.erase,
        ...(this.grade?.decks?.length ? { decks: this.grade.decks } : {}),
        ...(this.grade?.banks ? { levels: this.grade.change.map((c) => ({ x: c.x, y: c.y, level: c.to })) } : {}),
        bad: refused ? room ? room.stuck.length ? room.stuck : room.missing : r!.tiles : on ? r!.bad.map((b) => b.tile) : [],
        wet: on && !refused ? r!.tiles.filter((t) => world.isWater(t)) : [],
        erase: !on,
        ...(on ? { kind: this.kind } : {}),
        links: (r?.linked ?? []).map((id) => st.placed.find((p) => p.id === id)?.cells ?? []).filter((c) => c.length),
        on: (x, y) => !!st.paths[tileKey(x, y)],
      });
      // a belt carries from its start (green) to its end
      if (isBelt(this.kind) && on && !r!.bad.length) this.scene.draw.squares([start], 0x5ad16a);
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
    const short = lines.find((l) => l.have < l.need), lack = !!short;
    const cost = lines.length ? lines.map((l) => say(rules, "ui_path_bill", { n: l.need, item: nameOf(rules, l.item), have: l.have })).join(" · ") : say(rules, "ui_path_free");
    const ends = isBelt(this.kind) ? [beltEnds(rules, st, start, tile)] : [];
    const raised = (this.grade?.decks ?? []).filter((d) => st.decks?.[tileKey(d.x, d.y)] === undefined).length;
    if (raised) ends.push(`Pont haut : ${(rules.settings.highBridge?.cost ?? []).map((c) => `${c.n * raised} ${wordOf(rules, c.id)} (tu en as ${stockOf(st, rules, c.id)})`).join(" · ")}`);
    if (r.under.length) ends.push(say(rules, "ui_route_under", { n: r.under.length }));
    const hint = this.grade?.refused ? say(rules, this.grade.refused) : short ? say(rules, "ui_path_missing", { n: short.need - short.have, item: nameOf(rules, short.item) }) : r.bad.length ? whyNot(rules, st, r.bad[0].reason) : r.short ? say(rules, "ui_route_wood", { n: r.wood, have: world.bridge.wood }) : r.water ? say(rules, "ui_route_bridge", { n: r.wood, have: world.bridge.wood }) : r.dangling ? say(rules, "ui_route_dangling") : "";
    hud.tip({ name: `${this.nameOfKind(rules)} · ${say(rules, "ui_route_cells", { n: r.tiles.length })}`, gives: cost, more: [...ends, ...(names.length ? [say(rules, "ui_route_links", { names: names.join(", ") })] : [])], hint, far: lack || !!this.grade?.refused || !r.ok && (r.bad.length > 0 || r.short), item: null }, mx, my);
  }

  /** Le bouton est relâché : le tracé est posé d'un coup, ou refusé en disant pourquoi. */
  end(rules: Rules, s: GameSession, hud: HudView): void {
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
    const high = !!r && this.lifts(rules, r, s.state, (t) => this.scene.land.dryTiles([t]) === false);
    if (!r || (!r.tiles.length && !high)) return;
    if (r.bad.some((b) => b.reason === "need_bridge")) this.onNeedBridge();
    if (r.bad.length) hud.message(whyNot(rules, s.state, r.bad[0].reason), "bad");
    else if (r.short) hud.message(say(rules, "ui_route_wood", { n: r.wood, have: count(s.state.inventory, "wood") }), "bad");
    // the engine needs the whole stroke to see what a belt goes under, and to grade a line without gaps
    else {
      const tiles = this.earthworks ? this.line(r, s.state) : r.under.length ? r.all : r.tiles, before = s.state;
      s.dispatch({ type: "path", tiles, on: true, kind: this.kind, ...(high ? { high } : {}) }); // what is missing is said by the refusal
      if (this.earthworks) this.laid(before, s.state, tiles, high);
    }
  }

  /**
   * The line crosses water, and its bridge is to be high. Rails that come to a viaduct go on from it on the same arches,
   * asked for or not, as soon as the player knows the high bridge and has its stone; else an earth bank carries them.
   */
  private lifts(rules: Rules, r: Route, st: GameSession["state"], wet: (p: Point) => boolean): boolean {
    if (isBelt(this.kind)) return false;
    const line = this.line(r, st), tall = rules.settings.highBridge;
    if (tall && /rail$/.test(this.kind) && meetsViaduct(st, line)) {
      return this.high || ((!tall.needs || st.unlocks.includes(tall.needs)) && tall.cost.every((c) => stockOf(st, rules, c.id) >= c.n * line.length));
    }
    return this.high && line.some(wet);
  }

  /** The tiles of a route as one line (a belt, or a trail one tile wide), else the band of a wide street. */
  private line(r: Route, st: GameSession["state"]): Point[] {
    return r.under.length || this.width(st) === 1 ? r.all : r.tiles;
  }

  private laid(before: GameSession["state"], after: GameSession["state"], tiles: Point[], high = false): void {
    const added = tiles.filter((t) => !before.paths[tileKey(t.x, t.y)] && after.paths[tileKey(t.x, t.y)]);
    if (!added.length) return;
    this.onLaid({ tiles: added, kind: this.kind, earth: earthBack(before.earth, after.earth) ?? [], ...(high ? { high } : {}) });
  }
}
