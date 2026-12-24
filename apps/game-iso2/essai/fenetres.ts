/**
 * Browser trial of the screens in a real village, with the real mouse: nothing lies on another thing, each tab, each
 * window, a building; the big map and the view from the sky.
 *   deno run -A --no-lock --no-check fenetres.ts <port> <shots folder> <kept game .json.gz> bars|windows|map|doors|start|potion [WxH[m]]
 * (`m`: a phone, with fingers; `start`: a new game, without the kept one)
 */
import { openGame, wait } from "./player.ts";

const [port = "8129", shots = ".", kept = "", part = "bars", size = "1600x900"] = Deno.args;
const [width, height] = size.split("x").map((n) => parseInt(n)), phone = size.endsWith("m");
let bad = 0;
const check = (name: string, ok: boolean, info: unknown = "") => (ok || bad++, console.log(ok ? "OK  " : "RATE", name, JSON.stringify(info)));
const p = await openGame(port, shots);

/** In the page: the pairs of things of the interface that lie on each other, and those that leave the screen. */
const CLASH = `(() => { const name = (e) => (e.className?.baseVal ?? e.className ?? e.tagName).toString().trim().split(/\\s+/).slice(0, 2).join("."), out = [];
  const seen = (e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 2 && r.height > 2 && c.visibility !== "hidden" && c.display !== "none" && +c.opacity > .05; };
  const dialog = [...document.querySelectorAll(".i2-dlg")].some(seen);
  const all = [...document.querySelectorAll(dialog ? ".i2-dlg, .i2-tabs, .i2-strip, .jeu-outing, .jeu-tuto-arrow i" : ".i2-top > *, .i2-left > *, .i2-right > *, .i2-bottom > *, .sky-button, .jeu-outing, .jeu-tuto-arrow i, .i2-flows > *, .jeu-advice, .i2-cheer")].filter(seen).map((e) => ({ n: name(e), e, r: e.getBoundingClientRect() }));
  for (const [i, a] of all.entries()) { if (a.r.left < -2 || a.r.top < -12 || a.r.right > innerWidth + 2 || a.r.bottom > innerHeight + 2) out.push("off " + a.n + " " + [a.r.left, a.r.top, a.r.right, a.r.bottom].map(Math.round));
    for (const b of all.slice(i + 1)) { if (a.e.contains(b.e) || b.e.contains(a.e)) continue; const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top); if (w > 3 && h > 3) out.push(a.n + " / " + b.n + " " + Math.round(w) + "x" + Math.round(h)); } }
  return out; })()`;
const clear = async (name: string) => {
  const out = await p.ask(CLASH);
  check(`${size} ${name}: nothing on another thing`, out.length === 0, out);
};
const look = async (name: string) => (await wait(700), await clear(name), await p.shot(`${name}-${size}`));
const TABS = "[...document.querySelectorAll('.i2-tab')].filter((b) => b.getBoundingClientRect().width).map((b) => b.dataset.tab ?? b.textContent.trim())";

async function bars() {
  await look("bars");
  // the marks follow the ground: walked round, they never cross a card
  for (const key of ["KeyW", "KeyA"]) {
    await p.page.keyboard.down(key);
    const found = new Set<string>();
    for (let i = 0; i < 6; i++) await wait(300), (await p.ask(CLASH)).forEach((t: string) => found.add(t.replace(/ \S+$/, "")));
    await p.page.keyboard.up(key);
    check(`${size} walking with ${key}: nothing on another thing`, !found.size, [...found]);
  }
  await p.ask("__jeu.screen.hud.message('Il manque 12 planches et 4 pierres taillées pour bâtir ici.', 'bad')");
  await look("message");
  await p.ask("__jeu.screen.tell({ kind: 'banner', name: 'Bourg', gives: 'Tu gagnes 20 planches' })");
  await look("rank");
  // two cards open at most; a folded one opens in the place of the second
  const cards = () => p.ask("[...document.querySelectorAll('.i2-left > *:not(.i2-fold)')].filter((e) => e.checkVisibility()).length");
  check(`${size}: two cards open at most on the left`, await cards() <= 2, await cards());
  const folded: string[] = await p.ask("[...document.querySelectorAll('.i2-fold button')].filter((e) => e.checkVisibility()).map((e) => e.dataset.card)");
  if (folded.length) {
    await p.click(`.i2-fold [data-card=${folded.at(-1)}]`);
    await look("card");
    check(`${size}: the folded card opens, still two at most`, await cards() <= 2 && !await p.ask(`!!document.querySelector('.i2-fold [data-card=${folded.at(-1)}]')`), folded);
  }
}

async function windows() {
  const tabs: string[] = await p.ask(TABS);
  console.log("tabs", tabs.join(", "));
  for (const [i, tab] of tabs.entries()) {
    const open = () => p.click(`.i2-tab:nth-child(${i + 1})`);
    await open();
    await look(`tab-${i + 1}`);
    const doors: string[] = await p.ask("[...document.querySelectorAll('.i2-strip .i2-card')].map((b) => b.textContent.trim().slice(0, 30))");
    console.log(tab, "|", doors.join(" ; "));
    if (i > 1) {
      for (let d = 0; d < doors.length; d++) {
        const shown = await p.ask(`(() => { const b = document.querySelectorAll('.i2-strip .i2-card')[${d}]; b?.scrollIntoView({ block: "nearest", inline: "nearest" }); const r = b?.getBoundingClientRect(); return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
        if (!shown) continue;
        await p.page.mouse.click(shown.x, shown.y);
        await wait(600);
        const title = await p.ask("[...document.querySelectorAll('.i2-dlg')].map((d) => d.dataset.dialog + ': ' + [...d.querySelectorAll('button')].map((b) => (b.textContent.trim() || b.title).slice(0, 18)).filter(Boolean).slice(0, 40).join(', ')).join(' || ')");
        if (!title) continue;
        console.log("   ", doors[d], "->", title);
        await look(`tab-${i + 1}-${d + 1}`);
        for (let n = 0; n < 3 && await p.ask("!!document.querySelector('.i2-dlg')"); n++) await p.page.keyboard.press("Escape"), await wait(200);
        if (!await p.ask("!!document.querySelector('.i2-strip .i2-card')")) await open(), await wait(300);
      }
    }
    await p.page.keyboard.press("Escape");
    await wait(300);
  }
}

async function map() {
  await p.click(".mp-follow canvas");
  await wait(4000);
  check("the click opens the big map", await p.ask("!!document.querySelector('[data-dialog=map] .mp-turned')"));
  await look("map-first");
  const box = await (await p.page.$(".mp-turned")).boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
  await p.page.mouse.move(x, y);
  for (let i = 0; i < 6; i++) await p.page.mouse.wheel({ deltaY: -100 }), await wait(60);
  await wait(3500);
  await look("map-near");
  await p.page.mouse.down();
  await p.page.mouse.move(x + 160, y + 60, { steps: 8 });
  await p.page.mouse.up();
  await wait(2500);
  await look("map-dragged");
  for (let i = 0; i < 20; i++) await p.page.mouse.wheel({ deltaY: 100 }), await wait(40);
  await wait(3000);
  await look("map-whole");
  await p.page.keyboard.press("Escape");
  await wait(300);
  await p.click("Vue du ciel");
  await wait(3500);
  await p.shot(`sky-${size}`);
  await p.page.mouse.move(width / 2, height / 2);
  for (let i = 0; i < 8; i++) await p.page.mouse.wheel({ deltaY: 100 }), await wait(60);
  await wait(3500);
  await p.shot(`sky-far-${size}`);
  for (let i = 0; i < 16; i++) await p.page.mouse.wheel({ deltaY: -100 }), await wait(60);
  await wait(3500);
  await p.shot(`sky-near-${size}`);
}

/** The big doors of the tabs and the later windows (trains: from age 7), then the buildings clicked on the ground. */
async function doors() {
  const said = () => p.ask("[...document.querySelectorAll('.i2-dlg, .zo-win, .zr-root, .zm-root, [role=dialog]')].filter((d) => d.checkVisibility()).map((d) => (d.dataset.dialog ?? d.className) + ': ' + [...d.querySelectorAll('button, select')].filter((b) => b.checkVisibility()).map((b) => (b.tagName === 'SELECT' ? '[choix]' : b.textContent.trim() || b.title).slice(0, 22)).filter(Boolean).slice(0, 45).join(', ')).join(' || ')");
  const shut = async () => { for (let n = 0; n < 4 && await said(); n++) await p.page.keyboard.press("Escape"), await wait(300); };
  for (const [tab, door] of [[3, "Ouvrir"], [4, "Tout voir"], [5, "Livre"], [6, "Commandes"], [6, "Trains"], [6, "Fusée"]] as [number, string][]) {
    await p.click(`.i2-tab:nth-child(${tab})`);
    await wait(400);
    if (!await p.ask(`[...document.querySelectorAll('.i2-strip button')].some((b) => b.textContent.trim().startsWith("${door}"))`)) console.log("no door", door);
    else {
      await p.click(door);
      await wait(700);
      const now = await said();
      check(`${door} opens`, !!now, now);
      await look(`door-${door.split(" ")[0]}`);
      await shut();
    }
    if (await p.ask("!!document.querySelector('.i2-tab.on')")) await p.page.keyboard.press("Escape"), await wait(300);
  }
  const kinds: { id: number; kind: string; name: string; x: number; y: number }[] = await p.ask(`(() => { const s = __jeu.session.state, me = __iso.scene.walk.pos, seen = new Set(), out = [];
    for (const q of s.placed.filter((q) => q.built).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))) { const d = __jeu.rules.builds.find((b) => b.id === q.build), kind = d.role === "depot" ? "depot" : d.workshop ? "workshop" : d.extractor ? "extractor" : d.houses ? "house" : d.role; if (!kind) continue; const c = q.cells[Math.floor(q.cells.length / 2)]; out.push({ id: q.id, kind, name: kind + " " + d.name, x: c.x + .5, y: c.y + .5 }); } return out; })()`);
  const done: string[] = [];
  for (const b of kinds) {
    if (done.length === 6) break;
    if (done.includes(b.kind) || !await p.walkTo(b.x, b.y, 3.5)) continue;
    done.push(b.kind);
    await wait(500);
    await p.mouse(b.x, b.y, 0.4);
    const tip = await p.ask("document.querySelector('.i2-tip')?.textContent ?? ''");
    const at = await p.ask(`__iso.scene.camera.screenOf({ x: ${b.x}, y: ${b.y} }, 0.4)`);
    await p.page.mouse.click(at.x, at.y);
    await wait(600);
    console.log(b.name, "|", tip, "|", await said() || "no window");
    await look(`ground-${b.name.split(" ")[0]}`);
    await shut();
  }
}

/** The create mode: a potion of two effects, one changed. */
async function potion() {
  await p.page.goto(`http://127.0.0.1:${port}/game-iso2/create.html`, { waitUntil: "domcontentloaded" });
  await wait(6000);
  await p.shot(`create-${size}`);
  await p.click("#HeadMenuIcons [data-tab-id=potion]");
  await wait(500);
  await p.click(".hm-sub-strip [data-sub-id=craft_potion]");
  await wait(500);
  await p.shot(`open-${size}`);
  await p.click("Préparer une potion");
  await wait(500);
  const names: string[] = await p.ask("[...document.querySelectorAll('.dlg-input option')].map((o) => o.textContent)");
  check("the effects are said in French", names.length > 20 && !names.some((n) => /\b(Toggle|Level|Color|Clear|Items?)\b/.test(n)), names.slice(0, 6));
  for (const effect of ["colorSquare", "lvlUpSquare"]) {
    await p.page.select("select.dlg-input", effect);
    await wait(200);
    await p.shot(`potion-${effect}-${size}`);
    await p.click("Ajouter l'effet");
    await wait(200);
  }
  await p.shot(`potion-${size}`);
  check("two effects in the list", await p.ask("document.querySelectorAll('.potion-action').length") === 2, await p.ask("[...document.querySelectorAll('.potion-action')].map((e) => e.textContent)"));
}

try {
  await p.page.setViewport({ width, height, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 });
  await p.open();
  await wait(3000);
  if (part === "potion") await potion();
  else if (part === "start") {
    await p.newGame();
    await wait(4000);
    await bars();
    const zoom = () => p.ask("__jeu.screen.follow.level"), before = await zoom();
    await p.click(".mp-follow canvas");
    await wait(300);
    check("age 1: a click on the small map shows the next zoom and says when the big one comes", await zoom() !== before && /âge 2/.test(await p.ask("document.querySelector('.i2-msg')?.textContent ?? ''")));
    await look("start-click");
  } else {
    // no kept game has a second town: two are added to the copy, to see them on the maps
    const towns = [{ id: 1, name: "Sablon", biome: "desert", x: 70, y: -20, people: 40, homes: 10 }, { id: 2, name: "Pinède", biome: "forest", x: -60, y: 40, people: 12, homes: 3 }];
    await p.importGame(kept, part === "map" ? (g) => (g.towns = towns.map((t) => ({ ...t, level: 1, stock: [], grows: [], acc: 0 }))) : undefined);
    await wait(5000);
    await ({ bars, windows, map, doors } as Record<string, () => Promise<void>>)[part]();
  }
  check("no error in the console", p.errors.length === 0, p.errors.slice(0, 5));
} catch (e) {
  check("the trial went to its end", false, String(e));
  await p.shot("stopped").catch(() => {});
} finally {
  p.browser.close().catch(() => {});
  setTimeout(() => Deno.exit(bad ? 1 : 0), 2500);
}
