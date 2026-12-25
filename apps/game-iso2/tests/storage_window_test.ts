/** The inventory of a storage, drawn over the stand-in page of the growing window's tests. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { itemAge } from "../../../libs/engine/game/levels.ts";
import type { Action, Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { overAge, roomFor, stackSorts } from "../../../libs/engine/game/stacks.ts";
import { storageBody } from "../web/js/ui/dialogs/storageBody.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;

Deno.test("a storage: rows keep their place, plus adds a stack, minus at one removes, plus stops when all is given", () => {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  const def = rules.builds.find((b) => b.role === "depot")!;
  const p: Placed = { id: 7, build: def.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [{ id: "stone", n: 3 }], input: [], worker: null, supply: null, conf: { stacks: { wood: 1 } } };
  s.placed.push(p);
  const sent: Action[] = [];
  const draw = () => storageBody(s, rules, p, def, (a) => sent.push(a)) as unknown as El;
  const rows = (e: El) => e.all().filter((x) => x.classList.contains("i2-store-row")).map((x) => x.dataset.item);
  const press = (e: El, row: string, cls: string) => e.all().find((x) => x.dataset.item === row)!.all().find((x) => x.classList.contains(cls))!;
  let body = draw();
  assertEquals(rows(body), ["wood", "stone"]);
  (press(body, "stone", "i2-store-more") as unknown as { onclick(): void }).onclick();
  assertEquals(sent, [{ type: "configure", id: 7, set: { stacks: { wood: 1, stone: 1 } } }]);
  p.conf = { stacks: { stone: 1, wood: 99 } };
  body = draw();
  assertEquals(rows(body), ["wood", "stone"]);
  assert(press(body, "stone", "i2-store-more").disabled);
  (press(body, "stone", "i2-store-less") as unknown as { onclick(): void }).onclick();
  assertEquals((sent[1] as { set: unknown }).set, { stacks: { wood: 99 } });
});

Deno.test("a depot of age 1 offers items of age 1 only and has no line of carriers", () => {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  const def = rules.builds.find((b) => b.id === "grow_store1")!;
  const p: Placed = { id: 7, build: def.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null };
  s.placed.push(p);
  for (const i of rules.items) s.stats.produced[i.id] = 1;
  const body = storageBody(s, rules, p, def, () => {}) as unknown as El;
  const offered = body.all().flatMap((e) => e.dataset.add ? [e.dataset.add] : []);
  assert(offered.length > 0);
  assert(offered.every((id) => itemAge(rules, id) === 1));
  assert(body.textContent.includes("Âge 1 : 0 / 3 piles"), body.textContent);
  assert(!body.textContent.includes("Porteurs :"));
});

Deno.test("places of age 1 hold age 1 only, places of age 2 both, the age 1 ones filled first", () => {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  const g = rules.builds.find((b) => b.id === "grow_store2")!;
  const old = rules.items.find((i) => !i.tool && itemAge(rules, i.id) === 2)!.id, later = rules.items.find((i) => !i.tool && itemAge(rules, i.id) > 2)!.id;
  const wood = "wood";
  const reserve = g.grows!.kinds.find((k) => k.gives?.storeAge === 1)!.id;
  // the base places of age 2 (100) and one reserve of age 1 (40)
  const p: Placed = { id: 7, build: g.id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { done: [{ kind: reserve, n: 1 }] } as Placed["grow"] };
  s.placed.push(p);
  assertEquals([roomFor(rules, p, wood), roomFor(rules, p, old), roomFor(rules, p, later)], [140, g.storeAge === 2 ? 100 : 140, 0]);
  p.store = [{ id: wood, n: 120 }];
  assertEquals([roomFor(rules, p, wood), roomFor(rules, p, old)], [20, 20]);
  assertEquals(overAge(rules, p, { [old]: 6 }), { over: 1, total: 5 });
  assertEquals(overAge(rules, p, { [old]: 5, [wood]: 2 }), null);
  assertEquals(stackSorts(rules, { ...p, conf: { stacks: { [wood]: 3, [old]: 1 } } }), [{ age: 1, used: 2, total: 2 }, { age: 2, used: 2, total: 5 }]);
});
