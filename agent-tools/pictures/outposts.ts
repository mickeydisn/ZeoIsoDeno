/**
 * The picture of the outposts, every people small and large, headless, in the game's iso view, drawn from the tiles of
 * outpostScene; with a list of peoples, large, side by side:
 *   deno run -A --no-check --config deno.json agent-tools/pictures/outposts.ts [out.png] [seed] [people,people]
 */
import { subRng } from "../../libs/engine/asset/voxelEnv/params.ts";
import type { modelFaces } from "../../libs/engine/asset/voxelEnv/stylize.ts";
import { projectModel, renderMesh } from "../../libs/engine/asset/voxelEnv/render.ts";
import { groundAround } from "../../libs/engine/game/land/groundSets.ts";
import { COATS } from "../../libs/engine/game/land/terraform.ts";
import { lastStep, type Outpost, outpostLayout } from "../../libs/engine/generator/building/grow/outposts/outpostGraph.ts";
import type { VillagePeople } from "../../libs/engine/generator/building/grow/outposts/outpostConfig.ts";
import { facesMesh } from "../../libs/engine/generator/voxelBuilding/generate.ts";
import type { ColoredFace } from "../../libs/engine/generator/voxelBuilding/types.ts";
import { rock } from "../../libs/engine/generator/voxelBuilding/kits/homes/homesTools.ts";
import { pine } from "../../libs/engine/generator/voxelBuilding/kits/outposts/outposts.ts";
import { outpostOrigin, outpostPaint as paint, outpostScene } from "../../libs/engine/generator/voxelBuilding/places/outpostScene.ts";
import { encodePng } from "../../libs/engine/raster/png.ts";
import { Raster } from "../../libs/engine/raster/raster.ts";

type V = [number, number, number];
type Prims = Parameters<typeof modelFaces>[0];
const out = Deno.args[0] ?? "outposts.png", seed = Number(Deno.args[1] ?? 3);

/** The land outside the fence of the peoples that only scatter things: its two tones and what stands on it. */
const LANDS: Partial<Record<VillagePeople, { ground: string; patch: string; thing(x: number, y: number, back: boolean, i: number, rng: () => number): Prims }>> = {
  // bare mountain: crags behind, boulders, a few dark pines
  high_miners: {
    ground: "#c2a97e", patch: "#ae936a",
    thing(x, y, back, i, rng) {
      if (i % 11 === 1) return pine(x, y, back ? 0.6 + rng() * 0.25 : 0.3, rng);
      if (i % 3) return [];
      const s = back && i % 4 === 0 ? 2.4 + rng() : 0.7 + rng() * 0.6;
      return [rock(i % 2 ? "rough" : "roughB", x, y, 0.08 * s, 0.2 * s, 0.17 * s, (back ? 0.19 : 0.1) * s, rng, 0.35, 0)];
    },
  },
  // the shore: marram, driftwood, shells of salt
  coast_salters: {
    ground: "#d3c8a4", patch: "#5b93ad",
    thing(x, y, _back, i, rng) {
      if (i % 9 === 0) return [{ shape: "frustum", r0: 0.06, r1: 0.025, h: 0.3 + rng() * 0.3, sides: 6, role: "drift", pos: [x, y, 0], rot: [1.45, 0, rng() * 6] }];
      return i % 3 ? [] : Array.from({ length: 6 }, () => ({ shape: "frustum", r0: 0.016, r1: 0.004, h: 0.14 + rng() * 0.22, sides: 4, role: "marram", pos: [x + (rng() - 0.5) * 0.24, y + (rng() - 0.5) * 0.24, 0] }));
    },
  },
  // dunes, dry tufts, a few palms behind
  dune_nomads: {
    ground: "#e6c274", patch: "#d8ae60",
    thing(x, y, back, i, rng) {
      if (back && i % 29 === 1) {
        const h = 1 + rng() * 0.5, out: Prims = [{ shape: "frustum", r0: 0.08, r1: 0.05, h, sides: 7, role: "hide", pos: [x, y, 0] }];
        for (let k = 0; k < 7; k++) out.push({ shape: "frustum", r0: 0.07, r1: 0.004, h: 0.62, sides: 4, role: "palm", pos: [x, y, h], rot: [1.75, 0, (k * Math.PI * 2) / 7] });
        return out;
      }
      if (i % 23 === 0) return [rock("sandC", x, y, 0, 0.6, 0.32, 0.14, rng, 0.12, 1)];
      return i % 13 === 5 ? Array.from({ length: 5 }, () => ({ shape: "frustum", r0: 0.014, r1: 0.003, h: 0.1 + rng() * 0.14, sides: 4, role: "driftB", pos: [x + (rng() - 0.5) * 0.2, y + (rng() - 0.5) * 0.2, 0] })) : [];
    },
  },
};

// the foundry's land is the mountain's, blackened
LANDS.foundry_hills = { ...LANDS.high_miners!, ground: "#85817a", patch: "#706c66" };
LANDS.hidden_lab = LANDS.dune_nomads;
LANDS.ridge_shepherds = { ...LANDS.high_miners!, ground: "#97a864", patch: "#879957" };
LANDS.orchard_vale = { ...LANDS.ridge_shepherds, ground: "#86a84e", patch: "#769843" };
LANDS.harbour_canners = LANDS.coast_salters;
LANDS.wind_cape = { ...LANDS.coast_salters!, ground: "#9fb087" };

/** The land about the outpost: its marsh, wood, rock, shore or sand outside the fence. */
function land(o: Outpost<VillagePeople>, seed: number, size: number): ColoredFace[] {
  const rng = subRng(seed, `land ${o.people}`), reedy = o.people === "reed_fishers", faces: ColoredFace[] = [];
  const dist = (x: number, y: number) => Math.min(...o.ground.map(([a, b]) => Math.hypot(Math.max(0, a - x, x - a - 1), Math.max(0, b - y, y - b - 1))));
  const tone = (hex: string, k: number) => [1, 3, 5].map((i) => Math.min(1, (parseInt(hex.slice(i, i + 2), 16) / 255) * k)) as V;
  const other = LANDS[o.people];
  // the ground of the game, in the fence and round it
  const [ox, oy] = outpostOrigin(o), scene = outpostScene(o.people, seed, size).tiles;
  for (const [x, y, coat] of groundAround(o.people, seed, scene.map((t) => [t.x, t.y] as const))) {
    const a = x + ox, b = y + oy;
    faces.push({ pts: [[a, b, -0.03], [a + 1, b, -0.03], [a + 1, b + 1, -0.03], [a, b + 1, -0.03]], color: tone(COATS[coat - 1].color, 1) });
  }
  for (let i = 0; i < 1800; i++) {
    const x = -13 + rng() * 26, y = -3 + rng() * 24, d = dist(x, y);
    // nothing tall before the gate
    if (d < 0.35 || d > 1.3 || (y < 0 && Math.abs(x) < 2)) continue;
    if (other) {
      if (o.people === "coast_salters" && d > 0.6 && x + y * 0.4 < -1) continue;
      for (const f of paint(other.thing(x, y, dist(x - 1.5, y - 1.5) > 1.2, i, rng), rng)) faces.push(f);
    } else if (reedy) {
      const prims: Prims = [];
      for (let j = 0; j < 7; j++) { const px = x + (rng() - 0.5) * 0.25, py = y + (rng() - 0.5) * 0.25, h = 0.18 + rng() * 0.35; prims.push({ shape: "frustum", r0: 0.02, r1: 0.006, h, sides: 4, role: j % 2 ? "reedG" : "reedGB", pos: [px, py, 0] }); if (j === 0) prims.push({ shape: "frustum", r0: 0.028, r1: 0.026, h: 0.1, sides: 6, role: "logD", pos: [px, py, h] }); }
      for (const f of paint(prims, rng)) faces.push(f);
    } else if (i % 2) {
      // low on the sides of the camera
      const back = dist(x - 1.5, y - 1.5) > 1.2;
      for (const f of paint(i % 7 === 1 ? [rock("mossB", x, y, 0.08, 0.2, 0.16, 0.13, rng, 0.25, 1)] : pine(x, y, back ? 0.65 + rng() * 0.3 : 0.3 + rng() * 0.15, rng), rng)) faces.push(f);
    }
  }
  return faces;
}

function draw(people: VillagePeople, seed: number, size: number): Raster {
  const o = outpostLayout(people, seed, size), K = 1.1, [ox, oy] = outpostOrigin(o);
  // the tiles put back in the tiles of the layout, where the land is laid
  const scene = outpostScene(people, seed, size).tiles.flatMap((t) => t.faces.map((f) => ({ ...f, pts: f.pts.map(([x, y, z]): V => [x + t.x + ox + 0.5, y + t.y + oy + 0.5, z]) })));
  const faces = [...land(o, seed, size), ...scene].map((f) => ({ ...f, pts: f.pts.map((p) => [p[0] * K, p[1] * K, p[2] * K] as V) }));
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const f of faces) for (const p of f.pts) { const [x, y] = projectModel(p, 0); x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y); }
  return renderMesh(facesMesh(faces), { supersample: 2 }, { w: Math.ceil(x1 - x0) + 40, h: Math.ceil(y1 - y0) + 40, dx: 20 - x0, dy: 20 - y0 });
}

const PEOPLES: VillagePeople[] = ["forest_folk", "reed_fishers", "high_miners", "coast_salters", "dune_nomads", "foundry_hills", "relay_station", "hidden_lab",
  "ochre_folk", "river_camp", "ridge_shepherds", "orchard_vale", "harbour_canners", "wind_cape"];
const asked = Deno.args[2]?.split(",") as VillagePeople[] | undefined;
const rows = asked ? [asked.map((people) => draw(people, seed, lastStep(people)))] : PEOPLES.map((people) => [1, lastStep(people)].map((step) => draw(people, seed, step)));
const W = Math.max(...rows.map((r) => r.reduce((n, p) => n + p.width, 0))), heights = rows.map((r) => Math.max(...r.map((p) => p.height)));
const H = heights.reduce((a, b) => a + b, 0);
const sheet = new Raster(W, H);
for (let i = 0; i < W * H; i++) sheet.data.set([222, 214, 196, 255], i * 4);
let row = 0;
rows.forEach((pictures, r) => {
  let at = 0;
  for (const p of pictures) {
    const top = row + Math.floor((heights[r] - p.height) / 2);
    for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) {
      const s = (y * p.width + x) * 4, d = ((y + top) * W + at + x) * 4, a = p.data[s + 3] / 255;
      for (let c = 0; c < 3; c++) sheet.data[d + c] = Math.round(p.data[s + c] * a + sheet.data[d + c] * (1 - a));
    }
    at += p.width;
  }
  row += heights[r];
});
Deno.writeFileSync(out, await encodePng(sheet));
console.log(out, W, H);
