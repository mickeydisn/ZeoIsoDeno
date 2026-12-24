/**
 * What a player does again and again after the first minutes, with the mouse and the keys only: get what a building costs
 * (gather, craft, let a workshop make it), lay the site, look for something new, draw a path, open a building and fill it.
 */
import { type At, type Player, wait } from "./player.ts";
interface Stack { id: string; n: number }
const RAW = ["wood", "stone", "fiber", "flax", "clay", "root", "grain"];

export class Chores {
  /** `end`: when the run must be over (ms). `spot`: where to build. */
  constructor(private p: Player, private end: number, private spot: (build: string) => Promise<At>, private log: (...a: unknown[]) => void) {}

  left = (keep: number) => (this.end - Date.now()) / 1000 - keep;
  private sure(keep: number): void {
    if (this.left(keep) < 0) throw new Error("time is over");
  }
  has = (id: string): Promise<boolean> => this.p.ask(`__jeu.session.state.unlocks.includes("${id}")`);
  /** The built (or the unfinished) buildings of a kind. */
  all = (build: string, built = true): Promise<any[]> => this.p.ask(`__jeu.session.state.placed.filter((q) => q.build === "${build}" && !!q.built === ${built})`);
  middle = (q: any): At => ({ x: q.cells.reduce((n: number, c: At) => n + c.x, 0) / q.cells.length + 0.5, y: q.cells.reduce((n: number, c: At) => n + c.y, 0) / q.cells.length + 0.5 });

  async near(build: string): Promise<any> {
    const [q] = await this.all(build);
    if (!q) throw new Error(`no ${build}`);
    const m = this.middle(q);
    if (!await this.p.walkTo(m.x, m.y, 3)) {
      const from = await this.p.pos(), round = await this.p.ask(`(() => { const l = __iso.land(), X = ${Math.floor(from.x)}, Y = ${Math.floor(from.y)}, out = []; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) out.push((l.land.wetTile(X + x, Y + y) ? "~" : l.plantAt(X + x, Y + y)?.label ?? ".") + Math.round(l.groundAt(X + x, Y + y))); return out.join(" "); })()`);
      throw new Error(`no way to ${build} at ${JSON.stringify(m)} from ${JSON.stringify(from)}: ${round}`);
    }
    return q;
  }

  /** All of it in the bag, whatever has to be made first. */
  async get(cost: Stack[]): Promise<void> {
    for (let pass = 0; pass < 3; pass++) { // what is made last may have used what was there first
      let short = false;
      for (const c of [...cost].sort((a, b) => Number(RAW.includes(a.id)) - Number(RAW.includes(b.id)))) if (await this.p.have(c.id) < c.n) short = true, await this.one(c.id, c.n);
      if (!short) return;
    }
  }
  private async one(id: string, n: number): Promise<void> {
    this.sure(15);
    const lack = n - await this.p.have(id);
    if (lack <= 0) return;
    if (RAW.includes(id)) {
      if (!await this.p.gather(id, n, Math.min(150, this.left(12)))) throw new Error(`cannot gather ${n} ${id}: ${await this.p.have(id)}`);
      return;
    }
    const recipe = await this.p.ask(`__jeu.rules.recipes.find((r) => r.out.id === "${id}" && ["hand", "slab", "hearth"].includes(r.at)) ?? null`);
    if (recipe && !["charcoal", "coal"].includes(id)) {
      const times = Math.ceil(lack / recipe.out.n);
      await this.get(recipe.in.map((i: Stack) => ({ id: i.id, n: i.n * times })));
      if (recipe.at !== "hand") await this.near(recipe.at);
      await this.craft(recipe.id, id, times, n);
      return;
    }
    const shop = await this.p.ask(`__jeu.rules.builds.find((b) => (b.workshop?.out ?? []).some((o) => o.id === "${id}") || b.extractor?.item === "${id}")?.id ?? ""`);
    if (!shop) throw new Error(`nobody makes ${id}`);
    if (!(await this.all(shop)).length) await this.make(shop);
    await this.produce(shop, id, n);
  }

  /** The bag: the page that shows the recipe, then its button. */
  private async craft(recipe: string, item: string, times: number, goal: number): Promise<void> {
    await this.p.page.keyboard.press("KeyE");
    await wait(300);
    const seen = () => this.p.ask(`!!document.querySelector('[data-craft="${recipe}"]')`);
    for (const page of await this.p.ask("[...document.querySelectorAll('[data-page]')].map((b) => b.dataset.page)")) {
      if (await seen()) break;
      await this.p.click(`[data-page="${page}"]`, 1).catch(() => {});
      await wait(150);
    }
    for (let i = 0; i < times; i++) await this.p.click(`[data-craft="${recipe}"]`, 3), await wait(120);
    await this.p.page.keyboard.press("Escape");
    for (let i = 0; i < 400 && await this.p.have(item) < goal; i++) await wait(100);
    if (await this.p.have(item) < goal) throw new Error(`${recipe} is not made`);
  }

  /** Opens the window of a building by a click on it. */
  async window(q: any): Promise<void> {
    const m = this.middle(q);
    await this.p.walkTo(m.x, m.y, 3.2);
    for (const up of [0.2, 0.6, 1, 0]) {
      await this.p.mouse(m.x, m.y, up);
      await wait(120);
      await this.p.page.mouse.down();
      await wait(60);
      await this.p.page.mouse.up();
      await wait(350);
      if (await this.p.ask("!!document.querySelector('[data-dialog=building]')")) return;
    }
    throw new Error(`the window of ${q.build} does not open`);
  }

  /** A path dragged from the nearest home, then from the nearest reserve, to a building. */
  async link(q: any): Promise<void> {
    const to = this.middle(q), far = (p: any) => Math.hypot(this.middle(p).x - to.x, this.middle(p).y - to.y);
    const idle: number[] = await this.p.ask("__jeu.session.state.citizens.filter((z) => z.job === null).map((z) => z.home)");
    for (const kind of [["hut", "cabane_a"], ["woodpile", "stonepile"]]) {
      let list = [...await this.all(kind[0]), ...await this.all(kind[1])].sort((a, b) => far(a) - far(b));
      if (idle.some((id) => list.some((p) => p.id === id))) list = list.filter((p) => idle.includes(p.id)); // where somebody waits
      const [near] = list;
      if (!near) continue;
      const from = this.middle(near);
      await this.p.walkTo((from.x + to.x) / 2, (from.y + to.y) / 2, 2);
      this.log("path from", near.build, "to", q.build, "tiles:", await this.path(from, to, `path-${near.build}-${q.build}`));
      await wait(400);
    }
  }

  /** A workshop makes `n` of a thing: what it needs is poured by hand, what it made is taken out. */
  async produce(build: string, item: string, n: number): Promise<void> {
    const q = await this.near(build), needs: Stack[] = await this.p.ask(`__jeu.rules.builds.find((b) => b.id === "${build}").workshop?.in ?? []`);
    for (let turn = 0; turn < 12 && await this.p.have(item) < n; turn++) {
      this.sure(12);
      const input: Stack[] = await this.p.ask(`__jeu.session.state.placed.find((q) => q.id === ${q.id}).input ?? []`), pour: string[] = [];
      for (const i of needs) if ((input.find((x) => x.id === i.id)?.n ?? 0) < i.n * 3) await this.get([{ id: i.id, n: i.n * 4 }]), pour.push(i.id);
      await this.near(build);
      await this.window(q);
      // no path, or nobody here: the repair button of the window, as a player would
      let fix = await this.p.ask("document.querySelector('[data-dialog=building] button.fix')?.textContent ?? ''");
      if (fix === "Tracer un sentier") {
        await this.p.page.keyboard.press("Escape");
        await this.link(q);
        await this.window(q);
      }
      fix = await this.p.ask("document.querySelector('[data-dialog=building] button.fix')?.textContent ?? ''");
      if (fix.startsWith("Prendre un habitant")) await this.p.shot(`lend-${build}`), await this.p.click("[data-dialog=building] button.fix", 3), await wait(300), this.log("button:", fix), await this.p.shot(`lent-${build}`);
      for (const id of pour) await this.p.click(`[data-dialog=building] [data-pour="${id}"]`, 3);
      if (!turn) await this.p.shot(`window-${build}`);
      const made = () => this.p.ask(`(__jeu.session.state.placed.find((q) => q.id === ${q.id}).store.find((x) => x.id === "${item}")?.n ?? 0)`);
      let still = 0;
      for (let i = 0, last = -1; i < 16 && still < 6; i++) {
        await this.p.pass(6);
        await wait(120);
        const now = await made();
        still = now === last ? still + 1 : 0, last = now;
      }
      if (!await made()) {
        await this.p.shot(`idle-${build}`);
        const why = await this.p.ask("document.querySelector('[data-dialog=building]')?.innerText.replace(/\\s+/g, ' ').slice(0, 220)");
        await this.p.page.keyboard.press("Escape");
        throw new Error(`${build} makes nothing: ${why}`);
      }
      const before = await this.p.have(item);
      for (let i = 0; i < 6 && await made(); i++) await this.p.click(`[data-dialog=building] [data-empty="${item}"]`, 2).catch(() => {}), await wait(120);
      if (await this.p.have(item) === before) this.log("nothing comes out of", build);
      await this.p.page.keyboard.press("Escape");
      await wait(150);
    }
    if (await this.p.have(item) < n) throw new Error(`${build} made ${await this.p.have(item)} of ${n} ${item}`);
  }

  /** Pays, lays and builds one more building of a kind. */
  async make(build: string): Promise<void> {
    let [s] = await this.all(build, false);
    if (!s) {
      const def = await this.p.ask(`__jeu.rules.builds.find((b) => b.id === "${build}")`), at = await this.spot(build);
      await this.get(def.cost);
      this.sure(20);
      if (!await this.p.walkTo(at.x + 0.5, at.y + 0.5, 4)) this.log("no way to the place of", build, at);
      const kind = def.houses || ["home", "house"].includes(def.role) ? "home" : ["post", "nursery"].includes(def.role) || def.extractor ? "gather" : def.workshop ? "make" : def.role === "relay" ? "move" : ["decor", "school"].includes(def.role) ? "town" : "camp";
      s = await this.p.build(build, kind, at, build);
      if (!s?.id) throw new Error(`${build} is not placed: ${s}`);
    }
    if (!await this.p.work(s.id, Math.min(60, Math.max(5, this.left(8))), `${build}-site`)) throw new Error(`${build} is not built`);
    await wait(500);
    await this.p.shot(`${build}-built`);
  }

  /** Looks for an idea: its card in the window, then the button. */
  async research(id: string): Promise<void> {
    if (await this.has(id)) return;
    const u = await this.p.ask(`__jeu.rules.unlocks.find((u) => u.id === "${id}")`);
    for (const need of u.needs ?? []) await this.research(need);
    await this.get(u.cost);
    await this.p.page.keyboard.press("KeyT");
    await wait(500);
    // the window shows the next one only: all of them behind "Tout voir"
    if (!await this.p.ask(`!!document.querySelector('[data-start="${id}"]')`)) await this.p.click("[data-all]", 2).catch(() => {}), await wait(300);
    await this.p.click(`[data-id="${id}"]`, 3).catch(() => {});
    await wait(250);
    await this.p.shot(`research-${id}`);
    await this.p.click(`[data-start="${id}"]`, 3);
    await wait(200);
    await this.p.page.keyboard.press("Escape");
    for (let i = 0; i < 40 && !await this.has(id); i++) await this.p.pass(5), await wait(150);
    if (!await this.has(id)) throw new Error(`${id} is not found out`);
    this.log("found out:", id);
  }

  /** A path dragged with the mouse from one place to another. */
  async path(a: At, b: At, shot: string): Promise<number> {
    const tiles = () => this.p.ask("Object.keys(__jeu.session.state.paths).length"), before = await tiles();
    await this.p.page.keyboard.press("KeyC");
    await wait(200);
    await this.p.mouse(a.x, a.y);
    await this.p.page.mouse.down();
    for (let i = 1; i <= 8; i++) await this.p.mouse(a.x + (b.x - a.x) * i / 8, a.y + (b.y - a.y) * i / 8);
    await wait(200);
    await this.p.shot(shot);
    await this.p.page.mouse.up();
    await wait(300);
    await this.p.page.keyboard.press("Escape");
    return await tiles() - before;
  }
}
