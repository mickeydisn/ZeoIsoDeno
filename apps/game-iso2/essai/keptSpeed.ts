/**
 * How fast the kept games of the robot are drawn in the real page: by day, at night, in the rain or the snow, seen from far
 * and near, walking, sliding and zooming. Pictures a second, and the longest wait between two of them (ms).
 *   deno run -A --no-lock --no-check keptSpeed.ts <port> <shots folder> <kept game .json.gz>...
 * (server of serveur.ts; the files are only read). WORKER=<file.js>: another build of the drawing worker, to compare.
 * EFFECTS=off|light|normal|strong: the beautiful effects (their cost, ms a picture, in brackets at the end).
 */
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { phaseOf } from "../../../libs/engine/game/clock.ts";
import { weatherAt } from "../../../libs/engine/game/weather.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { openGame, wait } from "./player.ts";

const [port = "8128", shots = ".", ...games] = Deno.args, other = Deno.env.get("WORKER"), mine = String(Number(port) + 100);
if (other) {
  const script = await Deno.readTextFile(other);
  // the same server, but for one file
  Deno.serve({ port: Number(mine), onListen() {} }, async (r) => {
    const u = new URL(r.url), got = await fetch(`http://127.0.0.1:${port}${u.pathname}${u.search}`, { method: r.method, body: r.body, headers: r.headers });
    if (!u.pathname.endsWith("/sceneWorker.ts")) return new Response(got.body, { status: got.status, headers: got.headers });
    await got.body?.cancel();
    return new Response(script, { headers: got.headers });
  });
}
const EFFECTS = Deno.env.get("EFFECTS");
const { rules } = checkRules(JSON.parse(await readGameText()));
const p = await openGame(other ? mine : port, shots);
// the figures are said by the drawing worker: listen to every worker of the page
await p.page.evaluateOnNewDocument(`(() => { const W = Worker; globalThis.__stats = []; globalThis.__workers = [];
  globalThis.Worker = class extends W { constructor(...a) { super(...a); __workers.push(this); this.addEventListener("message", (e) => e.data?.action === "stats" && __stats.push(e.data)); } }; })()`);

const keys = async (held: string, ms: number) => {
  await p.page.keyboard.down(held);
  await wait(ms);
  await p.page.keyboard.up(held);
};
const wheel = async (notches: number, every = 110) => {
  await p.page.mouse.move(800, 450);
  for (let i = 0; i < Math.abs(notches); i++) await p.page.mouse.wheel({ deltaY: Math.sign(notches) * 100 }), await wait(every);
};
const slide = async () => {
  for (const way of [1, -1, 1, -1]) {
    await p.page.mouse.move(800 + way * 500, 450 + way * 220);
    await p.page.mouse.down({ button: "middle" });
    for (let i = 0; i < 40; i++) await p.page.mouse.move(800 + way * (500 - i * 25), 450 + way * (220 - i * 11)), await wait(16);
    await p.page.mouse.up({ button: "middle" });
  }
};
/** What the drawing worker says while `act` is done (4 s at least). */
async function during(name: string, act: () => Promise<unknown> = () => wait(4200)): Promise<string> {
  await p.ask("__stats.length = 0, __workers.forEach((w) => w.postMessage({ action: 'stats', on: true }))");
  await act();
  await wait(300);
  const s: Record<string, number>[] = await p.ask("__stats"), fps = s.map((x) => x.fps);
  return `${name} ${Math.round(fps.reduce((a, b) => a + b, 0) / (s.length || 1))} (${Math.round(Math.min(...fps))}, ${Math.round(Math.max(...s.map((x) => x.worst)))} ms)${EFFECTS ? ` [${(s.reduce((a, x) => a + (x.effects ?? 0), 0) / (s.length || 1)).toFixed(1)}]` : ""}`;
}

try {
  for (const game of games) {
    const age = game.match(/age\d+|resume/)![0];
    const kept = await new Response((await Deno.open(game)).readable.pipeThrough(new DecompressionStream("gzip"))).json();
    const save = typeof kept.save === "string" ? JSON.parse(kept.save) : kept.save, file = await Deno.makeTempFile({ suffix: ".json" });
    await p.open();
    await wait(1200);
    save.world.id = await p.ask("__jeu.worldId()");
    await Deno.writeTextFile(file, JSON.stringify(save));
    await p.click("Sauvegardes");
    await wait(300);
    await (await p.page.$("[data-do=file]")).uploadFile(file);
    await wait(600);
    await p.click("Oui, charger");
    await p.playing();
    if (EFFECTS) await p.ask(`__iso.effects.set(${JSON.stringify(EFFECTS === "off" ? { on: false } : { on: true, strength: EFFECTS })})`);
    await wait(4000);
    /** The next hour like this. */
    const go = async (phase: string, skies: string[]) => {
      let t = await p.ask("__jeu.session.state.time");
      for (const end = t + 2e5; t < end; t += 20) if (phaseOf(t, rules.settings, save.clockStart) === phase && skies.includes(weatherAt(save.seed, t, rules, save.clockStart).kind)) break;
      await p.ask(`__jeu.session.state.time = ${t}`);
      await wait(2000);
    };
    const shot = (name: string) => p.page.screenshot({ path: `${shots}/${age}-${name}.png` }), out: string[] = [];
    await go("day", ["clear"]);
    await shot("near");
    out.push(await during("near", () => keys("KeyD", 2100).then(() => keys("KeyA", 2100))));
    await wheel(3);
    await wait(1200);
    await shot("day");
    out.push(await during("far, day"), await during("walk", () => keys("KeyD", 2100).then(() => keys("KeyA", 2100))));
    await go("night", ["clear"]);
    await shot("night");
    out.push(await during("night"));
    await go("day", ["rain", "snow"]);
    await shot("rain");
    out.push(await during("rain"));
    out.push(await during("slide", slide));
    out.push(await during("zoom", () => wheel(6).then(() => wheel(-9)).then(() => wheel(9)).then(() => wheel(-6))));
    const last = (await p.ask("__stats")).at(-1);
    console.log(age.padEnd(6), out.join(" | "), "| sheets", last?.sheetMB, "MB, ground", last?.groundMB, "MB", EFFECTS ? await p.ask("JSON.stringify(__iso.effects.state)") : "");
    await Deno.remove(file);
  }
} catch (e) {
  console.log("STOPPED", String(e));
} finally {
  console.log("errors:", JSON.stringify([...new Set(p.errors)].slice(0, 8)));
  await p.browser.close().catch(() => {});
  Deno.exit(0);
}
