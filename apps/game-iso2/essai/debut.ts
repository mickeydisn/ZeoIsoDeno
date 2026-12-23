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
  // a path over a step of the land, seen from near: a jump of 2 levels if there is one near (the earth must move), else steps of 1 (it need not)
  const near = (steep: boolean) => p.ask(`(() => { const l = __iso.land(), { x, y } = __iso.scene.player.pos, X = Math.floor(x), Y = Math.floor(y); let best = null;
    for (let r = 3; r < 40 && !best; r++) for (let a = -r; a <= r && !best; a++) for (const [i, j] of [[a, r], [a, -r], [r, a], [-r, a]]) {
      const t = Array.from({ length: 10 }, (_, k) => [X + i + k, Y + j]), v = t.map(([u, w]) => l.levelAt(u, w));
      if ((${steep} ? Math.max(...v) - Math.min(...v) < 4 && v.some((n, k) => k && Math.abs(n - v[k - 1]) > 1) : new Set(v).size === 3) && t.every(([u, w]) => !l.land.wetTile(u, w))) { best = { from: { x: X + i, y: Y + j }, to: { x: X + i + 9, y: Y + j }, levels: v }; break; }
    } return best; })()`);
  const steep = await near(true), line = steep ?? await near(false);
  if (line) {
    const mid = { x: (line.from.x + line.to.x) / 2, y: line.from.y - 2 };
    await p.walkTo(mid.x, mid.y, 2);
    await p.shot("slope-before");
    await p.page.keyboard.press("KeyC");
    await wait(200);
    await p.mouse(line.from.x + 0.5, line.from.y + 0.5);
    await p.page.mouse.down();
    for (let i = 1; i <= 9; i++) await p.mouse(line.from.x + i + 0.5, line.from.y + 0.5), await wait(60);
    await p.shot("slope-preview");
    await p.page.mouse.up();
    await wait(400);
    await p.page.keyboard.press("Escape");
    await p.mouse(mid.x, mid.y);
    for (let i = 0; i < 4; i++) await p.page.mouse.wheel({ deltaY: -120 });
    await wait(1500);
    await p.shot("slope-path");
    const laid = await p.ask("({ paths: Object.keys(__jeu.session.state.paths).length, earth: Object.keys(__jeu.session.state.earth ?? {}).length })");
    check("a path is laid over a step", laid.paths >= 10, { line, laid });
    if (steep) check("the earth moves under it", laid.earth > 0, laid);
    else console.log("no jump of 2 levels near the camp: the earth has nothing to move");
  } else check("a step of land near the camp", false);
  for (let i = 0; i < 80 && await p.ask("__iso.scene.shown.night") < 0.9; i++) await p.pass(10), await wait(120);
  await wait(1200);
  check("the night comes", await p.ask("__iso.scene.shown.night") >= 0.9);
  await p.shot("night");
} catch (e) {
  check("the trial ends", false, (e as Error).message);
  await p.shot("stopped");
}
console.log("missing pictures:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')"));
check("no error in the page", !p.errors.length, [...new Set(p.errors)].slice(0, 12));
await p.browser.close();
console.log(bad ? `${bad} RATE` : "TOUT EST BON");
Deno.exit(bad ? 1 : 0);
