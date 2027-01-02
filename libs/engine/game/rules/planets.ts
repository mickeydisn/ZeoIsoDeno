/** The `planets` and `travel` entries of a rules file (planets.ts): read and checked like the World ones. */
import { isObject } from "../../core/json.ts";
import type { Reader } from "../rules.ts";
import type { HarvestRule, Rules } from "../types.ts";
import type { PlanetDef } from "../types/world.ts";

type Obj = Record<string, unknown>;

export function checkPlanetRules(r: Reader, src: Obj, rules: Rules, itemIds: Set<string>): void {
  const builds = new Map((Array.isArray(src.builds) ? src.builds : []).filter(isObject).map((e) => [e.id, e]));
  const goals = new Map((Array.isArray(src.objectives) ? src.objectives : []).filter(isObject).map((e) => [e.id, e]));
  const ids = new Set((Array.isArray(src.planets) ? src.planets : []).filter(isObject).map((p) => p.id));
  const planet = (v: unknown, w: string): string | undefined => {
    if (v === undefined) return undefined;
    if (typeof v === "string" && ids.has(v)) return v;
    r.bad(w, `unknown planet ${JSON.stringify(v)}`);
  };
  for (const b of rules.builds) {
    const e = builds.get(b.id);
    const on = planet(e?.planet, `build ${b.id}.planet`);
    if (on) b.planet = on;
    if (e?.flag === true) b.flag = true;
  }
  for (const o of rules.objectives) {
    const on = planet(goals.get(o.id)?.planet, `objective ${o.id}.planet`);
    if (on) o.planet = on;
  }

  if (src.planets !== undefined) {
    rules.planets = r.list(src.planets, "planets").filter(isObject).map((e, i): PlanetDef => {
      const w = `planets[${i}]`, id = r.str(e.id, `${w}.id`);
      const harvest = r.list(e.harvest ?? [], `${w}.harvest`).filter(isObject).map((h, n): HarvestRule => {
        const at = `${w}.harvest[${n}]`;
        return {
          sheet: r.str(h.sheet, `${at}.sheet`),
          ...(typeof h.label === "string" ? { label: h.label } : {}),
          gives: h.gives === null ? null : r.stacks([h.gives], `${at}.gives`, itemIds)[0] ?? null,
          hits: Math.floor(r.num(h.hits, `${at}.hits`, 1, 1, 1000)),
          regrow: h.regrow === null ? null : r.num(h.regrow, `${at}.regrow`, 60, 1, 1e7),
        };
      });
      return {
        id,
        name: r.str(e.name, `${w}.name`, id),
        text: r.str(e.text, `${w}.text`),
        map: r.str(e.map, `${w}.map`, id),
        ...(e.noRain === true ? { noRain: true as const } : {}),
        ...(e.coldNights === true ? { coldNights: true as const } : {}),
        ...(harvest.length ? { harvest } : {}),
        ...(Array.isArray(e.without) ? { without: e.without.filter((x): x is string => typeof x === "string") } : {}),
      };
    });
  }
  if (src.travel !== undefined) {
    const t = isObject(src.travel) ? src.travel : {};
    const item = r.str(t.item, "travel.item");
    if (!itemIds.has(item)) r.bad("travel.item", `unknown item "${item}"`);
    const n = (key: string, def: number) => Math.floor(r.num(t[key], `travel.${key}`, def, 0, 100000));
    rules.travel = { item, fuel: n("fuel", 20), cargo: n("cargo", 200), flightFuel: n("flightFuel", 10), flightCargo: n("flightCargo", 100) };
  }
}
