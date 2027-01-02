/**
 * The electric line in hand: drawn while the button is held (left: lay, right: erase), as a train line. It says what to
 * draw (`WireShown`, given to the page) and asks the rules (libs/engine/game/current/); no element of the page, no scene.
 */
import { planWire, wiresClosed, type WireStep } from "@iso-engine/game/current/wires.ts";
import { bill } from "@iso-engine/game/mono/lay.ts";
import { tileKey } from "@iso-engine/game/roads/graph.ts";
import { stockOf } from "@iso-engine/game/roads/roads.ts";
import { say } from "@iso-engine/game/rules.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { refusalOf } from "@iso-engine/game/state.ts";
import type { GameState, Point, Rules, Stack, WorldView } from "@iso-engine/game/types.ts";
import { follow, straightLine } from "../../paths/routing.ts";
import type { GameSession } from "../../games/session.ts";
import type { LaidLine } from "../../paths/undo.ts";
import type { HudView } from "../screen/screen.ts";
import type { RouteHand } from "./route.ts";

/** What the page draws for the tool. */
export interface WireShown {
  state: GameState;
  /** The line in hand, all refused when `bad`. */
  steps: WireStep[];
  bad: boolean;
  /** Tiles refused, or to be erased. */
  red: Point[];
  aim: Point[];
}

const NAME = "Ligne électrique";

interface Plan {
  key: string;
  wires: GameState["wires"];
  steps: WireStep[];
  erase: string[];
  red: Point[];
  why: string;
  tip: Parameters<HudView["tip"]>[0];
}

export class WireTool implements RouteHand {
  /** The "Effacer" switch: the left button erases, as the right one does. */
  erasing = false;
  straight = false;
  /** What the rules ask of the world. */
  view: WorldView = {};
  onNeedBridge: () => void = () => {};
  onLaid: (line: LaidLine) => void = () => {};
  private stroke: { erase: boolean; from: Point; trail: Point[] } | null = null;
  private plan: Plan | null = null;

  /** `show`: draws (null: nothing). */
  constructor(private show: (shown: WireShown | null) => void) {}

  get drawing(): boolean {
    return !!this.stroke;
  }

  turn(): void {}
  pick(): void {}
  nextKind(): void {}

  start(button: number, tile: Point | null): void {
    if (this.stroke && !this.stroke.erase && button === 2) return this.cancel();
    if (tile) this.stroke = { erase: button === 2 || this.erasing, from: tile, trail: [tile] };
  }

  cancel(): void {
    this.stroke = this.plan = null;
    this.show(null);
  }

  private price(rules: Rules, st: GameState, cost: Stack[]): { gives: string; lacks: string } {
    const gives = cost.map((c) => say(rules, "ui_path_bill", { n: c.n, item: nameOf(rules, c.id), have: stockOf(st, rules, c.id) })).join(" · ");
    const lacks = cost.filter((c) => stockOf(st, rules, c.id) < c.n).map((c) => say(rules, "ui_path_missing", { n: c.n - stockOf(st, rules, c.id), item: nameOf(rules, c.id) })).join(" · ");
    return { gives, lacks };
  }

  update(rules: Rules, s: GameSession, hud: HudView, tile: Point | null, mx: number, my: number): void {
    const st = s.state, set = rules.settings.current;
    if (!set) return;
    // the mouse left the land: what is drawn stays
    if (this.stroke && !tile) return;
    if (!this.stroke || !tile) {
      this.plan = null;
      this.show({ state: st, steps: [], bad: false, red: [], aim: tile ? [tile] : [] });
      const each = set.line.map((c) => say(rules, "ui_path_each", { n: c.n, item: nameOf(rules, c.id) })).join(" · ") || say(rules, "ui_path_free");
      return hud.tip(tile ? { name: this.erasing ? "Effacer" : NAME, gives: this.erasing ? "Tiens le clic et glisse sur la ligne" : each, hint: "", far: false, item: null } : null, mx, my);
    }
    this.stroke.trail = follow(this.stroke.trail, tile);
    const { from, erase } = this.stroke;
    const key = JSON.stringify([from, tile, erase, this.straight, set.line.map((c) => stockOf(st, rules, c.id))]);
    if (key !== this.plan?.key || this.plan.wires !== st.wires) {
      this.plan = { key, wires: st.wires, ...(erase ? this.erasePlan(rules, st, tile) : this.linePlan(rules, st, tile)) };
    }
    const p = this.plan;
    this.show({ state: st, steps: p.steps, bad: !!p.why, red: p.red, aim: [] });
    hud.tip(p.tip, mx, my);
  }

  private erasePlan(rules: Rules, st: GameState, tile: Point): Omit<Plan, "key" | "wires"> {
    const trail = this.straight ? straightLine(this.stroke!.from, tile) : this.stroke!.trail;
    const red = trail.filter((t) => st.wires?.[tileKey(t.x, t.y)] !== undefined);
    const erase = [...new Set(red.map((t) => tileKey(t.x, t.y)))];
    return { steps: [], erase, red, why: "", tip: { name: say(rules, "ui_route_erase", { n: erase.length }), gives: "", hint: "", far: true, item: null } };
  }

  private linePlan(rules: Rules, st: GameState, tile: Point): Omit<Plan, "key" | "wires"> {
    const none = { steps: [] as WireStep[], erase: [] as string[], red: [] as Point[], why: "" };
    const from = this.stroke!.from;
    const tip = (name: string, gives: string, hint: string) => ({ name, gives, hint, far: !!hint, item: null });
    if (from.x === tile.x && from.y === tile.y) return { ...none, tip: tip(NAME, "Glisse jusqu'au bout de la ligne", "") };
    const got = planWire(st, rules, tileKey(from.x, from.y), tileKey(tile.x, tile.y));
    if ("why" in got) {
      const why = say(rules, got.why, wiresClosed(st, rules)?.vars);
      return { ...none, red: [tile], why, tip: tip(NAME, "", why) };
    }
    const fresh = got.steps.filter((x) => st.wires?.[x.key] === undefined).length;
    const { gives, lacks } = this.price(rules, st, bill([rules.settings.current!.line, fresh]));
    // the rules have the last word: the hand never promises more
    const why = lacks || (refusalOf(st, { type: "wire", op: "lay", steps: got.steps }, rules, this.view)?.text ?? "");
    return { ...none, steps: got.steps, why, tip: tip(`${NAME} · ${say(rules, "ui_route_cells", { n: fresh })}`, gives, why) };
  }

  end(_rules: Rules, s: GameSession, hud: HudView): void {
    const p = this.plan, stroke = this.stroke;
    this.cancel();
    if (!p || !stroke) return;
    if (stroke.erase) {
      if (p.erase.length) s.dispatch({ type: "wire", op: "erase", tiles: p.erase });
    } else if (!p.steps.length) {
      if (p.why) hud.message(p.why, "bad");
    } else {
      const before = s.state.wires ?? {}, events = s.dispatch({ type: "wire", op: "lay", steps: p.steps }); // a refusal is said by the page
      if (!events.some((e) => e.type === "refused")) this.onLaid({ tiles: [], kind: "earth", earth: [], wire: { steps: p.steps, before } });
    }
  }
}
