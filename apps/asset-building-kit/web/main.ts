/// <reference lib="dom" />
/** 2D Building Kits: the pictures of one layer of a building, piece by piece (wall, corner, door...). */
import { kit2dName } from "@iso-engine/generator/voxelBuilding/model/relations.ts";
import { checkKit2d, defaultKit2d } from "@iso-engine/generator/building/assemble/conf.ts";
import type { BuildingKit } from "@iso-engine/generator/building/assemble/types.ts";
import { byId } from "../../../libs/web/dom.ts";
import { kitSets, ROLE_NAMES, ROLE_OPTIONS } from "../../../libs/web/studio/kits.ts";
import { Studio } from "../../../libs/web/studio/studio.ts";
import { kitSection, madeSection, pieceSection, wornBy } from "./ui/settings.ts";
import { StageView } from "./ui/stage.ts";

const studio = new Studio<BuildingKit>("asset-building-kit");
const stage = new StageView(studio);
await studio.start({
  id: "asset-building-kit",
  title: "2D Building Kits",
  what: "The pictures of one layer of a building, piece by piece: made from a 3D kit, or 2D only.",
  domain: "asset-building-kit",
  noun: "2D kit",
  check: checkKit2d,
  files: (lib) => lib.parts.kits,
  blank: () => defaultKit2d(studio.current ? studio.conf.role : "house"),
  group: (_, k) => ROLE_NAMES[k.role],
  groups: Object.values(ROLE_NAMES),
  filters: [
    { id: "from", label: "Where it comes from", options: [{ value: "3d", label: "From 3D", title: "Drawn from a 3D kit" }, { value: "2d", label: "2D only", title: "Pictures chosen by hand; not in the 3D game" }], of: (_, k) => k.from ? "3d" : "2d" },
    { id: "role", label: "What the kit is for", options: ROLE_OPTIONS, of: (_, k) => k.role },
  ],
  label: (name, k) => k.from?.kit ?? name,
  // the other colours of a 3D kit are rows under its own
  under: (_, k) => k.from?.colors && k.from.kit,
  parts: (_, k) => {
    const solid = studio.lib.parts.kits3d[k.from?.kit ?? ""];
    return solid ? kitSets(solid).map((c) => ({ name: kit2dName(k.from!.kit, c.set || undefined), part: "", label: c.label, colors: c.colors })) : [];
  },
  badge: (_, k) => k.from
    ? { label: "2D + 3D", kind: "used", title: `Drawn from the 3D kit ${k.from.kit}${k.from.colors ? `, colours ${k.from.colors}` : ""}` }
    : { label: "2D only", kind: "unused", title: "Not drawn in 3D" },
  readOnly: (_, k) => k.from ? "It follows its 3D kit" : "",
  users: (name) => wornBy(studio, name),
  stage: (host) => stage.render(host),
  settings: () => studio.conf.from ? [madeSection(studio)] : [pieceSection(studio), kitSection(studio)],
}, byId("app"));
