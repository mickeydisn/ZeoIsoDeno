/**
 * The mayors: one thinker, named configs (`settings.mayors` of iso-config/game-rules/mayor.json). A config says which
 * wishes and jobs it has and which duties it sees to; any of them can be put in a game, simulated, or compete. Pure.
 */
export const DUTIES = ["layout", "research", "monument", "posts", "supply", "trade", "upkeep"] as const;
export type Duty = typeof DUTIES[number];

/** The config that does every duty: it lends a mayor those it lacks. */
export const FULL = "builder";

/** The wishes by name (wish/list.ts), each with the duty it serves. `orders` and `city` are only had when named. */
export const WISH_DUTY: Record<string, Duty> = {
  orders: "layout", city: "layout", fire: "upkeep", quests: "monument", bridge: "upkeep", monuments: "monument", beds: "layout", room: "supply",
  food: "supply", bonuses: "research", late: "posts", people: "posts", carriers: "supply", power: "posts", comfort: "layout",
  trains: "supply", transport: "supply", studies: "research", feast: "monument", light: "upkeep", nurseries: "posts", square: "layout",
};

/** What the mayor does beside its wishes: the steps of a decision (brain.ts) and the jobs of the hands (act/jobs.ts). */
export const JOB_DUTY: Record<string, Duty> = {
  research: "research", welcome: "upkeep", connect: "upkeep", restart: "upkeep", trade: "trade", gear: "upkeep", pave: "upkeep", hands: "supply",
  aside: "monument", seeds: "supply", "haul for the age": "supply", dig: "supply", sites: "posts", relieve: "supply", grow: "supply",
  hamlets: "posts", rises: "supply", herds: "supply", coin: "supply", haul: "supply", sow: "supply", rope: "supply", world: "monument",
};

export interface MayorDef {
  /** Shown to the player. */
  name: string;
  about: string;
  /** `own`: its own character and free works; `player`: the player's actions, paid. */
  hands: "own" | "player";
  /** Absent: all the usual ones. */
  wishes?: string[];
  jobs?: string[];
  duties: Duty[];
  /** What it works for: the quests of the age (absent), or only what the great work takes. */
  goals?: "quests" | "path";
  /** Habits ("floor.name": value) over `settings.mayor`. */
  set?: Record<string, number>;
}

export interface MayorConfig extends MayorDef {
  id: string;
  /** Duties done by the full mayor's wishes and jobs: a match only. */
  lent: Duty[];
}

/** What is wrong with `settings.mayors`, in plain words; `settings` is the block of the habits. */
export function configProblems(raw: unknown, settings: Record<string, Record<string, unknown> | undefined> = {}): string[] {
  const out: string[] = [], all = (typeof raw === "object" && raw ? raw : {}) as Record<string, Partial<MayorDef>>;
  const names = (where: string, list: unknown, known: object, what: string) => {
    if (list === undefined) return;
    if (!Array.isArray(list)) out.push(`${where}: expected a list of ${what}s`);
    else for (const x of list) if (!Object.hasOwn(known, x)) out.push(`${where}: unknown ${what} "${x}"`);
  };
  if (!all[FULL]) out.push(`${FULL}: this config is missing`);
  for (const [id, c] of Object.entries(all)) {
    if (!c.name || typeof c.about !== "string") out.push(`${id}: a name and an about are expected`);
    if (c.hands !== "own" && c.hands !== "player") out.push(`${id}.hands: "own" or "player" is expected`);
    names(`${id}.wishes`, c.wishes, WISH_DUTY, "wish");
    names(`${id}.jobs`, c.jobs, JOB_DUTY, "job");
    names(`${id}.duties`, c.duties ?? null, Object.fromEntries(DUTIES.map((d) => [d, d])), "duty");
    if (c.goals !== undefined && c.goals !== "quests" && c.goals !== "path") out.push(`${id}.goals: "quests" or "path" is expected`);
    for (const [key, v] of Object.entries(c.set ?? {})) {
      const [floor, name] = key.split(".");
      if (typeof settings[floor]?.[name] !== "number" || floor === "playerDay") out.push(`${id}.set: unknown setting "${key}"`);
      else if (!Number.isFinite(v)) out.push(`${id}.set.${key}: expected a number`);
    }
  }
  return out;
}

type Rules = { settings: { mayors?: Record<string, MayorDef> } };

export function mayorConfig(rules: Rules, id: string): MayorConfig {
  const def = rules.settings.mayors?.[id];
  if (!def) throw new Error(`no such mayor: ${id} (${Object.keys(rules.settings.mayors ?? {}).join(", ")})`);
  return { ...def, id, lent: [] };
}

/** The config as it competes, and as it is simulated: the player's hands, the duties it lacks lent, no limit to the city. */
export function forMatch(rules: Rules, config: MayorConfig): MayorConfig {
  const lent = mayorConfig(rules, FULL).duties.filter((d) => !config.duties.includes(d));
  const more = (own: string[] | undefined, table: Record<string, Duty>) => own && [...own, ...Object.keys(table).filter((n) => !own.includes(n) && lent.includes(table[n]))];
  return { ...config, hands: "player", lent, wishes: more(config.wishes, WISH_DUTY), jobs: more(config.jobs, JOB_DUTY), set: { ...config.set, "playerOrders.city": 100000 } };
}
