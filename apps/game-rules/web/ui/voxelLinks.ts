/// <reference lib="dom" />
/** The links between a building of the rules and Voxel Building, both ways. */
import { modelsOfBuild } from "@iso-engine/game/sites/eraLook.ts";
import { appHref, askServer } from "../../../../libs/web/appNav.ts";
import { h } from "../../../../libs/web/dom.ts";

/**
 * The address of a row -> its parts, or null. "#<file>/<section>/<key>" (the key: the id, or "sheet/label" for a
 * harvest rule), and the short "#<file>/<build id>" for a building.
 */
export function ruleAddress(hash: string): { file: string; section: string; id: string } | null {
  let text: string;
  try {
    text = decodeURIComponent(hash);
  } catch {
    return null;
  }
  const m = text.match(/^#([\w-]+)\/(?:(\w+)\/(.+)|([\w-]+))$/);
  if (!m) return null;
  return m[4] ? { file: m[1], section: "builds", id: m[4] } : { file: m[1], section: m[2], id: m[3] };
}

/** One link per 3D model this building can take (ages, variants). */
export function voxelLinks(build: { id: string; building: string }): HTMLElement {
  const links = modelsOfBuild(build).map((model) => {
    const href = () => appHref(`/asset-voxel-building/#${model}`);
    const a = h("a", { class: "btn", href: href(), target: "_blank", title: `See ${model} in 3D` }, `Voxel Building : ${model} ↗`);
    askServer().then(() => a.href = href());
    return a;
  });
  return h("div", { class: "btn-row", id: "voxelLinks" }, ...links);
}
