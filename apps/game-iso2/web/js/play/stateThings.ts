/**
 * The state of a game as things of the draw list: buildings and their sites, paths, signs, what is left of the cut
 * plants. Pure: read again now and then, the list sends the changes only.
 */
import { tileKey } from "../../../../../libs/engine/game/graph.ts";
import type { BuildDef, GameState, Placed, Rules } from "../../../../../libs/engine/game/types.ts";
import { regrowPicture } from "../../../../../libs/engine/asset/isoLife/nature.ts";
import { modelOf } from "../../../../../libs/engine/generator/voxelBuilding/placeable/buildingModel.ts";
import { PLACEABLES } from "../../../../../libs/engine/generator/voxelBuilding/placeable/placeableData.ts";
import { JOIN, type SceneGround, type SceneMark, type ScenePart, type SceneSprite, type SceneThing } from "../../../../../iso-game/protocol/scene.ts";
import { harvestRuleFor } from "../../../../../libs/engine/game/rules.ts";
import { regrowOf } from "../../../../../libs/engine/game/nourriture.ts";
import { boxOf, turnDir } from "./marks.ts";

/** The pictures of a site: 5 steps of its progress, for a side of 1 to 3 tiles. */
const SITE_STEPS = 4, SITE_SIDE = 3;

/** The model drawn for a building (a wreck has a drawing of its own name), or null. */
export function modelShown(p: Placed, def: BuildDef): string | null {
  return def.salvage && PLACEABLES.some((q) => q.id === def.id) ? def.id : modelOf(def, p.id, p.age ?? def.age);
}

/** How full it is, in quarters: 0 to 4. */
const quarters = (p: Placed, def: BuildDef): number =>
  def.role === "depot" || def.workshop ? Math.min(4, Math.round(4 * p.store.reduce((n, x) => n + x.n, 0) / Math.max(1, def.capacity ?? def.workshop?.outCap ?? 20))) : 0;

export function buildingThing(p: Placed, def: BuildDef, animated = false): SceneSprite | null {
  const model = modelShown(p, def);
  if (!model) return null;
  const { x, y, w, h } = boxOf(p.cells), base = { kind: "sprite" as const, id: `bld-${p.id}`, x, y, w, h, clear: true };
  if (!p.built && !def.salvage) {
    const side = Math.max(1, Math.min(SITE_SIDE, Math.max(w, h)));
    return { ...base, label: `site_${side}_${Math.min(SITE_STEPS, Math.floor(p.progress * (SITE_STEPS + 1)))}`, dir: "NE" };
  }
  const fill = quarters(p, def), over: ScenePart[] = [{ label: `lit_${model}`, dx: 0, dy: 0, glow: true }];
  if (fill) over.unshift({ label: `fill_${model}_${fill}`, dx: 0, dy: 0 });
  return { ...base, label: `${animated ? "base" : "bld"}_${model}`, dir: turnDir(p.r, w, h), over };
}

/** The bar over a site, while it is being made. */
function siteBar(p: Placed): SceneMark[] {
  if (p.built || p.progress <= 0) return [];
  return [{ kind: "mark", id: `bar-${p.id}`, shape: "bar", ...boxOf(p.cells), up: 58, value: p.progress, color: "#ffc94a" }];
}

/** The flames of a fire that burns. */
const flames = (p: Placed, def: BuildDef): SceneThing[] =>
  p.built && def.role === "fire" ? [{ kind: "sprite", id: `fire-${p.id}`, label: "fx_fire", ...boxOf(p.cells), dir: "NE", fps: 8 }] : [];

export function buildingThings(s: GameState, rules: Rules): SceneThing[] {
  const defs = new Map(rules.builds.map((b) => [b.id, b]));
  return s.placed.flatMap((p): SceneThing[] => {
    const def = defs.get(p.build), thing = def && buildingThing(p, def);
    return thing ? [thing, ...flames(p, def), ...(def.salvage ? [] : siteBar(p))] : [];
  });
}

const AROUND = [[1, 0, JOIN.NE], [0, 1, JOIN.NW], [-1, 0, JOIN.SW], [0, -1, JOIN.SE]] as const;

/** The paths: each piece goes on into its neighbours, and the end of a path into the building it reaches. */
export function pathThings(s: GameState): SceneGround[] {
  const built = new Set(s.placed.flatMap((p) => p.cells.map((c) => tileKey(c.x, c.y))));
  return Object.entries(s.paths).flatMap(([key, kind]): SceneGround[] => {
    if ((kind as string) === "belt" || (kind as string) === "strap") return []; // the belts have their own drawing
    const [x, y] = key.split(",").map(Number);
    let joins = 0, doors = 0, n = 0;
    for (const [dx, dy, bit] of AROUND) {
      const near = tileKey(x + dx, y + dy);
      if (near in s.paths) joins |= bit, n++;
      else if (built.has(near)) doors |= bit;
    }
    if (n <= 1) joins |= doors;
    return [{ kind: "ground", id: `path-${key}`, x, y, look: kind === "rail" || kind === "erail" ? "rail" : "road", joins, label: `path_${kind}_${joins}`, dir: "NE" }];
  });
}

/** What is left where a plant was taken, within `reach` tiles of a point: a stump, then a young tree. */
export function leftThings(s: GameState, rules: Rules, at: { x: number; y: number }, reach: number, plant: (x: number, y: number) => { sheet: string; label: string } | null): SceneSprite[] {
  const covered = new Set([...Object.keys(s.paths), ...s.placed.flatMap((p) => p.cells.map((c) => tileKey(c.x, c.y)))]);
  return Object.entries(s.harvested).flatMap(([key, back]): SceneSprite[] => {
    const [x, y] = key.split(",").map(Number);
    if (Math.abs(x - at.x) > reach || Math.abs(y - at.y) > reach || covered.has(key)) return [];
    const p = plant(x, y), rule = p && harvestRuleFor(rules, p.sheet, p.label);
    if (!p || !rule || p.sheet === "Faune" || p.label.startsWith("vox_ore_")) return [];
    const wait = regrowOf(s, rule, key), share = back === null || !wait ? 0 : Math.max(0, Math.min(0.99, 1 - (back - s.time) / wait));
    const label = regrowPicture(p.sheet, p.label, share);
    return label ? [{ kind: "sprite", id: `left-${key}`, label, x, y, w: 1, h: 1, dir: "NE" }] : [];
  });
}
