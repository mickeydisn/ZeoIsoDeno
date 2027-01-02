import { assert, assertEquals } from "jsr:@std/assert@1";
import { dryPoint } from "../lands/dryPoint.ts";
import { incomplete } from "../lands/lands.ts";

Deno.test("dry point: a dry place stays, a wet one goes to the nearest shore", () => {
  assertEquals(dryPoint({ x: 0, y: 0 }, () => true), { x: 0, y: 0 });
  const p = dryPoint({ x: 0, y: 0 }, (x) => x >= 20);
  assert(p.x >= 20 && Math.hypot(p.x, p.y) <= 32, JSON.stringify(p));
});

Deno.test("land code: a letter short is told, a whole one passes", () => {
  assert(incomplete("V-4K7M2"));
  assert(incomplete("v 4k7"));
  assert(!incomplete("V-4K7M2A"));
  assert(!incomplete("vallee495"));
});
