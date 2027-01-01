/**
 * Why the first workshops the monument needs come late: minutes from "its researches are done" to "ordered", then to "built", and what the mayor said meanwhile.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/read/shopDelays.ts <round>...   (towns vallee1, mer1, montagne1)
 * Prints one line an age, with the minutes of each refusal (hands, no room, lacks...), then the things that lacked.
 */
import { problemOf } from "../planner/model.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { readState, exists } from "../common.ts";
import { loadHabits } from "../../../libs/engine/game/mayor/know/habits.ts";
const rules = await playRules(); loadHabits(rules);
const rd = (f: string) => Deno.readTextFileSync(f).split("\n").filter((l) => l).map((l) => JSON.parse(l));
const kinds = new Map(rules.builds.flatMap((b: any) => (b.grows?.kinds ?? []).map((k: any) => [`${b.id}.${k.id}`, k.gives?.work?.build ?? `${b.id}.${k.id}`])));
const by = new Map<number, number[][]>(), why = new Map<number, Map<string, number>>(), lack = new Map<string, number>();
for (const r of Deno.args) for (const t of ["vallee1", "mer1", "montagne1"]) {
  const d = `${r}/${t}`, E = rd(`${d}/etapes.jsonl`), C = rd(`${d}/commandes.jsonl`), V = rd(`${d}/suivi.jsonl`);
  for (let a = 3; a <= 6; a++) { if (!exists(`${d}/age${a + 1}.json`)) continue;
    const st = readState(`${d}/age${a}.json`)!, pb = problemOf(rules, st), t0 = st.time / 60, known = new Map(E.filter((e) => e.sort === "recherche").map((e) => [`study ${e.id}`, e.t]));
    for (const w of pb.works.filter((x) => x.sort === "shop")) {
      const evs = C.filter((e) => e.t >= t0 && kinds.get(`${e.build}.${e.kind}`) === w.trade), o = evs.find((e) => e.quoi === "commande")?.t, b = evs.find((e) => e.quoi === "bati")?.t;
      if (o === undefined || b === undefined) continue;
      const open = Math.max(t0, ...w.after.filter((x) => x.startsWith("study")).map((x) => known.get(x) ?? t0)), items = [...pb.shops.values()].filter((x) => x.trade === w.trade).map((x) => x.item);
      (by.get(a) ?? by.set(a, []).get(a)!).push([Math.max(0, o - open), b - o]);
      const m = why.get(a) ?? why.set(a, new Map()).get(a)!;
      for (const v of V) if (v.t > open && v.t <= o) { const said = (v.refus ?? []).filter((x: any) => items.includes(x.item)).map((x: any) => String(x.dit)); const s = said[0] ?? "rien dit"; const c = s.split(",")[0]; m.set(c, (m.get(c) ?? 0) + 1); if (c === "lacks" || c === "reserved") { const g = s.match(/attend ([a-z_]+)/)?.[1] ?? "?"; lack.set(g, (lack.get(g) ?? 0) + 1); } }
    } } }
const avg = (l: number[]) => (l.reduce((x, y) => x + y, 0) / l.length).toFixed(1);
for (const [a, l] of [...by].sort()) console.log(`age ${a}: ${l.length} ateliers ; ouvert → commandé ${avg(l.map((x) => x[0]))} min, commandé → bâti ${avg(l.map((x) => x[1]))} min ; `, [...why.get(a)!].sort((x, y) => y[1] - x[1]).slice(0, 9).map(([c, n]) => `${c} ${n}`).join(", "));
console.log("manque :", [...lack].sort((x, y) => y[1] - x[1]).slice(0, 14).map(([c, n]) => `${c} ${n}`).join(", "));
