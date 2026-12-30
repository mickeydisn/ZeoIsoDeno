/** The plants and rocks around the content, one thing each, gathered in small slices so the page stays alive. */
import { plantName } from "../../../../libs/web/gameUi/messages/names.ts";
import { ruleLink, assetHref } from "./links.ts";
import { itemKind } from "./itemKinds.ts";
import type { Config } from "./config.ts";
import type { Bounds, Entity } from "./model.ts";
import type { Plant, Terrain } from "./terrain.ts";

/** Tiles looked at, at most, around the middle of the content. */
export const MOST_TILES = 600_000;

export function plantArea(b: Bounds): Bounds {
  const w = b.x1 - b.x0, h = b.y1 - b.y0, k = Math.min(1, Math.sqrt(MOST_TILES / (w * h)));
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  return { x0: Math.floor(cx - w * k / 2), y0: Math.floor(cy - h * k / 2), x1: Math.ceil(cx + w * k / 2), y1: Math.ceil(cy + h * k / 2) };
}

/** The harvest rule of a plant: its label, or one with a `*` that starts it. */
function ruleOf(config: Config, p: Plant): string {
  const rule = config.rules.harvest.find((h) => h.sheet === p.sheet && !!h.label && (h.label === p.label || h.label.endsWith("*") && p.label.startsWith(h.label.slice(0, -1))));
  return rule ? `${rule.sheet}/${rule.label}` : "";
}

export function plantEntity(config: Config, p: Plant, x: number, y: number): Entity {
  // no sheet: an item of Iso game, named by its family
  const name = p.sheet ? plantName(config.rules, p.sheet, p.label) : itemKind(p.label).name;
  const color = p.sheet ? (p.label.startsWith("vox_ore_") ? "#d9784a" : p.sheet === "VoxRock" ? "#b9bec6" : "#4f8a34") : itemKind(p.label).color;
  const asset = assetHref(config.sheets, p.label);
  return {
    id: `plant:${x},${y}`,
    layer: "plants",
    type: name,
    typeName: name,
    name,
    x,
    y,
    w: 1,
    h: 1,
    color,
    facts: [["Position", `${x}, ${y}`], ["Model", p.label]],
    links: p.sheet ? ruleLink(config.files, "harvest", ruleOf(config, p), "Definition in Game Rules") : asset ? [{ label: "Asset", href: asset }] : [],
  };
}

export async function gatherPlants(config: Config, terrain: Terrain, bounds: Bounds, stale: () => boolean): Promise<Entity[]> {
  const a = plantArea(bounds), out: Entity[] = [];
  let since = performance.now();
  for (let y = a.y0; y < a.y1; y++) {
    for (let x = a.x0; x < a.x1; x++) {
      const p = terrain.plantAt(x, y);
      if (p) out.push(plantEntity(config, p, x, y));
    }
    if (performance.now() - since > 12) {
      await new Promise((r) => setTimeout(r, 0));
      if (stale()) return [];
      since = performance.now();
    }
  }
  return out;
}
