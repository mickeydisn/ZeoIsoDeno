/// <reference lib="dom" />
/** 3D Building Kits: the shape of one layer of a building, in one or several sets of colours, and its 2D version. */
import { checkKit, defaultKit } from "@iso-engine/asset/voxelBuilding/conf.ts";
import type { KitConf } from "@iso-engine/asset/voxelBuilding/types.ts";
import { kitRole } from "@iso-engine/generator/building/assemble/kit2d.ts";
import type { KitRole } from "@iso-engine/generator/building/assemble/types.ts";
import { byId } from "../../../libs/web/dom.ts";
import { Studio } from "../../../libs/web/studio/studio.ts";
import { colorsSection } from "./ui/colors.ts";
import { flatSection, kitSection } from "./ui/kit.ts";
import { shapeSections } from "./ui/shape.ts";
import { StageView } from "./ui/stage.ts";

const studio = new Studio<KitConf>("asset-voxel-building-kit");
const stage = new StageView(studio);
const GROUPS: Record<KitRole, string> = { house: "Houses", hut: "Huts", fence: "Fences", corridor: "Corridors", yard: "Yards" };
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
  group: (_, k) => GROUPS[kitRole(k)],
  groups: Object.values(GROUPS),
  badge: (name) => {
    const flat = Object.entries(studio.lib.parts.kits).filter(([, k]) => k.from?.kit === name).map(([n]) => n);
    return flat.length
      ? { label: "3D + 2D", kind: "used", title: `Its 2D kits: ${flat.join(", ")}` }
      : { label: "3D only", kind: "partial", title: "No 2D kit yet: the 2D game cannot draw it" };
  },
  users: (name) => [...users(name), ...Object.entries(studio.lib.parts.kits).filter(([, k]) => k.from?.kit === name).map(([n]) => `2D kit ${n}`)],
  stage: (host) => stage.render(host),
  settings: () => [colorsSection(studio), ...shapeSections(studio), flatSection(studio), kitSection(studio, users(studio.current))],
}, byId("app"));
