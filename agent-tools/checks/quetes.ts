/**
 * The quests (`objectives`) held against the rules, for all ages. Says: a step asked after one that needs it (or already
 * done by then, counted), a number or a «name» of the text that is not the one of the rules, an id that is gone, and what
 * a great work needs that no quest asks for (to read, not all are faults).
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/checks/quetes.ts
 */
import { chainsOf } from "../../libs/engine/game/goals/objectives.ts";
import { minuteSteps } from "../../libs/engine/game/rulesAnalysis/quarters.ts";
import { ageOf } from "../../libs/engine/game/research/research.ts";
import { checkRules } from "../../libs/engine/game/rules.ts";
import { readGameText } from "../../libs/server/rules/gameRules.ts";
import type { Condition, Rules, Stack } from "../../libs/engine/game/types.ts";

const { rules } = checkRules(JSON.parse(await readGameText())) as { rules: Rules };

// each node (i:item, r:research, b:build, p:quarter/block) has ways to be had; a way is a list of nodes all asked for
const ways = new Map<string, string[][]>(), costs = new Map<string, Stack[]>();
const way = (node: string, asks: string[]) => void ways.set(node, [...ways.get(node) ?? [], asks]);
const paid = (node: string, cost: Stack[] = []) => (costs.set(node, cost), cost.map((c) => `i:${c.id}`));
const gates = (id: string) => rules.unlocks.filter((u) => u.effects.builds?.includes(id));
const grid = (b: Rules["builds"][number]) => b.power?.needs ? [`g:${b.power.grid}`] : [];
for (const h of rules.harvest) {
  const lock = rules.unlocks.filter((u) => u.effects.ores?.includes(h.gives?.id ?? "")).map((u) => `r:${u.id}`);
  for (const x of [h.gives, h.also, h.find]) if (x) way(`i:${x.id}`, lock);
}
for (const b of rules.builds) {
  b.salvage?.forEach((x) => way(`i:${x.id}`, []));
  if (!b.hidden) {
    const asks = paid(`b:${b.id}`, [...b.cost, ...(b.stages ?? []).flatMap((s) => s.cost)]);
    for (const g of gates(b.id).length ? gates(b.id) : [undefined]) way(`b:${b.id}`, [...asks, ...(g ? [`r:${g.id}`] : [])]);
  }
  if (b.power?.gives) way(`g:${b.power.grid}`, [`b:${b.id}`]);
  if (b.extractor) way(`i:${b.extractor.item}`, [`b:${b.id}`, ...grid(b)]);
  for (const o of b.workshop?.out ?? []) way(`i:${o.id}`, [`b:${b.id}`, ...grid(b), ...b.workshop!.in.map((x) => `i:${x.id}`)]);
  for (const k of b.grows?.kinds ?? []) {
    const node = `p:${b.id}/${k.id}`, first = b.grows!.first;
    way(node, [...paid(node, k.cost), `b:${b.id}`, ...(k.unlock ? [`r:${k.unlock}`] : []), ...(first && first !== k.id ? [`p:${b.id}/${first}`] : [])]);
    if (k.gives?.work) way(`b:${k.gives.work.build}`, [node]);
  }
}
for (const c of rules.recipes) way(`i:${c.out.id}`, [...(c.at === "hand" ? [] : [`b:${c.at}`]), ...(c.needs ? [`r:${c.needs}`] : []), ...c.in.map((x) => `i:${x.id}`)]);
for (const u of rules.unlocks) {
  const asks = [...paid(`r:${u.id}`, u.start ? [] : u.cost), ...(u.needs ?? []).map((n) => `r:${n}`), ...(u.stage ? [`s:${u.stage.build}/${u.stage.n}`] : [])];
  const builds = (u.needsBuilds ?? []).map((b) => `b:${b}`);
  if (u.start) way(`r:${u.id}`, []);
  else for (const some of u.needsAny && builds.length ? builds.map((b) => [b]) : [builds]) way(`r:${u.id}`, [...asks, ...some]);
}
for (const b of rules.builds.filter((x) => x.stages)) {
  b.stages!.forEach((_, i) => way(`s:${b.id}/${i + 1}`, [...(gates(b.id)[0] ? [`r:${gates(b.id)[0].id}`] : []), ...b.stages!.slice(0, i + 1).flatMap((s) => s.cost.map((c) => `i:${c.id}`))]));
}

/** What a node cannot do without: what every way to it asks for. */
const must = new Map<string, Set<string>>();
for (let moved = true; moved;) {
  moved = false;
  for (const [node, list] of ways) {
    const sets = list.filter((w) => w.every((n) => must.has(n))).map((w) => new Set(w.flatMap((n) => [...must.get(n)!])));
    if (!sets.length) continue;
    const next = new Set([node, ...[...sets[0]].filter((x) => sets.every((s) => s.has(x)))]);
    if (must.get(node)?.size !== next.size) must.set(node, next), moved = true;
  }
}

const nodeOf = (c: Condition): string | undefined =>
  c.type === "unlocked" ? `r:${c.unlock}` : c.type === "built" ? `b:${c.build}` : c.type === "produced" ? `i:${c.item}` :
  c.type === "crafted" ? `i:${rules.recipes.find((r) => r.id === c.recipe)?.out.id}` : c.type === "stage" ? `s:${c.build}/${c.n}` :
  c.type === "grown" ? (c.kind ? `p:${c.build}/${c.kind}` : `b:${c.build}`) : undefined;

/** The least of an item that was made once these nodes are had and these counted steps done. */
function made(nodes: Set<string>, counted: Map<string, number>): Map<string, number> {
  const spent = new Map<string, number>();
  for (const n of nodes) for (const c of costs.get(n) ?? []) spent.set(c.id, (spent.get(c.id) ?? 0) + c.n);
  let total = new Map<string, number>();
  // the workshops eat too, when they are the only ones to make the item
  const makers = [...rules.recipes.map((r) => ({ in: r.in, out: [r.out] })), ...rules.builds.flatMap((b) => b.workshop ? [{ in: b.workshop.in, out: b.workshop.out }] : [])];
  for (let round = 0; round < 12; round++) {
    const next = new Map(spent);
    for (const r of makers) for (const o of r.out) {
      const n = total.get(o.id);
      if (!n || makers.filter((x) => x.out.some((y) => y.id === o.id)).length > 1) continue;
      for (const i of r.in) next.set(i.id, (next.get(i.id) ?? 0) + Math.ceil(n / o.n) * i.n);
    }
    for (const [id, n] of counted) next.set(id, Math.max(n, next.get(id) ?? 0));
    total = next;
  }
  return total;
}

const faults: string[] = [], had = new Map<string, string>(), counted = new Map<string, number>(), asked = new Map<number, Set<string>>();
for (const { o, age } of minuteSteps(rules)) {
  const c = o.when, node = nodeOf(c);
  if (node && !must.has(node)) faults.push(`${o.id}: ${node} cannot be had`);
  if (c.type === "produced") {
    const before = made(new Set(had.keys()), counted).get(c.item) ?? 0;
    if (before >= c.n) faults.push(`${o.id} (age ${age}): already done, ${before} ${c.item} made before (asks ${c.n})`);
    else if (had.has(node!)) faults.push(`${o.id} (age ${age}): ${node} already needed by ${had.get(node!)}`);
  } else if (node && had.has(node) && !(c.type === "grown" && c.n > 1)) faults.push(`${o.id} (age ${age}): ${node} already needed by ${had.get(node)}`);
  for (const n of must.get(node ?? "") ?? []) if (!had.has(n)) had.set(n, o.id);
  if (c.type === "produced") counted.set(c.item, c.n);
  asked.set(age, new Set(had.keys()));
}

const names = [...rules.unlocks, ...rules.builds, ...rules.builds.flatMap((b) => b.grows?.kinds ?? [])].map((x) => (x as { name?: string }).name ?? "");
const plain = (s: string) => s.toLowerCase().replace(/’/g, "'").replace(/^(le |la |les |l')/, "");
const known = new Set(names.map(plain));
for (const line of ["minute", "long", "grow", "phase"] as const) {
  for (const o of chainsOf(rules, line).flat()) {
    const c = o.when as { n?: number; perMin?: number; type: string };
    const n = c.perMin ?? c.n, numbers = [...o.text.matchAll(/(?<![\dâ])(?<!âge )\d+/g)].map((m) => Number(m[0]));
    if (n && n > 1 && c.type !== "stage" && c.type !== "age" && numbers.length && !numbers.includes(n)) faults.push(`${o.id}: text says ${numbers}, asks ${n}`);
    for (const m of o.text.matchAll(/« ?([^»]+?) ?»/g)) if (!known.has(plain(m[1]))) faults.push(`${o.id}: «${m[1]}» is no name of the rules`);
  }
}
console.log(faults.join("\n") || "no fault", `\n${faults.length} fault(s)`);

// what the great work of each age needs and no quest led to
const all = new Set<string>();
for (let age = 1; age <= 7; age++) {
  asked.get(age)?.forEach((n) => all.add(n));
  const need = rules.builds.filter((b) => b.ageUp === age + 1).flatMap((b) => [...must.get(`b:${b.id}`) ?? []]);
  const missing = need.filter((n) => /^[rp]:/.test(n) && !all.has(n) && !(n.startsWith("r:") && ageOf(rules, rules.unlocks.find((u) => u.id === n.slice(2))!) < age));
  if (missing.length) console.log(`age ${age}, needed by the great work, no quest: ${missing.join(" ")}`);
}
