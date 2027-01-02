/** Every config of iso-config/ passes its domain's checker (also: deno task configs:check). */
import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { CONFIG_HANDLERS } from "../../registry.ts";
import { ConfigStore } from "../store.ts";
import { configWarnings, validateAll } from "../validateAll.ts";

Deno.test("configs: every file on disk is valid", async () => {
  assertEquals(await validateAll(), [], "invalid configs: see deno task configs:check");
});

Deno.test("configs: a field of the rules the game does not read is a warning, a wrong value a problem", async () => {
  const root = await Deno.makeTempDir({ prefix: "validate-rules-" });
  try {
    const dir = `${root}/iso-config/game-rules`;
    await Deno.mkdir(dir, { recursive: true });
    const source = new URL("../../../../iso-config/game-rules/", import.meta.url);
    for await (const e of Deno.readDir(source)) await Deno.copyFile(new URL(e.name, source), `${dir}/${e.name}`);
    const store = new ConfigStore(root, CONFIG_HANDLERS);
    const path = `${dir}/age1_prehistoire.json`;
    const rules = JSON.parse(await Deno.readTextFile(path));
    rules.builds[0].futur = 1;
    await Deno.writeTextFile(path, JSON.stringify(rules));
    assertEquals(await validateAll(store), []);
    assert((await configWarnings(store)).some((w) => w.error.includes("builds[].futur")));
    rules.builds[0].cost = [{ id: "fantome", n: 1 }];
    await Deno.writeTextFile(path, JSON.stringify(rules));
    assertStringIncludes((await validateAll(store))[0].error, "fantome");
  } finally {
    await Deno.remove(root, { recursive: true });
  }
});

Deno.test("configs: validateAll reports bad files of the domains, and writes nothing", async () => {
  const root = await Deno.makeTempDir({ prefix: "validate-all-" });
  try {
    const put = async (path: string, text: string) => {
      await Deno.mkdir(`${root}/iso-config/${path.slice(0, path.lastIndexOf("/"))}`, { recursive: true });
      await Deno.writeTextFile(`${root}/iso-config/${path}`, text);
    };
    await put("3d-rig/appearance.json", `{ "fov": "wide" }`);
    await put("generator-building-recipe/catalogue.json", `{ "version": 1, "layouts": [{ "id": "X" }] }`);
    await put("generator-building-recipe/themes/pale.json", `{ "id": "other" }`);
    await put("asset-composer/a.json", `{ "folder": "img", "groups": [{ "name": "g", "rows": [{ "file": "f.png" }] }] }`);
    await put("game-sounds/s.json", `{ "level": "gesture", "recipe": { "couches": [{}] } }`);
    await put("game-sounds/broken.json", `{`);
    const problems = await validateAll(new ConfigStore(root, CONFIG_HANDLERS));
    assertEquals(problems.map((p) => p.config.replace("iso-config/", "")).sort(), [
      "3d-rig/appearance",
      "asset-composer/a",
      "game-sounds/broken",
      "game-sounds/s",
      "generator-building-recipe/catalogue",
      "generator-building-recipe/themes/pale",
    ]);
    assert(problems.every((p) => p.error));
    assertEquals([...Deno.readDirSync(`${root}/iso-config`)].map((e) => e.name).sort(), [
      "3d-rig",
      "asset-composer",
      "game-sounds",
      "generator-building-recipe",
    ]);
  } finally {
    await Deno.remove(root, { recursive: true });
  }
});
