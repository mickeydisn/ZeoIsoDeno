/**
 * The hand that draws the ways of the iso page: the paths and rails of the shared tool, « Améliorer », the ground tools
 * and the monorail.
 */
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import { kindOf } from "../../../../../../libs/engine/game/roads/roads.ts";
import { say } from "../../../../../../libs/engine/game/rules.ts";
import { bestKind, stretchAt, stretchBill } from "../../../../../../libs/engine/game/streets/stretch.ts";
import { KIND_NAME } from "../../../../../../libs/web/gameUi/build/pathKinds.ts";
import type { GameState, Point, Rules, WorldView } from "../../../../../../libs/engine/game/types.ts";
import type { StreetWidths } from "../../../../../../libs/web/gameUi/play/tools/route.ts";
import { RouteTool } from "../../../../../../libs/web/gameUi/play/tools/routeTool.ts";
import type { GameScene } from "../../../../../../libs/web/gameUi/play/world/scene.ts";
import type { HudView } from "../../../../../../libs/web/gameUi/play/screen/screen.ts";
import type { GameSession } from "../../../../../../libs/web/gameUi/games/session.ts";
import type { PathKind, PathTile } from "../../../../../../libs/engine/game/types.ts";
import { GroundHand } from "./groundHand.ts";
import { type MonoShown, MonoTool } from "../../../../../../libs/web/gameUi/play/tools/monoTool.ts";
import { type WireShown, WireTool } from "../../../../../../libs/web/gameUi/play/tools/wireTool.ts";
import { nameOf } from "../../../../../../libs/engine/game/rules/lookup.ts";

const BLUE = 0x4aa8d8;
const GOLD = 0xffd36b;

export class WaysTool extends RouteTool {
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

  /** The electric line is in hand, not a path. */
  wireOn = false;
  /** Set by the page: draws what the electric line shows. */
  wireShow: (shown: WireShown | null) => void = () => {};
  readonly wire = new WireTool((shown) => this.wireShow(shown));

  constructor(private shown: GameScene, streets: StreetWidths) {
    super(shown, streets);
    this.mono.onLaid = (line) => this.onLaid(line);
    this.wire.onLaid = (line) => this.onLaid(line);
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
    if (this.wireOn) this.wire.cancel();
    this.monoOn = this.wireOn = false;
  }

  override nextKind(rules: Rules, age: number, unlocks: readonly string[] = []): void {
    if (this.monoOn || this.wireOn) return this.leaveMono();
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
    if (this.wireOn) return this.wire.drawing;
    if (this.ground.tool) return this.ground.drawing;
    return this.upgrading ? this.clicked : super.drawing;
  }

  override start(button: number, tile: Point | null): void {
    if (this.monoOn) return this.mono.start(button, tile);
    if (this.wireOn) return this.wire.start(button, tile);
    if (this.ground.tool) return this.ground.start(button, tile);
    if (this.upgrading) return void (this.clicked = button === 0 && !!this.aimed);
    super.start(button, tile);
  }

  override cancel(): void {
    this.aimed = null;
    this.clicked = false;
    this.ground.cancel();
    this.mono.cancel();
    this.wire.cancel();
    super.cancel();
  }

  override update(rules: Rules, s: GameSession, hud: HudView, tile: Point | null, mx: number, my: number): void {
    if (this.monoOn) {
      this.shown.draw.squares([], BLUE);
      this.mono.straight = this.straight;
      this.mono.view = this.view;
      return this.mono.update(rules, s, hud, tile, mx, my);
    }
    if (this.wireOn) {
      this.shown.draw.squares([], BLUE);
      this.wire.straight = this.straight;
      this.wire.view = this.view;
      return this.wire.update(rules, s, hud, tile, mx, my);
    }
    if (this.ground.tool) {
      this.ground.view = this.view;
      this.shown.draw.squares([], BLUE);
      return this.ground.update(rules, s, hud, tile, mx, my);
    }
    if (this.upgrading) return this.aim(rules, s, hud, tile, mx, my);
    super.update(rules, s, hud, tile, mx, my);
  }

  override end(rules: Rules, s: GameSession, hud: HudView): void {
    if (this.monoOn) return this.mono.end(rules, s, hud);
    if (this.wireOn) return this.wire.end(rules, s, hud);
    if (this.ground.tool) return this.ground.end();
    if (this.upgrading) {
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
    super.end(rules, s, hud);
  }
}
