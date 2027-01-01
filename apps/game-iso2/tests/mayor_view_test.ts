/** The picture of the town in the tab "Maire": framed on what holds together round the totem. */
import { assert, assertEquals } from "@std/assert";
import { frame } from "../web/js/ui/town/mayorPictures.ts";

const quarter = (x: number, y: number, side = 20) => [{ x, y }, { x: x + side, y: y + side }];

Deno.test("the town fills the picture; an outpost far away does not shrink it", () => {
  const town = [quarter(0, 0), quarter(30, 0), quarter(30, 40), quarter(-40, 10)];
  const alone = frame({ x: 0, y: 0 }, town), with_ = frame({ x: 0, y: 0 }, [...town, quarter(600, 600)]);
  assertEquals(with_, alone);
  assert(alone.half < 100, `half ${alone.half}`);
  // every quarter of the town is inside: the band is 900 px wide for 2 × half tiles
  const tall = alone.half * alone.height / 900;
  for (const c of town.flat()) assert(Math.abs(c.x - alone.home.x) <= alone.half && Math.abs(c.y - alone.home.y) <= tall);
});

Deno.test("a town of one quarter keeps some land round it", () => {
  const f = frame({ x: 0, y: 0 }, [quarter(2, 2, 4)]);
  assert(f.half >= 24 && f.height >= 380 && f.height <= 560);
});
