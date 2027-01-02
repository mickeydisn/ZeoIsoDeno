/** The rules of the quarters read from a rules file: blocks, sizes, stages and choices of the monuments (quarters/types.ts). */
import { isObject } from "../../core/json.ts";
import type { GrowsDef } from "../growing/types.ts";
import type { Reader } from "./reader.ts";
import type { ChoiceDef, KindBonus, KindRule, QuarterFamily, QuarterLevel, QuarterSettings } from "../quarters/types.ts";
import type { Rules, UnlockDef } from "../types.ts";

const ROLES = ["court", "bonus", "key", "decor", "rest", "monument"] as const;
const BONUS_ON = ["speed", "yield", "carry", "capacity", "food", "walk", "work", "research", "harvest", "workshops"] as const;
const CHOICE_ON = ["arrivals", "land", "food", "workshops", "work", "walk", "research", "price", "families", "carry", "power", "vials"] as const;
const FAMILIES = ["home", "research", "craft", "harvest", "mine", "farm", "store"] as const;
const LACKS = ["no_current", "old_home", "home_decor", "work_decor", "home_rest", "work_rest"] as const;

function oneOf<T extends string>(r: Reader, v: unknown, where: string, known: readonly T[]): T | undefined {
  if (known.includes(v as T)) return v as T;
  r.bad(where, `expected one of ${known.join(", ")}, got ${JSON.stringify(v)}`);
  return undefined;
}
const texts = (r: Reader, v: unknown, where: string): string[] => r.list(v, where).filter((x, i): x is string => typeof x === "string" && !!x || (r.bad(`${where}[${i}]`, "expected a text"), false));
const numbers = (r: Reader, v: unknown, where: string, def: number): number[] => r.list(v, where).map((n, i) => r.num(n, `${where}[${i}]`, def, 0, 100));

/** What a kind says of its place in the quarter. */
export function kindRule(r: Reader, v: Record<string, unknown>, w: string, itemIds: Set<string>): KindRule {
  const out: KindRule = {};
  if (v.role !== undefined) out.role = oneOf(r, v.role, `${w}.role`, ROLES);
  if (v.places !== undefined) out.places = Math.floor(r.num(v.places, `${w}.places`, 2, 1, 20));
  if (v.bonus !== undefined) {
    out.bonus = r.list(v.bonus, `${w}.bonus`).flatMap((b, i): KindBonus[] => {
      const bw = `${w}.bonus[${i}]`, x = isObject(b) ? b : {}, on = oneOf(r, x.on, `${bw}.on`, BONUS_ON);
      return on ? [{ on, n: r.num(x.n, `${bw}.n`, 5, 0, 200), ...(x.for !== undefined ? { for: texts(r, x.for, `${bw}.for`) } : {}) }] : [];
    });
  }
  if (v.opens !== undefined) out.opens = oneOf(r, v.opens, `${w}.opens`, ["branch"]);
  if (v.branch !== undefined) out.branch = r.str(v.branch, `${w}.branch`);
  if (v.asks !== undefined) out.asks = texts(r, v.asks, `${w}.asks`);
  if (v.near !== undefined) out.near = oneOf(r, v.near, `${w}.near`, ["ore", "water"]);
  if (v.accepts !== undefined) {
    out.accepts = texts(r, v.accepts, `${w}.accepts`).filter((id) => itemIds.has(id) || (r.bad(`${w}.accepts`, `unknown item "${id}"`), false));
  }
  for (const k of Object.keys(out) as (keyof KindRule)[]) if (out[k] === undefined) delete out[k];
  return out;
}

/** The family and the sizes of a quarter: one level for each of its `sizes`. */
export function levelRules(r: Reader, x: Record<string, unknown>, w: string, g: GrowsDef): Pick<GrowsDef, "family" | "levels"> {
  const family = x.family === undefined ? undefined : oneOf(r, x.family, `${w}.family`, FAMILIES);
  if (x.levels === undefined) return family ? { family } : {};
  const levels = r.list(x.levels, `${w}.levels`).map((v, i): QuarterLevel => {
    const l = isObject(v) ? v : {}, lw = `${w}.levels[${i}]`, whole = (key: "branches" | "trades") => l[key] === undefined ? {} : { [key]: Math.floor(r.num(l[key], `${lw}.${key}`, 1, 1, 50)) };
    return { start: Math.floor(r.num(l.start, `${lw}.start`, 1, 0, 200)), ...whole("branches"), ...whole("trades") };
  });
  if (levels.length !== (g.sizes?.length ?? 1)) r.bad(`${w}.levels`, "one level for each of `sizes`");
  return { ...(family ? { family } : {}), levels };
}

/** The kinds a kind asks for are there, and none waits for itself. */
export function checkAsks(r: Reader, g: GrowsDef, w: string): void {
  const by = new Map(g.kinds.map((k) => [k.id, k])), open = new Set(g.kinds.filter((k) => !k.asks?.length).map((k) => k.id));
  for (const k of g.kinds) for (const id of k.asks ?? []) if (!by.has(id)) r.bad(`${w}.kinds`, `"${k.id}" asks for the unknown kind "${id}"`);
  for (let more = true; more;) {
    more = false;
    for (const k of g.kinds) if (!open.has(k.id) && k.asks!.some((id) => open.has(id))) open.add(k.id), more = true;
  }
  for (const k of g.kinds) if (!open.has(k.id)) r.bad(`${w}.kinds`, `"${k.id}" can never stand: what it asks for waits for it`);
}

/** What a stage of a monument asks of the town and gives it. */
export function stageRule(r: Reader, x: Record<string, unknown>, w: string): { people?: number; families?: number } {
  const whole = (key: "people" | "families") => x[key] === undefined ? {} : { [key]: Math.floor(r.num(x[key], `${w}.${key}`, 0, 0, 5000)) };
  return { ...whole("people"), ...whole("families") };
}

export function choiceRule(r: Reader, v: unknown, w: string): ChoiceDef[] {
  return r.list(v, w).flatMap((c, i): ChoiceDef[] => {
    const cw = `${w}[${i}]`, x = isObject(c) ? c : {}, on = oneOf(r, x.on, `${cw}.on`, CHOICE_ON);
    return on ? [{ id: r.str(x.id, `${cw}.id`), name: r.str(x.name, `${cw}.name`), text: r.str(x.text, `${cw}.text`), on, n: r.num(x.n, `${cw}.n`, 5, -90, 500) }] : [];
  });
}

/** The stage a research waits for (`UnlockDef.stage`); the builds are read before the researches. */
export function stageWait(r: Reader, v: unknown, w: string, rules: Rules): Pick<UnlockDef, "stage"> {
  if (v === undefined) return {};
  const x = isObject(v) ? v : {}, build = r.str(x.build, `${w}.build`), stages = rules.builds.find((b) => b.id === build)?.stages?.length ?? 0;
  if (!stages) return r.bad(`${w}.build`, `"${build}" is not a monument with stages`), {};
  return { stage: { build, n: Math.floor(r.num(x.n, `${w}.n`, 1, 1, stages)) } };
}

export function quarterSettings(r: Reader, v: unknown, w: string): QuarterSettings {
  const x = isObject(v) ? v : {}, part = (key: string) => isObject(x[key]) ? x[key] : {};
  const from = part("from"), caps = part("caps"), age = (key: string) => Math.floor(r.num(from[key], `${w}.from.${key}`, 1, 1, 99)), cap = (key: string) => r.num(caps[key], `${w}.caps.${key}`, 30, 0, 500);
  const known = (o: Record<string, unknown>, key: string) => Object.entries(o).filter(([f]) => oneOf(r, f, `${w}.${key}`, FAMILIES)) as [QuarterFamily, unknown][];
  return {
    from: { branches: age("branches"), comfort: age("comfort"), keys: age("keys"), plans: age("plans") },
    decorPer: r.num(x.decorPer, `${w}.decorPer`, 6, 1, 100),
    restPer: r.num(x.restPer, `${w}.restPer`, 8, 1, 100),
    caps: { bonus: cap("bonus"), lack: cap("lack"), food: cap("food"), land: cap("land") },
    lacks: r.list(x.lacks, `${w}.lacks`).flatMap((l, i) => {
      const e = isObject(l) ? l : {}, lw = `${w}.lacks[${i}]`, id = oneOf(r, e.id, `${lw}.id`, LACKS), n = (key: string) => r.num(e[key], `${lw}.${key}`, 0, -100, 100);
      return id ? [{ id, work: n("work"), walk: n("walk"), food: n("food") }] : [];
    }),
    branches: Object.fromEntries(known(part("branches"), "branches").map(([f, l]) => [f, Object.fromEntries(Object.entries(isObject(l) ? l : {}).map(([id, name]) => [id, r.str(name, `${w}.branches.${f}.${id}`, id)]))])),
    neighbours: Object.fromEntries(known(part("neighbours"), "neighbours").map(([f, l]) => [f, r.list(l, `${w}.neighbours.${f}`).map((p, i) => texts(r, p, `${w}.neighbours.${f}[${i}]`) as [string, string])])),
    lots: numbers(r, x.lots, `${w}.lots`, 1),
    regrow: numbers(r, x.regrow, `${w}.regrow`, 1),
  };
}
