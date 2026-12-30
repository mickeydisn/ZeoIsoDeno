/** A new game can start on any new land: the first stone, wood and fibre are a short walk away, by hand. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { landConf } from "@iso-engine/generator/map/lands/lands.ts";
import { drawLand } from "@iso-engine/generator/map/lands/landPicture.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { startWalk } from "../tools/startWalk.ts";

const read = (k: string) => Deno.readTextFileSync(new URL(`../../../iso-config/generator-map/bois-vallee/${k}.json`, import.meta.url));
const { conf } = parseMapFiles(Object.fromEntries(["world", "noise", "relief", "biomes", "items"].map((k) => [k, read(k)])));
const { rules } = checkRules(JSON.parse(await readGameText()));
/** Tiles. */
const NEAR = 25;

Deno.test("20 new lands, five of each sort: 15 loose stones, 15 wood and 10 fibre within 25 tiles of the start", () => {
  let seed = 99;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const far: string[] = [];
  for (const type of ["V", "B", "I", "M"] as const) {
    for (let i = 0; i < 5; i++) {
      const { code } = drawLand(conf, { type }, random), walk = startWalk(conf, rules, code);
      for (const [need, d] of Object.entries(walk)) if (d > NEAR) far.push(`${code} ${need} ${Math.round(d)}`);
    }
  }
  assertEquals(far, []);
});

Deno.test("an older code keeps its plants: only the newest codes have the rows more", () => {
  for (const code of ["vallee495", "V-4K7M2", "V-4K7M2X", "M-ABCDEFG"]) assertEquals(landConf(conf, code).items.items.length, conf.items.items.length, code);
  const more = landConf(conf, "M-ABCDEFGH").items.items;
  assert(more.length > conf.items.items.length);
  assertEquals(more.slice(0, conf.items.items.length), conf.items.items);
});

Deno.test("every mountain or cold land of a new game that has plants has trees that give wood", () => {
  const items = landConf(conf, "M-ABCDEFGH").items.items;
  const cold = [conf.biomes.special.mount, conf.biomes.special.mountEdge, "-9", "-8", "-5", "-4", "-3"];
  for (const id of cold) assert(items.some((it) => it.b.includes(id) && /^vox_tree_(?!bush|fern|reed)/.test(it.key)), id);
});
