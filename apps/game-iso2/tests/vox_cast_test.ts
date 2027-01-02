/** The voxel cast: every label the game asks has its picture, the figures stand P high on the ground. */
import { assert, assertEquals } from "@std/assert";
import { castFaces, castAnims, CAST, CAST_CELL, clashes, type Gesture, PLAYER, PLAYER_GESTURES, strideOf, TRADE_ANIMAL, tradeGestures, MAYOR_GESTURES } from "../../../libs/3d/character/isoCast.ts";
import { TRADES } from "../../../libs/engine/asset/isoLife/living/people.ts";
import { P } from "../../../libs/engine/asset/isoLife/scale.ts";
import { headingOf, renderCell } from "../../../libs/engine/asset/isoLife/sheet.ts";
import { castLabel, playerRim, VILLAGER_RIM, WALK } from "../web/js/play/people/cast.ts";
import { resample } from "../../../libs/3d/character/pose.ts";
import { CAST_TALLER, PLAYER_EDGE } from "../../../libs/engine/registry/castLabels.ts";
import { MAYOR_ANIMAL } from "../../../libs/3d/character/isoMayor.ts";
import type { Pose } from "../../../libs/3d/character/types.ts";

const conf = async (group: string): Promise<{ images: { label: string; row: number; frames: number }[] }> =>
  JSON.parse(await Deno.readTextFile(new URL(`../../../iso-config/asset-manager/${group}.json`, import.meta.url)));

Deno.test("every label the game asks is in a sheet of the voxel cast, 8 rows each", async () => {
  const found = new Map<string, number>();
  for (const who of CAST) {
    const { images } = await conf(`life_vox_${who}`);
    assertEquals(images.map((i) => [i.label, i.frames]), castAnims(who).map((a) => [a.label, a.frames]), who);
    for (const [i, image] of images.entries()) assertEquals(image.row, i * 8, image.label), found.set(image.label, image.frames);
  }
  const asked = [
    ...["stand", "walk", "gather", "chop", "mine", "build"].map((g) => `man_astronaut_${g}`),
    ...[...TRADES, "mayor"].flatMap((t) => ["f", "m"].flatMap((s) => ["stand", "walk", "carry", "work", "sit"].map((g) => `man_${t}_${s}_${g}`))),
    ...["gather", "chop", "mine"].map((g) => `man_mayor_m_${g}`),
  ];
  for (const label of asked) assert(found.has(castLabel(label)), label);
  for (const [label, frames] of found) assertEquals(frames, /_(stand|sit)$/.test(label) ? 1 : /_(walk|carry)$/.test(label) ? 6 : 4, label);
});

Deno.test("the player and the animals stand a little over P high, feet on the ground", () => {
  for (const [species, g] of [[PLAYER, PLAYER_GESTURES.stand], ...TRADES.map((t) => [TRADE_ANIMAL[t], tradeGestures(t).stand] as const), [MAYOR_ANIMAL, MAYOR_GESTURES.stand] as const] as const) {
    const zs = castFaces(species, g, 0, true).flatMap((q) => q.pts.map((p) => p[2]));
    assert(Math.abs(Math.min(...zs)) < 0.01, `${species} floor ${Math.min(...zs)}`);
    assert(Math.abs(Math.max(...zs) / (P + CAST_TALLER) - 1) < 0.1, `${species} ${Math.max(...zs)}`);
  }
});

Deno.test("no frame of the cast is cut by its cell, in any direction", () => {
  const { w, h } = CAST_CELL;
  for (const who of CAST) {
    for (const a of castAnims(who)) {
      for (let f = 0; f < a.frames; f++) {
        const faces = a.draw(f);
        for (let r = 0; r < 8; r++) {
          const { data } = renderCell(faces, headingOf(r), CAST_CELL);
          const edge = (x: number, y: number) => data[(y * w + x) * 4 + 3] > 0;
          for (let x = 0; x < w; x++) assert(!edge(x, 0) && !edge(x, h - 1), `${a.label} ${f} ${r}`);
          for (let y = 0; y < h; y++) assert(!edge(0, y) && !edge(w - 1, y), `${a.label} ${f} ${r}`);
        }
      }
    }
  }
});

Deno.test("the walk's stride is the one of the figure", () => {
  for (const t of TRADES) assert(Math.abs(strideOf(TRADE_ANIMAL[t], tradeGestures(t).walk) - WALK.stride) < 0.01, t);
  assert(Math.abs(strideOf(MAYOR_ANIMAL, MAYOR_GESTURES.walk) - WALK.stride) < 0.01, "mayor");
});

Deno.test("the game's man_ labels name the voxel sheets", () => {
  assertEquals([castLabel("man_cook_f_walk"), castLabel("man_astronaut_chop"), castLabel("beast_deer_walk")], ["vox_cook_walk", "vox_astronaut_chop", "beast_deer_walk"]);
});

const every = (): [string, string, Gesture][] => [
  ...Object.entries(PLAYER_GESTURES).map(([n, g]): [string, string, Gesture] => [n, PLAYER, g]),
  ...TRADES.flatMap((t) => Object.entries(tradeGestures(t)).map(([n, g]): [string, string, Gesture] => [`${t} ${n}`, TRADE_ANIMAL[t], g])),
  ...Object.entries(MAYOR_GESTURES).map(([n, g]): [string, string, Gesture] => [`mayor ${n}`, MAYOR_ANIMAL, g]),
];

Deno.test("nothing goes under the ground, nor much through the body", () => {
  for (const [name, species, g] of every()) {
    for (let k = 0; k < (g.frames ?? 4); k++) {
      const low = Math.min(...castFaces(species, g, k).flatMap((q) => q.pts.map((p) => p[2])));
      assert(low > -1, `${name} ${k}: ${low}`);
      // the scholar's hand on his chin is meant
      for (const [pair, units] of clashes(species, g, k)) assert(units < (name === "scholar work" ? 3 : 1), `${name} ${k} ${pair} ${units}`);
    }
  }
});

Deno.test("the six frames go through the keys: the two contacts are exact", () => {
  const turn = (a: number) => ({ hip: { p: [0, a, 0], q: [Math.sin(a / 2), 0, 0, Math.cos(a / 2)] } }) as Pose;
  const keys = [0.6, 0.1, -0.6, -0.1].map(turn), six = resample(keys, 6);
  assertEquals(six.length, 6);
  for (const [k, key] of [[0, 0], [3, 2]]) {
    for (const [a, b] of [[six[k].hip.p, keys[key].hip.p], [six[k].hip.q, keys[key].hip.q]]) a.forEach((v, i) => assert(Math.abs(v - b[i]) < 1e-9, `${k}`));
  }
  // and the loop has no step: no frame jumps farther than a key does
  six.forEach((f, i) => assert(Math.abs(f.hip.p[1] - six[(i + 1) % 6].hip.p[1]) < 0.7));
});

Deno.test("the rims: white and wide for the player, dark, soft and thinner for the villagers", () => {
  assertEquals(playerRim(), { outline: "#ffffff", outlineWidth: 1 });
  assert(VILLAGER_RIM.width / 2 < 2);
  assertEquals(castAnims("astronaut")[0].rim, PLAYER_EDGE);
  assertEquals(castAnims("cook")[0].rim, VILLAGER_RIM);
  const { data } = renderCell(castAnims("cook")[0].draw(0), headingOf(3), CAST_CELL, false, VILLAGER_RIM);
  let rim = 0;
  for (let i = 0; i < data.length; i += 4) if (VILLAGER_RIM.color.every((c, k) => data[i + k] === c) && data[i + 3] === VILLAGER_RIM.alpha) rim++;
  assert(rim > 200, `${rim}`);
});
