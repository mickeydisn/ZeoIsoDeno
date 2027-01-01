/**
 * The plan of a new city, before any game: needs from the rules, quarters placed on the land, shown as a web page.
 *   deno run -A --no-check --config deno.json agent-tools/mayor/plan/page.ts [land code] [--out=<file.html>]
 * Writes agent-tools/notebook/plans/<land>.html (three ways of placing, age by age) and prints their distances.
 */
import { playRules } from "../../../libs/server/play/playRules.ts";
import { flag, mdTable, positional } from "../common.ts";
import { ground, type Plot } from "./ground.ts";
import { layout, type Quarter, quartersOf, type Way } from "./layout.ts";
import { need, PEOPLE } from "./need.ts";
import { build } from "../../notebook/build.ts";

const land = positional()[0] ?? "", rules = await playRules();
const { units, missing } = need(rules), town = ground(rules, land);
const WAYS: [Way, string, string][] = [
  ["mayor", "Les places du maire", "Le code du maire trace ses rues et choisit chaque emplacement, quartier après quartier ; les ateliers vont dans le premier qui a de la place."],
  ["plan", "Le même dessin, mieux rangé", "Mêmes rues et mêmes emplacements : on y range autrement les quartiers et les ateliers (recuit simulé) pour rapprocher ce qui s’échange."],
];
const FAMILY: Record<string, string> = { craft: "Artisanat", research: "Savoir", harvest: "Récolte", mine: "Mines", farm: "Ferme", home: "Maisons", store: "Réserves" };
const grows = new Map(rules.builds.filter((b) => b.grows).map((b) => [b.id, b]));
const items = new Map(rules.items.map((i) => [i.id, (i as { name?: string }).name ?? i.id]));
const name = (id: string) => items.get(id) ?? id;

// the quarters a city needs, then the homes and the reserves, asked to the mayor in the order of the ages
const quarters = quartersOf(rules, units), age = (q: Quarter) => Math.min(...q.units.map((u) => units[u].age));
const wanted: { q: Quarter; age: number; item?: string }[] = quarters.map((q) => ({ q, age: age(q), item: q.units.map((u) => units[u].ground).find((g) => g) }));
const sortAt = (family: string, a: number) => rules.builds.filter((b) => b.grows?.family === family && b.age <= a && !b.planet).sort((x, y) => y.age - x.age)[0]?.id;
for (let a = 1, homes = 0, stores = 0; a <= 7; a++) {
  const more = (family: string, have: number, n: number) => {
    const sort = sortAt(family, a);
    for (let i = have; sort && i < n; i++) wanted.push({ q: { sort, cell: -1, units: [] }, age: a });
    return sort ? Math.max(have, n) : have;
  };
  homes = more("home", homes, Math.ceil(PEOPLE[a] / 30));
  stores = more("store", stores, Math.ceil(quarters.filter((q) => age(q) <= a).length / 5));
}
wanted.sort((a, b) => a.age - b.age || Number(!a.q.units.length) - Number(!b.q.units.length));
const plots: Plot[] = [], born: number[] = [], placed: Quarter[] = [], lost: string[] = [];
for (const w of wanted) {
  const plot = town.found(w.q.sort, w.age, w.item);
  if (!plot) {
    lost.push(`${w.q.sort} (âge ${w.age})`);
    continue;
  }
  born.push(w.age);
  placed.push({ ...w.q, cell: plots.push(plot) - 1 });
}
// a few plots more, so that the plan has a choice
for (let i = 0; i < 16; i++) {
  const sort = sortAt("craft", 7)!, plot = town.found(sort, 7);
  if (plot) plots.push(plot);
}
town.shape(plots);
const homePlot: Plot = { ...town.camp, start: town.camp, cells: [], items: new Set() };
const ways = town.walks([...plots, homePlot]), home = ways[plots.length];
const dropped = new Set(quarters.filter((q) => !placed.some((x) => x.units[0] === q.units[0] && q.units.length)).flatMap((q) => q.units));
const kept = units.map((u, i) => dropped.has(i) ? { ...u, takes: [], makes: [] } : u);

const results = WAYS.map(([way, title, text]) => {
  const l = layout(rules, kept, placed, plots, ways, home, born, way);
  const ages = [1, 2, 3, 4, 5, 6, 7].map((age) => ({ age, ...l.mean(age), flows: l.flows(age).map(([a, b, w, item]) => [a, b, Math.round(w * 100) / 100, name(item)]) }));
  const list = l.quarters.map((q, i) => ({
    plot: q.cell,
    x: plots[q.cell].x,
    y: plots[q.cell].y,
    born: q.units.length ? Math.min(...q.units.map((u) => units[u].age)) : born[i],
    sort: grows.get(q.sort)!.name,
    family: grows.get(q.sort)!.grows!.family ?? "",
    units: q.units.map((u) => [units[u].name, units[u].age]),
  }));
  return { way, title, text, quarters: list, ages };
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

const half = Math.ceil(Math.max(...plots.map((q) => Math.max(Math.abs(q.x - town.camp.x), Math.abs(q.y - town.camp.y))))) + 16;
const data = { land: land || "carte du début (bois-vallée)", camp: town.camp, map: town.picture(half), plots: plots.map((q) => q.cells.map((c) => [c.x, c.y])), results, counts, chain: [...chain.values()].sort((a, b) => b.w - a.w), families: FAMILY, missing };
const view = Deno.readTextFileSync(new URL("./view.html", import.meta.url));
const out = flag("out") ?? new URL(`../../notebook/plans/${land || "depart"}.html`, import.meta.url).pathname;
Deno.mkdirSync(out.replace(/\/[^/]*$/, ""), { recursive: true });
Deno.writeTextFileSync(out, view.replace("/*DATA*/null", () => JSON.stringify(data)));
await build();
console.log(`${units.length} blocks, ${placed.length} quarters placed; no quarter for: ${missing.join(", ") || "none"}; no plot for: ${lost.join(", ") || "none"}`);
console.log(mdTable(["way", "quarters", ...[1, 2, 3, 4, 5, 6, 7].map((a) => `age ${a}`), "> 50"], results.map((r) => [r.way, r.quarters.length, ...r.ages.map((a) => a.tiles), `${r.ages[6].far} %`])));
console.log(out);
