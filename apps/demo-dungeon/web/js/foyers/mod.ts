/// <reference lib="dom" />
/**
 * « Les Foyers », a game apart and the third sector of « La Grande Carte »: one big ride round the village grown from the cards
 * of its sector, laid piece by piece as in « La Fonderie » (same panel, cross, pause and gestures), for orders with stars.
 */
import { h, readLocal, writeLocal } from "../../../../../libs/web/dom.ts";
import type { ArenaAsk, ArenaTold } from "../decks/arenaWorker.ts";
import { kitDecksOf } from "../decks/ground.ts";
import { glyph } from "../ending.ts";
import type { Acts } from "../foundry/acts.ts";
import { Cross } from "../foundry/cross.ts";
import { Drive } from "../foundry/drive.ts";
import { listen } from "../foundry/fingers.ts";
import { load, save } from "../foundry/save.ts";
import { lineOf, moved, rolled, speedAt, type Line } from "../foundry/speed.ts";
import { Start } from "../foundry/start.ts";
import type { Dir } from "../foundry/types.ts";
import { type Good, GOOD_NAMES } from "../linked/core.ts";
import { winSite } from "../meta/won.ts";
import { playedIn } from "../others/sector.ts";
import type { Mount } from "../others/types.ts";
import { FOYERS } from "./about.ts";
import { fresh, GOALS, openGoal, scoreOf, sectorStars, serve } from "./goals.ts";
import { Hand } from "./hand.ts";
import { dropsAt, isKey, judge, servedOf, trainOf, wantsOf } from "./loop.ts";
import { Panel } from "./panel.ts";
import { near, type Town, townOf } from "./town.ts";
import { View, WAGONS } from "./view.ts";

const KEY = "demo-dungeon:foyers";
const KEYS: Record<string, number> = { ArrowRight: 0, ArrowDown: Math.PI / 2, ArrowLeft: Math.PI, ArrowUp: -Math.PI / 2 };
/** The crates of the last wagon: meals red, vials blue, the rest orange. */
const crate = (good: Good): number => isKey(good, "m") ? 0xe2483d : isKey(good, "v") ? 0x59c2d8 : 0xf5a62c;
export const mountFoyers: Mount = (host) => {
  // (the sector of the map, or the arena picked on the page of the game: its decks say what the village lives on)
  const got = playedIn(host, "foyers"), { sector, kept } = got, wants = wantsOf(sector);
  // (a sector is a village of farmers: gentle ground, of the middle size, lighter for a phone; a picked arena stays as it is)
  const arena = host.sector ? { ...got.arena, relief: "gentle" as const, size: "medium" as const } : got.arena;
  const abort = new AbortController();
  // (the looks and places of « La Fonderie » are those of the game: styles/foundry.css)
  host.root.classList.add("foundry");
  let view: View | undefined, town: Town | undefined, worker: Worker | null = null;
  let drive: Drive | undefined, hand: Hand | undefined, cross: Cross | undefined, panel: Panel | undefined;
  let stars = fresh(), told: number = sector.stars;
  let frame = 0, then = 0, playing = false, held = false, away = false, closed = false, fast = false, tucked = false;
  /** The train: its line, where its head is, its speed when it rolls back; the laps done, the seconds it swings. */
  let line: Line | null = null, laid = "", at = 0, v = 0, laps = 0, swung = 0;
  /** The goods the last wagon still holds, and the stops already served on this lap. */
  let load_: Good[] = [];
  const visited = new Set<number>();
  let said: ReturnType<typeof setTimeout> | undefined, cheered: ReturnType<typeof setTimeout> | undefined;

  const says = h("p", { class: "fsay", hidden: true, attrs: { role: "status" } });
  const banner = h("div", { class: "fbanner", hidden: true, attrs: { role: "status" }, onclick: () => (banner.hidden = true) });
  const round = (sign: string | Node, name: string, press: () => void, cls = "") => h("button", { type: "button", class: cls, onclick: press, title: name, attrs: { "aria-label": name } }, sign);
  const count = h("b", {});
  const quick = round("×3", "Vitesse normale", () => hurry(), "on");
  quick.hidden = true;
  const hud = h("div", { class: "fhud" }, count, quick, round("↶", "Annuler", () => hand?.takeBack()), round("☰", "Menu et pause", () => pause(true)));
  const tuck = round("‹", "Cacher le menu des pièces", () => fold(), "ftuck");
  const game = h("div", { class: "fgame" }, hud, tuck, says, banner);
  const start = new Start(host.root, host.sector ? "Secteur de la Grande Carte" : arena.name, { play, retry: () => open(), menu: () => host.leave() });
  // (the start screens are those of « La Fonderie »; its name and rules are put in place of it)
  host.root.querySelector(".title b")!.textContent = FOYERS.name;
  host.root.querySelector(".brief ul")!.replaceChildren(...FOYERS.how.map(([sign, text, color]) => h("li", {}, h("i", { class: "badge", style: color ? { color } : {} }, glyph(sign)), h("span", {}, text))));

  function say(text: string, ms = 3000): void {
    says.textContent = text, says.hidden = !text;
    clearTimeout(said), (said = text && ms ? setTimeout(() => say(""), ms) : undefined);
  }
  function cheer(title: string, text: string): void {
    banner.replaceChildren(h("b", {}, title), h("span", {}, text)), banner.hidden = false;
    clearTimeout(cheered), cheered = setTimeout(() => (banner.hidden = true), 4500);
  }
  const keep = () => town && writeLocal(KEY, { ...readLocal(KEY), [kept]: { tracks: save(town.plant), stars } });

  /** What the panel and the cross hide, told to the view. */
  function fit(): void {
    if (!view || !panel || !cross) return;
    const side = panel.el.getBoundingClientRect(), pad = cross.el.getBoundingClientRect();
    const wide = host.root.clientWidth, tall = host.root.clientHeight, upright = tall > wide;
    const hidden = upright ? { left: 0, right: 0, top: 0, bottom: side.height } : { left: side.width, right: pad.width ? wide - pad.left : 0, top: 0, bottom: 0 };
    const end = upright ? wide : hud.getBoundingClientRect().left;
    host.root.style.setProperty("--fpan", `${side.height}px`);
    host.root.style.setProperty("--fleft", `${hidden.left}px`), host.root.style.setProperty("--flow", `${hidden.bottom}px`);
    host.root.style.setProperty("--fwide", `${end - hidden.left - 16}px`), host.root.style.setProperty("--fmid", `${(hidden.left + end) / 2}px`);
    tuck.textContent = tucked ? "›" : "‹";
    view.inset(hidden);
  }
  /** The train runs on a finished track; it starts over when the track changed. */
  function train(): void {
    const k = town && trainOf(town), key = k?.to ? JSON.stringify(save(town!.plant)) : "";
    if (key === laid) return;
    laid = key, line = null, laps = 0, swung = 0;
    if (!key) return;
    line = lineOf(town!.plant, k!), at = 0, v = line.v[0] ?? 1, cargo(), host.tell("start");
  }
  /** After any change of the cursor or of the track. */
  function changed(kind: "moved" | "built"): void {
    if (!town || !view || !drive || !cross || !panel) return;
    train();
    const plan = drive.track ? drive.plan() : "";
    view.laid(trainOf(town) ?? null, trainOf(town)?.to ? judge(town).ride?.hot : undefined, typeof plan === "string" ? [] : plan.pieces);
    view.served(servedOf(town));
    count.textContent = `★ ${stars.reduce((a, b) => a + b, 0)}/${GOALS.length * 3}`;
    // (the cross and its two buttons only while one builds the track)
    cross.el.hidden = !drive.track;
    if (drive.track) panel.looking = false;
    panel.show(), cross.refresh(), fit();
    if (kind === "built") keep(), navigator.vibrate?.(8);
    if (drive.track) view.near(), view.follow(drive.cell, drive.h);
  }
  function cargo(): void {
    load_ = wants.takes.flatMap(([g, n]) => Array<Good>(n).fill(g)).slice(0, 8);
    visited.clear();
  }
  /** A tour is over: the orders it serves, and the news. */
  function toured(): void {
    if (!town || !panel) return;
    const got = judge(town), before = stars;
    stars = serve(stars, { stops: town.stops, v: got });
    const won = stars.reduce((a, b) => a + b, 0) - before.reduce((a, b) => a + b, 0);
    if (got.word !== "bon") return say(got.says, 5000);
    if (!won) return say("Beau tour ! La commande demande encore autre chose", 4000);
    const done = stars.filter(Boolean).length, next = openGoal(stars);
    if (done > before.filter(Boolean).length) cheer("Commande servie !", next < 0 ? "Toutes les commandes sont servies." : GOALS[next].teaches);
    else cheer("Une étoile de plus !", "Le quartier est encore plus content.");
    host.tell("star"), host.keep(scoreOf(stars, got), `${done} commande${done > 1 ? "s" : ""} sur ${GOALS.length}`), keep(), panel.follow();
    const earned = sectorStars(stars);
    if (earned > told) told = earned, host.done?.(earned);
    changed("moved");
    if (next >= 0 || openGoal(before) < 0) return;
    if (!host.sector) winSite("foyers", arena);
    finished();
  }
  /** Every order served. */
  function finished(): void {
    const total = stars.reduce((a, b) => a + b, 0), back = () => pause(false);
    const said_ = `${total} étoiles sur ${GOALS.length * 3}.`;
    // (the game rests under the card, as in « La Fonderie »: its controls go, so that the card's buttons are reached)
    held = true, cross?.stop(), host.root.classList.add("rests");
    if (host.sector) {
      start.served(sectorStars(stars), said_, back);
      host.root.querySelector(".over .sheet p + p")!.textContent = total < GOALS.length * 3 ? "Plus de frissons : plus d’étoiles." : "Tout est au mieux.";
    } else start.finished(total * 100, total * 100, said_, back);
  }
  /** What the train sets down, and picks up, as it passes. */
  function deliver(tail: number): void {
    const k = town && trainOf(town), cell = k?.path[Math.max(0, Math.min(k.path.length - 1, Math.floor(tail)))]?.cell;
    if (cell === undefined) return;
    town!.stops.forEach((stop, i) => {
      if (visited.has(i) || !stop.cells.some((c) => near(town!.plant.grid, cell, c) <= 1)) return;
      visited.add(i);
      if (stop.kind === "champ") return void (wants.gives.length && view!.pop(i, `🌾 +${wants.gives.map(([g]) => GOOD_NAMES[g]).join(", ")}`), host.tell("take"));
      const here = load_.filter((g) => dropsAt(g) === stop.kind);
      if (here.length) load_ = load_.filter((g) => dropsAt(g) !== stop.kind), view!.pop(i, `📦 ${here.length} ${GOOD_NAMES[here[0]]}`), host.tell("put");
      else if (stop.kind === "etude") view!.pop(i, `🧪 science +${wants.science}`), host.tell("xp");
    });
  }
  function run(dt: number): void {
    if (!line || !town) return;
    const k = trainOf(town), step = dt * (fast ? 3 : 1);
    if (!k) return;
    if (line.stops) {
      // (it does not make the climb: up, then back down, and it swings to rest)
      v = rolled(line, at, v, step), at = Math.max(0, moved(line, at, v * step));
      if (at <= 0.01) v = Math.abs(v) * 0.6;
      if ((swung += step) > 6 && !laps) laps = 1, toured();
      return;
    }
    v = Math.max(0.9, speedAt(line, at)), at = moved(line, at, v * step);
    if (at < k.path.length - 0.05) return;
    at = 0, cargo();
    if (!laps++) toured();
  }
  function tick(now: number): void {
    frame = requestAnimationFrame(tick);
    // (thirty pictures a second are enough, and spare the battery)
    if (now - then < 30 || !view) return;
    const dt = Math.min(0.1, (now - then) / 1000);
    then = now;
    if (playing && !held) run(dt), cross?.place(view.angles());
    const tail = view.train(line, at, load_.map(crate));
    if (line && playing && !held && !line.stops && at > WAGONS * 0.9) deliver(tail);
    view.draw(dt, !!line && !line.stops, drive);
  }

  function hurry(): void {
    fast = !fast, quick.hidden = !fast, fit();
  }
  /** The panel away, or back: the picture takes its place. */
  function fold(): void {
    tucked = !tucked, cross?.stop(), host.root.classList.toggle("tucked", tucked);
    tuck.setAttribute("aria-label", tucked ? "Montrer le menu des pièces" : "Cacher le menu des pièces");
    fit();
  }
  function pause(on: boolean): void {
    if (!playing || held === on) return;
    held = on, cross?.stop(), host.root.classList.toggle("rests", on);
    if (!on) return start.shut();
    keep();
    const then_ = (act: () => void) => () => (pause(false), act()), slant = view!.mode === "iso";
    start.rest(`★ ${stars.reduce((a, b) => a + b, 0)}/${GOALS.length * 3} · ${stars.filter(Boolean).length} commandes servies sur ${GOALS.length}`, () => pause(false), [
      [glyph("redo"), slant ? "Vue de dessus" : "Vue en biais", then_(() => view!.swap())],
      [glyph("play"), fast ? "Vitesse normale" : "Vitesse ×3", then_(hurry)],
      [glyph("help"), "Comment jouer", () => {
        const sheet = host.root.querySelector(".over .sheet")!;
        if (!sheet.querySelector("ul")) sheet.querySelector(".acts")!.before(host.root.querySelector(".brief ul")!.cloneNode(true));
      }],
      [glyph("house"), "Recentrer", then_(() => view!.frame())],
      [glyph("trash"), "Effacer la voie", then_(() => hand!.destroy())],
    ]);
  }

  function tap(x: number, y: number): void {
    if (!playing || held || !view || !hand || !drive) return;
    const hit = view.pieceUnder(x, y);
    if (tucked) {
      if (!hit) return;
      fold();
    }
    if (hit) return hand.enter(hit.track, hit.piece);
    const cell = view.pick(x, y);
    if (cell >= 0) hand.put(cell);
  }
  function key(e: KeyboardEvent): void {
    if (e.key === "Escape") return void (held ? pause(false) : !playing ? host.leave() : drive?.track ? hand!.leave() : pause(true));
    if (!playing || held || !view || !hand || !drive) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.key === "z") e.preventDefault(), hand.takeBack();
      return;
    }
    if (e.key in KEYS) {
      const angles = view.angles(), near_ = (d: number) => Math.cos(angles[d] - KEYS[e.key]);
      hand.go(([0, 1, 2, 3] as const).reduce<Dir>((a, b) => near_(b) > near_(a) ? b : a, 0));
    } else if (e.key === "Enter") hand.main().press();
    else if (e.key === "Backspace") hand.erase();
    else if (e.key === "v" || e.key === "V") view.swap();
    else return;
    e.preventDefault();
  }
  function play(): void {
    if (!town || !view) return;
    playing = true, laid = "";
    changed("moved");
    if (!trainOf(town)) say("Touche un bâtiment de la liste, ou « Créer la voie »", 5000);
  }

  function ready(data: ArenaTold): void {
    if ("built" in data) return start.loading(data.built);
    if (!("packed" in data) || !view || town) return;
    const p = data.packed, grows = p.grows!;
    view.set(p);
    if (grows.step < grows.wanted) return;
    worker?.terminate(), worker = null;
    const got = townOf(p.grid, p.arena!.houses, sector.seed, p.arena);
    if (got.station < 0 || got.stops.length < 3) return start.failed("ce quartier est trop serré pour un manège.");
    town = got;
    // (there is no money here: every piece may be paid)
    town.plant.earned = 1e9;
    const had = readLocal(KEY)[kept] as { tracks?: unknown; stars?: number[] } | undefined;
    load(town.plant, had?.tracks);
    stars = fresh().map((_, i) => had?.stars?.[i] ?? 0);
    drive = new Drive(town.plant, town.plant.ports[town.out].cell);
    hand = new Hand(town, drive, { say, changed });
    // (the cross of « La Fonderie » asks of it only what `Hand` has)
    cross = new Cross(hand as unknown as Acts);
    panel = new Panel({ hand, wants, stars: () => stars, see: (i) => view!.see(town!.stops[i].cells[0]) }, () => changed("moved"));
    view.settle(town);
    game.append(cross.el, panel.el);
    cross.place(view.angles()), cross.el.hidden = true;
    // the trial script (?trial only) reads the game from here
    if (new URLSearchParams(location.search).has("trial")) (globalThis as unknown as Record<string, unknown>).foyers = { town, view, drive, hand, changed, stars: () => stars };
    view.served(servedOf(town)), view.laid(trainOf(town) ?? null, undefined, []), panel.show(), fit(), view.frame();
    start.loaded();
  }
  function open(): void {
    start.begin();
    try {
      if (!view) {
        view = new View();
        host.root.prepend(view.canvas, view.signs);
        listen(view.canvas, { tap, pan: (x, y) => view!.pan(x, y), pinch: (k) => view!.pinch(k) }, abort.signal);
        frame = requestAnimationFrame(tick);
      }
      worker?.terminate();
      worker = host.worker();
      worker.onerror = (e) => (console.error(e), start.failed(e.message));
      worker.onmessage = ({ data }: MessageEvent<ArenaTold>) => {
        try { ready(data); } catch (e) { console.error(e), start.failed((e as Error).message); }
      };
      const from = kitDecksOf(arena.decks).map((id) => host.url(`api/deck/${id}.json`));
      worker.postMessage({ open: { save: arena, from, played: true, full: false, whole: "roofs", game: "foyers" } } satisfies ArenaAsk);
    } catch (e) {
      console.error(e), closed || start.failed((e as Error).message);
    }
  }

  host.root.append(game);
  addEventListener("keydown", key, { signal: abort.signal });
  addEventListener("resize", () => (cross?.stop(), fit()), { signal: abort.signal });
  open();

  return {
    seen: (on) => {
      if (away === !on) return;
      away = !on;
      if (away) pause(true), cross?.stop(), keep(), cancelAnimationFrame(frame);
      else if (view) then = performance.now(), frame = requestAnimationFrame(tick);
    },
    close: () => { closed = true, keep(), abort.abort(), cancelAnimationFrame(frame), clearTimeout(said), clearTimeout(cheered), cross?.stop(), worker?.terminate(), view?.close(), host.root.classList.remove("foundry", "tucked", "rests", "starts"), host.root.replaceChildren(); },
  };
};
