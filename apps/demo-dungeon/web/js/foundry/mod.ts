/// <reference lib="dom" />
/**
 * « La Fonderie », a game apart: an arena grown by the thread of « Ma belle arène », its buildings as machines, and the
 * coaster tracks one drives between them, the phone held sideways. Each arena keeps its tracks and its orders.
 */
import { h, readLocal, writeLocal } from "../../../../../libs/web/dom.ts";
import type { ArenaAsk, ArenaTold } from "../decks/arenaWorker.ts";
import { surpriseFor } from "../decks/base.ts";
import { DECK_IDS } from "../decks/decks.ts";
import { kitDecksOf } from "../decks/ground.ts";
import { glyph } from "../ending.ts";
import type { Book } from "../haul/book.ts";
import { WALLED } from "../others/sector.ts";
import type { Mount } from "../others/types.ts";
import { Acts, type Change } from "./acts.ts";
import { Cross } from "./cross.ts";
import { Drive } from "./drive.ts";
import { listen } from "./fingers.ts";
import { Cheer } from "./orders.ts";
import { Panel } from "./panel.ts";
import { plantOf, shown } from "./plant.ts";
import { sectorAsked, sectorItems, sectorSaid, sectorStars } from "./sector.ts";
import { rated } from "./ride.ts";
import { step } from "./run.ts";
import { winSite } from "../meta/won.ts";
import { KEY, keepScore, kept as scores, said as scoreSaid, scoreOf } from "./score.ts";
import { type Filters, FILTERS, type State, STATE_NAMES } from "./status.ts";
import { Start } from "./start.ts";
import { cash, COST } from "./money.ts";
import * as track from "./track.ts";
import { type Dir, type Order, type Plant, RANKS } from "./types.ts";
import { type Aim, View } from "./view.ts";

/** The prices of the pieces, and that of a plain one laid high. */
const PRICES = [...new Set(Object.values(COST)), 8, 12, 20];
/** Seconds of play of one turn of the rules. */
const TURN = 0.1;
/** Screen angle of each arrow key, turned a little: in the slant view, two ways are as near. */
const KEYS: Record<string, number> = { ArrowRight: 0.1, ArrowDown: Math.PI / 2 + 0.1, ArrowLeft: Math.PI + 0.1, ArrowUp: -Math.PI / 2 + 0.1 };
/** Px: a finger this near the middle of a piece means the piece, even over a building. */
const ON_PIECE = 16;

const ico = (body: string) => {
  const s = h("span", { class: "fico" });
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
  return s;
};
const ICONS = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  speed: '<path d="M4 6l7 6-7 6zM13 6l7 6-7 6z"/>',
  top: '<path d="M4 4h16v16H4zM4 12h16M12 4v16"/>',
  iso: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
  whole: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
  hide: '<path d="M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM4 3l16 18"/>',
  undo: '<path d="M9 5L4 10l5 5M4 10h10a6 6 0 010 12h-2"/>',
  map: '<path d="M12 21s-6-5.500-6-11a6 6 0 0112 0c0 5.500-6 11-6 11zM12 8a2 2 0 100 4 2 2 0 000-4z"/>',
  bare: '<path d="M2 12c5-8 15-8 20 0-5 8-15 8-20 0zM12 9a3 3 0 100 6 3 3 0 000-6z"/>',
};

export const mountFoundry: Mount = (host) => {
  // (a surprise of this game alone is always of the largest size)
  const given = host.arena ?? surpriseFor("foundry", 1 + Math.floor(Math.random() * 1e6), DECK_IDS, "normal");
  // (a sector of « La Grande Carte »: its own arena as it is, one order a card, and its stars told back)
  const sector = host.sector?.role === "fonderie" ? host.sector : undefined;
  const arena = !sector && given.size ? { ...given, size: "large" as const } : given;
  const kept = sector ? `sector|${sector.id}|${sector.seed}|${sector.cards.join("+")}${WALLED}` : `${arena.id}|${arena.site ?? ""}|${arena.seed}${WALLED}`;
  let stars = sector?.stars ?? 0;
  let book: Book | undefined, view: View | undefined, plant: Plant | null = null, worker: Worker | null = null;
  let drive: Drive | undefined, acts: Acts | undefined, cross: Cross | undefined, panel: Panel | undefined;
  let around: Parameters<View["frame"]>[0] | undefined;
  let playing = false, held = false, bare = false, tucked = false, onTrack = false, fast = false, frame = 0, then = 0, owed = 0, away = false, closed = false, said: ReturnType<typeof setTimeout> | undefined;
  /** The served orders that were cut, at the last look. */
  let cut: number[] = [];
  /** The map was already done: its end is told once. */
  let over = false;
  let paid = -1, version = 0, states = "", saved = 0, savedAt = 0;
  const abort = new AbortController(), cheer = new Cheer();

  const says = h("p", { class: "fsay", hidden: true, attrs: { role: "status" } });
  const gold = h("b", { class: "fcoin" });
  const round = (sign: Node | string, name: string, press: () => void, cls = "") => h("button", { type: "button", class: cls, onclick: press, title: name, attrs: { "aria-label": name } }, sign);
  // (only there while the game runs fast: a touch brings it back)
  const quick = round("×4", "Vitesse normale", () => hurry(), "on");
  quick.hidden = true;
  // (what the map shows, kept from one game to the next)
  const filters: Filters = { ...FILTERS, ...readLocal(KEY).marks as Partial<Filters> | undefined };
  const legend = h("div", { class: "fmap", hidden: true, attrs: { role: "group", "aria-label": "Icônes et chemins de la carte" } });
  const eye = round(ico(ICONS.map), "Icônes et chemins de la carte", () => (legend.hidden = !legend.hidden, drawLegend()));
  const hud = h("div", { class: "fhud" }, gold, quick, eye, round(ico(ICONS.undo), "Annuler", () => acts?.takeBack()), round(ico(ICONS.menu), "Menu et pause", () => pause(true)));
  const tuck = round("‹", "Cacher le menu des pièces", () => fold(), "ftuck");
  const back = h("button", { type: "button", class: "fback", hidden: true, onclick: () => strip(false), attrs: { "aria-label": "Revenir aux commandes" } }, ico(ICONS.bare));
  const game = h("div", { class: "fgame" }, hud, legend, tuck, says, cheer.el, back);
  const start = new Start(host.root, sector ? sectorSaid(sector.cards) : arena.name, { play, retry: () => build(), menu: () => host.leave() });

  /** The little card of the map: one line a state, with how many; and the ways proposed. */
  function drawLegend(): void {
    if (legend.hidden || !plant) return;
    const count: Record<State, number> = { ok: 0, error: 0, todo: 0 };
    for (const l of acts!.links()) count[l.state === "locked" ? "todo" : l.state]++;
    // (written anew only when it changes: a finger may be on it)
    const key = JSON.stringify([count, filters]);
    if (key === legend.dataset.key) return;
    legend.dataset.key = key;
    const line = (key: "ok" | "error" | "todo" | "paths", label: string, n: number | undefined) => {
      const b = h("button", { type: "button", class: `fchip ${key}`, attrs: { "aria-pressed": String(filters[key]) }, onclick: () => {
        filters[key] = !filters[key];
        writeLocal(KEY, { ...readLocal(KEY), marks: { ...filters } });
        changed("world"), drawLegend();
      } }, h("i", { class: "fdot" }), h("span", {}, label), h("b", {}, n === undefined ? "" : String(n)));
      return b;
    };
    legend.replaceChildren(line("ok", STATE_NAMES.ok, count.ok), line("error", STATE_NAMES.error, count.error), line("todo", STATE_NAMES.todo, count.todo), line("paths", "Chemins proposés", undefined));
  }
  /** Another order was chosen: its marks alone, and the camera on it. */
  function showOrder(): void {
    changed("world");
    if (acts?.order) view!.frameOrder(plant!, acts.order);
  }

  function say(text: string, ms = 3000): void {
    says.textContent = text, says.hidden = !text;
    clearTimeout(said), (said = text && ms ? setTimeout(() => say(""), ms) : undefined);
  }
  /** The best rank: the ranks of the orders served here count for the next arenas. */
  const best = (): number => {
    const had = Number(readLocal(KEY).rank) || 0;
    return plant ? Math.max(had, Math.min(RANKS, plant.rank + plant.orders.filter((o) => o.state === "done").length)) : had;
  };
  /** More stars of the sector than ever told: told to the map. */
  const claim = () => {
    const got = sectorStars(plant!, sectorAsked(sector!.cards).length);
    if (got > stars) stars = got, host.done?.(got), say(`Secteur : ${"★".repeat(got)}${"☆".repeat(3 - got)}`, 4000);
  };
  const keep = () => {
    if (!plant) return;
    if (sector) {
      writeLocal(KEY, { ...readLocal(KEY), [kept]: track.save(plant) });
      saved = plant.delivered, savedAt = performance.now();
      return claim();
    }
    writeLocal(KEY, { ...readLocal(KEY), [kept]: track.save(plant), rank: best() });
    keepScore(kept, arena.name, scoreOf(plant));
    // (all the orders served: this arena is won on this site)
    if (plant.orders.length && plant.orders.every((o) => o.state === "done")) winSite("foundry", arena);
    saved = plant.delivered, savedAt = performance.now();
  };
  /** The game waits, under the card of the pause. */
  function pause(on: boolean): void {
    if (!playing || held === on) return;
    held = on, cross?.stop(), host.root.classList.toggle("rests", on);
    if (on) keep(), menu();
    else start.shut();
  }
  function menu(): void {
    const then = (act: () => void) => () => (pause(false), act());
    const slant = view!.mode === "iso";
    const s = scoreOf(plant!);
    start.rest(sector ? `${"★".repeat(stars)}${"☆".repeat(3 - stars)} · ${sectorSaid(sector.cards)}` : `Score ${s.score} · ${scoreSaid(s)}`, () => pause(false), [
      [ico(slant ? ICONS.top : ICONS.iso), slant ? "Vue de dessus" : "Vue en biais", then(() => view!.swap())],
      [ico(ICONS.speed), fast ? "Vitesse normale" : "Vitesse ×4", then(hurry)],
      [ico(ICONS.whole), "Toute la carte", then(() => around && view!.frame(around))],
      [ico(ICONS.hide), "Plein écran", then(() => strip(true))],
    ]);
  }
  /** All the orders are served: the score, and the choice to stay and better it. */
  function finished(): void {
    over = true, keep(), cheer.el.hidden = true;
    held = true, cross?.stop(), host.root.classList.add("rests");
    if (sector) return start.served(stars, sectorSaid(sector.cards), () => pause(false));
    const s = scoreOf(plant!);
    start.finished(s.score, scores()[kept]?.score ?? s.score, scoreSaid(s), () => pause(false));
  }
  function hurry(): void {
    fast = !fast, quick.hidden = !fast, fit();
  }
  /** The panel away, or back: the picture takes its place. Away, nothing stays chosen: no mark, no track in the shade. */
  function fold(): void {
    tucked = !tucked, cross?.stop(), host.root.classList.toggle("tucked", tucked);
    tuck.setAttribute("aria-label", tucked ? "Montrer le menu des pièces" : "Cacher le menu des pièces");
    if (tucked) legend.hidden = true, onTrack = false, acts?.clear();
    changed("world"), fit();
  }
  /** All the controls and marks away, to look at the works; the browser's own bars too where it lets them. */
  function strip(on: boolean): void {
    bare = on, back.hidden = !on, cross?.stop(), host.root.classList.toggle("bare", on);
    const page = document as Document & { exitFullscreen?: () => Promise<void> };
    if (on) document.documentElement.requestFullscreen?.().catch(() => {/* not on this phone */});
    else if (page.fullscreenElement) page.exitFullscreen?.().catch(() => {/* gone already */});
    fit();
    if (plant && view) view.laid(plant, aim());
  }
  const aim = (): Aim => playing && drive && !bare && !tucked ? { drive, machine: acts!.chosen(), order: acts!.order, links: acts!.links(), focus: acts!.focus, cuts: acts!.cuts() } : {};

  /** A served order just got cut: said once, and the panel shows it. */
  function watch(): void {
    const now = acts!.cuts(), fresh = now.find((c) => !cut.includes(c.order));
    const key = now.map((c) => c.order).join();
    if (key === cut.join()) return;
    cut = now.map((c) => c.order);
    if (fresh) say(`⚠ Commande ${fresh.order} coupée : ligne ${fresh.line}`, 4000);
    changed("world");
  }
  /** The words, the panel and the facts at the top. */
  function update(): void {
    if (!plant || !panel) return;
    const has = String(cash(plant));
    if (gold.textContent !== has) gold.textContent = has;
    // (what one can pay now, and could not, or no longer)
    const pays = drive?.track ? PRICES.filter((n) => n <= Number(has)).length : -1;
    if (pays !== paid) { const was = paid; paid = pays; if (was >= 0 && pays >= 0) return changed("world"); }
    if (panel.show(version)) fit();
  }
  /** What the panel and the cross hide, told to the view. */
  function fit(): void {
    if (!view || !panel || !cross) return;
    if (bare) return view.inset({});
    const side = panel.el.getBoundingClientRect(), pad = cross.el.getBoundingClientRect(), clear = !pad.width;
    const wide = host.root.clientWidth, tall = host.root.clientHeight, upright = tall > wide;
    const hidden = upright
      ? { left: 0, right: 0, top: 0, bottom: side.height }
      : { left: side.width, right: clear ? 0 : wide - pad.left, top: 0, bottom: 0 };
    // (the words go between the panel and the buttons of the top right)
    const end = upright ? wide : hud.getBoundingClientRect().left;
    host.root.style.setProperty("--fpan", `${side.height}px`);
    host.root.style.setProperty("--fleft", `${hidden.left}px`), host.root.style.setProperty("--flow", `${hidden.bottom}px`);
    host.root.style.setProperty("--fwide", `${end - hidden.left - 16}px`);
    host.root.style.setProperty("--fmid", `${(hidden.left + end) / 2}px`);
    tuck.textContent = tucked ? "›" : "‹";
    view.inset(hidden);
  }
  /** After any change of the cursor or of a track. */
  function changed(kind: Change): void {
    if (!plant || !view || !drive || !cross) return;
    version++;
    // (the cross and its two buttons only while one builds a track)
    cross.el.hidden = !drive.track;
    view.laid(plant, aim()), cross.refresh(), update();
    if (kind === "built") keep(), navigator.vibrate?.(8);
    // (the world moving on its own does not move the camera)
    if (kind === "world") return;
    // (one comes near once, when one begins on a track)
    if (drive.track && !onTrack) view.near();
    onTrack = !!drive.track;
    view.follow(plant, drive.cell, drive.h, aim().machine);
  }

  /** A free tile near the ways of the order: where the cursor begins. */
  function startCell(p: Plant, o: Order | undefined): number {
    const { w, level } = p.grid, cells = (o?.ports ?? []).map((k) => p.ports[k].cell);
    const mean = (f: (c: number) => number) => cells.length ? cells.reduce((s, c) => s + f(c), 0) / cells.length : f(level.length >> 1);
    const x = mean((c) => c % w), y = mean((c) => Math.floor(c / w));
    let found = 0, near = Infinity;
    for (let c = 0; c < level.length; c++) {
      const d = Math.hypot(c % w - x, Math.floor(c / w) - y);
      if (d < near && level[c] >= 0 && !p.grid.solid[c] && !p.house.has(c) && !(p.portAt.has(c) && shown(p, p.portAt.get(c)!))) found = c, near = d;
    }
    return found;
  }
  function play(): void {
    if (!plant || !view || !drive) return;
    playing = true;
    const o = plant.orders.find((x) => x.state === "open");
    changed("world");
    if (o) view.frameOrder(plant, o), o.got || say("Touche une voie pour la voir, touche-la encore pour l’ouvrir", 5000);
    else say("Cette arène n’a aucun atelier : prends-en une autre", 0);
    if (host.root.clientHeight > host.root.clientWidth && !readLocal(KEY).tip) {
      writeLocal(KEY, { ...readLocal(KEY), tip: true });
      say("Tourne ton téléphone : plus de place pour bâtir", 5000);
    }
  }

  function tap(x: number, y: number): void {
    if (!playing || held || bare || !plant || !view || !acts) return;
    // (a touch on the picture shuts the card of the map)
    legend.hidden = true;
    // (menu away: a touch on a building or a track brings it back, that one chosen)
    if (tucked) {
      if (!view.pieceUnder(plant, x, y) && view.buildingUnder(plant, x, y) === undefined) return;
      fold();
    }
    const pin = drive!.track ? undefined : view.portUnder(x, y);
    if (pin !== undefined) return acts.point(pin);
    const hit = view.pieceUnder(plant, x, y), m = view.buildingUnder(plant, x, y);
    if (hit) {
      const q = hit.track.path[hit.piece], [sx, sy] = view.screenOf(plant, q.cell, q.h);
      if (m === undefined || Math.hypot(x - sx, y - sy) < ON_PIECE) {
        // (off a track, a first touch points at its line and a second one opens it)
        const line = drive!.track ? undefined : acts.lineOf(hit.track);
        if (line && line.n !== acts.focus) return acts.choice(line);
        return !drive!.track && hit.track.to ? acts.info(hit.track, hit.piece) : acts.enter(hit.track, hit.piece);
      }
    }
    if (m !== undefined) return acts.put(plant.machines[m].cells[0]);
    const cell = view.pick(plant, x, y);
    if (cell >= 0) acts.put(cell);
  }

  function finish(data: ArenaTold): void {
    if ("built" in data) return start.loading(data.built);
    if (!("packed" in data) || !view || !book || plant) return;
    const p = data.packed, grows = p.grows!;
    view.set(p), around = p.arena!.frame, view.frame(around);
    if (grows.step < grows.wanted) return;
    // (its thread closes by itself, once the arena is kept)
    worker = null;
    plant = sector
      ? plantOf(p.grid, p.arena!, book, arena.seed, 0, sectorAsked(sector.cards))
      : plantOf(p.grid, p.arena!, book, arena.seed, Math.max(0, Math.min(Number(readLocal(KEY).rank) || 0, RANKS) - 1));
    // (an arena begun comes back with its rank, so that its orders stay the same)
    track.load(plant, readLocal(KEY)[kept]);
    states = plant.orders.map((o) => o.state).join();
    drive = new Drive(plant, startCell(plant, plant.orders.find((o) => o.state === "open")));
    acts = new Acts(plant, drive, () => book!.items, { say, changed });
    cross = new Cross(acts);
    panel = new Panel(acts, showOrder, () => (keep(), changed("world")));
    view.filters = filters;
    view.onAlert = (c) => (acts!.goTo(c.order, c.line), showOrder());
    game.append(cross.el, panel.el);
    cross.place(view.angles()), cross.refresh();
    // the trial script (?trial only) reads the game from here
    if (new URLSearchParams(location.search).has("trial")) (globalThis as unknown as Record<string, unknown>).foundry = { plant, view, drive, track, rated, acts };
    cheer.begin(plant);
    over = plant.orders.length > 0 && plant.orders.every((o) => o.state === "done");
    start.loaded();
  }

  function loop(now: number): void {
    frame = requestAnimationFrame(loop);
    // (thirty pictures a second are enough, and spare the battery)
    if (now - then < 30 || !view) return;
    const dt = Math.min(0.1, (now - then) / 1000);
    then = now;
    if (plant && playing && !held) {
      for (owed += dt * (fast ? 4 : 1); owed >= TURN; owed -= TURN) step(plant, TURN);
      cheer.check(plant);
      if (!over && plant.orders.length && plant.orders.every((o) => o.state === "done")) finished();
      const open = plant.orders.map((o) => o.state).join();
      // (a new order: its doors and its makes appear at once)
      if (open !== states) states = open, acts!.choose(), keep(), changed("world");
      else {
        watch(), update(), drawLegend();
        if (plant.delivered !== saved && now - savedAt > 3000) keep();
      }
      cross?.place(view.angles());
    }
    view.draw(plant, aim(), dt);
  }

  function key(e: KeyboardEvent): void {
    if (e.key === "Escape") return void (bare ? strip(false) : held ? pause(false) : !playing ? host.leave() : drive?.track ? acts!.leave() : pause(true));
    if (!playing || held || bare || !view || !acts || !drive) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.key === "z") e.preventDefault(), acts.takeBack();
      return;
    }
    if (e.key in KEYS) {
      const angles = view.angles(), near = (d: number) => Math.cos(angles[d] - KEYS[e.key]);
      acts.go(([0, 1, 2, 3] as const).reduce<Dir>((a, b) => near(b) > near(a) ? b : a, 0));
    } else if (e.key === "Enter") acts.main().press();
    else if (e.key === "Backspace") acts.erase();
    else if (e.key === "v" || e.key === "V") view.swap();
    else return;
    e.preventDefault();
  }

  async function open(): Promise<void> {
    // (the arena grows while the recipes come: what it tells before is kept)
    const early: ArenaTold[] = [];
    let heard = (data: ArenaTold): void => void early.push(data);
    worker?.terminate();
    worker = host.worker();
    worker.onerror = (e) => (console.error(e), start.failed(e.message));
    worker.onmessage = ({ data }: MessageEvent<ArenaTold>) => heard(data);
    const from = kitDecksOf(arena.decks).map((id) => host.url(`api/deck/${id}.json`));
    worker.postMessage({ open: { save: arena, from, played: true, full: true, whole: "roofs", game: "foundry" } } satisfies ArenaAsk);
    const got = await fetch(host.url("api/foundry.json"), { signal: abort.signal });
    if (!got.ok) throw new Error(`les recettes manquent (${got.status})`);
    book = (await got.json() as { book: Book }).book;
    if (closed) return;
    if (sector) sectorItems(book.items);
    if (!view) {
      view = new View(book.items);
      host.root.prepend(view.canvas, view.signs);
      listen(view.canvas, { tap, pan: (x, y) => view!.pan(x, y), pinch: (k) => view!.pinch(k) }, abort.signal);
      frame = requestAnimationFrame(loop);
    }
    heard = finish, early.splice(0).forEach(finish);
  }
  function build(): void {
    start.begin();
    open().catch((e) => closed || (console.error(e), start.failed(e.message)));
  }

  host.root.append(game);
  addEventListener("keydown", key, { signal: abort.signal });
  addEventListener("resize", () => (cross?.stop(), fit()), { signal: abort.signal });
  build();

  return {
    seen: (on) => {
      if (away === !on) return;
      away = !on;
      if (away) pause(true), cross?.stop(), keep(), cancelAnimationFrame(frame);
      else if (view) then = performance.now(), frame = requestAnimationFrame(loop);
    },
    close: () => { closed = true, bare && strip(false), keep(), abort.abort(), cancelAnimationFrame(frame), clearTimeout(said), cross?.stop(), cheer.close(), worker?.terminate(), view?.close(); },
  };
};
