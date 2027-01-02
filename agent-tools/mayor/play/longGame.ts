/**
 * One long game of the simulated mayor, from an empty land (or a save) to as far as it goes, with a journal of its steps.
 *
 *   deno run -A --no-check agent-tools/mayor/play/longGame.ts <land> <folder> [--mayor=<id>] [--from=<save.json>] [--lastAge=9] [--stuck=2] [--blocked=1] [--minutes=<of game>] [--resume] [--set=<habit>=<n>,...]
 *
 * In the folder: `etapes.jsonl`, one line for each step passed (age, quest, research, stage of a monument) with when it
 * came and how long it took; `suivi.jsonl`, the city each minute; a save at each age (`age3.json`) and every five days.
 * Each line of `suivi.jsonl` also tells what the people do (`temps`, shares of the last looks), why some stand still
 * (`arrets`), the blocks ordered and given back for want of ground (`perdus`), the carriers and carters (`porteurs`), the seconds of the mayor's hands by job (`mains`), what the trains left (`trains`) and what the sites wait for (`chantiers`). `matieres.jsonl`, each
 * half day: for each item what was made, used, built in (the counters of the game leave that out) and what is there.
 * It stops when nothing was passed for `stuck` days of the game. It also stops (`BLOCAGE` in the channel) when a thing
 * the age needs, not held in enough and not waiting for a research, was made not once for `blocked` days of the game while
 * a workshop or post for it stood or was ordered all that time (0: never); `--resume` goes on, the count starts anew.
 * `echanges.jsonl` (agent-tools/mayor/play/longGame/trade.ts): the outposts, what they bring, and why a research stands still.
 * `constructions.jsonl` (longGame/builds.ts): each construction from its order to its end, read by read/buildTimes.ts.
 * `reserves.jsonl`, `ateliers.jsonl` and `commandes.jsonl` (robot/archive.ts) are read with `suivi.jsonl` by waits.ts.
 *
 * It tells how it goes in the channel, `canal.log` beside the folder, one for all the games: a line every half day of
 * the game (people, quests, share of the research of the age, what it waits for and since when, its reserves), `INACTIF`
 * when the mayor ordered nothing for a day (`suivi.jsonl` keeps each order with its reason), `ALERTE` when nothing was passed for a day, `ARRET` and `FIN`. A file named `stop` in the folder stops the game and saves it;
 * `--resume` goes on from the last save of the folder.
 */
import { said } from "../../../libs/engine/game/mayor/know/aside.ts";
import { basename, dirname } from "jsr:@std/path";
import { ageOf } from "../../../libs/engine/game/research/research.ts";
import { stageLack } from "../../../libs/engine/game/sites/building.ts";
import type { Brain } from "../../../libs/engine/game/mayor/brain.ts";
import { hopeless } from "../../../libs/engine/game/mayor/know/forecast.ts";
import { tryHabits } from "../../../libs/engine/game/mayor/know/habits.ts";
import { eachMoving, eachStored } from "../../../libs/engine/game/goods/holdings.ts";
import { currentObjective } from "../../../libs/engine/game/goals/objectives.ts";
import { placesOf } from "../../../libs/engine/game/conf.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { checkpointOf, playthrough } from "../../../libs/server/play/playthrough.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import type { Hands as Player } from "../../../libs/engine/game/mayor/act/hands.ts";
import { realWorld } from "../../../libs/server/play/world.ts";
import { flag, positional } from "../common.ts";
import { Archive, type Blocked, chainOf, jobsOf, WORK_EVERY } from "../../../apps/game-rules/tools/robot/archive.ts";
import { TradeLog } from "./longGame/trade.ts";
import { BuildLog } from "./longGame/builds.ts";

const [land, out] = positional();
if (land === undefined || !out) throw new Error("longGame.ts <land> <folder>");
const DAY = 1440, SAVED = 5, TOLD = DAY / 2, latest = `${out}/dernier.json`, resume = Deno.args.includes("--resume");
const start = flag("from") ?? (resume ? latest : undefined), from = start ? JSON.parse(Deno.readTextFileSync(start)) : undefined;
const stuck = Number(flag("stuck") ?? 2) * DAY, blockedAfter = Number(flag("blocked") ?? 1) * DAY, minutes = flag("minutes");

tryHabits(flag("set") ?? "");
const rules = await playRules(), world = realWorld(rules, undefined, undefined, land), t0 = performance.now();
Deno.mkdirSync(out, { recursive: true });
const write = (file: string, o: unknown) => Deno.writeTextFileSync(`${out}/${file}`, JSON.stringify(o) + "\n", { append: true });
const min = (s: number) => Math.round(s / 6) / 10;

/** One line for those who watch. */
const tell = (text: string) => {
  const line = `[${basename(out)}] ${text}`;
  Deno.writeTextFileSync(`${dirname(out)}/canal.log`, line + "\n", { append: true });
  console.log(line);
};
const asksStop = () => {
  try {
    return !!Deno.statSync(`${out}/stop`);
  } catch {
    return false;
  }
};
if (asksStop()) Deno.removeSync(`${out}/stop`);
/** The share of the researches of the age that are done. */
const studied = (s: GameState) => {
  const list = rules.unlocks.filter((u) => !u.auto && !u.start && ageOf(rules, u) === s.age);
  return Math.round(100 * list.filter((u) => s.unlocks.includes(u.id)).length / Math.max(1, list.length));
};

/** The steps the city has passed: "quete m_flax", "oeuvre hall1 2"... */
function passed(s: GameState): string[] {
  const works = s.placed.flatMap((q) => {
    const stages = rules.builds.find((b) => b.id === q.build)?.stages;
    return stages ? Array.from({ length: (q.stage ?? 0) + (q.built && (q.stage ?? 0) < stages.length ? 1 : 0) }, (_, i) => `oeuvre ${q.build} ${i + 1}`) : [];
  });
  return [`age ${s.age}`, ...s.done.map((id) => `quete ${id}`), ...s.unlocks.map((id) => `recherche ${id}`), ...works];
}

const shares = (o: Record<string, number>) => {
  const all = Object.values(o).reduce((n, v) => n + v, 0) || 1;
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(100 * v / all)]));
};

const archive = new Archive(write, blockedAfter), trade = new TradeLog(rules, write), builds = new BuildLog(rules, write);
let blocked: Blocked | undefined, P: Player | undefined, B: Brain, lostAt = 0, asks = 0, told = -1e9, alarmed = false, halted = false, barred = "", begin = -1, next = 0, day = -1, saved = -1, last = 0, aged = 0, heard = -1, acted = -1, idle = false;
/** Why people stand still, the most common first: "steelworks input_empty"... */
function halts(p: Player): Record<string, number> {
  const n = new Map<string, number>();
  for (const z of p.s.citizens) if (z.why && z.job !== null) {
    const key = `${p.at(z.job)?.build} ${z.why.code}`;
    n.set(key, (n.get(key) ?? 0) + 1);
  }
  return Object.fromEntries([...n].sort((a, b) => b[1] - a[1]).slice(0, 8));
}

/** The carriers: places, those who hold them, those without a load; the same for the carters of the mines and harvests. */
function porters(p: Player) {
  const of = (carts: boolean) => {
    const list = p.s.placed.filter((q) => q.built && p.def(q.build).role === "relay" && !!p.def(q.build).carry === carts), crew = list.flatMap((q) => p.crew(q.id));
    return { places: list.reduce((n, q) => n + placesOf(p.def(q.build), q), 0), gens: crew.length, vides: crew.filter((z) => z.why?.code === "nothing_to_carry").length };
  };
  return { relais: of(false), charrettes: of(true) };
}

/** What was made, used, built in, and what is there, of each item: [made, used, built, stock]. */
function goods(p: Player): Record<string, number[]> {
  const { produced, consumed } = p.s.stats, there = new Map<string, number>(), add = (id: string, n: number) => there.set(id, (there.get(id) ?? 0) + n);
  eachStored(p.s, add), eachMoving(p.s, add);
  return Object.fromEntries(Object.keys(produced).map((id) => {
    const made = produced[id], used = consumed[id] ?? 0, stock = there.get(id) ?? 0;
    return [id, [made, used, Math.max(0, made - used - stock), stock]];
  }));
}

/** What each train left at a stop, by thing, since the last line of the journal (looked at each second). */
const left: Record<string, number> = {}, loads = new Map<number, Record<string, number>>();
function ride(s: GameState): void {
  for (const t of s.mono?.trains ?? []) {
    const now: Record<string, number> = {}, was = loads.get(t.id) ?? {};
    for (const x of t.cargo) now[x.id] = (now[x.id] ?? 0) + x.n;
    for (const id in was) if (was[id] > (now[id] ?? 0)) left[id] = (left[id] ?? 0) + was[id] - (now[id] ?? 0);
    loads.set(t.id, now);
  }
}

/** Seconds the hands of the mayor gave to each thing since the last line: a job, or the wish they serve ("quest", "late"...). */
const given: Record<string, number> = {};
let handed = -1;
function handsOf(p: Player): void {
  const dt = handed < 0 ? 0 : p.s.time - handed, what = p.reason?.topic ?? "autre";
  handed = p.s.time;
  if (dt > 0) given[what] = (given[what] ?? 0) + dt;
}

const known = new Set<string>(), asked = new Map<string, number>();
/** The mayor and his habits, on the first line of each run. */
let mayor: string | undefined = [flag("mayor") ?? "builder", flag("set")].filter(Boolean).join(" ");
const sample = (p: Player) => write("matieres.jsonl", { t: min(p.s.time), age: p.s.age, hab: p.s.citizens.length, matieres: goods(p) });

/** The journal: between two decisions, and while the hands of the mayor are busy with a long one. */
function look(p: Player, b: Brain): void {
  const s = p.s;
  if (begin < 0) begin = last = s.time, aged = s.ageAt?.[s.age] ?? s.time, passed(s).forEach((x) => known.add(x));
  if (s.time < next) return;
  next = s.time + WORK_EVERY;
  const found = archive.look(p, b);
  if (found && !blocked) blocked = found, tell(`BLOCAGE à ${min(s.time)} min, H${s.age}, ${s.citizens.length} habitants : ${found.text}`);
  const reel = Math.round((performance.now() - t0) / 1000);
  for (const g of b.know.goals) if (!asked.has(`quete ${g.id}`)) asked.set(`quete ${g.id}`, s.time);
  if (s.research && !asked.has(`recherche ${s.research.unlock}`)) asked.set(`recherche ${s.research.unlock}`, s.time);
  for (const step of passed(s)) {
    if (known.has(step)) continue;
    known.add(step);
    const [sort, id, n] = step.split(" ");
    // `dure`: since it was first asked for (an age: since the one before); `ecart`: since the last step of any sort
    const since = sort === "age" ? aged : asked.get(step) ?? last;
    write("etapes.jsonl", { sort, id, ...(n ? { n: Number(n) } : {}), age: s.age, t: min(s.time), dure: min(s.time - since), ecart: min(s.time - last), hab: s.citizens.length, reel });
    if (sort === "age") tell(`AGE ${id} atteint à ${min(s.time)} min (${min(s.time - aged)} min pour l'âge d'avant), ${s.citizens.length} habitants, ${reel} s de calcul`), aged = s.time;
    last = s.time, alarmed = false;
  }
  if (Math.floor(s.time / 60) === day) return;
  day = Math.floor(s.time / 60);
  // what he ordered since the last line; a day without one order is an idle day
  if (acted < 0) acted = heard = s.time;
  const orders = b.choices.filter((c) => c.at > heard), did = orders.filter((c) => c.done);
  heard = Math.max(heard, ...orders.map((c) => c.at));
  if (did.length) {
    if (idle) tell(`REPRISE le maire commande à nouveau après ${min(did[0].at - acted)} min : ${did[0].what} (${did[0].why})`);
    acted = did.at(-1)!.at, idle = false;
  }
  const work = s.placed.find((q) => !q.built && p.def(q.build).stages), o = b.know.outlook;
  const refus = Object.values(b.know.daily.note.unsure).filter((a) => a.at > lostAt).map((a) => ({ pour: a.wish, item: a.item, dit: said(a) }));
  write("suivi.jsonl", {
    maire: mayor, bati: s.placed.filter((q) => q.built).length, refus, pense: Math.round(b.thought * 10) / 10,
    t: min(s.time), reel, age: s.age, hab: s.citizens.length, lits: b.know.beds(), libre: b.know.free(), quetes: s.done.length, rech: s.unlocks.length,
    quete: b.know.goals[0]?.id, depuis: min(b.know.told()), manque: b.lack, chemin: o?.path, cause: o?.links.find((l) => l.item === o.path.at(-1))?.cause,
    eteints: s.citizens.filter((z) => z.why?.code === "no_power").length, faim: s.citizens.filter((z) => z.why?.code === "hungry").length,
    oeuvre: work && { id: work.build, etape: (work.stage ?? 0) + 1, av: Math.round(work.progress * 100) / 100, manque: stageLack(s, rules, work) }, fige: min(s.time - last),
    ordres: orders.map((c) => ({ t: min(c.at), quoi: c.what, pour: c.why, fait: c.done, ...(c.lack ? { manque: c.lack } : {}) })), inactif: min(s.time - acted),
    perdus: p.quarters.lost.filter((x) => x.at > lostAt).map((x) => ({ t: min(x.at), quoi: x.what })), ...(s.mono?.trains.length ? { trains: { lignes: s.mono.lines.length, trains: s.mono.trains.length, livre: { ...left } } } : {}), temps: shares(b.know.daily.note.doing), arrets: halts(p), porteurs: porters(p), mains: Object.fromEntries(Object.entries(given).map(([k, v]) => [k, Math.round(v)])), metiers: jobsOf(p), chaine: chainOf(b), chantiers: Object.fromEntries([...p.quarters.owed()].filter(([id, n]) => n > p.have(id)).map(([id, n]) => [id, n - p.have(id)])),
  });
  lostAt = s.time, mayor = undefined;
  trade.look(s, p.world.view, Object.keys(b.know.memory.failed.list));
  for (const id in left) delete left[id];
  for (const id in given) delete given[id];
  const still = s.time - last, waits = `attend ${b.know.goals[0]?.id ?? "le monument"} depuis ${min(b.know.told())} min${b.lack ? `, il manque ${b.lack}` : ""}${o ? ` ; frein ${o.path.join(" < ")} (${o.links.find((l) => l.item === o.path.at(-1))?.cause})` : ""}`;
  const shut = rules.objectives.find((q) => q.id === currentObjective(s, rules, "minute")?.id);
  if (shut && shut.id !== barred && hopeless(b.know, shut)) barred = shut.id, tell(`ALERTE quête impossible ${shut.id} : aucun quartier ne peut prendre ce bloc, les quêtes suivantes attendent derrière`);
  if (still > DAY && !alarmed) alarmed = true, tell(`ALERTE rien depuis ${min(still)} min, ${min(s.time)} min, H${s.age} : ${waits}`);
  if (s.time - acted > DAY && !idle) idle = true, tell(`INACTIF le maire n'a rien commandé depuis ${min(s.time - acted)} min, ${min(s.time)} min, H${s.age}, ${b.know.free()} libres : ${waits}`);
  if (s.time - told >= TOLD) {
    told = s.time;
    sample(p);
    const most = rules.items.map((i) => [i.id, p.have(i.id)] as const).filter(([, n]) => n > 0).sort((a, c) => c[1] - a[1]).slice(0, 8);
    tell(`${min(s.time)} min, H${s.age}, ${s.citizens.length} hab. (${b.know.free()} libres), ${s.done.length} quêtes, recherche ${studied(s)} % ; ${waits} ; réserves ${most.map(([id, n]) => `${id} ${n}`).join(", ")}`);
  }
}

const run = playthrough(rules, world, {
  from,
  mayor: flag("mayor"),
  lastAge: Number(flag("lastAge") ?? 9),
  stuck: 1e6,
  log: builds.actions,
  onAge: (age: number, c: unknown) => Deno.writeTextFileSync(`${out}/age${age}.json`, JSON.stringify(c)),
  onStep: (p, b) => {
    P = p, B = b;
    look(p, b);
    const s = p.s;
    if (s.time >= asks) asks = s.time + 60, asksStop() && (halted = true);
    // (a step of the mayor may last more than a minute: the first look of each day saves it)
    const date = Math.floor(s.time / DAY);
    if (date === saved) return;
    saved = date;
    const save = JSON.stringify(checkpointOf(p, b));
    Deno.writeTextFileSync(latest, save);
    if (date % SAVED === 0) Deno.writeTextFileSync(`${out}/jour-${date}.json`, save);
  },
  watch: (s) => (ride(s), trade.watch(s), P && (handsOf(P), builds.watch(s, P), look(P, B))),
  stop: () => !!P && (halted || !!blocked || P.s.time - last > stuck || (!!minutes && P.s.time - begin > Number(minutes) * 60)),
});
const end = run.player.s;
builds.flush(end);
sample(run.player);
Deno.writeTextFileSync(latest, JSON.stringify(checkpointOf(run.player, B!)));
tell(`${halted ? "ARRET demandé" : blocked ? `ARRET blocage de ${blocked.item} depuis ${min(end.time - blocked.since)} min` : end.time - last > stuck ? `ARRET rien depuis ${min(end.time - last)} min` : "FIN"} à ${min(end.time)} min, H${end.age}, ${end.citizens.length} habitants, ${end.done.length} quêtes : attend ${B!.know.goals[0]?.id ?? "le monument"}, il manque ${B!.lack || "?"}`);
Deno.writeTextFileSync(`${out}/fin.json`, JSON.stringify(checkpointOf(run.player, B!)));
write("suivi.jsonl", { fin: run.result, t: min(run.player.s.time), rows: run.rows });
