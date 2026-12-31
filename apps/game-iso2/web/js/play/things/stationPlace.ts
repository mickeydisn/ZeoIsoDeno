/**
 * The monorail station or depot in hand: asked for in a quarter's window or the monorail bar, then the next click on
 * the map builds it. R turns it, gold or red by `spotFor` or `depotSpot`, the reason said by the pointer; the reach
 * of the quarter is shown, or the way the line leaves a depot.
 */
import { say } from "../../../../../../libs/engine/game/rules.ts";
import { type Yard, yardAt, yardSpot } from "../../../../../../libs/engine/game/mono/yard.ts";
import { depotSpot, monoGround } from "../../../../../../libs/engine/game/mono/look.ts";
import { spotFor } from "../../../../../../libs/engine/game/mono/outpostSpot.ts";
import { DECK_LEVELS, stationCells } from "../../../../../../libs/engine/game/mono/net.ts";
import type { Side, StationKind } from "../../../../../../libs/engine/game/mono/types.ts";
import type { Action, GameState, Point, Rules, Why, WorldView } from "../../../../../../libs/engine/game/types.ts";
import type { SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import { stationGhost, yardGhost } from "../network/mono.ts";

const REACH = "#ffc94a", WAY = "#ffffff", UP = 60;

export class StationPlace {
  waiting: { of: number; kind: StationKind; two?: boolean; village?: string } | null = null;
  turn: Side = 0;
  /** The tile under the pointer. */
  over: Point | null = null;
  /** Does the action; the refusal in words, or "". Set by the page. */
  send: ((a: Action) => string) | null = null;
  /** The hand is emptied, and what to do is said. Set by the page. */
  taken: () => void = () => {};
  told: (text: string) => void = () => {};
  private made: { from: unknown[]; things: SceneThing[] } = { from: [], things: [] };

  /** `two`: a station of two platforms, with its crossover and signals. `village`: beside its outpost (`of`: 0). */
  take(of: number, kind: StationKind, two = false, village?: string): void {
    this.taken();
    this.waiting = { of, kind, two, ...(village === undefined ? {} : { village }) }, this.over = null, this.turn = 0;
    this.told(`${two ? "Gare à deux quais" : "Quai simple"} : clique sur le sol. R pour tourner, clic droit ou Échap pour annuler.`);
  }

  takeDepot(): void {
    this.taken();
    this.waiting = { of: 0, kind: "depot" }, this.over = null, this.turn = 0;
    this.told("Dépôt : clique loin des quartiers. La flèche montre la sortie, R pour tourner, clic droit ou Échap pour annuler.");
  }

  drop(): void {
    if (!this.waiting) return;
    this.waiting = this.over = null;
    this.told("");
  }

  rotate(): void {
    this.turn = ((this.turn + 1) % 4) as Side;
  }

  /** The first tile of the station when the pointer is on `at`: the middle of its line is under it. */
  origin(at: Point): Point {
    const c = stationCells(this.waiting!.kind, 0, 0, this.turn).find((q) => q.j === 0 && q.i === (this.waiting!.kind === "stop" ? 0 : 1))!;
    return { x: at.x - c.x, y: at.y - c.y };
  }

  /** Where it would stand, or why not. */
  private spot(s: GameState, rules: Rules, view: WorldView | undefined, at: Point) {
    const { of, kind, two, village } = this.waiting!;
    return kind === "depot" ? depotSpot(s, rules, view, at.x, at.y, this.turn) : (two ? yardSpot : spotFor)(s, rules, view, of, at.x, at.y, this.turn, village);
  }

  private why(rules: Rules, spot: object): string {
    return "code" in spot ? say(rules, (spot as Why).code, (spot as Why).vars) : "";
  }

  /** The click on the map. */
  put(s: GameState, rules: Rules, view: WorldView | undefined, at: Point): void {
    if (!this.waiting) return;
    const o = this.origin(at), no = this.why(rules, this.spot(s, rules, view, o));
    if (no) return this.told(no);
    const where = { x: o.x, y: o.y, turn: this.turn };
    const refused = this.send?.(this.waiting.kind === "depot" ? { type: "mono", op: "depot", ...where } : { type: "mono", op: "station", of: this.waiting.of, ...where, ...(this.waiting.two ? { two: true } : {}), ...(this.waiting.village === undefined ? {} : { village: this.waiting.village }) });
    if (!refused) this.drop();
  }

  /** The tiles within reach of the quarter `of`, or of the outpost in hand. */
  private reach(s: GameState, view: WorldView | undefined, of: number, n: number): SceneThing {
    const village = this.waiting?.village;
    const own = village === undefined
      ? s.placed.filter((p) => p.id === of || p.part?.of === of).flatMap((p) => p.cells)
      : [...view?.outpostAt?.(village)?.plot ?? []].map((k) => k.split(",").map(Number)).map(([x, y]) => ({ x, y }));
    const seen = new Set(own.map((c) => `${c.x},${c.y}`)), reach: [number, number][] = [];
    for (const c of own) {
      for (let x = c.x - n; x <= c.x + n; x++) {
        for (let y = c.y - n; y <= c.y + n; y++) if (!seen.has(`${x},${y}`)) seen.add(`${x},${y}`), reach.push([x, y]);
      }
    }
    return { kind: "mark", id: "mono-reach", shape: "tiles", tiles: reach, color: REACH, alpha: 0.08, edge: true, dashed: true };
  }

  marks(s: GameState, rules: Rules, view: WorldView | undefined): SceneThing[] {
    if (!this.waiting) return [];
    const from = [this.waiting, this.turn, this.over?.x, this.over?.y, s.placed, s.paths, (s as { mono?: unknown }).mono];
    if (from.every((v, i) => v === this.made.from[i])) return this.made.things;
    const { of, kind, two } = this.waiting;
    const things: SceneThing[] = kind === "depot" ? [] : [this.reach(s, view, of, rules.settings.mono!.reach)];
    if (this.over) {
      const o = this.origin(this.over), spot = this.spot(s, rules, view, o), no = this.why(rules, spot), ground = monoGround(s, view), level = "level" in spot ? spot.level as number : ground(o.x, o.y);
      if (two) things.push(...yardGhost(kind, "halls" in spot ? spot as unknown as Yard : yardAt(kind, o.x, o.y, this.turn, 1, level + DECK_LEVELS), level, !no, { level: ground }, s));
      else things.push(...stationGhost(kind, o.x, o.y, this.turn, level, !no, { level: ground }));
      if (kind === "depot") {
        // from the open track to the tile before the entrance: where the line goes on
        const line = stationCells(kind, o.x, o.y, this.turn).filter((c) => c.j === 0), [from, end] = line.slice(-2);
        things.push({ kind: "mark", id: "mono-way", shape: "route", tiles: [[end.x, end.y], [2 * end.x - from.x, 2 * end.y - from.y]], color: WAY, arrow: true });
      }
      if (no) things.push({ kind: "mark", id: "mono-why", shape: "text", text: no, x: this.over.x, y: this.over.y, w: 1, h: 1, up: UP });
    }
    this.made = { from, things };
    return things;
  }
}
