/** The inventory of a storage, drawn over the stand-in page of the growing window's tests. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { Action, Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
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
