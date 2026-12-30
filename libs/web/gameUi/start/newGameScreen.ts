/// <reference lib="dom" />
/** The screen of a new game: the difficulty (four cards), then the character (name, body, colours). */
import { h } from "../../dom.ts";
import type { DifficultyDef, DifficultyId, SkillDef } from "@iso-engine/game/types/life.ts";
import { ACCENT_COLORS, cleanName, type HeroLook, NAME_MAX, SUIT_COLORS } from "./heroLook.ts";
import { body, foot, head, segment, setting, sheet, switcher } from "../menus/pieces.ts";
import { button, row, stack, title } from "../kit/pieces.ts";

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
  /** Cards, one lit. */
  const cards = <T extends string>(list: { id: T; name: string; text: string }[], now: T | undefined, take: (id: T) => void) => {
    const all: HTMLElement[] = list.map((c) =>
      h("button", { type: "button", class: `ui-pick${c.id === now ? " on" : ""}`, dataset: { id: c.id }, onclick: () => {
        take(c.id);
        for (const x of all) x.classList.toggle("on", x.dataset.id === c.id);
      } }, h("b", {}, c.name), h("small", {}, c.text)));
    return h("div", { class: "cards" }, ...all);
  };

  const picture = h("img", { class: "portrait", attrs: { alt: "Ton personnage" } }) as HTMLImageElement;
  let waits = 60;
  const redraw = () => {
    const url = o.portrait(look);
    picture.hidden = !url;
    if (url) picture.src = url;
    // the people may still be loading behind the title
    else if (waits-- > 0) setTimeout(redraw, 500);
  };

  const nameBox = h("input", { type: "text", class: "ui-field", value: look.name, attrs: { maxlength: String(NAME_MAX), "aria-label": "Nom du personnage" } }) as HTMLInputElement;
  const swatches = (key: "suit" | "accent", colors: string[]) => {
    const all: HTMLElement[] = colors.map((c) =>
      h("button", { type: "button", class: `color${look[key] === c ? " on" : ""}`, style: { background: c }, dataset: { color: c }, attrs: { "aria-label": `Couleur ${c}` }, onclick: () => {
        look[key] = c;
        for (const b of all) b.classList.toggle("on", b.dataset.color === c);
        redraw();
      } }));
    return row(...all);
  };
  const bodies = segment("Corps", () => o.bodies.map((b) => ({ id: b.id, label: b.name })), () => look.species, (id) => {
    look.species = id;
    redraw();
  }, "id");

  redraw();
  let land = "", wolves = true;
  const go = button({ text: "Commencer", kind: "go", data: { do: "go" }, press: () => o.done({ difficulty, skill, calm: !wolves, land: land || undefined, look: { ...look, name: cleanName(nameBox.value) } }) });
  const picker = o.land?.((code) => (land = code, go.disabled = !code));
  return sheet("wide", head("Nouvelle partie"),
    body(
      picker ? title("La carte") : null,
      picker,
      setting("Des loups rôdent parfois la nuit près des enclos", "", switcher("Loups la nuit", wolves, (on) => (wolves = on), { set: "wolves" })),
      title("Difficulté"),
      cards(o.difficulties, difficulty, (id) => (difficulty = id)),
      o.skills?.length ? title("Compétence") : null,
      o.skills?.length ? cards(o.skills, skill, (id) => (skill = id)) : null,
      title("Ton personnage"),
      h("div", { class: "hero" }, picture, stack(
        h("label", { class: "ui-row" }, h("span", {}, "Nom"), nameBox),
        o.bodies.length > 1 ? row(h("span", {}, "Corps"), bodies.el) : null,
        row(h("span", {}, "Combinaison"), swatches("suit", SUIT_COLORS)),
        row(h("span", {}, "Détails"), swatches("accent", ACCENT_COLORS)))),
    ),
    foot(button({ text: "Retour", data: { do: "back" }, press: () => o.back() }), go));
}
