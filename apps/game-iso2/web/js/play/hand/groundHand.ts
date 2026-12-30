/**
 * The ground tools in the hand (engine/game/terraform.ts): the brush shown under the mouse, and the stroke. Held and
 * dragged, the brush does its work once on each tile it goes over; the whole stroke is one step of the undo.
 */
import { revealed } from "../../../../../../libs/engine/game/land/fog.ts";
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import { brushMax, brushTiles, COATS, type GroundPlan, groundPlan } from "../../../../../../libs/engine/game/land/terraform.ts";
import type { Point, Rules, WorldView } from "../../../../../../libs/engine/game/types.ts";
import type { HudView } from "../../../../../../libs/web/gameUi/play/screen/screen.ts";
import type { GameSession } from "../../../../../../libs/web/gameUi/games/session.ts";
import type { GroundSteps, LaidLine } from "../../../../../../libs/web/gameUi/paths/undo.ts";
import type { GroundTool } from "../../../../../../libs/engine/game/work/toolKinds.ts";

export const GROUND_NAMES: Record<GroundTool, string> = { raise: "Élever", lower: "Creuser", flatten: "Aplanir", smooth: "Lisser", paint: "Peindre" };

/** What the brush shows: the tiles it would change (up, down, painted), those it leaves, and those it may not touch. */
export interface BrushShown {
  up: Point[];
  down: Point[];
  /** Tiles the brush covers and does not change. */
  same: Point[];
  refused: Point[];
  painted: Point[];
  color: string;
  at: Point;
  label: string;
}

interface Stroke {
  button: number;
  tool: GroundTool;
  coat: number;
  level: number;
  last: Point;
  done: Set<string>;
  session: GameSession;
  earth: Record<string, number>;
  paint: Record<string, number>;
}

/** The entries of `keys` as they are in `from`, for `groundBack`. */
const valuesOf = (keys: string[], from: Record<string, number>): GroundSteps => keys.map((k) => {
  const [x, y] = k.split(",").map(Number);
  return [x, y, from[k] ?? null];
});
const changedKeys = (a: Record<string, number>, b: Record<string, number>): string[] => a === b ? [] : [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]);

/** The tiles the mouse went over between two frames. */
function between(a: Point, b: Point): Point[] {
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y), 1);
  return Array.from({ length: n }, (_, i) => ({ x: Math.round(a.x + (b.x - a.x) * (i + 1) / n), y: Math.round(a.y + (b.y - a.y) * (i + 1) / n) }));
}

export class GroundHand {
  /** The tool in hand; null: the hand lays paths or canals. */
  tool: GroundTool | null = null;
  coat = 3;
  /** The size asked for: the brush takes the widest one known up to it. */
  want = 99;
  view: WorldView = {};
  show: (brush: BrushShown | null) => void = () => {};
  onLaid: (line: LaidLine) => void = () => {};
  /** The button just went down: taken up at the next `update`, which knows the game. */
  private pressed: { button: number; tile: Point } | null = null;
  private stroke: Stroke | null = null;
  private seen: { key: string; earth: unknown; paint: unknown; plan: GroundPlan; tiles: Point[] } | null = null;

  get drawing(): boolean {
    return !!this.pressed || !!this.stroke;
  }

  size(s: GameSession["state"], rules: Rules): number {
    return Math.min(this.want, brushMax(s, rules));
  }

  /** A wider or narrower brush. */
  resize(step: 1 | -1, s: GameSession["state"], rules: Rules): void {
    this.want = Math.max(1, Math.min(brushMax(s, rules), this.size(s, rules) + 2 * step));
  }

  start(button: number, tile: Point | null): void {
    // the other button during a stroke takes it all back
    if (this.stroke && button !== this.stroke.button) return this.cancel();
    if (tile) this.pressed = { button, tile };
  }

  /** Stops the stroke and gives back what it changed. */
  cancel(): void {
    const k = this.stroke;
    this.stroke = this.pressed = null;
    this.seen = null;
    this.show(null);
    if (!k) return;
    const earth = k.session.state.earth ?? {}, paint = k.session.state.paint ?? {};
    const e = changedKeys(k.earth, earth), p = changedKeys(k.paint, paint);
    if (e.length || p.length) k.session.dispatch({ type: "groundBack", earth: valuesOf(e, k.earth), paint: valuesOf(p, k.paint) });
  }

  /** What the button does with the tool in hand: the right one is the contrary (lower, clean). */
  private work(button: number): { tool: GroundTool; coat: number } | null {
    const tool = this.tool!;
    if (button === 0) return { tool, coat: this.coat };
    if (tool === "paint") return { tool, coat: 0 };
    return tool === "raise" || tool === "lower" ? { tool: tool === "raise" ? "lower" : "raise", coat: 0 } : null;
  }

  update(rules: Rules, s: GameSession, hud: HudView, tile: Point | null, mx: number, my: number): void {
    if (!tile) return this.stroke ? undefined : (this.show(null), void hud.tip(null, mx, my));
    const size = this.size(s.state, rules), first = this.pressed;
    this.pressed = null;
    if (first) {
      const work = this.work(first.button);
      if (work) {
        this.stroke = {
          button: first.button,
          ...work,
          level: work.tool === "flatten" ? this.levelAt(s.state, rules, first.tile) : 0,
          last: first.tile,
          done: new Set(),
          session: s,
          earth: s.state.earth ?? {},
          paint: s.state.paint ?? {},
        };
        this.apply(rules, brushTiles(first.tile, size));
      }
    }
    const k = this.stroke;
    if (k && (tile.x !== k.last.x || tile.y !== k.last.y)) {
      this.apply(rules, between(k.last, tile).flatMap((at) => brushTiles(at, size)));
      k.last = tile;
    }
    this.preview(rules, s.state, hud, tile, size, mx, my);
  }

  private apply(rules: Rules, under: Point[]): void {
    const k = this.stroke!, st = k.session.state;
    const tiles = under.filter((t) => {
      const key = tileKey(t.x, t.y);
      if (k.done.has(key) || !revealed(st, rules, t.x, t.y)) return false;
      k.done.add(key);
      return true;
    });
    if (!tiles.length) return;
    const level = k.tool === "flatten" ? k.level : undefined, plan = groundPlan(st, rules, this.view, k.tool, tiles, level);
    // nothing said for a stroke over what may not change: the brush shows it
    const no = new Set(plan.refused.map((t) => tileKey(t.x, t.y)));
    const some = k.tool === "paint" ? tiles.some((t) => !no.has(tileKey(t.x, t.y)) && (st.paint?.[tileKey(t.x, t.y)] ?? 0) !== k.coat) : plan.change.length > 0;
    if (some) k.session.dispatch({ type: "ground", tool: k.tool, tiles, ...(level === undefined ? {} : { level }), ...(k.tool === "paint" ? { coat: k.coat } : {}) });
  }

  /** Where a tile stands now, as the tools read it: what may not change (a path, a building) has a level too. */
  private levelAt(st: GameSession["state"], _rules: Rules, at: Point): number {
    const land = this.view.growLand?.(st);
    return land?.shown?.(at.x, at.y) ?? land?.level(at.x, at.y) ?? st.earth?.[tileKey(at.x, at.y)] ?? 0;
  }

  private preview(rules: Rules, st: GameSession["state"], hud: HudView, at: Point, size: number, mx: number, my: number): void {
    const tool = this.stroke?.tool ?? this.tool!, coat = this.stroke?.coat ?? this.coat, done = this.stroke?.done;
    const level = tool === "flatten" ? this.stroke?.level ?? this.levelAt(st, rules, at) : undefined;
    const key = `${tool} ${coat} ${size} ${at.x},${at.y} ${level} ${done?.size}`;
    if (key !== this.seen?.key || st.earth !== this.seen.earth || st.paint !== this.seen.paint) {
      const tiles = brushTiles(at, size), open = tiles.filter((t) => !done?.has(tileKey(t.x, t.y)) && revealed(st, rules, t.x, t.y));
      this.seen = { key, earth: st.earth, paint: st.paint, tiles, plan: groundPlan(st, rules, this.view, tool, open, level) };
    }
    const { plan, tiles } = this.seen, up = plan.change.filter((t) => t.to > t.from), down = plan.change.filter((t) => t.to < t.from);
    const no = new Set(plan.refused.map((t) => tileKey(t.x, t.y)));
    const refused = tiles.filter((t) => no.has(tileKey(t.x, t.y)) && !done?.has(tileKey(t.x, t.y)));
    const painted = tool === "paint" ? tiles.filter((t) => !no.has(tileKey(t.x, t.y)) && (st.paint?.[tileKey(t.x, t.y)] ?? 0) !== coat) : [];
    const used = new Set([...up, ...down, ...refused, ...painted].map((t) => tileKey(t.x, t.y)));
    const color = COATS.find((c) => c.id === coat)?.color ?? "#ffffff";
    this.show({ up, down, refused, painted, color, same: tiles.filter((t) => !used.has(tileKey(t.x, t.y))), at, label: `${size} × ${size}` });
    const what = tool === "paint" ? coat ? `Peindre : ${COATS[coat - 1].name}` : "Effacer la peinture" : GROUND_NAMES[tool];
    const other = this.tool === "raise" ? "Clic droit : creuser" : this.tool === "lower" ? "Clic droit : élever" : this.tool === "paint" ? "Clic droit : effacer" : this.tool === "flatten" ? "Met à la hauteur de la case où le geste commence" : "Adoucit les marches";
    hud.tip({ name: `${what} · ${size} × ${size}`, gives: other, more: ["Maj + molette ou + / - : taille de la brosse"], hint: tiles.length === refused.length ? "Rien à changer ici." : "", far: tiles.length === refused.length, item: null }, mx, my);
  }

  /** The stroke ends: one step of the undo. */
  end(): void {
    const k = this.stroke;
    this.stroke = this.pressed = null;
    this.seen = null;
    if (!k) return;
    const earth = k.session.state.earth ?? {}, paint = k.session.state.paint ?? {};
    const e = changedKeys(k.earth, earth), p = changedKeys(k.paint, paint);
    if (!e.length && !p.length) return;
    this.onLaid({ tiles: [], kind: "earth", earth: [], ground: { before: { earth: valuesOf(e, k.earth), paint: valuesOf(p, k.paint) }, after: { earth: valuesOf(e, earth), paint: valuesOf(p, paint) } } });
  }
}
