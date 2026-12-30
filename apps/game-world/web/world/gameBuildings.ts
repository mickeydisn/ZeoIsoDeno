/** The buildings of a game of Iso game 2, and those of its villages, as things on the map. Pure. */
import { categoryOf } from "../../../../libs/web/gameUi/build/category.ts";
import { FAMILY, footprint } from "../../../../libs/web/gameUi/map/followMath.ts";
import { isShaped, lighter, openTiles } from "../../../../libs/web/gameUi/map/growShape.ts";
import { buildPicture } from "../../../../libs/web/gameUi/pictures/buildPictures.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { shownOrHeld } from "@iso-engine/game/goods/shownResources.ts";
import { fitModel, modelOf } from "@iso-engine/generator/voxelBuilding/placeable/buildingModel.ts";
import { contentsOf } from "./contents.ts";
import { ruleLink, type RuleFiles } from "./links.ts";
import type { Entity } from "./model.ts";
import type { GameState, Placed, Rules, Stack } from "@iso-engine/game/types.ts";

const CATEGORY: Record<string, string> = { home: "Home", gather: "Gathering", make: "Workshop and power", move: "Transport", town: "Town life", camp: "Camp" };

export const stacks = (rules: Rules, list: Stack[] | undefined): string => (list ?? []).filter((s) => s.n > 0).map((s) => `${s.n} ${nameOf(rules, s.id)}`).join(", ");

export function buildingEntity(p: Placed, s: GameState, rules: Rules, files: RuleFiles): Entity {
  const def = rules.builds.find((b) => b.id === p.build), name = def?.name ?? p.build;
  const family = def ? categoryOf(def) : "camp", at = footprint(p);
  // the parts that work in a growing building are told with it
  const parts = s.placed.filter((q) => q.part?.of === p.id), ids = new Set([p.id, ...parts.map((q) => q.id)]);
  const colorOf = (q: Placed) => FAMILY[categoryOf(rules.builds.find((b) => b.id === q.build) ?? def!)];
  const who = (test: (c: GameState["citizens"][number]) => boolean) => s.citizens.filter(test).map((c) => c.name).join(", ");
  const shaped = isShaped(p), open = shaped ? openTiles(p, rules) : null;
  const paint = shaped
    ? p.cells.map((c) => {
      const part = parts.find((q) => q.cells.some((k) => k.x === c.x && k.y === c.y)), color = part ? colorOf(part) : FAMILY[family];
      return open!.has(`${c.x},${c.y}`) ? lighter(color) : color;
    })
    : undefined;
  const shown = def && modelOf(def, p.id, p.age ?? def.age), model = shown && fitModel(shown, p.cells.length);
  const facts: [string, string][] = [
    ["Kind", CATEGORY[family]],
    ["Position", `${at.x}, ${at.y}`],
    ["Size", shaped ? `${p.cells.length} tiles` : `${at.w} x ${at.h}`],
    ["State", p.built ? "Built" : `Building site, ${Math.round(p.progress * 100)} %`],
    ["Level", String(p.level ?? 1)],
    ["Workers", who((c) => c.job !== null && ids.has(c.job))],
    ["Residents", who((c) => c.home === p.id)],
    ["Beasts", p.heads ? String(p.heads) : ""],
    ["Why it waits", p.empty ? rules.texts[p.empty] ?? p.empty : ""],
    ["Setting", p.conf?.off ? "Switched off" : ""],
  ];
  return {
    id: `building:${p.id}`,
    layer: "buildings",
    type: p.build,
    typeName: name,
    name,
    ...at,
    cells: p.cells,
    paint,
    color: FAMILY[family],
    icon: def ? () => buildPicture(def, p.age ?? def.age) : undefined,
    ghost: !p.built,
    goods: [...new Set([p, ...parts].flatMap((q) => shownOrHeld(rules, q)))].slice(0, 3),
    contents: [p, ...parts].flatMap((q) => contentsOf(rules, q)),
    facts: facts.filter((f) => f[1]),
    links: [...ruleLink(files, "builds", p.build, "Definition in Game Rules"), ...(model ? [{ label: `3D model ${model}`, href: `/asset-voxel-building/#${model}` }] : [])],
  };
}
