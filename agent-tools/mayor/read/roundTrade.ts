/**
 * A round measured for the balance: length of each age against another round, what the outposts brought (`echanges.jsonl`,
 * agent-tools/mayor/play/longGame/trade.ts), and which things kept a research waiting. In French; `--json=<file>` also writes the figures.
 *   deno run -A --no-check agent-tools/mayor/read/roundTrade.ts <round> [<older round>] [--json=<file>]
 */
import { playRules } from "../../../libs/server/play/playRules.ts";
import { flag, positional, readState } from "../common.ts";
import { itemName, read } from "../journals.ts";

interface Look {
  t: number;
  age: number;
  comptoirs: number;
  ouverts: { id: string; taille: number; rang: number; relie: boolean; train: boolean; ligne: boolean; marchands: number; marche: string[] }[];
  venu: Record<string, { voyages: number; paye: number; recu: number }>;
  sansVoie: string[];
  attente: Record<string, number>;
}
const [round, older] = positional(), rules = await playRules(), AGES = [1, 2, 3, 4, 5, 6];
if (!round) throw new Error("roundTrade.ts <round> [<older round>]");
const mean = (x: number[]) => x.length ? x.reduce((a, b) => a + b, 0) / x.length : 0, r0 = (n: number) => String(Math.round(n)), pct = (n: number) => `${Math.round(100 * n)} %`;
const table = (head: string[], rows: (string | number)[][]) => `| ${head.join(" | ")} |\n|${head.map(() => "---|").join("")}\n${rows.map((r) => `| ${r.join(" | ")} |`).join("\n")}\n`;
const towns = (dir: string) => [...Deno.readDirSync(dir)].filter((e) => e.isDirectory).map((e) => e.name).sort();
/** Minutes each age lasted, the ages passed only. */
function lengths(dir: string): Record<string, number[]> {
  return Object.fromEntries(towns(dir).map((n) => {
    const ups = read<{ sort: string; id: string; t: number }>(`${dir}/${n}/etapes.jsonl`).filter((e) => e.sort === "age").map((e) => e.t);
    return [n, ups.map((t, i) => t - (ups[i - 1] ?? 0))];
  }));
}
const now = lengths(round), was = older ? lengths(older) : {}, col = (l: Record<string, number[]>, a: number) => Object.values(l).flatMap((x) => x[a - 1] ?? []);
const show = (x: number[]) => x.length ? `${r0(mean(x))} (${r0(Math.min(...x))} à ${r0(Math.max(...x))})` : "–";
console.log("## Durée des âges, en minutes\n\n" + table(["", ...AGES.map((a) => `Âge ${a}`)], [
  ...Object.entries(now).map(([n, x]) => [n, ...AGES.map((a) => x[a - 1] === undefined ? "–" : r0(x[a - 1]))]),
  ["moyenne", ...AGES.map((a) => show(col(now, a)))], ...(older ? [["tournée d'avant", ...AGES.map((a) => show(col(was, a)))]] : []),
]));

const out: Record<string, unknown> = { ages: now, avant: was };
interface Village { villes: Set<string>; ouvert: number[]; voyages: number; train: number; taille: number }
const vill = new Map<string, Village>(), deals = new Map<string, { villes: Set<string>; voyages: number; paye: number; recu: number; on: number }>(), stop = new Map<string, { s: number; towns: Set<string> }>(), way = new Map<string, Set<string>>();
const rows: (string | number)[][] = [], per: Record<string, unknown> = {};
for (const n of towns(round)) {
  const looks = read<Look>(`${round}/${n}/echanges.jsonl`), seen = new Map<string, number>(), on = new Map<string, boolean>();
  let got = 0, trips = 0, byTrain = 0, flips = 0, wait = 0, merchants = 0;
  for (const l of looks) {
    for (const o of l.ouverts) {
      if (!seen.has(o.id)) seen.set(o.id, l.t);
      const v = vill.get(o.id) ?? { villes: new Set(), ouvert: [], voyages: 0, train: 0, taille: 0 };
      vill.set(o.id, v), v.villes.add(n), v.taille = Math.max(v.taille, o.taille), v.train += o.train ? 1 : 0;
      for (const m of rules.neighbours!.find((x) => x.id === o.id)!.exchanges.map((x) => `${x.want.id}>${x.give.id}`)) {
        const key = `${o.id} ${m}`, is = o.marche.some((x) => x.split(" ")[0] === m);
        if (on.has(key) && on.get(key) !== is) flips++;
        if (is) deal(key).on++, deal(key).villes.add(n);
        on.set(key, is);
      }
    }
    merchants = Math.max(merchants, l.ouverts.reduce((a, o) => a + o.marchands, 0));
    for (const [k, b] of Object.entries(l.venu)) {
      got += b.recu, trips += b.voyages;
      const [id, d] = k.split(" ");
      if (d.startsWith("train>")) byTrain += b.recu;
      if (vill.get(id)) vill.get(id)!.voyages += b.voyages;
      const x = deal(k);
      x.voyages += b.voyages, x.paye += b.paye, x.recu += b.recu, x.villes.add(n);
    }
    for (const [k, s] of Object.entries(l.attente)) {
      const [u, item, why] = k.split(" "), key = `${item} ${why}`, w = stop.get(key) ?? { s: 0, towns: new Set() };
      stop.set(key, w), w.s += s, w.towns.add(`${n}/${u}`), wait += s;
    }
    for (const k of l.sansVoie) way.set(n, (way.get(n) ?? new Set()).add(k));
  }
  const traded = readState(`${round}/${n}/fin.json`)?.stats.traded ?? {}, sum = Object.values(traded).reduce((a, b) => a + b, 0);
  for (const [id, t] of seen) vill.get(id)!.ouvert.push(t);
  rows.push([n, seen.size, [...seen.values()].map(r0).join(", ") || "–", trips, r0(got), r0(byTrain), merchants, flips, r0(wait / 60), way.get(n)?.size ?? 0]);
  per[n] = { ouverts: Object.fromEntries(seen), voyages: trips, recu: got, train: byTrain, total: sum, bascules: flips, attente: wait / 60, sansVoie: [...way.get(n) ?? []], traded };
}
function deal(key: string) {
  const d = deals.get(key) ?? { villes: new Set<string>(), voyages: 0, paye: 0, recu: 0, on: 0 };
  deals.set(key, d);
  return d;
}
console.log("## Les échanges, ville par ville\n\n" + table(["Ville", "Routes ouvertes", "Ouvertes à (min)", "Voyages", "Pièces reçues", "dont par train", "Marchands au plus", "Échanges ouverts puis fermés", "Recherche arrêtée (min)", "Voies non trouvées"], rows));
const name = (id: string) => itemName(rules, id), said = (k: string) => {
  const [id, d] = k.split(" "), [w, g] = d.split(">");
  return `${rules.neighbours!.find((v) => v.id === id)?.name ?? id} : ${w === "train" ? "par train" : name(w)} → ${name(g)}`;
};
console.log("## Les avant-postes\n\n" + table(["Avant-poste", "Âge", "Villes", "Ouvert à (min)", "Voyages", "Taille au plus"], rules.neighbours!.map((v) => {
  const x = vill.get(v.id);
  return [v.name, v.age, x?.villes.size ?? 0, x ? show(x.ouvert) : "–", x?.voyages ?? 0, x?.taille ?? "–"];
})));
console.log("## Les échanges faits\n\n" + table(["Échange", "Villes", "Voyages", "Donné", "Reçu", "Relevés ouverts"], [...deals].sort((a, b) => b[1].recu - a[1].recu).map(([k, d]) => [said(k), d.villes.size, d.voyages, r0(d.paye), r0(d.recu), d.on])));
const total = [...stop.values()].reduce((a, w) => a + w.s, 0), list = [...stop].sort((a, b) => b[1].s - a[1].s).slice(0, 25);
console.log("## Ce qui arrête une recherche\n\n" + table(["Bien", "Raison", "Minutes, toutes villes", "Part", "Recherches touchées"], list.map(([k, w]) => {
  const [item, why] = k.split(" ");
  return [name(item), why, r0(w.s / 60), pct(w.s / total), w.towns.size];
})));
const file = flag("json");
if (file) Deno.writeTextFileSync(file, JSON.stringify({ ...out, villes: per, echanges: Object.fromEntries([...deals].map(([k, d]) => [k, { ...d, villes: d.villes.size }])), attente: Object.fromEntries([...stop].map(([k, w]) => [k, { min: w.s / 60, n: w.towns.size }])) }));
