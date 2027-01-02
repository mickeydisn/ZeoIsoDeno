/**
 * The rules, one file per phase of the game (iso-config/game-rules/age1_prehistoire.json, ...).
 *
 *   { version, description, needs: ["age1_prehistoire"], ages, items, recipes, harvest, builds, ... }
 *
 * `needs`: the phases this one is built on. A phase holds only what it adds; it may use what the
 * phases it needs define, never what a later one does. An entry with the id of an earlier one
 * completes it: the fields it gives replace the old ones (`{ "id": "m_school", "next": "m_bridge" }`), but `grows`,
 * whose kinds and tiers add up.
 *
 *   mergePhases(files) -> { value, order, problems }   value: one whole rules file, for checkRules
 *   checkPhases(files) -> { problems, phase, value }   every phase valid with only the phases it needs
 *   formatPhase(value) -> the stable JSON text of one file
 * Pure: the editor, the server and the tests share it.
 */
import { isObject } from "../core/json.ts";
import { checkRules, pretty, RULES_KEYS } from "./rules.ts";

type Obj = Record<string, unknown>;
export type PhaseFiles = Record<string, unknown>;

/** The lists of a rules file whose entries have a key. */
export const PHASE_LISTS = ["ages", "items", "recipes", "harvest", "builds", "objectives", "unlocks", "orders", "biomes", "parts", "relics", "neighbours", "links", "townLevels", "difficulties", "skills", "planets", "levelCosts"] as const;
/** The objects of a rules file, completed field by field. */
const PHASE_OBJECTS = ["settings", "texts", "start", "launch", "weather", "travel", "levels"] as const;
const FILE_KEYS: readonly string[] = ["version", "description", "needs", ...RULES_KEYS.filter((k) => k !== "version" && k !== "description")];


export const needsOf = (file: unknown): string[] =>
  isObject(file) && Array.isArray(file.needs) ? file.needs.filter((n): n is string => typeof n === "string") : [];

/** What makes an entry the same one in two phases: its id, or the plant for a harvest rule. */
export const entryKey = (list: string, e: unknown): string =>
  !isObject(e) ? "" : list === "harvest" ? `${e.sheet}/${e.label ?? ""}` : String(e.id);

/** The shape of one file, alone. What it says is checked by checkPhases. */
export function phaseShape(file: unknown): string[] {
  if (!isObject(file)) return ["file: not a JSON object"];
  const bad = Object.keys(file).filter((k) => !FILE_KEYS.includes(k)).map((k) => `${k}: unknown field`);
  if (file.needs !== undefined && needsOf(file).length !== (file.needs as unknown[]).length) bad.push("needs: expected a list of phase names");
  for (const l of PHASE_LISTS) {
    if (file[l] === undefined) continue;
    if (!Array.isArray(file[l])) {
      bad.push(`${l}: expected a list`);
      continue;
    }
    const seen = new Set<string>();
    for (const e of file[l]) {
      const key = entryKey(l, e);
      if (seen.has(key)) bad.push(`${l}: "${key}" twice`);
      seen.add(key);
    }
  }
  for (const o of PHASE_OBJECTS) if (file[o] !== undefined && !isObject(file[o])) bad.push(`${o}: expected an object`);
  return bad;
}

/** An object completed field by field; the kinds of path are completed kind by kind (a later age opens a new one), the trade field by field. */
function completed(old: Obj | undefined, add: Obj): Obj {
  const out = { ...old, ...add };
  if (isObject(old?.pathKinds) && isObject(add.pathKinds)) out.pathKinds = { ...old.pathKinds, ...add.pathKinds };
  // the prices of a larger outpost name goods of a later phase than the rest of the trade
  if (isObject(old?.trade) && isObject(add.trade)) out.trade = { ...old.trade, ...add.trade };
  return out;
}

/**
 * A growing building completed by a later phase: the kinds it adds (by id) and their limits in the tiers (by `upTo`).
 * So a kind that works as a building of a later age is written in the file of that age.
 */
export function grownMore(old: Obj, add: Obj): Obj {
  const by = (list: unknown, key: string, more: unknown, join: (a: Obj, b: Obj) => Obj): unknown => {
    if (!Array.isArray(more)) return list;
    const out = Array.isArray(list) ? [...list] as Obj[] : [];
    for (const e of more as Obj[]) {
      const i = out.findIndex((o) => o[key] === e[key]);
      if (i < 0) out.push(e);
      else out[i] = join(out[i], e);
    }
    return out;
  };
  const tiers = by(old.tiers, "upTo", add.tiers, (a, b) => ({ ...a, ...b, most: { ...a.most as Obj, ...b.most as Obj } }));
  return { ...old, ...add, kinds: by(old.kinds, "id", add.kinds, (a, b) => ({ ...a, ...b })), ...(tiers ? { tiers } : {}) };
}

/** The names, each after the phases it needs. */
export function phaseOrder(files: PhaseFiles): { order: string[]; problems: string[] } {
  const order: string[] = [], problems: string[] = [], state = new Map<string, "open" | "done">();
  const visit = (name: string) => {
    if (state.get(name) === "done") return;
    if (state.get(name) === "open") return void problems.push(`phase ${name}: needs itself (a loop)`);
    state.set(name, "open");
    for (const n of needsOf(files[name])) {
      if (n in files) visit(n);
      else problems.push(`phase ${name}: needs "${n}", which does not exist`);
    }
    state.set(name, "done");
    order.push(name);
  };
  Object.keys(files).sort().forEach(visit);
  return { order, problems };
}

/** The phases `name` is built on (all of them, itself included). */
export function phaseClosure(files: PhaseFiles, name: string): PhaseFiles {
  const out: PhaseFiles = {};
  const add = (n: string) => {
    if (n in out || !(n in files)) return;
    out[n] = files[n];
    needsOf(files[n]).forEach(add);
  };
  add(name);
  return out;
}

/** All the phases as one rules file, in the order of `needs`. */
export function mergePhases(files: PhaseFiles): { value: Obj; order: string[]; problems: string[] } {
  const { order, problems } = phaseOrder(files);
  const value: Obj = {};
  for (const name of order) {
    const file = files[name];
    problems.push(...phaseShape(file).map((p) => `phase ${name}: ${p}`));
    if (!isObject(file)) continue;
    for (const k of ["version", "description", "age"]) value[k] ??= file[k];
    for (const l of PHASE_LISTS) {
      if (!Array.isArray(file[l])) continue;
      const list = (value[l] ??= []) as unknown[];
      const at = new Map(list.map((e, i) => [entryKey(l, e), i]));
      for (const e of file[l]) {
        const i = at.get(entryKey(l, e));
        // an item remembers the age of the file it comes from (`age2_hameau`: 2)
        const age = l === "items" ? Number(/^age(\d+)/.exec(name)?.[1]) : 0;
        if (i === undefined) list.push(age ? { ...structuredClone(e) as Obj, fileAge: age } : structuredClone(e));
        else {
          const old = list[i] as Obj, add = structuredClone(e) as Obj;
          list[i] = { ...old, ...add, ...(isObject(old.grows) && isObject(add.grows) ? { grows: grownMore(old.grows, add.grows) } : {}) };
        }
      }
    }
    for (const o of PHASE_OBJECTS) if (isObject(file[o])) value[o] = completed(value[o] as Obj | undefined, structuredClone(file[o]) as Obj);
  }
  for (const k of Object.keys(value)) if (value[k] === undefined) delete value[k];
  return { value, order, problems };
}

/**
 * The problems of the first phase that has some, checked with only the phases it needs (so using
 * something of a later one is a problem), then of all of them together (`phase` is "").
 * `value`: the rules the paths of the problems speak of (`builds[3].cost`).
 */
export function checkPhases(files: PhaseFiles): { problems: string[]; phase: string; value: Obj } {
  const all = mergePhases(files);
  if (all.problems.length) return { problems: all.problems, phase: "", value: all.value };
  for (const phase of all.order) {
    const { value } = mergePhases(phaseClosure(files, phase));
    const { problems } = checkRules(value);
    if (problems.length) return { problems, phase, value };
  }
  return { problems: checkRules(all.value).problems, phase: "", value: all.value };
}

export function formatPhase(file: unknown): string {
  const src = file as Obj;
  const keys = FILE_KEYS.filter((k) => src[k] !== undefined);
  return `{\n${keys.map((k) => `  ${JSON.stringify(k)}: ${pretty(src[k], "  ")}`).join(",\n")}\n}\n`;
}
