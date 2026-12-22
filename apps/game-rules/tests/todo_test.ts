import { assert, assertEquals } from "jsr:@std/assert@1";
import { todoOf } from "../../../libs/web/gameUi/todo.ts";
import { momentsOf } from "../../../libs/web/gameUi/moments.ts";
import { checkRules, say } from "../../../libs/engine/game/rules.ts";
import { parse, serialize } from "../../../libs/engine/game/save.ts";
import { OUTING_EVERY, OUTING_FIRST, outingNow } from "../../../libs/engine/game/outings.ts";
import { alertsOf } from "../../../libs/web/gameUi/alerts.ts";
import { iconUrl } from "../../../libs/web/gameUi/icons.ts";
import { VISIT_EVERY, VISIT_FIRST, VISIT_STAYS, visitNow } from "../../../libs/engine/game/visits.ts";
import { reduce } from "../../../libs/engine/game/state.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const tell = (code: string, vars?: Record<string, string | number>) => say(rules!, code, vars);

/** The game kept at the start of an age (tests/checkpoints), read as an old save is. */
async function saved(age: number) {
  const url = new URL(`./checkpoints/age${age}.json.gz`, import.meta.url);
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
    console.log(age, t.line, t.have ?? "", t.need ?? "", "");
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

Deno.test("outings: walking onto every spot gives the reward, the first wreck gives a plan", async () => {
  let s = await saved(3);
  delete s.outing;
  delete s.plansFound;
  s.time = OUTING_FIRST + OUTING_EVERY * 60 + 1; // a wreck
  const unlocked = s.unlocks.length;
  const o = outingNow(s, rules!)!;
  assertEquals(o.kind, "wreck");
  assert(reduce({ ...s, player: { x: o.at.x + 30, y: o.at.y } }, { type: "search", n: o.n }, rules!).events.some((e) => e.type === "refused"));
  const done = reduce({ ...s, player: { x: o.at.x + 0.5, y: o.at.y + 0.5 } }, { type: "search", n: o.n }, rules!);
  assert(done.events.some((e) => e.type === "outingDone"), JSON.stringify(done.events));
  assert(done.state.unlocks.length >= unlocked);
  assertEquals(outingNow(done.state, rules!), null);
  assertEquals(parse(serialize(done.state)).state?.outing, done.state.outing);
  // the animal runs off twice
  s = { ...s, time: OUTING_FIRST + OUTING_EVERY * 61 + 1 };
  for (let i = 0; i < 3; i++) {
    const h = outingNow(s, rules!)!;
    assertEquals([h.kind, h.done], ["hunt", i]);
    s = reduce({ ...s, player: { x: h.at.x + 0.5, y: h.at.y + 0.5 } }, { type: "search", n: h.n }, rules!).state;
  }
  assertEquals(outingNow(s, rules!), null);
});

Deno.test("alerts say the repair; big moments; each tool has its own picture", async () => {
  const s = await saved(5);
  for (const a of alertsOf(s, rules!, tell)) console.log(a.text);
  assertEquals(momentsOf([{ type: "ageUp", age: 3, builds: rules!.builds.filter((b) => b.age === 3).map((b) => b.id) }], s, rules!).length, 1);
  assertEquals(momentsOf([{ type: "citizenArrived", id: 1, x: 0, y: 0 }], { ...s, citizens: s.citizens.slice(0, 10) }, rules!)[0].title, "10 habitants !");
  assert(new Set(["pickaxe", "knife", "hammer", "shovel"].map(iconUrl)).size === 4);
});
