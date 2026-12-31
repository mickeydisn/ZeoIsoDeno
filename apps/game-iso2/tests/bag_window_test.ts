/** The bag over the stand-in page: recipes by place, what is not held folded. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { BagDialog } from "../web/js/ui/bag/bagDialog.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;

Deno.test("the bag: by hand in sight, the other places folded until opened", async () => {
  page();
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  s.inventory.slots = [];
  const body = new El("div"), frame = { root: new El("div"), body, say() {} };
  const frames = { has: () => true, open() {}, get: () => frame, close() {} };
  const bag = new BagDialog(frames as never, rules, (c) => c, { sort() {}, craft() {}, act() {}, deposit() {} } as never, () => null);
  const made = () => [...new Set(body.all().flatMap((e) => e.dataset.craft ?? []))];
  bag.render(s);
  const byHand = rules.recipes.filter((r) => r.at === "hand" && !r.needs).map((r) => r.id);
  assertEquals(made(), byHand);
  for (const text of ["À la main", "Sur une pierre plate", "Le reste · "]) assert(body.textContent.includes(text), text);
  const fold = body.all().find((e) => e.dataset.do === "fold")! as unknown as { onclick(): void };
  fold.onclick();
  await new Promise((done) => setTimeout(done, 5));
  assert(made().length > byHand.length);
});
