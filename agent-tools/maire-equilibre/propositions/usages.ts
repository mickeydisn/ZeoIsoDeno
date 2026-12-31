/**
 * What each age takes of every good, by sort of goal, and where the basic goods go (rules graph only, no game played).
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/maire-equilibre/propositions/usages.ts [--regles=<folder>] [--label=] [--json]
 */
import { AGES, deplier, sansPrix, SORTES } from "./lib/graphe.ts";
import { butsComplets, ecrire, villes } from "./lib/villes.ts";
import { reglesDe, reglesTournee } from "./lib/regles.ts";
import { flag } from "../common.ts";
import { goodsOf } from "../resources/levels.ts";

const BASES = ["wood", "stone", "fiber", "clay", "coal", "iron_ore", "copper_ore", "sand"];
const folder = flag("regles"), label = flag("label") ?? (folder ? "apres" : "avant");
const rules = folder ? await reglesDe(folder) : await reglesTournee();
const goods = goodsOf(rules), buts = butsComplets(rules), r = (n: number, d = 10) => Math.round(n * d) / d;
const shares = (m: Record<string, number> = {}) => Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]).filter(([, n]) => n >= 0.001).map(([k, n]) => [k, r(n, 1000)]));

const out: Record<number, unknown> = {}, console_: string[] = [];
for (const age of AGES) {
  const wants = (sorte?: string) => buts.filter((b) => b.age === age && (!sorte || b.sorte === sorte)).flatMap((b) => b.wants);
  const all = deplier(rules, wants(), age), bySorte = SORTES.map((s) => [s, deplier(rules, wants(s), age).need] as const);
  const biens = Object.fromEntries([...all.need].sort((a, b) => b[1] - a[1]).map(([id, n]) => [id, { niveau: goods.get(id)?.level, total: r(n), ...Object.fromEntries(bySorte.map(([s, need]) => [s, r(need.get(id) ?? 0)])) }]));
  const bases = BASES.filter((b) => all.need.has(b));
  out[age] = { biens, parParent: Object.fromEntries(bases.map((b) => [b, shares(all.parParent[b])])), parFinal: Object.fromEntries(bases.map((b) => [b, shares(all.parFinal[b])])) };
  const top = (m: Record<string, number>, n: number) => Object.entries(shares(m)).slice(0, n).map(([k, v]) => `${k} ${Math.round(100 * v)} %`).join(", ");
  const total = bySorte.reduce((s, [, need]) => s + (need.get("wood") ?? 0), 0);
  console_.push(`Âge ${age} : ${bases.map((b) => `${b} ${Math.round(all.need.get(b)!)}`).join(", ")}`);
  if (total) console_.push(`  bois par sorte : ${bySorte.map(([s, need]) => `${s} ${Math.round(100 * (need.get("wood") ?? 0) / total)} %`).join(", ")}`, `  bois pris par : ${top(all.parParent.wood, 5)}`, `  bois qui finit en : ${top(all.parFinal.wood, 7)}`);
}
const lost = sansPrix(rules, villes());
ecrire(`usages-${label}.json`, { label, ages: out });
if (Deno.args.includes("--json")) console.log(JSON.stringify(out));
else console.log([`Usages (${label}), pièces par âge`, ...console_, ...(lost.length ? [`Sans prix dans ces règles : ${lost.length} (${lost.slice(0, 5).join(", ")})`] : []), `Écrit : donnees/usages-${label}.json`].join("\n"));
