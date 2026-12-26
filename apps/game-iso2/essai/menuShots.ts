/**
 * Pictures of the interface, and the checks a picture does not show: nothing over the edge, nothing over another card,
 * no cut word, no error in the console. Needs menuServer.ts.
 *   SHOTS=<folder> deno run -A --no-lock --no-check apps/game-iso2/essai/menuShots.ts [scene...]
 */
import { check, finish, launch, SHOTS, wait } from "./outils.ts";

const BASE = `http://localhost:${Deno.env.get("PORT") ?? "8129"}/game-iso2/menu-trial.html`;
type Page = Awaited<ReturnType<Awaited<ReturnType<typeof launch>>["newPage"]>>;
interface Scene {
  size: [number, number];
  query: string;
  touch?: boolean;
  run?(page: Page): Promise<unknown>;
}
const tab = (page: Page, id: string) => page.click(`[data-tab=${id}]`);
const openPlaced = (page: Page, build: string) => page.evaluate((b: string) => {
  // deno-lint-ignore no-explicit-any
  const t = (globalThis as any).trial, p = t.session.state.placed.find((q: { build: string }) => q.build === b);
  if (p) t.hud.openDepot(p.id);
}, build);

interface Trial {
  // deno-lint-ignore no-explicit-any
  trial: any;
}
const opened = (page: Page, id: string) => page.evaluate((w: string) => (globalThis as unknown as Trial).trial.windows.toggle(w), id);
const enter = async (page: Page) => {
  await clickText(page, "Continuer");
  await wait(1000);
};

/** What is looked at on a phone, lying and standing. */
const PHONE: Record<string, Pick<Scene, "query" | "run">> = {
  jeu: { query: "" },
  batir: { query: "", run: (p) => tab(p, "build") },
  sac: { query: "", run: (p) => p.evaluate(() => (globalThis as unknown as Trial).trial.hud.togglePanel()) },
  atelier: { query: "", run: (p) => openPlaced(p, "carpenter") },
  quetes: { query: "", run: (p) => p.evaluate(() => (globalThis as unknown as Trial).trial.hud.toggleJournal()) },
  carte: { query: "", run: (p) => opened(p, "map") },
  livre: { query: "", run: (p) => opened(p, "book") },
  titre: { query: "title=saved", run: () => wait(1500) },
  nouvelle: { query: "title", run: async (p) => {
    await clickText(p, "Nouvelle partie");
    await clickText(p, "Partie normale");
    await wait(1500);
  } },
  options: { query: "title", run: (p) => clickText(p, "Paramètres") },
  recherche: { query: "title=saved", run: async (p) => {
    await enter(p);
    await p.evaluate(() => dispatchEvent(new Event("zeoiso-research")));
  } },
  creer: { query: "", run: (p) => p.evaluate(() => (globalThis as unknown as Trial).trial.create.set(true)) },
};

const clickText = async (page: Page, text: string, part = false) => {
  await page.waitForFunction((t: string, p: boolean) => [...document.querySelectorAll("button")].some((b) => (p ? b.textContent?.includes(t) : b.textContent === t) && b.offsetParent), { timeout: 20_000 }, text, part);
  await page.evaluate((t: string, p: boolean) => [...document.querySelectorAll("button")].find((b) => (p ? b.textContent?.includes(t) : b.textContent === t) && b.offsetParent)!.click(), text, part);
  await wait(400);
};

const SCENES: Record<string, Scene> = {
  debut: { size: [1280, 720], query: "state=debut" },
  batir: { size: [1280, 720], query: "", run: (p) => tab(p, "build") },
  pose: { size: [1366, 768], query: "", run: async (p) => {
    await tab(p, "build");
    await wait(300);
    await p.click(".i2-strip-line .i2-card:not(.closed)");
    await p.mouse.move(520, 380);
    // deno-lint-ignore no-explicit-any
    await p.evaluate(() => (globalThis as any).trial.hud.message("Pas assez de bois", "bad"));
  } },
  chemins: { size: [1280, 720], query: "state=ville", run: (p) => tab(p, "path") },
  sac: { size: [1280, 720], query: "", run: async (p) => {
    await tab(p, "bag");
    await p.click("[data-lead=bag]");
  } },
  atelier: { size: [1280, 720], query: "", run: (p) => openPlaced(p, "carpenter") },
  deux: { size: [1366, 768], query: "", run: async (p) => {
    await openPlaced(p, "woodpile");
    // deno-lint-ignore no-explicit-any
    await p.evaluate(() => (globalThis as any).trial.hud.togglePanel());
  } },
  gestes: { size: [1366, 768], query: "", run: async (p) => {
    await openPlaced(p, "woodpile");
    // deno-lint-ignore no-explicit-any
    await p.evaluate(() => (globalThis as any).trial.hud.togglePanel());
    await wait(400);
    const shown = () => p.$$eval(".i2-dlg", (all) => all.map((d) => (d as HTMLElement).dataset.dialog));
    const place = () => p.$eval(".i2-dlg", (d) => ({ x: d.getBoundingClientRect().x, y: d.getBoundingClientRect().y }));
    const before = await place(), at = { x: before.x + 60, y: before.y + 20 };
    await p.mouse.move(at.x, at.y);
    await p.mouse.down();
    await p.mouse.move(at.x + 90, at.y + 30, { steps: 5 });
    await p.mouse.up();
    const after = await place();
    if (Math.abs(after.x - before.x - 90) > 2) throw new Error(`the dialog did not follow the mouse: ${before.x} to ${after.x}`);
    if ((await shown()).length !== 2) throw new Error("two dialogs expected");
    await p.keyboard.press("Escape");
    if ((await shown()).length !== 1) throw new Error("Escape closes one dialog, the one in front");
    await p.keyboard.press("Escape");
    if ((await shown()).length !== 0) throw new Error("Escape closes the last dialog");
  } },
  maison: { size: [1280, 720], query: "", run: (p) => openPlaced(p, "hut") },
  savoir: { size: [1280, 720], query: "", run: (p) => tab(p, "know") },
  quetes: { size: [1280, 720], query: "", run: async (p) => {
    await tab(p, "quest");
    await p.click(".i2-col-todo .i2-line");
    await p.click("[data-lead=quest]");
  } },
  ville: { size: [1366, 768], query: "state=ville", run: (p) => tab(p, "town") },
  carte: { size: [1366, 768], query: "state=ville", run: async (p) => {
    await tab(p, "map");
    await p.click("[data-lead=map]");
  } },
  vue: { size: [1280, 720], query: "", run: async (p) => {
    await tab(p, "view");
    await p.click("[data-card=help]");
  } },
  titre: { size: [1280, 720], query: "title=saved", run: () => wait(1500) },
  nouvelle: { size: [1280, 720], query: "title", run: async (p) => {
    await clickText(p, "Nouvelle partie");
    await clickText(p, "Partie normale");
    await wait(2500);
  } },
  parties: { size: [1366, 768], query: "title=saved", run: (p) => clickText(p, "Mes parties") },
  options: { size: [1280, 720], query: "title", run: (p) => clickText(p, "Paramètres") },
  pause: { size: [1280, 720], query: "title=saved", run: async (p) => {
    await clickText(p, "Continuer");
    await wait(1200);
    await p.evaluate(() => dispatchEvent(new Event("zeoiso-pause")));
  } },
  recherche: { size: [1366, 768], query: "title=saved", run: async (p) => {
    await clickText(p, "Continuer");
    await wait(1200);
    await p.evaluate(() => dispatchEvent(new Event("zeoiso-research")));
  } },
  creer: { size: [1280, 720], query: "state=village", run: (p) => p.evaluate(() => (globalThis as unknown as { trial: { create: { set(on: boolean): void } } }).trial.create.set(true)) },
  retour: { size: [1280, 720], query: "state=village", run: (p) => p.evaluate(() => {
    const { create } = (globalThis as unknown as { trial: { create: { set(on: boolean): void } } }).trial;
    create.set(true);
    create.set(false);
  }) },
  // ---- the windows of the later systems ----
  commandes: { size: [1280, 720], query: "title=saved", run: async (p) => {
    await enter(p);
    await p.evaluate(() => dispatchEvent(new Event("zeoiso-orders")));
  } },
  arbre: { size: [1280, 720], query: "title=saved", run: async (p) => {
    await enter(p);
    await p.evaluate(() => dispatchEvent(new Event("zeoiso-research")));
    await clickText(p, "Tout voir");
  } },
  production: { size: [1280, 720], query: "state=ville", run: (p) => p.evaluate(() => (globalThis as unknown as Trial).trial.hud.toggleFlows()) },
  plans: { size: [1280, 720], query: "state=ville", run: (p) => opened(p, "plans") },
  bourg: { size: [1280, 720], query: "state=ville", run: (p) => opened(p, "city") },
  livre: { size: [1280, 720], query: "state=ville", run: (p) => opened(p, "book") },
  relais: { size: [1280, 720], query: "", run: (p) => openPlaced(p, "relay") },
  reglages: { size: [1280, 720], query: "", run: async (p) => {
    await openPlaced(p, "woodpile");
    await clickText(p, "Réglages");
  } },
  touches: { size: [1280, 720], query: "title", run: async (p) => {
    await clickText(p, "Paramètres");
    await p.evaluate(() => document.querySelector(".zs-keys, .zs-key")?.scrollIntoView({ block: "center" }));
  } },
  chargement: { size: [1280, 720], query: "title=loading", run: async (p) => {
    await clickText(p, "Nouvelle partie");
    await clickText(p, "Partie normale");
    await clickText(p, "Commencer");
    await clickText(p, "Jouer");
  } },
  /** A game written in a file, then read again: the same village comes back. */
  fichier: { size: [1280, 720], query: "title=saved", run: async (p) => {
    await clickText(p, "Sauvegardes");
    await p.evaluate(() => {
      const make = URL.createObjectURL;
      URL.createObjectURL = (b: Blob) => (b.text().then((t) => ((globalThis as unknown as { file: string }).file = t)), make.call(URL, b));
    });
    await clickText(p, "Exporter la partie en fichier");
    const text = await p.evaluate(() => (globalThis as unknown as { file?: string }).file ?? ""), path = await Deno.makeTempFile({ suffix: ".json" });
    const placed = JSON.parse(text).placed?.length ?? JSON.parse(text).state?.placed?.length;
    if (!placed) throw new Error(`the file holds no village: ${text.slice(0, 80)}`);
    await Deno.writeTextFile(path, text);
    // deno-lint-ignore no-explicit-any
    await ((await p.$(".zm-save-file")) as any).uploadFile(path);
    await wait(600);
  } },
  sauvegardes: { size: [1280, 720], query: "title=saved", run: (p) => clickText(p, "Sauvegardes") },
  trace: { size: [1280, 720], query: "", run: async (p) => {
    await p.evaluate(() => (globalThis as unknown as Trial).trial.hud.shell.pickPath("stone"));
    await p.mouse.move(420, 430);
    await p.mouse.down();
    await p.mouse.move(640, 480, { steps: 6 });
  } },
  rangee: { size: [1280, 720], query: "", run: async (p) => {
    await p.evaluate(() => (globalThis as unknown as Trial).trial.take("hut"));
    await wait(200);
    await clickText(p, "En ligne", true);
    await p.mouse.move(330, 420);
    await p.mouse.down();
    await p.mouse.move(560, 300, { steps: 6 });
  } },
  /** "Copier", then a click on the wood reserve: it goes in the hand in place of the hut. */
  copier: { size: [1280, 720], query: "", run: async (p) => {
    await p.evaluate(() => (globalThis as unknown as Trial).trial.take("hut"));
    await wait(200);
    await clickText(p, "Copier", true);
    await p.mouse.click(479, 350);
    await wait(300);
    const hand = await p.evaluate(() => (globalThis as unknown as { trial: { hand: string | null } }).trial.hand);
    if (hand !== "woodpile") throw new Error(`copied: ${hand}`);
  } },
  ...Object.fromEntries(["fly", "inspect", "terrain", "color", "Struct", "building", "potion", "view"].map((id): [string, Scene] => [`creer-${id}`, { size: [1280, 720], query: "", run: async (p) => {
    await p.evaluate(() => (globalThis as unknown as Trial).trial.create.set(true));
    await p.click(`#HeadMenuIcons [data-tab-id=${id}]`);
  } }])),
  // ---- a phone: lying, then standing ----
  ...Object.fromEntries((["couche", "debout"] as const).flatMap((way) => Object.entries(PHONE).map(([id, one]): [string, Scene] => [`${way}-${id}`, { size: way === "couche" ? [844, 390] : [390, 844], touch: true, ...one }]))),
  doigt: { size: [844, 390], query: "", touch: true, run: (p) => tab(p, "build") },
};

const wanted = Deno.args.length ? Deno.args : Object.keys(SCENES);
const browser = await launch();
for (const name of wanted) {
  const scene = SCENES[name], page = await browser.newPage(), errors: string[] = [];
  await page.setViewport({ width: scene.size[0], height: scene.size[1], hasTouch: !!scene.touch, isMobile: !!scene.touch });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => (m.type() === "error" && !(m.location().url ?? "").endsWith("favicon.ico") || m.text().startsWith("trial:")) && errors.push(`${m.text()} ${m.location().url ?? ""}`));
  await page.goto(`${BASE}?${scene.query}`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  try {
    await page.waitForSelector("body[data-ready]", { timeout: 60_000 });
    await wait(1200);
    await scene.run?.(page);
  } catch (e) {
    errors.push(String(e));
  }
  await wait(900);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
  const found = await page.evaluate((touch: boolean) => {
    const seen = (e: Element) => (e as HTMLElement).offsetParent !== null || getComputedStyle(e).position === "fixed";
    const box = (e: Element) => e.getBoundingClientRect(), name = (e: Element) => `${e.className} "${(e.textContent ?? "").slice(0, 24)}"`;
    const out: string[] = [];
    // the cards of the screen: none over another one, none out of the window
    const cards = [...document.querySelectorAll(".i2-tabs, .i2-left > *, .i2-right > *, .i2-params, .i2-hotbar, .i2-strip")].filter((e) => seen(e) && box(e).width > 0);
    for (const [i, a] of cards.entries()) {
      const p = box(a);
      if (p.left < -1 || p.top < -1 || p.right > innerWidth + 1 || p.bottom > innerHeight + 1) out.push(`out: ${name(a)}`);
      for (const b of cards.slice(i + 1)) {
        const q = box(b);
        if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) out.push(`over: ${name(a)} / ${name(b)}`);
      }
    }
    // words wider or higher than their box
    for (const e of document.querySelectorAll(".i2-hud b, .i2-hud small, .i2-hud h2, .i2-hud button:not(.mp-mini), .i2-hud .i2-card-line span")) {
      const el = e as HTMLElement;
      // shortened on purpose with "..." (the whole text is in the journal)
      if (getComputedStyle(el).webkitLineClamp !== "none") continue;
      if (seen(el) && (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && getComputedStyle(el).display !== "inline" || el.scrollHeight > el.clientHeight + 6 && el.clientHeight > 0 && getComputedStyle(el).display !== "inline")) out.push(`cut: ${name(el)}`);
    }
    // every word: 13 px at least, no emoji; every button of a phone: 40 px at least
    const root = "#HeadMenuRoot, .i2-hud, .zm-root, #mainDialog", onScreen = (e: Element) => (e as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true } as CheckVisibilityOptions) && box(e).width > 0;
    const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) {
      const text = words.currentNode.textContent!.trim(), e = words.currentNode.parentElement!;
      if (!text || !e.closest(root) || !onScreen(e)) continue;
      if (parseFloat(getComputedStyle(e).fontSize) < 12.95) out.push(`small ${getComputedStyle(e).fontSize}: ${name(e)}`);
      if (/\p{Emoji_Presentation}/u.test(text)) out.push(`emoji: ${name(e)}`);
    }
    if (touch) {
      for (const e of document.querySelectorAll(root.split(", ").map((r) => `${r} :is(button, summary, select, input:not([type=checkbox]), [role=button])`).join())) {
        const b = box(e);
        if (onScreen(e) && (b.width < 39.5 || b.height < 39.5)) out.push(`finger ${Math.round(b.width)}x${Math.round(b.height)}: ${name(e)}`);
      }
    }
    return [...new Set(out)];
  }, !!scene.touch);
  check(name, !found.length && !errors.length, [...found, ...errors].slice(0, 12));
  await page.close();
}
await browser.close();
finish();
