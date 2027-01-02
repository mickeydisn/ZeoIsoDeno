/** The night of pixel art: its table of colours (pixelNight.ts) and what the effects look like under it (look.ts). */
import { assert, assertEquals } from "@std/assert";
import { PALETTE, paletteIndex } from "@iso-engine/asset/pixelPalette.ts";
import { TONES as TONES_GROUND } from "@iso-engine/asset/isoLife/land/ground.ts";
import { dayIndexes, nightTable, type Tone, TONES, TOP } from "@iso-engine/asset/pixelNight.ts";
import { lookAt, pixelNightLook } from "../render/scene/effects/look.ts";
import type { SceneMood } from "../protocol/scene.ts";

const colour = (t: Uint8Array, step: number, i: number) => {
  const at = (step * PALETTE.length + i) * 4;
  return t[at] << 16 | t[at + 1] << 8 | t[at + 2];
};
const dayOf = dayIndexes();
const light = (t: Uint8Array, step: number) => PALETTE.reduce((sum, _, i) => {
  const c = colour(t, step, i);
  return sum + .3 * (c >> 16) + .59 * ((c >> 8) & 255) + .11 * (c & 255);
}, 0);

Deno.test("night 0: each colour stays itself, at every step", () => {
  const t = nightTable(0);
  assertEquals(t.length, PALETTE.length * (TOP + 1) * 4);
  for (let s = 0; s <= TOP; s++) assertEquals(PALETTE.map((_, i) => colour(t, s, i)), [...PALETTE]);
});

Deno.test("full night: darker than the day, a lamp brighter than the night, no ring between two steps", () => {
  const t = nightTable(1);
  assert(light(t, 0) < light(nightTable(0), 0) * .8 && light(t, TOP) > light(t, 0) * 1.25);
  // the ceiling of the night: a lit place stays under daylight
  assert(light(t, TOP) < light(nightTable(0), 0) * .85);
  // a lamp on the ground goes as far as .7 of the steps (LAMP_POWER); no pattern hides a jump, so none is seen
  const lum = (c: number) => (.2126 * (c >> 16) + .7152 * ((c >> 8) & 255) + .0722 * (c & 255)) * 100 / 255;
  const grounds = [TONES_GROUND.grass, TONES_GROUND.dirt, TONES_GROUND.stone, TONES_GROUND.sand].flatMap((l) => l.map((c) => dayOf[paletteIndex(...c)]));
  for (const tone of Object.keys(TONES) as Tone[]) {
    const lit = nightTable(1, tone);
    for (let s = 1; s <= .7 * TOP; s++) grounds.forEach((i) => assert(Math.abs(lum(colour(lit, s, i)) - lum(colour(lit, s - 1, i))) <= 1.5, `${tone} ${s}`));
  }
});

Deno.test("pixelNightLook: the day look with a softer tint at night 0, no glow nor vignette at night 1", () => {
  const mood: SceneMood = { kind: "mood", night: 0, hour: 19, lights: [] };
  const day = pixelNightLook(mood, "normal"), other = lookAt(mood, "normal");
  assertEquals({ ...day, dark: other.dark, light: other.light }, { ...other, rays: 0, vignette: 0 }, "nothing soft and wide in so few colours");
  assert(day.light[0] > 1 && day.light[0] < other.light[0], "the tint is softer in pixel art");
  const night = pixelNightLook({ ...mood, night: 1, hour: 23 }, "normal");
  assertEquals([night.glow, night.vignette, night.clouds, night.colour, night.dark], [0, 0, 0, 1, [1, 1, 1]]);
  assert(night.relief > 0 && night.water > 0 && night.moon === 1 && day.moon === 0);
});

Deno.test("full night: the greens of the lawns and the trees stay apart, and none is nearly black", () => {
  const t = nightTable(1), greens = PALETTE.flatMap((c, i) => ((c >> 8) & 255) > (c >> 16) * 1.15 && ((c >> 8) & 255) > (c & 255) * 1.5 ? [i] : []);
  const seen = new Set(greens.map((i) => colour(t, 0, i)));
  assert(greens.length > 12 && seen.size >= 8, `${seen.size} of ${greens.length}`);
  // the night is dark where no lamp shines: the darkest lawns are low, never black
  for (const c of seen) assert(((c >> 8) & 255) >= 0x1e, c.toString(16));
});
