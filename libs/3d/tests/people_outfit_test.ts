/** People are put together from parts; the lumberjack the author validated keeps every one of his. */
import { assert, assertEquals } from "@std/assert";
import { assemble, outfit, type Parts } from "../character/people/outfit.ts";
import { GEAR } from "../character/people/gear.ts";
import { PEOPLE_DIR } from "../../engine/config/paths.ts";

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

Deno.test("the gatherer wears the clothes of the lumberjack; the miner and she carry their own things", () => {
  for (const look of [{ sex: "male", trade: "miner" }, { sex: "female", trade: "farmer" }] as const) {
    const other = outfit(parts, { ...look, age: 1, v: 0 });
    // the miner now wears the lofted pieces of the other trades; the gatherer keeps the validated ties
    if (look.trade === "farmer") assertEquals(other.ties, assemble(parts, "lumberjack").ties);
    else assert(other.sewn.length >= 4);
    assert(other.basket && other.tool !== "axe");
  }
  assertEquals(assemble(parts, "gatherer").beard, undefined);
});

Deno.test("nobody is shown undressed, and each trade has its own body or stance", () => {
  const seen = new Set<string>();
  for (const [name, person] of Object.entries(parts.people)) {
    const worn = assemble(parts, name).worn.map(([piece]) => piece);
    if (worn.includes("legs")) assert(worn.includes("shorts"), `${name}: shorts`);
    if (worn.includes("torso") && person.sex === "female") assert(worn.includes("bandeau"), `${name}: bandeau`);
    if (person.shape) seen.add(`${person.sex} ${person.shape} ${person.stance}`);
  }
  assert(seen.size >= 16);
});

Deno.test("every trade has its man and its woman, with gear that exists", () => {
  for (const trade of ["none", "miner", "carrier", "builder", "farmer", "cook", "smith", "scholar", "fisher"] as const) {
    for (const sex of ["male", "female"] as const) {
      const made = outfit(parts, { sex, trade, age: 1, v: 0 });
      // the porter holds his straps and who has no trade has empty hands
      if (trade !== "carrier" && trade !== "none") assert(made.tool, `${trade} ${sex}: a tool in hand`);
      for (const name of made.gear) assert(GEAR[name], `${trade} ${sex}: ${name}`);
    }
  }
});
