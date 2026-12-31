/**
 * The game against its graph, stage by stage, from the accounts of robot/ledger.ts:
 *   deno run -A agent-tools/maire-equilibre/stages.ts <folder with etapes.jsonl>...
 * Writes etapes.md beside each file (one line for each research and each day, real / graph) and prints the sums by age.
 */
import { type Count, type Kind, KINDS, type Side, type Stage, type Way } from "../../apps/game-rules/tools/robot/ledger.ts";

const sum = (x: Count) => Object.values(x).reduce((a, b) => a + b, 0), ways = (x: Record<string, Way>, i: number) => Object.values(x).reduce((a, w) => a + w[i], 0);
const n0 = (n: number) => String(Math.round(n)), n1 = (n: number) => String(Math.round(n * 10) / 10);
const LABEL: Record<Kind, string> = { gather: "récolte → réserve", store: "atelier → réserve", feed: "réserve → atelier", move: "atelier → atelier", site: "réserve → chantier" };

const add = (to: Side, x: Side) => {
  const count = (a: Count, b: Count) => Object.entries(b).forEach(([k, n]) => a[k] = (a[k] ?? 0) + n);
  to.minutes += x.minutes;
  count(to.picked, x.picked), count(to.made, x.made), count(to.work as unknown as Count, x.work as unknown as Count);
  for (const k of ["shops", "sites", "grown", "studies", "meals", "lost"] as const) count(to.used[k], x.used[k]);
  for (const k of KINDS) for (const [item, w] of Object.entries(x.moved[k])) (to.moved[k][item] ??= [0, 0, 0, 0]).forEach((_, i, a) => a[i] += w[i]);
};
const none = (): Side => ({ minutes: 0, picked: {}, made: {}, used: { shops: {}, sites: {}, grown: {}, studies: {}, meals: {}, lost: {} }, moved: { gather: {}, store: {}, feed: {}, move: {}, site: {} }, work: { posts: 0, shops: 0, carriers: 0 } });
const carried = (x: Side) => KINDS.reduce((n, k) => n + ways(x.moved[k], 1), 0), ends = (x: Side) => sum(x.used.sites) + sum(x.used.grown) + sum(x.used.studies);

const cells = (r: Side, g: Side) => [
  `${n1(r.minutes)} / ${n1(g.minutes)}`, `${n0(sum(r.picked))} / ${n0(sum(g.picked))}`, `${n0(sum(r.made))} / ${n0(sum(g.made))}`, `${n0(carried(r))} / ${n0(carried(g))}`,
  `${n0(sum(r.used.shops))} / ${n0(sum(g.used.shops))}`, n0(ends(r)), n0(sum(r.used.meals)), n0(sum(r.used.lost)),
].join(" | ");
const HEAD = "temps (min) | cueilli | fabriqué | transporté | pris par les ateliers | chantiers et recherches | repas | perdu";

for (const dir of Deno.args) {
  const lines = Deno.readTextFileSync(`${dir}/etapes.jsonl`).trim().split("\n").map((l) => JSON.parse(l) as Stage);
  const out = [`# Étapes de ${dir.split("/").at(-1)}`, "Chaque case : jeu / graphe.", `| étape | jour | âge | gens | ${HEAD} |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n${lines.map((l) => `| ${l.why === "tech" ? l.what : `fin du jour ${l.what}`} | ${l.day} | ${l.age} | ${n0(l.people)} | ${cells(l.real, l.graph)} |`).join("\n")}`];
  for (const age of [...new Set(lines.map((l) => l.age))]) {
    const list = lines.filter((l) => l.age === age), r = none(), g = none(), time: Record<string, number[]> = {}, links: Record<string, Way> = {};
    for (const l of list) {
      add(r, l.real), add(g, l.graph);
      for (const [k, x] of Object.entries(l.real.time)) [x.all, x.busy, x.rest, x.wait].forEach((n, i) => (time[k] ??= [0, 0, 0, 0])[i] += n);
      for (const [k, w] of Object.entries(l.real.links)) (links[k] ??= [0, 0, 0, 0]).forEach((_, i, a) => a[i] += w[i]);
    }
    const mean = (w: Record<string, Way>) => ways(w, 0) ? `${n1(ways(w, 1) / ways(w, 0))} par trajet, ${n0(ways(w, 2) / ways(w, 0))} s, ${n0(ways(w, 3) / ways(w, 0))} cases` : "-";
    const items = [...new Set([...Object.keys(r.picked), ...Object.keys(r.made), ...Object.keys(g.picked), ...Object.keys(g.made)])].map((id) => ({ id, r: (r.picked[id] ?? 0) + (r.made[id] ?? 0), g: (g.picked[id] ?? 0) + (g.made[id] ?? 0) })).sort((a, b) => Math.abs(b.r - b.g) - Math.abs(a.r - a.g)).slice(0, 10);
    const last = list.at(-1)!.real, text = [
      `## Âge ${age}`, `| | ${HEAD} |\n|---|---|---|---|---|---|---|---|---|\n| jeu / graphe | ${cells(r, g)} |`,
      `| transport | jeu | graphe |\n|---|---|---|\n${KINDS.map((k) => `| ${LABEL[k]} | ${n0(ways(r.moved[k], 1))} (${mean(r.moved[k])}) | ${n0(ways(g.moved[k], 1))} (${mean(g.moved[k])}) |`).join("\n")}`,
      `| gens | au travail | pause | attente |\n|---|---|---|---|\n${Object.entries(time).map(([k, [all, busy, rest, wait]]) => `| ${k} (${n0(all / r.minutes)}) | ${n0(100 * busy / all)} % | ${n0(100 * rest / all)} % | ${n0(100 * wait / all)} % |`).join("\n")}`,
      `Plus grands écarts (jeu / graphe) : ${items.map((x) => `${x.id} ${n0(x.r)} / ${n0(x.g)}`).join(", ")}`,
      `Trajets les plus chargés : ${Object.entries(links).sort((a, b) => b[1][2] - a[1][2]).slice(0, 8).map(([k, w]) => `${k} : ${n0(w[1])} pièces, ${n0(w[2] / w[0])} s, ${n0(w[3] / w[0])} cases`).join(" ; ")}`,
      `Reste à la fin : ${n0(sum(last.stock))} en réserve, ${n0(sum(last.shops))} dans les ateliers`,
    ];
    out.push(...text);
    console.log(`${dir.split("/").at(-1)} âge ${age} (${list.length} étapes)  ${cells(r, g)}  | ${Object.entries(time).map(([k, [all, busy, , wait]]) => `${k} ${n0(all / r.minutes)}: ${n0(100 * busy / all)}% attente ${n0(100 * wait / all)}%`).join(", ")} | reste ${n0(sum(last.stock))}+${n0(sum(last.shops))} | ${items.slice(0, 6).map((x) => `${x.id} ${n0(x.r)}/${n0(x.g)}`).join(", ")}`);
  }
  Deno.writeTextFileSync(`${dir}/etapes.md`, out.join("\n\n") + "\n");
}
