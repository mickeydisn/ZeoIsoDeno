/**
 * Browser trial of the reeds and the foam: a kept game, the eye on the natural water nearest to the player (two zooms),
 * then on a canal that the script writes into the state on dry ground beside it. Prints what was laid and the frame
 * figures of the drawing worker with and without the pieces.
 *   deno run -A --no-lock --no-check banks.ts <port> <shots folder> <kept game .json.gz>
 */
import { openGame, wait } from "./player.ts";

const [port = "8126", shots = ".", kept = ""] = Deno.args;
const p = await openGame(port, shots);
await p.page.evaluateOnNewDocument(`(() => { const W = Worker; globalThis.__stats = []; globalThis.__workers = [];
  globalThis.Worker = class extends W { constructor(...a) { super(...a); __workers.push(this); this.addEventListener("message", (e) => e.data?.action === "stats" && __stats.push(e.data)); } }; })()`);
const fps = async (what: string) => {
  await p.ask("__stats.length = 0, __workers.forEach((w) => w.postMessage({ action: 'stats', on: true }))");
  await wait(6000);
  const s: Record<string, number>[] = (await p.ask("__stats")).slice(1), mean = (k: string) => Math.round(s.reduce((n, x) => n + x[k], 0) / (s.length || 1) * 10) / 10;
  console.log(what, "fps", mean("fps"), "ground", mean("ground"), "ms");
};
/** In the page: the water tile beside land nearest to the player that has the most water round it. */
const SHORE = `(() => { const l = __iso.land().land, me = __iso.scene.walk.pos;
  for (let r = 4; r < 120; r += 2) for (let a = 0; a < 64; a++) { const x = Math.round(me.x + Math.cos(a / 64 * 6.283) * r), y = Math.round(me.y + Math.sin(a / 64 * 6.283) * r);
    let w = 0; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) w += l.wetTile(x + i, y + j) ? 1 : 0;
    if (w > 18 && w < 36 && !__jeu.session.state.placed.some((q) => Math.hypot(q.x - x, q.y - y) < 14)) return { x, y }; }
  return null; })()`;
const look = (at: { x: number; y: number }) => p.ask(`__iso.scene.camera.lookAt(${JSON.stringify(at)}, 600)`);

try {
  await p.open();
  await wait(1500);
  await p.importGame(kept);
  await wait(5000);
  const shore = await p.ask(SHORE);
  console.log("shore", JSON.stringify(shore));
  await look(shore);
  await wait(3000);
  await p.shot("shore");
  console.log("laid", JSON.stringify(await p.ask(`(() => { const n = {}; for (const g of __iso.scene.banks.things(__iso.scene.middle, {}, () => false)) n[g.label] = (n[g.label] ?? 0) + 1; return n; })()`)));
  await p.page.mouse.move(800, 450);
  for (let i = 0; i < 4; i++) await p.page.mouse.wheel({ deltaY: -100 }), await wait(150);
  await wait(2500);
  await p.shot("shore-close");
  await fps("with reeds");
  // a canal dug from the shore into the land
  console.log("canal", await p.ask(`(() => { const s = __jeu.session.state, l = __iso.land().land, c = { ...(s.canals ?? {}) }; let n = 0;
    const taken = new Set([...Object.keys(s.paths), ...s.placed.flatMap((q) => q.cells.map((t) => t.x + "," + t.y))]);
    for (let r = 2; r < 40 && n < 40; r++) for (let j = 0; j < 40 && !n; j++) { const x = ${shore.x} + r, y = ${shore.y} - 20 + j; let ok = true;
      for (let i = -1; i < 17; i++) for (let k = -1; k < 3; k++) if (l.wetTile(x + i, y + k) || taken.has((x + i) + "," + (y + k))) ok = false;
      if (ok) for (let i = 0; i < 16; i++) for (let k = 0; k < 2; k++) c[(x + i) + "," + (y + k)] = 1, n++, globalThis.__at = { x: x + 8, y: y + 1 }; }
    s.canals = c; __jeu.syncBuilt?.(0, true); return n; })()`));
  await look(await p.ask("__at"));
  await wait(3500);
  await p.shot("canal");
  await p.ask("__iso.scene.list.set('waterside', []), __iso.scene.banksFor = 'off', __iso.scene.waterside = () => {}");
  await wait(1500);
  await fps("without reeds");
} catch (e) {
  console.log("STOPPED", String(e));
  await p.shot("stopped").catch(() => {});
} finally {
  console.log("errors:", JSON.stringify([...new Set(p.errors)].slice(0, 8)));
  await p.browser.close().catch(() => {});
  Deno.exit(0);
}
