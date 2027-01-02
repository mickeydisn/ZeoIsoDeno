/** The wild herds of the rules in the iso world: they stroll near their tile, are aimed at where they stand, and lie down once hunted. */
import { assert, assertEquals } from "@std/assert";
import { animalsNear } from "../../../libs/engine/game/day/nourriture.ts";
import { preyUnder } from "../web/js/play/hand/aim.ts";
import { BeastsIso } from "../web/js/play/people/beasts.ts";
import { lookOf } from "../web/js/play/things/outing.ts";

const game = (harvested: Record<string, number | null> = {}, pens: { id: number; x: number; y: number; kind: string; heads: number }[] = []) => ({ seed: 5, harvested, pens, carts: [] });
const wild = animalsNear(5, 0, 0, 200)[0], me = { x: wild.x, y: wild.y };

Deno.test("the beasts drawn are those the rules let hunt, near their tile, sent as walks", () => {
  const herd = new BeastsIso(() => true);
  // two beasts of a herd may have the same tile: the rules take them together
  const tiles = new Set(animalsNear(5, me.x, me.y, 32).map((b) => `${b.x},${b.y}`));
  let walks = 0;
  for (let now = 0; now < 60_000; now += 100) {
    const things = herd.things(game(), me, now);
    assertEquals(things.length, tiles.size);
    for (const p of herd.prey) assert(Math.hypot(p.at.x - p.x - 0.5, p.at.y - p.y - 0.5) <= 0.72, "far from its tile");
    walks += things.filter((t) => t.move && /_walk$/.test(t.label)).length;
  }
  assert(walks > 0);
  // the same words during one walk: nothing is sent again
  const one = (now: number) => JSON.stringify(herd.things(game(), me, now)[0]);
  const changes = Array.from({ length: 200 }, (_, k) => one(60_000 + k * 50)).filter((t, k, all) => k && t !== all[k - 1]).length;
  assert(changes <= 4, `${changes} changes in 10 s`);
});

Deno.test("a hunted beast lies a moment where it stood, then is gone; none stands in the water", () => {
  const herd = new BeastsIso(() => true), key = `${wild.x},${wild.y}`;
  herd.things(game(), me, 0);
  const at = herd.prey.find((p) => p.x === wild.x && p.y === wild.y)!.at;
  const lying = herd.things(game({ [key]: 150 }), me, 50).find((t) => t.id === `beast-${key}`)!;
  assertEquals([/_lie$/.test(lying.label), lying.x, lying.move], [true, at.x - 0.5, undefined]);
  assertEquals(herd.prey.some((p) => p.x === wild.x && p.y === wild.y), false);
  herd.things(game({ [key]: 150 }), me, 4000);
  assertEquals(herd.things(game({ [key]: 150 }), me, 4001).some((t) => t.id === `beast-${key}`), false);
  assertEquals(new BeastsIso(() => false).things(game(), me, 0), []);
});

Deno.test("the mouse takes the beast where it walks; a pen shows its heads", () => {
  const herd = new BeastsIso(() => true), pen = herd.things(game({}, [{ id: 3, x: 900, y: 900, kind: "goat", heads: 4 }]), { x: 900, y: 900 }, 0).filter((t) => t.id.startsWith("pen-3"));
  assertEquals([pen.length, pen.every((t) => t.label.startsWith("beast_sheep_"))], [4, true]);
  herd.things(game(), me, 100);
  const p = herd.prey[0], screen = (q: { x: number; y: number }) => ({ x: q.x * 100, y: q.y * 100, behind: false });
  assertEquals(preyUnder(herd.prey, screen, 1, p.at.x * 100, p.at.y * 100 - 10)?.x, p.x);
  assertEquals(preyUnder(herd.prey, screen, 1, p.at.x * 100 - 5000, 0), null);
});

Deno.test("a hidden seam looks like what it gives", () => {
  const seam = (id: string) => lookOf({ kind: "seam", reward: { id, n: 1 } });
  assertEquals([seam("stone"), seam("coal"), seam("iron_ore"), seam("wood")], ["rock_ore_stone", "rock_ore_coal", "rock_ore_iron", "rock_ore_stone"]);
});
