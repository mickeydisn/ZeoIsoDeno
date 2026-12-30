/**
 * The longest empty moment: the robot plays and also does every outing and says yes to every visitor.
 * "New" is a reward or a success (building, quest, research, person, age, outing, visit).
 *
 *   deno run -A --no-lock boredom.ts <age 1 to 9> [minutes]
 */
import { outingNow } from "../../libs/engine/game/outings.ts";
import { checkRules } from "../../libs/engine/game/rules.ts";
import { visitNow } from "../../libs/engine/game/visits.ts";
import type { WorldView } from "../../libs/engine/game/types.ts";
import { readGameText } from "../../libs/server/rules/gameRules.ts";
import { recall } from "../../apps/game-rules/tools/robot/checkpoints.ts";
import type { Player } from "../../apps/game-rules/tools/robot/player.ts";
import { realWorld } from "../../apps/game-rules/tools/robot/world.ts";
import { playthrough } from "../../apps/game-rules/tools/playthrough.ts";

const NEWS = new Set(["built", "objectiveDone", "unlocked", "citizenArrived", "ageUp", "outingDone", "visitDone"]);

const [age = "1", minutes = "20"] = Deno.args;
const { rules } = checkRules(JSON.parse(await readGameText()));
const times: { t: number; what: string }[] = [];
let view: WorldView | undefined, watched: Player | null = null, begin = 0, seen = -1, asked = -1, played = 0, busy = false;

function watch(p: Player) {
  if (watched) return;
  watched = p;
  begin = p.s.time;
  const send = p.send.bind(p);
  p.send = (a) => {
    const events = send(a);
    for (const e of events) if (NEWS.has(e.type)) times.push({ t: p.s.time, what: e.type });
    // time passes: whatever it is doing, it sees the outing and goes
    if (a.type === "tick" && !busy) play(p);
    return events;
  };
}

/** Does the outing of the moment, step by step, answers the visitor, and comes back to its work. */
function play(p: Player) {
  busy = true;
  const v = visitNow(p.s);
  if (v && v.n !== asked) p.send({ type: "visit", n: (asked = v.n) });
  let o = outingNow(p.s, rules!, view);
  if (o && o.n !== seen) {
    seen = o.n;
    const back = { ...p.pos };
    while (o && o.n === seen) {
      const step = o.done;
      p.run(p.walkTo({ x: o.at.x + 0.5, y: o.at.y + 0.5 }, 1.5));
      for (let t = 0; t < o.hold; t++) p.send({ type: "tick", dt: 1 });
      p.send({ type: "search", n: o.n });
      o = outingNow(p.s, rules!, view);
      if (o && o.done === step) break; // refused (too late, or no room): left there
    }
    p.run(p.walkTo(back, 1.5));
    played++;
  }
  busy = false;
}

const world = realWorld(rules!);
view = world.view;
playthrough(rules!, world, {
  from: age === "1" ? undefined : recall(rules!, `age${age}`),
  minutes: Number(minutes),
  onStep: watch,
});

const end = begin + Number(minutes) * 60;
let last = begin, worst = 0, at = begin;
for (const { t } of [...times.filter((x) => x.t <= end), { t: end }]) {
  if (t - last > worst) [worst, at] = [t - last, last];
  last = t;
}
console.log(`age ${age}: longest empty moment ${Math.round(worst)} s (from minute ${((at - begin) / 60).toFixed(1)}), ${played} outings played, ${times.length} news in ${minutes} min`);
// what is new in each minute ("-": nothing)
for (let m = 0; m < Number(minutes); m++) {
  const found = times.filter((x) => x.t >= begin + m * 60 && x.t < begin + (m + 1) * 60).map((x) => x.what.replace(/Done|Arrived/, ""));
  console.log(String(m + 1).padStart(2), [...new Set(found)].map((w) => `${w}×${found.filter((f) => f === w).length}`).join(" ") || "-");
}
