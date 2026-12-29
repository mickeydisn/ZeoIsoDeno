import { assert } from "jsr:@std/assert";
import { depthIn, pushOut, type Solids } from "../../../libs/engine/game/solids.ts";
import { OUTPOSTS } from "../../../libs/engine/generator/building/grow/families/outpostKinds.ts";
import { villageSite } from "../../../libs/engine/generator/map/villageSite.ts";
import { outpostParts } from "../../../libs/engine/generator/voxelBuilding/outpostSprite.ts";
import { Villages } from "../web/js/play/villages.ts";
import { BODY, Walk } from "../web/js/play/walk.ts";

/** The grid of the flood: points a tenth of a tile apart. */
const N = 10;

Deno.test("outposts: the fence is crossed at the gate only, and the trading house is reached from it", () => {
  for (const people of Object.keys(OUTPOSTS)) {
    for (const seed of [1, 2, 7]) {
      for (let size = 8; size <= 12; size++) {
        const at = `${people} ${seed} ${size}`;
        const parts = outpostParts(people, [{ config: "a", seed, dx: 0, dy: 0, role: "trade", size: String(size) }])!;
        const site = villageSite({ id: people, name: people, at: { x: 0, y: 0 }, parts }, { level: () => 1, water: () => false }, { solid: new Set(), paths: new Set() })!;
        const villages = new Villages(() => null!, () => {});
        (villages as unknown as { done: Map<string, unknown> }).done.set(people, site);
        // a path of the player on every tile: it must open nothing in the fence
        const paths = Object.fromEntries(site.tiles.map((t) => [`${t.x},${t.y}`, {}])) as never;
        const solids = (p: Record<string, never>, extra: Solids["boxes"] = []) => (x: number, y: number): Solids => ({ discs: [], boxes: [...extra, ...villages.solids(x, y, p)] });
        const xs = site.tiles.map((t) => t.x), ys = site.tiles.map((t) => t.y);
        const lo = [Math.min(...xs) - 2, Math.min(...ys) - 2], hi = [Math.max(...xs) + 3, Math.max(...ys) + 3];
        const flood = (of: (x: number, y: number) => Solids) => {
          const seen = new Set([`${lo[0] * N},${lo[1] * N}`]), todo = [[lo[0] * N, lo[1] * N]];
          for (const [i, j] of todo) {
            const s = of(i / N, j / N);
            for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1], [i + 1, j + 1], [i - 1, j - 1], [i + 1, j - 1], [i - 1, j + 1]]) {
              const k = `${a},${b}`;
              if (seen.has(k) || a < lo[0] * N || a > hi[0] * N || b < lo[1] * N || b > hi[1] * N) continue;
              const q = pushOut(s, a / N, b / N, BODY);
              if (Math.hypot(q.x - a / N, q.z - b / N) > 1e-6) continue;
              seen.add(k), todo.push([a, b]);
            }
          }
          return todo.map(([i, j]) => [i / N, j / N]);
        };
        const house = site.tradeTiles.map((k) => k.split(",").map(Number)).filter(([x, y]) => site.tiles.some((t) => t.x === x && t.y === y && t.solid === "house"));
        const atHouse = ([x, y]: number[]) => house.some(([a, b]) => Math.hypot(Math.max(a - x, 0, x - a - 1), Math.max(b - y, 0, y - b - 1)) < 0.35);
        assert(flood(solids({})).some(atHouse), `${at}: trading house not reached`);

        // the gate shut: the house is reached no more
        const inside = new Set(flood(solids({})).map(String));
        const fenceRows = site.tiles.filter((t) => (t.walls ?? 0) & 8).map((t) => t.y);
        const gy = Math.min(...fenceRows), gx = site.tiles.filter((t) => ((t.walls ?? 0) & 8) && t.y === gy).map((t) => t.x);
        // the hole of two tiles in the front side of the fence
        const hole = gx.sort((a, b) => a - b).find((x) => !gx.includes(x + 1) && gx.includes(x + 3))! + 1;
        assert(Number.isFinite(hole), `${at}: no gate`);
        const shut = flood(solids(paths, [{ x0: hole - 0.2, z0: gy - 0.3, x1: hole + 2.2, z1: gy + 0.4 }]));
        assert(inside.size > shut.length && !shut.some(atHouse), `${at}: a way in besides the gate`);

        // and at a run on slow frames, against every side of the fence, from both faces
        for (const t of site.tiles) {
          for (const [bit, dx, dy] of [[1, 1, 0], [2, 0, 1], [4, -1, 0], [8, 0, -1]]) {
            if (!((t.walls ?? 0) & bit)) continue;
            for (const way of [1, -1]) {
              const walk = new Walk({ level: () => 1, wet: () => false, solids: solids(paths) });
              const mid = [t.x + 0.5 + dx * 0.5, t.y + 0.5 + dy * 0.5];
              walk.place(mid[0] - dx * way * 0.7, mid[1] - dy * way * 0.7);
              if (depthIn(solids(paths)(walk.pos.x, walk.pos.y), walk.pos.x, walk.pos.y, BODY)) continue;
              // the keys that go towards +x, +y, -x, -y
              const key = [["KeyW", "KeyD"], ["KeyW", "KeyA"], ["KeyS", "KeyA"], ["KeyS", "KeyD"]][[1, 2, 4, 8].indexOf(way > 0 ? bit : ((bit << 2) % 15))];
              for (const k of [...key, "ShiftLeft"]) walk.key(k, true);
              for (let f = 0; f < 4; f++) {
                walk.update(1 / 20);
                const past = ((walk.pos.x - mid[0]) * dx + (walk.pos.y - mid[1]) * dy) * way;
                const along = Math.abs((walk.pos.x - mid[0]) * dy - (walk.pos.y - mid[1]) * dx);
                assert(past < 0 || along > 0.5, `${at}: crossed at ${t.x},${t.y}`);
                if (along > 0.5) break;
              }
            }
          }
        }
      }
    }
  }
});
