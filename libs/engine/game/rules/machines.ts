/** The checks of the fields of the machines: power, poles, robots, upgrades, belts, traffic, trails. */
import { isObject } from "../../core/json.ts";
import type { Reader } from "../rules.ts";
import type { BuildDef, Rules } from "../types.ts";

/** The fields of one build. */
export function checkMachines(r: Reader, e: Record<string, unknown>, w: string, b: BuildDef, itemIds: Set<string>) {
  if (e.power !== undefined) {
    const x = isObject(e.power) ? e.power : {};
    if (!isObject(e.power)) r.bad(`${w}.power`, "expected an object");
    const grid = x.grid === "steam" || x.grid === "electric" ? x.grid : "steam";
    if (grid !== x.grid) r.bad(`${w}.power.grid`, `expected "steam" or "electric", got ${JSON.stringify(x.grid)}`);
    b.power = { grid };
    if (x.gives !== undefined) b.power.gives = r.num(x.gives, `${w}.power.gives`, 1, 0.1, 100000);
    if (x.needs !== undefined) b.power.needs = r.num(x.needs, `${w}.power.needs`, 1, 0.1, 100000);
    if (x.radius !== undefined) b.power.radius = r.num(x.radius, `${w}.power.radius`, 12, 1, 500);
    if (x.sun !== undefined) b.power.sun = true;
    if (x.fuel !== undefined) {
      const f = isObject(x.fuel) ? x.fuel : {};
      const item = r.str(f.item, `${w}.power.fuel.item`);
      if (!itemIds.has(item)) r.bad(`${w}.power.fuel.item`, `unknown item "${item}"`);
      b.power.fuel = { item, perMin: r.num(f.perMin, `${w}.power.fuel.perMin`, 1, 0.01, 10000) };
    }
  }
  if (e.pole !== undefined) {
    const x = isObject(e.pole) ? e.pole : {};
    b.pole = { radius: r.num(x.radius, `${w}.pole.radius`, 6, 1, 500) };
  }
  if (e.arm !== undefined) b.arm = e.arm === true ? true : undefined;
  if (e.robots !== undefined) {
    b.robots = e.robots === true ? true : undefined;
    if (b.robots && b.role !== "relay") r.bad(`${w}.robots`, "`robots` belongs to the role \"relay\"");
  }
  for (const key of ["upgrades", "reconvert"] as const) {
    if (e[key] === undefined) continue;
    b[key] = r.list(e[key], `${w}.${key}`).filter((x): x is string => typeof x === "string");
  }
}

/** The numbers of the settings; a file without them takes the default quietly, `trailSteps` stays off. */
export function checkMachineSettings(r: Reader, s: Record<string, unknown>, out: Rules["settings"], d: Rules["settings"]) {
  const opt = (v: unknown, key: string, def: number, min: number, max: number) => v === undefined ? def : r.num(v, `settings.${key}`, def, min, max);
  out.upgradeBack = opt(s.upgradeBack, "upgradeBack", d.upgradeBack, 0, 1);
  out.fuelCap = Math.floor(opt(s.fuelCap, "fuelCap", d.fuelCap, 1, 10000));
  out.beltPerMin = opt(s.beltPerMin, "beltPerMin", d.beltPerMin, 1, 100000);
  out.underMax = opt(s.underMax, "underMax", d.underMax, 1, 20);
  out.beltPower = opt(s.beltPower, "beltPower", d.beltPower, 0, 1000);
  if (s.trailSteps !== undefined) out.trailSteps = Math.floor(r.num(s.trailSteps, "settings.trailSteps", 20, 1, 100000));
}

/** Once all the builds are read: the names in `upgrades` and `reconvert` exist, and the texts the player will need. */
export function checkMachineLinks(r: Reader, rules: Rules) {
  const ids = new Set(rules.builds.map((b) => b.id));
  for (const b of rules.builds) {
    for (const key of ["upgrades", "reconvert"] as const) {
      for (const t of b[key] ?? []) if (!ids.has(t)) r.bad(`build ${b.id}.${key}`, `unknown build "${t}"`);
    }
  }
  const need = [
    ...(rules.builds.some((b) => b.power) ? ["no_power", "power_low"] : []),
    ...(rules.builds.some((b) => b.upgrades?.length) ? ["upgrade_no", "upgrade_monument"] : []),
    ...(rules.builds.some((b) => b.reconvert?.length) ? ["reconvert_no"] : []),
  ];
  for (const code of need) if (!rules.texts[code]) r.bad("texts", `missing "${code}"`);
}
