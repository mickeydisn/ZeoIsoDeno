/** The inventory, computed from the real rules and configs: every quarter has blocks, every tile it shows exists. */
import { assert, assertEquals } from "@std/assert";
import { rules } from "../../../libs/engine/game/tests/growGame.ts";
import { BUILDINGS } from "../../../libs/engine/generator/building/tests/buildings.ts";
import { normalizeConfig } from "../../../libs/engine/generator/building/config/normalize.ts";
import { blockLayout, blocksOfQuarter, bodyShape, moduleShape, PART_NAMES, quartersOf, shapesFor } from "../web/inventory.ts";

Deno.test("inventory: every growing building gives blocks, and every tile shown is in its config", () => {
  const configs = new Map(Object.entries(BUILDINGS).map(([id, c]) => [id, normalizeConfig(structuredClone(c))]));
  const quarters = quartersOf(rules);
  assertEquals(quarters.length, rules.builds.filter((b) => b.grows).length);
  for (const q of quarters) {
    const cfg = configs.get(q.config)!, have = new Set([...cfg.startTileOptions, ...cfg.listFaceKey].map((t) => t.name));
    const blocks = blocksOfQuarter(q, quarters, configs);
    assert(blocks.length > 0, q.config);
    for (const b of blocks) {
      const at = `${q.config}:${b.target}`;
      assert(blockLayout(cfg, q, b).length > 0, `${at}: no picture`);
      const cuts = b.sort === "body" ? shapesFor(cfg, b.target).map((s) => bodyShape(cfg, b.target, s)) : Object.keys(PART_NAMES).map((p) => moduleShape(cfg, b.target, p));
      if (b.sort === "body") assert(cuts.length > 0 && cuts.every((c) => c), `${at}: a shape is missing`);
      for (const name of [...b.tiles, ...cuts.flatMap((c) => [...c?.used.keys() ?? []])]) assert(have.has(name), `${at}: ${name}`);
    }
  }
});
