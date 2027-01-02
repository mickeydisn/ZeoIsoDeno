/** Les petits décors viennent à plusieurs (`GrowKind.group`) ; les petites places et les chemins larges sont gratuits (`GrowKind.way`). */
import { assert, assertEquals } from "@std/assert";
import { counted } from "../growing/free.ts";
import { growRoom } from "../growing/room.ts";
import { parse, serialize } from "../saves/save.ts";
import { def, game } from "./growGame.ts";

const BUILD = "grow_home6", g = def(BUILD).grows!, lamps = g.kinds.find((k) => k.id === "thing6")!;

/** A home of age 6 with its first house. */
function home(seed = 7) {
  const t = game(6);
  t.s.seed = seed;
  const id = t.put(BUILD, 0, 0);
  t.finish(id);
  t.at(id).level = 3;
  const units = () => t.at(id).grow!.done.flatMap((u) => Array<string>(u.n).fill(u.kind));
  const tiles = () => t.at(id).grow!.grown.map(([x, y, n]) => ({ x, y, name: t.at(id).grow!.names[n] }));
  return { t, id, units, tiles };
}
/** The ways of a building: what is paved, kept or not. */
const paved = (grow: { names: string[]; grown: number[][]; closed: number[][] }) =>
  new Set([...grow.grown, ...grow.closed].filter((c) => grow.names[c[2]].startsWith("Ground")).map((c) => `${c[0]},${c[1]}`));
const beside = (k: string) => {
  const [x, y] = k.split(",").map(Number);
  return [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`];
};
/** A square just laid: its strip (the first tiles, in one line), and the two lines along it. */
function square(added: { x: number; y: number }[]) {
  const [a, b] = added, dx = b.x - a.x, dy = b.y - a.y;
  let n = 0;
  while (n < added.length && added[n].x === a.x + n * dx && added[n].y === a.y + n * dy) n++;
  const strip = added.slice(0, n), line = (s: number) => strip.map((p) => `${p.x + s * dy},${p.y + s * dx}`);
  return { strip, sides: [line(1), line(-1)] };
}

Deno.test("a small decoration comes several at a time, counts for one and leaves whole", () => {
  const { t, id, units } = home(), had = units().length;
  t.order(id, "thing6");
  assertEquals([units().length, t.at(id).grow!.tiles!.at(-1)], [had + 1, lamps.group]);
  const tiles = t.at(id).grow!.grown.length;
  t.act({ type: "growRemove", id, units: [had] });
  for (let i = 0; i < 20 && t.at(id).grow!.cut; i++) t.step(1);
  assertEquals([units().length, t.at(id).grow!.grown.length], [had, tiles - lamps.group!]);
});

Deno.test("a little square is one tile wide, three to five long, a way all along each side, all reached", () => {
  const { t, id, tiles } = home();
  t.order(id, "ring6");
  const had = tiles().length, size = counted(g, t.at(id).grow!.done);
  t.order(id, "plaza6");
  const { strip, sides } = square(tiles().slice(had)), grow = t.at(id).grow!, ways = paved(grow);
  assert(strip.length >= 3 && strip.length <= 5, `${strip.length} long`);
  assert(sides.flat().every((k) => ways.has(k)), "a way along both sides");
  const seen = new Set([sides[0][0]]);
  for (const k of seen) for (const n of beside(k)) if (ways.has(n)) seen.add(n);
  assert(sides[1].every((k) => seen.has(k)), "the two ways meet");
  assertEquals(counted(g, grow.done), size, "it counts in no size");
});

Deno.test("houses come to stand along the ways of a little square, never on them", () => {
  const { t, id, tiles } = home(1);
  t.order(id, "plaza6");
  const had = tiles().length, { sides } = square(tiles().slice(-t.at(id).grow!.tiles!.at(-1)!)), kept = sides.flat();
  for (const k of ["ring6", "wave6", "loft5", "brick5", "town4", "wing3"]) t.bring(id, k);
  const built = tiles().slice(had).map((c) => `${c.x},${c.y}`);
  assert(built.every((k) => !kept.includes(k)), "nothing on the ways of the square");
  assert(built.some((k) => beside(k).some((n) => kept.includes(n))), "a house along the square");
});

Deno.test("a quarter saved before loads and goes on growing: no groups, little courts", () => {
  const group = lamps.group;
  delete lamps.group;
  const { t, id, units } = home();
  t.order(id, "thing6");
  lamps.group = group;
  t.order(id, "wideway6");
  // what an older save holds: the little courts, gone since
  t.at(id).grow!.done.at(-1)!.kind = "courtyard6";
  Object.assign(t.s, parse(serialize(t.s)).state!);
  assertEquals(units().at(-1), "wideway6");
  const had = units().length;
  t.order(id, "ring6");
  t.order(id, "plaza6");
  assertEquals(units().slice(had), ["ring6", "plaza6"]);
});

Deno.test("homes, stores and crafts have both free pieces, even when full", () => {
  for (const [build, age] of [["grow_home6", 6], ["grow_store2", 2], ["grow_craft2", 2]] as const) {
    const t = game(age), id = t.put(build, 0, 0), own = def(build).grows!;
    t.finish(id);
    t.at(id).level = 3;
    for (const kind of [`plaza${age}`, `wideway${age}`]) {
      const had = t.at(id).grow!.grown.length;
      t.order(id, kind);
      assert(t.at(id).grow!.grown.length > had, `${build}: ${kind}`);
      const full = [{ kind: own.kinds.find((k) => !k.way && !k.unlock)!.id, n: own.max }], room = growRoom(own, full, [], t.s.unlocks);
      assert(room.kinds.find((k) => k.id === kind)!.can);
      assert(!room.next.includes(kind), "never drawn at random");
    }
  }
});
