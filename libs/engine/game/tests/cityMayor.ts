/** A small new game on a real land, for the mayor: a totem on a dry place, and a page that answers his questions and grows the quarters. */
import { parseMapFiles } from "../../generator/map/conf.ts";
import { GameLand } from "../../generator/map/land.ts";
import { landConf } from "../../generator/map/lands/lands.ts";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { choose } from "../cityMayor/plan/decide.ts";
import { cityNow } from "../cityMayor/plan/ground.ts";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameEvent, GameState, Point } from "../types.ts";

export const { rules } = checkRules(JSON.parse(await readGameText()));
const folder = (dir: string): Record<string, string> =>
  Object.fromEntries([...Deno.readDirSync(dir)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.replace(/\.json$/, ""), Deno.readTextFileSync(`${dir}/${e.name}`)]));
const plants = { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") };
const base = parseMapFiles(folder("iso-config/generator-map/bois-vallee")).conf;
export const square = (x: number, y: number, side: number): Point[] => Array.from({ length: side * side }, (_, i) => ({ x: x + i % side, y: y + Math.floor(i / side) }));

const configs = new Map<string, ReturnType<typeof normalizeConfig>>();
const configOf = (id: string) => configs.get(id) ?? configs.set(id, normalizeConfig(structuredClone(BUILDINGS[id]))).get(id)!;

export function mayorGame(code = "vallee495", centre: Point = { x: 0, y: 0 }) {
  const land = new GameLand(landConf(base, code), plants, { earthworks: true });
  /** The nearest place where the whole square of the totem is dry and flat enough. */
  const spot = (() => {
    for (let r = 0; r < 60; r += 3) for (let a = 0; a < 16; a++) {
      const x = Math.round(centre.x + r * Math.cos(a * Math.PI / 8)), y = Math.round(centre.y + r * Math.sin(a * Math.PI / 8));
      if (!square(x - 4, y - 4, 13).some((c) => land.wetTile(c.x, c.y)) && !land.view.plot!(square(x, y, 5), { paths: {}, placed: [] } as unknown as GameState).refused) return { x, y };
    }
    throw new Error("no place");
  })();
  let s: GameState = newGame(rules, { seed: 7, start: { x: spot.x + 2, y: spot.y - 1 } });
  s.calm = true;
  s.placed.push({ id: s.nextId++, build: "totem", ...spot, r: 0, cells: square(spot.x, spot.y, 5), progress: 1, built: true, store: [], input: [], worker: null, supply: null });
  const events: GameEvent[] = [];
  const act = (a: Action): string => {
    const r = reduce(s, a, rules, land.view);
    s = r.state;
    land.sync(s);
    let said = "";
    for (const e of r.events) {
      events.push(e);
      if (e.type === "refused") said = e.reason;
      // the generator, as the page runs it
      if (e.type === "growReady") act({ type: "grown", id: e.id, answer: grow(configOf(e.ask.config), e.ask) });
    }
    const { mayor } = s;
    if (mayor?.asked) {
      const ask = cityNow(s, rules, land.view);
      act({ type: "mayorPlan", n: mayor.asks, sections: ask ? choose(ask, mayor.skipped) : [] });
    }
    return said;
  };
  return {
    land, events, act, spot,
    get s() { return s; },
    set s(v: GameState) { s = v, land.sync(s); },
    get hall() { return s.placed.find((p) => p.build === "totem")!; },
    pass(seconds: number, until: () => boolean = () => false) {
      for (let t = 0; t < seconds && !until(); t++) act({ type: "tick", dt: 1 });
    },
  };
}
