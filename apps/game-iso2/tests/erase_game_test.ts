/** Erasing a game from "Mes parties": the game is put away first, then removed as Game World does. */
import { assert, assertEquals } from "@std/assert";
import { freeStore } from "../../../libs/web/gameUi/games/freePlay.ts";
import { games } from "../../../libs/web/gameUi/games/games.ts";
import { autoKey, writeAuto } from "../../../libs/web/gameUi/games/saves.ts";
import { saveKey } from "../../../libs/web/gameUi/games/session.ts";
import { iso2Rows } from "../../../libs/web/saves/entries.ts";
import { ISO2_MAP } from "../../../libs/web/saves/browserIso2.ts";
import { remove } from "../../../libs/web/saves/manage.ts";
import { game } from "../../../libs/server/saves/tests/fixtures.ts";
import { world } from "../../../libs/tests/saves_world.ts";
import { eraseWords } from "../web/js/play/saveMenu/words.ts";

const id = (code: string) => `${ISO2_MAP}-${code}`;
const text = JSON.stringify(game(600));

function setUp() {
  const w = world(), lands = games(w.store, ISO2_MAP, "1");
  for (const store of [w.store, freeStore(w.store)]) {
    for (const code of ["1", "2"]) {
      store.setItem(saveKey(id(code)), text);
      writeAuto(store, id(code), text, 1_000);
    }
  }
  lands.choose("1");
  return { ...w, lands };
}

for (const free of [false, true]) {
  Deno.test(`erasing the ${free ? "free " : ""}current game takes it and its autosaves, nothing else`, async () => {
    const w = setUp(), mine = free ? freeStore(w.store) : w.store, other = free ? w.store : freeStore(w.store);
    const row = (await iso2Rows(w.context)).entries.find((e) => e.kind === "play" && !!e.land!.free === free && e.land!.code === "1")!;
    await remove(w.context, row);
    assertEquals(mine.getItem(saveKey(id("1"))), null);
    assertEquals(mine.getItem(autoKey(id("1"), 1)), null);
    assert(mine.getItem(saveKey(id("2"))) && mine.getItem(autoKey(id("2"), 1)));
    assert(other.getItem(saveKey(id("1"))) && other.getItem(autoKey(id("1"), 1)));
    // "Continuer" stays on its land, which a new game may take again
    assertEquals(w.lands.current(), "1");
    assertEquals(w.lands.taken("1"), free);
    assertEquals((await iso2Rows(w.context)).entries.some((e) => e.key === row.key), false);
  });
}

Deno.test("the confirmation says when it is the game Continuer takes up", () => {
  assert(eraseWords("play", "A", { continued: true, running: true, free: false }).join(" ").includes("Continuer"));
  assert(!eraseWords("named", "A", { continued: false, running: false, free: false }).join(" ").includes("Continuer"));
});
