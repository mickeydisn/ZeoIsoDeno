/** The viewer writes no save itself. */
import { assert } from "@std/assert";

// what the panel changes goes through libs/web/saves (tested in libs/tests/saves_flow_test.ts)
Deno.test("the viewer's own code never writes a save", async () => {
  const web = new URL("../web/", import.meta.url);
  for (const folder of ["", "saves/", "world/", "map/", "ui/"]) {
    for await (const f of Deno.readDir(new URL(folder, web))) {
      if (!f.name.endsWith(".ts")) continue;
      const code = await Deno.readTextFile(new URL(folder + f.name, web));
      assert(!/localStorage\.(setItem|removeItem|clear)|"readwrite"|deleteDatabase|writeLocal|gameStore\(|useGamePrefix/.test(code), folder + f.name);
      if (folder === "saves/") assert(!/\.(setItem|removeItem)\(|\.(put|add|delete)\(|method: "(PUT|DELETE|POST)"/.test(code), f.name);
    }
  }
});
