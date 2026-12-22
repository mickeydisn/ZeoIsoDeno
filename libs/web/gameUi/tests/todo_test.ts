import { assert, assertEquals } from "jsr:@std/assert@1";
import { todoOf } from "../todo.ts";
import { momentsOf } from "../moments.ts";
import { checkRules, say } from "../../../engine/game/rules.ts";
import { parse, serialize } from "../../../engine/game/save.ts";
import { VISIT_EVERY, VISIT_FIRST, VISIT_STAYS, visitNow } from "../../../engine/game/visits.ts";
import { reduce } from "../../../engine/game/state.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const tell = (code: string, vars?: Record<string, string | number>) => say(rules!, code, vars);

/** The game kept at the start of an age (tests/checkpoints), read as an old save is. */
async function saved(age: number) {
  const url = new URL(`../../../../apps/game-rules/tests/checkpoints/age${age}.json.gz`, import.meta.url);
  const bytes = await new Response((await fetch(url)).body!.pipeThrough(new DecompressionStream("gzip"))).text();
  const file = JSON.parse(bytes);
  const back = parse(file.save ?? bytes);
  assert(back.state, String(back.problems));
  return back.state;
}

Deno.test("to do: the kept games of ages 2 to 9 always have one line to act on", async () => {
  for (let age = 2; age <= 9; age++) {
    const s = await saved(age);
    const t = todoOf(s, rules!, tell);
    console.log(age, t.line, t.have ?? "", t.need ?? "", t.stuck?.text ?? "");
    assert(t.line.length > 3 && !t.line.includes("undefined"), t.line);
  }
});

Deno.test("visits: come on time, are optional, and are paid once", async () => {
  const s = await saved(3);
  s.time = VISIT_FIRST + VISIT_EVERY * 30 + 1;
  delete s.visited;
  const v = visitNow(s)!;
  assert(v);
  assertEquals(visitNow({ ...s, time: s.time + VISIT_STAYS }), null); // gone, nothing lost
  s.visited = v.n;
  assertEquals(visitNow(s), null);
  assertEquals(parse(serialize(s)).state?.visited, v.n);
  // a traveller's gift
  const t = { ...s, time: VISIT_FIRST + VISIT_EVERY * 32 + 1 };
  const gift = visitNow(t)!;
  assertEquals(gift.kind, "gift");
  const { state, events } = reduce(t, { type: "visit", n: gift.n }, rules!);
  assert(events.some((e) => e.type === "visitDone"), JSON.stringify(events));
  assertEquals(state.visited, gift.n);
  assertEquals(momentsOf(events, state, rules!)[0].title, "Cadeau reçu");
  assert(reduce(state, { type: "visit", n: gift.n }, rules!).events.some((e) => e.type === "refused"));
});
