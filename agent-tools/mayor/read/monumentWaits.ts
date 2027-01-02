/**
 * What each stage of each great work waited for: the goods the reserves had enough of last, and how late each step of their making came (age, research, order, price, workshop, first pile).
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/read/monumentWaits.ts <round or town>... [--age=] [--least=5] [--goods=3]
 * Prints one French table a town (a stage is paid at once, from the reserves: the good that reaches its figure last is what it waited for), then the minutes by good and by step.
 */
import { playRules } from "../../../libs/server/play/playRules.ts";
import { outs } from "../../../libs/engine/game/rules/lookup.ts";
import { chain, waysTo } from "../../../libs/engine/game/mayor/place/gates.ts";
import type { BuildDef } from "../../../libs/engine/game/types.ts";
import { exists, flag, mdTable, positional, townFolders } from "../common.ts";
import { buildName, itemName, read, type Step } from "../journals.ts";

interface Line { t: number; oeuvre?: { id: string; etape: number; manque?: { items: { id: string; n: number }[] } } }
interface Order { t: number; quoi: string; q: number; build: string; kind: string; depuis: number }
type Sheet = { t: number; articles: Record<string, { r?: number; faits?: number } | null> };
const rules = await playRules(), least = Number(flag("least") ?? 5), only = Number(flag("age") ?? 0), most = Number(flag("goods") ?? 3), r0 = (n?: number) => n === undefined || !isFinite(n) ? "–" : String(Math.round(n));
const towns = positional().flatMap((f) => exists(`${f}/suivi.jsonl`) ? [f] : townFolders(f).map((n) => `${f}/${n}`));
const byGood = new Map<string, number>(), bySteps = new Map<string, number>();

for (const town of towns) {
  const lines = read<Line>(`${town}/suivi.jsonl`), steps = read<Step>(`${town}/etapes.jsonl`), orders = read<Order>(`${town}/commandes.jsonl`), sheets = read<Sheet>(`${town}/reserves.jsonl`);
  const done = new Map(steps.filter((s) => s.sort === "recherche").map((s) => [s.id, s.t])), rows: (string | number)[][] = [];
  const ages = new Map(steps.filter((s) => s.sort === "age").map((s) => [Number(s.id), s.t]));
  /** The steps of the first workshop that makes it: its last research, its order, its price, its walls, the first piece made. */
  const story = (id: string) => {
    const defs = rules.builds.filter((b: BuildDef) => outs(b, id) > 0 && !b.tableOf && !b.extractor).concat(rules.builds.filter((b) => outs(b, id) > 0 && !b.tableOf && !!b.extractor));
    const list = defs.flatMap((def) => waysTo(rules, def).map(({ grow, kind }) => {
      const of = orders.filter((o) => o.build === grow.id && o.kind === kind.id), at = (what: string) => of.find((o) => o.quoi === what)?.t;
      // what opens the piece: its own research, and those that open its quarter or what it gives
      const gates = [...kind.unlock ? [kind.unlock] : [], ...rules.unlocks.filter((u) => u.effects.builds?.some((b) => b === grow.id || b === def.id)).map((u) => u.id)];
      return { study: Math.max(0, ...gates.map((g) => done.get(g) ?? 0)), order: at("commande"), paid: at("payee"), built: at("bati") };
    })).filter((x) => x.built !== undefined).sort((a, b) => a.built! - b.built!);
    return { ...list[0], first: sheets.find((s) => (s.articles[id]?.faits ?? 0) > 0)?.t };
  };
  for (const w of steps.filter((s) => s.sort === "oeuvre")) {
    if (only && w.age !== only) continue;
    const seen = lines.filter((l) => l.oeuvre?.id === w.id && l.oeuvre.etape === w.n && l.oeuvre.manque?.items.length);
    if (!seen.length) continue;
    const from = seen[0].t, to = seen.at(-1)!.t + 1;
    if (to - from < least) continue;
    const need = new Map<string, number>();
    for (const l of seen) for (const c of l.oeuvre!.manque!.items) need.set(c.id, Math.max(need.get(c.id) ?? 0, c.n));
    const late = [...need].map(([id, n]) => ({ id, n, at: sheets.filter((s) => s.t < to && (s.articles[id]?.r ?? 0) < n).at(-1)?.t ?? 0 })).sort((a, b) => b.at - a.at);
    const age = ages.get(w.age) ?? 0;
    byGood.set(late[0].id, (byGood.get(late[0].id) ?? 0) + to - from);
    late.slice(0, most).forEach((g, i) => {
      const s = story(g.id);
      if (!i) {
        const at = [["âge → recherche", age, Math.max(age, s.study ?? age)], ["recherche → commande", Math.max(age, s.study ?? age), s.order], ["commande → payée", s.order, s.paid], ["payée → bâti", s.paid, s.built], ["bâti → assez en réserve", Math.max(age, s.built ?? age), g.at]] as [string, number?, number?][];
        for (const [name, a, b] of at) if (a !== undefined && b !== undefined && b > a && b > age) bySteps.set(name, (bySteps.get(name) ?? 0) + b - Math.max(a, age));
      }
      rows.push([i ? "" : w.age, i ? "" : `${buildName(rules, w.id)} ${w.n}`, i ? "" : r0(age), i ? "" : r0(from), i ? "" : r0(to), `${itemName(rules, g.id)} (${g.n})`, r0(s.study), r0(s.order), r0(s.paid), r0(s.built), r0(s.first), r0(g.at)]);
    });
  }
  console.log(`\n## ${town.split("/").slice(-2).join(" ")}\n\n${mdTable(["Âge", "Étape", "Âge à", "Ouverte", "Payée", "Arrivé en dernier", "Recherche", "Atelier commandé", "Atelier payé", "Atelier bâti", "1re pièce", "Encore trop peu à"], rows)}`);
}
const sum = (m: Map<string, number>, name = (x: string) => x) => [...m].sort((a, b) => b[1] - a[1]).map(([id, n]) => [name(id), Math.round(n)]);
console.log(`\n## Minutes d'étape par bien arrivé en dernier\n\n${mdTable(["Bien", "Minutes"], sum(byGood, (id) => itemName(rules, id)))}`);
console.log(`\n## Où passe le temps de ces biens, depuis le début de l'âge\n\n${mdTable(["Marche", "Minutes"], sum(bySteps))}`);
