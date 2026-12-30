/**
 * The hand that draws the ways of the iso page: the paths and rails of the shared tool, and the canals (left button: dig,
 * right button: fill). What the rules would answer is asked of them before anything is laid, so the hand never promises more.
 */
import { canalPrice, type CanalPlan } from "../../../../../../libs/engine/game/water/canal.ts";
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import { kindOf, stockOf } from "../../../../../../libs/engine/game/roads/roads.ts";
import { say } from "../../../../../../libs/engine/game/rules.ts";
import { reduce } from "../../../../../../libs/engine/game/state.ts";
import { widen } from "../../../../../../libs/engine/game/roads/streetWidth.ts";
import { bestKind, stretchAt, stretchBill } from "../../../../../../libs/engine/game/streets/stretch.ts";
import { KIND_NAME } from "../../../../../../libs/web/gameUi/build/pathKinds.ts";
import type { GameState, Point, Rules, WorldView } from "../../../../../../libs/engine/game/types.ts";
import type { StreetWidths } from "../../../../../../libs/web/gameUi/play/tools/route.ts";
import { RouteTool } from "../../../../../../libs/web/gameUi/play/tools/routeTool.ts";
import type { GameScene } from "../../../../../../libs/web/gameUi/play/world/scene.ts";
import type { HudView } from "../../../../../../libs/web/gameUi/play/screen/screen.ts";
import { follow, straightLine } from "../../../../../../libs/web/gameUi/paths/routing.ts";
import type { GameSession } from "../../../../../../libs/web/gameUi/games/session.ts";
import type { PathKind, PathTile } from "../../../../../../libs/engine/game/types.ts";
import { GroundHand } from "./groundHand.ts";
import { type MonoShown, MonoTool } from "../../../../../../libs/web/gameUi/play/tools/monoTool.ts";
import { nameOf, wordOf } from "../../../../../../libs/engine/game/rules/lookup.ts";

const BLUE = 0x4aa8d8;
const GOLD = 0xffd36b;
export const CANAL_WIDTHS = [1, 2, 3];

/** What a canal along `tiles` would do now, the words of its refusal, and its price. */
export function tryCanal(s: GameSession["state"], rules: Rules, view: WorldView, tiles: Point[], on: boolean, high: boolean) {
  const plan = view.canal!(tiles, s, on), no = reduce(s, { type: "canal", tiles, on, high }, rules, view).events.find((e) => e.type === "refused");
  return { plan, refused: no?.type === "refused" ? no.text : "", price: on && !plan.refused ? canalPrice(s, rules, plan, high) : [] };
}

export class WaysTool extends RouteTool {
  /** The canal is in hand, not a path. */
  canal = false;
  canalWidth = 1;
  /** « Améliorer »: a click betters the whole stretch under the mouse, with the kind in hand. */
  upgrading = false;
  /** The stretch under the mouse, what a click would do, and the drawing of it (made again only when it changes). */
  private aimed: { key: string; paths: object; tiles: Point[]; was: PathKind[]; tip: Parameters<HudView["tip"]>[0]; ok: boolean } | null = null;
  private clicked = false;
  /** The ground tools: in hand when `ground.tool` is set. */
  readonly ground = new GroundHand();
  /** Set by the page: what the rules ask of its world. */
  view: WorldView = {};
  /** The monorail tool is in hand, not a path. */
  monoOn = false;
  /** Set by the page: draws what the monorail tool shows, and says where the mouse is on the ground. */
  monoShow: (shown: MonoShown | null) => void = () => {};
  monoPoint: () => Point | null = () => null;
  readonly mono = new MonoTool((shown) => this.monoShow(shown), () => this.monoPoint());
  private dug: { on: boolean; start: Point; trail: Point[] } | null = null;
  private tried: { key: string; tiles: Point[]; plan: CanalPlan; refused: string; price: { id: string; n: number }[] } | null = null;

  constructor(private shown: GameScene, streets: StreetWidths) {
    super(shown, streets);
    this.mono.onLaid = (line) => this.onLaid(line);
  }

  override pick(tile: PathTile): void {
    this.leaveMono();
    this.ground.tool = null;
    super.pick(tile);
  }
  override pickKind(kind: PathKind): void {
    this.leaveMono();
    this.ground.tool = null;
    super.pickKind(kind);
  }
  /** The hand goes back to the paths. */
  leaveMono(): void {
    if (this.monoOn) this.mono.cancel();
    this.monoOn = false;
  }

  override nextKind(rules: Rules, age: number, unlocks: readonly string[] = []): void {
    if (this.monoOn) return this.leaveMono();
    if (this.ground.tool) this.ground.tool = null;
    else super.nextKind(rules, age, unlocks);
  }

  /** Turns « Améliorer » on; with the free trail in hand, the best kind open is taken. */
  upgrade(s: GameState, rules: Rules): void {
    this.cancel();
    this.erasing = false;
    this.upgrading = true;
    if (this.kindInHand === "earth") super.pickKind(bestKind(s, rules));
  }

  private aim(rules: Rules, s: GameSession, hud: HudView, tile: Point | null, mx: number, my: number): void {
    const { draw } = this.shown, st = s.state, kind = this.kindInHand;
    const stretch = tile ? stretchAt(st.paths, tile.x, tile.y) : null;
    if (!stretch) {
      this.aimed = null;
      draw.route(null);
      draw.squares(tile ? [tile] : [], GOLD);
      return hud.tip(tile ? { name: "Améliorer", gives: "Vise un chemin", hint: "", far: false, item: null } : null, mx, my);
    }
    const bill = stretchBill(st, rules, stretch, kind);
    const key = JSON.stringify([tileKey(stretch[0].x, stretch[0].y), stretch.length, kind, bill.young, bill.lines]);
    if (key !== this.aimed?.key || this.aimed.paths !== st.paths) {
      const short = bill.lines.filter((l) => l.have < l.need);
      const no = !bill.tiles.length ? "Ce type n'améliore pas ce tronçon" : bill.young ? say(rules, "age_low", { build: say(rules, `ui_path_${kind}`) }) : short.map((l) => say(rules, "ui_path_missing", { n: l.need - l.have, item: nameOf(rules, l.item) })).join(" · ");
      const gives = bill.tiles.length ? bill.lines.map((l) => say(rules, "ui_path_bill", { n: l.need, item: nameOf(rules, l.item), have: l.have })).join(" · ") : "";
      const at = (l: Point[]) => l.map(({ x, y }) => ({ x, y }));
      this.aimed = {
        key,
        paths: st.paths,
        tiles: at(bill.tiles),
        was: bill.tiles.map((t) => kindOf(st.paths[tileKey(t.x, t.y)])),
        tip: { name: `Améliorer : ${rules.texts[`ui_path_${kind}`] ?? KIND_NAME[kind]} · ${say(rules, "ui_route_cells", { n: stretch.length })}`, gives, hint: no, far: !!no, item: null },
        ok: !no,
      };
      draw.squares([], BLUE);
      draw.route({ good: no ? [] : at(stretch), bad: no ? at(stretch) : [], wet: [], erase: false, kind, links: [], on: (x, y) => !!st.paths[tileKey(x, y)] });
    }
    hud.tip(this.aimed!.tip, mx, my);
  }

  override get drawing(): boolean {
    if (this.monoOn) return this.mono.drawing;
    if (this.ground.tool) return this.ground.drawing;
    if (this.upgrading && !this.canal) return this.clicked;
    return this.canal ? !!this.dug : super.drawing;
  }

  override start(button: number, tile: Point | null): void {
    if (this.monoOn) return this.mono.start(button, tile);
    if (this.ground.tool) return this.ground.start(button, tile);
    if (this.upgrading && !this.canal) return void (this.clicked = button === 0 && !!this.aimed);
    if (!this.canal) return super.start(button, tile);
    if (this.dug && (this.dug.on || this.erasing) && button === 2) return this.cancel();
    if (tile) this.dug = { on: button === 0 && !this.erasing, start: tile, trail: [tile] };
  }

  override cancel(): void {
    this.dug = this.tried = this.aimed = null;
    this.clicked = false;
    this.ground.cancel();
    this.mono.cancel();
    super.cancel();
  }

  override update(rules: Rules, s: GameSession, hud: HudView, tile: Point | null, mx: number, my: number): void {
    if (this.monoOn) {
      this.shown.draw.squares([], BLUE);
      this.mono.straight = this.straight;
      this.mono.view = this.view;
      return this.mono.update(rules, s, hud, tile, mx, my);
    }
    if (this.ground.tool) {
      this.ground.view = this.view;
      this.shown.draw.squares([], BLUE);
      return this.ground.update(rules, s, hud, tile, mx, my);
    }
    if (this.upgrading && !this.canal) return this.aim(rules, s, hud, tile, mx, my);
    if (!this.canal) return super.update(rules, s, hud, tile, mx, my);
    const { draw } = this.shown, st = s.state;
    if (this.dug && !tile) return;
    if (!this.dug || !tile) {
      draw.route(null);
      draw.squares(tile ? widen([tile], this.canalWidth) : [], BLUE);
      const def = rules.settings.canal, each = (def?.cost ?? []).map((c) => say(rules, "ui_path_each", { n: c.n, item: nameOf(rules, c.id) })).join(" · ");
      return hud.tip(tile ? { name: this.erasing ? "Reboucher" : "Canal", gives: this.erasing ? "" : each, more: ["Pars de l'eau et tire jusqu'où tu veux. Clic droit : reboucher."], hint: "", far: false, item: null } : null, mx, my);
    }
    this.dug.trail = this.straight ? straightLine(this.dug.start, tile) : follow(this.dug.trail, tile);
    const { on, trail } = this.dug, key = JSON.stringify([on, trail, this.canalWidth, this.high, st.placed.length, Object.keys(st.paths).length, Object.keys(st.canals ?? {}).length, (rules.settings.canal?.cost ?? []).map((c) => stockOf(st, rules, c.id))]);
    if (key !== this.tried?.key) {
      const tiles = widen(trail, this.canalWidth), { plan, refused, price } = tryCanal(st, rules, this.view, tiles, on, this.high);
      this.tried = { key, tiles, plan, refused, price };
      const at = (l: Point[]) => l.map(({ x, y }) => ({ x, y }));
      draw.squares([], BLUE);
      draw.route({
        good: at(plan.dug),
        wet: on ? at(plan.dug) : [],
        // refused for something else than the ground (the price, the age): the whole line says so
        bad: plan.refused ? plan.bad : refused ? at(plan.dug) : [],
        erase: !on,
        links: [],
        on: (x, y) => st.canals?.[tileKey(x, y)] !== undefined,
        ...(refused ? {} : { earth: { dig: [], fill: at(plan.banks), bridges: at(plan.crossed) } }),
      });
    }
    const { plan, refused, price } = this.tried!, n = plan.dug.length || this.tried!.tiles.length;
    const bridges = on && plan.crossed.length ? [`${plan.crossed.length > 1 ? `${plan.crossed.length} ponts se font tout seuls` : "Un pont se fait tout seul"}${this.high || plan.crossed.every((t) => t.high) ? ", assez haut au-dessus de l'eau" : ""}`] : [];
    const cost = price.length ? `Coût : ${price.map((l) => `${l.n} ${wordOf(rules, l.id)} (tu en as ${stockOf(st, rules, l.id)})`).join(" · ")}` : "";
    hud.tip({ name: `${on ? "Canal" : "Reboucher"} · ${say(rules, "ui_route_cells", { n })}`, gives: cost, more: bridges, hint: refused, far: !!refused, item: null }, mx, my);
  }

  override end(rules: Rules, s: GameSession, hud: HudView): void {
    if (this.monoOn) return this.mono.end(rules, s, hud);
    if (this.ground.tool) return this.ground.end();
    if (this.upgrading && !this.canal) {
      const aimed = this.clicked ? this.aimed : null;
      this.clicked = false;
      if (!aimed) return;
      if (!aimed.ok) return hud.message(aimed.tip!.hint, "bad");
      this.aimed = null;
      this.shown.draw.route(null);
      const kind = this.kindInHand, events = s.dispatch({ type: "repave", tiles: aimed.tiles, kind });
      if (events.some((e) => e.type === "pathChanged")) this.onLaid({ tiles: aimed.tiles, kind, was: aimed.was, earth: [] });
      return;
    }
    if (!this.canal) return super.end(rules, s, hud);
    const { dug, tried } = this;
    this.dug = this.tried = null;
    this.shown.draw.route(null);
    if (!dug || !tried) return;
    // filling passes over what is no canal; nothing said for a simple click on the land
    if (!dug.on && tried.plan.refused) return;
    const made = tried.plan.dug.map(({ x, y }) => ({ x, y })), high = this.high ? { high: true } : {};
    const events = s.dispatch({ type: "canal", tiles: tried.tiles, on: dug.on, ...high }); // a refusal is said by the page
    if (events.some((e) => e.type === "canalChanged")) this.onLaid({ tiles: made, kind: "earth", earth: [], canal: true, ...(dug.on ? high : { filled: true }) });
  }
}
