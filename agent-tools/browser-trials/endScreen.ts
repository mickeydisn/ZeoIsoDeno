/**
 * Browser trial of the end screen on small windows: a kept game is marked ended (figures of the rules), then the
 * screen is pictured at each size and must not need scrolling.
 *   deno run -A --no-lock --no-check endScreen.ts <port> <shots folder> <kept game .json.gz>
 */
import { openGame, wait } from "./player.ts";

const [port = "8126", shots = ".", kept = ""] = Deno.args;
const p = await openGame(port, shots);
try {
  await p.page.setViewport({ width: 1280, height: 720 });
  await p.open();
  await wait(1500);
  await p.importGame(kept);
  await wait(3000);
  await p.ask("__jeu.session.state.ended = { time: 1, figures: { ages: { 1: 60, 2: 60, 3: 60, 4: 60, 5: 60, 6: 60, 7: 60, 8: 60, 9: 60 }, time: 22000, made: 47008, bestPerMin: 518, people: 114, buildings: 253, parts: 7, relics: 0, trades: 0, objectives: 30, handCrafts: 217 } }");
  await wait(2000);
  for (const [w, h] of [[1280, 720], [1366, 768]]) {
    await p.page.setViewport({ width: w, height: h });
    await wait(800);
    console.log(`${w}x${h}`, JSON.stringify(await p.ask("(() => { const e = document.querySelector('.end-screen'); return { shown: !e.hidden, needs: e.scrollHeight, has: e.clientHeight, fits: e.scrollHeight <= e.clientHeight }; })()")));
    await p.shot(`end-${w}x${h}`);
  }
} catch (e) {
  console.log("STOPPED", String(e));
} finally {
  console.log("errors:", JSON.stringify([...new Set(p.errors)].slice(0, 8)));
  await p.browser.close().catch(() => {});
  Deno.exit(0);
}
