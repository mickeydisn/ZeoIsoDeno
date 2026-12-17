/**
 * Composer config files (server side): summaries, the asset config paths and
 * the new config of a folder of img/asset-gen.
 *   deno test -A apps/asset-composer/tests/
 */
import { assert, assertEquals } from "@std/assert";
import {
  assetPaths,
  listSources,
  newAssetConfig,
  pngSize,
  REPO_ROOT,
  summarize,
} from "../configFiles.ts";
import { parseConfig } from "@iso-engine/asset/composer/config.ts";
import { NOT_USED } from "@iso-engine/asset/composer/constants.ts";
import {
  layoutGeometry,
  layoutOf,
  unitCount,
} from "@iso-engine/asset/composer/layout.ts";
import { ASSET_GEN_DIRECTORY_PATH } from "@iso-engine/config/paths.ts";

Deno.test("assetPaths: img/asset-gen/<dir> -> img/asset-opti/<dir>, one working folder", () => {
  assertEquals(assetPaths("astrobase"), {
    folder: "img",
    input_path: "asset-gen/astrobase",
    output_path: "asset-opti/astrobase",
  });
});

Deno.test("summarize: source, target, group row counts and layouts", () => {
  const summary = summarize("astro", {
    folder: "img/",
    input_path: "asset-gen/astro",
    output_path: "../asset-opti/astro",
    sheets: { "a.png": { layout: "anim" }, "b.png": {} },
    groups: [
      { name: NOT_USED, rows: [] },
      { name: "Wall", rows: [{}, {}] },
      { name: "Walk", rows: [{ file: "a.png" }] },
      { name: "Door", rows: [{ file: "b.png" }] },
      { name: "" },
    ],
  });
  assertEquals(summary, {
    name: "astro",
    folder: "img",
    source: "img/asset-gen/astro",
    target: "img/asset-opti/astro",
    groups: [
      { name: NOT_USED, rows: 0, layout: null },
      { name: "Wall", rows: 2, layout: null },
      { name: "Walk", rows: 1, layout: "anim" },
      { name: "Door", rows: 1, layout: "default" },
    ],
  });
  assertEquals(summarize("broken", null).groups, []);
});

Deno.test("newAssetConfig: one group per sheet with all its rows, readable by the composer", async () => {
  const { dirs } = await listSources();
  const dir = dirs.find((d) => d.dir === "astrobase") ?? dirs[0];
  if (!dir) return; // no asset-gen folder in this checkout
  const raw = await newAssetConfig(dir.dir);
  const state = parseConfig(raw)!;
  assertEquals(state.folder, "img");
  assertEquals(state.groups[0].name, NOT_USED);
  assertEquals(state.groups[0].rows.length, 0);
  assertEquals(state.groups.length, dir.sheets + 1);
  for (const group of state.groups.slice(1)) {
    const file = group.rows[0]?.file ?? `${group.name}.png`;
    // The file read: its _fixed one when the Sheet Editor wrote one (with its generated rows).
    const read = dir.fixed.includes(file)
      ? file.replace(/\.png$/i, "_fixed.png")
      : file;
    const { height } = await pngSize(
      `${REPO_ROOT}/${ASSET_GEN_DIRECTORY_PATH}/${dir.dir}/${read}`,
    );
    const layout = layoutOf(state, file);
    assertEquals(group.rows.length, unitCount(height, layout), group.name);
    assert(group.rows.every((r, i) => r.file === file && r.index === i));
    assert(
      group.rows.every((r) =>
        r.cells.length === layoutGeometry(layout).cells.length
      ),
    );
  }
});

Deno.test("newAssetConfig: perso sheets get the Asset Manager's layout", async () => {
  const { dirs } = await listSources();
  if (!dirs.some((d) => d.dir === "perso")) return;
  const state = parseConfig(await newAssetConfig("perso"))!;
  // iso-config/asset-manager: MyPerso2 is 8axes, perso-3-anim-city (PersoCity) is perso.
  if (state.sheets["MyPerso2.png"]) {
    assertEquals(layoutOf(state, "MyPerso2.png"), "8axes");
  }
  if (state.sheets["perso-3-anim-city.png"]) {
    assertEquals(layoutOf(state, "perso-3-anim-city.png"), "perso");
  }
});
