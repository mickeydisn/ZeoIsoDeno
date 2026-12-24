/**
 * The state of a game as things of the draw list: buildings and their sites, paths, signs, what is left of the cut
 * plants. Pure: read again now and then, the list sends the changes only.
 */
import { tileKey } from "../../../../../libs/engine/game/graph.ts";
import type { BuildDef, GameState, Placed, Rules } from "../../../../../libs/engine/game/types.ts";
import { regrowPicture } from "../../../../../libs/engine/asset/isoLife/nature.ts";
import { modelOf } from "../../../../../libs/engine/generator/voxelBuilding/placeable/buildingModel.ts";
import { PLACEABLES } from "../../../../../libs/engine/generator/voxelBuilding/placeable/placeableData.ts";
import { STAGED_MODELS } from "../../../../../libs/engine/generator/voxelBuilding/placeable/isoViaduct.ts";
import type { SceneMark, ScenePart, SceneSprite, SceneThing } from "../../../../../iso-game/protocol/scene.ts";
import { harvestRuleFor } from "../../../../../libs/engine/game/rules.ts";
import { regrowOf } from "../../../../../libs/engine/game/nourriture.ts";
import { launchMissing } from "../../../../../libs/engine/game/ending.ts";
import { ROCKET } from "../../../../../libs/engine/generator/voxelBuilding/placeable/drawnApart.ts";
import { levelOf } from "../../../../../libs/engine/game/levels.ts";
import { movingOf } from "../../../../../libs/engine/generator/voxelBuilding/kits/hameau.ts";
import { viaductThings } from "./viaductThings.ts";
import { boxOf, turnDir } from "./marks.ts";
import { cutHomes } from "../../../../../libs/web/gameUi/cutHomes.ts";

/** The pictures of a site: 5 steps of its progress, for a side of 1 to 3 tiles. */
const SITE_STEPS = 4, SITE_SIDE = 3;

/** The model drawn for a building (a wreck has a drawing of its own name), or null. */
export function modelShown(p: Placed, def: BuildDef): string | null {
  return def.salvage && PLACEABLES.some((q) => q.id === def.id) ? def.id : modelOf(def, p.id, p.age ?? def.age);
}

/** How full it is, in quarters: 0 to 4. */
const quarters = (p: Placed, def: BuildDef): number =>
  def.role === "depot" || def.workshop ? Math.min(4, Math.round(4 * p.store.reduce((n, x) => n + x.n, 0) / Math.max(1, def.capacity ?? def.workshop?.outCap ?? 20))) : 0;

/** The pictures a second of a model's parts at work: 4 pictures for a quarter turn, or for a whole swing. */
const paces = new Map<string, number>();
function paceOf(model: string): number {
  let v = paces.get(model);
  if (v === undefined) {
    const part = movingOf(model, 0)?.parts.find((q) => !q.lamp);
    v = part ? Math.round(Math.min(12, part.speed * (part.swing ? 4 / (2 * Math.PI) : 8 / Math.PI)) * 10) / 10 : 0;
    paces.set(model, v);
  }
  return v;
}

/** `busy`: it is at work, its parts move. */
export function buildingThing(p: Placed, def: BuildDef, busy = false): SceneSprite | null {
  const model = modelShown(p, def);
  if (!model) return null;
  const { x, y, w, h } = boxOf(p.cells), base = { kind: "sprite" as const, id: `bld-${p.id}`, x, y, w, h, clear: true };
  // a monument with its own pictures: what its paid stages are building
  if (!p.built && def.stages && STAGED_MODELS.includes(model)) return { ...base, label: `stage_${model}_${Math.max(1, Math.min(3, p.stage ?? 3))}`, dir: turnDir(p.r, w, h) };
  if (!p.built && !def.salvage) {
    const side = Math.max(1, Math.min(SITE_SIDE, Math.max(w, h)));
    return { ...base, label: `site_${side}_${Math.min(SITE_STEPS, Math.floor(p.progress * (SITE_STEPS + 1)))}`, dir: "NE" };
  }
  const fill = quarters(p, def), level = levelOf(p), pace = busy ? paceOf(model) : 0, part = (label: string): ScenePart => ({ label, dx: 0, dy: 0 });
  const over = [...(fill ? [part(`fill_${model}_${fill}`)] : []), ...(level > 1 ? [part(`lvl_${model}_${level}`)] : []), { ...part(`lit_${model}`), glow: true }];
  return { ...base, label: `bld_${model}`, dir: turnDir(p.r, w, h), over, ...(pace ? { moves: pace } : {}) };
}

/** The bar over a site, while it is being made. */
function siteBar(p: Placed): SceneMark[] {
  if (p.built || p.progress <= 0) return [];
  return [{ kind: "mark", id: `bar-${p.id}`, shape: "bar", ...boxOf(p.cells), up: 58, value: p.progress, color: "#ffc94a" }];
}

/** A sign over each home that no path joins to a post: the one the message speaks of. */
const cutSigns = (s: GameState, defs: ReadonlyMap<string, BuildDef>): SceneMark[] => cutHomes(s).flatMap((id) => {
  const p = s.placed.find((q) => q.id === id), def = p && defs.get(p.build), shown = def && buildingThing(p, def);
  return p ? [{ kind: "mark" as const, id: `cut-${id}`, shape: "sign" as const, ...boxOf(p.cells), up: 66, text: "!", color: "#ff5a48", bob: true, ...(shown ? { with: shown.label } : {}) }] : [];
});

/** The flames of a fire that burns. */
const flames = (p: Placed, def: BuildDef): SceneThing[] =>
  p.built && def.role === "fire" ? [{ kind: "sprite", id: `fire-${p.id}`, label: "fx_fire", ...boxOf(p.cells), dir: "NE", fps: 8 }] : [];

/** The rocket on its pad, once the capsule is ready, until it has left: a picture laid over the pad's, as its parts. */
function withRocket(thing: SceneSprite, s: GameState, rules: Rules, p: Placed, def: BuildDef): SceneSprite {
  if (def.role !== "launchpad" || !p.built || !rules.launch || s.ended || (!s.launch && launchMissing(s, rules).length)) return thing;
  return { ...thing, over: [...thing.over ?? [], { label: `bld_${ROCKET}`, dx: 0, dy: 0 }] };
}

/** `busy`: the buildings at work. */
export function buildingThings(s: GameState, rules: Rules, busy: ReadonlySet<number> = new Set()): SceneThing[] {
  const defs = new Map(rules.builds.map((b) => [b.id, b]));
  return [...cutSigns(s, defs), ...s.placed.flatMap((p): SceneThing[] => {
    if (p.built && p.build === rules.settings?.viaduct?.build && p.cells.length === 25) return viaductThings(s, p);
    const def = defs.get(p.build), thing = def && buildingThing(p, def, busy.has(p.id));
    return thing ? [withRocket(thing, s, rules, p, def), ...flames(p, def), ...(def.salvage ? [] : siteBar(p))] : [];
  })];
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
