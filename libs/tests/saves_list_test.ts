/** The "Mes parties" of Iso game 2 and the "Iso game 2" table of Game World hold the same rows. */
import { assert, assertEquals } from "jsr:@std/assert";
import { game, land } from "../server/saves/tests/fixtures.ts";
import { writeAuto } from "../web/gameUi/games/saves.ts";
import { collect, iso2Name, iso2Rows } from "../web/saves/entries.ts";
import { gameSaves } from "../web/saves/gameSaves.ts";
import { play, projectWorld } from "./saves_world.ts";

Deno.test("the game's list and Game World's table: same keys, names and order", async () => {
  const w = await projectWorld();
  play(w.store, 600);
  await gameSaves("iso2", w.context).saveAs("Avant la fusée", land);
  writeAuto(w.store, land.id, JSON.stringify(game(500)), 1_000);
  await w.local.setNote(`play:iso2:${land.id}`, { label: "Mon village" });

  const mine = (await iso2Rows(w.context)).entries, table = (await collect(w.context)).entries.filter((e) => e.table === "iso2");
  const read = (rows: typeof mine) => rows.map((e) => [e.key, e.kind, e.name]);
  assertEquals(read(mine), read(table));
  assertEquals(mine.map((e) => e.kind).sort(), ["auto", "named", "play"]);
  assertEquals(mine[0].name, "Mon village");
});

Deno.test("the title's name: the named save of the game, else the name of its row", async () => {
  const w = await projectWorld(), saves = gameSaves("iso2", w.context), name = () => iso2Name(w.context, land);
  play(w.store, 600);
  assertEquals(await name(), (await iso2Rows(w.context)).entries[0].name);
  const made = await saves.saveAs("Avant la fusée", land);
  assert(made.status === "saved");
  assertEquals(await name(), "Avant la fusée");
  await w.local.rename("iso2", made.meta.id, "La fusée");
  assertEquals(await name(), "La fusée");
  play(w.store, 30); // another game takes the place
  assertEquals(await name(), (await iso2Rows(w.context)).entries.find((e) => e.kind === "play")!.name);
  await saves.load(made.meta.id);
  assertEquals(await name(), "La fusée");
  await w.local.remove("iso2", made.meta.id);
  assertEquals(await name(), (await iso2Rows(w.context)).entries.find((e) => e.kind === "play")!.name);
});
