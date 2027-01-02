/**
 * Computes the pixel-art palette of the demonstrator from the game itself and writes it in
 * libs/engine/asset/pixelPalette.ts:  deno run -A iso-game/tools/pixelPalette.ts
 *
 * By family, so that large surfaces do not take everything: the ground and plants (the exact colours of the ground and
 * their ramps), their night versions (the multiply of mood.ts), then the buildings and people. K-means in OKLab, fixed
 * seed; 128 colours, and a few greens more for the grass.
 */
import { LANDS, type Rgb, TONES } from "@iso-engine/asset/isoLife/land/ground.ts";
import { decodePng } from "@iso-engine/raster/png.ts";
import { darkOf } from "@iso-game/render/scene/light/mood.ts";
import { PALETTE, paletteIndex, paletteTable, toOklab } from "@iso-engine/asset/pixelPalette.ts";
import { nightColour, type Tone } from "@iso-engine/asset/pixelNight.ts";

const ROOT = new URL("../../", import.meta.url).pathname;
const CONFIGS = `${ROOT}iso-config/asset-manager`;
const PICTURES = `${ROOT}img/asset-opti`;
/** Between the greens of the ground: the grass (effects/shaders/) would jump from one to the other. */
const GREENS = [0x51813a, 0x5c8a37, 0x85b74f, 0x8cbd53, 0x92c257];
const TOTAL = 128, GROUND = 38, NIGHT = 24, PER_SHEET = 500;

let seed = 20261227;
const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 0x100000000;

// ---------- the sheets ----------

/** A few sheets of each family and age: the core of a building and two of its other pieces; never all. */
function sheets(): { buildings: string[]; plants: string[] } {
  const all = [...Deno.readDirSync(CONFIGS)].map((f) => f.name.replace(/\.json$/, "")).sort();
  const buildings: string[] = [];
  for (const family of ["home", "research", "store", "craft"]) {
    for (let age = 1; age <= 6; age++) {
      const own = all.filter((n) => n.startsWith(`3d-${family}${age}_`) && !n.endsWith("sign"));
      const main = own.find((n) => /_(core|base)$/.test(n)) ?? own[0];
      const others = own.filter((n) => n !== main);
      for (const n of [main, others[Math.floor(others.length / 3)], others[Math.floor(others.length * 2 / 3)]]) if (n) buildings.push(n);
    }
  }
  buildings.push(...["builder", "carrier", "farmer", "cook"].map((n) => `life_vox_${n}`));
  const plants = ["NatureTree", "NatureFlower", "NatureRock", "VoxTree", "VoxFlower", "VoxRock"].filter((n) => all.includes(n));
  return { buildings: [...new Set(buildings)].slice(0, 70), plants };
}

/** Opaque px of a sheet, taken at random. */
async function samples(name: string): Promise<Rgb[]> {
  const { src } = JSON.parse(await Deno.readTextFile(`${CONFIGS}/${name}.json`));
  let picture;
  try {
    picture = await decodePng(await Deno.readFile(`${PICTURES}/${src}`));
  } catch (e) {
    console.warn("left out:", name, (e as Error).message);
    return [];
  }
  const out: Rgb[] = [], px = picture.data.length / 4;
  for (let i = 0; i < PER_SHEET * 20 && out.length < PER_SHEET; i++) {
    const k = Math.floor(random() * px) * 4;
    if (picture.data[k + 3] > 200) out.push([picture.data[k], picture.data[k + 1], picture.data[k + 2]]);
  }
  return out;
}

// ---------- k-means in OKLab ----------

const hex = ([r, g, b]: Rgb): number => (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
const dist = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** `count` colours for these px, besides those already `taken` (which stay as they are). Strong colours weigh more. */
function cluster(px: Rgb[], count: number, taken: number[], times?: number[]): number[] {
  const points = px.map((c) => toOklab(...c)), weight = points.map(([, a, b], i) => (1 + 8 * Math.hypot(a, b)) * (times?.[i] ?? 1));
  const fixed = taken.map((c) => toOklab(c >> 16, (c >> 8) & 255, c & 255));
  const near = points.map((p) => fixed.reduce((m, f) => Math.min(m, dist(p, f)), 1));
  const centres: number[][] = [];
  // k-means++: each new centre where the colours are the least well served
  for (let n = 0; n < count; n++) {
    let at = random() * near.reduce((s, d, i) => s + d * weight[i], 0), i = 0;
    while (i < points.length - 1 && (at -= near[i] * weight[i]) > 0) i++;
    centres.push([...points[i]]);
    points.forEach((p, k) => near[k] = Math.min(near[k], dist(p, points[i])));
  }
  const members = new Int32Array(points.length);
  for (let turn = 0; turn < 20; turn++) {
    const sums = centres.map(() => [0, 0, 0, 0, 0, 0, 0]);
    points.forEach((p, k) => {
      let best = -1, most = fixed.reduce((m, f) => Math.min(m, dist(p, f)), Infinity);
      for (let c = 0; c < count; c++) {
        const d = dist(p, centres[c]);
        if (d < most) most = d, best = c;
      }
      members[k] = best;
      if (best < 0) return;
      const s = sums[best], w = weight[k];
      for (let j = 0; j < 3; j++) s[j] += p[j] * w, s[3 + j] += px[k][j] * w;
      s[6] += w;
    });
    sums.forEach((s, c) => s[6] && (centres[c] = [s[0] / s[6], s[1] / s[6], s[2] / s[6]]));
    if (turn === 19) return sums.filter((s) => s[6]).map((s) => hex([s[3] / s[6], s[4] / s[6], s[5] / s[6]]));
  }
  return [];
}

// ---------- the colours of the night (argument "night": the day palette stays as it is) ----------

/** How often each light is met, and each step of it (0: no lamp): the rest of the map is in the weak tails. */
const MET: Record<Tone, number> = { lamp: 3, fire: 3, cold: 3, pink: 1.5, green: 1.5, blue: 1.5, red: .2, yellow: .2, teal: .2, violet: .2 };
const SEEN = [8, 5, 4, 3, 3, 2, 2, 1.5, 1, .4, .2, .2, .3];

/** The least green of a lawn at night. */
const DARKEST = 0x1f;

async function nightSet(): Promise<void> {
  const { buildings, plants } = sheets(), table = paletteTable();
  const often = new Map<number, number>(PALETTE.map((c) => [c, 20]));
  const meet = (c: Rgb, times: number) => {
    const k = paletteIndex(...c) * 4, to = table[k] << 16 | table[k + 1] << 8 | table[k + 2];
    often.set(to, (often.get(to) ?? 20) + times);
  };
  for (const c of (await Promise.all([...buildings, ...plants].map(samples))).flat()) meet(c, 1);
  // the ground covers more of a picture than what stands on it
  for (const land of ["grass", "dirt", "stone", "sand"] as const) TONES[land].forEach((c) => meet(c, 1500));
  const points = new Map<number, number>();
  for (const [c, times] of often) {
    for (const tone of Object.keys(MET) as Tone[]) {
      SEEN.forEach((seen, s) => {
        for (const [night, part] of [[1, 1], [.5, .2]]) {
          const to = hex(nightColour(c, tone, s, night, undefined, 12));
          points.set(to, (points.get(to) ?? 0) + times * seen * part * MET[tone]);
        }
      });
    }
  }
  // the lawns and the trees without a lamp keep a colour each, or the dark of a night is one flat green
  const lawns = [...new Set(PALETTE.filter((c) => (c >> 8 & 255) > (c >> 16) * 1.15 && (c >> 8 & 255) > (c & 255) * 1.5).map((c) => {
    const [r, g, b] = nightColour(c, "lamp", 0, 1);
    return hex([r, Math.max(g, DARKEST), b]);
  }))];
  const rest = cluster([...points.keys()].map((c): Rgb => [c >> 16, (c >> 8) & 255, c & 255]), Math.round(PALETTE.length * 1.3) - lawns.length, [...PALETTE, ...lawns], [...points.values()]);
  // none of the others darker than the darkest lawn: the lawns would fall on it, nearly black
  const set = [...lawns, ...rest.filter((c) => (c >> 8 & 255) >= DARKEST || (c >> 8 & 255) <= (c >> 16))];
  const lines: string[] = [];
  for (let i = 0; i < set.length; i += 12) lines.push("  " + set.slice(i, i + 12).map((c) => "0x" + c.toString(16).padStart(6, "0")).join(", ") + ",");
  await Deno.writeTextFile(`${ROOT}libs/engine/asset/pixelNightColours.ts`, `/** What the night shows besides the day palette: written by iso-game/tools/pixelPalette.ts (argument "night"). */\nexport const NIGHT_COLOURS: readonly number[] = [\n${lines.join("\n")}\n];\n`);
  console.log(`${set.length} night colours from ${points.size} lit ones`);
}
if (Deno.args[0] === "night") {
  await nightSet();
  Deno.exit(0);
}

// ---------- the palette ----------

const shade = (c: Rgb, light: number): Rgb => [c[0] * light | 0, c[1] * light | 0, c[2] * light | 0];
const dark = darkOf(1);
/** As at night: multiplied by the dark of mood.ts, fully or half way (dusk, the edge of a lamp). */
const atNight = (c: Rgb, part = 1): Rgb => c.map((v, i) => Math.round(v * (255 + (dark[i] - 255) * part) / 255)) as Rgb;

const { buildings, plants } = sheets();
const built = (await Promise.all(buildings.map(samples))).flat();
const green = (await Promise.all(plants.map(samples))).flat();

const colours: number[] = [];
const add = (list: number[]) => list.forEach((c) => colours.includes(c) || colours.push(c));
// the ground exactly: tops, tufts and sides (cartoonGround.ts)
for (const land of LANDS) if (land !== "snow") add(TONES[land].map(hex));
add(TONES.water.slice(0, 2).map(hex));
for (const land of ["grass", "dirt"] as const) add([0.96, 0.92, 0.84, 0.72].map((l) => hex(shade(TONES[land][0], l))));
add([hex(TONES.snow[0]), 0xcc8438, 0xfff4a8, 0xf29ac0]);
add(cluster(green, GROUND - colours.length, colours));
const day = colours.length;
const ground = [TONES.grass[0], TONES.grass[1], TONES.dirt[0], TONES.sand[0], TONES.stone[0], shade(TONES.grass[0], 0.92)];
add(ground.map((c) => hex(atNight(c))));
const everything = [...built, ...green].filter(() => random() < 0.5);
add(cluster(everything.map((c) => atNight(c, random() < 0.7 ? 1 : 0.5)), day + NIGHT - colours.length, colours));
add(cluster(built, TOTAL - colours.length, colours));
add(GREENS);

const sorted = colours.toSorted((a, b) => {
  const [l1] = toOklab(a >> 16, (a >> 8) & 255, a & 255), [l2] = toOklab(b >> 16, (b >> 8) & 255, b & 255);
  return l1 - l2;
});
const lines: string[] = [];
for (let i = 0; i < sorted.length; i += 12) lines.push("  " + sorted.slice(i, i + 12).map((c) => "0x" + c.toString(16).padStart(6, "0")).join(", ") + ",");
const file = `${ROOT}libs/engine/asset/pixelPalette.ts`, source = await Deno.readTextFile(file);
await Deno.writeTextFile(file, source.replace(/export const PALETTE: readonly number\[\] = \[[\s\S]*?\];\n/, `export const PALETTE: readonly number[] = [\n${lines.join("\n")}\n];\n`));
console.log(`${sorted.length} colours from ${buildings.length + plants.length} sheets`);
