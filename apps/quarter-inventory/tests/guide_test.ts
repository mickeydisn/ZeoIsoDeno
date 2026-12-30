/** The game told age by age, from the real rules and configs: nothing the rules offer is left out, nothing comes before what it needs. */
import { assert, assertEquals } from "@std/assert";
import { BUILDINGS } from "../../../libs/engine/generator/building/tests/buildings.ts";
import { normalizeConfig } from "../../../libs/engine/generator/building/config/normalize.ts";
import { makeGuide } from "../web/pages/guide.ts";
import { blockGains, researchGains, roleOf } from "../web/pages/words.ts";

const DIR = new URL("../../../iso-config/game-rules/", import.meta.url);
const files = Object.fromEntries([...Deno.readDirSync(DIR)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.slice(0, -5), JSON.parse(Deno.readTextFileSync(new URL(e.name, DIR)))]));
const g = makeGuide(files, new Map(Object.entries(BUILDINGS).map(([id, c]) => [id, normalizeConfig(structuredClone(c))])));

Deno.test("guide: every block of the rules once, with its drawing, its type, its role and what it gives", () => {
  for (const q of g.quarters) {
    const mine = g.blocks.filter((b) => b.used.includes(q)), kinds = q.def.grows!.kinds.filter((k) => !k.way);
    assertEquals(mine.length, kinds.length, q.config);
  }
  assertEquals(new Set(g.blocks.map((b) => b.id)).size, g.blocks.length);
  for (const b of g.blocks) {
    assert(b.entry, `${b.id}: no drawing`);
    assert(roleOf(g, b)[1] && blockGains(g, b).length, b.id);
  }
});

Deno.test("guide: every research in its age, after those it needs", () => {
  const seen = new Set<string>();
  for (const age of g.ages) {
    assert(g.monument(age)?.block, `age ${age}: no monument`);
    assert(g.quests(age).length, `age ${age}: no story`);
    for (const r of g.bands(age).flatMap((b) => b.list)) {
      for (const n of r.u.needs ?? []) assert(seen.has(n) || !g.researches.has(n), `${r.u.id} before ${n}`);
      assert(researchGains(g, r).length, r.u.id);
      seen.add(r.u.id);
    }
  }
  assertEquals(seen.size, g.researches.size);
});
