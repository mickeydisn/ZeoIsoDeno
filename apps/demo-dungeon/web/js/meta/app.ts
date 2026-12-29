/// <reference lib="dom" />
/**
 * The menus, as those of a game for a phone: three pages with their tabs at the bottom (play, challenges, trophies), the
 * path of each game, the album of the towns, and sheets that come from below for a place, the player and the settings. The rules are in progress.ts.
 */
import { type DungeonRelief, type DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { type Definition, DEFINITIONS, drawnRatio, isSeen } from "@iso-game/page/definition.ts";
import { h } from "../../../../../libs/web/dom.ts";
import { type Level, LEVELS } from "../beasts/hero.ts";
import { glyph, points, xpBar } from "../ending.ts";
import { picture } from "../icons.ts";
import type { Event } from "../noise.ts";
import { type GameId, GAME_IDS, GAMES, keyOf, type Place, placesOf, RELICS } from "./places.ts";
import { type TownId, TRADE_IDS, TRADES } from "../town/towns.ts";
import { postcard, rowsEl, SIGNS } from "../town/panel.ts";
import type { Album } from "./album.ts";
import { dailyOf, dayOf, levelOf, MEDAL_NAMES, MEDALS, OPENS, OUTFITS, type Outfit, type Progress, titleOf, TROPHIES, WORTH } from "./progress.ts";
import { askedOf } from "./tally.ts";

/** How a place is played; kept from a visit to the next. */
export interface Choice {
  size: DungeonSize;
  relief: DungeonRelief;
  level: Level;
  /** Of all but a dungeon. */
  time: "day" | "night";
}
export const SIZES: { id: DungeonSize; name: string }[] = [{ id: "small", name: "Petit" }, { id: "medium", name: "Moyen" }, { id: "large", name: "Grand" }];
export const RELIEFS: { id: DungeonRelief; name: string }[] = [{ id: "flat", name: "Plat" }, { id: "rough", name: "Accidenté" }, { id: "steep", name: "Très accidenté" }];
export const TIMES: { id: Choice["time"]; name: string }[] = [{ id: "day", name: "Jour" }, { id: "night", name: "Nuit" }];
export const LEVEL_IDS = Object.keys(LEVELS) as Level[];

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
  private body = h("main", { class: "page" });
  private tabs = h("nav", { class: "tabs" });
  private sheetEl = h("div", { class: "veil", hidden: true });
  private page: Page = "play";
  /** The path shown over the pages. */
  private game: GameId | null = null;
  /** Until it is pressed again, all is not lost. */
  private sure = false;

  constructor(private progress: Progress, private album: Album, private pick: Choice, private settings: Settings, private act: AppActions) {
    this.el.append(this.top, this.body, this.tabs, this.sheetEl);
    this.sheetEl.addEventListener("click", (e) => e.target === this.sheetEl && this.close());
  }

  private get day(): string {
    return dayOf(new Date());
  }
  private button = (look: string, press: () => void, ...inside: (Node | string | null)[]) => h("button", { type: "button", class: look, onclick: () => (this.act.tell("tap"), press()) }, ...inside);

  /** The menus come back: where one left them, or the path of a game. */
  show(game: GameId | null = this.game): void {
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
    this.tabs.hidden = !!game;
    const waits = progress.waiting(this.day);
    this.tabs.replaceChildren(...PAGES.map(([id, sign, name]) => {
      const b = this.button(id === this.page ? "on" : "", () => (this.page = id, this.draw(), this.body.scrollTop = 0), glyph(sign), h("span", {}, name), id === "quests" && waits ? h("em", {}, String(waits)) : null);
      b.setAttribute("aria-current", id === this.page ? "page" : "false");
      return b;
    }));
    this.body.replaceChildren(h("div", { class: "col" }, ...(game ? this.path(game) : this.page === "play" ? this.home() : this.page === "quests" ? this.quests() : this.prizes())));
  }

  /** The first page: the map of the day, the five games, and one large button that goes on. */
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

  /** The towns: a page of photographs, a column for each family, a line for each age. */
  private towns(): Node[] {
    const { progress, album } = this, all = placesOf("town"), next = progress.next("town"), open = all.filter((p) => !progress.shut(p)).length;
    return [
      h("p", { class: "goal" }, open === all.length ? `${album.size} photo${album.size > 1 ? "s" : ""} sur ${all.length}` : `${open} ville${open > 1 ? "s" : ""} sur ${all.length} à bâtir. Gagne aux autres jeux pour ouvrir la suite`),
      h("div", { class: "album" },
        ...TRADE_IDS.map((t) => h("div", { class: `family ${TRADES[t].game}` }, glyph(SIGNS[t]), h("b", {}, TRADES[t].short), h("small", {}, glyph(TRADES[t].game), GAMES[TRADES[t].game].short))),
        ...[1, 2, 3, 4, 5, 6, 7].flatMap((age) => TRADE_IDS.map((t) => {
          const p = all.find(({ id }) => id === `${t}${age}`)!, shut = progress.shut(p), had = album.of(p.id as TownId), { stars, medal } = progress.of(p.id), key = keyOf(p);
          const el = this.button(`snap ${TRADES[t].game}${shut ? " shut" : ""}${had ? " has" : ""}${p === next ? " now" : ""}`, () => {
            if (!shut) return this.open(p);
            this.refuse(el), this.toast(h("span", {}, "Gagne d’abord ", h("b", {}, key!.name), ` (${GAMES[key!.game].short})`));
          }, had ? h("img", { src: had.photo, alt: "", draggable: false }) : image(p.id), h("em", {}, String(age)), shut ? h("span", { class: "bolt" }, glyph("lock")) : null, medal ? h("i", { class: `coin tier${medal}` }, glyph("medal")) : null, shut ? null : starRow(stars));
          el.setAttribute("aria-label", `${p.name}, âge ${age}${shut ? `, fermée : gagne ${key!.name}` : ""}`);
          return el;
        }))),
    ];
  }

  /** The path of a game: its places, those that are shut with what opens them. */
  private path(game: GameId): Node[] {
    if (game === "town") return this.towns();
    const { progress } = this, all = placesOf(game), next = progress.next(game), won = progress.stars(game), wants = OPENS.slice(0, all.length).find((n) => n > won);
    return [
      h("p", { class: "goal" }, progress.all ? "Tout est débloqué" : wants === undefined ? "Tous les lieux sont ouverts" : `Encore ${wants - won} étoile${wants - won > 1 ? "s" : ""} pour ouvrir le prochain lieu`),
      h("div", { class: "cards" }, ...all.map((p) => {
        const shut = progress.shut(p), { stars, medal } = progress.of(p.id), relic = progress.kept.relics.includes(p.id);
        const el = this.button(`card${shut ? " shut" : p === next ? " now" : ""}`, () => shut ? this.refuse(el) : this.open(p),
          h("span", { class: "view" }, image(p.id), h("em", {}, String(p.rank + 1)),
            shut ? h("span", { class: "bolt" }, glyph("lock"), h("span", {}, glyph("star"), String(OPENS[p.rank]))) : null,
            medal ? h("i", { class: `coin tier${medal}` }, glyph("medal")) : null, relic ? h("i", { class: "coin gem" }, glyph("gem")) : null),
          h("b", {}, p.name), shut ? h("small", {}, `Encore ${shut} étoile${shut > 1 ? "s" : ""}`) : starRow(stars));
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
    const { progress, album } = this, { kept } = progress, medals = Object.values(kept.places).map((o) => o.medal);
    return [
      h("div", { class: "coins" }, ...[3, 2, 1].map((t) => h("div", { class: `tier${t}` }, glyph("medal"), h("b", {}, String(medals.filter((m) => m === t).length)), h("small", {}, MEDAL_NAMES[t])))),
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
    const { progress } = this, had = progress.of(place.id), daily = seed !== undefined, hard = progress.hardAt(place.id), photo = place.game === "town" && !daily ? this.album.of(place.id as TownId) : undefined;
    if (!hard && this.pick.level === "hard") this.pick = { ...this.pick, level: "normal" };
    const pick: Choice = daily ? { size: "small", relief: "rough", level: "normal", time: seed % 2 ? "day" : "night" } : this.pick;
    const set = (more: Partial<Choice>) => (this.pick = { ...this.pick, ...more }, this.act.keep(this.pick), this.open(place));
    const levels = h("div", { class: "fills", attrs: { role: "group", "aria-label": "Difficulté" } }, ...LEVEL_IDS.map((id) => {
      const shut = id === "hard" && !hard, on = id === pick.level;
      const b = this.button(`${on ? "on" : ""}${shut ? " shut" : ""}`, () => shut ? (this.refuse(b), this.toast("Gagne d’abord ici en normal")) : set({ level: id }), shut ? glyph("lock") : picture(id), h("span", {}, LEVELS[id].name), h("i", { class: `coin tier${MEDALS[id]}${had.medal >= MEDALS[id] ? "" : " none"}` }, glyph("medal")));
      b.setAttribute("aria-pressed", String(on));
      return b;
    }));
    // one press: the next one of its kind
    const turn = <T extends string>(says: string, all: { id: T; name: string }[], now: T, to: (id: T) => Partial<Choice>) => {
      const i = all.findIndex((o) => o.id === now), b = this.button("chip", () => set(to(all[(i + 1) % all.length].id)), picture(now), h("span", {}, h("small", {}, says), all[i].name));
      b.setAttribute("aria-label", `${says} : ${all[i].name}. Changer`);
      return b;
    };
    this.sheet(place.name,
      photo ? h("div", { class: "shows" }, postcard(place.name, photo, `${points(photo.score)} points`), rowsEl(photo.rows)) : h("div", { class: "cover" }, image(place.id), h("span", {}, daily ? "Carte du jour" : `Âge ${place.age}`), h("p", {}, place.says)),
      h("ul", { class: "asks" }, ...askedOf(place.game, place.rank).map((says, i) => h("li", { class: had.stars >> i & 1 ? "sure" : "" }, glyph("star"), h("span", {}, says)))),
      daily ? h("p", { class: "note" }, `Normal · ${pick.time === "day" || place.game === "dungeon" ? "de jour" : "de nuit"} · même carte pour tous`) : levels,
      daily ? null : h("div", { class: "chips" }, turn("Terrain", RELIEFS, pick.relief, (relief) => ({ relief })), turn("Taille", SIZES, pick.size, (size) => ({ size })), place.game === "dungeon" ? null : turn("Moment", TIMES, pick.time, (time) => ({ time }))),
      this.button(`main go ${place.game}`, () => this.act.play(place, pick, seed), glyph("play"), h("span", {}, "Jouer", h("small", {}, had.best[0] ? `Record à battre : ${points(had.best[0].score)}` : `Points ×${String(WORTH[pick.level]).replace(".", ",")}`))));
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
