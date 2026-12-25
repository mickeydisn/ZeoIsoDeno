/** The fence round the storage yards, and the wheat that grows on the farm's own field tiles. */
import { assert, assertEquals } from "@std/assert";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";

const WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

Deno.test("a storage yard is fenced all round, with a way out: nobody is shut in", () => {
  for (const [name, unit] of [["grow_store1", "reserve"], ["grow_store2", "granary"]]) {
    for (const seed of [1, 7, 23]) {
      for (const n of [1, 6, 14]) {
        const units = Array.from({ length: n }, (_, i) => [unit, "FP", "relay", "worker", "bench"][i % 5]).map((target) => ({ target, bias: "radial" as const, targetFirst: true, steps: 1 }));
        const config = normalizeConfig(structuredClone(BUILDINGS[name]));
        const res = grow(config, { config: name, seed, units, blocked: [], reach: 14 });
        assert(res.ok);
        const walls = new Set(res.closed.filter((t) => /^Fence(?!Gate)/.test(res.names[t[2]])).map((t) => `${t[0]},${t[1]}`));
        assert(walls.size > 8 && res.closed.some((t) => res.names[t[2]] === "FenceGate"), `${name} ${seed} ${n}: a fence and a gate`);
        const xs = [...walls].map((k) => +k.split(",")[0]), ys = [...walls].map((k) => +k.split(",")[1]);
        const parts = new Set(res.grown.filter((t) => !["0"].includes(res.names[t[2]]) && /Single|^(reserve|granary|relay)/i.test(res.names[t[2]])).map((t) => `${t[0]},${t[1]}`));
        const seen = new Set(["0,0"]), run = [[0, 0]];
        let out = false;
        for (const [x, y] of run) {
          if (x < Math.min(...xs) || x > Math.max(...xs) || y < Math.min(...ys) || y > Math.max(...ys)) {
            out = true;
            break;
          }
          for (const [dx, dy] of WAYS) {
            const k = `${x + dx},${y + dy}`;
            if (!seen.has(k) && !walls.has(k) && !parts.has(k)) seen.add(k), run.push([x + dx, y + dy]);
          }
        }
        assert(out, `${name} ${seed} ${n}: a way out`);
        assertEquals(res.grown.filter((t) => walls.has(`${t[0]},${t[1]}`)).length, 0, "no fence over what stands");
      }
    }
  }
});
