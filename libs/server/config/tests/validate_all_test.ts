/** Every config of iso-config/ passes its domain's checker (also: deno task configs:check). */
import { assert, assertEquals } from "@std/assert";
import { CONFIG_HANDLERS } from "../../registry.ts";
import { ConfigStore } from "../store.ts";
import { type ConfigProblem, validateAll } from "../validateAll.ts";

/** Files known to be wrong, with what is wrong: fix them, then remove their line. */
const KNOWN: Record<string, RegExp> = {
  // the age files give `gives.work.speed`, which the rules reader does not read: the editor refuses to save them
  "iso-config/game-rules": /would erase them: (builds\[\d+\]\.grows\.kinds\[\d+\]\.gives\.work\.speed(, |….)?)+\.?$/,
};

const known = (p: ConfigProblem) => KNOWN[p.config]?.test(p.error) ?? false;

Deno.test("configs: every file on disk is valid, but the known ones", async () => {
  const problems = await validateAll();
  assertEquals(problems.filter((p) => !known(p)), [], "invalid configs: see deno task configs:check");
  const fixed = Object.keys(KNOWN).filter((c) => !problems.some((p) => p.config === c && known(p)));
  assertEquals(fixed, [], "fixed: remove these from KNOWN");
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
