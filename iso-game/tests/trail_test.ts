/** The trail of who walks in the grass (render/scene/effects/trail.ts): written by a step, alone, and gone with time. */
import { assert, assertEquals } from "@std/assert";
import { Governor } from "../render/scene/effects/governor.ts";
import { PIECE, Trail, TRAIL_SIDE } from "../render/scene/effects/trail.ts";

const PER = TRAIL_SIDE / 128;
const force = (t: Trail, x: number, y: number) => t.bytes[((Math.floor(y * PER) & (TRAIL_SIDE - 1)) * TRAIL_SIDE + (Math.floor(x * PER) & (TRAIL_SIDE - 1))) * 4 + 2];
const sent = (t: Trail) => {
  const out: [number, number][] = [];
  t.flush((x, y) => out.push([x, y]));
  return out;
};

Deno.test("a walk crushes the grass step after step, near its line only, also under 0", () => {
  for (const x of [10.5, -10.5]) {
    const t = new Trail();
    for (let i = 0; i <= 20; i++) t.walk("a", x + i * 0.1, 5, 0, 1000 + i * 40);
    const along = Array.from({ length: 16 }, (_, i) => Math.max(...[-0.15, 0, 0.15].map((d) => force(t, x + 0.2 + i * 0.1, 5 + d))));
    assert(along.every((f) => f > 60), String(along));
    assertEquals([force(t, x + 1, 5.6), force(t, x + 1, 4.4), force(t, x + 3, 5)], [0, 0, 0]);
    const pieces = sent(t);
    assert(pieces.length > 0 && pieces.every(([u, v]) => u % PIECE === 0 && v % PIECE === 0 && u < TRAIL_SIDE && v < TRAIL_SIDE));
    assertEquals(sent(t), []);
  }
});

Deno.test("standing still or being carried away leaves no trail", () => {
  const t = new Trail();
  t.walk("a", 3, 3, 0, 0), t.walk("a", 3.02, 3, 0, 100), t.walk("a", 30, 3, 0, 200);
  assertEquals(sent(t), []);
});

Deno.test("a trail is wiped when the view turns", () => {
  const t = new Trail();
  t.walk("a", 3, 3, 0, 0), t.walk("a", 3.5, 3, 0, 100), t.clear();
  assert(t.bytes.every((b) => b === 0));
  assertEquals(sent(t).length, (TRAIL_SIDE / PIECE) ** 2);
});

Deno.test("at 30 pictures a second each may cost twice as much", () => {
  for (const [pace, detail] of [[60, 1], [0, 1], [30, 2]]) {
    const g = new Governor();
    g.pace = pace;
    for (let i = 0; i < 180; i++) g.picture(6);
    assertEquals(g.detail, detail);
  }
});
