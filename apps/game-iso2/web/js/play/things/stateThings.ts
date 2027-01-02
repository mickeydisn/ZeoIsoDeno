/**
 * The state of a game as things of the draw list: buildings and their sites, paths, signs, what is left of the cut
 * plants. Pure: read again now and then, the list sends the changes only.
 */
import { fxLabel } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import type { BuildDef, GameState, Placed, Rules } from "../../../../../../libs/engine/game/types.ts";
import { regrowPicture } from "../../../../../../libs/engine/asset/isoLife/land/nature.ts";
import type { SceneMark, ScenePart, SceneSprite, SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import { harvestRuleFor } from "../../../../../../libs/engine/game/rules/lookup.ts";
import { regrowOf } from "../../../../../../libs/engine/game/day/nourriture.ts";
import { buildingPicture, rocketOn } from "../../../../../../libs/engine/generator/voxelBuilding/placeable/buildingPictures.ts";
import { movingOf } from "../../../../../../libs/engine/generator/voxelBuilding/kits/village/hameau.ts";
import { STAGED } from "../../../../../../libs/engine/generator/voxelBuilding/placeable/iso/monuments.ts";
import { isTownTotem, totemParts } from "../../../../../../libs/engine/game/goals/totem.ts";
import { boxOf, turnDir } from "../hand/marks.ts";
import { footprintOf } from "../../../../../../libs/engine/game/sites/footprints.ts";
import { cutPosts } from "../../../../../../libs/web/gameUi/messages/cutPosts.ts";

/** A flat floor is drawn as if it stood this far: whoever walks on it is drawn over it. */
const FLOOR_BEHIND = 8;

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
  const { x, y, w, h } = boxOf(p.cells), shown = buildingPicture(p, def, Math.max(w, h));
  if (!shown) return null;
  const base = { kind: "sprite" as const, id: `bld-${p.id}`, x, y, w, h, clear: true, label: shown.label };
  if (shown.site) return { ...base, dir: "NE" };
  if (!shown.over) return { ...base, dir: turnDir(p.r, w, h) };
  const pace = busy ? paceOf(shown.model) : 0;
  return { ...base, dir: turnDir(p.r, w, h), over: shown.over.map((part): ScenePart => ({ dx: 0, dy: 0, ...part })), ...(pace ? { moves: pace } : {}) };
}

/** The bar over a site, while it is being made. */
function siteBar(p: Placed): SceneMark[] {
  if (p.built) return [];
  // a site put first wears a star
  const star: SceneMark[] = p.first ? [{ kind: "mark", id: `first-${p.id}`, shape: "text", ...boxOf(p.cells), up: 78, text: "★ Priorité", color: "#ffc94a" }] : [];
  return p.progress <= 0 ? star : [...star, { kind: "mark", id: `bar-${p.id}`, shape: "bar", ...boxOf(p.cells), up: 58, value: p.progress, color: "#ffc94a" }];
}

/** A sign over each free post that no path joins to the people without work: the one the message speaks of. */
const cutSigns = (s: GameState, rules: Rules, defs: ReadonlyMap<string, BuildDef>): SceneMark[] => cutPosts(s, rules).flatMap((id) => {
  const p = s.placed.find((q) => q.id === id), def = p && defs.get(p.build);
  // a block of a quarter is drawn by the tiles of its quarter: no picture of its own to wait for
  const shown = def && !p.part && !p.grow ? buildingThing(p, def) : null;
  return p ? [{ kind: "mark" as const, id: `cut-${id}`, shape: "sign" as const, ...boxOf(p.cells), up: 66, text: "!", color: "#ff5a48", bob: true, ...(shown ? { with: shown.label } : {}) }] : [];
});

/** The flames of a fire that burns. */
const flames = (p: Placed, def: BuildDef): SceneThing[] =>
  p.built && (def.role === "fire" || def.deco && def.building === "feu_de_camp") ? [{ kind: "sprite", id: `fire-${p.id}`, label: fxLabel("fire"), ...boxOf(p.cells), dir: "NE", fps: 8 }] : [];

/** The rocket on its pad (rocketOn): laid over the pad's picture, as its parts. */
function withRocket(thing: SceneSprite, s: GameState, rules: Rules, p: Placed, def: BuildDef): SceneSprite {
  const rocket = rocketOn(s, rules, p, def);
  return rocket ? { ...thing, over: [...thing.over ?? [], { label: rocket, dx: 0, dy: 0 }] } : thing;
}

/** The town totem and its square (game/totem.ts): the floor under all, the post, what stands round it. */
function totemThings(s: GameState, rules: Rules, p: Placed): SceneThing[] {
  return totemParts(s, rules, p).map((t): SceneThing => ({
    kind: "sprite", id: `bld-${p.id}-${t.key}`, label: t.label, x: t.x, y: t.y, w: t.w, h: t.h, dir: turnDir(p.r, t.w, t.h), clear: !t.floor,
    ...(t.floor ? { behind: FLOOR_BEHIND } : {}), ...(t.over.length ? { over: t.over.map((o): ScenePart => ({ dx: 0, dy: 0, ...o })) } : {}),
  }));
}

/** How the quarter turned the block of `p`: its picture stands as its tiles will. */
function turnOfBlock(s: GameState, p: Placed): number {
  const host = s.placed.find((q) => q.id === p.part!.of), at = p.cells[0];
  const own = host?.grow && at && [...host.grow.grown, ...host.grow.closed].find((c) => c[0] + host.x === at.x && c[1] + host.y === at.y);
  return own ? own[3] : p.r;
}

/**
 * A monument that is a block of a quarter, not finished: its own picture of the stage if it has one, else a site, on
 * the tiles of the monument itself (the middle of the block, without the free ring round it).
 */
function partSite(s: GameState, rules: Rules, p: Placed, def: BuildDef): SceneThing[] {
  if (isTownTotem(def)) return [...totemThings(s, rules, p), ...siteBar(p)];
  const drawn = STAGED[def.building] ? buildingThing({ ...p, r: turnOfBlock(s, p) }, def) : null;
  if (drawn) return [drawn, ...siteBar(p)];
  const box = boxOf(p.cells), size = footprintOf(def.building), w = Math.min(box.w, size?.w ?? box.w), h = Math.min(box.h, size?.h ?? box.h);
  const x = box.x + Math.floor((box.w - w) / 2), y = box.y + Math.floor((box.h - h) / 2);
  const at: Placed = { ...p, x, y, cells: p.cells.filter((c) => c.x >= x && c.x < x + w && c.y >= y && c.y < y + h) };
  // the site rises over all the stages, the bar shows the one of now
  const risen = ((p.stage ?? 1) - 1 + p.progress) / def.stages!.length;
  const thing = buildingThing({ ...at, progress: risen }, def);
  return [thing ?? { kind: "sprite", id: `bld-${p.id}`, label: "site_2_0", ...boxOf(at.cells), dir: "NE" }, ...siteBar(at)];
}

/** `busy`: the buildings at work. */
export function buildingThings(s: GameState, rules: Rules, busy: ReadonlySet<number> = new Set()): SceneThing[] {
  const defs = new Map(rules.builds.map((b) => [b.id, b]));
  return [...cutSigns(s, rules, defs), ...s.placed.flatMap((p): SceneThing[] => {
    // a grown building is drawn by its tiles (growings.ts)
    const def = defs.get(p.build);
    if (p.part && !p.built && def?.stages) return partSite(s, rules, p, def);
    if (p.grow?.grown.length || p.part) return []; // a part is drawn with its building
    if (def && isTownTotem(def)) return [...totemThings(s, rules, p), ...siteBar(p)];
    // finished, its start not there yet: still a site, never the model of the rules
    if (p.built && def?.grows) return [{ kind: "sprite", id: `bld-${p.id}`, label: "site_2_4", ...boxOf(p.cells), dir: "NE" }];
    const drawn = def && buildingThing(p, def, busy.has(p.id));
    // the trees before a small decor stay whole: they take its light and throw their shadow
    const thing = drawn && def.deco && p.built ? { ...drawn, clear: false } : drawn;
    return def && thing ? [withRocket(thing, s, rules, p, def), ...flames(p, def), ...(def.salvage ? [] : siteBar(p))] : [];
  })];
}

/** What is left where a plant was taken, within `reach` tiles of a point: a stump, then a young tree. */
export function leftThings(s: GameState, rules: Rules, at: { x: number; y: number }, reach: number, plant: (x: number, y: number) => { sheet: string; label: string } | null): SceneSprite[] {
  let built: Set<string> | null = null;
  // most of what was taken is far: the tiles of the town are listed only when one is near
  const covered = (key: string) => key in s.paths || (built ??= new Set(s.placed.flatMap((p) => p.cells.map((c) => tileKey(c.x, c.y))))).has(key);
  return Object.entries(s.harvested).flatMap(([key, back]): SceneSprite[] => {
    const [x, y] = key.split(",").map(Number);
    if (Math.abs(x - at.x) > reach || Math.abs(y - at.y) > reach || covered(key)) return [];
    const p = plant(x, y), rule = p && harvestRuleFor(rules, p.sheet, p.label);
    if (!p || !rule || p.sheet === "Faune" || p.label.startsWith("vox_ore_")) return [];
    const wait = regrowOf(s, rule, key, rules), share = back === null || !wait ? 0 : Math.max(0, Math.min(0.99, 1 - (back - s.time) / wait));
    const label = regrowPicture(p.sheet, p.label, share);
    return label ? [{ kind: "sprite", id: `left-${key}`, label, x, y, w: 1, h: 1, dir: "NE" }] : [];
  });
}
