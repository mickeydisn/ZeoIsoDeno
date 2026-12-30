/**
 * Browser trial of the take-off. The kept game of age 9 has no launch pad yet: the script writes a built pad, loaded
 * with all the rules ask, on free ground beside the player, then the launch is ordered to the rules. From there on
 * nothing is touched: countdown, climb and end screen are what a player sees. Pictures and figures are printed.
 *   deno run -A --no-lock --no-check launch.ts <port> <shots folder> <age9.json.gz> [WxH]
 */
import { openGame, wait } from "./player.ts";

const [port = "8126", shots = ".", kept = ""] = Deno.args;
const p = await openGame(port, shots);
const [vw, vh] = (Deno.args[3] ?? "1600x900").split("x").map(Number);
await p.page.setViewport({ width: vw, height: vh });

/** In the page: a built, loaded pad on 5 x 5 free dry tiles near the player. */
const PAD = `(() => {
  const s = __jeu.session.state, rules = __jeu.rules, l = __iso.land(), me = __iso.scene.walk.pos;
  const taken = new Set([...Object.keys(s.paths), ...s.placed.flatMap((q) => q.cells.map((c) => c.x + "," + c.y))]);
  const free = (x, y) => { for (let i = -1; i < 6; i++) for (let j = -1; j < 6; j++) if (taken.has((x + i) + "," + (y + j)) || l.land.wetTile(x + i, y + j)) return false; return true; };
  let spot = null;
  for (let r = 3; r < 60 && !spot; r++) for (let a = 0; a < 48 && !spot; a++) { const x = Math.round(me.x + Math.cos(a / 48 * 6.283) * r) - 2, y = Math.round(me.y + Math.sin(a / 48 * 6.283) * r) - 2; if (free(x, y)) spot = { x, y }; }
  const cells = []; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) cells.push({ x: spot.x + i, y: spot.y + j });
  const store = [...(rules.parts ?? []).map((q) => ({ id: q.fixed, n: 1 })), ...rules.launch.needs.map((n) => ({ ...n }))];
  const id = s.nextId++;
  s.placed.push({ id, build: rules.builds.find((b) => b.role === "launchpad").id, ...spot, r: 0, cells, progress: 1, built: true, store, input: [], worker: null, supply: null });
  return spot; })()`;

try {
  await p.open();
  await wait(1500);
  await p.importGame(kept);
  await wait(5000);
  const spot = await p.ask(PAD);
  console.log("pad at", JSON.stringify(spot));
  // the pad is shown before the launch: the rocket stands on it
  await p.ask(`__jeu.syncBuilt?.(0, true), __iso.scene.camera.lookAt({ x: ${spot.x} + 2.5, y: ${spot.y} + 2.5 }, 3)`);
  await wait(2500);
  await p.page.mouse.click(800, 450, { button: "middle" });
  await p.ask("(() => { const s = __iso.sound, log = globalThis.__heard = {}, play = s.play.bind(s); s.play = (n, ...a) => { const ok = play(n, ...a); if (ok) log[n] = (log[n] ?? 0) + 1; return ok; }; })()");
  await p.shot("standing");
  console.log("launch:", JSON.stringify((await p.ask("__jeu.act({ type: 'launch' })")).map((e: any) => e.type)));
  /** The countdown goes by the game's time, the climb by the wall's. */
  const until = async (t: number) => {
    while ((await p.ask("__jeu.session.state.launch?.t ?? 99")) < t) await wait(100);
  };
  const shot = async (name: string) => {
    await p.shot(name);
    console.log(name, JSON.stringify(await p.ask("({ t: __jeu.session.state.launch?.t, ended: !!__jeu.session.state.ended, film: !!document.querySelector('.launch-film'), end: getComputedStyle(document.querySelector('.end-screen') ?? document.body).visibility })")));
  };
  for (const [t, name] of [[0.3, "ready"], [5, "town"], [12, "pad"], [24, "smoke"], [27.6, "ignition"]] as const) {
    await until(t);
    await shot(name);
  }
  await until(98);
  const t0 = Date.now(), at = (s: number) => wait(Math.max(0, t0 + s * 1000 - Date.now()));
  for (const [seconds, name] of [[2.2, "lift"], [4.6, "climb"], [6.8, "leaving"], [11, "end"]] as const) {
    await at(seconds);
    await shot(name);
  }
  console.log("after", JSON.stringify(await p.ask("({ fits: document.querySelector('.end-screen').scrollHeight <= innerHeight, film: !!document.querySelector('.launch-film'), cls: document.body.classList.contains('i2-liftoff'), end: !document.querySelector('.end-screen')?.hidden })")));
  console.log("heard", JSON.stringify(await p.ask("__heard")));
  await p.click("Continuer la partie");
  await wait(2500);
  await p.shot("going-on");
  const before = await p.ask("__jeu.session.state.time");
  await wait(2000);
  console.log("goes on", await p.ask("__jeu.session.state.time") > before);
} catch (e) {
  console.log("STOPPED", String(e));
  await p.shot("stopped").catch(() => {});
} finally {
  console.log("errors:", JSON.stringify([...new Set(p.errors)].slice(0, 8)));
  await p.browser.close().catch(() => {});
  Deno.exit(0);
}
