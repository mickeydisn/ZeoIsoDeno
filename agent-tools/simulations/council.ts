/**
 * The town council: one game that goes on from barrier to barrier. A barrier is every 5th day, whatever the age; the
 * game ends with the age LAST. There every inhabitant writes its report (robot/census.ts), the council reads them, the mayor changes one
 * habit, goes back 3 days, plays them again, and the two plays are compared at the barrier. The better one goes on.
 *
 *   deno run -A agent-tools/simulations/council.ts <folder> [--from=<kept game>] [--to=<day>] [--land=<code>] [--set=<habit>=<n>,...] [--against=<other folder>] [--show] [--site=<name>] [--last=<age>] [--real=<minutes>] [--stuck] [--half=<tiles>]
 *   deno run -A agent-tools/simulations/council.ts <folder> --keep
 *
 * In the folder: jour-N.json (the game at the start of day N: the last 7 days, all of them with --real), barriere.json (the game at the barrier),
 * etapes.jsonl (each research and each day: what was picked, made, carried and used, and what the graph says: robot/ledger.ts), rapport.md, carte.png (cityMap.ts), bilan.json. `--to`: another day where it stops. `--against`: the table of both plays. `--show`: the saves of the
 * player follow the game (robot/councilSaves.ts). `--keep`: no play, the barrier of this folder is the one kept, shown to the player.
 * `--site`: the name of the place in those saves, for several games at once. `--last`: another age that ends the game.
 * `--half`: how far the land is known, when nothing is found near the start.
 * `--real`: minutes of the clock after which it stops. `--stuck`: it stops when the same quest waits for the same thing for more than a day.
 */
import { tryHabits } from "../../libs/engine/game/mayor/know/habits.ts";
import type { Mind } from "../../libs/engine/game/mayor/brain.ts";
import type { GameState } from "../../libs/engine/game/types.ts";
import { type AgeRow, type Checkpoint, checkpointOf, playthrough } from "../../apps/game-rules/tools/playthrough.ts";
import { Census } from "../../apps/game-rules/tools/robot/census.ts";
import { cityMap } from "../../apps/game-rules/tools/robot/cityMap.ts";
import { councilSaves } from "../../apps/game-rules/tools/robot/councilSaves.ts";
import { Journal } from "../../apps/game-rules/tools/robot/journal.ts";
import { mayorBook } from "../../apps/game-rules/tools/robot/mayorBook.ts";
import { parse } from "../../libs/engine/game/saves/save.ts";
import { Ledger } from "../../apps/game-rules/tools/robot/ledger.ts";
import { LAND, playRules } from "../../apps/game-rules/tools/robot/playRules.ts";
import { realWorld } from "../../apps/game-rules/tools/robot/world.ts";

/** Days between two councils; days kept; days played again, the same ones measured in both plays; the age that ends the game. */
const EVERY = 5, KEPT = 7, BACK = 3, LAST = 3;

const [dir, ...rest] = Deno.args, o = Object.fromEntries(rest.map((a) => a.replace(/^--/, "").split(/=(.*)/s).slice(0, 2)));
if (!dir) throw new Error("a folder is needed");
Deno.mkdirSync(dir, { recursive: true });
tryHabits(o.set ?? "");

const rules = await playRules(), land = o.land ?? LAND, site = o.site ?? land, world = realWorld(rules, o.half ? Number(o.half) : undefined, undefined, land);
if ("keep" in o) {
  const { save } = JSON.parse(Deno.readTextFileSync(`${dir}/barriere.json`)), saves = await councilSaves(site, land, false), s = parse(save).state!;
  saves.council(new Census(rules).day(s), save);
  await saves.end();
  Deno.exit();
}
const saves = "show" in o ? await councilSaves(site, land, !o.from) : null;
const census = new Census(rules), spans: { day: number; census: Census }[] = [], rows: AgeRow[] = [], days: Record<number, unknown> = {}, minds: Mind[] = [];
const from: Checkpoint | undefined = o.from && JSON.parse(Deno.readTextFileSync(o.from));
const to = Number(o.to ?? Infinity);
let day: number | undefined, over = false, turn = from?.mind?.daily.turn ?? 0;
const write = (name: string, text: string) => Deno.writeTextFileSync(`${dir}/${name}`, text);
/** How far the city is. */
const numbers = (s: GameState) => ({
  age: s.age, people: s.citizens.length, buildings: s.placed.filter((q) => q.built).length, research: s.unlocks.length, goals: s.done.length, stages: s.placed.reduce((n, q) => n + (q.stage ?? 0), 0),
  made: Math.round(Object.values(s.stats.produced).reduce((a, b) => a + b, 0)), ...spans[0].census.town(s).share,
});
const journal = new Journal(rules, dir);
let ledger: Ledger | undefined;
const run = playthrough(rules, world, {
  from,
  lastAge: Number(o.last ?? LAST),
  watch: (s) => {
    census.look(s);
    for (const x of spans) x.census.look(s);
  },
  onLack: (lack, seconds) => {
    census.lacked(lack, seconds);
    for (const x of spans) x.census.lacked(lack, seconds);
  },
  onRow: (r) => rows.push(r),
  stop: () => over,
  onStep: (p, brain) => {
    ledger ??= new Ledger(p, `${dir}/etapes.jsonl`);
    journal.look(p, brain);
    if (brain.daily.note.turn !== turn && (turn = brain.daily.note.turn)) minds.push({ ...brain.mind, daily: { ...brain.mind.daily, steps: {} } });
    // what it has no answer to is known only after the review
    const last = minds.at(-1);
    if (last) last.daily.unsure = brain.daily.note.unsure;
    if ("stuck" in o && journal.stuck) over = true;
    if (o.real && performance.now() > Number(o.real) * 60000) over = true; // minutes of the clock
    const now = census.day(p.s);
    if (day === undefined) spans.push({ day: day = now, census: new Census(rules) });
    if (now === day) return;
    day = now;
    const at = checkpointOf(p, brain);
    write(`jour-${now}.json`, JSON.stringify(at));
    saves?.step(at.save);
    days[now] = numbers(p.s);
    spans.push({ day: now, census: new Census(rules) });
    if (!o.real) for (const f of [...Deno.readDirSync(dir)]) if (/^jour-\d+\.json$/.test(f.name) && Number(f.name.match(/\d+/)![0]) <= now - KEPT) Deno.removeSync(`${dir}/${f.name}`);
    while (spans[0].day < now - BACK) spans.shift();
    over = now >= to || (to === Infinity && now % EVERY === 0);
  },
});
const s = run.player.s, whole = spans[0].census, t = whole.town(s), made = Object.fromEntries(Object.entries(s.stats.produced).map(([k, n]) => [k, Math.round(n)]));
journal.close(s);
ledger?.close("day", [`${census.day(s)} (en cours)`]);
const end = checkpointOf(run.player, run.brain);
saves?.council(census.day(s), end.save);
write("rapport.md", [census.report(s), ...mayorBook(minds, s, rules)].join("\n"));
Deno.writeFileSync(`${dir}/carte.png`, await cityMap(s, rules, world.water));
write("barriere.json", JSON.stringify(end));
const best = (m: Map<string, number>, all: number) => Object.fromEntries([...m].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, n]) => [k, Math.round(1000 * n / all) / 10]));
const sheet = {
  result: run.result, measured: `jours ${spans[0].day} à ${census.day(s)}`, minutes: Math.round(s.time / 60), ageAt: Object.fromEntries(Object.entries(s.ageAt ?? {}).map(([k, v]) => [k, Math.round(v / 60)])),
  ...numbers(s), days, mood: t.mood, walks: best(t.walks, t.all), waits: best(t.waits, t.all),
  lacks: Object.fromEntries([...whole.lacks].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => [k, Math.round(n / 6) / 10])), produced: made, rows, minds,
};
write("bilan.json", JSON.stringify(sheet, null, 1));
type Sheet = typeof sheet;
const table = (a: Sheet | null, b: Sheet) => {
  const lines: [string, (x: Sheet) => number | string][] = [
    ["Temps de jeu à la barrière (min)", (x) => x.minutes], ["Âge", (x) => x.age], ["Habitants", (x) => x.people], ["Bâtiments", (x) => x.buildings], ["Recherches", (x) => x.research],
    ["Étapes de monuments", (x) => x.stages], ["Objets produits", (x) => x.made], ["Travail (%)", (x) => x.work], ["Marche (%)", (x) => x.walk], ["Attente (%)", (x) => x.wait], ["Sans métier (%)", (x) => x.free], ["Humeur", (x) => x.mood],
  ];
  return [`| | ${a ? "avant | " : ""}après |`, `|---|${a ? "---|" : ""}---|`, ...lines.map(([name, of]) => `| ${name} | ${a ? `${of(a)} | ` : ""}${of(b)} |`)].join("\n");
};
if ("stuck" in o && journal.stuck) console.log(`BLOQUÉ : ${journal.stuck}`);
console.log(`${run.result}, jour ${census.day(s)}, mesuré ${sheet.measured}, fins d'âge ${JSON.stringify(sheet.ageAt)}\nmanque ${JSON.stringify(sheet.lacks)}\n${table(o.against ? JSON.parse(Deno.readTextFileSync(`${o.against}/bilan.json`)) : null, sheet)}`);
await saves?.end();
