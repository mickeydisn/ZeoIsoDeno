import { assertEquals } from "jsr:@std/assert@1";
import { AGES, ageOf, balance, type Linked, NEXT_BY_AGE, slots } from "../web/js/linked/core.ts";
import { check } from "../../../agent-tools/dungeon/linkedBalance.ts";

Deno.test("linked: generated.ts follows the rules of the ISO game (else: deno task linked:rules)", async () => {
  // (run apart: the generator reads the rules with the engine of the server, whose types are not those of a page)
  const root = new URL("../../../", import.meta.url).pathname;
  const { code, stdout } = await new Deno.Command(Deno.execPath(), { args: ["task", "-q", "linked:check"], cwd: root }).output();
  assertEquals([code, new TextDecoder().decode(stdout).trim()], [0, "generated.ts est à jour"]);
});
Deno.test("linked: every age reaches its next step, no card alone does and none is useless", () => {
  for (let age = 1; age <= AGES; age++) assertEquals([age, check(age).fails], [age, []]);
});
Deno.test("linked: the science of age 1 opens age 2 and its sectors", () => {
  const map: Linked = { v: 1, sectors: [], science: NEXT_BY_AGE[0] };
  assertEquals([ageOf(map), slots(map), balance(map).science], [2, 11, 0]);
});
