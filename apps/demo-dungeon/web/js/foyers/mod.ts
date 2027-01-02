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
import { Flip, FLIP_SAYS } from "../foundry/flip.ts";
import { Bench } from "../foundry/kitBench.ts";
import { load, save } from "../foundry/save.ts";
import { lineOf, moved, rolled, speedAt, type Line } from "../foundry/speed.ts";
import { frontOf } from "../foundry/sections.ts";
import { Start } from "../foundry/start.ts";
import { isStation } from "../foundry/track.ts";
import type { Dir } from "../foundry/types.ts";
import { winSite } from "../meta/won.ts";
import { playedIn } from "../others/sector.ts";
import type { Mount } from "../others/types.ts";
import { FOYERS } from "./about.ts";
import { checkOf, fresh, GOALS, lockedBy, openGoal, quaysFor, RIDES, scoreOf, sectorStars, serve } from "./goals.ts";
import { Hand } from "./hand.ts";
import { type Aim, cellsOf, type Errand, errandAt, errandsOf, isRide, judge, litOf, nameOf, quaysOf, REACHES, riddenBy, signOf, type Spot, towardOf, trainOf, type Trip, tripOf, wantsOf } from "./loop.ts";
import { Panel } from "./panel.ts";
import { type Town, townOf } from "./town.ts";
import { type Place, placeAt, zonesOf } from "./zones.ts";
import { type Met, metBy, type Wish, wishesOf } from "./wishes.ts";
import { View, WAGONS } from "./view.ts";

const KEY = "demo-dungeon:foyers";
const KEYS: Record<string, number> = { ArrowRight: 0, ArrowDown: Math.PI / 2, ArrowLeft: Math.PI, ArrowUp: -Math.PI / 2 };
/** How a game is kept: an older one had other stops, or no attractions. */
const KEPT = 5;
export const mountFoyers: Mount = (host) => {
  // (the sector of the map, or the arena picked on the page of the game: its decks say what the village lives on)
  const got = playedIn(host, "foyers"), { sector, kept } = got, wants = wantsOf(sector);
  // (a sector is a village of farmers: gentle ground, of the middle size, lighter for a phone; a picked arena stays as it is)
  const arena = host.sector && !host.sector.own ? { ...got.arena, relief: "gentle" as const, size: "medium" as const } : got.arena;
  const abort = new AbortController();
  // (the looks and places of « La Fonderie » are those of the game: styles/foundry.css)
  host.root.classList.add("foundry");
  let view: View | undefined, town: Town | undefined, worker: Worker | null = null;
  let drive: Drive | undefined, hand: Hand | undefined, cross: Cross | undefined, panel: Panel | undefined, kits: Bench | undefined;
  let stars = fresh(), told: number = sector.stars;
  let frame = 0, then = 0, playing = false, held = false, away = false, closed = false, fast = 1, tucked = false;
  /** What one builds toward: chosen in the panel, until one leaves the track. */
  let aim: Aim | undefined;
  /** A building touched that waits for no delivery: how far its roof reaches is shown. */
  let looked: Place | undefined;
  /** The train: its line, where its head is, its speed when it rolls back; the laps done, the seconds it swings. */
  let line: Line | null = null, laid = "", at = 0, v = 0, laps = 0, swung = 0;
  /** What is asked of this town; what the train does on a lap, how far of it is done, and what it has aboard. */
  let errands: readonly Errand[] = [], trip: Trip | undefined, next = 0;
  /** What the buildings ask of the train, and how each stands; how many of these the train went by on this lap. */
  let wishes: readonly Wish[] = [], met: readonly Met[] = [], passed = 0;
  const aboard = new Set<Errand>();
  let said: ReturnType<typeof setTimeout> | undefined, cheered: ReturnType<typeof setTimeout> | undefined;

  const says = h("p", { class: "fsay", hidden: true, attrs: { role: "status" } });
  const banner = h("div", { class: "fbanner", hidden: true, attrs: { role: "status" }, onclick: () => (banner.hidden = true) });
  const round = (sign: string | Node, name: string, press: () => void, cls = "") => h("button", { type: "button", class: cls, onclick: press, title: name, attrs: { "aria-label": name } }, sign);
  const count = h("b", {});
  const quick = round("×1", "Changer la vitesse du train", () => hurry());
  const flip = new Flip(() => view);
  const hud = h("div", { class: "fhud" }, count, quick, flip.el, round("↶", "Annuler", () => hand?.takeBack()), round("☰", "Menu et pause", () => pause(true)));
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
  const keep = () => town && writeLocal(KEY, { ...readLocal(KEY), [kept]: { v: KEPT, tracks: save(town.plant), stars } });

  /** What the panel and the cross hide, told to the view. */
  function fit(): void {
    if (!view || !panel || !cross) return;
    const side = (kits?.on ? kits : panel).el.getBoundingClientRect(), pad = cross.el.getBoundingClientRect();
    const wide = host.root.clientWidth, tall = host.root.clientHeight, upright = tall > wide;
    const hidden = upright ? { left: 0, right: 0, top: 0, bottom: side.height } : { left: side.width, right: pad.width ? wide - pad.left : 0, top: 0, bottom: 0 };
    const end = upright ? wide : hud.getBoundingClientRect().left;
    host.root.style.setProperty("--fpan", `${side.height}px`);
    host.root.style.setProperty("--fleft", `${hidden.left}px`), host.root.style.setProperty("--flow", `${hidden.bottom}px`);
    host.root.style.setProperty("--fwide", `${end - hidden.left - 16}px`), host.root.style.setProperty("--fmid", `${(hidden.left + end) / 2}px`);
    tuck.textContent = tucked ? "›" : "‹";
    view.inset(hidden);
  }
  /** The order the train works for: the open one; the last once all are served. */
  const day = () => { const open = openGoal(stars); return open < 0 ? GOALS.length - 1 : open; };
  /** The train runs on a finished track; it starts over when the track changed. */
  function train(): void {
    const k = town && trainOf(town);
    trip = town && tripOf(town, errands, day(), quaysFor(stars));
    met = town ? metBy(town, wishes) : [];
    const key = k?.to ? JSON.stringify(k.path) : "";
    if (key === laid) return;
    laid = key, line = null, laps = 0, swung = 0;
    if (!key) return;
    line = lineOf(town!.plant, k!), at = 0, v = line.v[0] ?? 1, cargo(), host.tell("start");
  }
  /** After any change of the cursor or of the track. */
  function changed(kind: "moved" | "built"): void {
    if (!town || !view || !drive || !cross || !panel) return;
    train();
    if (!drive.track) aim = undefined;
    view.only = aim && (isRide(aim) ? { spots: [], ride: aim } : { spots: [aim.from, aim.to], at: towardOf(aim, trip!) });
    view.rides = RIDES[day()] > 0;
    const plan = drive.track ? drive.plan() : "";
    view.laid(trainOf(town) ?? null, trainOf(town)?.to ? judge(town).ride?.hot : undefined, typeof plan === "string" ? [] : plan.link ? [plan.link.at] : plan.pieces, drive);
    marks(), reaches();
    count.textContent = `★ ${stars.reduce((a, b) => a + b, 0)}/${GOALS.length * 3}`;
    // (the cross and its two buttons only while one builds the track)
    cross.el.hidden = !drive.track;
    if (drive.track) panel.looking = false;
    panel.show(), cross.refresh(), fit(), kits?.step();
    if (kind === "built") keep(), navigator.vibrate?.(8);
    // (the zoom is the player's own: the picture only slides, when what one is on is out of sight)
    if (drive.track) view.follow(drive.cell, drive.h);
  }
  /** One builds toward this, from the piece of the track nearest to it; it is brought in sight. */
  function toward(to: Aim): void {
    if (!town || !hand || !drive || !view || !trip) return;
    const goal = isRide(to) ? to : towardOf(to, trip);
    hand.open(hand.nearest(goal));
    if (!drive.track) return;
    aim = to, looked = undefined, changed("moved");
    view.toward(drive.cell, typeof goal === "object" ? frontOf(town.plant, goal) : cellsOf(town, goal)[0]);
    if (typeof goal === "number") say(nearness(placeOf(goal)), 7000);
  }
  function cargo(): void {
    next = 0, passed = 0, aboard.clear();
  }
  /** Whether a stop is asked for by the order of now, or one before. */
  /** The deliveries of the order shown in the panel: only these are named on the map, and may be chosen. */
  const current = () => errands.filter((e) => e.day === panel!.goal());
  const opened = (spot: Spot) => errands.some((e) => e.day <= day() && (e.from === spot || e.to === spot));
  const placeOf = (stop: number): Place => ({ ...placeAt(town!, cellsOf(town!, stop)[0]), stop });
  /** On the ground, only of what is chosen: how far the building one goes to reaches; and the platform one is on, or about to lay. */
  function reaches(): void {
    const q = drive!.piece, k = drive!.track, plan = k ? drive!.plan() : "", goal = aim && !isRide(aim) ? towardOf(aim, trip!) : undefined;
    // (one platform too many on the track of the train serves no further than a rail)
    const counts = !k || k !== trainOf(town!) || q?.make !== "brake" || quaysOf(k, quaysFor(stars)).includes(drive!.at);
    const quays = q?.make === "brake" && q.fixed === undefined ? counts ? [q.cell] : [] : typeof plan === "string" ? [] : plan.pieces.filter((o) => o.make === "brake" && o.fixed === undefined).map((o) => o.cell);
    view!.zones(zonesOf(town!, typeof goal === "number" ? placeOf(goal) : looked, quays, opened, aim && !isRide(aim) ? met.filter((m) => m.wish.stop === (aim as Errand).from || m.wish.stop === (aim as Errand).to) : []));
  }
  /** How near one must come to a building. */
  const nearness = ({ stop, roof }: Place): string => [
    ...(stop === undefined ? [] : [`${signOf(town!, stop)} ${nameOf(town!, stop)} : passe à ${REACHES.stop} case (jaune), ou à ${REACHES.quayStop} depuis un quai`]),
    ...(roof === undefined ? [] : [`Toit : allumé à ${REACHES.roof} cases (clair), ou à ${REACHES.quayRoof} depuis un quai`]),
  ].join(". ");
  /** A building is touched, while nothing is chosen: it is chosen, as by its line in the panel; one without a delivery only shows its reach. */
  function look(place: Place): void {
    if (aim) return;
    const { stop, roof } = place, same = looked?.roof === roof;
    looked = undefined;
    if (stop !== undefined) {
      const e = errandAt(current(), trip!, stop);
      if (e) return toward(e);
      const days = errands.filter((o) => o.from === stop || o.to === stop).map((o) => o.day + 1);
      // (of an order one may look at: its number is above)
      const name = nameOf(town!, stop);
      say(opened(stop) ? `${name} : commande ${Math.min(...days)}. Touche ce numéro en haut du menu` : `🔒 ${name} : ${days.length ? `vient avec la commande ${Math.min(...days)}` : "rien à y livrer"}`, 5000);
    } else if (same) say("");
    else looked = place, say(nearness(place), 7000);
    changed("moved");
  }
  /** On the map: what each stop waits for, and the roofs the ride lights. */
  function marks(): void {
    const asked = current();
    view!.ridden(riddenBy(town!));
    view!.lights(litOf(town!, quaysFor(stars)));
    view!.tasks((spot) => {
      const all = asked.filter((e) => e.from === spot || e.to === spot);
      const m = met.find((o) => o.wish.stop === spot && o.wish.day <= panel!.goal());
      return { open: typeof spot !== "number" || all.length > 0, wish: m && { says: `${m.wish.sign} ${m.wish.says}`, ok: m.ok }, says: all.map((e) => ` ${e.from === spot ? "⬆" : "⬇"}${e.sign}`).join(""), done: all.length > 0 && all.every((e) => trip?.done.has(e.id) || (e.from === spot && trip?.acts.some((a) => a.errand === e))) };
    });
  }
  /** A tour is over: the orders it serves, and the news. */
  function toured(): void {
    if (!town || !panel) return;
    const got = judge(town), before = stars;
    stars = serve(stars, checkOf(town, errands, got, quaysFor(stars), wishes));
    const won = stars.reduce((a, b) => a + b, 0) - before.reduce((a, b) => a + b, 0);
    if (got.word !== "bon" && got.word !== "fort") return say(got.says, 5000);
    const left = trip ? errands.find((e) => trip!.why.has(e.id)) : undefined;
    if (!won) return say(left ? `${left.sign} ${left.what} : ${trip!.why.get(left.id)}` : "Beau tour ! Plus de toits, d’exigences ou de frissons pour d’autres étoiles", 5000);
    const done = stars.filter(Boolean).length, next = openGoal(stars);
    if (done > before.filter(Boolean).length) cheer("Commande servie !", next < 0 ? "Toutes les commandes sont servies." : GOALS[next].teaches);
    else cheer("Une étoile de plus !", "Le quartier est encore plus content.");
    // (the next lap is looked at again: there is one more platform, and new errands)
    laps = 0;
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
  /** What the train sets down, and takes, as its last wagon passes; and what each building thinks of how it went by. */
  function deliver(tail: number): void {
    const went = met.filter((m) => m.ok !== undefined && m.wish.day <= day()).sort((a, b) => a.k - b.k);
    for (; passed < went.length && went[passed].k <= tail; passed++) {
      const { wish, ok, now } = went[passed];
      view!.pop(wish.stop, `${ok ? "✓" : "✗"} ${wish.sign} ${now}`, !ok, 1);
    }
    for (; trip && next < trip.acts.length && trip.acts[next].k <= tail; next++) {
      const { errand, spot, what } = trip.acts[next];
      if (what === "load") aboard.add(errand), view!.pop(spot, `⬆ ${errand.sign} ${errand.what}`), host.tell("take");
      else aboard.delete(errand), view!.pop(spot, what === "drop" ? `✓ ${errand.sign} ${errand.what}` : `✗ ${errand.sign} perdu`, what === "spoilt"), host.tell(what === "drop" ? "put" : "hurt");
    }
  }
  function run(dt: number): void {
    if (!line || !town) return;
    const k = trainOf(town), step = dt * fast;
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
    deliver(Infinity), at = 0, cargo();
    if (!laps++) toured();
  }
  function tick(now: number): void {
    frame = requestAnimationFrame(tick);
    // (thirty pictures a second are enough, and spare the battery)
    if (now - then < 30 || !view) return;
    const dt = Math.min(0.1, (now - then) / 1000);
    then = now;
    if (playing && !held) run(dt), cross?.place(view.angles());
    const tail = view.train(line, at, [...aboard].map((e) => e.color));
    if (line && playing && !held && !line.stops && at > WAGONS * 0.9) deliver(tail);
    view.draw(dt, !!line && !line.stops, kits?.on ? undefined : drive);
  }

  function hurry(): void {
    fast = fast === 1 ? 3 : fast === 3 ? 8 : 1, quick.textContent = `×${fast}`, quick.classList.toggle("on", fast > 1), fit();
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
    const then_ = (act: () => void) => () => (pause(false), act());
    start.rest(`★ ${stars.reduce((a, b) => a + b, 0)}/${GOALS.length * 3} · ${stars.filter(Boolean).length} commandes servies sur ${GOALS.length}`, () => pause(false), [
      [glyph("redo"), FLIP_SAYS[flip.next], then_(() => flip.press())],
      [glyph("play"), `Vitesse ×${fast === 1 ? 3 : fast === 3 ? 8 : 1}`, then_(hurry)],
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
    if (kits?.on) return kits.tap(x, y);
    // (right on a rail, the rail; else the building under the finger; else the rail near it)
    const on = hand.placing ? undefined : view.pieceUnder(x, y, 9), ride = hand.placing ? undefined : view.ride(x, y), place = hand.placing || on || ride ? undefined : view.building(x, y), hit = on ?? (place ? undefined : view.pieceUnder(x, y));
    if (tucked) {
      if (!hit && !place && !ride) return;
      fold();
    }
    const cell = view.pick(x, y);
    if (hand.placing) return looked = undefined, hand.set(cell);
    // (an attraction is chosen first; touched again, one builds from it)
    const section = ride ?? (hit && hit.track.id < 0 ? town!.plant.sections?.find((s) => s.id === hit.track.path[0].fixed) : undefined);
    if (section && aim !== section) return toward(section);
    if (place) return look(place);
    looked = undefined;
    if (hit) return hand.take(hit.track, hit.piece);
    // (an attraction that is not shown is not to be caught)
    if (town!.plant.sections?.some((s) => !view!.rideShown(s.id) && s.path.some((q) => q.cell === cell))) return;
    if (cell >= 0) hand.put(cell);
    else changed("moved");
  }
  function key(e: KeyboardEvent): void {
    if (playing && !held && kits?.on && kits.key(e)) return;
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
    else if (e.key === "v" || e.key === "V") flip.press();
    else return;
    e.preventDefault();
  }
  function play(): void {
    if (!town || !view) return;
    playing = true, laid = "";
    changed("moved");
    if (!trainOf(town)) say("« Créer la voie », puis passe par chaque arrêt", 5000);
  }

  function ready(data: ArenaTold): void {
    if ("built" in data) return start.loading(data.built);
    if (!("packed" in data) || !view || town) return;
    const p = data.packed, grows = p.grows!;
    view.set(p);
    if (grows.step < grows.wanted) return;
    // (its thread closes by itself, once the arena is kept)
    worker = null;
    const got = townOf(p.grid, p.arena!.houses, sector.seed, p.arena);
    if (got.station < 0 || got.stops.length < 3) return start.failed("ce quartier est trop serré pour un manège.");
    town = got, errands = errandsOf(got), wishes = wishesOf(got, errands, p.arena!.decks, sector.seed), met = [];
    // (there is no money here: every piece may be paid)
    town.plant.earned = 1e9;
    const old = readLocal(KEY)[kept] as { v?: number; tracks?: unknown; stars?: number[] } | undefined, had = old?.v === KEPT ? old : undefined;
    load(town.plant, had?.tracks);
    stars = fresh().map((_, i) => had?.stars?.[i] ?? 0);
    drive = new Drive(town.plant, town.plant.ports[town.out].cell);
    hand = new Hand(town, drive, { say, changed });
    // (the cross of « La Fonderie » asks of it only what `Hand` has)
    cross = new Cross(hand as unknown as Acts);
    panel = new Panel({ hand, wants, errands, wishes, stars: () => stars, aim: () => aim, toward }, () => changed("moved"));
    const t_ = town, p_ = town.plant;
    // (what one built toward is taken up again with the line)
    let sought: Aim | undefined;
    kits = new Bench({
      p: p_, drive, price: false, lock: (m) => { if (isStation(m)) return "machine de La Fonderie"; const n = lockedBy(m, stars); return n ? `commande ${n}` : ""; },
      pick: (x, y) => view!.pick(x, y), middle: () => view!.middle(), screenOf: (c, at) => view!.screenOf(c, at), show: (s) => view!.kits.show(p_, s),
      say, fit, turned: (on) => { host.root.classList.toggle("kitting", on); if (!on && drive!.track) aim = sought; changed("moved"); },
      laid: () => { if (drive!.track) aim = sought; changed("built"); if (trainOf(t_)?.to) say("La voie est finie : le train part !", 3500); },
    });
    hand.kits = () => (sought = aim, looked = undefined, hand!.placing = undefined, kits!.open());
    view.settle(town);
    game.append(cross.el, panel.el, kits.el);
    cross.place(view.angles()), cross.el.hidden = true;
    // the trial script (?trial only) reads the game from here
    if (new URLSearchParams(location.search).has("trial")) (globalThis as unknown as Record<string, unknown>).foyers = { town, view, drive, hand, errands, wishes, changed, met: () => met, stars: () => stars };
    trip = tripOf(town, errands, day(), quaysFor(stars)), marks(), view.laid(trainOf(town) ?? null, undefined, [], drive), panel.show(), fit(), view.frame();
    start.loaded();
  }
  function open(): void {
    start.begin();
    try {
      if (!view) {
        view = new View();
        host.root.prepend(view.canvas, view.signs);
        listen(view.canvas, { tap, drag: (from, to) => !!kits?.on && kits.drag(from, to), pan: (x, y) => view!.pan(x, y), pinch: (k) => view!.pinch(k) }, abort.signal);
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
    close: () => { closed = true, keep(), abort.abort(), cancelAnimationFrame(frame), clearTimeout(said), clearTimeout(cheered), cross?.stop(), worker?.terminate(), view?.close(), host.root.classList.remove("foundry", "tucked", "rests", "starts", "kitting"), host.root.replaceChildren(); },
  };
};
