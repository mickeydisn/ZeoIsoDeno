/**
 * The hands of the player at a workshop of a town at work, with the real mouse: what the card says, a short click (the
 * window), then 20 s beside it and 20 s with the button held. Nothing is given.
 *   deno run -A --no-lock --no-check hands.ts <port> <shots folder> <kept game .json.gz> [build]
 */
import type { GameState } from "../../../libs/engine/game/types.ts";
import { Chores } from "./chores.ts";
import { openGame, wait } from "./player.ts";

const [port = "8131", shots = ".", kept = "", build = "tapeworks"] = Deno.args;
const p = await openGame(port, shots), chores = new Chores(p, Date.now() + 240000, () => Promise.reject(new Error("no place")), console.log);
const state = async (): Promise<GameState> => JSON.parse(await p.ask("JSON.stringify(__jeu.session.state)"));
const card = () => p.ask("[...document.querySelectorAll('div')].filter((x) => x.offsetWidth && /^À faire/.test(x.innerText.trim())).map((x) => x.innerText.replace(/\\s+/g, ' ')).sort((a, b) => b.length - a.length)[0]?.slice(0, 200) ?? ''");
try {
  await p.open(), await wait(800), await p.importGame(kept), await wait(2500);
  console.log("the card:", await card()), await p.shot("town");
  const q = (await state()).placed.find((x) => x.build === build && x.built)!, m = chores.middle(q), out = await p.ask(`__jeu.rules.builds.find((b) => b.id === "${build}").workshop.out[0].id`);
  console.log(build, "reached:", await p.walkTo(m.x, m.y, 3.2));
  await chores.window(q), console.log("a short click opens its window: yes"), await p.shot("window"), await p.page.keyboard.press("Escape"), await wait(300);
  if ((await state()).placed.find((x) => x.id === q.id)!.conf?.off) await p.ask(`__jeu.session.dispatch({ type: "configure", id: ${q.id}, set: { off: false } })`), console.log("(switched on by the trial)");
  for (const held of [false, true]) {
    await p.mouse(m.x, m.y, 0.3), await wait(500);
    if (held) await p.page.mouse.down();
    const a = await state();
    await wait(4000), await p.shot(held ? "held" : "beside");
    if (!held) console.log("the bubble:", await p.ask("[...document.querySelectorAll('div')].filter((x) => x.offsetWidth && /Garde appuyé/.test(x.innerText)).map((x) => x.innerText.replace(/\\s+/g, ' ')).sort((a, b) => a.length - b.length)[0] ?? 'nothing of the hands'"));
    await wait(16000);
    const b = await state();
    if (held) await p.page.mouse.up();
    const at = (s: GameState) => (s.stats.produced[out] ?? 0) + (s.placed.find((x) => x.id === q.id)!.cycle ?? 0) / 1000;
    console.log(held ? "held:" : "beside:", `${Math.round(b.time - a.time)} s of game,`, at(b) - at(a), out, "crew", b.citizens.filter((z) => z.job === q.id && z.phase === "work").length, "input", JSON.stringify(b.placed.find((x) => x.id === q.id)!.input), "window open:", await p.ask("!!document.querySelector('[data-dialog=building]')"));
  }
} catch (e) {
  console.log("STOPPED", String(e)), await p.shot("stopped").catch(() => {});
}
console.log("errors:", JSON.stringify([...new Set(p.errors)].slice(0, 5)));
await p.browser.close().catch(() => {});
Deno.exit(0);
