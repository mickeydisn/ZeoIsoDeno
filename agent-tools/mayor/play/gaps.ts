/**
 * The long moments with nothing new in the robot's game: no new building, research, quest, age or
 * first time something is made. Prints, age by age, the longest gap and what was waited for.
 *
 *   deno run -A --no-lock agent-tools/mayor/play/gaps.ts [seed] [first age] [last age] [--town=<round>/<town>]
 *
 * A save is kept at the start of each age in %TEMP%/gp-ville/<seed>/.
 */
import { playRules } from "../../../libs/server/play/playRules.ts";
import { type Checkpoint, playthrough } from "../../../libs/server/play/playthrough.ts";
import { atAge, positional } from "../common.ts";
import { realWorld } from "../../../libs/server/play/world.ts";
import type { Player } from "../../../libs/server/play/player.ts";

const [seed = "", first = "1", last = "9"] = positional(), LONG = 5 * 60;
const rules = await playRules();
const dir = `${Deno.env.get("TEMP") ?? "/tmp"}/gp-ville/s${seed}`;
Deno.mkdirSync(dir, { recursive: true });
const seen = new Set<string>();
let watched: Player | null = null, at = 0, age = Number(first), waits = new Map<string, number>(), worst = 0, total = 0;
const gaps: Record<number, number> = {};

function close(t: number, what: string) {
  const g = t - at;
  if (g > (gaps[age] ?? 0)) gaps[age] = g;
  if (g > LONG) {
    const top = [...waits].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${(v / 60).toFixed(1)}`).join(", ");
    console.log(`age ${age}: ${(g / 60).toFixed(1)} min, ${(at / 60).toFixed(0)} -> ${(t / 60).toFixed(0)}, ended by ${what} | ${top}`);
  }
  at = t;
  waits = new Map();
}

// the save this script kept for this seed; without a seed, a town of the last round
function saved(): { from: Checkpoint; land: string } {
  if (!seed) return atAge(Number(first));
  try {
    return { land: seed, from: JSON.parse(Deno.readTextFileSync(`${dir}/age${first}.json`)) };
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
    throw new Error(`no game of ${seed} at age ${first}: play it from age 1 first (gaps.ts ${seed} 1 ${Number(first) - 1})`);
  }
}
const kept = first === "1" ? undefined : saved();
// what the ages before already made is not new
for (const b of rules.builds) {
  if (b.age >= Number(first)) continue;
  for (const o of b.workshop?.out ?? []) seen.add(`made ${o.id}`);
}
const run = playthrough(rules, realWorld(rules, undefined, undefined, kept?.land ?? seed), {
  from: kept?.from,
  lastAge: Number(last),
  onAge: (a, c) => Deno.writeTextFileSync(`${dir}/age${a}.json`, JSON.stringify(c)),
  onStep: (p, brain) => {
    if (watched) {
      // the research in progress and what the last site lacked, at this moment
      const k = `${p.s.research?.unlock ?? "no research"}/${brain.lack}`;
      const dt = p.s.time - total;
      waits.set(k, (waits.get(k) ?? 0) + dt);
      total = p.s.time;
      return;
    }
    watched = p;
    at = total = p.s.time;
    for (const q of p.s.placed) seen.add(`built ${q.build}`);
    const send = p.send.bind(p);
    p.send = (a) => {
      const events = send(a);
      for (const e of events) {
        let key = "";
        if (e.type === "built") key = `built ${e.build}`;
        else if (e.type === "unlocked") key = `unlocked ${e.unlock}`;
        else if (e.type === "crafted") key = `made ${e.item}`;
        else if (e.type === "workshopMade") key = `made ${e.item}`;
        else if (e.type === "objectiveDone") key = `quest ${e.id}`;
        else if (e.type === "ageUp") key = `age ${p.s.age}`;
        if (!key || seen.has(key) ) continue;
        seen.add(key);
        close(p.s.time, key);
        if (e.type === "ageUp") age = p.s.age;
      }
      return events;
    };
  },
});
close(run.player.s.time, "end");
console.log(run.rows.map((r) => `age ${r.age}: ${r.minutes} min, gap ${((gaps[r.age] ?? 0) / 60).toFixed(1)}, ${r.people} people | ${r.brakes}`).join("\n"));
console.log(`${run.result} at ${(run.player.s.time / 60).toFixed(0)} min`);
