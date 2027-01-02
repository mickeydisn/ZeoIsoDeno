import { assertEquals } from "jsr:@std/assert@1";
import { buildList, plain } from "../build/buildList.ts";
import type { BuildDef, Rules } from "@iso-engine/game/types.ts";

const b = (id: string, name: string, role: string, age: number) => ({ id, name, role, age, cost: [] }) as unknown as BuildDef;
const rules = { builds: [b("school", "École", "workshop", 1), b("hut", "Hutte", "home", 1), b("barn", "Grange", "depot", 2), b("pad", "Pas de tir", "table", 9)] } as unknown as Rules;

Deno.test("build list: what can be built first, the closed ones apart, a far age only counted", () => {
  const open = rules.builds.slice(0, 2);
  const why = (d: BuildDef) => (open.includes(d) ? "" : `Fermé : âge ${d.age}`);
  const list = buildList(rules, 1, open, why, "");
  assertEquals(list.now.map((d) => d.id), ["hut", "school"]);
  assertEquals(list.later.map((c) => c.def.id), ["barn"]);
  assertEquals(list.far, 1);
  // by name, without capitals or accents, far ones too
  assertEquals(plain(" École "), "ecole");
  assertEquals(buildList(rules, 1, open, why, "ecole").now.map((d) => d.id), ["school"]);
  assertEquals(buildList(rules, 1, open, why, "tir").later.map((c) => c.def.id), ["pad"]);
});
