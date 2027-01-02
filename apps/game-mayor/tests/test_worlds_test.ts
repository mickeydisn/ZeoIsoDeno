/** The listing of the test worlds keeps to the runs folder; the steps of the chart axes. */
import { assert, assertEquals, assertRejects } from "jsr:@std/assert";
import { listWorlds, readWorld } from "../../../libs/server/play/testWorlds.ts";
import { ticks } from "../../../libs/web/chart/scale.ts";

Deno.test("test worlds: rounds only, the latest by land, no path out of the runs", async () => {
  const dir = await Deno.makeTempDir(), root = `${dir}/runs`;
  const save = JSON.stringify({ save: JSON.stringify({ age: 2, time: 3000, citizens: [{}], world: { id: "robot" } }) });
  await Deno.mkdir(`${root}/r1/vallee`, { recursive: true });
  await Deno.mkdir(`${root}/app-test/conseil`, { recursive: true });
  await Deno.writeTextFile(`${root}/app-test/run.json`, "{}");
  await Deno.writeTextFile(`${root}/app-test/conseil/dernier.json`, save);
  await Deno.writeTextFile(`${root}/r1/vallee/dernier.json`, save);
  await Deno.writeTextFile(`${root}/r1/vallee/suivi.json`, "{}");
  await Deno.writeTextFile(`${dir}/outside.json`, save);
  await Deno.symlink(`${dir}/outside.json`, `${root}/r1/vallee/jour-1.json`);
  const [only, ...others] = await listWorlds(root);
  assertEquals(others, []);
  assertEquals([only.round, only.land, only.latest?.people, only.moments.map((m) => m.id)], ["r1", "vallee", 1, ["r1/vallee/dernier"]]);
  assert((await readWorld("r1/vallee/dernier", root)).text.includes("bois-vallee-V-"));
  await Deno.writeTextFile(`${root}/r1/cartes.json`, JSON.stringify({ vallee: "V-S4MHYU7ED" }));
  assertEquals((await readWorld("r1/vallee/dernier", root)).land, "V-S4MHYU7ED");
  for (const id of ["../outside", "r1/../../outside", "r1/vallee/suivi", "r1/vallee/jour-1"]) await assertRejects(() => readWorld(id, root));
  await Deno.remove(dir, { recursive: true });
});

Deno.test("chart axis: round steps that cover the data", () => {
  assertEquals(ticks(93), [0, 25, 50, 75, 100]);
  assertEquals(ticks(0), [0, 0.25, 0.5, 0.75, 1]);
});
