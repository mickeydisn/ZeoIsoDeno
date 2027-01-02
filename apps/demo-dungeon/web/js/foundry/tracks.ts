/// <reference lib="dom" />
/** « La Fonderie », the card of a line that is laid: how it goes, its style and colours, what its test ride found, and the way to its pieces. */
import { h } from "../../../../../libs/web/dom.ts";
import type { Acts } from "./acts.ts";
import { COLOURS, type Look, PARTS, type Style, STYLE_NAMES } from "./looks.ts";
import { costOf } from "./money.ts";
import { cargo, demandChips, demandsFor, linePath } from "./orders.ts";
import type { Sheet } from "./panel.ts";
import { report } from "./report.ts";
import { rated } from "./ride.ts";
import { itemOf } from "./track.ts";
import type { Track } from "./types.ts";

const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
const button = (label: string, press: () => void, cls = "") => h("button", { type: "button", class: cls, onclick: press }, label);

/** `dressed`: kept and drawn again. `styled`: the player picks the style; else its game does. */
export function trackCard(acts: Acts, t: Track, at: number | undefined, dressed: () => void, styled = true): Sheet {
  const { p } = acts, links = acts.links(), line = acts.lineOf(t), supply = itemOf(p, t).startsWith("@");
  const note = h("p", { class: "fstate" });
  const live = () => {
    const l = acts.lineOf(t), says = l ? `${cargo(acts, l)} · ${l.why}` : t.stuck || "Marche";
    if (note.textContent !== says) note.textContent = says, note.className = `fstate ${l?.state ?? "ok"}`;
  };
  live();
  const set = (change: Look) => {
    const look = { ...t.look, ...change };
    for (const k of Object.keys(look) as (keyof Look)[]) if (look[k] === undefined) delete look[k];
    t.look = Object.keys(look).length ? look : undefined, dressed();
  };
  const swatch = (label: string, on: boolean, press: () => void, colour?: number) => {
    const b = button(colour === undefined ? "↺" : "", press, `fswatch${on ? " on" : ""}`);
    if (colour !== undefined) b.style.background = hex(colour);
    b.setAttribute("aria-label", label), b.setAttribute("aria-pressed", String(on));
    return b;
  };
  const colours = PARTS.flatMap(([part, word]) => [
    h("h4", {}, word),
    h("div", { class: "fswatches" }, swatch(`${word} : d’origine`, t.look?.[part] === undefined, () => set({ [part]: undefined })),
      ...COLOURS.map(([colour, called]) => swatch(`${word} : ${called}`, t.look?.[part] === colour, () => set({ [part]: colour }), colour))),
  ]);
  const styles = (Object.keys(STYLE_NAMES) as Style[]).map((style) => {
    const on = (t.look?.style ?? "classic") === style, b = button(STYLE_NAMES[style], () => set({ style: style === "classic" ? undefined : style }), on ? "on" : "");
    b.setAttribute("aria-pressed", String(on));
    return b;
  });
  return {
    live,
    head: [h("div", { class: "fhead" }, line ? linePath(acts, line, links) : h("h3", {}, "Voie"), button("✕", () => acts.shut(), "fshut"))],
    // (what the test ride found comes first: then how it looks)
    nodes: [note, h("div", { class: "fneeds" }, ...demandChips(demandsFor(acts, line))), h("h4", {}, `Essai · ${t.path.length} pièces · ${costOf(p, t.path)} or`), ...report(rated(p, t), supply), ...(styled ? [h("h4", {}, "Style"), h("div", { class: "ftabs" }, ...styles)] : []), ...colours],
    foot: [h("div", { class: "fpair" }, button("Démolir", () => acts.destroy(t), "fbig bad"), button(t.to ? "Modifier" : "Continuer", () => acts.enter(t, at), "fbig go")),
      button(at === undefined || at < 2 ? "Copier la ligne" : "Copier d’ici au bout", () => acts.copy(t, at), "fcopy")],
  };
}
