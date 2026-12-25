/** What the player is shown of a part's ground is what the rules work, before and after a growth order. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { growZones, zoneTiles } from "../../../web/gameUi/growZones.ts";
import { layerSpots } from "../../../web/gameUi/map/layers.ts";
import { partBuild } from "../tableWork.ts";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { GameState, Placed } from "../types.ts";
import { tilesWithin, zoneAt } from "../zones.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const square = (x: number, y: number) => [{ x, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x + 1, y: y + 1 }];
const placed = (id: number, build: string, cells: { x: number; y: number }[], more: object = {}) =>
  ({ id, build, ...cells[0], r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...more }) as unknown as Placed;
const keys = (l: { x: number; y: number }[] | [number, number][]) => l.map((t) => Array.isArray(t) ? t.join() : `${t.x},${t.y}`).sort();

Deno.test("every part with a zone: shown as the rules work it, and after an order", () => {
  const seen: string[] = [];
  for (const b of rules.builds.filter((b) => b.grows)) {
    for (const k of b.grows!.kinds) {
      const work = k.gives?.work, of = work && rules.builds.find((q) => q.id === work.build);
      if (!of || !(of.extractor || of.planter || of.haul)) continue;
      seen.push(`${b.id}/${k.id}`);
      for (const grove of [undefined, ...of.planter ? [[[5, 5], [6, 5]]] : []]) {
        let s: GameState = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
        const grow = (n: number, order?: object) => ({ seed: 1, level: 0, names: ["x"], grown: [[0, 0, 0, 0, 0]], closed: [], done: [{ kind: k.id, n }], ...(grove ? { grove } : {}), ...(order ? { order } : {}) });
        s.placed = [
          placed(1, b.id, [{ x: 0, y: 0 }], { grow: grow(1, { units: [{ kind: k.id, n: 1 }], got: [] }) }),
          placed(2, partBuild(rules, b.id, k.id, work!.build), square(3, 0), { part: { of: 1, kind: k.id, n: 1 } }),
        ];
        const check = () => {
          const zone = zoneAt(s, rules, s.placed[1])!, solid = growZones(s, rules, 1, k.id).filter((z) => !z.dashed);
          assertEquals(solid.length, 1, `${b.id} ${k.id}`);
          assertEquals(keys(zoneTiles(solid[0])), keys(zone.tiles ?? tilesWithin(zone.mid, zone.radius)), `${b.id} ${k.id}`);
          return zone;
        };
        check();
        const preview = growZones(s, rules, 1, k.id).find((z) => z.dashed)?.r;
        // the order grown: the engine tunes the part
        s.placed[0].grow = grow(2) as unknown as Placed["grow"];
        s.placed[1].part!.n = 2;
        s = reduce(s, { type: "tick", dt: 0.1 }, rules).state;
        const after = check();
        if (!grove && work!.radius) assertEquals(after.radius, preview, `${b.id} ${k.id}: the preview`);
        const spots = layerSpots("coverage", s, rules).filter((q) => !("square" in q));
        if (!grove && spots.length) assert(spots.some((q) => q.x === after.mid.x + 0.5 && q.y === after.mid.y + 0.5 && q.r === after.radius), `${b.id} ${k.id}: the map`);
      }
    }
  }
  assert(["grow_farm2/field", "grow_farm2/reaper", "grow_farm2/stable", "grow_harvest1/nursery", "grow_harvest1/wood"].every((x) => seen.includes(x)), `${seen}`);
});
