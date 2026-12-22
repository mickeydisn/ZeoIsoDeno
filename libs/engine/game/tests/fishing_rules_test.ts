import { assert } from "@std/assert";

/** The rules files as written: what the fishing adds is never a dead end. */
const files = [...Deno.readDirSync(new URL("../../../../iso-config/game-rules/", import.meta.url))].map((e) => e.name).filter((n) => /^age\d+_/.test(n));
const all = files.map((n) => JSON.parse(Deno.readTextFileSync(new URL(`../../../../iso-config/game-rules/${n}`, import.meta.url))));
const list = (key: string) => all.flatMap((f) => f[key] ?? []);

Deno.test("fishing: every new item has a source and a use, every new building its research", () => {
  const recipes = list("recipes"), builds = list("builds"), foods = all.flatMap((f) => f.settings?.foods ?? []);
  for (const id of ["fish", "cooked_fish", "smoked_fish"]) {
    const made = recipes.some((r) => r.out.id === id) || builds.some((b) => b.workshop && [b.workshop.out].flat().some((o: { id: string }) => o.id === id));
    assert(made, `${id}: no source`);
    assert(foods.includes(id), `${id}: nobody eats it`);
  }
  for (const id of ["fisher", "fish_smoker", "jetty", "shipyard"]) assert(list("unlocks").some((u) => u.effects?.builds?.includes(id)), `${id}: no research`);
});
