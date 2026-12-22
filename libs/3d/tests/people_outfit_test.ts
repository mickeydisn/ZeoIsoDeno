/** People are put together from parts; the lumberjack the author validated keeps every one of his. */
import { assert, assertEquals } from "@std/assert";
import { assemble, outfit, type Parts } from "../character/people/outfit.ts";
import { GEAR } from "../character/people/gear.ts";
import { PEOPLE_DIR } from "../../engine/config/paths.ts";
import { lookOfCitizen } from "../../../apps/game-3d/web/folk.ts";

const parts: Parts = JSON.parse(await Deno.readTextFile(new URL(`../../../${PEOPLE_DIR}/parts.json`, import.meta.url)));

Deno.test("every part a person names exists", () => {
  for (const [name, person] of Object.entries(parts.people)) {
    assert(parts.faces[person.face], `${name}: face`);
    for (const id of person.clothes) assert(parts.clothes[id], `${name}: ${id}`);
  }
});

Deno.test("the validated lumberjack is put together unchanged", () => {
  const him = assemble(parts, "lumberjack");
  assertEquals(him.worn.map(([piece]) => piece), ["tunic", "skirt", "apron", "trousers", "wraps", "fur", "bracers", "ranger_boots", "head", "arms", "eyes", "hair_long", "brows"]);
  assertEquals(him.ties, ["belt", "strap", "lace", "soles", "cords"]);
  assertEquals([him.beard, him.tool, him.brow], [0x7a5436, "axe", 1.6]);
});

Deno.test("the miner and the woman wear the same clothes and carry their own things", () => {
  for (const look of [{ sex: "male", trade: "miner" }, { sex: "female", trade: "farmer" }] as const) {
    const other = outfit(parts, { ...look, age: 1, v: 0 });
    assertEquals(other.ties, assemble(parts, "lumberjack").ties);
    assert(other.basket && other.tool !== "axe");
  }
  assertEquals(assemble(parts, "gatherer").beard, undefined);
});

Deno.test("the same citizen is always the same person", () => {
  assertEquals(lookOfCitizen("miner", 3, 41), lookOfCitizen("miner", 3, 41));
});

Deno.test("every trade has its man and its woman, with gear that exists", () => {
  for (const trade of ["none", "miner", "carrier", "builder", "farmer", "cook", "smith", "scholar", "fisher"] as const) {
    for (const sex of ["male", "female"] as const) {
      const made = outfit(parts, { sex, trade, age: 1, v: 0 });
      assert(made.tool, `${trade} ${sex}: a tool in hand`);
      for (const name of made.gear) assert(GEAR[name], `${trade} ${sex}: ${name}`);
    }
  }
});
