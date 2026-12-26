/**
 * A player for the browser trials of the iso game: it only uses the real mouse and the real keys. What it reads from the
 * page (state, land) is only to decide where to walk and to click; nothing is given and no action is sent by script.
 */
import puppeteer from "npm:puppeteer-core@23";
const EDGE = Deno.env.get("EDGE_PATH") ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export interface At { x: number; y: number }

/** In the page: the way on foot, tile by tile, to within `near` of a place, or null. */
const WAY = `(tx, ty, near) => { const s = __iso.scene, l = __iso.land(), st = __jeu.session.state, k = (x, y) => x + "," + y;
  const shut = new Set(st.placed.flatMap((p) => p.cells.map((c) => k(c.x, c.y)))), p = s.walk.pos, from = [Math.floor(p.x), Math.floor(p.y)];
  const ok = (x, y) => { if (l.land.wetTile(x, y) && !st.bridges?.[k(x, y)] || shut.has(k(x, y))) return false; const q = l.plantAt(x, y); return !q || !q.tree && q.sheet !== "VoxRock"; };
  const seen = new Map([[k(...from), null]]), todo = [from];
  for (let i = 0; i < todo.length && i < 40000; i++) { const [x, y] = todo[i];
    if (Math.hypot(x + .5 - tx, y + .5 - ty) <= near) { const way = []; for (let a = [x, y]; a; a = seen.get(k(...a))) way.unshift({ x: a[0] + .5, y: a[1] + .5 }); return way; }
    for (const [dx, dy] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) { const nx = x + dx, ny = y + dy; if (seen.has(k(nx, ny)) || !ok(nx, ny) || dx && dy && (!ok(x + dx, y) || !ok(x, y + dy)) || Math.abs(l.groundAt(nx, ny) - l.groundAt(x, y)) > 2.6) continue; seen.set(k(nx, ny), [x, y]); todo.push([nx, ny]); } }
  return null; }`;

/** `profile`: a folder that keeps the saves from one run to the next (a trial may only last 5 minutes). */
export async function openGame(port: string, shots: string, profile?: string) {
  const browser = await puppeteer.launch({ timeout: 120_000,  executablePath: EDGE, headless: true, ...(profile ? { userDataDir: profile } : {}), args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage(), errors: string[] = [];
  await page.setViewport({ width: 1600, height: 900 });
  page.on("pageerror", (e: any) => errors.push(String(e.stack ?? e.message).slice(0, 400)));
  page.on("console", (m: any) => m.type() === "error" && errors.push(m.text()));
  page.on("response", (r: any) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  return new Player(page, browser, shots, `http://127.0.0.1:${port}/game-iso2/`, errors);
}

export class Player {
  private n = 0;
  constructor(readonly page: any, readonly browser: any, private shots: string, private url: string, readonly errors: string[]) {}

  ask = (text: string): Promise<any> => this.page.evaluate(text);
  shot = (name: string) => this.page.screenshot({ path: `${this.shots}/${String(++this.n).padStart(2, "0")}-${name}.png` });

  async open(): Promise<number> {
    const t = performance.now();
    await this.page.goto(this.url, { waitUntil: "domcontentloaded" });
    await this.page.waitForFunction("document.body.dataset.ready === '1'", { timeout: 60000 });
    return Math.round(performance.now() - t);
  }

  /** Clicks in the middle of what a selector (or the first words of a button) finds, when it can be seen. */
  async click(what: string, seconds = 8): Promise<void> {
    for (let i = 0; i < seconds * 10; i++) {
      const at = await this.page.evaluate((what: string) => {
        const all = /^[.#[]/.test(what) ? [...document.querySelectorAll(what)] : [...document.querySelectorAll("button")].filter((b) => b.textContent!.trim().startsWith(what));
        for (const b of all) {
          b.scrollIntoView({ block: "nearest", inline: "nearest" });
          const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, top = r.width > 0 && document.elementFromPoint(x, y);
          if (top && (top === b || b.contains(top)) && !(b as HTMLButtonElement).disabled) return { x, y };
        }
        return null;
      }, what);
      if (at) return void await this.page.mouse.click(at.x, at.y);
      await wait(100);
    }
    throw new Error(`nothing to click: ${what}`);
  }

  async newGame(): Promise<void> {
    await this.click("Nouvelle partie");
    await wait(300);
    await this.click("Partie normale");
    await wait(600);
    await this.click("Commencer");
    await wait(600);
    await this.click("Jouer");
    await this.playing();
  }
  /** A kept game (.json.gz of the robot), brought in like a player does: "Sauvegardes", its file, "Oui, charger". */
  async importGame(kept: string, change?: (game: Record<string, unknown>) => void): Promise<void> {
    const file = await Deno.makeTempFile({ suffix: ".json" }), zipped = await Deno.open(kept);
    const { save } = await new Response(zipped.readable.pipeThrough(new DecompressionStream("gzip"))).json();
    const game = JSON.parse(save);
    game.world.id = await this.ask("__jeu.worldId()");
    change?.(game);
    await Deno.writeTextFile(file, JSON.stringify(game));
    await this.click("Sauvegardes");
    await wait(400);
    await (await this.page.$(".zm-save-file")).uploadFile(file);
    await wait(800);
    await this.click("Oui, charger");
    await this.playing();
  }
  playing = () => this.page.waitForFunction("__iso.scene.mode === 'player'", { timeout: 60000 });

  pos = (): Promise<At> => this.ask("({...__iso.scene.walk.pos})");
  have = (item: string): Promise<number> => this.ask(`__jeu.session.state.inventory.slots.reduce((n, s) => n + (s.id === "${item}" ? s.n : 0), 0)`);

  /** Walks with the keys, round what is in the way. False: no way, or stuck. */
  async walkTo(x: number, y: number, near: number): Promise<boolean> {
    let held: string[] = [];
    const hold = async (keys: string[]) => {
      for (const k of held) if (!keys.includes(k)) await this.page.keyboard.up(k);
      for (const k of keys) if (!held.includes(k)) await this.page.keyboard.down(k);
      held = keys;
    };
    try {
      for (let again = 0; again < 4; again++) {
        const here = await this.pos();
        if (Math.hypot(here.x - x, here.y - y) <= near) return true;
        const way: At[] | null = await this.ask(`(${WAY})(${x}, ${y}, ${near})`);
        if (!way) return console.log("walk: no way from", JSON.stringify(here), "to", x, y), false;
        // only the turns: a straight run is walked in one go (on a busy PC a key moves him a whole tile at a time)
        const turns = way.filter((q, n) => n === way.length - 1 || n > 0 && (q.x - way[n - 1].x !== way[n + 1].x - q.x || q.y - way[n - 1].y !== way[n + 1].y - q.y));
        way.splice(0, way.length, ...turns);
        let i = 0, since = Date.now(), last = here, step = 0;
        while (i < way.length) {
          const p = await this.pos(), dx = way[i].x - p.x, dy = way[i].y - p.y;
          step = Math.hypot(p.x - last.x, p.y - last.y), last = p;
          if (Math.hypot(p.x - x, p.y - y) <= near) return true;
          if (Math.hypot(dx, dy) < Math.max(i === way.length - 1 ? 0.25 : 0.4, Math.min(0.8, step * 0.6))) {
            i++, since = Date.now();
            continue;
          }
          if (Date.now() - since > 2500) { // stuck: another way
            console.log("walk: stuck at", JSON.stringify(p), "going to", JSON.stringify(way[i]), await this.ask("JSON.stringify(__iso.scene.solids(__iso.scene.walk.pos.x, __iso.scene.walk.pos.y))"), await this.ask("[...document.querySelectorAll('[data-dialog]')].filter((d) => d.offsetWidth).map((d) => d.dataset.dialog).join()"));
            break;
          }
          const up = (dx + dy) * Math.SQRT1_2, side = (dx - dy) * Math.SQRT1_2, keys: string[] = [];
          if (Math.abs(up) > 0.12) keys.push(up > 0 ? "KeyW" : "KeyS");
          if (Math.abs(side) > 0.12) keys.push(side > 0 ? "KeyD" : "KeyA");
          await hold(keys);
          // close to the mark: a short tap, or a slow page overshoots it for ever
          if (Math.hypot(dx, dy) < 0.8) await wait(Math.hypot(dx, dy) * 120), await hold([]);
          await wait(16);
        }
        if (i >= way.length) return true;
      }
      return false;
    } finally {
      await hold([]);
    }
  }

  /** The mouse over a place of the ground, `up` tiles above it. */
  async mouse(x: number, y: number, up = 0): Promise<void> {
    const at = await this.ask(`__iso.scene.camera.screenOf({ x: ${x}, y: ${y} }, ${up})`);
    await this.page.mouse.move(at.x, at.y);
    await wait(80);
  }

  /** The mouse is on the ground, not on a button. */
  onLand = (): Promise<boolean> => this.ask("(({ x, y }) => document.elementFromPoint(x, y)?.id === 'world')(__jeu.mouse)");

  /** Cuts the nearest plants that give `item` until the bag has `n`. */
  async gather(item: string, n: number, seconds = 120): Promise<boolean> {
    const end = Date.now() + seconds * 1000, tried: string[] = [];
    while (await this.have(item) < n) {
      if (Date.now() > end) return false;
      const plant = await this.ask(`(() => { const p = __iso.scene.walk.pos, l = __iso.land(), tried = ${JSON.stringify(tried)}; let best = null, d = 1e9;
        const gives = (q) => { let best = null, top = -1; for (const h of __jeu.rules.harvest) { if (h.sheet !== q.sheet) continue; const n = h.label === undefined ? 0 : h.label === q.label ? 1e4 : h.label.endsWith("*") && q.label.startsWith(h.label.slice(0, -1)) ? h.label.length : -1; if (n > top) top = n, best = h; } return best?.gives?.id ?? ""; };
        for (let x = -40; x <= 40; x++) for (let y = -40; y <= 40; y++) { const q = l.plantAt(Math.floor(p.x) + x, Math.floor(p.y) + y); if (q && Math.hypot(x, y) < d && (gives(q) === "${item}" || __jeu.rules.harvest.some((h) => h.find?.id === "${item}" && h.gives?.id === gives(q))) && !tried.includes(q.x + "," + q.y)) d = Math.hypot(x, y), best = q; } return best; })()`);
      if (!plant) return false;
      tried.push(`${plant.x},${plant.y}`);
      if (!await this.walkTo(plant.x + 0.5, plant.y + 0.5, 1.5)) continue;
      await wait(150);
      await this.mouse(plant.x + 0.5, plant.y + 0.5, plant.height * 0.4);
      await this.page.mouse.down();
      for (let i = 0; i < 150; i++) {
        await wait(100);
        if (await this.have(item) >= n || !await this.ask(`!!__iso.land().plantAt(${plant.x}, ${plant.y})`)) break;
        if (i === 15 && !await this.ask("!!__jeu.aim.plant")) break;
      }
      await this.page.mouse.up();
    }
    return true;
  }

  /** Makes `n` things in the bag window. */
  async craft(recipe: string, page: string, n = 1): Promise<boolean> {
    const done = () => this.ask(`(__jeu.session.state.tools.includes("${recipe}") ? 1 : 0) + __jeu.session.state.inventory.slots.reduce((n, s) => n + (s.id === "${recipe}" ? s.n : 0), 0)`);
    const before = await done();
    await this.page.keyboard.press("KeyE");
    await wait(300);
    await this.click(`[data-page="${page}"]`);
    await wait(150);
    for (let i = 0; i < n; i++) await this.click(`[data-craft="${recipe}"]`), await wait(120);
    await this.page.keyboard.press("Escape");
    for (let i = 0; i < 300 && await done() < before + n; i++) await wait(100);
    return await done() >= before + n;
  }

  /** Chooses a building of "Bâtir", clicks on the ground at a free place near `at`, and builds it with the button held. The placed building, or why not. */
  async build(id: string, category: string, at: At, shot = ""): Promise<any> {
    const open = await this.ask("!!document.querySelector('.i2-tab.on[data-tab=\"build\"]')");
    if (!open) await this.click('[data-tab="build"]');
    await wait(200);
    // the tab that holds it, whatever `category` says
    await this.click(`[data-cat][data-holds~="${id}"]`);
    await wait(150);
    await this.click(`[data-card="${id}"]`);
    await wait(150);
    let placed: any = null, why = "";
    for (let ring = 0; ring < 6 && !placed; ring++) {
      for (let k = 0; k < (ring ? 8 : 1) && !placed; k++) {
        const x = at.x + Math.round(Math.cos(k * Math.PI / 4) * ring), y = at.y + Math.round(Math.sin(k * Math.PI / 4) * ring), before = await this.ask("__jeu.session.state.nextId");
        await this.mouse(x + 0.5, y + 0.5);
        why = await this.onLand() ? await this.ask("__jeu.hand.why || ''") : "under the menus";
        if (why) continue;
        if (shot) await this.shot(`${shot}-ghost`), shot = "";
        await this.page.mouse.down();
        await wait(60);
        await this.page.mouse.up();
        await wait(250);
        placed = await this.ask(`__jeu.session.state.placed.find((p) => p.id >= ${before} && p.build === "${id}") ?? null`);
      }
    }
    await this.page.keyboard.press("Escape");
    await wait(100);
    if (await this.ask("!!__jeu.hand.tool")) await this.click('[data-hand="drop"]').catch(() => {});
    return placed ?? why;
  }

  /** Holds the button on a building until it is built (or searched). */
  async work(id: number, seconds = 60, shot = ""): Promise<boolean> {
    const find = `__jeu.session.state.placed.find((p) => p.id === ${id})`, p = await this.ask(find);
    if (!p) return true;
    const x = p.cells.reduce((n: number, c: At) => n + c.x, 0) / p.cells.length + 0.5, y = p.cells.reduce((n: number, c: At) => n + c.y, 0) / p.cells.length + 0.5;
    await this.walkTo(x, y, 2.6);
    await this.mouse(x, y, 0.2);
    await this.page.mouse.down();
    let done = false;
    for (let i = 0; i < seconds * 10 && !done; i++) {
      await wait(100);
      if (shot && i === 12) await this.shot(shot);
      done = await this.ask(`(() => { const p = ${find}; return !p || p.built; })()`);
    }
    await this.page.mouse.up();
    return done;
  }

  /** The clock of the rules runs `seconds` at once (the same small steps as a frame). */
  pass = (seconds: number) => this.ask(`(() => { for (let t = 0; t < ${seconds}; t += 0.1) __jeu.session.update(0.1); })()`);
}
