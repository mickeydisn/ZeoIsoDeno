/// <reference lib="dom" />
/** The land of a new game: its small map, its sort, another one, and its code to share or to type. */
import { h } from "../../dom.ts";
import { traitsOf } from "@iso-engine/generator/map/lands/traits.ts";
import { LAND_TYPES, type LandType, incomplete, readCode, rich } from "@iso-engine/generator/map/lands/lands.ts";
import { segment } from "../menus/pieces.ts";
import { button, row, stack } from "../kit/pieces.ts";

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
  const map = h("img", { class: "map", attrs: { alt: "La carte", width: "256", height: "256" } }) as HTMLImageElement;
  const note = h("p", { class: "dim", attrs: { role: "status" } });
  const code = h("input", { type: "text", class: "ui-field code", attrs: { maxlength: "12", "aria-label": "Code de la carte" } }) as HTMLInputElement;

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

  const sorts = segment<LandType | "?">("Sorte de carte", () => [...LAND_TYPES.map((t) => ({ id: t.id, label: t.name })), { id: "?", label: "Surprise" }], () => type, (id) => {
    type = id;
    void show({ type });
  }, "id");
  code.addEventListener("change", () => {
    const typed = readCode(code.value);
    // a short code is taken only for a game already there (the codes of the older saves)
    const short = incomplete(code.value) && !(typed && o.taken(typed));
    if (typed && !short) return void show({ code: typed });
    note.textContent = short ? "Code incomplet : il faut 7 lettres après la première." : "Ce code n'existe pas.";
    o.chosen("");
  });
  void show({ type });

  return h("div", { class: "hero" }, map, stack(
    sorts.el,
    row(button({ text: "Autre carte", mini: true, data: { do: "other" }, press: () => void show({ type }) })),
    h("label", { class: "ui-row" }, h("span", {}, "Code"), code),
    note));
}
