/**
 * A craft table that workers run, as a part of a growing building (`gives.work.worked`, growTypes.ts). The part is
 * then an ordinary workshop: one build is made here for each recipe of the table (`BuildDef.tableOf`), so the
 * workers, the porters, the flows and the windows treat it as any other. They are never written in the rules file
 * nor offered to place. A tool is left to the player's hands: it is owned once, not stocked.
 */
import type { BuildDef, GameState, Placed, Recipe, Rules } from "./types.ts";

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
    workshop: { in: r.in, out: [r.out], seconds: r.seconds / share, inCap: Math.max(ROOM, ...r.in.map((s) => s.n * 4)), outCap: Math.max(ROOM, r.out.n * 4) },
  };
}

/** The build a new part works as: the first recipe of its table when workers run it, else the table or the build itself. */
export const partBuild = (rules: Rules, grow: string, kind: string, build: string): string => rules.builds.find((b) => b.tableOf === build && b.id.startsWith(prefix(grow, kind)))?.id ?? build;

/** What a worked table part may make, and what it makes now (`on`): the choice of its window. Empty for another building. */
export function tableRecipes(rules: Rules, s: GameState, p: Placed): { id: string; name: string; item: string; on: boolean }[] {
  const at = p.build.indexOf("~");
  if (at < 0) return [];
  const head = p.build.slice(0, at + 1);
  return rules.builds.filter((b) => b.tableOf && b.id.startsWith(head)).flatMap((b) => {
    const r = rules.recipes.find((r) => r.id === b.id.slice(head.length))!;
    return !r.needs || s.unlocks.includes(r.needs) ? [{ id: r.id, name: r.name, item: r.out.id, on: b.id === p.build }] : [];
  });
}
