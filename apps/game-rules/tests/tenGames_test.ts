// Ten big games, each with its three autosaves, fit in the 5 million units a browser gives a page.
import { assert, assertEquals } from "@std/assert";
import { gunzipSync } from "node:zlib";
import { type KeyedStore, packedStore } from "../../../libs/web/gameUi/packedStore.ts";

Deno.test("ten of the biggest kept games and their autosaves fit in the browser", () => {
  const file = new URL("checkpoints/resume.json.gz", import.meta.url);
  const save: string = JSON.parse(new TextDecoder().decode(gunzipSync(Deno.readFileSync(file)))).save;
  const data = new Map<string, string>();
  const raw: KeyedStore = {
    get length() {
      return data.size;
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
  const store = packedStore(raw);
  for (let game = 0; game < 10; game++) {
    for (let slot = 0; slot < 4; slot++) store.setItem(`zeoiso-partie-${game}-${slot}`, save);
  }
  const used = [...data].reduce((n, [k, v]) => n + k.length + v.length, 0);
  console.log(`one save ${save.length} units, ten games with autosaves ${used}`);
  assert(save.length > 300_000, "a late game");
  assert(used < 4_000_000, `${used}`);
  assertEquals(packedStore(raw).getItem("zeoiso-partie-9-3"), save);
});
