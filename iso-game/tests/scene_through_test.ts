/** The land slides by even steps, and the player behind something is seen through all of it, whatever it is made of. */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { artWindow, SceneScreen } from "@iso-game/render/scene/camera/screen.ts";
import { Jobs } from "@iso-game/render/scene/jobs.ts";
import { SeeThrough } from "@iso-game/render/scene/light/seeThrough.ts";

Deno.test("what is left of a px is kept: the land goes the same step at each picture, and sharp it lies on whole px", () => {
  const w = 1728, h = 1000, canvas = 2592;
  for (const zoom of [0.6, 1, 1.37]) {
    const places = Array.from({ length: 40 }, (_, i) => {
      const view = { x: 10 + i * 0.0925, y: 20 + i * 0.0925, z: 0, zoom }, at = artWindow(view, w, h, 0.5, canvas), times = canvas / at.span[0];
      const sharp = (at.screen.oy - at.whole[1]) * times, plain = new SceneScreen(view, w * 2, h * 2, 2);
      assertAlmostEquals(sharp, Math.round(sharp), 1e-6);
      return [(at.screen.oy - at.from[1]) * times, plain.oy + plain.left[1]];
    });
    for (const k of [0, 1]) for (let i = 2; i < places.length; i++) assertAlmostEquals(places[i][k] - places[i - 1][k], places[1][k] - places[0][k], 1e-6);
  }
});

Deno.test("the window opens softly for what is painted after the player and covers his body, for nothing else", () => {
  const calls: string[] = [], ctx = { drawImage: () => {}, canvas: {} };
  const queue = (through: SeeThrough, wall: { depth: number; dx: number }) => {
    const jobs = new Jobs({} as never, {} as never), put = (depth: number, dx: number, dw: number) => Object.assign(jobs.next(depth, 1), { image: {}, dx, dy: 40, dw, dh: 80, sw: 1, sh: 1 });
    put(5, 80, 40), jobs.isWho(0, () => null), put(wall.depth, wall.dx, 32);
    through.begin({ zoom: 1, x: () => 100, y: () => 110 } as never, { x: 0, y: 0, z: 0 }, 0.05);
    const { open } = through;
    // the canvases are not of this test: only what the order of the jobs says
    through.keep = () => void calls.push("keep"), through.lay = () => {};
    jobs.paint(ctx as never, {} as never, false, null, through);
    return open;
  };
  const opens = (wall: { depth: number; dx: number }) => {
    const through = new SeeThrough();
    return [1, 2, 3, 4, 5, 6].map(() => Math.round(queue(through, wall) * 100) / 100);
  };
  assertEquals(opens({ depth: 4, dx: 90 }), [0, 0.25, 0.5, 0.75, 1, 1]);
  assertEquals(opens({ depth: 6, dx: 90 }), [0, 0, 0, 0, 0, 0]);
  assertEquals(opens({ depth: 4, dx: 200 }), [0, 0, 0, 0, 0, 0]);
  assert(calls.length === 18);
});
