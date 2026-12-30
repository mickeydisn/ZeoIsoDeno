/**
 * The whole game, played by a robot with the player's actions only, on the real map: no gift, no
 * state edited. It decides from the rules (libs/server/play/) and prints, age by age, where the time went.
 *
 *   deno task game:play [difficulty] [last age] [first age] [keep] [--saves]
 *
 * `--saves` leaves saves the player can open in the game (robot/playerSaves.ts), and stops after 60 minutes of game
 * with no research, no monument stage and no new building. `--saves` alone plays from age 1 to the end of age 6.
 * ROBOT_MINUTES cuts the run after that many minutes of game (to try it).
 * A save is kept at the start of each age (%TEMP%/zeoiso-robot, or ROBOT_SAVES): `first age` starts from there.
 * Without a save there, the game kept in tests/checkpoints/ is taken; `now` is the last ten minutes played.
 * `keep` also writes them in tests/checkpoints/.
 */
import { parse } from "../../../libs/engine/game/saves/save.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { type Checkpoint, checkpointOf, playthrough } from "../../../libs/server/play/playthrough.ts";
import { LAND, playRules } from "../../../libs/server/play/playRules.ts";
import { realWorld } from "../../../libs/server/play/world.ts";
import { keep, recall } from "./robot/checkpoints.ts";
import { colony } from "./robot/colony.ts";
import { clock, playerSaves } from "./robot/playerSaves.ts";

if (import.meta.main) {
  const rules = await playRules();
  const saving = Deno.args.includes("--saves");
  const [difficulty = "normal", last = saving ? "6" : "9", first = "1", kept = ""] = Deno.args.filter((a) => a !== "--saves"), t0 = performance.now();
  const dir = Deno.env.get("ROBOT_SAVES") ?? `${Deno.env.get("TEMP") ?? "/tmp"}/zeoiso-robot`;
  const file = (age: number | string) => `${dir}/${difficulty}-age${age}.json`;
  Deno.mkdirSync(dir, { recursive: true });
  // the save of an earlier run on this PC, else the game kept in tests/checkpoints
  const saved = (name: string): Checkpoint => {
    try {
      return JSON.parse(Deno.readTextFileSync(file(name)));
    } catch (e) {
      if (!(e instanceof Deno.errors.NotFound)) throw e;
      return recall(rules, `age${name}`);
    }
  };
  const from: Checkpoint | undefined = first === "1" ? undefined : saved(first);
  let newest = from;
  const saves = saving ? await playerSaves(rules, !from) : undefined;
  let lack = ""; // what the robot lacked at its last decision
  const run = playthrough(rules, realWorld(rules, undefined, undefined, LAND), {
    difficulty: difficulty as GameState["difficulty"],
    lastAge: Number(last),
    from,
    stuck: saves && 60,
    minutes: Number(Deno.env.get("ROBOT_MINUTES")) || undefined,
    onStep: saves && ((p, b) => saves.step(p.s, () => checkpointOf(p).save, lack = b.lack)),
    onAge: (age, at) => {
      if (saves) saves.age(parse(at.save).state!, at.save, lack);
      Deno.writeTextFileSync(file(age), JSON.stringify(at));
      if (kept) keep(rules, `age${age}`, at);
    },
    onMinutes: (at) => Deno.writeTextFileSync(file("now"), JSON.stringify(newest = at)),
    onRow: (row) => console.log(JSON.stringify(row)),
  });
  Deno.writeTextFileSync(file("end"), JSON.stringify(checkpointOf(run.player)));
  if (saves) {
    const { s } = run.player, { bill, lack } = run.brain;
    await saves.end(s, checkpointOf(run.player).save, lack);
    if (run.result.startsWith("stuck")) {
      const sites = s.placed.filter((q) => !q.built).map((q) => `${q.build} (${(q.due ?? []).map((c) => `${c.n} ${c.id}`).join(", ") || "travail"})`);
      console.log(`BLOCAGE à ${clock(s)}, âge ${s.age} : manque ${lack || "?"}. Recherche en cours : ${s.research?.unlock ?? "aucune"}. Recherches voulues : ${bill.unlocks.slice(0, 6).map((u) => u.id).join(", ")}. Chantiers : ${sites.slice(0, 6).join(", ") || "aucun"}.`);
    }
  }
  if (run.result === "launched") {
    Deno.writeTextFileSync(file("now"), JSON.stringify(checkpointOf(run.player)));
    if (kept && newest && newest !== from) keep(rules, "launch", newest);
    console.log(`launched at ${(run.player.s.ended!.time / 60).toFixed(0)} min of game, ${run.player.s.citizens.length} people`);
    const c = colony(rules, run.player, run.brain, (r, map) => realWorld(r, 144, map));
    console.log(JSON.stringify({ colony: c.result, home: c.home, goals: c.goals, people: c.people }));
    if (kept) keep(rules, "moon", checkpointOf(c.player));
  }
  console.log(`${run.result} at ${(run.player.s.time / 60).toFixed(0)} min of game (${((performance.now() - t0) / 1000).toFixed(0)} s)`);
  console.log("the player's time (min):", Object.entries(run.player.spent).map(([k, n]) => `${k} ${(n / 60).toFixed(0)}`).join(", "));
  console.log("refused:", [...run.player.refusals].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, n]) => `${k} x${n}`).join(", "));
}
