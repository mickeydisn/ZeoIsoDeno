/**
 * Browser trial of the kept games of the robot in the real page: each is imported by "Sauvegardes" and "Oui, charger",
 * compared with its file, pictured by day, close, far, at night and in the rain or the snow, and its frame rate measured.
 *   deno run -A --no-lock --no-check kept.ts <port> <shots folder> <kept game .json.gz>...
 * (server of serveur.ts; the files are only read)
 */
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { phaseOf } from "../../../libs/engine/game/clock.ts";
import { weatherAt } from "../../../libs/engine/game/weather.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { openGame, wait } from "./player.ts";

const [port = "8128", shots = ".", ...games] = Deno.args;
const { rules } = checkRules(JSON.parse(await readGameText()));
const p = await openGame(port, shots);
// the frame rate is said by the drawing worker: listen to every worker of the page
await p.page.evaluateOnNewDocument(`(() => { const W = Worker; globalThis.__stats = []; globalThis.__workers = [];
  globalThis.Worker = class extends W { constructor(...a) { super(...a); __workers.push(this); this.addEventListener("message", (e) => e.data?.action === "stats" && __stats.push(e.data)); } }; })()`);
const shot = (name: string) => p.page.screenshot({ path: `${shots}/${name}.png` });
const count = (s: any) => ({ age: s.age, placed: s.placed.length, citizens: s.citizens.length, paths: Object.keys(s.paths).length, bridges: Object.keys(s.bridges ?? {}).length, unlocks: s.unlocks.length, stock: s.placed.reduce((n: number, q: any) => n + (q.store ?? []).reduce((m: number, x: any) => m + (x?.n ?? 0), 0), 0), bag: s.inventory.slots.reduce((n: number, x: any) => n + (x?.n ?? 0), 0) });
const wheel = async (notches: number) => {
  await p.page.mouse.move(800, 450);
  for (let i = 0; i < Math.abs(notches); i++) await p.page.mouse.wheel({ deltaY: Math.sign(notches) * 100 }), await wait(150);
};

/** The drawing worker's own figures over 6 s. */
async function fps(what: string) {
  await p.ask("__stats.length = 0, __workers.forEach((w) => w.postMessage({ action: 'stats', on: true }))");
  await wait(6000);
  const s: Record<string, number>[] = (await p.ask("__stats")).slice(1), mean = (k: string) => Math.round(s.reduce((n, x) => n + x[k], 0) / (s.length || 1) * 10) / 10;
  console.log(what, "fps", mean("fps"), "worst", Math.max(0, ...s.map((x) => x.worst)), "ms, drawn", s.at(-1)?.drawn, "ground", mean("ground"), "sprites", mean("sprites"), "items", mean("items"), "ms");
}

/** A time from `from` on when `yes` holds. */
const when = (from: number, yes: (t: number) => boolean) => {
  for (let t = from; t < from + 2e5; t += 20) if (yes(t)) return t;
  return from;
};

try {
  for (const game of games) {
    const age = game.match(/age\d+|resume/)![0];
    const kept = await new Response((await Deno.open(game)).readable.pipeThrough(new DecompressionStream("gzip"))).json();
    const save = typeof kept.save === "string" ? JSON.parse(kept.save) : kept.save, file = await Deno.makeTempFile({ suffix: ".json" });
    await p.open();
    await wait(1500);
    save.world.id = await p.ask("__jeu.worldId()");
    await Deno.writeTextFile(file, JSON.stringify(save));
    await p.click("Sauvegardes");
    await wait(300);
    await (await p.page.$("[data-do=file]")).uploadFile(file);
    await wait(600);
    await p.click("Oui, charger");
    await p.playing();
    const loaded = count(await p.ask("__jeu.session.state")), had = count(save);
    console.log(age, "loaded", JSON.stringify(loaded), JSON.stringify(loaded) === JSON.stringify(had) ? "same as the file" : `FILE ${JSON.stringify(had)}`);
    await wait(7000);
    await shot(`${age}-day`);
    await wheel(-3);
    await wait(2500);
    await shot(`${age}-close`);
    await wheel(6);
    await wait(2500);
    await shot(`${age}-far`);
    await fps(`${age} far view as kept`);
    // PHASES=1: also at noon and at night, to tell what a slow picture comes from
    if (Deno.env.get("PHASES")) {
      for (const phase of ["day", "night"]) {
        await p.ask(`__jeu.session.state.time = ${when(await p.ask("__jeu.session.state.time"), (t) => phaseOf(t, rules.settings, save.clockStart) === phase && weatherAt(save.seed, t, rules, save.clockStart).kind === "clear")}`);
        await wait(3000);
        await fps(`${age} far view, clear ${phase}`);
      }
    }
    await wheel(-3);
    const now = await p.ask("__jeu.session.state.time"), at = (t: number) => p.ask(`__jeu.session.state.time = ${t}`);
    await at(when(now, (t) => phaseOf(t, rules.settings, save.clockStart) === "night"));
    await wait(3500);
    await shot(`${age}-night`);
    await at(when(now, (t) => phaseOf(t, rules.settings, save.clockStart) === "day" && ["rain", "snow"].includes(weatherAt(save.seed, t, rules, save.clockStart).kind)));
    await wait(3500);
    await shot(`${age}-weather`);
    console.log(age, "after playing", JSON.stringify(count(await p.ask("__jeu.session.state"))));
  }
} catch (e) {
  console.log("STOPPED", String(e));
  await shot("stopped").catch(() => {});
} finally {
  console.log("errors:", JSON.stringify([...new Set(p.errors)].slice(0, 8)));
  await p.browser.close().catch(() => {});
  Deno.exit(0);
}
