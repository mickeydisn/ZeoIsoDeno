import { assert, assertEquals } from "jsr:@std/assert@1";
import { LAMPS } from "../../../libs/engine/core/placed/lamps.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import type { Citizen, GameState } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { abed, held, resting, byTheFire, facing, goodsOver, smokeThings, standAt, walkFps } from "../web/js/play/people/folk.ts";
import { goodsAt } from "../web/js/play/people/cast.ts";
import { People, quarterDot } from "../web/js/play/people/people.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const who = (more: Partial<Citizen>): Citizen => ({ id: 1, name: "A", home: 9, job: null, depot: null, phase: "idle", x: 0, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null, ...more });
const state = (citizens: Citizen[], placed: GameState["placed"] = [], time = 0) => ({ citizens, placed, time, age: 9, paths: {}, bridges: {} }) as unknown as GameState;
const fire = rules.builds.find((b) => b.light)!;
const build = (id: number, name: string, x: number) => ({ id, build: name, built: true, cells: [{ x, y: 0 }] }) as unknown as GameState["placed"][number];

Deno.test("the legs keep pace with the ground: faster walk, faster frames", () => {
  assert(walkFps(1) < walkFps(2) && walkFps(2) <= walkFps(5));
  assertEquals([walkFps(0), walkFps(100)], [4, 24]);
});

Deno.test("who works turns to its building, a porter shows what it holds, idle ones sit by the fire at night", () => {
  const night = Array.from({ length: 200 }, (_, i) => i * 10).find((t) => byTheFire(state([], [build(3, fire.id, 1)], t), rules, who({})) !== undefined)!;
  assert(night !== undefined, "no night found");
  assertEquals(facing(state([], [build(3, fire.id, 2)]), who({ job: 3, phase: "work" })), "NE");
  assertEquals(goodsOver(who({ carry: { id: "wood", n: 2 } })), [{ label: "good_wood", dx: goodsAt("S")![0], dy: goodsAt("S")![1], dir: "NE" }]);
  assertEquals(goodsOver(who({ carry: { id: "wood", n: 2 } }), "N"), undefined); // behind the body
  assertEquals(byTheFire(state([], [build(3, fire.id, 1)], night), rules, who({ carry: { id: "wood", n: 1 } })), undefined);
  const people = new People(), sprites = people.things(state([who({})], [build(3, fire.id, 1)], night), rules, 0, () => false);
  assertEquals([sprites[0].label.endsWith("_sit"), sprites[0].dir], [true, "NE"]);
});

Deno.test("chimneys smoke while someone works", () => {
  const forge = rules.builds.find((b) => b.workshop && b.role !== "school")!;
  assertEquals(smokeThings(state([], [build(4, forge.id, 0)]), rules), []);
  assertEquals(smokeThings(state([who({ job: 4, phase: "work" })], [build(4, forge.id, 0)]), rules).map((t) => t.label), ["fx_smoke"]);
  const [smoke] = smokeThings(state([who({ job: 4, phase: "work" })], [build(4, forge.id, 0)]), rules);
  // drawn over its own building, whose nearest tile has a larger x + y than the smoke's place; sparks fly from it
  const cells = build(4, forge.id, 0).cells;
  assert(smoke.x + smoke.y + smoke.behind! < Math.min(...cells.map((c) => c.x + c.y)) && smoke.id.endsWith("-fire"));
});

Deno.test("the pictures of every trade have their five gestures", async () => {
  const folder = new URL("../../../iso-config/asset-manager/", import.meta.url), bad: string[] = [];
  for await (const f of Deno.readDir(folder)) {
    if (!f.name.startsWith("life_vox_") || /astronaut/.test(f.name)) continue;
    const labels = (JSON.parse(await Deno.readTextFile(new URL(f.name, folder))).images as { label: string }[]).map((i) => i.label.split("_").at(-1));
    if (["stand", "walk", "carry", "work", "sit"].some((g) => !labels.includes(g))) bad.push(f.name);
  }
  assertEquals(bad, []);
});

Deno.test("on a building's ground, one stands before it, not under its picture", () => {
  const s = state([], [build(3, fire.id, 2)]);
  assertEquals(standAt(s, who({ x: 5 })), { x: 5, y: 0 });
  assertEquals([standAt(s, who({ id: 1, x: 2 })), standAt(s, who({ id: 2, x: 2 }))], [{ x: 2, y: -0.55 }, { x: 1.45, y: 0 }]);
});

Deno.test("a break as seen: the sleeper at home is not drawn, one who eats sits turned to the seat with its meal, one who chats stands", () => {
  const z = { id: 1, home: 3, x: 5, y: 5, phase: "seat", carry: { id: "wood", n: 4 }, day: { food: "root", seat: { id: 9, spot: "9:0", i: 0, use: "eat", x: 6, y: 5 } } } as unknown as Citizen;
  assertEquals([held(z), resting(z)?.gesture, !!resting(z)?.dir], ["root", "sit", true]);
  assertEquals(resting({ ...z, day: { seat: { ...z.day!.seat!, use: "chat" } } })?.gesture, "stand");
  assertEquals(held({ ...z, day: {} }), undefined);
  assertEquals([abed({ ...z, phase: "sleep", day: { at: 3 } }), abed({ ...z, phase: "sleep", day: { at: 9 } })], [true, false]);
  assertEquals(held({ ...z, phase: "toDepot" }), "wood");
});

Deno.test("the point at the feet has the colour of the quarter of the work place", () => {
  const school = rules.builds.find((b) => b.grows?.family === "research")!;
  const s = state([], [build(3, school.id, 0), { ...build(4, fire.id, 1), part: { of: 3 } } as GameState["placed"][number]]);
  assertEquals([3, 4, null].map((job) => quarterDot(s, rules, who({ job }))), [LAMPS.quarters.research, LAMPS.quarters.research, undefined]);
});
