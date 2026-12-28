/**
 * One research, one thing unlocked, over the real rules; and what a save from before the split keeps.
 *
 *   deno test -A apps/game-rules/tests/one_unlock_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { ageOf, ancestorsOf, parentsOf } from "@iso-engine/game/research.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { parse, serialize } from "@iso-engine/game/save.ts";
import { newGame } from "@iso-engine/game/state.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules: R } = checkRules(JSON.parse(await readGameText()));
const unlock = (id: string) => R.unlocks.find((u) => u.id === id)!;
const opener = (build: string) => R.unlocks.find((u) => u.effects.builds?.includes(build))?.id;

/** Researches that open nothing themselves: a path or a link of the raw file asks for them by name. */
const BY_NAME = ["rail_electrique", "tapis"];
/** Decorations with nothing to do: they open with their age, no research. */
const FREE = ["jetty", "townfountain", "carriage", "streetlamp"];

Deno.test("one research opens one building at most, and none is empty", () => {
  // the locomotive is one research that opens the wagon yard and the loco yard (the wagons research was merged into it)
  // (a building the player only has as a block of a quarter is `hidden`: it does not count)
  const own = (builds: string[] = []) => builds.filter((b) => !R.builds.find((x) => x.id === b)!.hidden);
  assertEquals(R.unlocks.filter((u) => u.id !== "locomotive" && own(u.effects.builds).length > 1).map((u) => u.id), []);
  // a research with no effect of its own opens a block of a quarter
  const blocks = new Set(R.builds.flatMap((b) => b.grows?.kinds ?? []).map((k) => k.unlock));
  assertEquals(R.unlocks.filter((u) => !Object.keys(u.effects).length && !u.id.startsWith("piece_") && !blocks.has(u.id)).map((u) => u.id), BY_NAME);
  // a research of one piece opens that piece, and only one kind of piece
  const kinds = R.builds.flatMap((b) => b.grows?.kinds ?? []);
  for (const u of R.unlocks.filter((u) => u.id.startsWith("piece_"))) assertEquals(new Set(kinds.filter((k) => k.unlock === u.id).map((k) => k.id)).size, 1, u.id);
});

Deno.test("every need exists, is not of a later age, and the tree has no circle", () => {
  for (const u of R.unlocks) {
    for (const id of [...u.needs ?? [], ...u.group ?? []]) assert(unlock(id), `${u.id}: ${id}`);
    for (const id of parentsOf(R, u)) assert(ageOf(R, unlock(id)) <= ageOf(R, u), `${u.id} comes before its age: ${id}`);
    // ancestorsOf leaves the research itself out: a circle is one of its parents having it among its own
    for (const id of parentsOf(R, u)) assert(!ancestorsOf(R, unlock(id)).has(u.id), `circle: ${u.id} - ${id}`);
  }
});

Deno.test("the buildings the split researches opened still have theirs; the pure decorations have none", () => {
  const builds = [
    "fisher", "fish_smoker", "fishing_quay", "pen_fence", "kiln", "grinder", "field", "reaper", "pen_goat", "pen_sheep", "henhouse", "stable",
    "forge", "framer", "sandwasher", "saltworks", "glassworks", "pulleyworks", "crateworks", "sortinghouse", "stoneware", "dairy", "port", "caravanserai",
    "townblock", "cornerblock", "kiosk", "postercolumn", "cafetables", "pipeworks", "boilershop", "steamengine", "toolroom", "steamsaw",
    "cannery", "steammill", "locoworks", "station", "wiremill", "magnetworks", "dynamoworks", "powerplant", "pole", "bulbworks", "radiolab", "tapeworks",
    "batteryworks", "coldroom", "oilwell", "refinery", "circuitfab", "chiplab", "engineworks", "fuelplant",
  ];
  assertEquals(builds.filter((b) => !opener(b)), []);
  assertEquals(FREE.filter((b) => opener(b) || !R.builds.some((x) => x.id === b)), []);
  assertEquals(FREE.map((b) => R.builds.find((x) => x.id === b)!.age), [2, 5, 5, 6]);
});

const old = (more: Record<string, unknown>) => parse(JSON.stringify({ ...JSON.parse(serialize(newGame(R))), version: 8, ...more }));

Deno.test("an older save that knows a research knows all those cut out of it", () => {
  const { state, problems } = old({ unlocks: ["peche", "elevage", "ville_pierre", "fil", "verrerie", "eclairage", "gone"] });
  assertEquals(problems, []);
  assertEquals(state!.unlocks.sort(), [
    "affiches", "aimants", "bergerie", "dynamos", "eclairage", "ecurie", "elevage", "fil", "fumoir_poisson", "gone", "immeuble_angle", "kiosque",
    "lavoir_sable", "peche", "piece_market", "piece_salt", "poulailler", "quai_peche", "saunerie", "terrasse", "verrerie", "ville_pierre",
  ]);
  // a game of today is left alone
  assertEquals(parse(serialize({ ...newGame(R), unlocks: ["peche"] })).state!.unlocks, ["peche"]);
});

Deno.test("under way, queued or put aside: the new ones follow, and no piece given is lost", () => {
  const s = old({ unlocks: [], research: { unlock: "elevage", fed: { tablet: 4, smoked_meat: 5 }, acc: 0 }, studies: ["caisses"], kept: { verrerie: { book: 12 } } }).state!;
  assertEquals([s.research!.unlock, s.research!.fed], ["elevage", { tablet: 1, smoked_meat: 2 }]);
  assertEquals(s.studies, ["ecurie", "poulailler", "bergerie", "caisses", "poulies", "entrepot_tri"]);
  assertEquals([s.kept!.bergerie, s.kept!.poulailler, s.kept!.ecurie], [{ tablet: 1, smoked_meat: 1 }, { tablet: 1, smoked_meat: 1 }, { tablet: 1, smoked_meat: 1 }]);
  assertEquals([s.kept!.lavoir_sable, s.kept!.saunerie, s.kept!.verrerie], [{ book: 5 }, { book: 5 }, { book: 2 }]);
  // a new first half runs first, the old one waits behind it
  const v = old({ unlocks: [], research: { unlock: "vapeur", fed: { blueprint: 4 }, acc: 0 } }).state!;
  assertEquals([v.research!.unlock, v.research!.fed, v.studies], ["tuyauterie", { blueprint: 3 }, ["chaudronnerie", "vapeur"]]);
});
