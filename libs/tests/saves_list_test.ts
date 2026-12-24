/** The "Mes parties" of Iso game 2 and the "Iso game 2" table of Game World hold the same rows. */
import { assertEquals } from "jsr:@std/assert";
import { game, land } from "../server/saves/tests/fixtures.ts";
import { writeAuto } from "../web/gameUi/saves.ts";
import { collect, iso2Rows } from "../web/saves/entries.ts";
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
