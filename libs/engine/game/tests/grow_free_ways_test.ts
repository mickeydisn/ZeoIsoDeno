/** Les petits décors viennent à plusieurs (`GrowKind.group`) et les allées s'élargissent gratuitement (`GrowKind.way`). */
import { assert, assertEquals } from "@std/assert";
import { counted } from "../growFree.ts";
import { growRoom } from "../growing.ts";
import { parse, serialize } from "../save.ts";
import { def, game } from "./growGame.ts";

const BUILD = "grow_home6", g = def(BUILD).grows!, lamps = g.kinds.find((k) => k.id === "thing6")!;

/** A home of age 6 with its first house. */
function home() {
  const t = game(6), id = t.put(BUILD, 0, 0);
  t.finish(id);
  t.at(id).level = 3;
  const units = () => t.at(id).grow!.done.flatMap((u) => Array<string>(u.n).fill(u.kind));
  return { t, id, units };
}

Deno.test("a small decoration comes several at a time and counts for one", () => {
  const { t, id, units } = home(), had = units().length;
  t.order(id, "thing6");
  assertEquals(units().length, had + 1);
  assertEquals(t.at(id).grow!.tiles!.at(-1), lamps.group);
});

Deno.test("taking a decoration down removes its whole group", () => {
  const { t, id, units } = home();
  t.order(id, "thing6");
  const tiles = t.at(id).grow!.grown.length, had = units().length;
  t.act({ type: "growRemove", id, units: [had - 1] });
  for (let i = 0; i < 20 && t.at(id).grow!.cut; i++) t.step(1);
  assertEquals([units().length, t.at(id).grow!.grown.length], [had - 1, tiles - lamps.group!]);
});

Deno.test("free widenings pave a way and count in no size", () => {
  const { t, id, units } = home();
  t.order(id, "ring6");
  const size = counted(g, t.at(id).grow!.done), before = t.at(id).grow!.grown.length;
  t.order(id, "courtyard6");
  t.order(id, "wideway6");
  assertEquals(units().slice(-2), ["courtyard6", "wideway6"]);
  assert(t.at(id).grow!.grown.length > before + 2);
  assertEquals(counted(g, t.at(id).grow!.done), size);
  const full = [{ kind: "ring6", n: g.max }], room = growRoom(g, full, [], t.s.unlocks);
  assert(room.kinds.find((k) => k.id === "wideway6")!.can);
  assert(!room.next.includes("wideway6"), "never drawn at random");
});

Deno.test("a quarter saved before the groups loads and goes on growing", () => {
  const group = lamps.group;
  delete lamps.group;
  const { t, id, units } = home();
  t.order(id, "thing6");
  lamps.group = group;
  Object.assign(t.s, parse(serialize(t.s)).state!);
  assertEquals(t.at(id).grow!.tiles!.at(-1), 1);
  for (const k of ["ring6", "wave6", "wave6"]) t.order(id, k);
  const had = units().length;
  t.order(id, "thing6");
  assertEquals([units().length, t.at(id).grow!.tiles!.at(-5), t.at(id).grow!.tiles!.at(-1)], [had + 1, 1, group]);
});
