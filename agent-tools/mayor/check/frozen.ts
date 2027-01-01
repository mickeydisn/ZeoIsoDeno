/**
 * Towns that were once blocked, asked what must hold (agent-tools/mayor/check/frozen/invariants.ts). Each is loaded and plays a few minutes;
 * exit 1 when one is broken. The towns: agent-tools/mayor/games/frozen/ (not tracked), listed in towns.json.
 *
 *   deno run -A --no-check agent-tools/mayor/check/frozen.ts [--only=<town>,...]
 */
import { type Checkpoint, playthrough } from "../../../libs/server/play/playthrough.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { realWorld } from "../../../libs/server/play/world.ts";
import type { Brain } from "../../../libs/engine/game/mayor/brain.ts";
import type { Action } from "../../../libs/engine/game/types.ts";
import { type Fault, INVARIANTS, sameAsBefore, shutNow, type Watched } from "./frozen/invariants.ts";

const MINUTES = 3, EVERY = 20, WIDE = 26;
const DIR = new URL("../games/frozen/", import.meta.url).pathname;

interface Town {
  land: string;
  from: string;
  blocked: string;
}
interface Asked {
  faults: Fault[][];
  think: number;
  orders: { same: number; all: number };
}

async function ask(name: string, land: string): Promise<Asked> {
  const stream = Deno.openSync(`${DIR}${name}.json.gz`).readable.pipeThrough(new DecompressionStream("gzip"));
  const from: Checkpoint = JSON.parse(await new Response(stream).text());
  const rules = await playRules(), world = realWorld(rules, undefined, undefined, land), log: Action[] = [];
  const samples: Watched["samples"] = [];
  let think = 0, next = -1, end = Infinity, over = false, patched = false, start: Watched["start"] = { quarters: new Set(), made: {} };
  const { brain } = playthrough(rules, world, {
    from,
    lastAge: 9,
    log,
    stop: () => over,
    onStep(p, b: Brain) {
      if (!patched) {
        // each piece of thinking passes here (brain.ts `timed`)
        const it = b as unknown as { timed<T>(f: () => T): T }, timed = it.timed.bind(b);
        it.timed = <T>(f: () => T): T => {
          const at = performance.now();
          try {
            return timed(f);
          } finally {
            think = Math.max(think, performance.now() - at);
          }
        };
        patched = true;
      }
      // the minutes of play are counted once the land is explored (towns saved before it was)
      if (!p.s.atlas) return;
      if (end === Infinity) {
        [next, end] = [p.s.time + EVERY, p.s.time + MINUTES * 60];
        start = { quarters: new Set(p.s.placed.map((q) => q.id)), made: { ...p.s.stats.produced } };
        return;
      }
      over = p.s.time >= end;
      if (p.s.time < next) return;
      next = p.s.time + EVERY;
      const k = b.know;
      samples.push({ idle: k.free(), people: k.people(), wanted: k.demand.wanted(), shut: shutNow(b) });
    },
  });
  const seen: Watched = { brain, log, start, samples }, orders = sameAsBefore(log);
  const faults = INVARIANTS.map(([, holds]) => {
    try {
      return holds(brain.know.p.s, seen);
    } catch (e) {
      return [{ short: "erreur", why: String((e as Error).stack ?? e).slice(0, 400) }];
    }
  });
  return { faults, think, orders };
}

const o: Record<string, string | undefined> = Object.fromEntries(Deno.args.map((a) => a.replace(/^--/, "").split(/=(.*)/s).slice(0, 2)));
let listed = "{}";
try {
  listed = Deno.readTextFileSync(`${DIR}towns.json`);
} catch (e) {
  if (!(e instanceof Deno.errors.NotFound)) throw e;
}
const towns: Record<string, Town> = JSON.parse(listed);
if (!Object.keys(towns).length) {
  console.log("aucune ville gelée : rien à vérifier");
  Deno.exit();
}
if (o.one) {
  console.log(`\n${JSON.stringify(await ask(o.one, towns[o.one].land))}`);
  Deno.exit();
}

const names = o.only ? o.only.split(",") : Object.keys(towns), started = performance.now();
const unknown = names.filter((n) => !towns[n]);
if (unknown.length) throw new Error(`no such town: ${unknown.join(", ")} (there are: ${Object.keys(towns).join(", ")})`);
// one process a town: the habits and the caches of the mayor are one for a process
const done = await Promise.all(names.map(async (name) => {
  const args = ["run", "-A", "--no-lock", "--no-check", new URL(import.meta.url).pathname, `--one=${name}`];
  const { success, stdout, stderr } = await new Deno.Command(Deno.execPath(), { args, stdout: "piped", stderr: "piped" }).output();
  if (!success) return { name, error: new TextDecoder().decode(stderr).trim().split("\n").slice(0, 4).join(" ") };
  return { name, asked: JSON.parse(new TextDecoder().decode(stdout).trim().split("\n").at(-1)!) as Asked };
}));

const cut = (text: string) => text.length > WIDE ? `${text.slice(0, WIDE - 1)}…` : text;
console.log(`| Ville | ${INVARIANTS.map(([n]) => n).join(" | ")} | ordres répétés | réflexion max |`);
console.log(`|${"---|".repeat(INVARIANTS.length + 3)}`);
let broken = 0;
for (const { name, asked, error } of done) {
  if (!asked) {
    broken++;
    console.log(`| ${name} | ne se charge pas : ${error} |`);
    continue;
  }
  broken += asked.faults.filter((f) => f.length).length;
  const cells = asked.faults.map((f) => f.length ? cut(f.map((x) => x.short).join(", ")) : "ok");
  console.log(`| ${name} | ${cells.join(" | ")} | ${asked.orders.same}/${asked.orders.all} | ${Math.round(asked.think)} ms |`);
}
if (o.only) {
  for (const { name, asked } of done) {
    console.log(`\n${name} : ${towns[name].from}, ${towns[name].blocked}`);
    asked?.faults.forEach((f, i) => f.forEach((x) => console.log(`  ${INVARIANTS[i][0]} : ${x.why}`)));
  }
}
console.log(`\n${broken} invariant(s) cassé(s), ${names.length} ville(s), ${Math.round((performance.now() - started) / 1000)} s`);
Deno.exit(broken ? 1 : 0);
