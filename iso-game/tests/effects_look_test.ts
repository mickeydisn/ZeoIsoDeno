/** The values of the effects by hour, sky and strength, and the land sent to the card (render/scene/effects/). */
import { assert, assertEquals } from "@std/assert";
import type { SceneMood } from "@iso-game/protocol/scene.ts";
import { DEEP, LandTexture, packSquare } from "../render/scene/effects/landTexture.ts";
import { type Look, lookAt, toneAt } from "../render/scene/effects/look.ts";
import { LAND_SIDE, type LandSquare, type SceneLand } from "../render/scene/ground/land.ts";
import { WATER } from "@iso-engine/asset/isoLife/land/landKinds.ts";
import { grid } from "../render/scene/effects/grid.ts";
import { GroundPictures } from "../render/scene/ground/groundPictures.ts";
import { SceneScreen } from "../render/scene/camera/screen.ts";

const at = (hour: number, more: Partial<SceneMood> = {}) => lookAt({ kind: "mood", lights: [], hour, night: hour < 5 || hour >= 21 ? 1 : 0, ...more }, "normal");
const flat = (l: Look): number[] => Object.values(l).flat() as number[];

Deno.test("gold in the morning and the evening, plain at noon, blue at night", () => {
  const [morning, noon, evening, night] = [7, 13, 19, 0].map((h) => at(h));
  for (const l of [morning, evening]) assert(l.light[0] > l.light[2] + 0.1 && l.rays > 0);
  assert(Math.abs(noon.light[0] - noon.light[2]) < 0.06 && noon.rays === 0 && noon.clouds > 0);
  assert(night.dark[2] > night.dark[0] && night.glow > 0 && night.clouds === 0 && night.rays === 0 && noon.glow === 0);
});

Deno.test("the moon shines at night only, less under the clouds of the rain", () => {
  assertEquals([at(13).moon, at(0).moon], [0, 1]);
  assert(at(0, { rain: 1 }).moon < 0.3);
});

Deno.test("no jump from one moment to the next, midnight included", () => {
  for (let h = 0; h < 24; h += 0.05) {
    const a = toneAt(h), b = toneAt(h + 0.05);
    for (const k of ["dark", "light", "sky"] as const) for (let i = 0; i < 3; i++) assert(Math.abs(a[k][i] - b[k][i]) < 0.05, `${k} at ${h}`);
    assert(Math.abs(a.gold - b.gold) < 0.06);
  }
});

Deno.test("the picture stays readable: every value is a number, small, at every strength", () => {
  for (const s of ["light", "normal", "strong"] as const) {
    for (let hour = 0; hour < 24; hour++) {
      const l = lookAt({ kind: "mood", lights: [], hour, night: hour < 6 || hour > 20 ? 1 : 0, rain: hour % 2, snow: hour % 3 ? 0 : 1 }, s);
      assert(flat({ ...l, sunTo: [0, 0] }).every((n) => Number.isFinite(n) && n >= 0) && l.sunTo.every(Number.isFinite));
      // the sunset is the strongest: the blue of the night is laid over it
      assert([...l.dark, ...l.light].every((n) => n > 0.45 && n < 1.65) && l.vignette < 0.3 && l.contrast < 0.4);
    }
  }
  assert(lookAt({ kind: "mood", lights: [], night: 0 }, "strong").relief > lookAt({ kind: "mood", lights: [], night: 0 }, "light").relief);
});

Deno.test("under the rain the sun does nothing", () => {
  const wet = at(19, { rain: 1 }), dry = at(19);
  assertEquals([wet.rays, wet.clouds, wet.sun], [0, 0, 0]);
  assert(wet.light[0] < dry.light[0]);
});

Deno.test("the shadows of the sun are short at noon, long in the evening, gone at night", () => {
  const long = (h: number) => Math.hypot(...at(h).sunTo);
  assert(long(13) < long(16) && long(16) < long(19) && long(13) < long(8));
  assert(at(13).sun > 0.4 && at(19).sun > 0.4 && at(22).sun === 0 && at(3).sun === 0);
  for (let h = 6; h < 21; h += 0.05) {
    assert(Math.abs(at(h).sun - at(h + 0.05).sun) < 0.06 && at(h).sunTo.every((v, i) => Math.abs(v - at(h + 0.05).sunTo[i]) < 0.02), `${h}`);
  }
});

function square(cx: number, cy: number, level: number, kind = 3): LandSquare {
  const n = LAND_SIDE * LAND_SIDE;
  return { cx, cy, levels: new Float32Array(n).fill(level), colors: new Uint32Array(n), kinds: new Uint8Array(n).fill(kind), things: [], low: level, high: level };
}

Deno.test("a tile goes to its own place in the texture: x across, y down", () => {
  const s = square(0, 0, 2);
  s.levels[3 * LAND_SIDE + 5] = -4, s.kinds[3 * LAND_SIDE + 5] = WATER;
  const bytes = packSquare(s), at = (5 * LAND_SIDE + 3) * 4;
  assertEquals([...bytes.slice(at, at + 4)], [DEEP - 4, 255, WATER, 0]);
  assertEquals([...bytes.slice(0, 4)], [DEEP + 2, 0, 3, 0]);
});

Deno.test("the earth of a path is told from what is laid by hand, and a new road sends its square again", () => {
  const ground = new GroundPictures({} as SceneLand, () => true), piece = (x: number, kind: string) => ({ kind: "ground" as const, id: `${x}`, x, y: -3, look: "road" as const, label: `path_${kind}_5` });
  ground.put(piece(1, "earth")), ground.put(piece(2, "planks"));
  const bytes = packSquare(square(0, -1, 0), ground), at = (x: number) => bytes[(13 * LAND_SIDE + x) * 4 + 3];
  assertEquals([at(0), at(1), at(2)], [0, 1, 2]);
  const land = { ways: ground, square: (s => () => s)(square(0, 0, 1)) } as unknown as SceneLand, sent: string[] = [];
  const texture = new LandTexture(land, (x, y) => sent.push(`${x},${y}`)), screen = new SceneScreen({ x: 0, y: 0, z: 0, zoom: 1 }, 800, 600, 1);
  texture.update(screen), sent.length = 0;
  ground.drop(piece(1, "earth")), texture.update(screen);
  assertEquals(sent, ["0,496"]);
});

Deno.test("a square is sent once, then again only when it changed", () => {
  const made = new Map<string, LandSquare>(), sent: string[] = [];
  const land = { square: (x: number, y: number) => made.get(`${x},${y}`) ?? made.set(`${x},${y}`, square(x, y, x === 0 ? 3 : 1)).get(`${x},${y}`)! } as unknown as SceneLand;
  const texture = new LandTexture(land, (x, y) => sent.push(`${x},${y}`)), screen = new SceneScreen({ x: 0, y: 0, z: 0, zoom: 1 }, 800, 600, 1);
  texture.update(screen);
  const first = sent.length;
  assert(first >= 4 && sent.includes("496,496"), "the squares before zero are at the other end");
  assertEquals([texture.low, texture.high], [1, 3]);
  texture.update(screen);
  assertEquals(sent.length, first);
  made.set("0,0", square(0, 0, 5));
  texture.update(screen);
  assertEquals([sent.length, sent.at(-1), texture.high], [first + 1, "0,0", 5]);
});

Deno.test("the coarse pictures keep their place on the land when the view moves", () => {
  for (const k of [2, 3, 4]) {
    for (let ox = -9; ox < 9; ox++) {
      const g = grid({ scene: { width: 101, height: 60 } }, [ox, 2 * ox], k);
      // a px of the grid starts on the origin of the land, and the whole scene is covered
      assertEquals([(ox + g.lead[0]) % k, (2 * ox + g.lead[1]) % k].map(Math.abs), [0, 0]);
      assertEquals(g.lead[0] >= 0 && g.span[0] - g.lead[0] >= 101 && g.span[1] - g.lead[1] >= 60, true);
    }
  }
});
