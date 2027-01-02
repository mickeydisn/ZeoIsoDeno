/**
 * The mayor put before frozen cities (tests/moments/): it plays a few minutes of game in each, always the same ones.
 * Every order it gives is written down; the same code gives the same orders, so a change that must not touch its play
 * is checked in about a minute. A change that must is measured the same way: what each city has at the end.
 *
 *   deno run -A --no-check agent-tools/mayor/check/moments.ts [--minutes=<of game>] [--mayor=<id>] [--only=<name>,...] [--jobs=<n>] [--out=<folder>] [--against=<folder>] [--set=<habit>=<n>,...] [--keep]
 *
 * It compares with tests/moments/empreintes.json, for as many minutes; `--keep` writes that file. `--out`: the orders
 * of each city, one a line, its numbers, and in `.appris` its choices (with those that came just behind) and what it learnt. `--against`: such a folder of another play: the first order that differs, and both numbers.
 * `--set`: other habits (know/habits.ts), to see what they change; the last line adds up all the cities, before and after.
 */
import type { Action, GameState } from "../../../libs/engine/game/types.ts";
import { tryHabits } from "../../../libs/engine/game/mayor/know/habits.ts";
import { type Checkpoint, playthrough } from "../../../libs/server/play/playthrough.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { realWorld } from "../../../libs/server/play/world.ts";

const MINUTES = 3, JOBS = 8;
const DIR = new URL("../../../apps/game-rules/tests/moments/", import.meta.url).pathname, PRINTS = `${DIR}empreintes.json`;

/** What a city has: enough to say which of two plays went farther. */
interface Numbers {
  quetes: number;
  recherches: number;
  habitants: number;
  batiments: number;
  etapes: number;
  faim: number;
  sansMetier: number;
}
interface Played {
  print: string;
  orders: number;
  numbers: Numbers;
}

const numbers = (s: GameState): Numbers => ({
  quetes: s.done.length,
  recherches: s.unlocks.length,
  habitants: s.citizens.length,
  batiments: s.placed.filter((q) => q.built).length,
  etapes: s.placed.reduce((n, q) => n + (q.stage ?? 0), 0),
  faim: s.citizens.filter((z) => z.why?.code === "hungry").length,
  sansMetier: s.citizens.filter((z) => z.job === null).length,
});

/** One city, played for so many minutes. */
async function play(name: string, land: string, minutes: number, out?: string, mayor?: string): Promise<Played> {
  const rules = await playRules(), world = realWorld(rules, undefined, undefined, land), log: Action[] = [];
  const from: Checkpoint | undefined = name === "a0-debut" ? undefined : JSON.parse(await new Response(Deno.openSync(`${DIR}${name}.json.gz`).readable.pipeThrough(new DecompressionStream("gzip"))).text());
  const { player, brain } = playthrough(rules, world, { from, lastAge: 6, minutes, log, mayor });
  const lines: string[] = [];
  let at = 0;
  for (const a of log) {
    if (a.type === "tick") at += a.dt;
    else lines.push(`${at.toFixed(1)} ${JSON.stringify(a)}`);
  }
  const text = lines.join("\n"), hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  const played = { print: [...hash.slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join(""), orders: lines.length, numbers: numbers(player.s) };
  if (out) {
    Deno.writeTextFileSync(`${out}/${name}.txt`, text);
    Deno.writeTextFileSync(`${out}/${name}.appris`, JSON.stringify({ choices: brain.choices, lessons: brain.lessons }, null, 1));
    Deno.writeTextFileSync(`${out}/${name}.json`, JSON.stringify(played));
  }
  return played;
}

const o: Record<string, string | undefined> = Object.fromEntries(Deno.args.map((a) => a.replace(/^--/, "").split(/=(.*)/s).slice(0, 2)));
const lands: Record<string, string> = JSON.parse(Deno.readTextFileSync(`${DIR}liste.json`)), minutes = Number(o.minutes ?? MINUTES);
if (o.out) Deno.mkdirSync(o.out, { recursive: true });
tryHabits(o.set ?? "");
if (o.one) {
  console.log(JSON.stringify(await play(o.one, lands[o.one], minutes, o.out, o.mayor)));
  Deno.exit();
}

const names = o.only ? o.only.split(",") : Object.keys(lands), left = [...names].reverse(), done: Record<string, Played & { seconds: number }> = {};
const read = <T>(file: string): T | undefined => {
  try {
    return JSON.parse(Deno.readTextFileSync(file));
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
};
// the biggest cities first: they take the longest
await Promise.all(Array.from({ length: Number(o.jobs ?? JOBS) }, async () => {
  for (let name = left.shift(); name; name = left.shift()) {
    const t = performance.now(), args = ["run", "-A", "--no-lock", "--no-check", new URL(import.meta.url).pathname, `--one=${name}`, `--minutes=${minutes}`, ...(o.out ? [`--out=${o.out}`] : []), ...(o.set ? [`--set=${o.set}`] : []), ...(o.mayor ? [`--mayor=${o.mayor}`] : [])];
    const { success, stdout, stderr } = await new Deno.Command(Deno.execPath(), { args, stdout: "piped", stderr: "piped" }).output();
    if (!success) throw new Error(`${name}: ${new TextDecoder().decode(stderr)}`);
    done[name] = { ...JSON.parse(new TextDecoder().decode(stdout).trim().split("\n").at(-1)!), seconds: Math.round((performance.now() - t) / 100) / 10 };
  }
}));

const kept = read<Record<string, Record<string, Played>>>(PRINTS) ?? {}, before = (name: string) => o.against ? read<Played>(`${o.against}/${name}.json`) : kept[minutes]?.[name];
const lines = (dir: string, name: string) => Deno.readTextFileSync(`${dir}/${name}.txt`).split("\n");
let differ = 0;
for (const name of names) {
  const now = done[name], was = before(name), same = was?.print === now.print;
  if (was && !same) differ++;
  console.log(`${!was ? "nouveau  " : same ? "pareil   " : "DIFFÉRENT"} ${name.padEnd(17)} ${now.orders} ordres, ${now.seconds} s`);
  if (!was || same) continue;
  console.log(`          ${Object.entries(now.numbers).map(([k, n]) => `${k} ${was.numbers[k as keyof Numbers]} → ${n}`).join(", ")}`);
  if (!o.against || !o.out) continue;
  const [a, b] = [lines(o.against, name), lines(o.out, name)], i = b.findIndex((x, k) => x !== a[k]);
  console.log(`          ordre ${i} : ${a[i]?.slice(0, 200)}\n                 → ${b[i]?.slice(0, 200)}`);
}
const sum = (of: (name: string) => Played | undefined, k: string) => names.reduce((n, name) => n + (of(name)?.numbers[k as keyof Numbers] ?? 0), 0);
if (differ) console.log(`TOTAL ${Object.keys(done[names[0]].numbers).map((k) => `${k} ${sum(before, k)} → ${sum((n) => done[n], k)}`).join(", ")}`);
if ("keep" in o) {
  kept[minutes] = { ...kept[minutes], ...Object.fromEntries(names.map((n) => [n, { print: done[n].print, orders: done[n].orders, numbers: done[n].numbers }])) };
  Deno.writeTextFileSync(PRINTS, `${JSON.stringify(kept, null, 1)}\n`);
}
console.log(differ ? `${differ} ville(s) jouée(s) autrement` : "toutes pareilles");
if (differ && !("keep" in o) && !o.against) Deno.exit(1);
