/** Which game uses what, on the real rules, sheets, maps and figures; and that the game really is read as the module says. */
import { assert, assertEquals } from "@std/assert";
import { GAMES } from "@iso-engine/registry/games.ts";
import { type GameId } from "@iso-engine/registry/games.ts";
import { gameUse, START_MAP } from "@iso-engine/registry/gameUse.ts";
import { lifeNature, lifeSheet } from "@iso-engine/registry/lifeSheets.ts";
import { TRADES } from "@iso-engine/asset/isoLife/living/people.ts";
import { BEASTS } from "@iso-engine/asset/isoLife/living/animals.ts";
import { modelsOfBuild } from "@iso-engine/game/sites/eraLook.ts";
import { PLACEABLES } from "@iso-engine/generator/voxelBuilding/placeable/placeableData.ts";
import { readGameReads } from "../asset/gameUse.ts";
import { REPO_ROOT } from "../asset/assetConfigFiles.ts";

const reads = await readGameReads(), use = gameUse(reads);
const text = (path: string) => Deno.readTextFile(`${REPO_ROOT}/${path}`);
const of = (table: Record<string, GameId[]>, game: GameId) => Object.keys(table).filter((id) => table[id].includes(game));

Deno.test("every model a rule draws is in the game of the rules, and nothing unknown is named", () => {
  for (const b of reads.rules.builds) for (const m of modelsOfBuild(b)) assertEquals(use.models[m], ["game-iso2"], `${b.id}: ${m}`);
  const known = new Set(PLACEABLES.map((p) => p.id));
  assertEquals(Object.keys(use.models).filter((m) => !known.has(m)), []);
});

Deno.test("a new rule changes the answer by itself, a sheet taken away too", () => {
  const free = PLACEABLES.find((p) => !use.models[p.id])!.id;
  const more = gameUse({ ...reads, rules: { ...reads.rules, builds: [...reads.rules.builds, { ...reads.rules.builds[0], id: "new_one", building: free }] } });
  assertEquals(more.models[free], undefined); // its iso sheet is not baked yet
  const less = gameUse({ ...reads, sheets: reads.sheets.filter((g) => g.group !== "Single_bourgade_well") });
  assertEquals([use.models.bourgade_well, less.models.bourgade_well], [["game-iso2"], undefined]);
});

Deno.test("a model said to be in no game is named nowhere in the code of the game", async () => {
  const code: string[] = [];
  const walk = async (dir: string) => {
    for await (const e of Deno.readDir(`${REPO_ROOT}/${dir}`)) {
      if (e.isDirectory) !["tests", "essai"].includes(e.name) && await walk(`${dir}/${e.name}`);
      else if (e.name.endsWith(".ts")) code.push(await text(`${dir}/${e.name}`));
    }
  };
  for (const dir of ["apps/game-iso2/web"]) await walk(dir);
  const all = code.join("\n");
  assertEquals(PLACEABLES.map((p) => p.id).filter((id) => !use.models[id] && all.includes(`"${id}"`)), []);
});

Deno.test("Iso game 2: every trade, the astronaut, the mayor and every animal", () => {
  const ids = use.figures.filter((f) => f.game === "game-iso2").map((f) => f.id.slice(5)).sort();
  assertEquals(ids, [...BEASTS.map((b) => `beast_${b}`), "vox_astronaut", "vox_mayor", ...TRADES.map((t) => `vox_${t}`)].sort());
});

Deno.test("the first map is the one the page opens", async () => {
  const page = "apps/game-iso2/web/js/play/main.ts";
  assert((await text(page)).includes(`const MAP = "${START_MAP}"`), page);
  assert(reads.maps[START_MAP]);
});

Deno.test("plants: every voxel one Iso game 2 shows has a row; today it draws them all by code", () => {
  const rows = Object.values(reads.plants.sheets).flatMap((t) => (JSON.parse(t).rows as { label: string }[]).map((r) => r.label));
  for (const label of Object.keys(use.plants)) assert(rows.includes(label), label);
  assertEquals(of(use.plants, "game-iso2"), []);
  assert(use.sheets.life_plants?.includes("game-iso2"));
});

Deno.test("each drawn sheet of Iso game 2 says what it is and names a file that exists", async () => {
  const life = reads.sheets.filter((g) => g.group.startsWith("life_"));
  assert(life.length > 0);
  for (const { group } of life) {
    const what = lifeSheet(group);
    assert(what, group);
    await Deno.stat(`${REPO_ROOT}/${what.source}`);
    assert(use.sheets[group]?.includes("game-iso2"), group);
  }
  assert(lifeNature(reads.sheets).includes("life_rocks") && use.life.includes("life_veh_charrette"));
});

if (Deno.env.get("COUNTS")) {
  for (const g of GAMES) console.log(g, "models", of(use.models, g).length, "sheets", of(use.sheets, g).length, "plants", of(use.plants, g).length, "figures", use.figures.filter((f) => f.game === g).map((f) => f.id).join(" "));
  console.log("life", use.life.length, "nature", lifeNature(reads.sheets).length, "models of no game", PLACEABLES.map((p) => p.id).filter((id) => !use.models[id]));
  console.log("iso2 plants", of(use.plants, "game-iso2").join(" "));
}
