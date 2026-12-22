/// <reference lib="dom" />
/** Building Config: a graph + a kit for each layer + colours + growth steps = a building of the game. */
import { checkBuilding, defaultBuilding } from "@iso-engine/generator/building/assemble/conf.ts";
import { coverOf } from "@iso-engine/generator/building/assemble/assemble.ts";
import type { BuildingRecipe } from "@iso-engine/generator/building/assemble/types.ts";
import { byId } from "../../../libs/web/dom.ts";
import { Studio } from "../../../libs/web/studio/studio.ts";
import { growthSection, sizesSection } from "./ui/growth.ts";
import { layersSection } from "./ui/layers.ts";
import { gameSection, graphSection, moreSection } from "./ui/general.ts";
import { StageView } from "./ui/stage.ts";

const studio = new Studio<BuildingRecipe>("building-config");
const stage = new StageView(studio);
const PRESETS = "Presets of one layer";

await studio.start({
  id: "building-config",
  title: "Building Config",
  what: "Dress a graph with kits and colours, set how it grows: a building ready for the game.",
  domain: "building-config",
  noun: "building",
  check: checkBuilding,
  files: (lib) => lib.recipes,
  blank: () => defaultBuilding("default", structuredClone(studio.lib.parts.graphs.default?.phases ?? [])),
  group: (name, b) => name.startsWith("_") ? PRESETS : b.graph,
  badge: (_, b) => {
    const { full3d, layers, missing3d } = coverOf(b, studio.lib.parts);
    if (full3d) return { label: "3D", kind: "used", title: "Full 3D: every layer has a 3D kit" };
    if (!layers.length) return { label: "empty", kind: "unused", title: "No kit yet: nothing is drawn" };
    return missing3d.length === layers.length
      ? { label: "2D", kind: "unused", title: "2D only: no layer has a 3D kit" }
      : { label: `3D ${layers.length - missing3d.length}/${layers.length}`, kind: "partial", title: `Not full 3D: ${missing3d.join(", ")} has no 3D kit` };
  },
  users: (name) => Object.entries(studio.lib.recipes).filter(([, b]) => b.variantOf === name).map(([n]) => n),
  locked: "default",
  stage: (host) => stage.render(host),
  settings: () => [graphSection(studio), layersSection(studio), growthSection(studio), sizesSection(studio), gameSection(studio), moreSection(studio)],
}, byId("app"));
