/// <reference lib="dom" />
/** The screen of a new game: the difficulty (four cards), then the character (name, body, colours). */
import { h } from "../../dom.ts";
import type { DifficultyDef, DifficultyId, SkillDef } from "@iso-engine/game/lifeTypes.ts";
import { ACCENT_COLORS, cleanName, type HeroLook, NAME_MAX, SUIT_COLORS } from "./heroLook.ts";

export interface NewGameChoice {
  difficulty: DifficultyId;
  skill?: string;
  /** No wolves at night. */
  calm?: boolean;
  look: HeroLook;
  /** The code of the land, when it was chosen. */
  land?: string;
}

export interface NewGameOptions {
  difficulties: DifficultyDef[];
  skills?: SkillDef[];
  look: HeroLook;
  /** The bodies the page can draw (id and French name). */
  bodies: { id: string; name: string }[];
  /** A picture of the character (image address), or null when the page cannot draw it. */
  portrait(look: HeroLook): string | null;
  /** The choice of the land (landPicker.ts); it says which can be played. */
  land?(chosen: (code: string) => void): HTMLElement;
  done(choice: NewGameChoice): void;
  back(): void;
}

export function newGameScreen(o: NewGameOptions): HTMLElement {
  let difficulty: DifficultyId = "normal";
  const look = { ...o.look };
  let skill = o.skills?.[0]?.id;
  const skills = (o.skills ?? []).map((s) =>
    h("button", { type: "button", class: `ng-card${s.id === skill ? " on" : ""}`, dataset: { id: s.id }, onclick: () => {
      skill = s.id;
      for (const c of skills) c.classList.toggle("on", c.dataset.id === s.id);
    } }, h("b", {}, s.name), h("span", {}, s.text)));

  const picture = h("img", { class: "ng-portrait", attrs: { alt: "Ton personnage" } }) as HTMLImageElement;
  let waits = 60;
  const redraw = () => {
    const url = o.portrait(look);
    picture.hidden = !url;
    if (url) picture.src = url;
    // the people may still be loading behind the title
    else if (waits-- > 0) setTimeout(redraw, 500);
  };
  const cards = o.difficulties.map((d) =>
    h("button", { type: "button", class: `ng-card${d.id === difficulty ? " on" : ""}`, dataset: { id: d.id }, onclick: () => {
      difficulty = d.id;
      for (const c of cards) c.classList.toggle("on", c.dataset.id === d.id);
    } }, h("b", {}, d.name), h("span", {}, d.text)));

  const nameBox = h("input", { type: "text", class: "ng-name", value: look.name, attrs: { maxlength: String(NAME_MAX), "aria-label": "Nom du personnage" } }) as HTMLInputElement;
  const swatches = (key: "suit" | "accent", colors: string[]) => {
    const all = colors.map((c) =>
      h("button", { type: "button", class: `ng-swatch${look[key] === c ? " on" : ""}`, style: { background: c }, dataset: { color: c }, attrs: { "aria-label": `Couleur ${c}` }, onclick: () => {
        look[key] = c;
        for (const b of all) b.classList.toggle("on", b.dataset.color === c);
        redraw();
      } }));
    return h("div", { class: "ng-row" }, ...all);
  };
  const bodies = o.bodies.map((b) =>
    h("button", { type: "button", class: `zm-btn small ng-body${look.species === b.id ? " on" : ""}`, dataset: { id: b.id }, onclick: () => {
      look.species = b.id;
      for (const x of bodies) x.classList.toggle("on", x.dataset.id === b.id);
      redraw();
    } }, b.name));

  redraw();
  let land = "";
  const wolves = h("input", { type: "checkbox", checked: true }) as HTMLInputElement;
  const go = h("button", { type: "button", class: "zm-btn primary ng-go", onclick: () => o.done({ difficulty, skill, calm: !wolves.checked, land: land || undefined, look: { ...look, name: cleanName(nameBox.value) } }) }, "Commencer") as HTMLButtonElement;
  const picker = o.land?.((code) => (land = code, go.disabled = !code));
  return h("section", { class: "zm-panel ng-panel" },
    h("h2", {}, "Nouvelle partie"),
    picker ? h("h3", {}, "La carte") : null,
    picker ?? null,
    h("label", { class: "ng-wolves" }, wolves, " Des loups rôdent parfois la nuit près des enclos"),
    h("h3", {}, "Difficulté"),
    h("div", { class: "ng-cards" }, ...cards),
    skills.length ? h("h3", {}, "Compétence") : null,
    skills.length ? h("div", { class: "ng-cards" }, ...skills) : null,
    h("h3", {}, "Ton personnage"),
    h("div", { class: "ng-hero" }, picture, h("div", {},
    h("label", { class: "ng-row" }, h("span", {}, "Nom"), nameBox),
    bodies.length > 1 ? h("div", { class: "ng-row" }, h("span", {}, "Corps"), ...bodies) : null,
    h("div", { class: "ng-row" }, h("span", {}, "Combinaison"), swatches("suit", SUIT_COLORS)),
    h("div", { class: "ng-row" }, h("span", {}, "Détails"), swatches("accent", ACCENT_COLORS)))),
    h("div", { class: "ng-row ng-foot" },
      h("button", { type: "button", class: "zm-btn", onclick: () => o.back() }, "Retour"),
      go));
}
