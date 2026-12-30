/**
 * One age played by the robot from its kept game (tests/checkpoints/) to the next age, in pieces of about a
 * minute of the PC, so that the ages can be proved at the same time: each one starts from its own game.
 *
 *   deno run -A --no-lock agent-tools/simulations/age_run.ts <age 1 to 9> [seconds of one piece] [keep]
 *
 * Run it again until it says "reached", "launched" or "stuck" (exit code 3: a piece is left; 1: stuck, its game is kept beside the pieces). `keep` writes the
 * game of the next age in tests/checkpoints/. The rules and the land are those of playRules.ts. It also prints the moments over 2 minutes without an action of the hands
 * ("idle": the player only waits) and without anything new ("dull"), with what was waited for.
 */
import { parse } from "../../libs/engine/game/saves/save.ts";
import { type AgeRow, type Checkpoint, checkpointOf, playthrough } from "../../apps/game-rules/tools/playthrough.ts";
import { keep, recall } from "../../apps/game-rules/tools/robot/checkpoints.ts";
import { freeShare, longest, watch, type Watched, watching } from "../../apps/game-rules/tools/robot/watch.ts";
import { LAND, playRules } from "../../apps/game-rules/tools/robot/playRules.ts";
import { realWorld } from "../../apps/game-rules/tools/robot/world.ts";

interface Piece {
  at: Checkpoint;
  seen: Watched;
}

const [age, seconds, kept] = [Number(Deno.args[0] ?? 1), Number(Deno.args[1] ?? 60), Deno.args.includes("keep")];
const rules = await playRules();
const dir = Deno.env.get("ROBOT_SAVES") ?? `${Deno.env.get("TEMP") ?? "/tmp"}/zeoiso-robot`;
const file = `${dir}/piece-age${age}.json`;
Deno.mkdirSync(dir, { recursive: true });

const read = <T>(path: string): T | undefined => {
  try {
    return JSON.parse(Deno.readTextFileSync(path));
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
};
const piece = read<Piece>(file);
// the piece left, else the start of the age as the last run here reached it, else the kept game
const from = piece?.at ?? (age === 1 ? undefined : read<Checkpoint>(`${dir}/age${age}.json`) ?? recall(rules, `age${age}`));
const begin = from ? parse(from.save).state!.time : 0;
const seen = piece?.seen ?? watching(begin), look = watch(seen);
let lack = "";

const t0 = performance.now();
let next: Checkpoint | undefined, row: AgeRow | undefined;
const run = playthrough(rules, realWorld(rules, undefined, undefined, LAND), {
  from,
  lastAge: age,
  stop: () => performance.now() - t0 > seconds * 1000,
  onRow: (r) => row = r,
  onAge: (_, at) => next = at,
  onStep: (player, brain) => (look(player, brain), lack = brain.lack),
});
if (run.result === "paused") {
  Deno.writeTextFileSync(file, JSON.stringify({ at: checkpointOf(run.player), seen }));
  console.log(`age ${age}: paused at ${(run.player.s.time / 60).toFixed(0)} min, ${run.player.s.citizens.length} people, ${run.player.s.placed.length} buildings, lacks ${lack}`);
  Deno.exit(3);
}
if (piece) Deno.removeSync(file);
console.log(`age ${age}: ${next ? `age ${age + 1} reached` : run.result} at ${(run.player.s.time / 60).toFixed(0)} min ${JSON.stringify(row)}`);
console.log(`  people with nothing to do: ${freeShare(seen, age)} %`);
console.log(`  idle over 2 min: ${seen.idle.length} ${longest(seen.idle)}`);
console.log(`  dull over 2 min: ${seen.dull.length} ${longest(seen.dull)}`);
console.log(`  refused: ${[...run.player.refusals].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${k} x${n}`).join(", ")}`);
if (next) Deno.writeTextFileSync(`${dir}/age${age + 1}.json`, JSON.stringify(next));
if (next && kept) keep(rules, `age${age + 1}`, next);
if (!next && run.result !== "launched") {
  // the game as it stands, to look at what it waits for
  Deno.writeTextFileSync(`${dir}/stuck-age${age}.json`, JSON.stringify(checkpointOf(run.player)));
  Deno.exit(1);
}
