/// <reference lib="dom" />
/**
 * The tab Musique: the pieces of the game (iso-config/game-sounds/morceau-*.json) as tracks and sections. It plays
 * them with the player of the game, compares with the music of before, and writes them back into the game.
 */
import { type Couche, type Gamme, GAMMES, lengthOf, type Morceau, pieceProblems } from "../../../libs/web/gameUi/sound/music/piece.ts";
import { curve, PALETTE } from "./courbe.ts";
import { byId, h, pick } from "./dom.ts";
import { GameFiles, screen, soundId } from "./jeu.ts";
import { Player } from "./lecteur.ts";
import { fitCurve } from "./points.ts";
import { type Edit, roomPanel, trackPanel } from "./piste.ts";

const NOTES = ["do", "do#", "ré", "mib", "mi", "fa", "fa#", "sol", "sol#", "la", "sib", "si"];
const MOMENTS = [["jour", "le jour"], ["nuit", "la nuit"], ["pluie", "quand il pleut"]] as const;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const game = new GameFiles(), player = new Player(game.files);
let name = "", piece: Morceau | null = null, saved = "", shown: "volume" | "filtre" = "volume", redo = 0, frame = 0;
let marks: HTMLElement[] = [];

const edit: Edit = {
  get piece() {
    return piece!;
  },
  track: 0,
  get instruments() {
    return game.instruments;
  },
  changed(what = {}) {
    if (what.draw) draw();
    else head();
    if (what.mix) return player.mix(edit.track, piece!);
    // the new notes are computed a moment after the last change, and the piece goes on from where it is
    clearTimeout(redo);
    if (player.mode === "piece" || player.mode === "waiting") redo = setTimeout(() => void play(), 450);
  },
  openInstrument(instrument) {
    player.stop();
    screen().ouvrir(soundId(instrument));
  },
};

const dirty = () => !!piece && JSON.stringify(piece) !== saved;

function open(next: string): void {
  if (dirty() && next !== name) keep();
  player.stop();
  name = next;
  const value = drafts.get(next) ?? game.files[next];
  piece = structuredClone(value) as Morceau;
  saved = JSON.stringify(game.files[next] ?? null);
  edit.track = 0;
  byId<HTMLInputElement>("mPlace").value = "0";
  draw();
}

/** Changes not written in the game stay here while the page is open. */
const drafts = new Map<string, Morceau>();
const keep = () => piece && drafts.set(name, piece);

function draw(): void {
  if (!piece) return;
  list();
  board();
  byId("mInsp").replaceChildren(...trackPanel(edit), roomPanel(edit));
}

function list(): void {
  const all = new Map<string, Morceau>([...game.pieces, ...drafts]);
  if (piece) all.set(name, piece);
  byId("mListe").replaceChildren(...MOMENTS.flatMap(([m, label]) => {
    const these = [...all].filter(([, p]) => p.moment === m).sort((a, b) => a[1].ages[0] - b[1].ages[0]);
    if (!these.length) return [];
    return [h("h3", {}, `Pour ${label}`), ...these.map(([n, p]) => h("button", { "aria-current": n === name ? "true" : null, onclick: () => open(n) }, h("span", {}, p.nom), h("small", {}, ages(p))))];
  }));
}
const ages = (p: Morceau) => (p.ages.length > 1 ? `âges ${p.ages[0]} à ${p.ages[p.ages.length - 1]}` : `âge ${p.ages[0]}`);

function head(): void {
  const badge = document.getElementById("mBadge");
  if (!badge) return;
  badge.textContent = dirty() ? "modifié" : "dans le jeu";
  badge.className = `badge ${dirty() ? "or" : "ok"}`;
  byId("mTemps").textContent = `${clock(player.position)} / ${clock(lengthOf(piece!))}`;
}

function board(): void {
  const p = piece!, number = (label: string, value: number, min: number, max: number, set: (v: number) => void, again = false) =>
    h("label", {}, label, h("input", { type: "number", value, min, max, onchange: (e: Event) => {
      set(Math.min(max, Math.max(min, Math.round(Number((e.target as HTMLInputElement).value) || min))));
      edit.changed({ draw: again });
    } }));
  const tonics = Array.from({ length: 24 }, (_, i) => [String(i + 26), `${NOTES[(i + 26) % 12]} ${Math.floor((i + 26) / 12) - 1}`] as [string, string]);
  marks = [];
  byId("mPlan").replaceChildren(
    h("div", { class: "stage-h" }, h("h2", {}, p.nom), h("span", { class: "badge", id: "mBadge" }), h("p", { class: "hint" }, p.note ?? "")),
    h("div", { class: "m-haut" },
      number("Tempo", p.tempo, 40, 140, (v) => p.tempo = v),
      h("label", {}, "Note de base", pick("Note de base", tonics, String(p.tonique), (v) => (p.tonique = +v, edit.changed()))),
      h("label", {}, "Gamme", pick("Gamme", Object.keys(GAMMES).map((g) => [g, g] as [string, string]), p.gamme, (v) => (p.gamme = v as Gamme, edit.changed()))),
      number("Sections", p.sections, 2, 24, (v) => {
        p.sections = v;
        for (const c of p.couches) c.volume = fitCurve(c.volume, v), c.filtre &&= fitCurve(c.filtre, v);
      }, true),
      number("Mesures par section", p.mesures, 1, 16, (v) => p.mesures = v),
      number("Graine", p.graine, 0, 9999, (v) => p.graine = v),
      h("button", { title: "Les mêmes réglages, d'autres petites notes", onclick: () => (p.graine = (p.graine + 1) % 10000, edit.changed({ draw: true })) }, "Autre tirage"),
      h("label", {}, "Joué", pick("Moment", MOMENTS, p.moment, (v) => (p.moment = v as Morceau["moment"], edit.changed({ draw: true })))),
      h("label", {}, "Âges", h("input", { type: "text", value: p.ages.join(" "), style: "width:110px", onchange: (e: Event) => {
        const l = (e.target as HTMLInputElement).value.split(/\D+/).filter(Boolean).map(Number).filter((a) => a > 0 && a < 11);
        if (l.length) p.ages = [...new Set(l)].sort((a, b) => a - b);
        edit.changed({ draw: true });
      } })),
      h("div", { class: "st-seg", role: "group", "aria-label": "Courbe montrée" }, ...(["volume", "filtre"] as const).map((k) => h("button", { "aria-pressed": String(shown === k), onclick: () => (shown = k, board()) }, k === "volume" ? "Volume" : "Clarté")))),
    h("div", { class: "m-grille" },
      h("div", { class: "m-rang" }, h("span", { class: "hint" }, "Accord de chaque section"), h("div", { class: "m-accords" }, ...Array.from({ length: p.sections }, (_, i) => chord(p, i)))),
      ...p.couches.map((c, i) => row(p, c, i)),
      h("div", { class: "boutons" }, h("button", { disabled: p.couches.length >= 14, onclick: add }, "Ajouter une piste")),
      h("p", { class: "help" }, "Tire les courbes avec le doigt. Volume : quand la piste entre et sort. Clarté : le filtre qui s'ouvre lentement, sombre en bas, clair en haut. Rien ne change dans le jeu avant « Mettre dans le jeu ».")));
  head();
}

function chord(p: Morceau, i: number): HTMLElement {
  const n = p.accords.length;
  return pick(`Accord de la section ${i + 1}`, Array.from({ length: 11 }, (_, k) => [String(k - 3), k < 3 ? String(k - 3) : ["I", "II", "III", "IV", "V", "VI", "VII", "I'"][k - 3]] as [string, string]), String(p.accords[i % n]), (v) => {
    p.accords = Array.from({ length: p.sections }, (_, k) => k === i ? +v : p.accords[k % n]);
    edit.changed();
  });
}

function row(p: Morceau, c: Couche, i: number): HTMLElement {
  const color = PALETTE[i % PALETTE.length], title = c.nom ?? game.instruments.find(([n]) => n === c.instrument)?.[1] ?? c.instrument;
  const points = shown === "volume" ? c.volume : c.filtre ?? c.volume.map(() => 1);
  const line = curve(`${shown === "volume" ? "Volume" : "Clarté"} de ${title}`, points, color, (last) => {
    if (shown === "filtre") c.filtre = points;
    if (last) edit.changed();
    else head();
  });
  const mark = h("i");
  line.append(mark);
  marks.push(mark);
  const choose = () => {
    edit.track = i;
    document.querySelectorAll(".m-rang.choisi").forEach((r) => r.classList.remove("choisi"));
    rang.classList.add("choisi");
    byId("mInsp").replaceChildren(...trackPanel(edit), roomPanel(edit));
  };
  const mute = h("button", { class: "bascule", "aria-pressed": String(!!c.muet), onclick: (e: Event) => {
    e.stopPropagation();
    c.muet = !c.muet;
    edit.changed({ draw: true });
  } }, "Muet");
  const rang = h("div", { class: `m-rang${i === edit.track ? " choisi" : ""}${c.muet ? " muet" : ""}`, style: `--c:${color}` },
    h("div", { class: "m-nom", tabIndex: 0, role: "button", onclick: choose, onkeydown: (e: KeyboardEvent) => e.key === "Enter" && choose() }, h("b", {}, title), mute, h("small", {}, JOUE[c.jeu])), line);
  return rang;
}
const JOUE: Record<Couche["jeu"], string> = { tenu: "accords tenus", boucle: "boucle au tempo", basse: "basse longue", phrase: "petites phrases", arpege: "notes égrenées", rare: "notes rares", pulse: "rythme écrit", theme: "thème du village" };

function add(): void {
  const p = piece!, instrument = game.instruments[0]?.[0];
  if (!instrument) return;
  p.couches.push({ instrument, jeu: "tenu", gain: -6, hauteur: 12, notes: [0], salle: 0.5, volume: fitCurve([0, 0.5, 0.6], p.sections) });
  edit.track = p.couches.length - 1;
  edit.changed({ draw: true });
}

async function play(from = 0): Promise<void> {
  const p = piece;
  if (!p) return;
  const wrong = pieceProblems(p, new Set(Object.keys(game.files)));
  if (wrong.length) return screen().dire(`Ce morceau ne peut pas jouer : ${wrong[0]}`);
  screen().arreter();
  try {
    await player.play(p, from);
  } catch (e) {
    player.stop();
    screen().dire(`Le calcul a échoué : ${(e as Error).message}`);
  }
}

player.onChange = () => {
  byId("mJouer").textContent = { none: "Écouter", waiting: "Calcul…", piece: "Arrêter", before: "Écouter" }[player.mode];
  byId("mAvant").textContent = player.mode === "before" ? "Arrêter" : "Avant";
  cancelAnimationFrame(frame);
  follow();
};

/** The line that moves over the curves. */
function follow(): void {
  if (!piece) return;
  const at = player.mode === "piece" ? Math.min(1, player.position / lengthOf(piece)) : 0;
  for (const m of marks) m.style.left = `${at * 100}%`, m.hidden = player.mode !== "piece";
  if (player.mode !== "piece") return;
  if (!byId("mPlace").matches(":active")) byId<HTMLInputElement>("mPlace").value = String(at * 1000);
  byId("mTemps").textContent = `${clock(player.position)} / ${clock(lengthOf(piece))}`;
  frame = requestAnimationFrame(follow);
}

async function save(): Promise<void> {
  try {
    const wrong = pieceProblems(piece!, new Set(Object.keys(game.files)));
    if (wrong.length) throw new Error(wrong[0]);
    await game.save(name, piece);
    saved = JSON.stringify(piece);
    drafts.delete(name);
    draw();
    screen().dire("Enregistré : le jeu jouera cette version");
  } catch (e) {
    screen().dire(`Pas enregistré : ${(e as Error).message}`);
  }
}

function copy(): void {
  let n = 2;
  while (game.files[`${name}-${n}`] || drafts.has(`${name}-${n}`)) n++;
  const twin = structuredClone(piece!), id = `${name}-${n}`;
  drafts.set(id, { ...twin, id, nom: `${twin.nom} ${n}` });
  open(id);
}

async function wav(): Promise<void> {
  const button = byId<HTMLButtonElement>("mWav"), p = structuredClone(piece!);
  button.disabled = true;
  screen().dire("Calcul du fichier, une dizaine de secondes");
  try {
    const a = h("a", { href: URL.createObjectURL(new Blob([await player.wav(p)], { type: "audio/wav" })), download: `${name}.wav` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  } catch (e) {
    screen().dire(`Pas exporté : ${(e as Error).message}`);
  }
  button.disabled = false;
}

function show(tab: string): void {
  byId("mBarre").hidden = tab !== "musique";
  if (tab !== "musique") player.stop();
  else if (!piece && game.pieces.length) open((game.pieces.find(([, p]) => p.ages.includes(3) && p.moment === "jour") ?? game.pieces[0])[0]);
}

export async function startMusic(): Promise<void> {
  addEventListener("atelier-onglet", (e) => show((e as CustomEvent<string>).detail));
  byId("mJouer").onclick = () => player.mode === "piece" || player.mode === "waiting" ? player.stop() : void play();
  byId("mAvant").onclick = () => player.mode === "before" ? player.stop() : (screen().arreter(), player.before(piece?.ages[0] ?? 3, piece?.moment === "nuit"));
  byId("mPlace").onchange = () => piece && (player.stop(), void play(+byId<HTMLInputElement>("mPlace").value / 1000 * lengthOf(piece)));
  byId("mMettre").onclick = () => void save();
  byId("mCopie").onclick = () => piece && copy();
  byId("mWav").onclick = () => piece && void wav();
  game.onInstrument = (n) => player.forget(n);
  try {
    await game.load();
    show(screen().onglet());
  } catch (e) {
    byId("mPlan").replaceChildren(h("p", { class: "hint", style: "padding:16px" }, `Les morceaux du jeu ne se lisent pas : ${(e as Error).message}`));
  }
}
