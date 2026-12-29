/** The menus: the home panel where a dungeon and its size are chosen, and over the dungeon its name, its sizes and the start. */
import { type DungeonId, type DungeonRelief, DUNGEONS, type DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { type Boost, BOOSTS } from "@iso-engine/generator/voxelBuilding/dungeonDressing.ts";
import { type Definition, DEFINITIONS, drawnRatio, isSeen } from "@iso-game/page/definition.ts";
import { BOOST_TIME, type Level, LEVELS } from "./beasts/hero.ts";
import { FOLK } from "./beasts/catalog.ts";
import type { Fight } from "./scene.ts";
import { h } from "../../../../libs/web/dom.ts";

export interface Choice {
  id: DungeonId;
  size: DungeonSize;
  relief: DungeonRelief;
  level: Level;
}
export const SIZES: { id: DungeonSize; name: string }[] = [{ id: "small", name: "Petit" }, { id: "medium", name: "Moyen" }, { id: "large", name: "Grand" }];
export const RELIEFS: { id: DungeonRelief; name: string }[] = [{ id: "flat", name: "Plat" }, { id: "rough", name: "Accidenté" }, { id: "steep", name: "Très accidenté" }];
export const LEVEL_IDS = Object.keys(LEVELS) as Level[];
const BOOST_NAMES: Record<Exclude<Boost, "life">, string> = { speed: "Vitesse", damage: "Dégâts", armor: "Armure", lance: "Lance", staff: "Bâton", hammer: "Marteau", boomerang: "Boomerang", fan: "Couteaux", dagger: "Dague", chain: "Foudre", bomb: "Bombes", frost: "Givre" };
export const IDS = (Object.keys(DUNGEONS) as DungeonId[]).sort((a, b) => DUNGEONS[a].age - DUNGEONS[b].age);

/** What each definition is, here: no colours of pixel art. */
const SAYS: Record<Definition["id"], string> = { mini: "Très gros pixels, pour la plus petite mémoire.", extra: "Gros pixels.", light: "Pixels visibles, pour un téléphone lent.", middle: "Un bon compromis.", fine: "La plus nette, et la plus lourde." };

export interface UiActions {
  create(pick: Choice): void;
  /** The player goes before the gate: the first time, or again. */
  start(): void;
  home(): void;
  /** The button of the blow is held, or let go. */
  strike(on: boolean): void;
  /** The dungeon is drawn as fine as this from now on, and it is kept. */
  define(definition: Definition): void;
}

export class Ui {
  private homeEl = h("section", { class: "home" });
  private world = h("div", { class: "world" });
  private name = h("span", { class: "name" });
  private sub = h("span", { class: "sub" });
  private go = h("button", { type: "button", class: "main big", onclick: () => this.start() }, h("span", {}, "Démarrer"));
  /** Over the walk: the life of the player and its boosts, the bar of the boss, the blow, the end. */
  private lifeBar = h("i", {});
  private boosts = (Object.keys(BOOST_NAMES) as (keyof typeof BOOST_NAMES)[]).map((id) => ({ id, el: h("span", { class: "boost" }, BOOST_NAMES[id], h("i", {})) }));
  private hero = h("div", { class: "hero" }, h("div", { class: "boosts" }, ...this.boosts.map((b) => b.el)), h("div", { class: "life", attrs: { role: "meter", "aria-label": "Vie" } }, this.lifeBar));
  private bossName = h("span", {});
  private bossBar = h("i", {});
  private boss = h("div", { class: "boss" }, this.bossName, h("div", { class: "life" }, this.bossBar));
  private count = h("div", { class: "count" });
  private foes = h("div", { class: "foes" }, this.boss, this.count);
  /** The edges of the screen, red when the player is struck. */
  private hurt = h("div", { class: "hurt" });
  private blow = h("button", { type: "button", class: "blow", attrs: { "aria-label": "Frapper" } }, h("i", { class: "glyph sword" }));
  private endName = h("h1", {});
  private endSays = h("p", {});
  private end = h("div", { class: "centre end" }, h("div", { class: "card" }, this.endName, this.endSays, h("button", { type: "button", class: "main big", onclick: () => this.start() }, h("span", {}, "Recommencer")), h("button", { type: "button", onclick: () => this.home() }, h("span", {}, "Menu"))));
  /** Of the dungeon chosen: its boss, its weapons, what one meets there. */
  private told = h("p", { class: "told" });
  /** The configuration, in place of the home panel. */
  private configEl = h("section", { class: "home" });
  private again = h("button", { type: "button", class: "main big", onclick: () => this.start() }, h("span", {}, "Reset"));
  private busy = h("p", { class: "busy", attrs: { role: "status" } }, "Le donjon se construit…");
  private hint = h("p", { class: "busy hint" }, "Flèches, ZQSD, ou garde le doigt appuyé et tire. Espace ou touche : frapper");
  /** Where the finger was put down, and where it is. */
  readonly stick = h("div", { class: "stick" }, h("i", {}));
  private wait: ReturnType<typeof setTimeout> | undefined;

  constructor(host: HTMLElement, private act: UiActions, private pick: Choice, private definition: Definition) {
    this.world.append(
      h("button", { type: "button", class: "sq back", attrs: { "aria-label": "Accueil" }, onclick: () => this.home() }, h("i", { class: "glyph house" })),
      h("div", { class: "top" }, h("div", { class: "pill" }, this.name, this.sub)),
      this.hurt, this.foes, this.hero, this.blow, this.end,
      this.busy, this.hint, h("div", { class: "centre" }, this.go), h("div", { class: "foot" }, this.again));
    this.stick.hidden = true;
    this.homeEl.append(h("div", { class: "col" },
      h("div", { class: "brand" }, h("h1", {}, "ZeoIso"), h("p", {}, "Les donjons")),
      h("h2", {}, "Terrain"),
      this.row("Terrain", "relief", RELIEFS),
      h("h2", {}, "Taille"),
      this.row("Taille", "size", SIZES),
      h("h2", {}, "Donjon"),
      h("div", { class: "cards" }, ...IDS.map((id) =>
        h("button", { type: "button", class: "card", dataset: { id }, onclick: () => (this.pick = { ...this.pick, id }, this.draw()) },
          h("img", { src: `img/${id}.png`, alt: "" }), h("b", {}, DUNGEONS[id].name), h("small", {}, `Âge ${DUNGEONS[id].age}`)))),
      this.told,
      h("h2", {}, "Difficulté"),
      this.row("Difficulté", "level", LEVEL_IDS.map((id) => ({ id, name: LEVELS[id].name }))),
      h("div", { class: "go" }, h("button", { type: "button", class: "main big", onclick: () => this.create() }, h("span", {}, "Créer le donjon")), h("button", { type: "button", onclick: () => this.configure(true) }, h("i", { class: "glyph gear" }), h("span", {}, "Configuration")))));
    for (const [on, off] of [["pointerdown", "pointerup"], ["", "pointercancel"], ["", "pointerleave"]]) {
      if (on) this.blow.addEventListener(on, () => act.strike(true));
      this.blow.addEventListener(off, () => act.strike(false));
    }
    this.configEl.hidden = true;
    host.append(this.stick, this.world, this.homeEl, this.configEl);
    this.home();
  }

  /** A row of buttons for one part of the choice. */
  private row = (says: string, part: "size" | "relief" | "level", all: { id: string; name: string }[]) =>
    h("div", { class: "fills", attrs: { role: "group", "aria-label": says } }, ...all.map(({ id, name }) => h("button", { type: "button", dataset: { [part]: id }, onclick: () => (this.pick = { ...this.pick, [part]: id }, this.draw()) }, h("span", {}, name))));

  /** The configuration, as in demo-quarter: how fine the pictures are. */
  private configure(on: boolean): void {
    this.homeEl.hidden = on, this.configEl.hidden = !on;
    if (!on) return;
    const px = (d: Definition) => { const r = drawnRatio(d, devicePixelRatio); return `${Math.round(innerWidth * r)} × ${Math.round(innerHeight * r)}`; };
    this.configEl.replaceChildren(h("div", { class: "col" }, h("h1", {}, "Configuration"), h("h2", {}, "Définition des images"),
      h("div", { class: "levels" }, ...DEFINITIONS.toReversed().map((d) => {
        const seen = isSeen(d, devicePixelRatio), chosen = d.id === this.definition.id;
        return h("button", { type: "button", class: chosen ? "on" : "", disabled: !seen, attrs: { "aria-pressed": String(chosen) }, onclick: () => (this.definition = d, this.act.define(d), this.configure(true)) },
          h("b", {}, d.name), h("span", {}, seen ? SAYS[d.id] : "Ton écran ne montrerait pas la différence."), seen ? h("small", {}, `${px(d)} points`) : null);
      })),
      h("div", { class: "go" }, h("button", { type: "button", class: "main big", onclick: () => this.configure(false) }, h("span", {}, "Retour au menu")))));
  }

  /** The bars, the boosts and the end, as the fight is now. */
  fight({ life, boosts, boss, over, struck, weapon, left, chief }: Fight): void {
    this.lifeBar.style.width = `${life * 100}%`;
    this.hero.classList.toggle("hit", struck < 0.15);
    this.hurt.style.opacity = String(Math.max(0, 1 - struck / 0.6, life < 0.3 && !over ? 0.35 : 0));
    this.blow.style.boxShadow = weapon === "sword" ? "" : `0 0 0 4px ${BOOSTS[weapon]}`;
    this.count.textContent = !left ? "" : !chief ? `Boss vaincu ! Reste ${left} monstre${left > 1 ? "s" : ""}` : left > 1 ? `Boss et ${left - 1} monstre${left > 2 ? "s" : ""}` : "Il ne reste que le boss";
    this.hero.classList.toggle("low", life < 0.3);
    for (const { id, el } of this.boosts) {
      el.hidden = boosts[id] <= 0;
      (el.lastElementChild as HTMLElement).style.cssText = `width: ${boosts[id] / BOOST_TIME[id] * 100}%; background: ${BOOSTS[id]}`;
    }
    this.boss.hidden = !boss;
    if (boss) this.bossName.textContent = boss.name, this.bossBar.style.width = `${boss.life * 100}%`, this.boss.classList.toggle("wild", boss.wild), this.boss.classList.toggle("hit", boss.struck < 0.12);
    if (over && this.end.hidden) {
      this.endName.textContent = over === "won" ? "Victoire !" : "Tu es tombé";
      this.endSays.textContent = over === "won" ? "Le boss est vaincu et la carte est vide : le donjon est à toi." : "Le donjon t’a eu cette fois.";
      this.end.hidden = false, this.again.hidden = this.blow.hidden = true;
    }
  }

  private home(): void {
    this.homeEl.hidden = false, this.world.hidden = true;
    this.draw();
    this.act.home();
  }
  /** The dungeon chosen is made, in another way each time. */
  private create(): void {
    this.homeEl.hidden = true, this.world.hidden = false;
    this.draw();
    this.state("busy");
    this.act.create(this.pick);
  }
  private start(): void {
    this.state("walk");
    clearTimeout(this.wait);
    this.hint.hidden = false;
    this.wait = setTimeout(() => (this.hint.hidden = true), 5000);
    this.act.start();
  }

  /** `busy`: it is being made; `ready`: one may go in; `walk`: somebody is in it. */
  state(s: "busy" | "ready" | "walk", failed = ""): void {
    this.busy.hidden = s !== "busy";
    this.busy.textContent = failed || "Le donjon se construit…";
    this.hint.hidden = true;
    this.go.hidden = s !== "ready", this.again.hidden = this.hero.hidden = this.blow.hidden = s !== "walk";
    this.boss.hidden = this.end.hidden = true;
    this.foes.hidden = s !== "walk", this.hurt.style.opacity = "0";
    // the keys are for the player: none of them presses the button again
    this.go.blur(), this.again.blur();
  }

  private draw(): void {
    const { id, size, relief, level } = this.pick, { name, arms, says } = FOLK[id];
    this.told.replaceChildren(h("b", {}, name), h("span", {}, says), h("small", {}, `Armes à trouver : ${arms.map((a) => BOOST_NAMES[a]).join(" et ")}`));
    this.name.textContent = DUNGEONS[id].name;
    this.sub.textContent = `Âge ${DUNGEONS[id].age}`;
    for (const root of [this.homeEl, this.world]) {
      for (const b of root.querySelectorAll<HTMLElement>("[data-id], [data-size], [data-relief], [data-level]")) {
        const on = b.dataset.id === id || b.dataset.size === size || b.dataset.relief === relief || b.dataset.level === level;
        b.classList.toggle("on", on), b.setAttribute("aria-pressed", String(on));
      }
    }
  }
}
