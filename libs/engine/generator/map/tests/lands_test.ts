import { assert, assertEquals } from "@std/assert";
import { parseMapFiles } from "../conf.ts";
import { generateRegion } from "../generate.ts";
import { CHECK, checkLand } from "../landCheck.ts";
import { drawCode, landConf, readCode } from "../lands.ts";

const read = (k: string) => Deno.readTextFileSync(new URL(`../../../../../iso-config/generator-map/bois-vallee/${k}.json`, import.meta.url));
const { conf } = parseMapFiles(Object.fromEntries(["world", "noise", "relief", "biomes", "items"].map((k) => [k, read(k)])));
const check = (code: string) => {
  const c = landConf(conf, code);
  return checkLand(c, generateRegion(c, CHECK));
};

Deno.test("the first map is left as it is", () => {
  assertEquals(landConf(conf, "vallee495"), conf);
  assertEquals(check("vallee495").missing, []);
});

Deno.test("a code is drawn, typed back and always gives the same map", () => {
  let s = 3;
  const code = drawCode("I", () => (s = (s * 48271) % 2147483647) / 2147483647);
  assertEquals(readCode(` ${code.toLowerCase().replace("-", " ")} `), code);
  assertEquals(readCode("bonjour"), null);
  assertEquals(landConf(conf, code), landConf(conf, code));
  assert(JSON.stringify(landConf(conf, code)) !== JSON.stringify(conf));
});
