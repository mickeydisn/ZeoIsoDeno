/// <reference lib="dom" />
/** The settings of the chosen track, and those of the whole piece, at the right of the tab Musique. */
import { type Couche, JEUX, type Jeu, type Morceau } from "../../../libs/web/gameUi/sound/music/piece.ts";
import { h, pick, type Range, slider } from "./dom.ts";

export interface Edit {
  piece: Morceau;
  track: number;
  instruments: [string, string][];
  /** `mix`: only a fader moved, no need to start again. `draw`: the names on the screen changed. */
  changed(what?: { mix?: boolean; draw?: boolean }): void;
  openInstrument(name: string): void;
}

const STEPS: Range = { nom: "", min: 0, max: 1 };

export function trackPanel(e: Edit): HTMLElement[] {
  const p = e.piece, c = p.couches[e.track];
  if (!c) return [h("p", { class: "help", style: "padding:12px" }, "Touche une piste pour la régler.")];
  const set = <K extends keyof Couche>(k: K, mix = false) => (v: Couche[K]) => {
    c[k] = v;
    e.changed({ mix });
  };
  const text = (nom: string, value: string, aide: string, put: (v: string) => void) => [
    h("label", { class: "champ" }, nom, h("input", { type: "text", value, onchange: (ev: Event) => (put((ev.target as HTMLInputElement).value), e.changed()) })), h("p", { class: "help" }, aide),
  ];
  const own: Record<Jeu, HTMLElement[]> = {
    tenu: notes(), boucle: [], arpege: [...notes(), ...fine()], rare: [...notes(), ...fine()], phrase: fine(), basse: fine(), theme: fine(),
    pulse: [...text("Rythme", c.rythme ?? "X...", "En croches : X fort, x doux, point = silence.", (v) => c.rythme = v), ...slider({ ...STEPS, nom: "Remplissage" }, c.densite ?? 0.5, set("densite"))],
  };
  function notes() {
    return text("Notes", (c.notes ?? [0]).join(" "), "Marches de la gamme à partir de l'accord : 0 4 8 donne un accord très ouvert.", (v) => c.notes = v.split(/[^-\d]+/).filter(Boolean).map(Number).slice(0, 8));
  }
  function fine() {
    return [
      ...slider({ ...STEPS, nom: "Remplissage", aide: "Peu : beaucoup de silences." }, c.densite ?? 0.5, set("densite")),
      ...slider({ nom: "Longueur", min: 0.5, max: 8, pas: 0.25, unite: "temps" }, c.longueur ?? 2, set("longueur")),
      ...slider({ nom: "Motif", min: 1, max: 40, pas: 1, aide: "Un autre nombre, une autre mélodie." }, c.motif ?? 1, set("motif")),
    ];
  }
  const drop = h("button", { class: "danger", disabled: p.couches.length < 2, onclick: () => {
    p.couches.splice(e.track, 1);
    e.track = Math.min(e.track, p.couches.length - 1);
    e.changed({ draw: true });
  } }, "Enlever la piste");
  return [h("div", { class: "st-card" },
    h("h2", {}, "Piste"),
    h("label", { class: "champ" }, "Instrument", pick("Instrument", e.instruments, c.instrument, (v) => (c.instrument = v, e.changed({ draw: true })))),
    h("div", { class: "boutons" }, h("button", { onclick: () => e.openInstrument(c.instrument) }, "Modifier l'instrument"), drop),
    h("label", { class: "champ" }, "Manière", pick("Manière de jouer", Object.entries(JEUX), c.jeu, (v) => (c.jeu = v as Jeu, e.changed({ draw: true })))),
    ...own[c.jeu],
    ...slider({ nom: "Hauteur", min: -24, max: 48, pas: 1, unite: "demi-tons" }, c.hauteur, set("hauteur")),
    h("label", { class: "check" }, h("input", { type: "checkbox", checked: c.suit !== false, onchange: (ev: Event) => (c.suit = (ev.target as HTMLInputElement).checked, e.changed()) }), " Suit les accords"),
    ...slider({ nom: "Force", min: -36, max: 18, pas: 0.5, unite: "dB" }, c.gain, set("gain", true)),
    ...slider({ nom: "Gauche ↔ droite", min: -1, max: 1 }, c.pan ?? 0, set("pan", true)),
    ...slider({ ...STEPS, nom: "Dans la salle", aide: "Plus il y en a, plus l'instrument est loin." }, c.salle ?? 0, set("salle", true)),
    ...slider({ ...STEPS, nom: "Dans l'écho" }, c.echo ?? 0, set("echo", true)),
  )];
}

export function roomPanel(e: Edit): HTMLElement {
  const p = e.piece, put = (f: (v: number) => void) => (v: number) => (f(v), e.changed());
  return h("details", { class: "st-card" }, h("summary", {}, "Salle, écho et volume du morceau"),
    ...slider({ nom: "Salle", min: 1, max: 9, pas: 0.5, unite: "s" }, p.salle.duree, put((v) => p.salle.duree = v)),
    ...slider({ ...STEPS, nom: "Salle sombre" }, p.salle.sombre, put((v) => p.salle.sombre = v)),
    ...slider({ nom: "Écho tous les", min: 0.25, max: 3, pas: 0.25, unite: "temps" }, p.echo.division, put((v) => p.echo.division = v)),
    ...slider({ nom: "Écho répété", min: 0, max: 0.8 }, p.echo.retour, put((v) => p.echo.retour = v)),
    ...slider({ ...STEPS, nom: "Écho sombre" }, p.echo.sombre, put((v) => p.echo.sombre = v)),
    ...slider({ nom: "Volume", min: -24, max: 6, pas: 0.5, unite: "dB" }, p.volume, put((v) => p.volume = v)));
}
