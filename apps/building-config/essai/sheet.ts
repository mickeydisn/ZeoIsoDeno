/// <reference lib="dom" />
/** The page of `looks.ts`: the looks of one layout (`?looks=a,b,c,d`) side by side in 3D. */
import { assembleLook } from "@iso-engine/generator/building/assemble/assemble.ts";
import { type BuildingFiles, readLibrary } from "@iso-engine/generator/building/assemble/library.ts";
import { buildingSizes } from "@iso-engine/generator/building/assets/model.ts";
import type { ModelConf } from "@iso-engine/asset/voxelEnv/types.ts";
import { BuildingView3d } from "../../../libs/3d/buildingView.ts";

const { files, envModels } = await (await fetch("/data.json")).json() as { files: BuildingFiles; envModels: Record<string, ModelConf> };
const lib = readLibrary(files);
const problems: string[] = [];
for (const name of new URLSearchParams(location.search).get("looks")!.split(",")) {
  const box = document.body.appendChild(document.createElement("figure"));
  box.appendChild(document.createElement("figcaption")).textContent = name;
  const view = new BuildingView3d();
  box.appendChild(view.el);
  const solid = assembleLook(name, lib.recipes[name], lib.parts);
  const sizes = buildingSizes(lib.configs[name]);
  const size = sizes[Math.floor(sizes.length / 2)];
  const error = solid.problems[0] ?? view.show(solid.look, lib.configs[name], lib.parts.kits3d, { seed: 1, grow: size.grow, envModels, key: name });
  if (error) problems.push(`${name}: ${error}`);
}
(globalThis as unknown as { __problems: string[] }).__problems = problems;
