/**
 * The plan of a new city, before any game: needs from the rules, quarters placed on the land, shown as a web page.
 *   deno run -A --no-check --config deno.json agent-tools/mayor/plan/page.ts [land code] [--out=<file.html>]
 * Writes agent-tools/mayor/games/plans/<land>.html (three ways of placing, age by age) and prints their distances.
 */
import { playRules } from "../../../libs/server/play/playRules.ts";
import { flag, mdTable, positional } from "../common.ts";
import { ground, SIDE } from "./ground.ts";
import { layout, type Way } from "./layout.ts";
import { need, PEOPLE } from "./need.ts";

const land = positional()[0] ?? "", rules = await playRules();
const { units, missing } = need(rules), map = ground(rules, land);
const WAYS: [Way, string, string][] = [
  ["near", "Au plus près de la mairie", "On ajoute dans le premier quartier qui a de la place ; un quartier neuf va sur la case libre la plus proche de la mairie."],
  ["greedy", "Au mieux à chaque ajout", "Chaque atelier va là où il est le plus près de ceux déjà posés. Rien n’est déplacé ensuite."],
  ["plan", "Plan complet dès le départ", "Toute la ville de l’âge 7 est calculée d’un coup (recuit simulé), puis construite âge par âge."],
];
const FAMILY: Record<string, string> = { craft: "Artisanat", research: "Savoir", harvest: "Récolte", mine: "Mines", farm: "Ferme", home: "Maisons", store: "Réserves" };
const grows = new Map(rules.builds.filter((b) => b.grows).map((b) => [b.id, b]));
const items = new Map(rules.items.map((i) => [i.id, (i as { name?: string }).name ?? i.id]));
const name = (id: string) => items.get(id) ?? id;

const results = WAYS.map(([way, title, text]) => {
  const l = layout(rules, units, map, way);
  const ages = [1, 2, 3, 4, 5, 6, 7].map((age) => ({ age, ...l.mean(age), flows: l.flows(age).map(([a, b, w, item]) => [a, b, Math.round(w * 100) / 100, name(item)]) }));
  const quarters = l.quarters.map((q) => ({
    x: map.cells[q.cell].x,
    y: map.cells[q.cell].y,
    sort: grows.get(q.sort)!.name,
    family: grows.get(q.sort)!.grows!.family ?? "",
    units: q.units.map((u) => [units[u].name, units[u].age]),
  }));
  // homes where the hands are wanted, and a reserve among every four quarters of work: shown, not counted
  const used = new Set(l.quarters.map((q) => q.cell)), extra: { x: number; y: number; family: string; age: number; sort: string }[] = [];
  const free = map.cells.map((c, i) => c.free && !used.has(i) ? i : -1).filter((i) => i >= 0);
  const addNear = (family: string, age: number, near: number[]) => {
    const far = (c: number) => near.reduce((n, q) => n + map.from(c)[q], 0);
    let best = -1, least = Infinity;
    for (const c of free) {
      const n = near.length ? far(c) : map.from(map.camp)[c];
      if (!used.has(c) && n < least) best = c, least = n;
    }
    if (best >= 0) used.add(best), extra.push({ x: map.cells[best].x, y: map.cells[best].y, family, age, sort: FAMILY[family] });
  };
  for (let age = 1; age <= 7; age++) {
    const work = l.quarters.filter((q) => q.units.some((u) => units[u].age <= age));
    const group = (kind: string, n: number) => {
      for (let i = extra.filter((e) => e.family === kind).length; i < n; i++) addNear(kind, age, way === "near" ? [] : work.filter((_, k) => k % n === i).map((q) => q.cell));
    };
    group("store", Math.ceil(work.length / 5));
    group("home", Math.ceil(PEOPLE[age] / 30));
  }
  return { way, title, text, quarters, extra, ages };
});

const counts = [1, 2, 3, 4, 5, 6, 7].map((age) => {
  const n = new Map<string, number>();
  for (const u of units) if (u.age <= age) n.set(u.name, (n.get(u.name) ?? 0) + 1);
  return { age, people: PEOPLE[age], blocks: [...n].sort((a, b) => b[1] - a[1]) };
});
const chain = new Map<string, { from: string; to: string; item: string; w: number; age: number }>();
for (const u of units) {
  for (const t of u.takes) {
    const makers = [...new Set(units.filter((m) => m.makes.includes(t.item)).map((m) => m.name))];
    const k = `${t.item}|${u.name}`, c = chain.get(k) ?? chain.set(k, { from: makers.join(", ") || "—", to: u.name, item: name(t.item), w: 0, age: u.age }).get(k)!;
    c.w += t.w;
  }
}

const data = { land: land || "carte du début (bois-vallée)", side: SIDE, camp: map.cells[map.camp], map: map.picture(), results, counts, chain: [...chain.values()].sort((a, b) => b.w - a.w), families: FAMILY, missing };
const view = Deno.readTextFileSync(new URL("./view.html", import.meta.url));
const out = flag("out") ?? new URL(`../games/plans/${land || "depart"}.html`, import.meta.url).pathname;
Deno.mkdirSync(out.replace(/\/[^/]*$/, ""), { recursive: true });
Deno.writeTextFileSync(out, view.replace("/*DATA*/null", () => JSON.stringify(data)));
console.log(`${units.length} blocks; no quarter for: ${missing.join(", ") || "none"}`);
console.log(mdTable(["way", "quarters", ...[1, 2, 3, 4, 5, 6, 7].map((a) => `age ${a}`), "> 50"], results.map((r) => [r.way, r.quarters.length, ...r.ages.map((a) => a.tiles), `${r.ages[6].far} %`])));
console.log(out);
