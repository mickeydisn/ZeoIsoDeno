/** Points and vectors of the isometric maths. */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { Point } from "../point.ts";
import { Vector } from "../vector.ts";

Deno.test("Point: translate, scale about an origin and depth; the point itself never changes", () => {
  const p = new Point(2, 3, 1);
  assertEquals(p.translate(1, -1, 2), new Point(3, 2, 3));
  assertEquals(p.scale(new Point(1, 1, 1), 2), new Point(3, 5, 1));
  assertEquals(p.depth(), 3);
  assertEquals(p, new Point(2, 3, 1));
});

Deno.test("Point: a quarter turn about the z axis", () => {
  const turned = new Point(2, 1, 5).rotateZ(new Point(1, 1, 0), Math.PI / 2);
  assertAlmostEquals(turned.x, 1);
  assertAlmostEquals(turned.y, 2);
  assertAlmostEquals(turned.z, 5);
});

Deno.test("Vector: cross, dot, length and a zero vector normalized", () => {
  const x = new Vector(1, 0, 0), y = new Vector(0, 1, 0);
  assertEquals(Vector.crossProduct(x, y), new Vector(0, 0, 1));
  assertEquals(Vector.dotProduct(x, y), 0);
  assertAlmostEquals(new Vector(3, 4, 0).magnitude(), 5);
  assertAlmostEquals(new Vector(0, 9, 0).normalize().j, 1);
  assert(new Vector().normalize().magnitude() === 0);
});
