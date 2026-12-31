/**
 * Are the goods used evenly? Reads the histories of several games at once and compares, age by age, what was used of each
 * good with the others of its level (1 gathered, 2 made of level 1, and so on: agent-tools/mayor/read/resources/levels.ts). No game is played.
 *   deno run -A --no-check agent-tools/mayor/read/resources.ts <round folder or save.json>... [--age=5] [--level=3] [--out=<report.md>]
 * "Used" is what was had less what still lies somewhere: the counter of the game leaves out what the quarters are built of.
 * The rest of the counter is workshops, sites, researches, meals, fuel. Only the ages played to their end count.
 * Prints the balance of each level and age, the trends, the actions; `--out` also writes the table of every good.
 */
import { eventsOf, itemsOf, seriesOf } from "../../../libs/engine/game/history/read.ts";
import type { History } from "../../../libs/engine/game/history/types.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { flag, positional, readState } from "../common.ts";
import { type Good, goodsOf } from "./resources/levels.ts";

/** Times the median of its level: above or below, the good stands out; the share of the games that must agree. */
const FAR = 3, AGREE = 0.75;

interface Game {
  name: string;
  /** For each age played to its end: pieces used and made of each good, actions by type, minutes. */
  ages: Map<number, { used: Map<string, number>; made: Map<string, number>; grown: Map<string, number>; lost: Map<string, number>; deeds: Map<string, number>; minutes: number }>;
}

const exists = (path: string) => {
  try {
    return !!Deno.statSync(path);
  } catch {
    return false;
  }
};
function savesOf(path: string): string[] {
  if (path.endsWith(".json")) return [path];
  if (exists(`${path}/fin.json`)) return [`${path}/fin.json`];
  return [...Deno.readDirSync(path)].filter((e) => e.isDirectory && exists(`${path}/${e.name}/fin.json`)).map((e) => `${path}/${e.name}/fin.json`).sort();
}
const add = (m: Map<string, number>, k: string, n: number) => m.set(k, (m.get(k) ?? 0) + n);

/** `built`: the goods asked by a building; of the others, what the counter does not know of was thrown away. */
function gameOf(file: string, built: (item: string) => boolean): Game {
  const h: History | undefined = readState(file)?.history, name = file.replace(/\/fin\.json$/, "").split("/").at(-1)!;
  if (!h || h.from > 60) throw new Error(`${file}: no history since the start of the game`);
  const ups = eventsOf(h).filter((e) => e[1] === "age").map((e) => e[0]), ages: Game["ages"] = new Map();
  ups.forEach((end, i) => {
    const start = ups[i - 1] ?? 0, used = new Map<string, number>(), made = new Map<string, number>(), grown = new Map<string, number>(), lost = new Map<string, number>(), deeds = new Map<string, number>();
    for (const item of itemsOf(h)) {
      let before = 0;
      for (const p of seriesOf(h, item)) {
        const lies = p.stock + p.moving, gone = p.made + before - lies;
        before = lies;
        // a sample over the change of age is shared by the time in each
        const part = p.dt ? Math.max(0, Math.min(end, p.t) - Math.max(start, p.t - p.dt)) / p.dt : 0;
        if (!part) continue;
        add(made, item, p.made * part), add(used, item, (built(item) ? gone : p.used) * part);
        add(built(item) ? grown : lost, item, (gone - p.used) * part);
      }
      // (more came back than was used: a paving taken up; `lost` keeps its sign, one age makes up for another)
      for (const m of [used, grown]) m.set(item, Math.max(0, m.get(item) ?? 0));
    }
    for (const [t, , type, , n] of h.log) if (t >= start && t < end) add(deeds, type, type === "path" || type === "road" ? 1 : n);
    ages.set(i + 1, { used, made, grown, lost, deeds, minutes: (end - start) / 60 });
  });
  return { name, ages };
}

const median = (x: number[]) => {
  const s = [...x].sort((a, b) => a - b), m = s.length >> 1;
  return !s.length ? 0 : s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const mean = (x: number[]) => x.length ? x.reduce((a, b) => a + b, 0) / x.length : 0;
/** How many goods used alike would weigh as much as these: 1 when one takes all, their number when all are equal. */
const alike = (x: number[]) => {
  const sum = x.reduce((a, b) => a + b, 0);
  return sum ? 1 / x.reduce((n, v) => n + (v / sum) ** 2, 0) : 0;
};

const files = positional().flatMap(savesOf);
if (!files.length) throw new Error("resources.ts <round folder or save.json>...");
const rules = await playRules(), goods = goodsOf(rules), games = files.map((f) => gameOf(f, (item) => (goods.get(item)?.uses.sites ?? 0) > 0));
const onlyAge = Number(flag("age") ?? 0), onlyLevel = Number(flag("level") ?? 0);
const useful = (g: Good) => g.uses.recipes + g.uses.sites + g.uses.studies > 0 || g.uses.food;
const n0 = (n: number) => Math.round(n).toLocaleString("fr-FR").replace(/\s/g, " "), pct = (n: number) => `${Math.round(100 * n)} %`;
const times = (n: number) => n >= 10 ? `×${Math.round(n)}` : `×${(Math.round(n * 10) / 10).toString().replace(".", ",")}`;

interface Row { good: Good; used: number; made: number; grown: number; lost: number; share: number; ratio: number; high: number; low: number }
/** The goods of a level in an age, the most used first. `high`, `low`: share of the games where it is far above or below the median. */
function rowsOf(level: number, age: number): Row[] {
  const list = [...goods.values()].filter((g) => g.level === level && g.age <= age && useful(g)), played = games.flatMap((g) => g.ages.get(age) ?? []);
  const middles = played.map((p) => median(list.map((g) => p.used.get(g.id) ?? 0).filter((n) => n >= 1)));
  const rows = list.map((good) => {
    const each = played.map((p) => p.used.get(good.id) ?? 0);
    return { good, used: mean(each), made: mean(played.map((p) => p.made.get(good.id) ?? 0)), grown: mean(played.map((p) => p.grown.get(good.id) ?? 0)), lost: mean(played.map((p) => p.lost.get(good.id) ?? 0)), share: 0, ratio: 0, high: each.filter((n, i) => n > FAR * middles[i]).length / played.length, low: each.filter((n, i) => n < middles[i] / FAR).length / played.length };
  });
  const all = rows.reduce((n, r) => n + r.used, 0), mid = median(rows.map((r) => r.used).filter((n) => n >= 1));
  for (const r of rows) r.share = all ? r.used / all : 0, r.ratio = mid ? r.used / mid : 0;
  return rows.sort((a, b) => b.used - a.used);
}

const lastAge = Math.max(...games.flatMap((g) => [...g.ages.keys()])), top = Math.max(...[...goods.values()].filter((g) => g.age <= lastAge && useful(g)).map((g) => g.level));
const ages = Array.from({ length: lastAge }, (_, i) => i + 1).filter((a) => !onlyAge || a === onlyAge), levels = Array.from({ length: top }, (_, i) => i + 1).filter((l) => !onlyLevel || l === onlyLevel);
const table = new Map(levels.flatMap((l) => ages.map((a) => [`${l} ${a}`, rowsOf(l, a)] as const)));
const count = (a: number) => games.filter((g) => g.ages.has(a)).length;

const out = [`# Équilibre des ressources, ${games.length} parties`, `Parties menées au bout de chaque âge : ${ages.map((a) => `âge ${a} : ${count(a)}`).join(", ")}.`];
out.push("## Équilibre par niveau et par âge\n\nPièces consommées (moyenne d'une partie), la ressource qui domine, et « autant que x sur n » : x ressources à égalité pèseraient autant que les n utilisables.");
out.push([`| Niveau | ${ages.map((a) => `Âge ${a}`).join(" | ")} |`, `|---|${ages.map(() => "---|").join("")}`, ...levels.map((l) =>
  `| ${l} | ${ages.map((a) => {
    const rows = table.get(`${l} ${a}`)!, all = rows.reduce((n, r) => n + r.used, 0);
    return all >= 1 ? `${n0(all)} ; ${rows[0].good.name} ${pct(rows[0].share)} ; ${(Math.round(10 * alike(rows.map((r) => r.used))) / 10).toString().replace(".", ",")} sur ${rows.length}` : "–";
  }).join(" | ")} |`)].join("\n"));

const why = ({ uses: u }: Good) => `${u.recipes} recettes, ${u.sites} chantiers, ${u.studies} recherches${u.food ? ", repas" : ""}`;
const spread = (good: Good, of: (r: Row) => boolean) => ages.filter((a) => table.get(`${good.level} ${a}`)!.some((r) => r.good === good && of(r)));
const line = (good: Good, at: number[]) => `| ${good.level} | ${good.name} | ${at.join(", ")} | ${at.map((a) => {
  const r = table.get(`${good.level} ${a}`)!.find((x) => x.good === good)!;
  return `${n0(r.used)} (${times(r.ratio)})`;
}).join(", ")} | ${why(good)} |`;
const shown = [...goods.values()].filter((g) => levels.includes(g.level) && useful(g)).sort((a, b) => a.level - b.level);
const trend = (title: string, of: (r: Row) => boolean) => {
  const rows = shown.map((g) => ({ g, at: spread(g, of) })).filter((x) => x.at.length);
  out.push(`## ${title}\n\n${rows.length ? ["| Niveau | Ressource | Âges | Consommé (fois la médiane du niveau) | Usages dans les règles |", "|---|---|---|---|---|", ...rows.map((x) => line(x.g, x.at))].join("\n") : "Aucune."}`);
};
trend(`Trop utilisées : plus de ${FAR} fois la médiane de leur niveau, dans au moins ${pct(AGREE)} des parties`, (r) => r.high >= AGREE && r.used >= 1);
trend(`Peu utilisées : moins d'un tiers de la médiane, dans au moins ${pct(AGREE)} des parties`, (r) => r.low >= AGREE);

const whole = (g: Good, of: "used" | "made" | "grown" | "lost") => ages.reduce((n, a) => n + (table.get(`${g.level} ${a}`)!.find((r) => r.good === g)?.[of] ?? 0), 0);
const left = shown.map((g) => ({ g, used: whole(g, "used"), made: whole(g, "made") })).filter((x) => x.made >= 50 && x.used < x.made / 2).sort((a, b) => b.made - b.used - (a.made - a.used));
out.push(`## Surtout en stock ou jetées : moins de la moitié de ce qui est fait a servi avant l'âge 7\n\n${left.length ? ["| Niveau | Ressource | Fait | Consommé | Jeté |", "|---|---|---|---|---|", ...left.map((x) => `| ${x.g.level} | ${x.g.name} | ${n0(x.made)} | ${n0(x.used)} (${pct(x.used / x.made)}) | ${n0(Math.max(0, whole(x.g, "lost")))} |`)].join("\n") : "Aucune."}`);

const deeds = [...new Set(games.flatMap((g) => [...g.ages.values()].flatMap((p) => [...p.deeds.keys()])))].map((k) => ({ k, by: ages.map((a) => mean(games.flatMap((g) => g.ages.get(a) ?? []).map((p) => p.deeds.get(k) ?? 0))) })).sort((a, b) => b.by.reduce((x, y) => x + y, 0) - a.by.reduce((x, y) => x + y, 0)).slice(0, 14);
out.push(`## Actions par âge (moyenne d'une partie)\n\n| Action | ${ages.map((a) => `Âge ${a}`).join(" | ")} |\n|---|${ages.map(() => "---|").join("")}\n${[`| (minutes) | ${ages.map((a) => n0(mean(games.flatMap((g) => g.ages.get(a)?.minutes ?? [])))).join(" | ")} |`, ...deeds.map((d) => `| ${d.k} | ${d.by.map(n0).join(" | ")} |`)].join("\n")}`);
console.log(out.join("\n\n"));

const file = flag("out");
if (file) {
  for (const l of levels) {
    out.push(`## Niveau ${l}, toutes les ressources\n\nConsommé par âge (part du niveau).\n\n| Ressource | dès l'âge | ${ages.map((a) => `Âge ${a}`).join(" | ")} | Total | Fait | Part bâtie dans les quartiers | Jeté | Usages |\n|---|---|${ages.map(() => "---|").join("")}---|---|---|---|---|\n${shown.filter((g) => g.level === l && g.age <= lastAge).sort((a, b) => whole(b, "used") - whole(a, "used")).map((g) =>
      `| ${g.name} | ${g.age} | ${ages.map((a) => {
        const r = table.get(`${l} ${a}`)!.find((x) => x.good === g);
        return r ? `${n0(r.used)} (${pct(r.share)})` : "";
      }).join(" | ")} | ${n0(whole(g, "used"))} | ${n0(whole(g, "made"))} | ${pct(whole(g, "used") ? Math.min(1, whole(g, "grown") / whole(g, "used")) : 0)} | ${n0(Math.max(0, whole(g, "lost")))} | ${why(g)} |`).join("\n")}`);
  }
  Deno.writeTextFileSync(file, out.join("\n\n") + "\n");
}
