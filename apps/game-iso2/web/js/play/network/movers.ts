/**
 * What runs between places: carts and the plane of the links, boats on their way of water, the fishers' boats,
 * the porter robots with their loads, the carts of the groups sent away. Pure.
 */
import { CART, goodLabel, LINK_LOAD, PLANE, ROAD_LOAD, ROBOT, vehicleLabel, wagonFor } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import { BOAT_LONG } from "../../../../../../libs/engine/asset/isoLife/scale.ts";
import { type BoatLook, boatOf, BoatWays, DWELL, BOAT_SPEED, sailing } from "../../../../../../libs/engine/game/boatWays.ts";
import { onRoad } from "../../../../../../libs/engine/game/roadTrips.ts";
import type { GameState, Point, Rules } from "../../../../../../libs/engine/game/types.ts";
import { townTransport } from "../../../../../../libs/engine/game/townTransport.ts";
import { lowBridges, quayReach } from "../../../../../../libs/engine/game/waterway.ts";
import { shuttle, shuttleLeg } from "../../../../../../libs/engine/game/wires.ts";
import type { SceneSprite } from "../../../../../../iso-game/protocol/scene.ts";
import { underDeck } from "./decks.ts";
import { heading8, levelAt } from "./geo.ts";
import type { Gliders, Pose } from "./motion.ts";
import type { Land } from "./paths.ts";

/** Seconds of a trip of 10 tiles when the rules say nothing. */
const TRIP = 20;
/** Levels the plane flies above the land. */
const PLANE_UP = 5;

/** The point at `t` (0..1) of a line of tiles, and its direction. */
export function onLine(points: Point[], t: number): { x: number; y: number; dx: number; dy: number } {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  let left = Math.max(0, Math.min(1, t)) * lengths.reduce((a, b) => a + b, 0), i = 0;
  while (i < lengths.length - 1 && left > lengths[i]) left -= lengths[i++];
  const a = points[i], b = points[i + 1] ?? a, k = lengths[i] ? left / lengths[i] : 0;
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: b.x - a.x, dy: b.y - a.y };
}

/** The share of its way that a boat leaves free at each end, to turn round off the quay: half its length, a quarter of the way at most. */
export function quayRoom(look: string, way: Point[]): number {
  const long = way.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - way[i].x, p.y - way[i].y), 0);
  return long ? Math.max(0, Math.min(long / 4, (BOAT_LONG[look] ?? 4) / 2 - 1.5)) / long : 0;
}

export class Movers {
  private ways: BoatWays;
  private canals: GameState["canals"];
  /** By robot: where it was and where it goes by itself since then. */
  private robots = new Map<number, { x: number; y: number; vx: number; vy: number; since: number }>();
  /** The state last seen, and when: the game's time goes on from there. */
  private seen: { time: number; since: number } = { time: -1, since: 0 };

  constructor(private gliders: Gliders, private land: () => Land, private deck: (x: number, y: number) => number = () => 0) {
    this.ways = this.waysNow();
  }

  private waysNow(): BoatWays {
    return new BoatWays((tiles) => tiles.filter((t) => this.land().water?.(t.x, t.y)));
  }

  things(s: GameState, rules: Rules, now: number): SceneSprite[] {
    // a canal dug or filled changes the ways of the boats
    if (s.canals !== this.canals) this.canals = s.canals, this.ways = this.waysNow();
    if (this.seen.time !== s.time) this.seen = { time: s.time, since: now };
    const passed = Math.min(1, (now - this.seen.since) / 1000), time = (ahead: number) => s.time + passed + ahead;
    const out: SceneSprite[] = [], land = this.land();
    const add = (id: string, at: (ahead: number) => Pose) => out.push(this.gliders.sprite(`net:mover:${id}`, now, at));
    const ground = (x: number, y: number) => levelAt(land, x, y);
    // who goes by road takes the deck of a bridge; a boat passes under it
    const road = (x: number, y: number) => ground(x, y) + this.deck(x, y);
    const boat = (id: string, look: BoatLook | "barque_peche", way: Point[], sail: number, offset: number, item: string | ((back: boolean) => string | undefined)) =>
      add(id, (ahead) => {
        const at = sailing(time(ahead) + offset, sail), points = at.back ? [...way].reverse() : way;
        // a long boat turns round off the quay: it keeps half its length from each end of its way
        const share = at.back ? 1 - at.t : at.t, off = quayRoom(look, points);
        const p = onLine(points, off + share * (1 - 2 * off)), cargo = typeof item === "string" ? item : item(at.back);
        return { x: p.x, y: p.y, z: ground(p.x, p.y), label: vehicleLabel(look), dir: heading8(p.dx, p.dy), behind: underDeck(s.decks, p.x, p.y), ...(cargo ? { over: [{ label: goodLabel(cargo), dx: 0, dy: -18, dir: "NE" }] } : {}) };
      });

    const place = (id: number): Point | undefined => id === 0 ? s.home ?? s.world.arrival : s.towns?.find((t) => t.id === id);
    const level = (id: number) => s.towns?.find((t) => t.id === id)?.level ?? 1;
    for (const link of townTransport(rules) ? s.links ?? [] : []) {
      const a = place(link.a), b = place(link.b), def = rules.links?.find((l) => l.id === link.kind);
      // the trains of a link are drawn by the rails when laid: not as movers
      if (!a || !b || /train/.test(link.kind)) continue;
      if (def?.water) {
        const way = this.ways.way(a, b, lowBridges(s), quayReach(s.placed));
        if (!way || way.length < 2) continue;
        const count = Math.min(3, Math.max(level(link.a), level(link.b))) + Number(s.placed.some((p) => p.built && p.build === "shipyard"));
        const look = boatOf(s.age, link.item), sail = way.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - way[i].x, p.y - way[i].y), 0) / BOAT_SPEED[look];
        for (let i = 0; i < count; i++) boat(`${link.id}:${i}`, look, way, sail, link.id * 5 + (i * 2 * (DWELL + sail)) / count, (back) => back ? link.back : link.item);
        continue;
      }
      const length = Math.hypot(b.x - a.x, b.y - a.y), trip = (def?.tripSeconds ?? TRIP) * Math.max(1, length / 10), plane = /plane/.test(link.kind);
      add(`${link.id}`, (ahead) => {
        const t = time(ahead) + link.id * 7, { back } = shuttleLeg(t, trip), k = shuttle(t, trip);
        const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, way = back ? -1 : 1;
        const dir = heading8((b.x - a.x) * way, (b.y - a.y) * way);
        if (plane) return { x, y, z: ground(x, y) + PLANE_UP, label: PLANE, dir, fps: 8 };
        return { x, y, z: road(x, y), label: CART, dir, fps: 8, over: [{ label: LINK_LOAD, dx: 0, dy: 0 }] };
      });
    }
    for (const p of s.placed) {
      if (!p.built || p.build !== "fisher") continue;
      const way = this.ways.fishingWay(p.id, p.cells[0], lowBridges(s));
      if (!way || way.length < 2) continue;
      const length = way.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - way[i].x, q.y - way[i].y), 0);
      boat(`fisher:${p.id}`, "barque_peche", way, length / 0.9, p.id * 7, (back) => back ? "fish" : undefined);
    }
    for (const r of s.robots ?? []) {
      let known = this.robots.get(r.id);
      if (!known || known.x !== r.x || known.y !== r.y) {
        const dt = known ? (now - known.since) / 1000 : 0, speed = dt > 0 && dt < 1;
        this.robots.set(r.id, known = { x: r.x, y: r.y, vx: speed ? (r.x - known!.x) / dt : 0, vy: speed ? (r.y - known!.y) / dt : 0, since: now });
      }
      const k = known, next = r.route?.[r.leg];
      add(`robot:${r.id}`, (ahead) => {
        const t = Math.min(0.6, (now - k.since) / 1000 + ahead), x = k.x + k.vx * t, y = k.y + k.vy * t;
        const dir = heading8(k.vx || (next ? next.x - x : 1), k.vy || (next ? next.y - y : 0));
        return { x, y, z: road(x, y), label: ROBOT, dir, fps: k.vx || k.vy ? 8 : 0, ...(r.carry?.n ? { over: [{ label: goodLabel(r.carry.id), dx: 0, dy: -30, dir: "NE" }] } : {}) };
      });
    }
    onRoad(s, rules).forEach((g, i) => {
      if (g.kind !== "cart") return;
      add(`road:${i}`, (ahead) => {
        const c = onRoad({ ...s, time: time(ahead) }, rules)[i] ?? g, x = c.x - 0.5, y = c.y - 0.5;
        const load = c.loaded ? wagonFor({ id: "crate", n: 1 }).load : null;
        return { x, y, z: road(x, y), label: CART, dir: heading8(Math.sin(c.turn), Math.cos(c.turn)), fps: 8, ...(load ? { over: [{ label: ROAD_LOAD, dx: 0, dy: 0 }] } : {}) };
      });
    });
    return out;
  }
}
