/** Which game uses what, on the real rules, sheets, maps and figures; and that the games really are read as the module says. */
import { assert, assertEquals } from "@std/assert";
import { GAMES } from "@iso-engine/registry/games.ts";
import { type GameId } from "@iso-engine/registry/games.ts";
import { gameUse, ISO_FIGURES, ISO_START_MAP, START_MAP } from "@iso-engine/registry/gameUse.ts";
import { lifeNature, lifeSheet } from "@iso-engine/registry/lifeSheets.ts";
import { TRADES } from "@iso-engine/asset/isoLife/people.ts";
import { BEASTS } from "@iso-engine/asset/isoLife/animals.ts";
import { modelsOfBuild } from "@iso-engine/game/eraLook.ts";
import { PLACEABLES } from "@iso-engine/generator/voxelBuilding/placeable/placeableData.ts";
import { readGameReads } from "../asset/gameUse.ts";
import { REPO_ROOT } from "../asset/assetConfigFiles.ts";

const reads = await readGameReads(), use = gameUse(reads);
const text = (path: string) => Deno.readTextFile(`${REPO_ROOT}/${path}`);
const of = (table: Record<string, GameId[]>, game: GameId) => Object.keys(table).filter((id) => table[id].includes(game));

Deno.test("every model a rule draws is in both games of the rules, and nothing unknown is named", () => {
  for (const b of reads.rules.builds) for (const m of modelsOfBuild(b)) assertEquals(use.models[m], ["game-iso2", "game-3d"], `${b.id}: ${m}`);
  const known = new Set(PLACEABLES.map((p) => p.id));
  assertEquals(Object.keys(use.models).filter((m) => !known.has(m)), []);
});

Deno.test("a new rule changes the answer by itself, a sheet taken away too", () => {
  const free = PLACEABLES.find((p) => !use.models[p.id])!.id;
  const more = gameUse({ ...reads, rules: { ...reads.rules, builds: [...reads.rules.builds, { ...reads.rules.builds[0], id: "new_one", building: free }] } });
  assertEquals(more.models[free], ["game-3d"]); // its iso sheet is not baked yet
  const less = gameUse({ ...reads, sheets: reads.sheets.filter((g) => g.group !== "Single_gare") });
  assertEquals([use.models.gare, less.models.gare], [["game-iso2", "game-3d"], ["game-3d"]]);
});

Deno.test("a model said to be in no game is named nowhere in the code of the games", async () => {
  const code: string[] = [];
  const walk = async (dir: string) => {
    for await (const e of Deno.readDir(`${REPO_ROOT}/${dir}`)) {
      if (e.isDirectory) !["tests", "essai"].includes(e.name) && await walk(`${dir}/${e.name}`);
      else if (e.name.endsWith(".ts")) code.push(await text(`${dir}/${e.name}`));
    }
  };
  for (const dir of ["apps/game-3d/web", "iso-game/3d", "apps/game-iso2/web"]) await walk(dir);
  const all = code.join("\n");
  assertEquals(PLACEABLES.map((p) => p.id).filter((id) => !use.models[id] && all.includes(`"${id}"`)), []);
});

Deno.test("the vehicles are those the 3D draws, and Iso game 2 has its own pictures of them", async () => {
  const looks = [...(await text("iso-game/3d/moverLooks.ts")).split("export const LOOKS")[1].split("\n};")[0].matchAll(/^ {2}([a-z_]+): \{/gm)].map((m) => m[1]);
  assert(looks.length > 10);
  for (const id of looks) assertEquals(use.models[id], ["game-iso2", "game-3d"], id);
});

Deno.test("Iso game 2: every trade, man and woman, the astronaut and every animal", () => {
  const ids = use.figures.filter((f) => f.game === "game-iso2").map((f) => f.id.slice(5)).sort();
  assertEquals(ids, ["man_astronaut", ...TRADES.flatMap((t) => [`man_${t}_f`, `man_${t}_m`]), ...BEASTS.map((b) => `beast_${b}`), "vox_astronaut", ...TRADES.map((t) => `vox_${t}`)].sort());
});

Deno.test("Iso game: its citizens and its player are the figures its code names", async () => {
  const code = await text("iso-game/world/entity/cityEntity.ts") + await text("iso-game/render/anim/animConf.ts");
  for (const start of ISO_FIGURES) {
    assert(code.includes(start), start);
    assert(use.figures.some((f) => f.game === "game-iso" && f.walks && reads.isoSheets.find((g) => g.group === f.group)!.images.some((i) => i.label.startsWith(start))), start);
  }
});

Deno.test("Iso game: its buildings are the frozen ones flagged for the game, its sheets the frozen groups", () => {
  assertEquals(Object.keys(use.isoBuildings).length, reads.isoBuildings.filter((b) => b.game).length);
  assertEquals(of(use.sheets, "game-iso").length, new Set(reads.isoSheets.map((g) => g.group)).size);
});

Deno.test("the first maps are the ones the pages open", async () => {
  for (const page of ["apps/game-3d/web/main.ts", "apps/game-iso2/web/js/play/main.ts"]) assert((await text(page)).includes(`const MAP = "${START_MAP}"`), page);
  assert(reads.maps[START_MAP] && reads.maps[ISO_START_MAP]);
});

Deno.test("plants: what the 3D grows has a row, Iso game 2 draws its own trees and rocks", () => {
  const rows = Object.values(reads.plants.sheets).flatMap((t) => (JSON.parse(t).rows as { label: string }[]).map((r) => r.label));
  for (const label of Object.keys(use.plants)) assert(rows.includes(label), label);
  assert(of(use.plants, "game-3d").length > of(use.plants, "game-iso2").length);
});

Deno.test("each drawn sheet of Iso game 2 says what it is and names a file that exists", async () => {
  const life = reads.sheets.filter((g) => g.group.startsWith("life_"));
  assert(life.length > 60);
  for (const { group } of life) {
    const what = lifeSheet(group);
    assert(what, group);
    await Deno.stat(`${REPO_ROOT}/${what.source}`);
    assert(use.sheets[group]?.includes("game-iso2"), group);
  }
  assert(lifeNature(reads.sheets).includes("life_rocks") && use.life.includes("life_veh_locomotive"));
});

if (Deno.env.get("COUNTS")) {
  for (const g of GAMES) console.log(g, "models", of(use.models, g).length, "sheets", of(use.sheets, g).length, "plants", of(use.plants, g).length, "figures", use.figures.filter((f) => f.game === g).map((f) => f.id + (f.walks ? "" : "(menu)")).join(" "));
  console.log("isoBuildings", Object.keys(use.isoBuildings).length, "life", use.life.length, "nature", lifeNature(reads.sheets).length, "models of no game", PLACEABLES.map((p) => p.id).filter((id) => !use.models[id]));
  console.log("iso2 plants", of(use.plants, "game-iso2").join(" "));
}
