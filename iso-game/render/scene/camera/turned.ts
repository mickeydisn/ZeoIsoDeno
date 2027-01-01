/** What the page asks to draw (places of the world) as it lies in the turned view (@iso-engine/iso/turn.ts). Pure. */
import { turnedDir, turnPoint, turnRect, turnSides, turnTile } from "@iso-engine/iso/turn.ts";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { type Explored, ITEM_STRIDE, type SceneItems, type SceneLeg, type SceneMood, type SceneThing } from "@iso-game/protocol/scene.ts";

export function turnedThing(turn: number, t: SceneThing): SceneThing {
  if (!turn) return t;
  const rect = (r: { x: number; y: number; w: number; h: number }) => turnRect(turn, r.x, r.y, r.w, r.h);
  const tile = ([x, y]: [number, number]) => turnTile(turn, x, y);
  const point = (x: number, y: number) => turnPoint(turn, x, y);
  if (t.kind === "ground") {
    const [x, y] = turnTile(turn, t.x, t.y);
    return { ...t, x, y, ...(t.joins !== undefined ? { joins: turnSides(turn, t.joins) } : {}), dir: turnedDir(turn, t.dir ?? "NE") };
  }
  if (t.kind === "sprite") {
    const leg = <T extends SceneLeg>(l: T): T => ({ ...l, ...pick(turnRect(turn, l.x, l.y, t.w, t.h)), ...(l.dir ? { dir: turnedDir(turn, l.dir) } : {}) });
    return {
      ...t,
      ...rect(t),
      dir: turnedDir(turn, t.dir),
      ...(t.move ? { move: { ...leg(t.move), ...(t.move.then ? { then: t.move.then.map(leg) } : {}) } } : {}),
      ...(t.beam ? { beam: { ...t.beam, yaw: t.beam.yaw + Math.atan2(...turnPoint(turn, 1, 0).reverse() as [number, number]) } } : {}),
      ...(t.over ? { over: t.over.map((o) => o.dir ? { ...o, dir: turnedDir(turn, o.dir) } : o) } : {}),
    };
  }
  // a tile with its pictures, each at its own place on it
  const spot = <T extends { x: number; y: number }>(p: T): T => {
    const [x, y] = tile([p.x, p.y]);
    return { ...p, x, y };
  };
  const built = (l: LayoutTile): LayoutTile => {
    const at = spot(l);
    return { ...at, items: l.items.map((i) => {
      const r = rect({ x: l.x + i.ox, y: l.y + i.oy, w: 1, h: 1 }), m = /^(.*)_(NE|NW|SE|SW)(#.*)?$/.exec(i.key);
      return { ...i, ox: r.x - at.x, oy: r.y - at.y, ...(m ? { key: `${m[1]}_${turnedDir(turn, m[2] as "NE")}${m[3] ?? ""}` } : {}) };
    }) };
  };
  switch (t.shape) {
    case "growth":
      return { ...spot(t), from: t.from.map(built), to: t.to.map(built) };
    case "site":
      return { ...spot(t), coming: t.coming.map(spot), standing: t.standing.map(spot) };
    case "ghost":
      return { ...t, ...rect(t), dir: turnedDir(turn, t.dir) };
    case "tiles":
    case "route":
      return { ...t, tiles: t.tiles.map(tile) };
    case "radius": {
      const [x, y] = point(t.x, t.y);
      return { ...t, x, y };
    }
    case "line":
      return { ...t, points: t.points.map(([x, y, z]): [number, number, number] => [...point(x, y), z]) };
    case "dot": {
      const [x, y] = point(t.x, t.y);
      return { ...t, x, y };
    }
    case "wire":
      return { ...t, from: point(...t.from), to: point(...t.to) };
    default:
      return { ...t, ...rect(t) };
  }
}

const pick = ({ x, y }: { x: number; y: number }) => ({ x, y });

export function turnedMood(turn: number, mood: SceneMood): SceneMood {
  if (!turn) return mood;
  const lights = mood.lights.map((l) => {
    const [x, y] = turnPoint(turn, l.x, l.y);
    return { ...l, x, y };
  });
  return { ...mood, lights, ...(mood.explored ? { explored: turnedAreas(turn, mood.explored) } : {}) };
}

function turnedAreas(turn: number, e: Explored): Explored {
  const { x: cx, y: cy } = turnRect(turn, e.cx, e.cy, e.n, e.n), areas = new Array<string>(e.areas.length);
  for (let k = 0; k < e.areas.length; k++) {
    const [x, y] = turnTile(turn, e.cx + Math.floor(k / e.n), e.cy + k % e.n);
    areas[(x - cx) * e.n + y - cy] = e.areas[k];
  }
  return { ...e, cx, cy, areas: areas.join("") };
}

export function turnedItems(turn: number, items: SceneItems): SceneItems {
  if (!turn) return items;
  const at = items.at.slice();
  for (let i = 0; i < at.length; i += ITEM_STRIDE) {
    [at[i], at[i + 1]] = turnPoint(turn, items.at[i], items.at[i + 1]);
    [at[i + 3], at[i + 4]] = turnPoint(turn, items.at[i + 3], items.at[i + 4]);
  }
  return { labels: items.labels, at };
}
