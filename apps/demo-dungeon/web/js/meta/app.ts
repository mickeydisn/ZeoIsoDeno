/// <reference lib="dom" />
/**
 * The menus, as those of a game for a phone: three pages with their tabs at the bottom (play, challenges, trophies), the
 * path of each game with the way it is played kept in sight over it (difficulty, ground, size, day or night), and sheets
 * that come from below for that way, a place, the player and the settings. The rules are in progress.ts, the badges in badges.ts.
 */
import { type Definition, DEFINITIONS, drawnRatio, isSeen } from "@iso-game/page/definition.ts";
import { h } from "../../../../../libs/web/dom.ts";
import { glyph, points, xpBar } from "../ending.ts";
import { picture } from "../icons.ts";
import type { Event } from "../noise.ts";
import { type GameId, GAME_IDS, GAMES, keyOf, type Place, PLACES, placesOf, RELICS } from "./places.ts";
import { type TownId, TOWNS, type Trade, TRADE_IDS, TRADES } from "../town/towns.ts";
import { postcard, rowsEl, SIGNS } from "../town/panel.ts";
import type { Album } from "./album.ts";
import { AXES, bitOf, countOf, EACH, type Way } from "./badges.ts";
import { dailyOf, dayOf, levelOf, OPENS, OUTFITS, type Outfit, type Progress, titleOf, TROPHIES, WORTH } from "./progress.ts";
import { askedOf } from "./tally.ts";

/** How a place is played; kept from a visit to the next. */
export interface Choice extends Way {
  /** Of all but a dungeon. */
  time: "day" | "night";
}
export const TIMES: { id: Choice["time"]; name: string }[] = [{ id: "day", name: "Jour" }, { id: "night", name: "Nuit" }];

export interface AppActions {
  /** `seed`: of the map of the day. */
  play(place: Place, pick: Choice, seed?: number): void;
  define(d: Definition): void;
  sound(on: boolean): void;
  /** All is open, or only what was won. */
  all(on: boolean): void;
  dress(o: Outfit): void;
  tell(e: Event): void;
  /** The choice, to be kept. */
  keep(pick: Choice): void;
}
export interface Settings { definition: Definition; sound: boolean }
type Page = "play" | "quests" | "prizes";
const PAGES: [Page, string, string][] = [["play", "play", "Jouer"], ["quests", "calendar", "Défis"], ["prizes", "cup", "Trophées"]];
const SAYS: Record<Definition["id"], string> = { mini: "Très gros pixels", extra: "Gros pixels", light: "Pour un téléphone lent", middle: "Bon compromis", fine: "La plus nette" };

/** The stars of a place: three, those won lit. */
const starRow = (bits: number): HTMLElement => h("span", { class: "stars", attrs: { role: "img", "aria-label": `${[0, 1, 2].filter((i) => bits >> i & 1).length} étoiles sur 3` } }, ...[0, 1, 2].map((i) => h("i", { class: `glyph star${bits >> i & 1 ? " on" : ""}` })));
const image = (id: string) => h("img", { src: `img/${id}.png`, alt: "", loading: "lazy", draggable: false });

export class App {
  readonly el = h("div", { class: "app" });
  private top = h("header", { class: "topbar" });
  /** The way one plays, over the path of a game. */
  private ways = h("div", { class: "ways", hidden: true });
  private body = h("main", { class: "page" });
  private tabs = h("nav", { class: "tabs" });
  private sheetEl = h("div", { class: "veil", hidden: true });
  private page: Page = "play";
  /** The path shown over the pages. */
  private game: GameId | null = null;
  /** The family of towns that is shown; null: that of the next one to build. */
  private trade: Trade | null = null;
  /** Until it is pressed again, all is not lost. */
  private sure = false;

  constructor(private progress: Progress, private album: Album, private pick: Choice, private settings: Settings, private act: AppActions) {
    this.el.append(this.top, this.ways, this.body, this.tabs, this.sheetEl);
    this.sheetEl.addEventListener("click", (e) => e.target === this.sheetEl && this.close());
  }

  private get day(): string {
    return dayOf(new Date());
  }
  private button = (look: string, press: () => void, ...inside: (Node | string | null)[]) => h("button", { type: "button", class: look, onclick: () => (this.act.tell("tap"), press()) }, ...inside);

  /** The menus come back: where one left them, or the path of a game. */
  show(game: GameId | null = this.game): void {
    if (game !== this.game) this.trade = null;
    this.el.hidden = false, this.game = game, this.close(), this.draw(), this.body.scrollTop = 0;
    this.body.querySelector(".now")?.scrollIntoView({ block: "center" });
  }
  hide(): void {
    this.el.hidden = true, this.close();
  }
  /** One step back; false: there is none. */
  back(): boolean {
    if (!this.sheetEl.hidden) return this.close(), true;
    if (this.game) return this.show(null), true;
    if (this.page !== "play") return this.page = "play", this.draw(), true;
    return false;
  }

  private draw(): void {
    const { progress, game } = this, { level, had, of } = levelOf(progress.kept.xp);
    if (game) this.top.replaceChildren(
      this.button("sq", () => this.show(null), glyph("arrow")),
      h("h1", {}, GAMES[game].name),
      h("span", { class: "purse" }, glyph("star"), `${progress.stars(game)} / ${placesOf(game).length * 3}`));
    else {
      const ring = h("b", { class: "level ring", style: { "--had": `${had / of * 360}deg` } }, h("span", {}, String(level)));
      this.top.replaceChildren(
        this.button("me", () => this.profile(), ring, h("span", {}, titleOf(level), h("small", {}, `${had} / ${of} XP`))),
        h("span", { class: "purse" }, glyph("star"), String(progress.stars())),
        this.button("sq", () => this.config(), glyph("gear")));
    }
    for (const b of this.top.querySelectorAll(".sq")) b.setAttribute("aria-label", game ? "Retour" : "Réglages");
    this.el.dataset.game = game ?? "";
    this.tabs.hidden = !!game, this.ways.hidden = !game;
    if (game) this.ways.replaceChildren(...this.chips(game));
    const waits = progress.waiting(this.day);
    this.tabs.replaceChildren(...PAGES.map(([id, sign, name]) => {
      const b = this.button(id === this.page ? "on" : "", () => (this.page = id, this.draw(), this.body.scrollTop = 0), glyph(sign), h("span", {}, name), id === "quests" && waits ? h("em", {}, String(waits)) : null);
      b.setAttribute("aria-current", id === this.page ? "page" : "false");
      return b;
    }));
    this.body.replaceChildren(h("div", { class: "col" }, ...(game ? this.path(game) : this.page === "play" ? this.home() : this.page === "quests" ? this.quests() : this.prizes())));
  }

  /** The first page: the map of the day, the six games, and one large button that goes on. */
  private home(): Node[] {
    const { progress } = this, going = progress.going, next = progress.next(going), square = (id: GameId) => {
      const won = progress.stars(id), all = placesOf(id).length * 3;
      return this.button(`game ${id}`, () => this.show(id),
        h("i", { class: "sign" }, glyph(id)), h("b", {}, GAMES[id].name), h("small", {}, GAMES[id].says),
        h("span", { class: "share" }, h("i", { class: "meter" }, h("i", { style: { width: `${won / all * 100}%` } })), glyph("star"), `${won}/${all}`));
    };
    return [
      this.today(),
      h("div", { class: "games" }, ...GAME_IDS.map(square)),
      this.button(`main go ${going}`, () => this.open(next), glyph("play"), h("span", {}, progress.kept.last ? "Continuer" : "Jouer", h("small", {}, `${GAMES[going].short} · ${next.name}`))),
    ];
  }

  /** The map of the day, in one line one can press. */
  private today(): HTMLElement {
    const { day, progress } = this, { place, seed } = dailyOf(day), won = progress.won(day);
    return this.button(`today ${place.game}${won ? " won" : ""}`, () => this.open(place, seed), image(place.id), h("span", {}, h("em", {}, won ? "Carte du jour gagnée" : "Carte du jour"), h("b", {}, place.name), h("small", {}, won ? "Bats ton record !" : `${GAMES[place.game].short} · +150 XP`)), glyph(won ? "check" : "play"));
  }

  // ---- the way one plays
  /** The choice as it holds in a game: the highest difficulty may still be shut there. */
  private of = (game: GameId): Choice => this.pick.level === "hard" && !this.progress.hardAt(game) ? { ...this.pick, level: "normal" } : this.pick;
  /** Whether one chooses between day and night there: a dungeon has none, a feast is by night. */
  private timed = (game: GameId): boolean => game !== "dungeon" && game !== "feast";
  /** Another choice: kept, and all that shows it drawn again where it was. */
  private set(more: Partial<Choice>, then: () => void): void {
    this.pick = { ...this.pick, ...more }, this.act.keep(this.pick);
    const at = this.body.scrollTop, low = this.sheetEl.firstElementChild?.scrollTop ?? 0;
    this.draw(), this.body.scrollTop = at, then();
    if (this.sheetEl.firstElementChild) this.sheetEl.firstElementChild.scrollTop = low;
  }
  /** What is chosen, always in sight over the places. */
  private chips(game: GameId): Node[] {
    const now = this.of(game), chip = (says: string, id: string, name: string, press: () => void) => {
      const b = this.button("chip", press, picture(id), h("span", {}, h("small", {}, says), name));
      b.setAttribute("aria-label", `${says} : ${name}. Changer`);
      return b;
    };
    return [
      ...AXES.map((a) => { const o = a.all.find((o) => o.id === now[a.id])!; return chip(a.name, o.id, o.name, () => this.choose(game)); }),
      ...(this.timed(game) ? [chip("Moment", now.time, TIMES.find((t) => t.id === now.time)!.name, () => this.set({ time: now.time === "day" ? "night" : "day" }, () => {}))] : []),
    ];
  }
  /** Three by three: the choices of each kind, one press each. Of a place: which badges it has; of a game: how many of its places have each. */
  private board(game: GameId, place: Place | null, then: () => void): HTMLElement {
    const now = this.of(game), all = placesOf(game), { progress } = this;
    return h("div", { class: "board" }, ...AXES.map((axis, a) => h("div", { class: "line", attrs: { role: "group", "aria-label": axis.name } }, h("small", {}, glyph(axis.glyph), axis.name),
      ...axis.all.map((o, i) => {
        const bit = bitOf(a, i), n = place ? 0 : all.filter((p) => progress.badgesAt(p.id) & bit).length, has = place ? !!(progress.badgesAt(place.id) & bit) : n === all.length, on = now[axis.id] === o.id, shut = o.id === "hard" && !progress.hardAt(game);
        const b = this.button(`tile tint${i + 1}${on ? " on" : ""}${has ? " has" : ""}${shut ? " shut" : ""}`, () => shut ? (this.refuse(b), this.toast("Gagne d’abord un lieu en normal")) : this.set({ [axis.id]: o.id }, then),
          shut ? glyph("lock") : picture(o.id), h("span", {}, o.name), place ? h("em", {}, has ? glyph("check") : null) : h("em", { class: "much" }, `${n}/${all.length}`));
        b.setAttribute("aria-pressed", String(on)), b.setAttribute("aria-label", `${axis.name} : ${o.name}, ${place ? has ? "badge gagné" : "badge à gagner" : `${n} badges sur ${all.length}`}`);
        return b;
      }))));
  }
  private choose(game: GameId): void {
    this.sheet("Ta façon de jouer",
      h("p", {}, "Chaque victoire donne les trois badges de ton choix. Un badge par lieu et par façon de jouer."),
      this.board(game, null, () => this.choose(game)),
      this.button("main", () => this.close(), glyph("check"), h("span", {}, "C’est bon")));
  }
  /** On a card: the nine badges, three by three; the three one would win now are ringed. */
  private marks(p: Place): HTMLElement {
    const bits = this.progress.badgesAt(p.id), now = this.of(p.game);
    return h("span", { class: "marks", attrs: { role: "img", "aria-label": `${countOf(bits)} badges sur ${EACH}` } }, ...AXES.map((axis, a) =>
      h("span", {}, glyph(axis.glyph), ...axis.all.map((o, i) => h("i", { class: `tint${i + 1}${bits & bitOf(a, i) ? " has" : ""}${now[axis.id] === o.id ? " on" : ""}` })))));
  }

  /** The families of towns: one shown at a time, its seven ages as the places of any game. */
  private families(): HTMLElement {
    const { progress } = this, now = this.trade ??= TOWNS[progress.next("town").id as TownId].trade;
    return h("div", { class: "families", attrs: { role: "tablist" } }, ...TRADE_IDS.map((t) => {
      const all = placesOf("town").filter((p) => TOWNS[p.id as TownId].trade === t), b = this.button(`${TRADES[t].game}${t === now ? " on" : ""}`, () => (this.trade = t, this.draw(), this.body.scrollTop = 0), glyph(SIGNS[t]), h("span", {}, TRADES[t].short), h("small", {}, `${all.filter((p) => progress.of(p.id).medal).length}/${all.length}`));
      b.setAttribute("role", "tab"), b.setAttribute("aria-selected", String(t === now));
      return b;
    }));
  }

  /** The path of a game: its places, those that are shut with what opens them. */
  private path(game: GameId): Node[] {
    const { progress, album } = this, town = game === "town", families = town ? this.families() : null;
    const all = placesOf(game).filter((p) => !town || TOWNS[p.id as TownId].trade === this.trade), next = progress.next(game), won = progress.stars(game), wants = OPENS.slice(0, all.length).find((n) => n > won);
    const opens = town ? `Une étoile en ${GAMES[TRADES[this.trade!].game].short.toLowerCase()} ouvre la ville du même âge` : wants === undefined ? "Tous les lieux sont ouverts" : `Encore ${wants - won} étoile${wants - won > 1 ? "s" : ""} pour ouvrir le prochain lieu`;
    return [
      ...(families ? [families] : []),
      h("p", { class: "goal" }, progress.all ? "Tout est débloqué" : opens, h("b", {}, `${progress.badges(game)} badges sur ${placesOf(game).length * EACH}`)),
      h("div", { class: "cards" }, ...all.map((p) => {
        const shut = progress.shut(p), { stars } = progress.of(p.id), key = keyOf(p), photo = town ? album.of(p.id as TownId)?.photo : undefined, full = countOf(progress.badgesAt(p.id)) === EACH;
        const el = this.button(`card${shut ? " shut" : p === next ? " now" : ""}${full ? " full" : ""}`, () => shut ? (this.refuse(el), town && this.toast(h("span", {}, "Gagne d’abord ", h("b", {}, key!.name)))) : this.open(p),
          h("span", { class: "view" }, photo ? h("img", { src: photo, alt: "", draggable: false }) : image(p.id), h("em", {}, String(town ? p.age : p.rank + 1)),
            shut ? h("span", { class: "bolt" }, glyph("lock"), town ? null : h("span", {}, glyph("star"), String(OPENS[p.rank]))) : null,
            progress.kept.relics.includes(p.id) ? h("i", { class: "coin gem" }, glyph("gem")) : null, photo ? h("i", { class: "coin photo" }, glyph("screen")) : null),
          h("b", {}, p.name), shut ? h("small", {}, town ? `Gagne « ${key!.name} »` : `Encore ${shut} étoile${shut > 1 ? "s" : ""}`) : starRow(stars), shut ? null : this.marks(p));
        return el;
      })),
    ];
  }
  /** It is shut: it shakes its head. */
  private refuse(el: HTMLElement): void {
    el.classList.remove("no"), void el.offsetWidth, el.classList.add("no"), this.act.tell("empty");
  }

  /** The challenges of the day. */
  private quests(): Node[] {
    const { day, progress } = this, list = progress.quests(day), row = progress.row(day);
    return [
      h("div", { class: "streak" }, glyph("flame"), h("b", {}, String(row)), h("span", {}, row > 1 ? "jours d’affilée" : row ? "jour joué" : "Joue aujourd’hui", h("small", {}, progress.kept.played ? "C’est bon pour aujourd’hui" : "Une partie suffit"))),
      h("h2", {}, "Défis du jour"),
      ...list.map((q) => {
        const done = q.had >= q.n;
        return h("div", { class: `quest${q.taken ? " taken" : done ? " done" : ""}` },
          h("div", {}, h("b", {}, q.says), h("div", { class: "meter" }, h("i", { style: { width: `${q.had / q.n * 100}%` } })), h("small", {}, `${q.had} / ${q.n}`)),
          q.taken ? glyph("check") : done ? this.button("main", () => {
            const got = progress.take(q);
            if (!got) return;
            this.act.tell("prize"), this.draw();
            this.toast(xpBar(got.from, got.to, this.act.tell, 0.2), `+${q.xp} XP`);
          }, h("span", {}, `+${q.xp}`)) : h("span", { class: "worth" }, `+${q.xp}`, h("small", {}, "XP")));
      }),
      h("h2", {}, "La même carte pour tout le monde"), this.today(),
      h("p", { class: "note" }, "Elle change chaque jour, et reste ouverte même si le lieu est fermé."),
    ];
  }

  /** What was won: medals, trophies, relics. */
  private prizes(): Node[] {
    const { progress, album } = this, { kept } = progress;
    return [
      h("h2", {}, `Badges ${progress.badges()} / ${PLACES.length * EACH}`),
      h("div", { class: "board" }, ...AXES.map((axis, a) => h("div", { class: "line" }, h("small", {}, glyph(axis.glyph), axis.name), ...axis.all.map((o, i) => h("div", { class: `tile has tint${i + 1}` }, picture(o.id), h("span", {}, o.name), h("em", { class: "much" }, `${PLACES.filter((p) => progress.badgesAt(p.id) & bitOf(a, i)).length}/${PLACES.length}`)))))),
      h("h2", {}, "Trophées"),
      h("div", { class: "trophies" }, ...TROPHIES.map((t) => {
        const tier = kept.trophies[t.id] ?? 0, now = t.now(progress), goal = t.tiers[Math.min(2, tier)];
        return h("div", { class: `trophy tier${tier}` }, h("i", { class: "badge" }, glyph(t.glyph)), h("div", {}, h("b", {}, t.name), h("small", {}, tier > 2 ? "Terminé" : t.says(goal)), h("div", { class: "meter" }, h("i", { style: { width: `${Math.min(1, now / goal) * 100}%` } }))), h("small", { class: "much" }, tier > 2 ? "" : `${Math.min(now, goal)}/${goal}`));
      })),
      h("h2", {}, `Album ${album.size} / ${placesOf("town").length}`),
      album.size ? h("div", { class: "photos" }, ...placesOf("town").flatMap((p) => { const had = album.of(p.id as TownId); return had ? [this.button("", () => this.open(p), postcard(p.name, had, `Âge ${p.age}`))] : []; })) : h("p", { class: "note" }, "Réussis une ville : sa photo se range ici."),
      h("h2", {}, `Reliques ${kept.relics.length} / ${RELICS.length}`),
      h("p", { class: "note" }, "Une par lieu, bien cachée. En jeu, la gemme se remplit quand tu approches."),
      h("div", { class: "relics" }, ...RELICS.map((p) => {
        const has = kept.relics.includes(p.id);
        return h("div", { class: `${p.game}${has ? " has" : ""}`, title: has ? p.name : "À trouver", attrs: { role: "img", "aria-label": has ? `Relique de ${p.name}` : "Relique à trouver" } }, glyph("gem"));
      })),
    ];
  }

  // ---- the sheets
  private sheet(title: string, ...inside: (Node | null)[]): void {
    const shut = this.button("sq", () => this.close(), glyph("close")), fresh = this.sheetEl.hidden;
    shut.setAttribute("aria-label", "Fermer");
    this.sheetEl.replaceChildren(h("section", { class: `sheet${fresh ? " rises" : ""}`, attrs: { role: "dialog", "aria-label": title } }, h("div", { class: "head" }, h("h1", {}, title), shut), ...inside));
    this.sheetEl.hidden = false;
  }
  private close(): void {
    this.sheetEl.hidden = true, this.sure = false, this.sheetEl.replaceChildren();
  }
  private toast(...inside: (Node | string)[]): void {
    const el = h("div", { class: "toast", attrs: { role: "status" } }, ...inside);
    this.el.append(el), setTimeout(() => el.remove(), 2600);
  }

  /** A place, before it is played. `seed`: it is the map of the day, the same for all. */
  open(place: Place, seed?: number): void {
    const { progress } = this, { game } = place, had = progress.of(place.id), daily = seed !== undefined, photo = game === "town" && !daily ? this.album.of(place.id as TownId) : undefined;
    const pick: Choice = daily ? { size: "small", relief: "rough", level: "normal", time: seed % 2 ? "day" : "night" } : this.of(game);
    this.sheet(place.name,
      photo ? h("div", { class: "shows" }, postcard(place.name, photo, `${points(photo.score)} points`), rowsEl(photo.rows)) : h("div", { class: "cover" }, image(place.id), h("span", {}, daily ? "Carte du jour" : `Âge ${place.age}`), h("p", {}, place.says)),
      h("ul", { class: "asks" }, ...askedOf(game, place.rank).map((says, i) => h("li", { class: had.stars >> i & 1 ? "sure" : "" }, glyph("star"), h("span", {}, says)))),
      daily ? h("p", { class: "note" }, `Normal · accidenté · petit · ${game === "feast" || this.timed(game) && pick.time === "night" ? "de nuit" : "de jour"} · même carte pour tous`) : this.board(game, place, () => this.open(place)),
      this.button(`main go ${game}`, () => this.act.play(place, pick, seed), glyph("play"), h("span", {}, "Jouer", h("small", {}, had.best[0] ? `Record à battre : ${points(had.best[0].score)}` : `Points ×${String(WORTH[pick.level]).replace(".", ",")}`))));
  }

  /** The player: its level and its clothes. */
  private profile(): void {
    const { progress } = this, { xp } = progress.kept, { level } = levelOf(xp), mine = progress.outfits(), worn = progress.outfit;
    this.sheet(titleOf(level),
      xpBar(xp, xp),
      h("div", { class: "coins" }, ...([["cup", progress.count("wins"), "Victoires"], ["star", progress.stars(), "Étoiles"], ["gem", progress.kept.relics.length, "Reliques"]] as const).map(([sign, n, says]) => h("div", {}, glyph(sign), h("b", {}, String(n)), h("small", {}, says)))),
      h("h2", {}, "Tenues"),
      h("div", { class: "outfits" }, ...OUTFITS.map((o) => {
        const has = mine.includes(o), b = this.button(`${o === worn ? "on" : ""}${has ? "" : " shut"}`, () => has ? (progress.wear(o.id), this.act.dress(o), this.profile()) : this.refuse(b), h("i", { style: { background: o.top ?? "#7d7a5c", "border-bottom-color": o.legs ?? "#3d5a80" } }, has ? null : glyph("lock")), h("span", {}, o.name), has ? null : h("small", {}, `Niveau ${o.from}`));
        return b;
      })));
  }

  private config(): void {
    const { settings, progress } = this, toggle = (sign: string, name: string, says: string, on: boolean, set: (on: boolean) => void) => {
      const b = this.button(`switch${on ? " on" : ""}`, () => (set(!on), this.draw(), this.config()), glyph(sign), h("span", {}, name, h("small", {}, says)), h("i", {}));
      b.setAttribute("role", "switch"), b.setAttribute("aria-checked", String(on));
      return b;
    };
    const { definition } = settings, r = drawnRatio(definition, devicePixelRatio);
    this.sheet("Réglages",
      toggle(settings.sound ? "sound" : "mute", "Sons et vibrations", "Dans les jeux et les menus", settings.sound, (on) => (settings.sound = on, this.act.sound(on))),
      toggle("lock", "Tout débloquer", "Ouvre tous les lieux, le difficile et les tenues. Ta progression ne change pas", progress.all, (on) => (progress.all = on, this.act.all(on))),
      h("h2", {}, "Qualité de l’image"),
      h("div", { class: "fills fine" }, ...DEFINITIONS.toReversed().map((d) => {
        const b = this.button(d.id === definition.id ? "on" : "", () => (settings.definition = d, this.act.define(d), this.config()), h("span", {}, d.name));
        b.disabled = !isSeen(d, devicePixelRatio), b.setAttribute("aria-pressed", String(d.id === definition.id));
        return b;
      })),
      h("p", { class: "note" }, `${SAYS[definition.id]} · ${Math.round(innerWidth * r)} × ${Math.round(innerHeight * r)} points`),
      this.button(`danger${this.sure ? " sure" : ""}`, () => {
        if (!this.sure) return this.sure = true, this.config();
        progress.clear(), this.album.clear(), this.act.dress(progress.outfit), this.close(), this.draw(), this.toast("Progression effacée");
      }, glyph("trash"), h("span", {}, this.sure ? "Tout effacer, pour de bon ?" : "Effacer ma progression")));
  }
}
