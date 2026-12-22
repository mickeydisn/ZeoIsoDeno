/// <reference lib="dom" />
/** 2D Building Kits: the pictures of one layer of a building, piece by piece (wall, corner, door...). */
import { checkKit2d, defaultKit2d } from "@iso-engine/generator/building/assemble/conf.ts";
import type { BuildingKit, KitRole } from "@iso-engine/generator/building/assemble/types.ts";
import { byId, h } from "../../../libs/web/dom.ts";
import { button } from "../../../libs/web/studio/controls.ts";
import { Studio } from "../../../libs/web/studio/studio.ts";
import { kitSection, pieceSection } from "./ui/settings.ts";
import { StageView } from "./ui/stage.ts";

const studio = new Studio<BuildingKit>("asset-building-kit");
const stage = new StageView(studio);
const GROUPS: Record<KitRole, string> = { house: "Houses", hut: "Huts", fence: "Fences", corridor: "Corridors", yard: "Yards" };

/** The 3D kits with no 2D kit yet, one button each. */
function waiting(): HTMLElement | null {
  const { kits, kits3d } = studio.lib.parts;
  const done = new Set(Object.values(kits).map((k) => k.from?.kit));
  const names = Object.keys(kits3d).filter((n) => !done.has(n)).sort();
  if (!names.length) return null;
  return h("details", { class: "folder disclose kit-more" }, h("summary", null, "3D only", h("span", { class: "count" }, names.length)),
    h("p", { class: "help" }, "3D kits with no pictures yet: Make 2D draws them for the 2D game."),
    h("div", { class: "st-table" }, ...names.map((n) =>
      h("div", { class: "st-line" }, h("span", { class: "name", title: n }, n), h("span"),
        button("Make 2D", () => studio.run(async () => {
          studio.say(`Drawing ${n} in 2D…`);
          const made = await studio.makeKit2d(n, "own");
          studio.open(made);
          studio.say(`${made} made from ${n}.`);
        }))))));
}

await studio.start({
  id: "asset-building-kit",
  title: "2D Building Kits",
  what: "The pictures of one layer of a building: walls, corners, doors… drawn by hand or made from a 3D kit.",
  domain: "asset-building-kit",
  noun: "2D kit",
  check: checkKit2d,
  files: (lib) => lib.parts.kits,
  blank: () => defaultKit2d(studio.current ? studio.conf.role : "house"),
  group: (_, k) => GROUPS[k.role],
  groups: Object.values(GROUPS),
  badge: (_, k) => k.from
    ? { label: "2D + 3D", kind: "used", title: `Also exists in 3D: ${k.from.kit}${k.from.colors ? `, ${k.from.colors}` : ""}` }
    : { label: "2D only", kind: "unused", title: "This kit has no 3D version" },
  users: (name) => Object.entries(studio.lib.recipes).filter(([, b]) => Object.values(b.layers).some((l) => l.kit === name)).map(([n]) => n),
  stage: (host) => stage.render(host),
  settings: () => [pieceSection(studio), kitSection(studio)],
  aside: waiting,
}, byId("app"));
