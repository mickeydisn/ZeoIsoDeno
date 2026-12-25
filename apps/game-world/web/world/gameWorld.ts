/** A game of Iso game 2 as a world: buildings, ways, people, beasts, vehicles, places, player. Pure. */
import { mapTowns } from "../../../../libs/web/gameUi/map/followTowns.ts";
import { mapData, MARK_NAME } from "../../../../libs/web/gameUi/map/mapData.ts";
import { townPeople, townRank, TOWN_RANKS } from "@iso-engine/game/townLife.ts";
import { craftOf } from "@iso-engine/game/sailing.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { buildingEntity, stacks } from "./gameBuildings.ts";
import { gameWays } from "./gameWays.ts";
import { ruleLink, type RuleFiles } from "./links.ts";
import { contentBounds, type Entity, type World } from "./model.ts";
import type { Terrain } from "./terrain.ts";
import type { VillageSite } from "@iso-engine/generator/map/villageSite.ts";
import type { Citizen, GameState, Point, Rules } from "@iso-engine/game/types.ts";

const dot = (p: Point) => ({ x: p.x - 0.5, y: p.y - 0.5, w: 1, h: 1 });
const at = (p: Point) => `${Math.floor(p.x)}, ${Math.floor(p.y)}`;

function person(c: Citizen, s: GameState, rules: Rules): Entity {
  const buildingName = (id: number | null) => {
    const p = s.placed.find((p) => p.id === id);
    return p ? `${rules.builds.find((b) => b.id === p.build)?.name ?? p.build} (${p.x}, ${p.y})` : "";
  };
  const [type, color] = c.robot ? ["Robot", "#c9ced6"] : c.job === null ? ["Citizen without a job", "#f7f1dc"] : ["Citizen at work", "#8fe3ff"];
  const facts: [string, string][] = [
    ["Position", at(c)],
    ["Doing", c.phase],
    ["Home", buildingName(c.home)],
    ["Works at", buildingName(c.job)],
    ["Carries", c.carry ? `${c.carry.n} ${nameOf(rules, c.carry.id)}` : ""],
    ["Why not working", c.why ? rules.texts[c.why.code] ?? c.why.code : ""],
  ];
  return { id: `${c.robot ? "robot" : "citizen"}:${c.id}`, layer: "citizens", type, typeName: type, name: c.name, ...dot(c), color, facts: facts.filter((f) => f[1]), links: [] };
}

/** The beasts of the pens, spread on their pen. */
function beasts(s: GameState, rules: Rules): Entity[] {
  return s.placed.flatMap((p) => {
    const herd = rules.builds.find((b) => b.id === p.build)?.herd;
    if (!herd || !p.heads || !p.cells.length) return [];
    return Array.from({ length: p.heads }, (_, i): Entity => {
      const c = p.cells[Math.floor((i + 0.5) * p.cells.length / p.heads!) % p.cells.length];
      return { id: `beast:${p.id}:${i}`, layer: "animals", type: herd.kind, typeName: herd.name, name: herd.name, x: c.x, y: c.y, w: 1, h: 1, color: "#d9a066", facts: [["Position", `${c.x}, ${c.y}`], ["Lives in", rules.builds.find((b) => b.id === p.build)!.name]], links: [] };
    });
  });
}

/** The buildings of the neighbour villages: their tiles, under the village's name. */
function villageEntities(villages: VillageSite[]): Entity[] {
  return villages.flatMap((v) => {
    const parts = new Map<number, Point[]>();
    for (const t of v.tiles) if (t.solid === "house") parts.set(t.part, [...parts.get(t.part) ?? [], { x: t.x, y: t.y }]);
    return [...parts].map(([part, cells]): Entity => {
      const xs = cells.map((c) => c.x), ys = cells.map((c) => c.y), x = Math.min(...xs), y = Math.min(...ys);
      return { id: `village-building:${v.id}:${part}`, layer: "buildings", type: `village ${v.id}`, typeName: `${v.name} (village)`, name: v.name, x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1, color: "#c98f5a", cells, facts: [["Position", `${x}, ${y}`]], links: [] };
    });
  });
}

export function gameWorld(s: GameState, rules: Rules, files: RuleFiles, terrain: Terrain, wet: (x: number, y: number) => boolean, villages: VillageSite[] = []): World {
  const towns = mapTowns(s, rules, wet);
  const entities: Entity[] = s.placed.filter((p) => p.cells.length && !p.part).map((p) => buildingEntity(p, s, rules, files));
  towns.placed.forEach((p, i) => {
    const e = buildingEntity({ ...p, id: -1 - i, progress: 1, store: [], input: [], worker: null, supply: null, r: 0 }, s, rules, files);
    // a village's buildings are not the player's: nothing set nor kept in them
    entities.push({ ...e, goods: undefined, contents: undefined, id: `town-building:${i}`, typeName: `${e.typeName} (village)`, type: `village ${p.build}`, facts: e.facts.filter(([k]) => ["Kind", "Position", "Size"].includes(k)) });
  });
  for (const c of [...s.citizens, ...(s.robots ?? [])]) entities.push(person(c, s, rules));
  entities.push(...beasts(s, rules));
  entities.push(...villageEntities(villages));
  for (const t of s.rail?.trains ?? []) {
    const tile = t.tiles[Math.round(t.at)] ?? t.tiles.at(-1);
    if (!tile) continue;
    const [x, y] = tile.split(",").map(Number);
    entities.push({ id: `train:${t.id}`, layer: "vehicles", type: "train", typeName: "Train", name: `Train ${t.id}`, x, y, w: 1, h: 1, color: "#e8dfc8", facts: [["Position", `${x}, ${y}`], ["Wagons", String(t.wagons)], ["Cargo", stacks(rules, t.cargo) || "empty"], ["State", t.why?.replaceAll("_", " ") ?? (t.waiting ? "waiting" : "running")]], links: [] });
  }
  for (const st of s.rail?.stations ?? []) {
    entities.push({ id: `station:${st.id}`, layer: "places", type: "station", typeName: "Station", name: st.name, x: st.x, y: st.y, w: 1, h: 1, color: "#e09a35", facts: [["Position", `${st.x}, ${st.y}`]], links: [] });
  }
  const data = mapData(s, rules);
  entities.push({ id: "camp", layer: "places", type: "camp", typeName: "Camp", name: "Le camp", ...dot({ x: data.home.x + 0.5, y: data.home.y + 0.5 }), color: "#ffd36b", facts: [["Position", at(data.home)]], links: [] });
  for (const t of s.towns ?? []) {
    entities.push({ id: `town:${t.id}`, layer: "places", type: "town", typeName: "Village", name: t.name, x: t.x, y: t.y, w: 1, h: 1, color: "#f1efea", facts: [["Position", `${t.x}, ${t.y}`], ["Rank", TOWN_RANKS[townRank(t)][0]], ["Level", String(t.level)], ["People", String(townPeople(t))], ["Stock", stacks(rules, t.stock) || "empty"]], links: [] });
  }
  for (const m of data.marks) {
    const section = m.kind === "part" ? "parts" : m.kind === "village" ? "neighbours" : "relics";
    entities.push({ id: `mark:${m.id}`, layer: "places", type: m.kind, typeName: MARK_NAME[m.kind], name: m.name, x: Math.floor(m.x), y: Math.floor(m.y), w: 1, h: 1, color: m.found ? "#bfe79a" : "#ffad94", facts: [["Position", at(m)], ["State", m.found ? "Found" : "Not found yet"]], links: ruleLink(files, section, m.id, "Definition in Game Rules") });
  }
  if (s.player) {
    const craft = craftOf(s.sail?.aboard);
    entities.push({ id: "player", layer: "player", type: "player", typeName: "Player", name: "Player", ...dot(s.player), color: "#ff5a3c", facts: [["Position", at(s.player)], ["Bag", stacks(rules, s.inventory.slots) || "empty"], ["Tools", s.tools.map((t) => nameOf(rules, t)).join(", ")], ["Aboard", craft?.name ?? ""]].filter((f) => f[1]) as [string, string][], links: [] });
    if (craft) entities.push({ id: "boat", layer: "vehicles", type: craft.id, typeName: craft.name, name: craft.name, ...dot(s.player), color: "#a8713d", facts: [["Position", at(s.player)]], links: [] });
  }
  const ways = gameWays(s, towns.paths);
  return { entities, ways, terrain, bounds: contentBounds(entities, ways) };
}
