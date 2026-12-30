/**
 * A craft table that workers run, as a part of a growing building (`gives.work.worked`, growing/types.ts). The part is
 * then an ordinary workshop: one build is made here for each recipe of the table (`BuildDef.tableOf`), so the
 * workers, the porters, the flows and the windows treat it as any other. They are never written in the rules file
 * nor offered to place.
 *
 * The player ticks one or several recipes (`conf.recipes`). The part takes them in turn, one batch each: `Placed.build`
 * is the one being made (or next), the others are skipped while they cannot run. A tool is left to the player's hands: it is owned once, not stocked.
 */
import { buildOf } from "../rules/lookup.ts";
import type { BuildDef, GameState, Placed, Recipe, Rules, Stack, WorkshopDef } from "../types.ts";

/** The least a worked table holds, of each input and of what it made. */
const ROOM = 10;

const prefix = (grow: string, kind: string) => `${grow}.${kind}~`;

/** Adds to the rules the workshops of the tables that a growing building has its workers run. */
export function addTableWork(rules: Rules): void {
  const made: BuildDef[] = [], tools = new Set(rules.items.filter((i) => i.tool).map((i) => i.id));
  for (const b of rules.builds) {
    for (const k of b.grows?.kinds ?? []) {
      const share = k.gives?.work?.worked, table = share ? rules.builds.find((q) => q.id === k.gives!.work!.build && q.role === "table") : undefined;
      if (!share || !table) continue;
      const list = rules.recipes.filter((r) => r.at === table.id && !tools.has(r.out.id));
      // the first one is what a new part makes: one that asks no research
      list.sort((a, b) => Number(!!a.needs) - Number(!!b.needs));
      for (const r of list) made.push(workshopOf(table, prefix(b.id, k.id) + r.id, r, share));
    }
  }
  rules.builds.push(...made);
}

function workshopOf(table: BuildDef, id: string, r: Recipe, share: number): BuildDef {
  return {
    ...table,
    id,
    role: "workshop",
    tableOf: table.id,
    cost: [],
    workshop: { each: true, in: r.in, out: [r.out], seconds: r.seconds / share, inCap: Math.max(ROOM, ...r.in.map((s) => s.n * 4)), outCap: Math.max(ROOM, r.out.n * 4) },
  };
}

/** The build a new part works as: the first recipe of its table when workers run it, else the table or the build itself. */
export const partBuild = (rules: Rules, grow: string, kind: string, build: string): string => rules.builds.find((b) => b.tableOf === build && b.id.startsWith(prefix(grow, kind)))?.id ?? build;

/** "grow_craft2.kiln~": the start of the workshop ids of a worked table part; null for another building. */
const headOf = (p: Placed): string | null => p.build.includes("~") ? p.build.slice(0, p.build.indexOf("~") + 1) : null;

/** The tables already looked for in a list of builds. */
const tables = new WeakMap<Rules["builds"], { n: number; of: Map<string, BuildDef[]> }>();

/** Every workshop of the table of a part, in the order of the rules. */
export function tableBuilds(rules: Rules, p: Placed): readonly BuildDef[] {
  const head = headOf(p);
  if (head === null) return [];
  let kept = tables.get(rules.builds);
  if (!kept || kept.n !== rules.builds.length) tables.set(rules.builds, kept = { n: rules.builds.length, of: new Map() });
  let list = kept.of.get(head);
  if (!list) kept.of.set(head, list = rules.builds.filter((b) => b.tableOf && b.id.startsWith(head)));
  return list;
}

/** Those the player ticked (none said: the one of its build). */
export function tickedBuilds(rules: Rules, p: Placed): BuildDef[] {
  const all = tableBuilds(rules, p), head = headOf(p), on = all.filter((b) => p.conf?.recipes?.includes(b.id.slice(head!.length)));
  return on.length ? on : all.filter((b) => b.id === p.build);
}

/** The ticked ones, from the one whose turn it is. */
export function turnOrder(rules: Rules, p: Placed): BuildDef[] {
  const list = tickedBuilds(rules, p), at = Math.max(0, list.findIndex((b) => b.id === p.build));
  return [...list.slice(at), ...list.slice(0, at)];
}

/** A batch is done: the turn passes to the next ticked recipe. */
export function nextTurn(rules: Rules, p: Placed): void {
  const list = tickedBuilds(rules, p);
  if (list.length) p.build = list[(list.findIndex((b) => b.id === p.build) + 1) % list.length].id;
}

/**
 * What a workshop takes at its input: its own, or for a worked table part the materials of every ticked recipe (`caps`:
 * what it holds of each). Undefined for a building that is not a workshop.
 */
export function intakeOf(rules: Rules, p: Placed): (WorkshopDef & { caps?: Record<string, number> }) | undefined {
  const def = buildOf(rules, p.build);
  if (!def?.tableOf) return def?.workshop;
  const list = tickedBuilds(rules, p).map((b) => b.workshop!), need = new Map<string, number>(), caps: Record<string, number> = {};
  for (const w of list) {
    for (const st of w.in) {
      need.set(st.id, Math.max(need.get(st.id) ?? 0, st.n));
      caps[st.id] = Math.max(caps[st.id] ?? 0, w.inCap);
    }
  }
  const all: Stack[] = [...need].map(([id, n]) => ({ id, n }));
  return { ...def.workshop!, in: all, out: list.flatMap((w) => w.out), inCap: Math.max(...list.map((w) => w.inCap)), caps };
}

/**
 * What a worked table part may make (the researched recipes), those ticked (`on`) and the one being made or next
 * (`now`): the choice of its window. Empty for another building.
 */
export function tableRecipes(rules: Rules, s: GameState, p: Placed): { id: string; name: string; item: string; on: boolean; now: boolean }[] {
  const head = headOf(p), on = new Set(tickedBuilds(rules, p).map((b) => b.id));
  return tableBuilds(rules, p).flatMap((b) => {
    const r = rules.recipes.find((r) => r.id === b.id.slice(head!.length))!;
    return !r.needs || s.unlocks.includes(r.needs) ? [{ id: r.id, name: r.name, item: r.out.id, on: on.has(b.id), now: b.id === p.build }] : [];
  });
}
