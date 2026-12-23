import { assertEquals } from "jsr:@std/assert@1";
import { pathShape } from "../pathShape.ts";

const set = (...keys: string[]) => (x: number, y: number) => keys.includes(`${x},${y}`);

Deno.test("a path tile: its sides, and a corner only between two joined sides", () => {
  assertEquals(pathShape(0, 0, set()), 0);
  assertEquals(pathShape(0, 0, set("1,0", "-1,0")), 1 | 4);
  assertEquals(pathShape(0, 0, set("1,1")), 0);
  assertEquals(pathShape(0, 0, set("1,0", "0,1", "1,1")), 1 | 2 | 16);
  assertEquals(pathShape(0, 0, () => true), 255);
});

Deno.test("a path tile: 47 shapes", () => {
  const seen = new Set<number>();
  for (let m = 0; m < 256; m++) {
    const near = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]].filter((_, i) => m >> i & 1).map(([x, y]) => `${x},${y}`);
    seen.add(pathShape(0, 0, set(...near)));
  }
  assertEquals(seen.size, 47);
});
