/// <reference lib="dom" />
/**
 * « La Grande Carte » (linked/core.ts: its numbers and its sum): a hex map, the Heart in its middle. One conquers a
 * neighbouring hexagon, gives it a role and one or two cards, plays its arena; the map adds up. The map stays in the
 * middle, the sum and the choices in a panel below (on the right on a phone lying) that folds.
 */
import { h, readLocal } from "../../../../../libs/web/dom.ts";
import { BASED, GAME_OF, LACKS } from "../decks/base.ts";
import { DECKS } from "../decks/decks.ts";
import { deckOf, flowsRow } from "../decks/mine.ts";
import type { ArenaSave, DeckId } from "../decks/types.ts";
import {
  AGE_NAMES, AGE_OF, ageOf, ALL_CARDS, arenaOf, balance, type Card, CARD_NAMES, cardsOf, complete, counts, heartOf, hold, type Linked, load, PAIRS, record, type Role, ROLE_NAMES, ROLES,
  type Sector, SIXTH_BY_AGE, bestOf, slots, type Stars, without, withSector,
} from "../linked/core.ts";
import { Arenas } from "../meta/arenas.ts";
import type { PlaceId } from "../meta/places.ts";
import { arenaInWorld } from "../meta/worlds.ts";
import { Progress } from "../meta/progress.ts";
import { playSide } from "../others/play.ts";
import { mapCards } from "../others/sector.ts";
import type { Mount, SideRun } from "../others/types.ts";
import { frontier, type Hex, keyOf, middle, ringOf, where } from "./grid.ts";
import { change, changeSays, count, entries, lacks, listOf, nameOf, says, steps, who } from "./words.ts";

const ICONS: Record<Role, string> = { rempart: "🛡️", fonderie: "⚙️", foyers: "🏠" };
const SIDE = { rempart: "rempart", fonderie: "foundry", foyers: "foyers" } as const;
const PLAY: Record<Role, string> = { rempart: "Tenir les vagues", fonderie: "Monter la Fonderie", foyers: "Faire vivre les Foyers" };
const SVG = "http://www.w3.org/2000/svg";

function el(tag: string, attrs: Record<string, string | number>, ...inside: (Node | string)[]): SVGElement {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  e.append(...inside);
  return e;
}
/** The cards won in the five action games (a star at their place is enough); only read. */
function wonCards(): Card[] {
  const progress = new Progress({ getItem: (k: string) => localStorage.getItem(k), setItem: () => {} }, readLocal("demo-dungeon:config").all === true);
  return ALL_CARDS.filter((c) => progress.tierOf(c as PlaceId) !== "shut");
}

/** The arenas of the player that are built; only read. */
const ownArenas = (): ArenaSave[] => new Arenas({ getItem: (k: string) => localStorage.getItem(k), setItem: () => {} }).list().filter((a) => a.complete);

export const mountBigmap: Mount = (host) => {
  let map: Linked = load(), won = wonCards();
  const arenas = ownArenas();
  /** The hexagon whose sheet is open, as it is being set; nothing is changed until it is said. */
  let draft: Sector | null = null;
  let folded = innerHeight < 520 && innerWidth < innerHeight, sure = false;
  /** The age whose cards the sheet shows. */
  let shown = 1;
  const ageOfSector = (s: Pick<Sector, "cards">) => Math.max(1, ...s.cards.map((c) => AGE_OF[c] ?? 1));
  /** The game of a sector, over the map. */
  let game: SideRun | null = null;

  const page = h("div", { class: "bm" });
  host.root.append(page);
  const lend = () => map.lend ?? !won.length;
  const tap = (look: string, press: () => void, ...inside: (Node | string | null)[]) => h("button", { type: "button", class: look, onclick: () => (host.tell("tap"), press()) }, ...inside);
  const held = (at: Hex) => map.sectors.find((s) => keyOf(s.at) === keyOf(at));

  function open(at: Hex): void {
    const had = held(at);
    sure = false, folded = false;
    shown = had && had.cards.length ? ageOfSector(had) : ageOf(map);
    draft = had ? { ...had, cards: [...had.cards] } : { id: `s${keyOf(at)}`, at, role: "rempart", cards: [], seed: 1 + Math.floor(Math.random() * 1e6), stars: 0 };
    render();
  }
  function shut(): void {
    draft = null, sure = false, render();
  }
  /** What is played was changed: the stars of before are lost. */
  function set(role: Role, cards: Card[], own?: ArenaSave): void {
    const had = held(draft!.at), same = had && had.role === role && had.own === own?.id && [...had.cards].sort().join() === [...cards].sort().join();
    const seed = same ? had.seed : own ? arenaInWorld(own, 1).seed : draft!.own ? 1 + Math.floor(Math.random() * 1e6) : draft!.seed;
    draft = { ...draft!, role, cards, seed, own: own?.id, stars: same ? had.stars : 0 };
    sure = false, render();
  }
  /** The cards once this one is touched; of two, the oldest goes, unless the other would then leave the sector without its deck. */
  function picked(d: Sector, c: Card): Card[] {
    if (d.cards.includes(c)) return d.cards.filter((x) => x !== c);
    if (d.cards.length < 2) return [...d.cards, c];
    const [old, last] = d.cards;
    return !complete(d.role, [last, c]) && complete(d.role, [old, c]) ? [old, c] : [last, c];
  }
  function save(): void {
    map = hold(withSector(map, draft!));
  }
  /** The arena of a sector: the player's own, as in its world 1, or the one its cards grow (also if the player's own was deleted). */
  function standing(s: Sector): ArenaSave {
    const own = arenas.find((a) => a.id === s.own);
    return own ? arenaInWorld(own, 1) : arenaOf(s);
  }
  /** The player's own arenas that go with the role: each stands in one sector only, and its decks follow the rules of the cards. */
  function ownRow(d: Sector, mine: readonly Card[]): Node | null {
    const fit = arenas.map((a) => {
      const now = mapCards(d.role, a, ageOf(map)), all = now.length ? now : mapCards(d.role, a);
      return { a, cards: d.own === a.id ? d.cards : all, first: now.length ? 0 : Math.min(...all.map((c) => AGE_OF[c])) };
    }).filter(({ cards }) => cards.length).sort((x, y) => x.first - y.first);
    if (!arenas.length) return null;
    return h("section", {}, h("h3", {}, "Mes arènes"), fit.length ? h("div", { class: "bm-own" }, ...fit.map(({ a, cards, first }) => {
      const on = d.own === a.id, at = map.sectors.find((s) => s.own === a.id && s.id !== d.id);
      const stop = at ? `Déjà posée : ${nameOf(at)}` : first ? `À l’âge ${first}` : cards.some((c) => !mine.includes(c)) && !on ? "Deck à gagner" : "";
      const b = tap(on ? "on" : "", () => on ? set(d.role, []) : set(d.role, cards, a), h("b", {}, a.name), h("span", { class: "decks-of" }, ...cards.map((c) => deckOf(c as DeckId))), flowsRow(SIDE[d.role], { decks: cards as DeckId[] }), stop ? h("small", {}, stop) : null);
      b.setAttribute("aria-pressed", String(on)), b.disabled = !!stop;
      return b;
    })) : h("p", { class: "hint" }, `Aucune ne va ici. ${LACKS[GAME_OF[d.role]]}.`));
  }
  function play(sector: Sector): void {
    host.root.hidden = true;
    game = playSide(SIDE[sector.role], {
      track: host.track, definition: host.definition, effects: host.effects, fine: host.fine, sound: host.sound,
      tell: (e) => host.tell(e), worker: () => host.worker(),
      sector, arena: standing(sector),
      done: (stars: Stars) => void record(sector.id, stars),
      leave: () => {
        game?.close(), game = null;
        host.root.hidden = false;
        map = load(), won = wonCards(), draft = null, render();
      },
    });
  }

  function board(half: Set<string>): SVGElement {
    const held_ = map.sectors.map((s) => s.at), free = frontier(held_), R = 10;
    const cells: Hex[] = [[0, 0], ...held_, ...free];
    const spots = cells.map(middle), xs = spots.map(([x]) => x * R), ys = spots.map(([, y]) => y * R);
    const box = [Math.min(...xs) - R, Math.min(...ys) - R - 1, Math.max(...xs) - Math.min(...xs) + 2 * R, Math.max(...ys) - Math.min(...ys) + 2 * R + 2];
    const svg = el("svg", { viewBox: box.join(" "), class: "bm-map", preserveAspectRatio: "xMidYMid meet" });
    const full = map.sectors.length >= slots(map);
    for (const at of cells) {
      const [x, y] = middle(at).map((n) => n * R), s = held(at), heart = !at[0] && !at[1];
      const points = (k = 0.94) => [0, 1, 2, 3, 4, 5].map((i) => `${x + R * k * Math.sin(i * Math.PI / 3)},${y - R * k * Math.cos(i * Math.PI / 3)}`).join(" ");
      const chosen = !!draft && keyOf(draft.at) === keyOf(at);
      const state = heart ? "heart" : s ? !counts(s) ? "wait" : half.has(s.id) ? "half" : "full" : full ? "free shut" : "free";
      const g = el("g", { class: `hex ${state}${chosen ? " on" : ""}` }, el("polygon", { points: points() }));
      const word = (dy: number, size: number, text: string) => g.append(el("text", { x, y: y + dy, "font-size": size }, text));
      if (heart) word(0.5, 5, "❤️"), word(5.5, 2.3, "le Cœur");
      else if (s) {
        if (state === "half") g.append(el("polygon", { class: "fill", points: `${x - R * 0.81},${y} ${x + R * 0.81},${y} ${x + R * 0.81},${y + R * 0.47} ${x},${y + R * 0.94} ${x - R * 0.81},${y + R * 0.47}` }));
        word(-2.2, 4.4, ICONS[s.role]);
        word(2.2, 2.4, s.cards.map((c) => CARD_NAMES[c].short).join(" + "));
        if (ageOf(map) > 1) g.append(el("text", { class: "age", x, y: y - 6.4, "font-size": 2.2 }, `âge ${ageOfSector(s)}`));
        word(6, 2.5, state === "half" ? "½" : state === "wait" ? complete(s.role, s.cards) ? "à tenir" : "incomplet" : "★".repeat(s.stars) || "à jouer");
      } else word(1.2, 5, "+"), word(5.5, 2.1, `vagues ${ringOf(at)}`);
      if (!heart) g.addEventListener("click", () => (host.tell("tap"), open(at)));
      else g.addEventListener("click", () => shut());
      svg.append(g);
    }
    return svg;
  }

  function summary(): Node[] {
    const b = balance(map), goods = entries(b.goods);
    const lacking = entries(b.short), spare = goods.filter(([, n]) => n > 0);
    const chip = (g: string, n: number) => h("span", { class: `good ${n < 0 ? "lack" : "spare"}` }, `${n > 0 ? "+" : ""}${count(n)} ${g}`);
    const head = tap("bm-fold", () => (folded = !folded, render()), h("b", {}, "Bilan"), h("span", { class: "bm-line" }, lacking.length ? `Manque : ${lacking.map(([g, n]) => `${count(-n)} ${g}`).join(", ")}` : b.half.size ? `${b.half.size} à ½` : "Rien ne manque"), h("i", {}, folded ? "▲" : "▼"));
    if (folded) return [head];
    return [head, h("div", { class: "bm-body" },
      lacking.length ? h("section", {}, h("h3", {}, "Ce qui manque"), ...lacking.map(([g, n]) => h("p", {}, chip(g, n), h("small", {}, ` ${who(g, ageOf(map))}`)))) : null,
      spare.length ? h("section", {}, h("h3", {}, "En trop"), h("p", { class: "chips" }, ...spare.map(([g, n]) => chip(g, n)))) : null,
      h("section", {}, h("h3", {}, "Prochaines étapes"), ...steps(map, b.science).map((s) => h("p", { class: s.done ? "done" : "" }, s.says))),
      map.sectors.length ? null : h("p", { class: "hint" }, `Touche un « + » pour conquérir un secteur. Le Cœur donne ${listOf(heartOf(ageOf(map)), 1)}.`),
      h("section", { class: "bm-foot" },
        tap("bm-small", () => (map = hold({ ...map, lend: !lend() }), render()), lend() ? "Cartes prêtées pour essayer : oui" : "Cartes prêtées pour essayer : non"),
        map.sectors.length ? tap("bm-small", () => {
          if (confirm("Recommencer la carte ? Tous les secteurs sont abandonnés.")) map = hold({ ...map, sectors: [], science: 0, later: undefined }), render();
        }, "Recommencer") : null),
    )];
  }

  function sheet(d: Sector): Node[] {
    const had = held(d.at), b = balance(map), mine = lend() ? ALL_CARDS : won, reached = ageOf(map);
    const full = !had && map.sectors.length >= slots(map);
    const head = h("div", { class: "bm-head" }, h("b", {}, had ? nameOf(had) : `Secteur ${where(d.at)}`), h("small", {}, `vagues ${ringOf(d.at)}`), tap("bm-x", shut, "✕"));
    if (full) return [head, h("div", { class: "bm-body" }, h("p", { class: "bad" }, `${map.sectors.length} secteurs sur ${slots(map)} : abandonne-en un${bestOf(map, reached) < SIXTH_BY_AGE[reached - 1] ? `, ou atteins ${SIXTH_BY_AGE[reached - 1]} de science` : ""}.`))];
    const roles = h("div", { class: "bm-roles" }, ...ROLES.map((r) => tap(r === d.role ? "on" : "", () => set(r, d.cards), h("span", {}, ICONS[r]), ROLE_NAMES[r])));
    const ages = reached > 1 ? h("div", { class: "bm-ages" }, ...Array.from({ length: reached }, (_, i) => tap(i + 1 === shown ? "on" : "", () => (shown = i + 1, render()), `Âge ${i + 1}`))) : null;
    // (the decks the role cannot do without come first, and are marked)
    const needed = (c: Card) => BASED[GAME_OF[d.role]].includes(DECKS[c as DeckId].game as never);
    const cards = h("div", { class: "bm-cards" }, ...cardsOf(shown).toSorted((a, b) => Number(needed(b)) - Number(needed(a))).map((c) => {
      const on = d.cards.includes(c), has = mine.includes(c) || on;
      const button = tap([on ? "on" : "", needed(c) ? "needed" : ""].join(" "), () => set(d.role, picked(d, c)),
        h("b", {}, CARD_NAMES[c].short), h("small", {}, has ? says({ ...d, cards: [c], stars: 0 }) : "à gagner"));
      button.disabled = !has;
      return button;
    }));
    const ready = complete(d.role, d.cards);
    const pair = PAIRS.find((p) => p.role === d.role && p.cards.every((c) => d.cards.includes(c)));
    const what = ready ? changeSays(change(map, d.id, d)) : null;
    const missing = had && b.half.has(had.id) ? lacks(b, had) : [];
    // (who goes to half if one card is taken away from the sector as it stands)
    const removals = had && had.cards.length > 1 ? had.cards.map((c) => {
      const c1 = changeSays(change(map, had.id, { ...had, cards: had.cards.filter((x) => x !== c) }));
      return c1.bad ? h("p", { class: "warn" }, `Sans ${CARD_NAMES[c].short} : ${c1.bad}`) : null;
    }) : [];
    const leaving = had ? changeSays(change(map, had.id, null)) : null;
    const go = tap("bm-go", () => (save(), play(held(d.at)!)), d.stars ? "Rejouer l'arène" : PLAY[d.role]);
    const keepIt = tap("bm-keep", () => (save(), draft = null, render()), "Poser sans jouer");
    go.disabled = keepIt.disabled = !ready;
    const changed = !had || had.role !== d.role || had.own !== d.own || had.cards.join() !== d.cards.join();
    return [head, h("div", { class: "bm-body" },
      roles, ownRow(d, mine), h("h3", {}, "Ou des decks"), ages, cards,
      ready ? h("p", { class: "bm-says" }, says(d)) : h("p", { class: "warn" }, `${LACKS[GAME_OF[d.role]]}${d.cards.length ? "" : ", seul ou avec une autre carte"}.`),
      pair ? h("p", { class: "nice" }, pair.says) : null,
      d.role === "rempart" && ready && !d.stars ? h("p", { class: "hint" }, "Un Rempart compte une fois ses vagues tenues.") : null,
      missing.length ? h("p", { class: "warn" }, `À ½ : il manque ${missing.map((g) => `${g} (${who(g, ageOf(map))})`).join(", ")}`) : null,
      what?.bad ? h("p", { class: "warn" }, what.bad) : null,
      what?.good ? h("p", { class: "nice" }, what.good) : null,
      had && had.stars && changed ? h("p", { class: "hint" }, "Changer l'arène efface ses étoiles.") : null,
      ...removals,
      h("div", { class: "bm-acts" }, go, changed || !had ? keepIt : null),
      had ? tap("bm-drop", () => {
        if (!sure) return void (sure = true, render());
        map = hold(without(map, had.id)), draft = null, sure = false, render();
      }, sure ? "Confirmer l'abandon" : "Abandonner le secteur") : null,
      had && sure ? h("p", { class: "warn" }, leaving!.bad || "Personne d'autre ne passe à ½.") : null,
    )];
  }

  function render(): void {
    const scroll = page.querySelector(".bm-body")?.scrollTop ?? 0;
    const b = balance(map);
    page.replaceChildren(
      h("header", { class: "bm-top" },
        tap("sq bm-back", () => host.leave(), "←"),
        h("div", {}, h("b", {}, "La Grande Carte"), h("small", {}, `Âge ${ageOf(map)} · ${AGE_NAMES[ageOf(map) - 1]} · ${map.sectors.length} / ${slots(map)} secteurs`)),
        h("span", { class: "purse" }, `🔬 ${count(b.science)}`)),
      h("main", {}, board(b.half)),
      h("aside", { class: `bm-panel${draft ? " sheeted" : ""}${!draft && folded ? " folded" : ""}` }, ...(draft ? sheet(draft) : summary())),
    );
    const body = page.querySelector(".bm-body");
    if (body) body.scrollTop = scroll;
  }

  const key = (e: KeyboardEvent) => {
    if (game || e.key !== "Escape") return;
    draft ? shut() : host.leave();
  };
  addEventListener("keydown", key);
  render();
  return {
    seen: (on) => game?.seen(on),
    close: () => (removeEventListener("keydown", key), game?.close(), game = null, host.root.replaceChildren()),
  };
};
