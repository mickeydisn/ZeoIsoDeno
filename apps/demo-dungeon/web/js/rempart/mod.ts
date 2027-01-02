/// <reference lib="dom" />
/**
 * « Le Rempart » on the page, built on « La Fonderie » (foundry/mod.ts) piece by piece: the same picture, tracks, cross, panel
 * and buttons; here the turrets and the boxes one sets with a finger, the waves, and what is won. Each arena keeps its game between waves.
 */
import { type DungeonId, DUNGEONS } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { h, readLocal, writeLocal } from "../../../../../libs/web/dom.ts";
import { FOLK } from "../beasts/catalog.ts";
import type { ArenaAsk, ArenaTold } from "../decks/arenaWorker.ts";
import { kitDecksOf } from "../decks/ground.ts";
import { glyph } from "../ending.ts";
import type { Change } from "../foundry/acts.ts";
import { Cross } from "../foundry/cross.ts";
import { Drive } from "../foundry/drive.ts";
import { listen } from "../foundry/fingers.ts";
import { COST } from "../foundry/money.ts";
import { rated } from "../foundry/ride.ts";
import { sectorItems } from "../foundry/sector.ts";
import { type Filters, FILTERS, type State, STATE_NAMES } from "../foundry/status.ts";
import { inYard, stepOf, turned } from "../foundry/ground.ts";
import * as track from "../foundry/track.ts";
import type { Dir } from "../foundry/types.ts";
import { type Aim, View } from "../foundry/view.ts";
import type { Book } from "../haul/book.ts";
import { AGE_OF, type Card, CARD_NAMES } from "../linked/core.ts";
import { winSite } from "../meta/won.ts";
import type { Event as Sound } from "../noise.ts";
import { playedIn } from "../others/sector.ts";
import type { Mount } from "../others/types.ts";
import type { Packed } from "../pack.ts";
import { Battle, foesAhead, type Hand } from "./battle.ts";
import { bySlices, type Sliced } from "../shared/slices.ts";
import { Board, brings, Lines } from "./board.ts";
import { ageFor, type Feed, fieldOf, ORE } from "./field.ts";
import { type Box, COSTS, type Event, FINE, isBox, type Kept, MINE, Siege, thing, WAVES, type WeaponId, WEAPONS } from "./rules.ts";
import { type Axis, AXES, FIRST_ARM, WALL } from "./walls.ts";
import { type Ask, Start } from "./start.ts";

const KEY = "demo-dungeon:rempart";
/** Seconds from the call of a wave to its first monster. */
const COUNT = 3;
/** The prices of the pieces, and that of a plain one laid high; then those of the defences. */
const PRICES = [...new Set([...Object.values(COST), 8, 12, 20])];
/** Seconds of play of one turn of the rules. */
const TURN = 1 / 30;
/** Screen angle of each arrow key, turned a little: in the slant view, two ways are as near. */
const KEYS: Record<string, number> = { ArrowRight: 0.1, ArrowDown: Math.PI / 2 + 0.1, ArrowLeft: Math.PI + 0.1, ArrowUp: -Math.PI / 2 + 0.1 };
/** Px: a finger this near the middle of a piece means the piece, even over a building. */
const ON_PIECE = 16;
/** What the buttons of the top hide, and the name of the gate under them, css px. */
const TOP = 84;
/** What is heard, and the least time between two. */
const HEARD: Partial<Record<Event, [Sound, number]>> = {
  wave: ["splash", 0.5], held: ["relic", 1], kill: ["kill", 0.2], hurt: ["hurt", 0.4], blast: ["blast", 0.3], shot: ["hit", 0.18], place: ["build", 0.1], bump: ["hit", 0.3], fall: ["blast", 0.4], ruin: ["blast", 0.5], dry: ["low", 4], won: ["won", 1], lost: ["lost", 1],
};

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

/** Whose monsters come: for each card the dungeon nearest in age, one not taken yet (its own if the card is a dungeon); two at most. */
function folksFor(cards: readonly Card[]): DungeonId[] {
  const folks: DungeonId[] = [];
  for (const card of cards.slice(0, 2)) {
    const ids = (Object.keys(FOLK) as DungeonId[]).filter((id) => !folks.includes(id)), age = AGE_OF[card] ?? 1;
    folks.push(ids.find((id) => id === card) ?? ids.reduce((a, b) => Math.abs(DUNGEONS[b].age - age) < Math.abs(DUNGEONS[a].age - age) ? b : a));
  }
  return folks;
}

export const mountRempart: Mount = (host) => {
  const { sector, arena, kept } = playedIn(host, "rempart"), age = ageFor(sector.cards);
  let stars = host.sector?.stars ?? 0;
  let book: Book | undefined, view: View | undefined, worker: Worker | null = null, town: Packed | undefined;
  let siege: Siege | null = null, battle: Battle | undefined, foes: Sliced | undefined, drive: Drive | undefined, acts: Lines | undefined, cross: Cross | undefined, board: Board | undefined;
  let playing = false, held = false, bare = false, tucked = false, onTrack = false, fast = false, frame = 0, then = 0, owed = 0, away = false, closed = false, told = false;
  let said: ReturnType<typeof setTimeout> | undefined, cheered: ReturnType<typeof setTimeout> | undefined;
  /** Seconds left of the camera coming near; whether what changes comes from a touch on the picture. */
  let nearing = 0, touched = false;
  /** Seconds left before the wave called; 0: none is. */
  let count = 0;
  let version = 0, paid = -1, states = "", best = 0;
  /** The thing in hand; the tile of the one whose card is open. */
  let tool: WeaponId | "wall" | "mine" | undefined, axis: Axis = 0, looked: number | undefined;
  /** How all stood before each change, for « undo », and how it stands now: what was built, and where the cursor was. */
  interface Step { key: string; was: Kept; spent: number; at: [id: number, piece: number, cell: number] }
  let steps: Step[] = [], stands: Step | undefined;
  let hand: Hand = { spots: [], rings: false };
  const heard = new Map<Event, number>(), abort = new AbortController();

  host.root.classList.add("foundry");
  const says = h("p", { class: "fsay", hidden: true, attrs: { role: "status" } });
  const banner = h("div", { class: "fbanner", hidden: true, attrs: { role: "status" }, onclick: () => (banner.hidden = true) });
  const gold = h("b", { class: "fcoin" }), life = h("span"), heart = h("b", { class: "rheart", title: "Santé de tes mines, en %" }, glyph("heart"), life), wave = h("b", { class: "rwave", hidden: true }), ship = h("b", { class: "rship", title: "Mines reliées à la Sortie, et sacs sortis par minute" });
  const round = (sign: Node | string, name: string, press: () => void, cls = "") => h("button", { type: "button", class: cls, onclick: press, title: name, attrs: { "aria-label": name } }, sign);
  // (only there while the game runs fast: a touch brings it back)
  const quick = round("×2", "Vitesse normale", () => hurry(), "on");
  quick.hidden = true;
  const filters: Filters = { ...FILTERS, ...readLocal(KEY).marks as Partial<Filters> | undefined };
  const legend = h("div", { class: "fmap", hidden: true, attrs: { role: "group", "aria-label": "Icônes et chemins de la carte" } });
  const eye = round(ico(ICONS.map), "Icônes et chemins de la carte", () => (legend.hidden = !legend.hidden, drawLegend()));
  const hud = h("div", { class: "fhud" }, wave, ship, heart, gold, quick, eye, round(ico(ICONS.undo), "Annuler", () => undo()), round(ico(ICONS.menu), "Menu et pause", () => pause(true)));
  const tuck = round("‹", "Cacher le menu des pièces", () => fold(), "ftuck");
  const back = h("button", { type: "button", class: "fback", hidden: true, onclick: () => strip(false), attrs: { "aria-label": "Revenir aux commandes" } }, ico(ICONS.bare));
  const digit = h("b", { attrs: { role: "timer", "aria-live": "assertive" } }), which = h("span"), counter = h("div", { class: "rcount", hidden: true }, which, h("div", { class: "rdial" }, digit), h("button", { type: "button", onclick: () => call(0) }, "Annuler"));
  const game = h("div", { class: "fgame" }, hud, legend, counter, tuck, says, banner, back);
  const named = host.sector ? sector.cards.map((c) => CARD_NAMES[c]?.short ?? c).join(" + ") : arena.name;
  const start = new Start(host.root, named, { play, retry: () => build(), menu: () => host.leave() });

  /** The little card of the map: one line a state, with how many; and the ways proposed. */
  function drawLegend(): void {
    if (legend.hidden || !acts) return;
    const count: Record<State, number> = { ok: 0, error: 0, todo: 0 };
    for (const l of acts.links()) count[l.state === "locked" ? "todo" : l.state]++;
    // (written anew only when it changes: a finger may be on it)
    const key = JSON.stringify([count, filters]);
    if (key === legend.dataset.key) return;
    legend.dataset.key = key;
    const line = (key: "ok" | "error" | "todo" | "paths", label: string, n?: number) =>
      h("button", { type: "button", class: `fchip ${key}`, attrs: { "aria-pressed": String(filters[key]) }, onclick: () => {
        filters[key] = !filters[key];
        writeLocal(KEY, { ...readLocal(KEY), marks: { ...filters } });
        changed("world"), drawLegend();
      } }, h("i", { class: "fdot" }), h("span", {}, label), h("b", {}, n === undefined ? "" : String(n)));
    legend.replaceChildren(line("ok", STATE_NAMES.ok, count.ok), line("error", STATE_NAMES.error, count.error), line("todo", STATE_NAMES.todo, count.todo), line("paths", "Chemins proposés"));
  }
  function say(text: string, ms = 3000): void {
    says.textContent = text, says.hidden = !text;
    clearTimeout(said), (said = text && ms ? setTimeout(() => say(""), ms) : undefined);
  }
  function cheer(title: string, more: string): void {
    banner.replaceChildren(h("b", {}, title), h("span", {}, more)), banner.hidden = false;
    clearTimeout(cheered), cheered = setTimeout(() => (banner.hidden = true), 5000);
  }
  /** What one must see to play: the gates, the ore, the ways of the wave, what was set down. */
  const sights = (): number[] => [...[siege!.field.gate, siege!.field.quarry, siege!.field.exit].map((m) => siege!.p.machines[m].cells[0]), ...siege!.field.patches.map((o) => o.core[0]), ...siege!.ways.flat(), ...siege!.boxes.filter((b) => !b.gone).map((b) => b.cell)];

  // ---- what is kept: between two waves only, so that a wave lost is played again from its start
  function keep(): void {
    if (!siege || siege.running || siege.over === "lost") return;
    writeLocal(KEY, { ...readLocal(KEY), [kept]: siege.save(), won: siege.level });
    if (siege.over === "won") claim();
  }
  /** The stars and the score of a town held, told when they get better. */
  function claim(): { was: number; record: boolean } {
    const s = siege!, was = host.best, { score } = s;
    let record = false;
    if (score > best) best = score, record = host.keep(score, `${starred(s.stars)} · ${s.fallen} mine${s.fallen > 1 ? "s" : ""} perdue${s.fallen > 1 ? "s" : ""}`), winSite("rempart", arena);
    if (s.stars > stars) stars = s.stars, host.done?.(s.stars);
    return { was, record };
  }
  const starred = (n: number) => "★".repeat(n) + "☆".repeat(3 - n);
  const asks = (): Ask[] => {
    const s = siege!, won = s.over === "won", lost = String(s.fallen);
    return [
      { says: `★ Gagner les ${WAVES} vagues`, now: `${s.held}/${WAVES}`, done: won },
      { says: `★★ Perdre ${FINE} mines au plus`, now: lost, done: s.fallen <= FINE },
      { says: "★★★ Ne perdre aucune mine", now: lost, done: !s.fallen },
    ];
  };

  // ---- pause, end, and how it is seen
  function pause(on: boolean): void {
    if (!playing || held === on) return;
    held = on, cross?.stop(), host.root.classList.toggle("rests", on);
    if (on) keep(), menu();
    else start.shut();
  }
  function menu(): void {
    const then = (act: () => void) => () => (pause(false), act()), slant = view!.mode === "iso";
    start.rest(asks(), () => pause(false), [
      [ico(slant ? ICONS.top : ICONS.iso), slant ? "Vue de dessus" : "Vue en biais", then(() => view!.swap())],
      [ico(ICONS.speed), fast ? "Vitesse normale" : "Vitesse ×2", then(hurry)],
      [ico(ICONS.whole), "Toute la carte", then(() => view!.frame(town!.arena!.frame))],
      [ico(ICONS.hide), "Plein écran", then(() => strip(true))],
    ], () => (wipe(), again()));
  }
  function wipe(): void {
    const all = { ...readLocal(KEY) };
    delete all[kept], writeLocal(KEY, all);
  }
  /** The same town, from what was kept: a wave begins again, or all does. */
  function again(): void {
    held = false, host.root.classList.remove("rests"), start.shut();
    enter(), play();
  }
  function ended(): void {
    const s = siege!, won = s.over === "won";
    told = true, held = true, cross?.stop(), host.root.classList.add("rests"), banner.hidden = true;
    if (won) keep();
    const { score } = s, old = host.best, record = won && score > old;
    start.ending({
      won, score, was: old, record, asks: asks(),
      title: won ? "Le gisement est à toi !" : "Tes mines sont détruites",
      why: won ? s.stars < 3 ? "Reste pour gagner les étoiles qui manquent." : "Trois étoiles : tout est tenu." : `Vague ${s.held + 1}. Un cube rouge : cette tourelle n’a plus de munitions.`,
      acts: won
        ? [[glyph("house"), host.sector ? "Retour à la carte" : "Les arènes", () => host.leave()], [glyph("hammer"), "Améliorer", () => pause(false)], [glyph("redo"), "Rejouer", () => (wipe(), again())]]
        : [[glyph("redo"), `Reprendre la vague ${s.held + 1}`, again], [glyph("hammer"), "Tout recommencer", () => (wipe(), again())], [glyph("house"), "Quitter", () => host.leave()]],
    });
  }
  function hurry(): void {
    fast = !fast, quick.hidden = !fast, fit();
  }
  /** The panel away, or back: the picture takes its place. Away, nothing stays chosen. */
  function fold(): void {
    tucked = !tucked, cross?.stop(), host.root.classList.toggle("tucked", tucked);
    tuck.setAttribute("aria-label", tucked ? "Montrer le menu des pièces" : "Cacher le menu des pièces");
    if (tucked) legend.hidden = true, onTrack = false, tool = looked = undefined, acts?.clear();
    changed("world"), fit();
  }
  /** All the controls and marks away, to look at the town; the browser's own bars too where it lets them. */
  function strip(on: boolean): void {
    bare = on, back.hidden = !on, cross?.stop(), host.root.classList.toggle("bare", on);
    if (on) document.documentElement.requestFullscreen?.().catch(() => {/* not on this phone */});
    else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {/* gone already */});
    fit();
    if (siege && view) view.laid(siege.p, aim());
  }
  const aim = (): Aim => {
    if (!playing || !drive || bare || tucked) return {};
    // (while they come one looks at the fight: the marks of the lines are away until one touches something)
    if (siege!.running && !drive.track && !tool && looked === undefined && acts!.focus === undefined) return { drive };
    return { drive, machine: acts!.chosen(), order: acts!.order, links: acts!.links(), focus: acts!.focus, cuts: acts!.cuts(), knots: acts!.knots() };
  };

  /** The facts at the top, and the panel. */
  function update(): void {
    if (!siege || !board) return;
    const has = String(siege.gold), hp = String(Math.round(siege.life));
    if (gold.textContent !== has) gold.textContent = has;
    if (life.textContent !== hp) life.textContent = hp, heart.classList.toggle("low", siege.life < 50);
    const ask = siege.wave?.mines, out = `⛏ ${siege.shipping}${ask ? `/${ask}` : ""} · ${siege.rate}/min`;
    if (ship.textContent !== out) ship.textContent = out;
    ship.classList.toggle("low", !!ask && siege.shipping < ask);
    wave.hidden = !siege.running;
    const left = siege.running ? `Vague ${siege.held + 1} · ${siege.left || `${siege.owed} sacs`}` : "";
    if (wave.textContent !== left) wave.textContent = left;
    // (what one can pay now, and could not, or no longer)
    const pays = drive?.track ? PRICES.filter((n) => n <= siege!.gold).length : -1;
    if (pays !== paid) { const was = paid; paid = pays; if (was >= 0 && pays >= 0) return changed("world"); }
    if (board.show(version)) fit();
  }
  /** What the panel and the cross hide, told to the view. */
  function fit(): void {
    if (!view || !board || !cross) return;
    if (bare) return view.inset({});
    const side = board.el.getBoundingClientRect(), pad = cross.el.getBoundingClientRect(), clear = !pad.width;
    const wide = host.root.clientWidth, tall = host.root.clientHeight, upright = tall > wide;
    const hidden = upright ? { left: 0, right: 0, top: TOP, bottom: side.height } : { left: side.width, right: clear ? 0 : wide - pad.left, top: TOP, bottom: 0 };
    // (the words go between the panel and the buttons of the top right)
    const end = upright ? wide : hud.getBoundingClientRect().left, set = (name: string, px: number) => host.root.style.setProperty(name, `${px}px`);
    set("--fpan", side.height), set("--fleft", hidden.left), set("--flow", hidden.bottom), set("--fwide", end - hidden.left - 16), set("--fmid", (hidden.left + end) / 2);
    tuck.textContent = tucked ? "›" : "‹";
    view.inset(hidden);
  }
  /** After any change of the cursor, of a track or of a defence. */
  function changed(kind: Change): void {
    if (!siege || !view || !drive || !cross) return;
    version++;
    // (on a track, nothing else is in hand)
    if (drive.track) tool = looked = undefined;
    if (!drive.track) acts!.armed = undefined;
    // (a machine left with no line goes with them)
    const { to } = drive.tail ?? {};
    siege.tidy(to && "port" in to ? to.port : undefined), siege.shrinks(), siege.dress(), notes();
    cross.el.hidden = !drive.track;
    hand = handed();
    view.laid(siege.p, aim()), cross.refresh(), update();
    if (kind === "built") keep(), navigator.vibrate?.(8);
    // (the world moving on its own does not move the camera)
    if (kind === "world") return;
    // (the menu never moves the camera; a touch on the picture does, and the tool of the tracks, that comes near once as one begins)
    if (drive.track && !onTrack) view.near(), nearing = 0.8;
    onTrack = !!drive.track;
    if (drive.track || touched) view.follow(siege.p, drive.cell, drive.h, aim().machine);
  }
  /** What the picture shows of the hand: where the thing chosen may stand, how far the turret looked at reaches. */
  function handed(): Hand {
    const s = siege!;
    const { w } = s.p.grid;
    if (!tool) {
      // (a machine in hand: the tile it would take, and its ways out)
      const wall = looked === undefined ? undefined : s.boxAt(looked);
      // (all the tiles the wall looked at may have)
      if (wall?.kind === "wall") return { spots: s.plan(wall.cell, wall.axis, wall).filter((c) => c >= 0), ring: looked, rings: true };
      const cut = acts?.armed ? acts.cutHere() : "";
      return { spots: typeof cut === "string" ? [] : [cut.cell, ...[0, 1, -1].filter((_, i) => cut.open[i]).map((turn) => stepOf(s.p.grid, cut.cell, turned(cut.toward, turn)))], ring: looked, rings: true };
    }
    const far = (a: number, b: number) => Math.hypot(a % w - b % w, Math.floor(a / w) - Math.floor(b / w));
    const road = s.ways.flat(), spots: number[] = [];
    if (tool === "mine") {
      // (the four tiles it would take, and the ore about them: a touch anywhere on it will do)
      for (const o of s.field.patches) if (!s.whyMine(o) || s.gold < MINE.cost && !s.mineOn(o)) spots.push(...o.cells);
      return { spots, rings: true };
    }
    if (tool === "wall") {
      // (where it would bar a way: from each tile of the ways, back to where its middle would be)
      const on = new Set(road), [dx, dy] = AXES[axis], all = new Set(road.flatMap((c) => Array.from({ length: 2 * FIRST_ARM + 1 }, (_, i) => c + (i - FIRST_ARM) * (dx + dy * w))));
      for (const c of all) if (inYard(s.p, c) && !s.free(c, true) && s.turns(c, axis).length && s.plan(c, axis).some((o) => on.has(o))) spots.push(c);
      return { spots, rings: true };
    }
    const { reach } = WEAPONS[tool];
    // (a turret that reaches no way would be of no use)
    for (const c of s.p.grid.level.keys()) if (inYard(s.p, c) && road.some((r) => far(c, r) <= reach - 0.5) && !s.free(c) && s.turns(c).length) spots.push(c);
    return { spots, rings: true };
  }

  // ---- a wave is called: three, two, one, unless one thinks better of it
  function call(from: number): void {
    count = from, counter.hidden = !from, digit.textContent = "";
    if (from) which.textContent = `Vague ${siege!.held + 1}`;
    counts(0), changed("world");
  }
  /** The time goes by, at the pace of a clock even when the game runs fast. */
  function counts(dt: number): void {
    if (!count) return;
    count = Math.max(0, count - dt);
    // (the ring empties with each second)
    const n = String(Math.ceil(count));
    counter.style.setProperty("--left", String(count && count % 1 || 1));
    if (count && digit.textContent !== n) digit.textContent = n, digit.getAnimations().forEach((a) => a.cancel()), digit.animate([{ transform: "scale(1.5)", opacity: 0.3 }, { transform: "scale(1)", opacity: 1 }], 250), host.tell("build");
    if (count) return;
    const s = siege!;
    counter.hidden = true, keep();
    if (s.ready()) drive!.leave(), acts!.clear(), tool = looked = undefined, changed("world"), say(`Vague ${s.held + 1} : ils arrivent !`);
  }

  // ---- the turrets and the boxes
  function pick(k: WeaponId): void {
    const on = tool !== k;
    acts!.clear(), looked = undefined, tool = on ? k : undefined;
    changed("world");
    if (on) say(siege!.gold < thing(k).cost ? `${thing(k).name} : il te manque ${thing(k).cost - siege!.gold} or` : `${thing(k).says}. Touche une case verte`, 6000);
  }
  function pickWall(way: Axis): void {
    const on = tool !== "wall" || axis !== way;
    acts!.clear(), looked = undefined, tool = on ? "wall" : undefined, axis = way;
    changed("world");
    if (!on) return;
    say(siege!.gold < WALL.cost ? `Mur : il te manque ${WALL.cost - siege!.gold} or` : "Touche une case verte : le milieu du mur. Il grandit de 3 cases de chaque côté", 6000);
  }
  function pickMine(): void {
    const on = tool !== "mine";
    acts!.clear(), looked = undefined, tool = on ? "mine" : undefined, changed("world");
    if (on) say(siege!.gold < MINE.cost ? `Mine : il te manque ${MINE.cost - siege!.gold} or` : hand.spots.length ? "Touche un gisement : la mine se pose dessus" : "Tous tes gisements ont leur mine", 6000);
  }
  function look(cell: number | undefined): void {
    acts!.clear(), tool = undefined, looked = cell, changed("world");
  }
  /** A change of the things that stand. */
  function change(act: () => string): boolean {
    const why = act();
    if (why) return say(why, 3000), false;
    return navigator.vibrate?.(8), changed("world"), keep(), true;
  }
  /** What was built since the last time is one step to take back. */
  function notes(): void {
    const s = siege!, was = s.save(), { track, at, cell } = drive!;
    const key = JSON.stringify([s.p.tracks.map((t) => [t.id, t.from, t.to, t.path]), was.boxes.map((b) => b.filter((_, i) => i !== 5 && i !== 8))]);
    const here: Step = { key, was, spent: s.spent, at: [track?.id ?? -1, at, cell] };
    if (stands && key !== stands.key) {
      // (a line begun and left at once: nothing was done)
      if (steps.at(-1)?.key === key) steps.pop();
      else steps.push(stands), steps.length > 60 && steps.shift();
    }
    stands = here;
  }
  function setDown(touched: number): void {
    const s = siege!, { w } = s.p.grid, kind = tool!;
    // (a finger is larger than a tile: the green one beside will do)
    const near = [0, 1, -1, w, -w, w + 1, w - 1, 1 - w, -1 - w].map((d) => touched + d), cell = near.find((c) => hand.spots.includes(c)) ?? touched;
    const ore = s.patchAt(cell);
    if (!change(() => cell < 0 ? "Pas ici" : kind === "mine" ? ore ? s.placeMine(ore) : "Une mine se pose sur un gisement" : kind === "wall" ? s.placeWall(cell, axis) : s.place(kind, cell))) return;
    look(kind === "mine" ? ore!.core[0] : cell);
    say(kind === "mine" ? "Mine posée ! Mène maintenant son minerai à la Sortie" : kind === "wall" ? "Posé ! Mène-lui les pierres de la Carrière. Le chemin rouge montre où les monstres passeront" : "Posée ! Crée maintenant la voie qui l’alimente", 5000);
  }
  /** The line that feeds a thing: begun, gone on with, or shown. */
  function feed(box: Box): void {
    const l = siege!.linkOf(box, acts!.links());
    if (!l) return;
    looked = tool = undefined, acts!.focus = l.n, acts!.choice(l);
  }
  function undo(): void {
    if (!siege || !acts || !drive) return;
    const last = steps.pop();
    if (!last) return say("Rien à annuler", 1500);
    // (what was won since stays, and the colours: only the things and their lines go back)
    const s = siege, { earned } = s.p, { spent, held, fallen, over } = s, looks = new Map(s.p.tracks.map((t) => [t.id, t.look]));
    drive.leave(), acts.clear(), looked = tool = undefined;
    s.load({ ...last.was, held, fallen }), s.p.earned = earned + spent - last.spent, s.over = over;
    for (const t of s.p.tracks) if (looks.has(t.id)) t.look = looks.get(t.id);
    const [id, at, cell] = last.at, t = s.p.tracks.find((t) => t.id === id);
    stands = undefined, t ? acts.enter(t, at) : (drive.put(cell), changed("world"));
    say("Annulé", 1500), keep();
  }

  function play(): void {
    if (!siege || !view) return;
    playing = true, changed("world");
    fit(), view.frameCells(siege.p, sights());
    if (host.root.clientHeight > host.root.clientWidth && !readLocal(KEY).tip) {
      writeLocal(KEY, { ...readLocal(KEY), tip: true });
      say("Tourne ton téléphone : plus de place pour bâtir", 5000);
    } else if (!siege.mines.length) say("Choisis « Mine », puis touche un gisement", 8000);
  }
  function tap(x: number, y: number): void {
    touched = true;
    try { touch(x, y); } finally { touched = false; }
  }
  function touch(x: number, y: number): void {
    if (!playing || held || bare || !siege || !view || !acts) return;
    const { p } = siege;
    // (a touch on the picture shuts the card of the map)
    legend.hidden = true;
    // (menu away: a touch on a building or a track brings it back, that one chosen)
    if (tucked) {
      if (!view.pieceUnder(p, x, y) && view.buildingUnder(p, x, y) === undefined) return;
      fold();
    }
    const cell = view.pick(p, x, y);
    if (tool) return setDown(cell);
    const pin = drive!.track ? undefined : view.portUnder(x, y);
    const knot = siege.boxes.find((b) => !b.gone && isBox(b.kind) && siege!.ins(b).includes(pin!) && (b.kind !== "join" || b.ports[0] === pin));
    if (knot) return look(knot.cell);
    if (pin !== undefined) return looked = undefined, acts.point(pin);
    const hit = view.pieceUnder(p, x, y), m = view.buildingUnder(p, x, y), mine = drive!.track ? undefined : [m === undefined ? -1 : p.machines[m].cells[0], cell].find((c) => siege!.boxAt(c));
    if (mine !== undefined) return look(mine);
    const wall = drive!.track || hit ? undefined : siege.wallAt(cell);
    if (wall) return look(wall.cell);
    looked = undefined;
    // (the ore itself: a mine may stand there)
    const ore = drive!.track || hit || m !== undefined ? undefined : siege.patchAt(cell);
    if (ore) return acts.clear(), changed("world"), say(`Gisement : ${siege.nameOf(ORE + ore.ore as Feed)}. Choisis « Mine » pour en poser une dessus`, 4000);
    if (m === siege.field.exit && !drive!.track) return acts.clear(), changed("world"), say(`La Sortie : le minerai de tes mines part par là. ${siege.rate} sacs par minute`, 4000);
    if ((m === siege.field.gate || m === siege.field.quarry) && !drive!.track) {
      const l = acts.links().find((l) => l.state === "todo" && "port" in l.from && p.ports[l.from.port].m === m);
      return l ? acts.choice(l) : (acts.clear(), changed("world"), say(m === siege.field.quarry ? "La Carrière : ses pierres bâtissent tes murs. Pose d’abord un mur" : "La Porte : ses ressources sortent sans fin. Pose d’abord ce qu’elles doivent nourrir", 5000));
    }
    if (hit) {
      const q = hit.track.path[hit.piece], [sx, sy] = view.screenOf(p, q.cell, q.h);
      if (m === undefined || Math.hypot(x - sx, y - sy) < ON_PIECE) {
        // (off a track, a first touch points at its line and a second one opens it)
        const line = drive!.track ? undefined : acts.lineOf(hit.track);
        if (line && line.n !== acts.focus) return acts.choice(line);
        return !drive!.track && hit.track.to ? acts.info(hit.track, hit.piece) : acts.enter(hit.track, hit.piece);
      }
    }
    if (m !== undefined) return acts.put(p.machines[m].cells[0]);
    if (cell >= 0) acts.put(cell);
  }

  // ---- the town comes, then a game on it
  function finish(data: ArenaTold): void {
    if ("built" in data) return start.loading(data.built);
    if (!("packed" in data) || !view || town) return;
    const p = data.packed, grows = p.grows!;
    view.set(p), view.frame(p.arena!.frame);
    if (grows.step < grows.wanted) return;
    // (its thread closes by itself, once the arena is kept)
    worker = null, town = p;
    try {
      battle = new Battle(view, folksFor(sector.cards), () => !!foes?.done), enter(), start.loaded();
    } catch (e) {
      console.error(e), start.failed((e as Error).message);
    }
  }
  /** A game on the town that stands there, from what was kept of it. */
  function enter(): void {
    for (const el of [cross?.el, ...(board?.parts ?? [])]) el?.remove();
    const s = siege = new Siege(fieldOf(town!, sector.cards, sector.seed, COSTS.start), sector.seed, Math.max(1, Math.min(2, sector.cards.length)), age);
    s.ever = Math.max(0, Number(readLocal(KEY).won) || 0), s.load(readLocal(KEY)[kept] as Kept | undefined);
    count = 0, counter.hidden = true;
    told = s.over === "won", best = told ? s.score : 0, tool = looked = undefined, steps = [], stands = undefined, hand = { spots: [], rings: false }, onTrack = false, owed = 0, heard.clear();
    states = s.p.orders.map((o) => o.state).join();
    drive = new Drive(s.p, s.p.ports[s.field.doors[0]].cell);
    acts = new Lines(s.p, drive, () => book!.items, { say, changed }), acts.siege = s, acts.look = look;
    cross = new Cross(acts);
    board = new Board(s, acts, {
      get tool() { return tool; }, get axis() { return axis; }, pickWall, pickMine,
      resize: (box, by) => void change(() => s.resize(box, by)), rebuild: (box) => void change(() => s.rebuild(box)),
      // (a slant lies between the two sides it goes along)
      slant: (way) => { const a = view!.angles(), on = way < 2 ? [a[way]] : way === 2 ? [a[0], a[1]] : [a[0], a[3]]; return Math.atan2(on.reduce((n, r) => n + Math.sin(r), 0), on.reduce((n, r) => n + Math.cos(r), 0)); }, get looked() { return looked; },
      pick, shut: () => look(undefined), see: () => changed("world"), dressed: () => (keep(), changed("world")), feed,
      out: (box, i) => {
        if (!box.open[i]) return void change(() => s.turnOut(box, i));
        const port = box.ports[i + 1], t = s.outOf(port);
        if (box.kind === "join" && i) {
          // (a way in: the line that comes, or the mine that could)
          const l = acts!.links().find((l) => l.door === port);
          if (!l) return say("Pose une autre mine, puis mène sa voie ici", 4000);
          return looked = tool = undefined, acts!.focus = l.n, acts!.choice(l);
        }
        looked = tool = undefined;
        if (t) return t.to ? acts!.info(t) : acts!.enter(t);
        acts!.clear();
        const why = drive!.start({ port });
        if (why) return say(why);
        changed("built"), say("Mène cette voie à une entrée verte", 4000);
      },
      angle: (side) => view!.angles()[side],
      rotate: (box) => void change(() => box.kind === "wall" ? s.turnWall(box) : s.rotate(box)),
      swap: (box) => void change(() => s.swap(box)),
      remove: (box) => { change(() => s.remove(box)) && look(undefined); },
      get counting() { return count > 0; },
      ready: () => {
        if (count) return call(0);
        if (s.shipping < s.wave!.mines) return say(`Cette vague demande ${s.wave!.mines} mine${s.wave!.mines > 1 ? "s" : ""} reliée${s.wave!.mines > 1 ? "s" : ""} à la Sortie : tu en as ${s.shipping}`, 5000);
        if (!s.turrets.some((t) => t.ammo)) return say(s.awaits ? "Encore un instant : les premières munitions roulent vers ta tourelle" : s.turrets.length ? "Aucune tourelle n’a de munitions : relie-en une à la Porte" : "Pose d’abord une tourelle, et relie-la à la Porte", 4000);
        tool = looked = undefined, acts!.clear(), call(COUNT);
      },
    });
    view!.filters = filters, view!.onAlert = (c) => (looked = tool = undefined, acts!.goTo(c.order, c.line));
    game.append(cross.el, ...board.parts);
    cross.place(view!.angles()), cross.refresh();
    // the trial script (?trial only) reads the game from here
    if (new URLSearchParams(location.search).has("trial")) (globalThis as unknown as Record<string, unknown>).rempart = { siege: s, view, drive, acts, track, rated };
  }

  /** What happened in the last turns: heard, said, cheered. */
  function tells(): void {
    const s = siege!;
    for (const e of s.events.splice(0)) {
      const [sound, rest] = HEARD[e] ?? [], now = performance.now() / 1000;
      if (sound && now - (heard.get(e) ?? -9) >= rest!) heard.set(e, now), host.tell(sound);
      if (e === "ruin") say("Une mine est détruite ! Touche-la pour la reconstruire", 5000), changed("world");
      if (e === "held" && !s.over) {
        cheer(`Vague ${s.held} gagnée ! +${COSTS.wave} or`, brings(s.held) && `Débloqué : ${brings(s.held)}`);
        tool = undefined, keep(), changed("world");
      }
    }
  }
  function loop(now: number): void {
    frame = requestAnimationFrame(loop);
    // (thirty pictures a second are enough, and spare the battery)
    if (now - then < 30 || !view) return;
    const dt = Math.min(0.1, (now - then) / 1000);
    then = now;
    if (siege && playing && !held) {
      counts(dt);
      if (nearing > 0 && drive?.track) nearing -= dt, view.follow(siege.p, drive.cell, drive.h);
      for (owed += dt * (fast ? 2 : 1); owed >= TURN; owed -= TURN) siege.step(TURN);
      tells();
      if (siege.over && !told) return update(), ended();
      const now = siege.p.orders.map((o) => `${o.state}${o.wild}`).join();
      if (now !== states) states = now, keep(), changed("world");
      else update(), drawLegend();
      cross?.place(view.angles());
    }
    if (siege && battle) battle.draw(siege, playing && !bare ? hand : { spots: [], rings: false }, held ? 0 : dt);
    view.draw(siege?.p ?? null, aim(), dt);
  }

  function key(e: KeyboardEvent): void {
    if (e.key === "Escape") {
      if (bare) return strip(false);
      if (!playing || siege?.over && held) return host.leave();
      if (held) return pause(false);
      if (count) return call(0);
      return tool || looked !== undefined ? look(undefined) : drive?.track ? acts!.leave() : pause(true);
    }
    if (!playing || held || bare || !view || !acts || !drive) return;
    if (e.ctrlKey || e.metaKey) {
      if (e.key === "z") e.preventDefault(), undo();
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
    worker.postMessage({ open: { save: arena, from, played: true, full: true, whole: "roofs", game: "rempart" } } satisfies ArenaAsk);
    const got = await fetch(host.url("api/foundry.json"), { signal: abort.signal });
    if (!got.ok) throw new Error(`les produits manquent (${got.status})`);
    book = (await got.json() as { book: Book }).book;
    if (closed) return;
    sectorItems(book.items);
    if (!view) {
      view = new View(book.items);
      host.root.prepend(view.canvas, view.signs);
      listen(view.canvas, { tap, pan: (x, y) => view!.pan(x, y), pinch: (k) => view!.pinch(k) }, abort.signal);
      frame = requestAnimationFrame(loop);
    }
    heard = finish, early.splice(0).forEach(finish);
  }
  function build(): void {
    battle?.close(), battle = undefined, town = undefined, start.begin();
    // (the monsters are made while the town is built)
    foes?.stop(), foes = bySlices(foesAhead(folksFor(sector.cards)));
    open().catch((e) => closed || (console.error(e), start.failed(e.message)));
  }

  host.root.append(game);
  addEventListener("keydown", key, { signal: abort.signal });
  let upright = host.root.clientHeight > host.root.clientWidth;
  addEventListener("resize", () => {
    cross?.stop(), fit();
    // (the phone was turned: what one looked at comes back in the picture)
    const now = host.root.clientHeight > host.root.clientWidth;
    if (now === upright || !playing || !siege || !view) return void (upright = now);
    upright = now, drive?.track ? nearing = 0.8 : view.frameCells(siege.p, sights());
  }, { signal: abort.signal });
  build();

  return {
    seen: (on) => {
      if (away === !on) return;
      away = !on;
      if (away) pause(true), cross?.stop(), keep(), cancelAnimationFrame(frame);
      else if (view) then = performance.now(), frame = requestAnimationFrame(loop);
    },
    close: () => { closed = true, bare && strip(false), keep(), abort.abort(), cancelAnimationFrame(frame), clearTimeout(said), clearTimeout(cheered), cross?.stop(), worker?.terminate(), foes?.stop(), battle?.close(), view?.close(); },
  };
};
