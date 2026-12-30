import { assert } from "jsr:@std/assert@1";
import { climbCell } from "../ways/climbs.ts";
import { FAR_HEADS, WAYS_UP } from "../ways/waysUp.ts";
import { ROADS } from "../ways/track.ts";

/** The mean light of the drawn pixels. */
function light(data: Uint8ClampedArray | Uint8Array): number {
  let sum = 0, n = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]) sum += data[i] + data[i + 1] + data[i + 2], n++;
  return sum / n;
}

Deno.test("a climb towards the eye is told from the flat by a darker slope", () => {
  // 0, 1: up away from the eye (NE, NW); 2, 3: up towards it
  for (const kind of ROADS) for (const [away, towards] of [[0, 2], [1, 3]]) {
    assert(light(climbCell(kind, "full", towards).data) < light(climbCell(kind, "full", away).data) * 0.99, `${kind} ${towards}`);
  }
});

Deno.test("every head of a way on a far side is a way, and stands on its tile", () => {
  for (const [label, head] of Object.entries(FAR_HEADS)) {
    assert(label in WAYS_UP, label);
    assert(head().every((f) => f.pts.every((p) => p[2] >= 0 && p[0] <= 47)), label);
  }
});
