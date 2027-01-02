/** The preset of one outpost and one dungeon runs step by step, each action one step, with no error. */
import { assert, assertEquals } from "@std/assert";
import { presetActions, runPlace } from "../web/ui/actions.ts";
import { faceOf, frameOf, screenOf, tileAt } from "../web/ui/placeDraw.ts";

Deno.test("actions: the preset of an outpost runs, one step per action", () => {
  const ref = { type: "outpost", id: "forest_folk" } as const,
    actions = presetActions(ref);
  const out = runPlace(ref, 3, actions);
  assertEquals(out.error, undefined);
  assertEquals(out.steps.length, actions.length);
});

Deno.test("actions: the preset of a dungeon runs, one step per action", () => {
  const ref = { type: "dungeon", id: "barrows" } as const,
    actions = presetActions(ref);
  const out = runPlace(ref, 3, actions);
  assertEquals(out.error, undefined);
  assertEquals(out.steps.length, actions.length);
  assert(out.steps.every((s) => s.tiles.length > 0));
});

Deno.test("place drawing: the faces are drawn, and a click on a tile centre gives that tile back", () => {
  for (const ref of [{ type: "outpost", id: "forest_folk" }, { type: "dungeon", id: "barrows" }] as const) {
    const step = runPlace(ref, 3, presetActions(ref)).steps.at(-1)!;
    const faces = faceOf(step), frame = frameOf(faces);
    assert(faces.length > 0);
    // a tile in the middle of the list, from the middle of the place
    const t = step.tiles[Math.floor(step.tiles.length / 2)];
    const [tx, ty] = [t.x - step.origin[0], t.y - step.origin[1]];
    const [px, py] = screenOf(frame, [tx + 0.5, ty + 0.5]);
    assertEquals(tileAt(frame, px, py), [tx, ty]);
  }
});
