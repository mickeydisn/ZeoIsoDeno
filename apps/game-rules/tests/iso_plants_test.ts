/** Over all the plants of the real maps: a tree is drawn as a tree, a rock as a rock, and each has its picture. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { regrowPicture } from "@iso-engine/asset/isoLife/land/nature.ts";
import { plantPicture } from "@iso-engine/asset/isoLife/land/trees.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { plantKinds } from "@iso-engine/generator/map/plants/plants.ts";

const folder = (dir: string): Record<string, string> =>
  Object.fromEntries([...Deno.readDirSync(dir)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.replace(/\.json$/, ""), Deno.readTextFileSync(`${dir}/${e.name}`)]));

Deno.test("no plant of the maps is drawn for another: rocks, flowers, trees, and what is left of them", () => {
  const files = { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") };
  const sheets = folder("iso-config/asset-manager"), known = new Map<string, string>();
  for (const [name, text] of Object.entries(sheets)) for (const i of JSON.parse(text).images ?? []) known.set(i.label, name);
  const kinds = [...Deno.readDirSync("iso-config/generator-map")].filter((d) => d.isDirectory).flatMap((d) => plantKinds(parseMapFiles(folder(`iso-config/generator-map/${d.name}`)).conf, files));
  const seen = new Set<string>();
  for (const kind of kinds) {
    if (!kind || seen.has(kind.label)) continue;
    seen.add(kind.label);
    for (const ground of [[90, 150, 60], [230, 235, 245]]) {
      const drawn = plantPicture(kind.label, 3, 8, ground), sheet = known.get(drawn) ?? known.get(drawn.replace(/_(NE|NW|SW|SE)$/, ""));
      assert(sheet, `${kind.label} -> ${drawn}: no picture`);
      if (kind.sheet === "VoxTree") assert(/^life_tree_|^life_plants$/.test(sheet), `${kind.label} -> ${drawn}`);
      else if (kind.sheet === "VoxRock") assertEquals(sheet, "life_rocks", `${kind.label} -> ${drawn}`);
      else assertEquals([drawn.replace(/_(NE|NW|SW|SE)$/, ""), sheet], [kind.label.replace("vox_", "plant_"), "life_plants"]);
    }
    const left = regrowPicture(kind.sheet, kind.label, 0);
    if (kind.sheet === "VoxTree") assert(/stump|cut/.test(left!), `${kind.label} leaves ${left}`);
    if (kind.sheet === "VoxRock") assertEquals(left, undefined);
  }
  assert(seen.size > 50);
});
