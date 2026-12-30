/**
 * Two games on the same site, one browser storage: one with plain keys and Iso game 2
 * (prefix "iso2."). Neither sees nor erases the other's; a game goes from one to the other as a file.
 *
 *   deno test -A apps/game-iso2/tests
 */
import { assert, assertEquals } from "@std/assert";
import { rules } from "../../../libs/engine/game/tests/helpers.ts";
import { games } from "../../../libs/web/gameUi/games/games.ts";
import { type KeyedStore, packedStore, packOld, prefixedStore } from "../../../libs/web/gameUi/games/packedStore.ts";
import { autoKey, checkSave, dropOtherAuto, listAuto } from "../../../libs/web/gameUi/games/saves.ts";
import { savesText } from "../../../libs/web/gameUi/start/errorScreen.ts";
import { GameSession, saveKey } from "../../../libs/web/gameUi/games/session.ts";
import { SAVE_PREFIX } from "../web/js/play/saveMenu/saves.ts";

/** A browser storage. */
function browser(): KeyedStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get length() {
      return data.size;
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const WORLD = "default-w";

/** The two games of one browser, each with a game saved on the same land. */
function twoGames() {
  const raw = browser();
  const three = packedStore(raw), iso = packedStore(prefixedStore(raw, SAVE_PREFIX));
  for (const store of [three, iso]) {
    const session = new GameSession(rules, WORLD, store);
    games(store, "default", "w").choose("w");
    assert(session.save());
    session.autoSave();
  }
  return { raw, three, iso };
}

Deno.test("each game has its own keys, under the same names", () => {
  const { raw, three, iso } = twoGames();
  assert(raw.data.has(saveKey(WORLD)) && raw.data.has(SAVE_PREFIX + saveKey(WORLD)));
  assertEquals(games(iso, "default", "w").list().length, 1);
  // what one lists has no key of the other
  const listed = (s: KeyedStore) => Array.from({ length: s.length }, (_, i) => s.key(i)!);
  assert(listed(iso).every((k) => !k.startsWith(SAVE_PREFIX)));
  assertEquals(listed(three).filter((k) => !k.startsWith(SAVE_PREFIX)).sort(), listed(iso).sort());
  assertEquals(Object.keys(JSON.parse(savesText(three))), [saveKey(WORLD)]);
});

Deno.test("erasing a game, or making room, never touches the other game", () => {
  for (const mine of ["three", "iso"] as const) {
    const g = twoGames();
    const other = mine === "three" ? g.iso : g.three;
    const before = [other.getItem(saveKey(WORLD)), other.getItem(autoKey(WORLD, 1))];
    games(g[mine], "default", "w").erase("w");
    while (dropOtherAuto(g[mine])) { /* all the room that can be made */ }
    assertEquals(g[mine].getItem(saveKey(WORLD)), null);
    assertEquals([other.getItem(saveKey(WORLD)), other.getItem(autoKey(WORLD, 1))], before);
    assertEquals(listAuto(other, WORLD).length, 1);
  }
});

Deno.test("packing the old saves of one game leaves the other's values alone", () => {
  const raw = browser(), big = "x".repeat(10_000);
  raw.data.set(saveKey(WORLD), big);
  raw.data.set(SAVE_PREFIX + saveKey(WORLD), big);
  packOld(raw);
  assert(raw.data.get(saveKey(WORLD)) !== big);
  assertEquals(raw.data.get(SAVE_PREFIX + saveKey(WORLD)), big);
});

Deno.test("a game exported from one game opens in the other", () => {
  const { three, iso } = twoGames();
  for (const [from, to] of [[three, iso], [iso, three]]) {
    const file = from.getItem(saveKey(WORLD))!; // the text of an exported game
    const { state, error } = checkSave(file, WORLD);
    assertEquals(error, "");
    to.removeItem(saveKey(WORLD));
    to.setItem(saveKey(WORLD), file);
    assertEquals(new GameSession(rules, WORLD, to).state, state);
  }
});

Deno.test("no screen of the game writes in the browser beside the store", async () => {
  for (const file of ["help/helpCards.ts", "launch/endScreen.ts", "map/mapWindow.ts"]) {
    const code = await Deno.readTextFile(new URL(`../../../libs/web/gameUi/${file}`, import.meta.url));
    assert(!/localStorage\??\.(get|set|remove)Item/.test(code), file);
  }
});
