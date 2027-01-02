/**
 * Writes the volumes of the trees, plants and rocks (libs/engine/asset/plantVolume.ts) from the models their sheets are
 * drawn from, for the shadows of the sun:  deno run -A iso-game/tools/plantVolumes.ts  (a few seconds; `deno task lights`
 * runs it too). To run again when one of them is drawn anew: until then its shadow is a plain round one.
 */
import { NATURE } from "@iso-engine/asset/isoLife/land/nature.ts";
import { solidsOf } from "@iso-engine/asset/isoLife/land/foliage.ts";
import { PLANTS } from "@iso-engine/asset/isoLife/land/plants.ts";
import { ROCKS } from "@iso-engine/asset/isoLife/land/rocks.ts";
import { type Poly, PX_LEVEL, PX_TILE } from "@iso-engine/asset/isoLife/solid.ts";
import { SEASONS_OF, SHAPES_OF, SPECIES, tree, treeLabel } from "@iso-engine/asset/isoLife/land/trees.ts";
import { zip } from "@iso-engine/asset/lightMask.ts";
import { type Volumes, VOLUMES_PATH, volumeOf } from "@iso-engine/asset/plantVolume.ts";
import { checkModel, checkSheet } from "@iso-engine/asset/voxelEnv/conf.ts";
import { generateModel } from "@iso-engine/asset/voxelEnv/generate.ts";
import type { EnvMesh, Vec3 } from "@iso-engine/asset/voxelEnv/types.ts";

const ROOT = new URL("../../", import.meta.url).pathname, CONF = `${ROOT}iso-config/asset-voxel-env`;
const json = (path: string) => JSON.parse(Deno.readTextFileSync(path));

const drawn = (faces: Poly[]) => volumeOf(faces.map((f) => f.pts.map((p): Vec3 => [p[0] / PX_TILE, p[1] / PX_TILE, p[2] / PX_LEVEL])));
function voxels({ positions: p, index }: EnvMesh) {
  const at = (i: number): Vec3 => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
  return volumeOf(Array.from({ length: index.length / 3 }, (_, t) => [0, 1, 2].map((k) => at(index[t * 3 + k]))));
}

const out: Volumes = {};
for (const s of SPECIES) for (const season of SEASONS_OF[s]) for (let k = 0; k < SHAPES_OF[s]; k++) out[treeLabel(s, k, season)] = drawn(tree(s, k, season));
for (const all of [ROCKS, NATURE]) for (const [label, draw] of Object.entries(all)) out[label] = drawn(draw());
for (const [label, draw] of Object.entries(PLANTS)) out[label] = drawn(solidsOf(draw()));
for (const { name } of Deno.readDirSync(`${CONF}/sheets`)) {
  for (const row of checkSheet(json(`${CONF}/sheets/${name}`)).conf.rows) {
    out[row.label] ??= voxels(generateModel(checkModel(json(`${CONF}/models/${row.model}.json`)).conf, row.seed, row.overrides));
  }
}
const bytes = await zip(new TextEncoder().encode(JSON.stringify(out)), new CompressionStream("gzip"));
await Deno.writeFile(`${ROOT}${VOLUMES_PATH}`, bytes);
console.log(`${Object.keys(out).length} trees, plants and rocks, ${Math.round(bytes.length / 1024)} KB on disk`);
