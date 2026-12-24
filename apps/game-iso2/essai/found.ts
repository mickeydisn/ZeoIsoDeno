/**
 * Browser trial: a second town founded from the Map window with the real mouse, on the robot's kept game of age 5 (the research of a second town is added to it:
 * the robot never made it, with the goods the founding asks), then
 * its first houses and a link with the camp. What is read from the page only tells the trial what happened.
 *   deno run -A --no-lock --no-check found.ts <port> <shots folder> [kept game .json.gz]
 */
import { openGame, wait } from "./player.ts";

const [port = "8131", shots = ".", game = [import.meta.dirname, "..", "..", "game-rules", "tests", "checkpoints", "age5.json.gz"].join("/")] = Deno.args;
const p = await openGame(port, shots), note = (name: string, info: unknown = "") => console.log(name, JSON.stringify(info));

async function load() {
  const file = await Deno.makeTempFile({ suffix: ".json" });
  const zipped = await Deno.open(game);
  const kept = await new Response(zipped.readable.pipeThrough(new DecompressionStream("gzip"))).json();
  const save = JSON.parse(kept.save);
  save.world.id = await p.ask("__jeu.worldId()");
  if (!save.unlocks.includes("seconde_ville")) save.unlocks.push("seconde_ville");
  for (const [id, n] of [["plank", 30], ["rope", 30]] as const) save.inventory.slots.push({ id, n });
  await Deno.writeTextFile(file, JSON.stringify(save));
  await p.click("Sauvegardes");
  await wait(400);
  await (await p.page.$(".zm-save-file")).uploadFile(file);
  await wait(800);
  await p.click("Oui, charger");
  await p.playing();
  await wait(6000);
}
const state = () => p.ask(`(() => { const s = __jeu.session.state; return { age: s.age, citizens: s.citizens.length, towns: (s.towns ?? []).map((t) => ({ id: t.id, x: t.x, y: t.y, level: t.level, biome: t.biome, stock: t.stock })), links: (s.links ?? []).length, unlocks: s.unlocks.filter((u) => /town|ville|route|path|rail|cart|link|port|boat/i.test(u)), open: __jeu.rules.unlocks.filter((u) => u.effects.towns).map((u) => u.id), tools: s.tools.length }; })()`);
/** Every message that shows from now on. */
const listen = () => p.ask(`(() => { globalThis.said = []; new MutationObserver((all) => { for (const m of all) for (const n of m.addedNodes) { const e = n.nodeType === 1 ? n : n.parentElement; if (e && /toast|say|note|msg/i.test(e.className + " " + (e.parentElement?.className ?? ""))) said.push(e.textContent.slice(0, 160)); } }).observe(document.body, { childList: true, subtree: true }); })()`);
const said = () => p.ask("globalThis.said.splice(0)");

try {
  p.page.setDefaultNavigationTimeout(120_000);
  await p.open().catch(() => p.open());
  await wait(3000);
  await load();
  note("loaded", await state());
  await p.shot("loaded");
  await listen();
  await p.page.keyboard.press("KeyM");
  await wait(1200);
  await p.shot("map");
  note("map window", await p.ask("document.querySelector('[data-dialog=map]')?.innerText.slice(0, 500) ?? null"));
  await p.click("[data-dialog=map] .mp-new-town");
  await wait(600);
  await p.shot("form");
  const side = () => p.ask("document.querySelector('[data-dialog=map] .mp-side')?.innerText.slice(0, 500) ?? null");
  note("form", await side());
  await said();
  const box = await (await p.page.$("[data-dialog=map] canvas")).boundingBox();
  // towards the bare mountain, where a forest town was founded before
  await p.page.mouse.click(box.x + box.width * 0.92, box.y + box.height * 0.5);
  await wait(400);
  await p.click("[data-dialog=map] .mp-found");
  await wait(1500);
  note("first try", { words: await said(), side: await side() });
  await p.shot("advice");
  if (!(await state()).towns.length) {
    await p.click("[data-dialog=map] .mp-found");
    await wait(900);
    note("second try", { words: await said() });
    await p.shot("founding");
  }
  note("after founding", await state());
  await p.shot("founded");
  if ((await state()).towns.length) {
    // the town is looked at first: a run is cut after 5 minutes on a busy PC
    await p.page.keyboard.press("Escape");
    await wait(500);
    const t = (await state()).towns[0];
    // only to see the town: the camera is moved there, nothing of the game is changed
    await p.ask(`__iso.scene.camera.lookAt({ x: ${t.x + 0.5}, y: ${t.y + 0.5} }, 600)`);
    await wait(5000);
    await p.shot("town-seen");
    note("town seen", await state());
    await p.page.keyboard.press("KeyM");
    await wait(1200);
    const link = await p.page.$("[data-dialog=map] .mp-link");
    note("link button", !!link);
    if (link) {
      note("link proposed", await p.ask("[...document.querySelectorAll('[data-dialog=map] .mp-item, [data-dialog=map] .mp-a, [data-dialog=map] .mp-b')].map((e) => e.selectedOptions[0].textContent)"));
      await (await p.page.$("[data-dialog=map] .mp-link")).evaluate((e: any) => e.scrollIntoView({ block: "center" }));
      await p.shot("link-form");
      await said();
      await p.click("[data-dialog=map] .mp-link");
      await wait(700);
      note("after link", { state: await state(), words: await said() });
      await p.shot("linked");
    }
  }
  await wait(4000);
  note("later", { words: await said() });
  note("errors", p.errors.slice(0, 6));
} catch (e) {
  note("stopped", String((e as Error).stack ?? e).slice(0, 600));
  await p.shot("stopped").catch(() => {});
} finally {
  p.browser.close().catch(() => {});
  setTimeout(() => Deno.exit(0), 2500);
}
