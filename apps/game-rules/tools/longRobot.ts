/**
 * The long robot: the first game, the age 2 chain, then the tree up to the Great hall (age 3), all on the
 * REAL rules. It prints every step that moved the game on (a building, a research, an objective, a new
 * citizen) and the dead times: more than 3 minutes of game time with none of them.
 *
 *   deno run -A apps/game-rules/tools/longRobot.ts [minutes]     (default 240 game minutes at most; the whole run takes about a minute)
 *
 * It is a measuring stick like bot.ts: it asks only for what the rules allow, and when it has to wait
 * for the camp (planks, bricks...) it waits and says what for. The wait is what the dead times show.
 * The sim is fast (a whole game is a few seconds), so there is no need to cut it into slices.
 */
import { checkRules } from "@iso-engine/game/rules.ts";
import { flows } from "@iso-engine/game/flows.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { Bot, type Plant } from "../tests/bot.ts";
import { reachAt } from "../tests/reach.ts";
import { playFirstGame } from "../tests/game1.ts";
import { buildWhenReady, playAge2 } from "../tests/game2.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const mins = (t: number) => (t / 60).toFixed(1);
const LIMIT = { seconds: Infinity }; // the end of the game the robot plays (set from the argument)
const DEAD = 180; // seconds without progress that count as a dead time

/** Patches of ore and plants the long game needs (the bot world has none): one rich patch each, east of the camp. */
function addPatches(bot: Bot) {
  const patch = (cx: number, cy: number, sheet: string, label: string, n: number) => {
    for (let i = 0; i < n; i++) bot.plants.push({ x: cx + (i % 4), y: cy + Math.floor(i / 4), sheet, label });
  };
  patch(36, 24, "VoxRock", "vox_ore_iron", 8);
  patch(36, 31, "VoxRock", "vox_ore_coal", 8);
  patch(44, 24, "VoxRock", "vox_ore_clay", 8);
  patch(44, 31, "VoxRock", "vox_ore_copper", 8);
  patch(52, 24, "VoxTree", "vox_tree_pine", 12);
  patch(52, 31, "VoxFlower", "vox_crops_wheatA", 12);
  patch(36, 38, "VoxFlower", "vox_flower_purpleA", 16);
  patch(44, 38, "VoxFlower", "vox_plant_bush", 16);
  patch(-10, 20, "VoxTree", "vox_tree_oak", 30);
  patch(-34, -12, "VoxRock", "vox_ore_stone", 8);
}

/** Waits for `ok` (the camp works, the player stands there); a wait of more than DEAD seconds is noted with what stood still. */
function waitFor(bot: Bot, what: string, ok: () => boolean, max = 3600) {
  const t0 = bot.time;
  bot.waitUntil(ok, max);
  if (bot.time - t0 > DEAD) {
    const f = flows(bot.s, bot.rules);
    const stuck = f.buildings.filter((b) => b.status !== "ok").map((b) => `${b.build}#${b.id} ${b.why?.code ?? b.status}`);
    stalls.push(`${mins(t0)} -> ${mins(bot.time)} min (${Math.round((bot.time - t0) / 6) / 10} min) : attend ${what}${ok() ? "" : " (jamais venu)"} ; à l'arrêt : ${stuck.join(", ") || "rien"}`);
  }
}

/** The reserves built so far (the first one is the pile of the first game). */
const reserveIds: number[] = [];
/** The times when the player waited more than DEAD seconds for the camp (what for, and what stood still). */
const stalls: string[] = [];
/** Every wait of more than 45 s for a made thing (what, for which building): shows where the camp is slow. */
const waits: string[] = [];

/** Waits (the camp works) until the reserves hold `n` of `item` in all, then takes them. Says what it waited for. */
function fetch(bot: Bot, pile: number, item: string, n: number, why: string, max = 1500) {
  const ids = [pile, ...reserveIds];
  const held = () => count(bot.s.inventory, item);
  const inReserve = (id: number) => bot.s.placed.find((p) => p.id === id)?.store.find((x) => x.id === item)?.n ?? 0;
  const total = () => ids.reduce((s, id) => s + inReserve(id), 0);
  const t0 = bot.time;
  // a big order (100 planks) is more than the reserves keep: taken as it comes, and wood brought by hand when the groves are cut
  for (const end = t0 + max; n >= 40 && held() + total() < n && bot.time < end;) {
    const before = held() + total();
    waitFor(bot, `${item} x${n} pour ${why}`, () => total() >= 20 || held() + total() >= n, 60);
    takeAll(bot, ids, item, n);
    if (item === "plank" && held() + total() <= before && reserveIds.length) {
      bot.ensure("wood", 60);
      bot.walkTo(bot.s.placed.find((p) => p.id === reserveIds[0])!, 2);
      bot.send({ type: "deposit", id: reserveIds[0], item: "wood", n: 60 });
    }
  }
  waitFor(bot, `${item} x${n} pour ${why}`, () => held() + total() >= n, max);
  if (bot.time - t0 > 45) waits.push(`${mins(t0)} min : ${Math.round(bot.time - t0)} s pour ${item} x${n} (${why})`);
  takeAll(bot, ids, item, n);
}

/** Takes `item` out of these reserves until the bag holds `n`. */
function takeAll(bot: Bot, ids: number[], item: string, n: number) {
  for (const id of ids) {
    const take = Math.min(bot.s.placed.find((p) => p.id === id)?.store.find((x) => x.id === item)?.n ?? 0, n - count(bot.s.inventory, item));
    if (take <= 0) continue;
    bot.walkTo(bot.s.placed.find((x) => x.id === id)!, 2);
    bot.send({ type: "take", id, item, n: take });
  }
}

/** Draws a path from building `id` to the nearest path tile of the camp (the tiles of one chain join the buildings they touch). */
function joinNetwork(bot: Bot, id: number) {
  const me = bot.s.placed.find((p) => p.id === id)!;
  let best: { x: number; y: number } | null = null, bd = Infinity;
  for (const k of Object.keys(bot.s.paths)) {
    const [x, y] = k.split(",").map(Number);
    const d = Math.max(Math.abs(x - me.x), Math.abs(y - me.y));
    if (d > 1 && d < bd) { bd = d; best = { x, y }; }
  }
  if (!best) return;
  bot.walkTo(me, 2);
  bot.think(3); // choose the tool
  for (let i = 1; i < bd; i++) {
    const t = { x: Math.round(me.x + (best.x - me.x) * i / bd), y: Math.round(me.y + (best.y - me.y) * i / bd) };
    bot.walkTo(t, 1);
    bot.send({ type: "path", tiles: [t], on: true });
  }
}

/** A piece the player makes by hand or on the slab (peg, bucket, pot, hinge...): the raw inputs from the plants, the made ones from the reserve. */
function handMade(bot: Bot, pile: number, rec: Bot["rules"]["recipes"][number], n: number, why: string) {
  const times = Math.ceil((n - count(bot.s.inventory, rec.out.id)) / rec.out.n);
  if (times <= 0) return;
  for (const c of rec.in) {
    if (bot.sources(c.id).length || c.id === "rope") bot.ensure(c.id, c.n * times);
    else fetch(bot, pile, c.id, c.n * times, why);
  }
  if (rec.at === "slab") bot.craftAtSlab(rec.id, times);
  else bot.send({ type: "craft", recipe: rec.id, n: times });
  bot.waitUntil(() => count(bot.s.inventory, rec.out.id) >= n, 120);
}

/** What can be had at each age (reach.ts), worked out once. */
const reached: Record<number, Set<string>> = {};

/** Builds `build` once the camp has made what it costs: raw things by hand, made things from the reserve. */
function make(bot: Bot, pile: number, build: string, near: { x: number; y: number }, link = true): number {
  const def = bot.rules.builds.find((b) => b.id === build)!;
  const raw = ["wood", "stone", "fiber"];
  const tm = bot.time;
  emptyBag(bot, pile, ["tablet"]);
  for (const c of def.cost) {
    if (raw.includes(c.id) || c.id === "rope" || c.id === "tablet") continue;
    // a recipe of a later age (cut stone out of concrete, age 9) is no way to make it now
    const reach = (reached[bot.s.age] ??= reachAt(bot.rules, bot.s.age).items);
    const hand = bot.rules.recipes.find((r) => r.out.id === c.id && !r.optional && (r.at === "hand" || r.at === "slab") && r.in.every((i) => reach.has(i.id)));
    // what a workshop of the camp makes already (cloth at the loom) is not made by hand out of wool
    const shop = bot.s.placed.some((p) => p.built && bot.rules.builds.find((b) => b.id === p.build)!.workshop?.out.some((o) => o.id === c.id));
    if (hand && !shop && !bot.sources(c.id).length) handMade(bot, pile, hand, c.n, build);
    else fetch(bot, pile, c.id, c.n, build);
  }
  const tf = bot.time;
  let id: number;
  try {
    id = buildWhenReady(bot, build, near);
  } catch (e) {
    throw new Error(`${(e as Error).message} (sac : ${bot.s.inventory.slots.map((x) => x.n + " " + x.id).join(", ")})`);
  }
  if (bot.time - tm > 60) waits.push(`${mins(tm)} min : ${Math.round(tf - tm)} s à attendre le camp + ${Math.round(bot.time - tf)} s de ramassage/pose pour bâtir ${build} (coût ${def.cost.map((c) => c.n + " " + c.id).join(", ")})`);
  // Path tiles that touch join into one network: a player draws ONE short link from the new building to the
  // nearest tile of the camp's network (not a path to every building).
  if (build === "woodpile") reserveIds.push(id);
  if (link) joinNetwork(bot, id);
  return id;
}

/** Hands the fioles a research needs to the school (it takes 10 at most), from the reserve. */
function feedSchool(bot: Bot, pile: number, school: number, item: string, n: number) {
  if (count(bot.s.inventory, item) < n) emptyBag(bot, pile);
  fetch(bot, pile, item, n, "l'école");
  bot.walkTo(bot.s.placed.find((p) => p.id === school)!, 2);
  bot.send({ type: "deposit", id: school, item, n: Math.min(n, count(bot.s.inventory, item)) });
}

/** Puts everything the bag holds into the reserve (the bag has only 16 places). */
function emptyBag(bot: Bot, pile: number, keep: string[] = []) {
  const p = bot.s.placed.find((x) => x.id === pile)!;
  bot.walkTo(p, 2);
  for (const sl of [...bot.s.inventory.slots]) if (!keep.includes(sl.id)) bot.send({ type: "deposit", id: pile, item: sl.id, n: sl.n });
}

/**
 * A player who sees a full reserve empties it of what nobody uses (fibres, flax, stones above 20). The robot does the
 * same every 30 s of game time and notes each time: every line is a stall the player would have felt.
 */
const tidied: string[] = [];
function watchReserves(bot: Bot) {
  const wait = bot.wait.bind(bot);
  let next = 30;
  bot.wait = (seconds: number) => {
    wait(seconds);
    if (bot.time > LIMIT.seconds) throw new Error(`fin des ${Math.round(LIMIT.seconds / 60)} minutes demandées`);
    if (bot.time < next) return;
    next = bot.time + 30;
    for (const p of bot.s.placed) {
      if (!p.built || !["woodpile", "granary"].includes(p.build)) continue;
      const total = p.store.reduce((n, x) => n + x.n, 0);
      if (total < 55) continue;
      tidied.push(`${(bot.time / 60).toFixed(1)} min : réserve #${p.id} pleine (${p.store.map((x) => x.n + " " + x.id).join(", ")})`);
      // what nobody uses is thrown away down to a third; the rest keeps its stock (a player spends it on the next building)
      p.store = p.store.map((x) => ["fiber", "flax", "stone", "rope", "coal", "clay"].includes(x.id) ? { id: x.id, n: Math.min(x.n, 10) } : x.id === "bark" ? { id: x.id, n: Math.min(x.n, 20) } : x.id === "plank" ? { id: x.id, n: Math.min(x.n, 30) } : x);
    }
  };
}


async function main() {
  LIMIT.seconds = Number(Deno.args.find((a) => !a.startsWith("--")) ?? 240) * 60;
  const { rules, problems } = checkRules(JSON.parse(await readGameText()));
  if (problems.length) throw new Error(JSON.stringify(problems));
  const bot = playFirstGame(rules);
  addPatches(bot);
  watchReserves(bot);
  const a2 = playAge2(bot);
  const pile = a2.pile;
  const study = (...ids: string[]) => ids.forEach((u) => bot.send({ type: "study", unlock: u }));
  try {
    // the school and the first lessons (ochre vials are made by hand on the slab: 1 stone and 1 fibre each)
    const tablets = (n: number, wait = true) => {
      bot.ensure("stone", n);
      bot.ensure("fiber", n);
      bot.craftAtSlab("tablet", n);
      if (wait) bot.waitUntil(() => count(bot.s.inventory, "tablet") >= n, 120);
      else bot.waitUntil(() => bot.s.queue.length === 0, 120);
    };
    tablets(3);
    const school = make(bot, pile, "school", { x: 14, y: 17 });
    // the one reserve (60 places) fills with what nobody uses: three more, each set to take one family of things
    const only = (id: number, items: string[]) => bot.send({ type: "configure", id, set: { only: items } });
    only(pile, ["stone", "fiber", "rope", "tablet"]);
    const reserves = [["wood"], ["plank"], ["plank", "cutstone", "brick"], ["bark", "cloth", "tar", "soot", "scroll"], ["coal", "clay"], ["flax", "resin", "grain", "bread", "iron_ore", "copper_ore", "iron_ingot", "copper_ingot", "nail", "beam"]];
    const piles = reserves.map((items, i) => {
      const id = make(bot, pile, "woodpile", { x: 6 + i * 3, y: 4 });
      only(id, items);
      return id;
    });
    // the buildings of the first game and of the age 2 chain are linked to the new reserves too
    for (const b of bot.s.placed.filter((p) => p.built && !["home", "house", "depot", "totem", "table", "fire"].includes(bot.rules.builds.find((d) => d.id === p.build)!.role))) {
      for (const r of piles) bot.path(b.id, r);
    }
    // the workshops stop when there is enough, so that they do not eat what the next building needs
    bot.send({ type: "configure", id: a2.engraver, set: { stopAt: 25 } });
    bot.send({ type: "configure", id: a2.rope, set: { stopAt: 12 } });
    study("grenier", "charbon", "terre_cuite", "four_briques", "mortier", "tissage", "mines", "bas_fourneau", "goudron", "fosse_goudron"); // the line holds 5 after the one running: the hall comes when there is room
    for (let i = 0; i < 2; i++) { // the bag holds only 16 pieces: five vials at a time (Ama takes them from the bag as she teaches)
      emptyBag(bot, pile);
      tablets(5, false);
    }
    for (const [item, n] of [["bark", 10], ["bark", 10], ["bark", 10]] as const) feedSchool(bot, pile, school, item, n);
    // wood runs short with one post (a plank takes two): two more at the oak grove south-west
    make(bot, pile, "gatherer", { x: -8, y: 22 });
    make(bot, pile, "gatherer", { x: -4, y: 24 });
    // more hands for the planks: a second carpenter and a second relay, then the cutter, then the homes
    make(bot, pile, "carpenter", { x: 8, y: 14 });
    make(bot, pile, "relay", { x: 18, y: 14 });
    make(bot, pile, "stonecutter", { x: 16, y: 20 });
    for (let i = 0; i < 3; i++) make(bot, pile, "cabane_a", { x: 8 + i * 4, y: 21 });
    // stones for the cutter: a post at the rocks, west (the same trip as in the first game)
    const stoneHut = make(bot, pile, "hut", { x: -30, y: -8 });
    const stonePost = make(bot, pile, "stonepicker", { x: -33, y: -11 });
    bot.path(stoneHut, stonePost);
    // as many hands as the workshops ask for: more homes, a third relay
    for (let i = 0; i < 3; i++) make(bot, pile, "cabane_a", { x: 8 + i * 4, y: 26 });
    make(bot, pile, "relay", { x: 24, y: 14 });
    // the ores and what they feed (soot needs coal and clay: the grinder first, then the research of the mines)
    make(bot, pile, "coalmine", { x: 37, y: 32 });
    make(bot, pile, "claypit", { x: 45, y: 25 });
    make(bot, pile, "grinder", { x: 26, y: 17 });
    make(bot, pile, "kiln", { x: 22, y: 23 });
    bot.send({ type: "configure", id: a2.engraver, set: { stopAt: 90 } });
    waitFor(bot, "la recherche des mines (25 écorces, 10 suies)", () => bot.s.unlocks.includes("mines"));
    make(bot, pile, "ironmine", { x: 37, y: 25 });
    make(bot, pile, "smelter_iron", { x: 31, y: 23 });
    make(bot, pile, "flaxpicker", { x: 37, y: 39 });
    make(bot, pile, "loom", { x: 35, y: 17 });
    waitFor(bot, "la recherche du goudron", () => bot.s.unlocks.includes("goudron"));
    make(bot, pile, "resintap", { x: 53, y: 25 });
    make(bot, pile, "tarpit", { x: 40, y: 16 });
    // the hall
    study("outils_fer", "halle");
    waitFor(bot, "la recherche de la halle", () => bot.s.unlocks.includes("halle"));
    make(bot, pile, "hall", { x: 20, y: 26 });
  } catch (e) {
    console.log("le robot s'arrête :", (e as Error).message);
  }

  // report
  if (Deno.env.get("WAITS")) console.log(waits.join("\n"));
  console.log(`\njoué ${mins(bot.time)} min, âge ${bot.s.age}, habitants ${bot.s.citizens.length}, refus ${bot.refusals.length}`);
  for (const j of bot.journal) console.log(`${mins(j.t).padStart(6)}  ${j.what}`);
  let last = 0;
  const gaps: string[] = [];
  for (const j of [...bot.journal, { t: bot.time, what: "(fin)" }]) {
    if (j.t - last > DEAD) gaps.push(`${mins(last)} -> ${mins(j.t)} min (${Math.round((j.t - last) / 60 * 10) / 10} min) avant « ${j.what} »`);
    last = j.t;
  }
  console.log(stalls.length ? `\nATTENTES DU JOUEUR > 3 min (${stalls.length}) :\n${stalls.join("\n")}` : "\nLe joueur n'a jamais attendu plus de 3 min le camp.");
  console.log(gaps.length ? `\nSANS AUCUN PROGRÈS, même en comptant le travail du joueur (> ${DEAD / 60} min) :\n${gaps.join("\n")}` : "\nAucun temps mort de plus de 3 min.");
  if (tidied.length) console.log(`\nRÉSERVES PLEINES VIDÉES PAR LE JOUEUR (${tidied.length}) :\n${tidied.slice(0, 12).join("\n")}`);
  // what stands still at the end, and why (the cause of the last dead time)
  const f = flows(bot.s, rules);
  console.log("\nà l'arrêt :", f.buildings.filter((b) => b.status !== "ok").map((b) => `${b.build}#${b.id} ${b.status} ${b.why?.code ?? ""}`).join(" | "));
  console.log("réserves :", bot.s.placed.filter((p) => p.build === "woodpile" || p.build === "granary").map((p) => `#${p.id} ${p.store.map((x) => x.n + " " + x.id).join(",")}`).join(" | "));
  if (bot.refusals.length) console.log("\nrefus :", bot.refusals.slice(0, 10));

  // the same findings as a JSON file, for the report tool (outils/zeo_robot.py): --json=path
  const jsonArg = Deno.args.find((a) => a.startsWith("--json="));
  if (jsonArg) {
    const st = bot.s.stats;
    const report = {
      minutes: Number(mins(bot.time)),
      age: bot.s.age,
      citizens: bot.s.citizens.length,
      // items of the rules that nothing ever produced or crafted
      neverMade: rules.items.map((i) => i.id).filter((id) => !(st.produced[id] ?? 0) && !(st.crafted[id] ?? 0)),
      // buildings standing still at the end, with the cause
      stopped: f.buildings.filter((b) => b.status !== "ok").map((b) => ({ build: b.build, id: b.id, status: b.status, why: b.why?.code ?? "" })),
      // objectives of the rules not done, and researches not done
      objectivesMissed: rules.objectives.map((o) => o.id).filter((id) => !bot.s.done.includes(id)),
      unlocksMissed: rules.unlocks.map((u) => u.id).filter((id) => !bot.s.unlocks.includes(id)),
      deadTimes: gaps.length,
      playerWaits: stalls.length,
      refusals: bot.refusals.length,
    };
    Deno.writeTextFileSync(jsonArg.slice("--json=".length), JSON.stringify(report, null, 1));
  }
}

if (import.meta.main) await main();
export type { Plant };
