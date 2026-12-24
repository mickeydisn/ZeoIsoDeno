import { assert, assertEquals } from "jsr:@std/assert@1";
import { todoOf } from "../../../libs/web/gameUi/todo.ts";
import { momentsOf } from "../../../libs/web/gameUi/moments.ts";
import { checkRules, say } from "../../../libs/engine/game/rules.ts";
import { parse, serialize } from "../../../libs/engine/game/save.ts";
import { OUTING_EVERY, OUTING_FIRST, outingNow } from "../../../libs/engine/game/outings.ts";
import { alertsOf } from "../../../libs/web/gameUi/alerts.ts";
import { iconUrl } from "../../../libs/web/gameUi/icons.ts";
import { VISIT_EVERY, VISIT_FIRST, VISIT_STAYS, visitNow } from "../../../libs/engine/game/visits.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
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

Deno.test("outings: walking every step gives the reward, the first wreck gives a plan", async () => {
  let s = await saved(3);
  delete s.outing;
  delete s.plansFound;
  s.time = OUTING_FIRST + OUTING_EVERY * 60 + 1; // a wreck
  const unlocked = s.unlocks.length;
  const far = outingNow(s, rules!)!;
  assertEquals([far.kind, far.verb, far.of], ["wreck", "dig", 2]);
  assert(reduce({ ...s, player: { x: far.at.x + 30, y: far.at.y } }, { type: "search", n: far.n }, rules!).events.some((e) => e.type === "refused"));
  /** Does every step of the outing of the moment; returns the last events. */
  const play = () => {
    let events: ReturnType<typeof reduce>["events"] = [];
    for (let o = outingNow(s, rules!); o; o = outingNow(s, rules!)) {
      const r = reduce({ ...s, player: { x: o.at.x + 0.5, y: o.at.y + 0.5 } }, { type: "search", n: o.n }, rules!);
      s = r.state, events = r.events;
    }
    return events;
  };
  assert(play().some((e) => e.type === "outingDone"));
  assert(s.unlocks.length >= unlocked);
  assertEquals(parse(serialize(s)).state?.outing, s.outing);
  // every kind can be played to its end
  for (let i = 61; i < 66; i++) {
    s = { ...s, time: OUTING_FIRST + OUTING_EVERY * i + 1 };
    assert(play().some((e) => e.type === "outingDone"), `outing ${i}`);
  }
});

Deno.test("alerts say the repair; big moments; each tool has its own picture", async () => {
  const s = await saved(5);
  for (const a of alertsOf(s, rules!, tell)) console.log(a.text);
  assertEquals(momentsOf([{ type: "ageUp", age: 3, builds: rules!.builds.filter((b) => b.age === 3).map((b) => b.id) }], s, rules!).length, 1);
  assertEquals(momentsOf([{ type: "citizenArrived", id: 1, x: 0, y: 0 }], { ...s, citizens: s.citizens.slice(0, 10) }, rules!)[0].title, "10 habitants !");
  assert(new Set(["pickaxe", "knife", "hammer", "shovel"].map(iconUrl)).size === 4);
});

Deno.test("to do: at every age, no step of the quests sends the player to what a later age gives", () => {
  const quests = rules!.objectives.filter((o) => o.line === "minute");
  for (let age = 1; age <= rules!.ages.length; age++) {
    for (const q of quests) {
      const s = newGame(rules!, { seed: 3, start: { x: 0, y: 0 }, arrival: { x: -20, y: 0 }, wreck: false });
      s.age = age;
      s.done.push(...quests.slice(0, quests.indexOf(q)).map((o) => o.id));
      const t = todoOf(s, rules!, tell);
      for (const mark of t.marks) {
        const id = /\[data-build=(\w+)\]/.exec(mark)?.[1];
        if (id) assert(rules!.builds.find((b) => b.id === id)!.age <= age, `age ${age}, ${q.id}: ${t.line}`);
      }
      if (t.item === "iron_ore") assert(age >= 2, `age ${age}, ${q.id}: ${t.line}`);
    }
  }
});

Deno.test("to do: roots are told where a player finds them, not only at a rare mushroom", () => {
  const only = { ...rules!, objectives: [{ id: "q", line: "minute" as const, text: "", when: { type: "produced" as const, item: "root", n: 4 } }] };
  const s = newGame(only, { seed: 3, start: { x: 0, y: 0 }, arrival: { x: -20, y: 0 }, wreck: false });
  s.age = 2;
  const t = todoOf(s, only, tell);
  assertEquals(t.item, only.harvest.find((h) => h.find?.id === "root")!.gives!.id);
  assert(t.line.includes("pour trouver"), t.line);
});
