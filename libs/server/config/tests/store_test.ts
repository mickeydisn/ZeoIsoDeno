import { assert, assertEquals, assertRejects } from "@std/assert";
import { ConfigBus } from "@iso-engine/config/bus.ts";
import { affecting, downstreamOf, upstreamOf } from "@iso-engine/registry/domains.ts";
import type { ConfigChange } from "@iso-engine/config/types.ts";
import { formatAssetConf } from "../../asset/assetConfigFiles.ts";
import { MAP_FILES } from "@iso-engine/generator/map/types.ts";
import { CONFIG_HANDLERS } from "../../registry.ts";
import { ConfigError, ConfigStore } from "../store.ts";

const asset = (group: string, label = "a") => ({
  group,
  mgroup: "Test",
  src: "./t/sheet.png",
  images: [{ label, row: 0 }],
});

/** A store on an empty temporary repository root, and the changes it sends. */
async function tempStore() {
  const root = await Deno.makeTempDir({ prefix: "config-store-" });
  const store = new ConfigStore(root, CONFIG_HANDLERS);
  const changes: ConfigChange[] = [];
  store.bus.on({}, (c) => changes.push(c));
  return {
    root,
    store,
    changes,
    [Symbol.asyncDispose]: async () => {
      store.close();
      await Deno.remove(root, { recursive: true });
    },
  };
}

const waitFor = async (test: () => boolean, ms = 15000) => {
  const end = Date.now() + ms;
  while (!test()) {
    if (Date.now() > end) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 20));
  }
};

Deno.test("pipeline: upstream and downstream of a domain", () => {
  assertEquals(upstreamOf("generator-map"), [
    "asset-sheet-editor",
    "asset-composer",
    "asset-manager",
  ]);
  assertEquals(upstreamOf("asset-sheet-editor"), []);
  assertEquals(downstreamOf("asset-composer"), [
    "asset-manager",
    "generator-map",
    "asset-building-kit",
    "building-config",
    "generator-city",
  ]);
  assertEquals(affecting("asset-manager"), [
    "asset-sheet-editor",
    "asset-composer",
    "asset-manager",
  ]);
});

Deno.test("bus: filters by domain, name and pipeline; resync reaches everyone", () => {
  const bus = new ConfigBus(affecting);
  const got: string[] = [];
  bus.on({ domain: "asset-manager" }, (c) => got.push(`domain:${c.name}`));
  bus.on(
    { domain: "asset-manager", name: "Tree" },
    (c) => got.push(`name:${c.name}`),
  );
  bus.on({ affecting: "generator-map" }, (c) => got.push(`map:${c.domain}`));
  const off = bus.on({}, () => {
    throw new Error("a broken listener does not stop the others");
  });
  const change = (
    domain: ConfigChange["domain"],
    name: string,
    kind: ConfigChange["kind"] = "put",
  ): ConfigChange => ({
    seq: 1,
    kind,
    domain,
    name,
    rev: "x",
    source: "store",
  });
  bus.emit(change("asset-manager", "Rock"));
  bus.emit(change("asset-sheet-editor", "perso"));
  bus.emit(change("generator-city", "default"));
  off();
  bus.emit(change("asset-manager", "Tree"));
  bus.emit(change("", "", "resync"));
  assertEquals(got, [
    "domain:Rock",
    "map:asset-manager",
    "map:asset-sheet-editor",
    "domain:Tree",
    "name:Tree",
    "map:asset-manager",
    "domain:",
    "name:",
    "map:",
  ]);
});

Deno.test("store: writes formatted, sends one change, skips a write that changes nothing", async () => {
  await using t = await tempStore();
  const { entry, changed } = await t.store.write(
    "asset-manager",
    "Tree",
    asset("Tree"),
    { by: "tab1" },
  );
  assert(changed);
  const text = await Deno.readTextFile(
    `${t.root}/iso-config/asset-manager/Tree.json`,
  );
  assertEquals(
    text,
    formatAssetConf(
      { ...asset("Tree"), src: "t/sheet.png", version: 1 } as never,
    ),
  );
  assertEquals((entry.value as { src: string }).src, "t/sheet.png");
  assertEquals(
    t.changes.map((c) => [c.kind, c.domain, c.name, c.source, c.by]),
    [["put", "asset-manager", "Tree", "store", "tab1"]],
  );

  const again = await t.store.write("asset-manager", "Tree", asset("Tree"));
  assertEquals(again.changed, false);
  assertEquals(again.entry.rev, entry.rev);
  assertEquals(t.changes.length, 1);

  assertEquals((await t.store.read("asset-manager", "Tree"))?.rev, entry.rev);
  assertEquals(await t.store.list("asset-manager"), ["Tree"]);
});

Deno.test("store: refuses invalid configs, bad names, stale revs, existing names and locked deletes", async () => {
  await using t = await tempStore();
  const status = async (p: Promise<unknown>) =>
    (await assertRejects(() => p, ConfigError)).status;
  assertEquals(
    await status(t.store.write("asset-manager", "Tree", asset("Other"))),
    400,
  ); // group must be the file name
  assertEquals(
    await status(t.store.write("asset-manager", "../x", asset("x"))),
    400,
  );
  const { entry } = await t.store.write("asset-manager", "Tree", asset("Tree"));
  assertEquals(
    await status(
      t.store.write("asset-manager", "Tree", asset("Tree"), { create: true }),
    ),
    409,
  );
  await t.store.write("asset-manager", "Tree", asset("Tree", "b"), {
    expect: entry.rev,
  });
  assertEquals(
    await status(
      t.store.write("asset-manager", "Tree", asset("Tree", "c"), {
        expect: entry.rev,
      }),
    ),
    409,
  );
  assertEquals(
    await status(t.store.remove("generator-animation", "default")),
    400,
  );
  assertEquals(await status(t.store.remove("asset-manager", "Nope")), 404);
  await t.store.remove("asset-manager", "Tree");
  assertEquals(await t.store.read("asset-manager", "Tree"), null);
  assertEquals(t.changes.map((c) => c.kind), ["put", "put", "delete"]);
});

Deno.test("store: seeds templates; folder configs (map) read and write one file per part", async () => {
  await using t = await tempStore();
  assertEquals(await t.store.list("generator-animation"), ["default"]);
  assertEquals(await t.store.list("generator-map"), ["default"]);
  const map = await t.store.read<Record<string, unknown>>(
    "generator-map",
    "default",
  );
  assertEquals(Object.keys(map!.value), [...MAP_FILES]);

  const value = structuredClone(map!.value);
  (value.world as Record<string, unknown>).seed = "4242";
  const out = await t.store.write("generator-map", "flat", value);
  assertEquals(out.parts, [...MAP_FILES], "a new folder: every file written");
  (value.world as Record<string, unknown>).seed = "seven";
  const next = await t.store.write("generator-map", "flat", value);
  assertEquals(next.parts, ["world"], "only the changed file is written");
  assertEquals(
    (await t.store.read<Record<string, { seed: string }>>(
      "generator-map",
      "flat",
    ))!.value.world.seed,
    "seven",
  );
  await t.store.remove("generator-map", "flat");
  assertEquals(await t.store.list("generator-map"), ["default"]);
});

Deno.test("store watcher: a change made on disk is sent once as 'disk'; the store's own writes are not repeated", async () => {
  await using t = await tempStore();
  await t.store.watch(30);
  await t.store.write("asset-manager", "Tree", asset("Tree"), { by: "tab1" });
  // Edited by hand (or by a tool that writes its own files).
  await Deno.writeTextFile(
    `${t.root}/iso-config/asset-composer/perso.json`,
    `{ "folder": "img" }\n`,
  );
  await waitFor(() => t.changes.some((c) => c.source === "disk"));
  await new Promise((r) => setTimeout(r, 150)); // nothing more should come
  assertEquals(t.changes.map((c) => [c.source, c.domain, c.name]), [
    ["store", "asset-manager", "Tree"],
    ["disk", "asset-composer", "perso"],
  ]);
  await Deno.remove(`${t.root}/iso-config/asset-composer/perso.json`);
  await waitFor(() => t.changes.length === 3);
  assertEquals(t.changes[2].kind, "delete");
});
