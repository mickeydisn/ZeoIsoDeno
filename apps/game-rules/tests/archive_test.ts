import { assertEquals } from "jsr:@std/assert";
import { Orders, type Quarter, Stall } from "../tools/robot/archive.ts";

const quarter = (order: string[], done: string[] = [], paid = 0, parts: [string, boolean][] = []): Quarter => ({
  id: 7, build: "grow_craft", order, done, paid, parts: new Map(parts.map(([k, built]) => [k, { n: 1, built }])),
});
const said = (list: { quoi: string; kind: string }[]) => list.map((e) => `${e.quoi} ${e.kind}`);

Deno.test("the life of an order: ordered, paid, grown; vanished; given back", () => {
  const o = new Orders();
  assertEquals(o.step(0, [quarter([])], []), []);
  assertEquals(said(o.step(10, [quarter(["kiln", "forge", "slab"])], [])), ["commande kiln", "commande forge", "commande slab"]);
  assertEquals(said(o.step(20, [quarter(["kiln", "forge", "slab"], [], 1)], [])), ["payee kiln"]);
  assertEquals(said(o.step(30, [quarter(["forge", "slab"], ["kiln"], 0, [["kiln", true]])], [])), ["chantier kiln", "bati kiln"]);
  assertEquals(said(o.step(40, [quarter(["slab"], ["kiln"])], [])), ["disparue forge"]);
  const back = o.step(100, [quarter([], ["kiln"])], [{ at: 95, what: "grow_craft.slab" }]);
  assertEquals(said(back), ["rendue slab"]);
  assertEquals(back[0].depuis, 1.5);
});

Deno.test("ordered and given back between two looks", () => {
  const o = new Orders();
  o.step(0, [quarter([])], []);
  assertEquals(said(o.step(10, [quarter([])], [{ at: 5, what: "grow_craft.kiln" }])), ["commande kiln", "rendue kiln"]);
});

Deno.test("blocked: since the thing is wanted and not made", () => {
  const s = new Stall();
  s.step(0, [{ item: "steel", made: 3 }, { item: "rope", made: 0 }]);
  const later = s.step(600, [{ item: "steel", made: 3 }, { item: "rope", made: 2 }]);
  assertEquals([...later], [["steel", 0], ["rope", 600]]);
  // not wanted for a while (stock enough): the count starts anew
  s.step(700, []);
  assertEquals(s.step(800, [{ item: "steel", made: 3 }]).get("steel"), 800);
});
