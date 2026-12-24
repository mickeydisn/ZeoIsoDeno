/**
 * One age played by the robot from its kept game (tests/checkpoints/) to the next age, in pieces of about a
 * minute of the PC, so that the ages can be proved at the same time: each one starts from its own game.
 *
 *   deno run -A --no-lock apps/game-rules/tools/age_run.ts <age 1 to 9> [seconds of one piece] [keep] [iso]
 *
 * Run it again until it says "reached", "launched" or "stuck" (exit code 3: a piece is left; 1: stuck, its game is kept beside the pieces). `keep` writes the
 * game of the next age in tests/checkpoints/. `iso` plays with the life of the town and the lighter costs of Iso game 2 (lively.ts, pace.ts). It also prints the moments over 2 minutes without an action of the hands
 * ("idle": the player only waits) and without anything new ("dull"), with what was waited for.
 */
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { livelyRules } from "../../../libs/engine/game/lively.ts";
import { shorterGame } from "../../../libs/engine/game/pace.ts";
import { parse } from "../../../libs/engine/game/save.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { type AgeRow, type Checkpoint, checkpointOf, playthrough } from "./playthrough.ts";
import { keep, recall } from "./robot/checkpoints.ts";
import type { Player } from "./robot/player.ts";
import { realWorld } from "./robot/world.ts";

/** A moment without anything: when it began (minutes of the game), its length, what the robot lacked. */
interface Moment {
  at: number;
  minutes: number;
  lack: string;
}
interface Piece {
  at: Checkpoint;
  idle: Moment[];
  dull: Moment[];
  acted: number;
  news: number;
  /** People counted at each decision, over the age: all of them, and those who do nothing at all (no post, no load, no site). */
  people: number;
  free: number;
}

const NEWS = new Set(["built", "objectiveDone", "unlocked", "citizenArrived", "ageUp", "outingDone", "visitDone"]);
const LONG = 120;
const [age, seconds, kept] = [Number(Deno.args[0] ?? 1), Number(Deno.args[1] ?? 60), Deno.args.includes("keep")];
const { rules: plain } = checkRules(JSON.parse(await readGameText())), rules = Deno.args.includes("iso") ? shorterGame(livelyRules(plain)) : plain;
const dir = Deno.env.get("ROBOT_SAVES") ?? `${Deno.env.get("TEMP") ?? "/tmp"}/zeoiso-robot`;
const file = `${dir}/piece-age${age}.json`;
Deno.mkdirSync(dir, { recursive: true });

let piece: Piece | undefined;
try {
  piece = JSON.parse(Deno.readTextFileSync(file));
} catch (e) {
  if (!(e instanceof Deno.errors.NotFound)) throw e;
}
const from = piece?.at ?? (age === 1 ? undefined : recall(rules, `age${age}`));
const begin = from ? parse(from.save).state!.time : 0;
const p: Omit<Piece, "at"> = piece ?? { idle: [], dull: [], acted: begin, news: begin, people: 0, free: 0 };
let watched: Player | undefined, lack = "";

const t0 = performance.now();
let next: Checkpoint | undefined, row: AgeRow | undefined;
const note = (list: Moment[], since: number, now: number) => {
  if (now - since > LONG) list.push({ at: Math.round(since / 60), minutes: Math.round((now - since) / 6) / 10, lack });
  return now;
};
const run = playthrough(rules, realWorld(rules), {
  from,
  lastAge: age,
  stop: () => performance.now() - t0 > seconds * 1000,
  onRow: (r) => row = r,
  onAge: (_, at) => next = at,
  onStep: (player, brain) => {
    const site = player.s.placed.find((q) => !q.built);
    lack = brain.lack + (site ? `, ${site.build} at ${Math.round(site.progress * 100)} % stage ${site.stage ?? 0}` : "");
    p.people += player.s.citizens.length;
    p.free += player.s.citizens.filter((z) => z.job === null && (z.phase === "idle" || z.phase === "home")).length;
    if (watched) return;
    watched = player;
    const send = player.send.bind(player);
    player.send = (a) => {
      const events = send(a);
      if (a.type !== "tick" && a.type !== "move") p.acted = note(p.idle, p.acted, player.s.time);
      if (events.some((e) => NEWS.has(e.type))) p.news = note(p.dull, p.news, player.s.time);
      return events;
    };
  },
});
const said = (list: Moment[]) => [...list].sort((a, b) => b.minutes - a.minutes).slice(0, 6).map((m) => `${m.minutes} min at ${m.at} (${m.lack || "-"})`).join("; ");
if (run.result === "paused") {
  Deno.writeTextFileSync(file, JSON.stringify({ ...p, at: checkpointOf(run.player) }));
  console.log(`age ${age}: paused at ${(run.player.s.time / 60).toFixed(0)} min, ${run.player.s.citizens.length} people, ${run.player.s.placed.length} buildings, lacks ${lack}`);
  Deno.exit(3);
}
if (piece) Deno.removeSync(file);
console.log(`age ${age}: ${next ? `age ${age + 1} reached` : run.result} at ${(run.player.s.time / 60).toFixed(0)} min ${JSON.stringify(row)}`);
console.log(`  people with nothing to do: ${Math.round(100 * p.free / Math.max(1, p.people))} %`);
console.log(`  idle over 2 min: ${p.idle.length} ${said(p.idle)}`);
console.log(`  dull over 2 min: ${p.dull.length} ${said(p.dull)}`);
console.log(`  refused: ${[...run.player.refusals].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${k} x${n}`).join(", ")}`);
if (next && kept) keep(rules, `age${age + 1}`, next);
if (!next && run.result !== "launched") {
  // the game as it stands, to look at what it waits for
  Deno.writeTextFileSync(`${dir}/stuck-age${age}.json`, JSON.stringify(checkpointOf(run.player)));
  Deno.exit(1);
}
