/// <reference lib="dom" />
/** The links between a building of the rules and Voxel Building, both ways. */
import { modelsOfBuild } from "@iso-engine/game/eraLook.ts";
import { appHref, askServer } from "../../../../libs/web/appNav.ts";
import { h } from "../../../../libs/web/dom.ts";

/** "#<file>/<build id>" -> its parts, or null. */
export function ruleAddress(hash: string): { file: string; id: string } | null {
  const m = decodeURIComponent(hash).match(/^#([\w-]+)\/([\w-]+)$/);
  return m ? { file: m[1], id: m[2] } : null;
}

/** One link per 3D model this building can take (ages, variants). */
export function voxelLinks(build: { id: string; building: string }): HTMLElement {
  const links = modelsOfBuild(build).map((model) => {
    const href = () => appHref(`/asset-voxel-building/#${model}`);
    const a = h("a", { class: "btn", href: href(), target: "_blank", title: `Voir ${model} en 3D` }, `Voxel Building : ${model} ↗`);
    askServer().then(() => a.href = href());
    return a;
  });
  return h("div", { class: "btn-row", id: "voxelLinks" }, ...links);
}
