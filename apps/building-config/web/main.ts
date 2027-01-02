/// <reference lib="dom" />
/** Building Config: the research quarters that grow by their action lists; the outposts and dungeons as plans. */
import { checkBuilding, defaultBuilding } from "@iso-engine/generator/building/assemble/conf.ts";
import type { BuildingRecipe } from "@iso-engine/generator/building/assemble/types.ts";
import { byId } from "../../../libs/web/dom.ts";
import { Studio } from "../../../libs/web/studio/studio.ts";
import { Builder } from "./ui/builder.ts";
import { loadUses } from "./ui/rules.ts";

const studio = new Studio<BuildingRecipe>("building-config");
const { uses, error } = await loadUses();
const builder = new Builder(studio, uses, error);

await studio.start({
  id: "building-config",
  title: "Building Config",
  what: "The buildings that grow: the order of their actions.",
  domain: "building-config",
  noun: "building",
  alwaysDraws: true,
  noFiles: true,
  check: checkBuilding,
  files: (lib) => lib.recipes,
  blank: () => defaultBuilding("default", structuredClone(studio.lib.parts.graphs.default?.phases ?? [])),
  // only the buildings of the game; all of them when its rules cannot be read
  only: (name) => builder.family(name) !== null && (!!error || uses.has(name)),
  label: (name) => uses.get(name)?.[0]?.name ?? name,
  group: (name) => builder.family(name)?.group ?? "Other",
  groups: ["Home", "Research", "Craft", "Store", "Farm", "Harvest", "Mine"],
  badge: (name) => {
    const f = builder.family(name);
    return { label: f ? `Age ${f.age}` : "", kind: "used", title: "Grows by its actions" };
  },
  users: (name) => Object.entries(studio.lib.recipes).filter(([, b]) => b.variantOf === name).map(([n]) => n),
  locked: "default",
  top: () => builder.places,
  stage: (host) => builder.stage(host),
  settings: () => builder.settings(),
}, byId("app"));
