/** The pure helpers of libs/web: map item keys and drawing order, ZIP files, editor keys. */
import { assert, assertEquals } from "@std/assert";
import { isoPoint, splitKey, spritesBox } from "../asset/assetStack.ts";
import { zipStore } from "../zip.ts";
import { keyKind } from "../editorPage.ts";

Deno.test("splitKey: the label, the direction (NE by default) and the colour part", () => {
  assertEquals(splitKey("wall_NW#H4"), { label: "wall", dir: "NW", sufix: "#H4" });
  assertEquals(splitKey("rock"), { label: "rock", dir: "NE", sufix: "" });
});

Deno.test("isoPoint: east and south go opposite ways on screen, a level goes up", () => {
  assertEquals(isoPoint(0, 0), { x: 0, y: -0 });
  assertEquals(isoPoint(1, 0).x, -isoPoint(0, 1).x);
  assert(isoPoint(0, 0, 1).y < isoPoint(0, 0).y);
  assertEquals(spritesBox([]), null);
});

Deno.test("zipStore: a ZIP with each file stored as is", async () => {
  const data = new TextEncoder().encode("hello");
  const bytes = new Uint8Array(await zipStore([{ name: "a.txt", data }, { name: "b.txt", data }]).arrayBuffer());
  const view = new DataView(bytes.buffer);
  assertEquals(view.getUint32(0, true), 0x04034b50);
  assertEquals(view.getUint32(bytes.length - 22, true), 0x06054b50);
  assertEquals(view.getUint16(bytes.length - 12, true), 2);
  assert(new TextDecoder().decode(bytes).includes("hello"));
});

Deno.test("keyKind: Ctrl+S saves even while typing; shortcuts wait in a field and with Ctrl or Alt", () => {
  const key = (k: string, mods = {}) => ({ key: k, ctrlKey: false, metaKey: false, altKey: false, ...mods }) as KeyboardEvent;
  assertEquals(keyKind(key("S", { metaKey: true }), true), "save");
  assertEquals(keyKind(key("ArrowUp"), false), "key");
  assertEquals([keyKind(key("p"), true), keyKind(key("z", { ctrlKey: true }), false)], [null, null]);
});
