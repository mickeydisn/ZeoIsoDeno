/// <reference lib="dom" />
/** « La Fonderie », what the test ride of a track found, for the panel: marks, a drawing of its height and speed, the measures; and the one line while building. */
import { h } from "../../../../../libs/web/dom.ts";
import { DOWN, type Ride, SIDE, STRONG, UPWARD } from "./ride.ts";
import { KMH, METRES, TOP } from "./speed.ts";

const one = (n: number) => (Math.round(n * 10) / 10 || 0).toFixed(1).replace(".", ",");
const kmh = (v: number) => `${Math.round(v * KMH)} km/h`;
const said = (n: number) => n < 2 ? "faible" : n < 4 ? "moyen" : n < 6.5 ? "fort" : n <= STRONG ? "très fort" : "trop fort";

/** Height as a hill, speed as a line over it; red where it is too strong. */
function drawing(ride: Ride): HTMLElement {
  const W = 240, H = 64, { felt, long } = ride, el = h("div", { class: "fgraph" });
  const low = Math.min(...felt.map((f) => f.z)), tall = Math.max(4, Math.max(...felt.map((f) => f.z)) - low);
  const x = (at: number) => (at / (long || 1) * W).toFixed(1), hill = felt.map((f) => `L${x(f.at)} ${(H - 4 - (f.z - low) / tall * (H - 14)).toFixed(1)}`).join("");
  const line = felt.map((f, i) => `${i ? "L" : "M"}${x(f.at)} ${(H - 4 - f.v / TOP * (H - 10)).toFixed(1)}`).join("");
  const hot = felt.flatMap((f, i) => ride.hot.has(f.k) && felt[i + 1] ? [`<rect x="${x(f.at)}" y="0" width="${Math.max(0.6, (felt[i + 1].at - f.at) / long * W).toFixed(1)}" height="${H}" fill="#e2483d" opacity=".55"/>`] : []).join("");
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Hauteur et vitesse le long de la voie"><path d="M0 ${H}${hill}L${W} ${H}Z" fill="#6a5c8c"/>${hot}<path d="${line}" fill="none" stroke="#ffc94a" stroke-width="2" stroke-linejoin="round"/></svg>`;
  return el;
}
/** All that was measured. */
export function report(ride: Ride, supply: boolean): HTMLElement[] {
  const mark = (name: string, n: number, cls: string, bad = false) =>
    h("div", { class: `fmark ${bad ? "bad" : cls}` }, h("b", {}, one(n)), h("span", {}, name), h("small", {}, said(n)));
  const fact = (name: string, value: string, bad = false) => h("div", { class: bad ? "bad" : "" }, h("span", {}, name), h("b", {}, value));
  const why = ride.side > SIDE ? "Trop de force sur le côté : long virage, ou frein avant" : ride.down > DOWN ? "Trop écrasé en bas : chute moins haute, ou frein" : ride.up < UPWARD ? "Trop soulevé : moins vite sur la bosse" : ride.strength > STRONG ? "Trop fort dans l’ensemble" : "";
  const { stops } = ride;
  return [
    stops ? h("p", { class: "fwhy" }, `Le wagon ne monte pas jusqu’en haut : il arrive à ${kmh(stops.had)}, il faut ${kmh(stops.need)}. Pars de plus haut, mets un lanceur ou une chaîne`) : h("p", { class: "fgood" }, "✓ Le wagon arrive au bout"),
    h("div", { class: "fmarks" }, mark("Frisson", ride.thrill, "gold"), mark("Force", ride.strength, "", ride.strength > STRONG), mark("Nausée", ride.sick, "")),
    ...(why ? [h("p", { class: "fwhy" }, `${why} (frisson divisé par 2)`)] : []),
    ...(supply || stops || !ride.pays ? [] : [h("p", { class: "fpays" }, "Par colis arrivé ", h("b", { class: "fcoin" }, `+${ride.pays}`))]),
    drawing(ride), h("p", { class: "fkey" }, h("i", {}, "▬"), " hauteur ", h("b", {}, "▬"), " vitesse"),
    h("div", { class: "ffacts" },
      fact("Vitesse max", kmh(ride.top)), fact("Moyenne", kmh(ride.mean)),
      fact("Chute max", `${Math.round(ride.fall * METRES)} m`), fact("Chutes", String(ride.drops)),
      fact("G vers le bas", one(ride.down), ride.down > DOWN), fact("G vers le haut", one(ride.up), ride.up < UPWARD),
      fact("G de côté", one(ride.side), ride.side > SIDE), fact("En l’air", `${one(ride.air)} s`),
      fact("Têtes en bas", String(ride.over)), fact("Durée", `${Math.round(ride.seconds)} s`)),
  ];
}
/** While building: what a wagon does at the piece the cursor is on. */
export function gauge(ride: Ride, k: number): HTMLElement {
  const here = ride.felt.filter((f) => f.k === k), v = here.at(-1)?.v ?? 0, side = Math.max(0, ...here.map((f) => Math.abs(f.side))), down = here.reduce((a, f) => Math.abs(f.down - 1) > Math.abs(a - 1) ? f.down : a, 1);
  if (ride.stops && k >= ride.stops.k) return h("div", { class: "fgauge bad" }, h("b", {}, `S’arrête : ${kmh(ride.stops.had)}, il faut ${kmh(ride.stops.need)}`));
  return h("div", { class: `fgauge${ride.hot.has(k) ? " bad" : ""}` }, h("b", {}, kmh(v)), h("span", {}, `↕ ${one(down)} G`), h("span", {}, `↔ ${one(side)} G`));
}
