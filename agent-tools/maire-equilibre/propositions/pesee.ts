/**
 * What the mayor's own count says of each outpost in the recorded towns: is it in sight, what lacks, its work for a piece
 * against the city's; and of each good, what lacks and what sleeps. The saves are read as they stand: no tick, no act, no
 * game. `--regles`: with the rules of regles/. `--avant`: keeps the figures of the rules
 * of the game as those before a pass. Four processes share the towns (`--part=`).
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/maire-equilibre/propositions/pesee.ts [--regles] [--round=<dossier>]
 */
import { Mayor, forMatch, mayorConfig } from "../../../libs/engine/game/mayor/mayor.ts";
import { HABITS } from "../../../libs/engine/game/mayor/know/habits.ts";
import { parse } from "../../../libs/engine/game/saves/save.ts";
import { canOpen } from "../../../libs/engine/game/trade/outposts.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { Player } from "../../../libs/server/play/player.ts";
import { realWorld } from "../../../libs/server/play/world.ts";
import { ACTUELLES, ICI, RACINE } from "./lib/regles.ts";
import { ecrire, moyenne } from "./lib/villes.ts";

const flag = (n: string) => Deno.args.find((a) => a.startsWith(`--${n}`)), propose = !!flag("regles");
const tour = `${RACINE}agent-tools/maire-equilibre/parties/runs/${flag("round")?.split("=")[1] ?? "tournee-16-reprises"}/`;
// (with the settings of the mayor, which reglesDe leaves out)
Deno.env.set("REGLES", propose ? `${ICI}regles/` : ACTUELLES);
const rules = await playRules(), cartes = JSON.parse(Deno.readTextFileSync(`${tour}cartes.json`));
const part = Number(flag("part")?.split("=")[1] ?? -1), PARTS = 4;
const DATES = ["age4", "age5", "age6", "age7"];
type Vu = { ville: string; date: string; age: number; village: string; etat: string; deal: string; manque: number; donner: number; travail: number; enVille: number; trajet: number; cases: number; vaut: boolean };
type Bien = { date: string; id: string; manque: number; garde: number; stock: number; travail: number };
let vus: Vu[] = [], biens: Bien[] = [];
for (const [ville, terre] of part < 0 ? [] : (Object.entries(cartes) as [string, string][]).filter((_, i) => i % PARTS === part)) {
  const world = realWorld(rules, undefined, undefined, terre);
  for (const date of DATES) {
    let from;
    try { from = JSON.parse(Deno.readTextFileSync(`${tour}${ville}/${date}.json`)); } catch { continue; }
    const p = new Player(rules, world), brain = new Mayor(forMatch(rules, mayorConfig(rules, "builder")), p), back = parse(from.save);
    if (!back.state) throw new Error(`${ville} ${date}`);
    p.s = back.state, p.pos = from.pos;
    if (from.mind) brain.mind = from.mind;
    const k = brain.know;
    k.look();
    for (const { id } of rules.items) biens.push({ date, id, manque: k.trades.lack(id), garde: k.keep(id), stock: p.stored(id), travail: k.trades.work(id) });
    for (const v of k.trades.villages()) {
      if (v.def.age > p.s.age) continue;
      const etat = p.s.tradeRoads?.[v.def.id] ? "ouverte" : canOpen(p.s, rules, v.def.id, world.view)?.code ?? "payable";
      for (const x of v.def.exchanges) {
        const o = k.trades.offer(v.def, x);
        // the count of lever/villages.ts: the price shared between the pieces that lack, and the wait, against a workshop to build
        const T = rules.settings.trade!, prix = [...p.s.tradeRoads?.[v.def.id] ? [] : v.def.road, ...T.grow.slice(o.now - 1, o.size - 1).flat()].reduce((n, c) => n + c.n * k.trades.work(c.id), 0);
        const lack = k.trades.lack(o.give), n = Math.max(1, Math.min(lack, o.flow * HABITS.demand.minutes)), delai = (m: number) => 1 + 60 * m / HABITS.lever.patience;
        const vaut = etat !== "in_fog" && lack > 0 && o.flow > 0 && (o.size === o.now || p.s.age >= T.growFrom) && (o.work + prix / n) * delai(HABITS.know.setupMinutes + o.minutes) < k.trades.work(o.give) * delai(HABITS.know.setupMinutes);
        vus.push({ vaut, ville, date, age: p.s.age, village: v.def.id, etat, deal: o.deal, manque: k.trades.lack(o.give), donner: k.trades.spare(o.want), travail: o.work, enVille: k.trades.work(o.give), trajet: o.minutes, cases: v.d });
      }
    }
  }
}
if (part >= 0) {
  console.log(JSON.stringify({ vus, biens }));
  Deno.exit();
}
const parts = await Promise.all(Array.from({ length: PARTS }, async (_, i) => {
  const { stdout, success } = await new Deno.Command(Deno.execPath(), { args: ["run", "-A", "--no-lock", "--no-check", "--config", `${RACINE}deno.json`, import.meta.filename!, ...Deno.args, `--part=${i}`], stderr: "inherit" }).output();
  if (!success) throw new Error(`part ${i}`);
  return JSON.parse(new TextDecoder().decode(stdout));
}));
vus = parts.flatMap((x) => x.vus), biens = parts.flatMap((x) => x.biens);
// (a good that cannot be made is written null)
for (const v of vus) v.travail ??= Infinity, v.enVille ??= Infinity;
const garde = propose || !!flag("avant");
if (garde) ecrire(propose ? "biens-apres.json" : "biens.json", DATES.flatMap((date) => rules.items.map(({ id }) => {
  const l = biens.filter((b) => b.date === date && b.id === id), fini = l.filter((b) => b.travail !== null);
  return { date, id, manque: moyenne(l.map((b) => b.manque)), dort: moyenne(l.map((b) => Math.max(0, b.stock - b.garde))), travail: fini.length ? moyenne(fini.map((b) => b.travail)) : null, villes: l.filter((b) => b.manque > 0).length };
})));
if (garde) ecrire(propose ? "pesee-apres.json" : "pesee.json", vus.filter((v) => v.vaut).map(({ ville, date, village, deal }) => ({ ville, date, village, deal, vaut: true })));
const cles = [...new Set(vus.map((v) => `${v.village} ${v.deal}`))], r = (n: number) => Math.round(10 * n) / 10;
console.log("village échange | villes-âges vus, dans le brouillard, ouverts, avec un manque, à donner, moins cher qu'en ville, qui valent leur route | travail / en ville (min par pièce), trajet (min), cases");
for (const c of cles) {
  const l = vus.filter((v) => `${v.village} ${v.deal}` === c), n = (f: (v: Vu) => boolean) => l.filter(f).length, fini = l.filter((v) => v.travail < Infinity && v.enVille < Infinity);
  console.log(`${c} | ${l.length}, ${n((v) => v.etat === "in_fog")}, ${n((v) => v.etat === "ouverte")}, ${n((v) => v.manque > 0)}, ${n((v) => v.donner > 0)}, ${n((v) => v.travail < v.enVille)}, ${n((v) => v.vaut)} | ${r(moyenne(fini.map((v) => v.travail)))} / ${r(moyenne(fini.map((v) => v.enVille)))}, ${r(moyenne(l.map((v) => v.trajet)))}, ${Math.round(moyenne(l.map((v) => v.cases)))}`);
}
for (const date of DATES) {
  const l = vus.filter((v) => v.date === date), villes = new Set(l.map((v) => v.ville)), jeunes = l.filter((v) => v.vaut && rules.neighbours!.find((x) => x.id === v.village)!.age >= 4);
  console.log(`${date} : villes où un village des âges 4 à 7 vaut sa route ${new Set(jeunes.map((v) => v.ville)).size}/${villes.size}, échanges valables par ville ${r(l.filter((v) => v.vaut).length / villes.size)}`);
}
