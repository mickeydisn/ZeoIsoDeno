/**
 * Browser trial: a second town founded from the Map window with the real mouse, on the robot's kept game of age 5 (the research of a second town is added to it:
 * the robot never made it, with the goods the founding asks), then
 * its first houses and a link with the camp. What is read from the page only tells the trial what happened.
 *   deno run -A --no-lock --no-check found.ts <port> <shots folder> [kept game .json.gz]
 */
import { openGame, wait } from "./player.ts";

const [port = "8131", shots = ".", game = new URL("../../game-rules/tests/checkpoints/age5.json.gz", import.meta.url).pathname.replace(/^\/(\w:)/, "$1")] = Deno.args;
const p = await openGame(port, shots), note = (name: string, info: unknown = "") => console.log(name, JSON.stringify(info));

async function load() {
  const file = await Deno.makeTempFile({ suffix: ".json" });
  const zipped = await Deno.open(decodeURIComponent(game));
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
  const plus = await p.page.$("[data-dialog=map] .mp-more summary");
  if (plus) await plus.click();
  await wait(600);
  await p.shot("map-more");
  note("map more", await p.ask("document.querySelector('[data-dialog=map] .mp-side')?.innerText.slice(0, 900) ?? null"));
  const tried = new Set<string>();
  // clicks further and further from the middle of the map, as a player would look for room
  search: for (const r of [0.42, 0.3, 0.2, 0.12]) {
    for (let a = 0; a < 8; a++) {
      const box = await (await p.page.$("[data-dialog=map] canvas"))?.boundingBox();
      if (!box) break search;
      await p.page.mouse.click(box.x + box.width * (0.5 + r * Math.cos(a * Math.PI / 4)), box.y + box.height * (0.5 + r * Math.sin(a * Math.PI / 4)));
      await wait(300);
      const found = await p.page.$("[data-dialog=map] .mp-found:not([disabled])");
      if (!found) {
        if (!tried.has("nobtn")) tried.add("nobtn"), note("no Fonder button after the click", { r, a, card: await p.ask("document.querySelector('[data-dialog=map] .mp-card')?.innerText ?? null") });
        continue;
      }
      await said();
      if (!tried.has("shot")) tried.add("shot"), await p.shot("picked");
      await p.click("[data-dialog=map] .mp-found");
      await wait(200);
      if (!tried.has("after")) tried.add("after"), await p.shot("founding");
      await wait(700);
      const now = await state(), words = await said();
      if (words.length && !tried.has(words.join())) tried.add(words.join()), note("said", { r, a, words });
      if (now.towns.length) break search;
    }
  }
  note("after founding", await state());
  await p.shot("founded");
  note("map text", await p.ask("document.querySelector('[data-dialog=map] .mp-side')?.innerText.slice(0, 1200) ?? null"));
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
      await said();
      await p.click("[data-dialog=map] .mp-link");
      await wait(700);
      note("after link", { state: await state(), words: await said() });
      await p.shot("linked");
    }
  }
  note("errors", p.errors.slice(0, 6));
} catch (e) {
  note("stopped", String((e as Error).stack ?? e).slice(0, 600));
  await p.shot("stopped").catch(() => {});
} finally {
  p.browser.close().catch(() => {});
  setTimeout(() => Deno.exit(0), 2500);
}
