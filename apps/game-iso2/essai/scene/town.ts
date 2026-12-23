/** A false town for the trial: buildings of every footprint, roads, belts with goods, people who walk. No game rule. */
import { ITEM_STRIDE, JOIN, type SceneDir, type SceneGround, type SceneSprite, type SceneThing } from "@iso-game/protocol/scene.ts";
import { HOUSE_SIZES } from "./testSheets.ts";

/** One block: a crossroad of streets every BLOCK tiles, a belt in the middle of each street. */
const BLOCK = 8;
/** About the level of the land there. */
export const LEVEL = 150;
const DIRS: SceneDir[] = ["NE", "NW", "SW", "SE"];

export interface Walker {
  sprite: SceneSprite;
  /** Along x or along y. */
  alongX: boolean;
  way: 1 | -1;
}

/** `side` blocks on a side, around (0, 0). */
export function town(side: number) {
  const things: SceneThing[] = [], hidden: [number, number][] = [], levels: { x: number; y: number; level: number }[] = [];
  const from = -Math.floor(side / 2) * BLOCK, to = from + side * BLOCK;
  for (let x = from - 3; x <= to + 3; x++) for (let y = from - 3; y <= to + 3; y++) hidden.push([x, y]), levels.push({ x, y, level: LEVEL });
  const seen = new Set<string>();
  const ground = (g: Omit<SceneGround, "kind" | "id">) => {
    const id = `g${g.x},${g.y}`;
    if (!seen.has(id)) seen.add(id), things.push({ kind: "ground", id, ...g });
  };
  const at: number[] = [];
  let good = 0;
  for (let k = from; k <= to; k += BLOCK) {
    for (let v = from; v <= to; v++) {
      const cross = (v - from) % BLOCK === 0;
      ground({ x: k, y: v, look: "road", joins: JOIN.NW | JOIN.SE | (cross ? JOIN.NE | JOIN.SW : 0) });
      ground({ x: v, y: k, look: "road", joins: JOIN.NE | JOIN.SW | (cross ? JOIN.NW | JOIN.SE : 0) });
      if (cross) continue;
      // a belt beside each street, nine goods per tile
      ground({ x: v, y: k + 1, look: "belt", joins: JOIN.NE | JOIN.SW, dir: "NE" });
      for (let i = 0; i < 9; i++) at.push(v + i / 9, k + 1.5, good++ % 3, 0, 0);
    }
  }
  let n = 0;
  for (let bx = from; bx < to; bx += BLOCK) {
    for (let by = from; by < to; by += BLOCK) {
      // the free ground of a block: 7 x 6 tiles from (bx + 1, by + 2)
      let x = bx + 1;
      const rows: [number, number][] = [[by + 2, 3], [by + 5, 3]];
      for (const [y, deep] of rows) {
        for (x = bx + 1; x < bx + BLOCK;) {
          const fits = HOUSE_SIZES.filter((s) => s.h <= deep && s.w <= bx + BLOCK - x);
          const s = fits[n * 7 % fits.length], dir = DIRS[s.w === s.h ? n % 4 : n % 2 * 2];
          things.push({ kind: "sprite", id: `b${n++}`, label: s.id, x, y, w: s.w, h: s.h, dir });
          x += s.w;
        }
      }
    }
  }
  return { things, hidden, levels, goods: new Float32Array(at), from, to, buildings: n };
}

/** `count` people on the streets, sent as straight moves. */
export function walkers(count: number, from: number, to: number): Walker[] {
  const lanes = (to - from) / BLOCK + 1;
  return Array.from({ length: count }, (_, i) => {
    const alongX = i % 2 === 0, lane = from + (i >> 1) % lanes * BLOCK, along = from + i * 0.618 % 1 * (to - from);
    const [x, y] = alongX ? [along, lane] : [lane, along];
    const way = i % 4 < 2 ? 1 : -1;
    const dir: SceneDir = alongX ? (way > 0 ? "NE" : "SW") : way > 0 ? "NW" : "SE";
    return { alongX, way, sprite: { kind: "sprite", id: `w${i}`, label: i % 3 ? "bld_man_blue" : "bld_man_red", x, y, w: 1, h: 1, dir } as SceneSprite };
  });
}

/** The next `ms` of a walk: to where they are going, turning back at the end of the street. */
export function walkOn(w: Walker, ms: number, from: number, to: number): SceneSprite {
  const s = w.sprite, x = s.move?.x ?? s.x, y = s.move?.y ?? s.y, v = w.alongX ? x : y;
  let next = v + w.way * 1.6 * ms / 1000;
  if (next > to || next < from) next = Math.max(from, Math.min(to, next)), w.way = -w.way as 1 | -1;
  return w.sprite = { ...s, x, y, move: { x: w.alongX ? next : x, y: w.alongX ? y : next, ms } };
}

/** The goods one tile further every second: they come back where they were. */
export const moveGoods = (at: Float32Array): Float32Array => {
  const out = new Float32Array(at);
  for (let i = 0; i < out.length; i += ITEM_STRIDE) out[i + 3] = 1 / 3;
  return out;
};
