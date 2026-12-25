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
import { SaveList } from "./ui/saves.ts";
import { StageView } from "./ui/stage.ts";

const studio = new Studio<BuildingRecipe>("building-config");
const saves = new SaveList(studio, (b) => (stage.showStanding(), studio.open(b.config)));
const stage = new StageView(studio, saves);

/** The games that can draw a building; "": nothing to draw. */
function drawnIn(b: BuildingRecipe): "both" | "2d" | "3d" | "part" | "" {
  const { layers, full3d } = coverOf(b, studio.lib.parts);
  if (!layers.length) return "";
  if (full3d) return layers.some((l) => l.in2d) ? "both" : "3d";
  return layers.some((l) => l.in3d) ? "part" : "2d";
}

await studio.start({
  id: "building-config",
  title: "Building Config",
  what: "Dress a graph with kits and colours, set how it grows: a building ready for the game.",
  domain: "building-config",
  noun: "building",
  check: checkBuilding,
  files: (lib) => lib.recipes,
  blank: () => defaultBuilding("default", structuredClone(studio.lib.parts.graphs.default?.phases ?? [])),
  top: () => saves.el,
  only: (name) => saves.only(name),
  group: (name, b) => saves.group(name, b),
  groups: ["Iso game 2", "Iso game only"],
  filters: [{
    id: "draws",
    label: "Where it can be drawn",
    options: [
      { value: "both", label: "2D + 3D", title: "Every layer is drawn in both games" },
      { value: "2d", label: "2D only", title: "No layer is in the 3D game" },
      { value: "3d", label: "3D only", title: "No layer is in the 2D game" },
      { value: "part", label: "Partly 3D", title: "Some layers are missing in the 3D game" },
    ],
    of: (_, b) => drawnIn(b),
  }],
  badge: (_, b) => {
    const { missing3d } = coverOf(b, studio.lib.parts);
    return ({
      both: { label: "2D + 3D", kind: "used", title: "Every layer is drawn in both games" },
      "2d": { label: "2D only", kind: "unused", title: "2D only: no layer wears a 3D kit" },
      "3d": { label: "3D only", kind: "partial", title: "3D only: nothing is drawn in 2D" },
      part: { label: "partly 3D", kind: "partial", title: `Not full 3D: ${missing3d.join(", ")} wears a 2D only kit` },
      "": { label: "empty", kind: "unused", title: "No kit yet: nothing is drawn" },
    } as const)[drawnIn(b)];
  },
  users: (name) => Object.entries(studio.lib.recipes).filter(([, b]) => b.variantOf === name).map(([n]) => n),
  locked: "default",
  stage: (host) => stage.render(host),
  settings: () => [saves.useSection(), graphSection(studio), layersSection(studio), growthSection(studio), sizesSection(studio), gameSection(studio), moreSection(studio)],
}, byId("app"));
await saves.load();
