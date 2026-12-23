/**
 * Browser trial of the start of the iso game, with the real mouse and keys: title, new game, walk, gather, save, load.
 * deno run -A --no-lock --no-check debut.ts <port> <shots folder>
 */
import { openGame, wait } from "./player.ts";
const [port = "8131", shots = "."] = Deno.args;
let bad = 0;
const check = (name: string, ok: boolean, info: unknown = "") => (ok || bad++, console.log(ok ? "OK  " : "RATE", name, typeof info === "string" ? info : JSON.stringify(info)));

const p = await openGame(port, shots);
try {
  check("the page opens", true, `${await p.open()} ms`);
  await wait(5000);
  await p.shot("title");
  await p.newGame();
  await wait(2500);
  await p.shot("play");
  for (const [key, sx, sy] of [["KeyW", 0, -1], ["KeyD", 1, 0], ["KeyS", 0, 1], ["KeyA", -1, 0]] as const) {
    const from = await p.pos();
    await p.page.keyboard.down(key);
    await wait(500);
    if (key === "KeyD") await p.shot("walk");
    await p.page.keyboard.up(key);
    const to = await p.pos(), dx = to.x - from.x, dy = to.y - from.y;
    check(`walks with ${key}`, (dx - dy) * sx - (dx + dy) * sy > 0.5, { from, to });
  }
  const fps = p.ask("new Promise((r) => { let n = 0, worst = 0, last = performance.now(); const t = last, f = () => { const now = performance.now(); n++; worst = Math.max(worst, now - last); last = now; now - t > 4000 ? r({ fps: Math.round(n / 4), worst: Math.round(worst) }) : requestAnimationFrame(f); }; f(); })");
  await p.page.keyboard.down("KeyD");
  await p.page.keyboard.down("ShiftLeft");
  console.log("while running:", await fps);
  await p.page.keyboard.up("ShiftLeft");
  await p.page.keyboard.up("KeyD");
  check("wood is cut", await p.gather("wood", 3, 40), await p.ask("__jeu.session.state.inventory.slots"));
  await p.shot("cut");
  await p.page.keyboard.press("KeyG");
  await wait(2500);
  await p.shot("sky");
  await p.page.keyboard.press("KeyG");
  await wait(500);
  const now = () => p.ask("({ n: Object.keys(__jeu.session.state.harvested).length, t: __jeu.session.state.time, slots: __jeu.session.state.inventory.slots })");
  await p.page.keyboard.press("Escape");
  await wait(400);
  await p.shot("pause");
  const before = await now();
  await p.click("Sauver et revenir au titre");
  await wait(600);
  await p.open();
  await p.click("Continuer");
  await p.playing();
  await wait(1500);
  const after = await now();
  check("the game goes on where it was", after.n === before.n && after.t >= before.t && JSON.stringify(after.slots) === JSON.stringify(before.slots), { before, after });
  check("its saves have their own prefix", await p.ask("Object.keys(localStorage).every((k) => k.startsWith('iso2.') || !/zeoiso/.test(k))"), await p.ask("Object.keys(localStorage)"));
  await p.shot("loaded");
} catch (e) {
  check("the trial ends", false, (e as Error).message);
  await p.shot("stopped");
}
console.log("missing pictures:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')"));
check("no error in the page", !p.errors.length, [...new Set(p.errors)].slice(0, 12));
await p.browser.close();
console.log(bad ? `${bad} RATE` : "TOUT EST BON");
Deno.exit(bad ? 1 : 0);
