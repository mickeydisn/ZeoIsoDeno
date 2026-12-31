/** Workshop stocks of a quarter, the equipment of the carriers of a storage, food and sleep in the load (real rules). */
import { assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { paceOf, vigourOf } from "../day/rules.ts";
import { carryOf, takesOf } from "../research/effects.ts";
import { livelyRules } from "../people/lively.ts";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { Citizen, GameState, Placed } from "../types.ts";
import { inCapOf } from "../goods/workshopStock.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
// the numbers of this test are its own
rules.settings.workshopStock = { perWorkshop: 1, most: 60 };
const relay = rules.builds.find((b) => b.role === "relay")!;
const shop = rules.builds.find((b) => b.workshop && !b.tableOf)!;
shop.workshop!.inCap = 12;
const item = shop.workshop!.in[0].id;

const placed = (id: number, build: string, more: Partial<Placed> = {}): Placed =>
  ({ id, build, x: id * 3, y: 0, r: 0, cells: [{ x: id * 3, y: 0 }], built: true, progress: 0, store: [], input: [], worker: null, supply: null, ...more });
const part = (id: number, build: string, of: number) => placed(id, build, { part: { of, unit: id, kind: "x" } as unknown as Placed["part"] });
const game = (list: Placed[]): GameState => ({ ...newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } }), age: 4, placed: list });

Deno.test("a workshop of a quarter holds more the more workshops it has, 60 at most", () => {
  const cap = (n: number) => {
    const s = game([placed(1, "grow_craft1"), ...Array.from({ length: n }, (_, i) => part(i + 2, shop.id, 1)), placed(20, shop.id)]);
    return [inCapOf(s, rules, s.placed[1], item), inCapOf(s, rules, s.placed.at(-1)!, item)];
  };
  assertEquals([cap(1), cap(2), cap(4), cap(7)], [[24, 12], [36, 12], [60, 12], [60, 12]]);
  const s = game([placed(1, "grow_craft1"), part(2, shop.id, 1)]);
  assertEquals(inCapOf(s, { ...rules, settings: { ...rules.settings, workshopStock: undefined } }, s.placed[1], item), 12);
});

Deno.test("carriers are equipped up to the level of their storage, and take more at each step", () => {
  let s = game([placed(1, "grow_store2"), part(2, relay.id, 1)]);
  s.inventory = { size: 20, slots: ["plank", "cutstone", "brick", "beam"].map((id) => ({ id, n: 100 })) };
  const load = () => carryOf(s, rules, s.placed[1]), base = load(), steps = rules.settings.carriers!.map((c) => c.load);
  const equip = () => {
    const r = reduce(s, { type: "equip", id: 1 }, rules);
    s = r.state;
    const no = r.events.find((e) => e.type === "refused");
    return no?.type === "refused" ? no.reason : null;
  };
  assertEquals([equip(), s.placed[0].equip, load()], [null, 1, Math.round(base * (1 + steps[0]))]);
  assertEquals(equip(), "carriers_level");
  s.placed[0].level = 3;
  assertEquals([equip(), equip(), s.placed[0].equip, load()], [null, null, 3, Math.round(base * (1 + steps[0] + steps[1] + steps[2]))]);
});

Deno.test("food and sleep change the load, hunger slows", () => {
  const lively = livelyRules(rules), z = (day: Citizen["day"]) => ({ day, job: null }) as Citizen;
  const fed = z({ rest: 1, last: ["bread"] }), hungry = z({ rest: 1, last: ["bread"], hungry: true }), tired = z({ rest: 0.2 });
  assertEquals([fed, hungry, tired, z(undefined)].map((c) => vigourOf(lively, c)), [1.2, 0.8, 0.8, 1]);
  assertEquals(vigourOf(rules, hungry), 1);
  const s = game([]), n = carryOf(s, rules);
  assertEquals(takesOf(s, lively, hungry), Math.max(1, Math.round(n * 0.8)));
  assertEquals(paceOf(lively, hungry) < paceOf(lively, fed), true);
});
