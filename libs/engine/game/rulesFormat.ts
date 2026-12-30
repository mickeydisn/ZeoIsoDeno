/** The rules written back as a stable, readable text. */
import { DEFAULT_SETTINGS } from "./rulesDefaults.ts";
import { PATH_KINDS } from "./roads.ts";
import { type Rules } from "./types.ts";

// ---------- format ----------

/** One line when it is short enough, else one entry per line. */
export function pretty(v: unknown, indent = ""): string {
  const flat = inline(v);
  if (flat.length + indent.length <= 100 || v === null || typeof v !== "object") return flat;
  const pad = indent + "  ";
  if (Array.isArray(v)) return `[\n${v.map((e) => pad + pretty(e, pad)).join(",\n")}\n${indent}]`;
  const entries = Object.entries(v as Record<string, unknown>).filter(([, e]) => e !== undefined);
  return `{\n${entries.map(([k, e]) => `${pad}${JSON.stringify(k)}: ${pretty(e, pad)}`).join(",\n")}\n${indent}}`;
}

function inline(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return v.length ? `[${v.map(inline).join(", ")}]` : "[]";
  const entries = Object.entries(v as Record<string, unknown>).filter(([, e]) => e !== undefined);
  return entries.length ? `{ ${entries.map(([k, e]) => `${JSON.stringify(k)}: ${inline(e)}`).join(", ")} }` : "{}";
}

/** The machine settings and path kinds that are still the default are not written: an old file stays the same. */
function writtenSettings(set: Rules["settings"]): Record<string, unknown> {
  const out: Record<string, unknown> = { ...set };
  for (const key of ["upgradeBack", "fuelCap", "beltPerMin", "beltPower", "underMax"] as const) if (set[key] === DEFAULT_SETTINGS[key]) delete out[key];
  const kinds: Record<string, unknown> = { ...set.pathKinds };
  for (const k of ["gravel", "flagstone", "asphalt", "rail", "belt", "strap"] as const) if (JSON.stringify(set.pathKinds[k]) === JSON.stringify(PATH_KINDS[k])) delete kinds[k];
  out.pathKinds = kinds;
  return out;
}

/** The stable text of a rules file. Lists of rules are one entry per line. */
export function formatRules(rules: Rules): string {
  const body: Record<string, unknown> = {
    version: rules.version,
    description: rules.description,
    age: rules.age,
    ages: rules.ages,
    settings: writtenSettings(rules.settings),
    items: rules.items,
    recipes: rules.recipes,
    harvest: rules.harvest.map((h) => ({
      sheet: h.sheet,
      label: h.label,
      gives: h.gives,
      also: h.also,
      hits: h.hits,
      regrow: h.regrow,
      wild: h.wild,
      bonus: h.bonus,
      find: h.find,
      tool: h.tool,
    })),
    builds: rules.builds.filter((b) => !b.tableOf).map((b) => ({
      id: b.id,
      name: b.name,
      building: b.building,
      look: b.look,
      role: b.role,
      age: b.age,
      seconds: b.seconds,
      cost: b.cost,
      houses: b.houses,
      dweller: b.dweller,
      dwellerAge: b.dwellerAge,
      porters: b.porters,
      places: b.places,
      capacity: b.capacity,
      storeAge: b.storeAge,
      archive: b.archive,
      hidden: b.hidden,
      countsAs: b.countsAs,
      grows: b.grows,
      max: b.max,
      ageUp: b.ageUp,
      townHall: b.townHall,
      fire: b.fire,
      seats: b.seats,
      movable: b.movable,
      removable: b.removable,
      needWater: b.needWater,
      extractor: b.extractor,
      planter: b.planter,
      workshop: b.workshop,
      school: b.school,
      boost: b.boost,
      herd: b.herd,
      haul: b.haul,
      carry: b.carry,
      stages: b.stages,
      choice: b.choice,
      near: b.near,
      signs: b.signs,
      aura: b.aura,
      rite: b.rite,
      shop: b.shop,
      fete: b.fete,
      appeal: b.appeal,
      salvage: b.salvage,
      power: b.power,
      pole: b.pole,
      robots: b.robots,
      arm: b.arm,
      upgrades: b.upgrades,
      reconvert: b.reconvert,
      scout: b.scout,
      trader: b.trader,
      light: b.light,
      deco: b.deco,
      planet: b.planet,
      flag: b.flag,
    })),
    objectives: rules.objectives,
    unlocks: rules.unlocks,
    orders: rules.orders,
    texts: rules.texts,
    start: rules.start,
    // World systems
    biomes: rules.biomes,
    parts: rules.parts,
    relics: rules.relics,
    neighbours: rules.neighbours,
    links: rules.links,
    townLevels: rules.townLevels,
    launch: rules.launch,
    planets: rules.planets,
    travel: rules.travel,
    difficulties: rules.difficulties,
    skills: rules.skills,
    levels: rules.levels,
    levelCosts: rules.levelCosts,
    weather: rules.weather,
  };
  return pretty(body) + "\n";
}
