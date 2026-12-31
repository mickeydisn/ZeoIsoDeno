/**
 * The trade on the map (engine: trade/routes.ts): the merchants on their path, loaded on the way back, and the paths
 * of the routes of the trading post whose tab is open. A merchant is only a time: its place is read from the clock,
 * one way taken for each tick, as for the people (people.ts). Pure.
 */
import { tradePath, tradersAt } from "../../../../../../libs/engine/game/trade/routes.ts";
import type { GameState, Point, Rules, WorldView } from "../../../../../../libs/engine/game/types.ts";
import { goodLabel } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import { turnedDir } from "../../../../../../libs/engine/iso/turn.ts";
import { mapTurn } from "../../../../../../libs/web/gameUi/map/followMath.ts";
import type { SceneSprite, SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import { castLabel, goodsAt } from "./cast.ts";
import { walkFps } from "./folk.ts";
import { dirOf } from "./walk.ts";

/** Merchants farther than this from the player and from the middle of the screen are not drawn (tiles). */
const SEEN = 60;
/** Real time of a tick at the plain speed, and the longest believed (ms). */
const BEAT = 250, PAUSE = 600;
/** The paths of the routes, and the one of the village pointed at. */
const COLOR = "#f2d15a", FAINT = 0.2, STRONG = 0.55;

export class Traders {
  private tick = { time: -1, at: 0, beat: BEAT, step: BEAT / 1000 };
  private shown: SceneSprite[] = [];
  private key = "";
  private ways: SceneThing[] = [];

  /** `now` in ms. The same things until the next tick of the game. */
  things(s: GameState, rules: Rules, now: number, near: Point[], deck: (x: number, y: number) => number, view?: WorldView): SceneSprite[] {
    const { tick } = this;
    if (s.time === tick.time) return this.shown;
    const gap = now - tick.at;
    if (gap > 0 && gap < PAUSE) tick.beat += (gap - tick.beat) * 0.3;
    if (tick.time >= 0 && s.time > tick.time) tick.step = Math.min(1, s.time - tick.time);
    tick.time = s.time, tick.at = now;
    const here = tradersAt(s, rules, view), ahead = tradersAt({ ...s, time: s.time + tick.step }, rules, view);
    // two merchants of a route keep their names from one tick to the next by their rank
    const ranked = (list: typeof here) => {
      const seen = new Map<string, number>();
      return list.map((t) => {
        const route = `${t.post}-${t.village}`, i = seen.get(route) ?? 0;
        seen.set(route, i + 1);
        return { ...t, id: `trader-${route}-${i}` };
      });
    };
    const next = new Map(ranked(ahead).map((t) => [t.id, t])), ms = Math.round(tick.beat * 1.15);
    this.shown = ranked(here).flatMap((t): SceneSprite[] => {
      // the points of the engine are middles of tiles
      const x = t.x - 0.5, y = t.y - 0.5;
      if (!near.some((p) => Math.hypot(p.x - x, p.y - y) < SEEN)) return [];
      const then = next.get(t.id), to = then ? { x: then.x - 0.5, y: then.y - 0.5 } : { x, y }, dx = to.x - x, dy = to.y - y, far = Math.hypot(dx, dy);
      const dir = far > 0.01 ? dirOf(dx, dy) : dirOf(Math.sin(t.turn), Math.cos(t.turn));
      // the merchants of a route are listed in the order of their trips
      const trip = s.placed.find((p) => p.id === t.post)?.trade?.find((r) => r.village === t.village)?.trips?.filter((q) => s.time < q.back)[Number(t.id.split("-").at(-1))];
      const good = t.loaded ? trip?.load[0]?.id : undefined;
      const at = good && goodsAt(turnedDir(mapTurn.turn, dir)), up = deck(x, y), upTo = deck(to.x, to.y), lift = up || upTo ? { lift: up } : {};
      return [{
        kind: "sprite", id: t.id, label: castLabel(`man_carrier_${t.village.length % 2 ? "f" : "m"}_${t.loaded ? "carry" : "walk"}`), w: 1, h: 1, x, y, dir,
        fps: walkFps(far / tick.step), move: { ...to, ms, ...(up || upTo ? { lift: upTo } : {}) }, ...lift,
        ...(at ? { over: [{ label: goodLabel(good), dx: at[0], dy: at[1], dir: "NE" }] } : {}),
      }];
    });
    return this.shown;
  }

  /** The paths of the open routes of a post, stronger the one of the village pointed at (shown even if still shut). */
  paths(s: GameState, rules: Rules, focus: { post: number; village: string | null } | null, view?: WorldView): SceneThing[] {
    const post = focus && s.placed.find((p) => p.id === focus.post);
    if (!focus || !post) return this.key = "", this.ways = [];
    const villages = new Set((post.trade ?? []).filter((r) => r.workers > 0).map((r) => r.village));
    if (focus.village) villages.add(focus.village);
    const ways = [...villages].flatMap((village) => {
      const points = tradePath(s, rules, post, village, view);
      return points ? [{ village, points }] : [];
    });
    const key = JSON.stringify([focus.village, ways.map((w) => [w.village, w.points.length, w.points[0], w.points.at(-1)])]);
    if (key === this.key) return this.ways;
    this.key = key;
    return this.ways = ways.map((w): SceneThing => ({
      kind: "mark", id: `trade-${w.village}`, shape: "tiles", tiles: w.points.map((p): [number, number] => [p.x, p.y]), color: COLOR,
      alpha: w.village === focus.village ? STRONG : FAINT, edge: w.village === focus.village,
    }));
  }
}
