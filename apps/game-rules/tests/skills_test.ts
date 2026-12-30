/** The three starting skills of the game's own rules. */
import { assert, assertEquals } from "@std/assert";
import { add, count } from "@iso-engine/game/goods/inventory.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import { parse, serialize } from "@iso-engine/game/saves/save.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const R = checkRules(JSON.parse(await readGameText())).rules;
const chosen = (id: string) => reduce(newGame(R), { type: "skill", id }, R).state;

Deno.test("skills: three of them in the rules, one taken once and kept in the save", () => {
  assertEquals(R.skills!.map((s) => s.id), ["builder", "gatherer", "provider"]);
  const s = chosen("builder");
  assertEquals(s.skill, "builder");
  assertEquals(reduce(s, { type: "skill", id: "gatherer" }, R).state.skill, "builder");
  assertEquals(parse(serialize(s)).state!.skill, "builder");
});

Deno.test("skills: the provider starts with goods", () => {
  const goods = R.skills!.find((k) => k.id === "provider")!.start!;
  assert(goods.length > 0);
  for (const st of goods) assertEquals(count(chosen("provider").inventory, st.id), st.n);
});

Deno.test("skills: the builder's hands work faster, the gatherer takes more a gesture", () => {
  const hut = R.builds.find((b) => b.id === "grow_home1")!;
  const progress = (id: string | null) => {
    let s = id ? chosen(id) : newGame(R);
    for (const st of hut.cost) s.inventory = add(s.inventory, R.items, st.id, st.n).inv;
    s = reduce(s, { type: "place", build: hut.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }] }, R).state;
    return reduce(s, { type: "work", id: s.placed[0].id, dt: 0.5 }, R).state.placed[0].progress;
  };
  assert(progress("builder") > progress(null));
  const tree = R.harvest.find((h) => h.gives && h.gives.n >= 4)!;
  const taken = (id: string | null) => {
    const s = id ? chosen(id) : newGame(R);
    const before = count(s.inventory, tree.gives!.id);
    const after = reduce(s, { type: "harvest", x: 0, y: 0, sheet: tree.sheet, label: tree.label ?? "" }, R).state;
    return count(after.inventory, tree.gives!.id) - before;
  };
  assert(taken("gatherer") > taken(null));
});
