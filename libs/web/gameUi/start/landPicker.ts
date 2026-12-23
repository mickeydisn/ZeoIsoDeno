/// <reference lib="dom" />
/** The land of a new game: its small map, its sort, another one, and its code to share or to type. */
import { h } from "../../dom.ts";
import { traitsOf } from "@iso-engine/generator/map/traits.ts";
import { LAND_TYPES, type LandType, incomplete, readCode, rich } from "@iso-engine/generator/map/lands.ts";

export interface LandPicture {
  code: string;
  /** A typed code whose land lacks something near the start. */
  rough?: boolean;
  /** The small map (image address). */
  picture: string;
}

export type LandWanted = { type: LandType | "?" } | { code: string };

export interface LandPickerOptions {
  draw(wanted: LandWanted): Promise<LandPicture>;
  taken(code: string): boolean;
  /** The land shown can be played ("" while drawing, or when a game is already there). */
  chosen(code: string): void;
}

export function landPicker(o: LandPickerOptions): HTMLElement {
  let type: LandType | "?" = "?";
  let asked = 0;
  const map = h("img", { class: "ng-map", attrs: { alt: "La carte", width: "256", height: "256" } }) as HTMLImageElement;
  const note = h("p", { class: "ng-note", attrs: { role: "status" } });
  const code = h("input", { type: "text", class: "ng-name ng-code", attrs: { maxlength: "12", "aria-label": "Code de la carte" } }) as HTMLInputElement;

  async function show(wanted: LandWanted): Promise<void> {
    const mine = ++asked;
    o.chosen("");
    note.textContent = "Je dessine la carte…";
    const land = await o.draw(wanted);
    if (mine !== asked) return; // another one was asked meanwhile
    map.src = land.picture;
    code.value = land.code;
    const taken = o.taken(land.code);
    const sort = LAND_TYPES.find((t) => t.id === land.code[0]);
    const has = rich(land.code) ? `${sort?.name} : ${traitsOf(land.code).map((t) => t.name.toLowerCase()).join(", ")}.` : "";
    note.textContent = taken ? "Tu as déjà une partie sur cette carte." : land.rough ? "Cette carte est rude. Autre carte ?" : has;
    o.chosen(taken ? "" : land.code);
  }

  const sorts = [...LAND_TYPES, { id: "?" as const, name: "Surprise" }].map((t) =>
    h("button", { type: "button", class: `zm-btn small ng-sort${t.id === type ? " on" : ""}`, dataset: { id: t.id }, onclick: () => {
      type = t.id;
      for (const b of sorts) b.classList.toggle("on", b.dataset.id === t.id);
      void show({ type });
    } }, t.name));
  code.addEventListener("change", () => {
    const typed = readCode(code.value);
    // a short code is taken only for a game already there (the codes of the older saves)
    const short = incomplete(code.value) && !(typed && o.taken(typed));
    if (typed && !short) return void show({ code: typed });
    note.textContent = short ? "Code incomplet : il faut 7 lettres après la première." : "Ce code n'existe pas.";
    o.chosen("");
  });
  void show({ type });

  return h("div", { class: "ng-hero ng-land" }, map, h("div", {},
    h("div", { class: "ng-row" }, ...sorts),
    h("div", { class: "ng-row" }, h("button", { type: "button", class: "zm-btn small ng-other", onclick: () => void show({ type }) }, "Autre carte")),
    h("label", { class: "ng-row" }, h("span", {}, "Code"), code),
    note));
}
