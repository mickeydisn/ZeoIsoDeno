/// <reference lib="dom" />
/** 3D Building Kits: the shape of one layer of a building, in one or several sets of colours, and its 2D version. */
import { checkKit, defaultKit } from "@iso-engine/generator/voxelBuilding/conf.ts";
import type { KitConf } from "@iso-engine/generator/voxelBuilding/types.ts";
import { kitRole } from "@iso-engine/generator/building/assemble/kit2d.ts";
import { colorSets, kit2dName } from "@iso-engine/generator/voxelBuilding/model/relations.ts";
import { byId } from "../../../libs/web/dom.ts";
import { kitSets, ROLE_NAMES, ROLE_OPTIONS } from "../../../libs/web/studio/kits.ts";
import { Studio } from "../../../libs/web/studio/studio.ts";
import { colorsSection } from "./ui/colors.ts";
import { flatSection, kitSection } from "./ui/kit.ts";
import { shapeSections } from "./ui/shape.ts";
import { StageView } from "./ui/stage.ts";

const studio = new Studio<KitConf>("asset-voxel-building-kit");
const stage = new StageView(studio);
const users = (name: string) => Object.entries(studio.lib.recipes).filter(([, b]) => Object.values(b.layers).some((l) => l.kit3d?.kit === name)).map(([n]) => n);

await studio.start({
  id: "asset-voxel-building-kit",
  title: "3D Building Kits",
  what: "The shape of one layer of a building: walls and roof, a fence, a yard. One shape, as many colours as you like.",
  domain: "asset-voxel-building-kit",
  noun: "3D kit",
  check: checkKit,
  files: (lib) => lib.parts.kits3d,
  blank: () => defaultKit(studio.current ? studio.conf.archetype : "house"),
  group: (_, k) => ROLE_NAMES[kitRole(k)],
  groups: Object.values(ROLE_NAMES),
  filters: [{ id: "role", label: "What the kit is for", options: ROLE_OPTIONS, of: (_, k) => kitRole(k) }],
  parts: (_, k) => kitSets(k).map((c) => ({ part: c.set, label: c.label, colors: c.colors })),
  badge: (name, k) => {
    const missing = colorSets(k).filter((c) => !studio.lib.parts.kits[kit2dName(name, c)]);
    return missing.length
      ? { label: "save it", kind: "partial", title: `Not drawn in 2D yet: ${missing.join(", ")}. Saving the kit draws it` }
      : { label: "3D + 2D", kind: "used", title: "Its 2D version is drawn, in each of its colours" };
  },
  written: (name) => studio.syncKit2d(name),
  users,
  stage: (host) => stage.render(host),
  settings: () => [colorsSection(studio), ...shapeSections(studio), flatSection(studio), kitSection(studio, users(studio.current))],
}, byId("app"));
