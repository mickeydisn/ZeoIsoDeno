/** The buildings of a game of Iso game 2, and those of its villages, as things on the map. Pure. */
import { categoryOf } from "../../../../libs/web/gameUi/build/category.ts";
import { FAMILY, footprint } from "../../../../libs/web/gameUi/map/followMath.ts";
import { buildPicture } from "../../../../libs/web/gameUi/buildPictures.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { shownOrHeld } from "@iso-engine/game/shownResources.ts";
import { modelOf } from "@iso-engine/generator/voxelBuilding/placeable/buildingModel.ts";
import { ruleLink, type RuleFiles } from "./links.ts";
import type { Entity } from "./model.ts";
import type { GameState, Placed, Rules, Stack } from "@iso-engine/game/types.ts";

const CATEGORY: Record<string, string> = { home: "Home", gather: "Gathering", make: "Workshop and power", move: "Transport", town: "Town life", camp: "Camp" };

export const stacks = (rules: Rules, list: Stack[] | undefined): string => (list ?? []).filter((s) => s.n > 0).map((s) => `${s.n} ${nameOf(rules, s.id)}`).join(", ");

export function buildingEntity(p: Placed, s: GameState, rules: Rules, files: RuleFiles): Entity {
  const def = rules.builds.find((b) => b.id === p.build), name = def?.name ?? p.build;
  const family = def ? categoryOf(def) : "camp", at = footprint(p);
  const who = (test: (c: GameState["citizens"][number]) => boolean) => s.citizens.filter(test).map((c) => c.name).join(", ");
  const model = def && modelOf(def, p.id, p.age ?? def.age);
  const facts: [string, string][] = [
    ["Kind", CATEGORY[family]],
    ["Position", `${at.x}, ${at.y}`],
    ["Size", `${at.w} x ${at.h}`],
    ["State", p.built ? "Built" : `Building site, ${Math.round(p.progress * 100)} %`],
    ["Level", String(p.level ?? 1)],
    ["Workers", who((c) => c.job === p.id)],
    ["Residents", who((c) => c.home === p.id)],
    ["Stock", stacks(rules, p.store)],
    ["Input", stacks(rules, p.input)],
    ["By-products", stacks(rules, p.by)],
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
    color: FAMILY[family],
    icon: def ? () => buildPicture(def, p.age ?? def.age) : undefined,
    ghost: !p.built,
    goods: shownOrHeld(rules, p),
    facts: facts.filter((f) => f[1]),
    links: [...ruleLink(files, "builds", p.build, "Definition in Game Rules"), ...(model ? [{ label: `3D model ${model}`, href: `/asset-voxel-building/#${model}` }] : [])],
  };
}
