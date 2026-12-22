/**
 * The whole game, played by a robot with the player's actions only: no gift, no state edited. It
 * decides from the rules (robot/plan.ts) and prints, age by age, where the time went.
 *
 *   deno run -A --no-lock apps/game-rules/tools/playthrough.ts [difficulty] [last age]
 */
import { count } from "../../../libs/engine/game/inventory.ts";
import { launchMissing } from "../../../libs/engine/game/ending.ts";
import { placeOf } from "../../../libs/engine/game/parts.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { parse, serialize } from "../../../libs/engine/game/save.ts";
import type { GameState, Rules } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { type Plan, planFor } from "./robot/plan.ts";
import { Player } from "./robot/player.ts";

export interface AgeRow {
  age: number;
  minutes: number;
  people: number;
  buildings: number;
  blockedBy: string;
  unused: string;
  /** The save made in the middle of the age read back the same. */
  reload?: boolean;
}

export interface Run {
  rows: AgeRow[];
  /** "ended", or where it stopped and why. */
  result: string;
  player: Player;
}

/** A player who waits this long with nothing new gives up: the robot says why. */
const STUCK_MINUTES = 45;

/** One decision: the first useful thing that can be done. Returns what was waited for. */
function turn(p: Player, plan: Plan): string {
  const rules = p.rules;
  let lack = "";
  const built = (id: string) => p.s.placed.filter((q) => q.build === id).length;
  // an unfinished site first
  for (const site of p.s.placed.filter((q) => !q.built && !p.def(q.build).salvage)) {
    const before = site.progress, def = p.def(site.build);
    // a monument waiting for its next stage: what the reserves do not hold is brought in the bag
    const stage = def.stages?.[site.stage ?? def.stages.length];
    if (stage) p.gather(stage.cost.map((c) => ({ id: c.id, n: Math.ceil(c.n * p.factor()) })));
    p.work(site.id);
    if (p.s.placed.find((q) => q.id === site.id)!.progress > before) return "";
    lack = `stage of ${site.build}`;
  }
  relieve(p);
  feed(p);
  research(p, plan);
  // one of each building first, then the others (a reserve comes back first when all are full)
  const room = p.depots().reduce((n, d) => n + p.def(d.build).capacity! - d.store.reduce((k, x) => k + x.n, 0), 0);
  const wanted = [...plan.builds].filter(([id, n]) => built(id) < n);
  wanted.sort(([a], [b]) => Number(room < 20 && p.def(b).role === "depot") - Number(room < 20 && p.def(a).role === "depot") || Number(!!built(a)) - Number(!!built(b)));
  for (const [id] of wanted) {
    const def = p.def(id);
    p.lack = "";
    if (p.raise(def)) return "";
    lack ||= `${id}: ${p.lack}`;
  }
  if (!built(plan.monument.id)) {
    if (p.raise(plan.monument)) return "";
    lack = `${plan.monument.id}: ${p.lack}`;
  }
  world(p);
  throttle(p, plan);
  p.wait(10);
  return lack || "waiting for production";
}

/** With no carrier yet (a relay costs planks), the player brings the workshops their inputs, as a player does. */
function feed(p: Player) {
  if (p.s.placed.some((q) => q.built && p.def(q.build).role === "relay")) return;
  for (const q of p.s.placed) {
    const w = p.def(q.build).workshop;
    if (!q.built || !w || q.conf?.off) continue;
    for (const need of w.in) {
      const n = Math.min(w.inCap - (q.input.find((x) => x.id === need.id)?.n ?? 0), 12);
      if (n < need.n * 2 || !p.fetch(need.id, n)) continue;
      p.walkTo(q, 2);
      p.send({ type: "deposit", id: q.id, item: need.id, n });
    }
  }
}

/** A worker waits at a full reserve: the player takes some of it away, to put it in another one. */
function relieve(p: Player) {
  const full = p.s.citizens.find((z) => z.why?.code === "reserve_full" && z.depot !== null);
  const depot = full && p.s.placed.find((q) => q.id === full.depot);
  const most = depot && [...depot.store].sort((a, b) => b.n - a.n)[0];
  if (!depot || !most) return;
  p.walkTo(depot, 2);
  p.send({ type: "take", id: depot.id, item: most.id, n: most.n });
  p.empty(new Set());
}

/** Starts the next research and keeps the bag supplied with its vials. */
function research(p: Player, plan: Plan) {
  const s = () => p.s;
  if (!s().research) {
    const next = plan.unlocks.find((u) => !s().unlocks.includes(u.id) && (u.needs ?? []).every((n) => s().unlocks.includes(n)) && u.cost.every((c) => p.have(c.id) > 0));
    if (next) p.send({ type: "research", unlock: next.id });
  }
  const run = s().research;
  const u = run && p.rules.unlocks.find((x) => x.id === run.unlock);
  for (const c of u?.cost ?? []) {
    const left = c.n - (s().research?.fed[c.id] ?? 0);
    if (left > 0 && count(s().inventory, c.id) < 1 && p.have(c.id) >= Math.min(left, 3)) p.fetch(c.id, Math.min(left, 10, p.have(c.id)));
  }
  // no vial anywhere and no building for it: the robot makes it by hand
  for (const c of u?.cost ?? []) {
    if (p.have(c.id) || (s().research?.fed[c.id] ?? 0) >= c.n || s().placed.some((q) => p.def(q.build).workshop?.out.some((o) => o.id === c.id))) continue;
    p.fetch(c.id, Math.min(5, c.n));
  }
}

/** Switches off what has made enough, so the reserves are not full of one thing. */
function throttle(p: Player, plan: Plan) {
  // a share of the reserves for each thing made
  const space = p.depots().reduce((n, d) => n + p.def(d.build).capacity!, 0);
  const kinds = new Set(p.s.placed.map((q) => p.def(q.build).extractor?.item ?? p.def(q.build).workshop?.out[0].id).filter(Boolean)).size;
  const share = Math.max(12, Math.floor(space * 0.8 / Math.max(1, kinds)));
  for (const q of p.s.placed) {
    const def = p.def(q.build);
    const item = def.extractor?.item ?? def.workshop?.out[0].id;
    if (!q.built || !item) continue;
    const asked = Math.max(0, ...(plan.monument.stages?.map((st) => st.cost.find((c) => c.id === item)?.n ?? 0) ?? [plan.monument.cost.find((c) => c.id === item)?.n ?? 0]));
    const want = Math.max(Math.ceil(asked * 1.5), Math.min(share, Math.max(30, Math.ceil(plan.demand.get(item) ?? 0))));
    const held = p.stored(item);
    if (!q.conf?.off && held > want) p.send({ type: "configure", id: q.id, set: { off: true } });
    else if (q.conf?.off && held < want * 0.7) p.send({ type: "configure", id: q.id, set: { off: false } });
  }
}

/** Parts of the capsule, the villages, the launch. */
function world(p: Player) {
  const { rules } = p;
  for (const part of rules.parts ?? []) {
    if (part.age > p.s.age || p.s.found?.[part.id] !== undefined) continue;
    p.walkTo(placeOf(p.s, rules, part), 4);
    p.send({ type: "findPart", id: part.id });
  }
  const pad = p.s.placed.find((q) => q.built && p.def(q.build).role === "launchpad");
  for (const part of rules.parts ?? []) {
    if (!pad || p.s.found?.[part.id] === undefined || pad.store.some((x) => x.id === part.fixed)) continue;
    if (p.fetch(part.fixed, 1)) p.send({ type: "deposit", id: pad.id, item: part.fixed, n: 1 });
  }
  if (!pad) return;
  for (const miss of launchMissing(p.s, rules)) {
    const n = Math.min(miss.n, p.have(miss.id), 20);
    if (n < 1 || !p.fetch(miss.id, n)) continue;
    p.walkTo(pad, 2);
    p.send({ type: "deposit", id: pad.id, item: miss.id, n });
  }
  if (!launchMissing(p.s, rules).length && !p.s.launch && !p.s.ended) p.send({ type: "launch" });
}

/** What moved: when it stays the same for long, the robot is stuck. */
const progress = (s: GameState) => `${s.age} ${s.placed.length} ${s.unlocks.length} ${s.placed.map((q) => q.stage ?? 0).join("")} ${s.done.length}`;

export function playthrough(rules: Rules, difficulty: GameState["difficulty"] = "normal", lastAge = 9): Run {
  const p = new Player(rules, difficulty);
  const rows: AgeRow[] = [];
  p.salvage();
  let result = "";
  while (!result) {
    const age = p.s.age, start = p.time, blocked = new Map<string, number>();
    let plan = planFor(rules, age, p.s.unlocks), mark = "", since = p.time, reload: boolean | undefined;
    while (p.s.age === age && !p.s.ended && !result) {
      const before = p.time;
      let lack = turn(p, plan);
      if (p.time === before) p.wait(1);
      lack &&= lack.replace(/\d+/g, "");
      if (lack) blocked.set(lack, (blocked.get(lack) ?? 0) + p.time - before);
      p.events.length = 0;
      const now = progress(p.s);
      if (now !== mark) [mark, since, plan] = [now, p.time, planFor(rules, age, p.s.unlocks)];
      if (p.time - since > STUCK_MINUTES * 60) result = `stuck at age ${age}: ${lack}`;
      if (p.time - start > 180 * 60) result = `age ${age} too long: ${lack}`;
      if (reload === undefined && p.time - start > 600) {
        // save, read back, go on with the read state
        // (an empty record of the traffic is not kept by a save: the same game)
        const saved = serialize(p.s), back = parse(saved);
        reload = !!back.state && serialize(back.state) === saved.replace('"traffic":{},', "");
        if (back.state) p.s = back.state;
      }
    }
    if (p.s.ended) {
      p.wait(600);
      result = "ended";
    }
    rows.push({
      age,
      minutes: Math.round((p.time - start) / 6) / 10,
      people: p.s.citizens.length,
      buildings: p.s.placed.filter((q) => q.built).length,
      blockedBy: [...blocked].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k} (${(v / 60).toFixed(0)} min)`).join(", "),
      unused: p.depots().flatMap((d) => d.store).filter((x) => x.n >= 40).map((x) => `${x.id} ${x.n}`).slice(0, 6).join(", "),
      reload,
    });
    if (p.s.age > lastAge && !result) result = `stopped after age ${lastAge}`;
  }
  return { rows, result, player: p };
}

if (import.meta.main) {
  const { rules } = checkRules(JSON.parse(await readGameText()));
  const t0 = performance.now();
  const run = playthrough(rules, (Deno.args[0] ?? "normal") as GameState["difficulty"], Number(Deno.args[1] ?? 9));
  console.table(run.rows);
  console.log(run.result, `(${((performance.now() - t0) / 1000).toFixed(0)} s)`);
  console.log([...new Set(run.player.refusals.map((r) => r.replace(/^\d+s /, "")))].slice(0, 12).join("\n"));
}
