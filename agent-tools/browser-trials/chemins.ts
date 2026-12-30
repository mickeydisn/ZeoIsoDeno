/**
 * Browser trial of the paths, drawn with the real mouse: straight, bend, crossing, along a slope, to a door, over another.
 * deno run -A --no-lock --no-check chemins.ts <port> <shots folder>
 */
import { type At, openGame, wait } from "./player.ts";
const [port = "8131", shots = "."] = Deno.args;
let bad = 0;
const check = (name: string, ok: boolean, info: unknown = "") => (ok || bad++, console.log(ok ? "OK  " : "RATE", name, JSON.stringify(info)));
const p = await openGame(port, shots);
const paths = (): Promise<string[]> => p.ask("Object.keys(__jeu.session.state.paths)");
const drawn = () => p.ask("JSON.stringify([...__iso.scene.list.wanted.values()].filter((t) => /^net:-?\\d/.test(t.id)).map((t) => [t.id, t.label]).sort())");
/** Draws a line through points; the pieces shown while dragging must be the ones laid. */
async function line(name: string, ...at: At[]): Promise<void> {
  const before = (await paths()).length;
  await p.page.keyboard.press("KeyC");
  await wait(200);
  await p.mouse(at[0].x + 0.5, at[0].y + 0.5);
  await p.page.mouse.down();
  for (let k = 1; k < at.length; k++) {
    const n = Math.max(Math.abs(at[k].x - at[k - 1].x), Math.abs(at[k].y - at[k - 1].y));
    for (let i = 1; i <= n; i++) await p.mouse(at[k - 1].x + (at[k].x - at[k - 1].x) * i / n + 0.5, at[k - 1].y + (at[k].y - at[k - 1].y) * i / n + 0.5);
  }
  await wait(250);
  const shown = await drawn(), refused = await p.ask("!!__jeu.trail.grade?.refused || !!__iso.scene.route?.bad.length || !!__iso.scene.route?.wet.length");
  await p.shot(`${name}-preview`);
  await p.page.mouse.up();
  await wait(500);
  await p.page.keyboard.press("Escape");
  await wait(700);
  const laid = await drawn(), tiles = (await paths()).length - before, steps = (s: string) => s.replace(/\["net:[^:"\]]*:[^\]]*\],?/g, "").replace(/,\]$/, "]");
  check(`${name}: ${refused ? "refused by the ground, shown so" : "laid as shown"}`, (refused ? tiles === 0 : tiles > 0) && steps(shown) === steps(laid), { tiles });
  await p.shot(name);
}
try {
  await p.open();
  await wait(3000);
  await p.newGame();
  await wait(2500);
  const camp: At = await p.ask("(({ x, y }) => ({ x: Math.floor(x), y: Math.floor(y) }))(__jeu.session.state.home)"), at = (x: number, y: number) => ({ x: camp.x + x, y: camp.y + y });
  const cab: At[] = await p.ask("__jeu.session.state.placed[0].cells");
  for (let i = 0; i < 3; i++) await p.page.mouse.wheel({ deltaY: -120 });
  await wait(1200);
  await p.shot("start");
  await line("straight", at(-3, -3), at(4, -3));
  await line("bend", at(-3, 4), at(-3, 1), at(1, 1));
  await line("crossing", at(1, -5), at(1, 0));
  await line("over", at(-3, -3), at(-3, 3));
  await line("door", at(4, -3), { x: cab[0].x, y: at(0, -3).y }, cab[0]);
  const hill = await p.ask(`(() => { const l = __iso.land(), X = ${camp.x}, Y = ${camp.y};
    for (let r = 4; r < 50; r++) for (let a = -r; a <= r; a++) for (const [i, j] of [[a, r], [a, -r], [r, a], [-r, a]]) for (const [u, w] of [[1, 0], [0, 1]]) {
      const t = Array.from({ length: 8 }, (_, k) => [X + i + k * u, Y + j + k * w]), v = t.map(([x, y]) => l.levelAt(x, y));
      if (new Set(v).size >= 3 && t.every(([x, y]) => !l.land.wetTile(x, y))) return { from: { x: t[0][0], y: t[0][1] }, to: { x: t[7][0], y: t[7][1] }, v };
    } return null; })()`);
  if (hill) {
    await p.walkTo((hill.from.x + hill.to.x) / 2, (hill.from.y + hill.to.y) / 2, 3);
    await wait(800);
    await line("slope", hill.from, hill.to);
    const after: number[] = await p.ask(`(() => { const a = ${JSON.stringify(hill.from)}, b = ${JSON.stringify(hill.to)}; return Array.from({ length: 8 }, (_, k) => __iso.land().levelAt(a.x + (b.x - a.x) * k / 7, a.y + (b.y - a.y) * k / 7)); })()`);
    check("it climbs one level at a time", after.every((v, k) => !k || Math.abs(v - after[k - 1]) <= 1), { before: hill.v, after });
  } else check("a slope", false);
} catch (e) {
  check("the trial ends", false, (e as Error).message);
  await p.shot("stopped");
}
console.log("missing pictures:", await p.ask("[...(globalThis.__iso?.missing ?? [])].join(' ')"), "errors:", [...new Set(p.errors)].slice(0, 8));
await p.browser.close();
console.log(bad ? `${bad} RATE` : "TOUT EST BON");
Deno.exit(bad ? 1 : 0);
