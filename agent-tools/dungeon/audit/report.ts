/**
 * The page of the audit of the dungeon games, in French: alerts, mechanics, links, game loops, effects, panels.
 * Command: imported by run.ts. Output: agent-tools/notebook/dungeons/audit.html (through notebook/page.ts).
 */
import { aiFrame, esc, markdown, publish, table, tiles } from "../../notebook/page.ts";
import type { State } from "./changed.ts";
import { AGELESS, type Alert, BOOK, type BookId, gamesOf, KINDS, type Line, LINES, type Links, nameOf } from "./mechanics.ts";
import type { Loop } from "./loops.ts";
import type { Scene, Shot } from "./scenes.ts";
import { type Case, type Centre, type Found, STAYS, VIEWS, ZONE } from "./centre.ts";

export interface PanelShot {
  pictures: { file: string; label: string }[];
  failed?: string;
  errors: string[];
  cut: string[];
}
export interface Data {
  links: Links;
  loops: Loop[];
  scenes: Scene[];
  shots: Record<string, Shot>;
  panels: { id: string; game: string; name: string; use: string }[];
  panelShots: Record<string, PanelShot>;
  panelAlerts: { kind: string; where: string; text: string }[];
  state: State;
  /** What the last run did again, and why. */
  redone: Record<string, string>;
  /** The AI's words: sections « ## id » of notes.md. */
  notes: string;
  centre: Record<string, Centre>;
  cases: Case[];
  /** What is drawn in the scene itself over the middle, told from the code. */
  drawn: { games: string[]; what: string; where: string }[];
  /** The sources of the games (path from web/, text): where an element is made. */
  code: [string, string][];
}

const CSS = `<style>
.strip{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}.strip a{display:block;font-size:12px;color:var(--gris);text-decoration:none}.strip img{display:block;width:100%}
.side-by{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:12px}@media(max-width:500px){.side-by{grid-template-columns:1fr}}
.shots{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start}.shots a{font-size:12px;color:var(--gris)}.shots img{display:block;max-height:220px;width:auto}
.new{color:#c2410c;font-weight:600}
</style>`;

const NAMES: Record<string, string> = { dungeon: "Donjon", mission: "Mission", fire: "Incendie", feast: "Fête", haul: "Livraison", city: "Les Mauvais Coups", arena: "Mes arènes", grand: "La Grande Arène", horde: "Sept âges, une nuit", metro: "Dernier métro", foundry: "La Fonderie", bigmap: "La Grande Carte", rempart: "Le Rempart", foyers: "Les Foyers", menu: "Menus et pages" };
const day = (at?: number) => at ? new Date(at).toLocaleDateString("fr-FR") : "–";

function noteOf(notes: string, id: string): string {
  const part = notes.split(/^## /m).find((p) => p.split("\n")[0].trim() === id);
  return part ? aiFrame(markdown(part.slice(part.indexOf("\n") + 1))) : "";
}

const grouped = (alerts: Alert[]) => [...Map.groupBy(alerts, (a) => a.kind)].map(([kind, list]) =>
  `<details><summary>${esc(kind)} : ${list.length}</summary>${table(["Où", "Détail"], list.map((a) => [a.where, a.text]))}</details>`).join("");

function mechanics(): string {
  return BOOK.map((g) => {
    const mine = LINES.filter((l) => l.uses.some((u) => u.game === g));
    const rows = mine.flatMap((l) => l.uses.filter((u) => u.game === g).map((u) => ({ l, u }))).sort((a, b) => (a.u.place.age ?? 0) - (b.u.place.age ?? 0) || a.u.place.name.localeCompare(b.u.place.name, "fr"));
    return `<details><summary><b>${esc(nameOf(g))}</b> : ${mine.length} mécaniques</summary>${table(["Âge", "Lieu", "Sorte", "Nom", "Ce qu’elle fait"], rows.map(({ l, u }) => [u.place.age ?? "–", u.place.name, KINDS[l.kind].name, u.as ?? l.name, u.says]))}</details>`;
  }).join("");
}

function linked(d: Data): string {
  const { games, matrix, shared, places } = d.links;
  return `<h3>Combien chaque jeu partage avec les autres</h3>${table(["", ...games.map((g) => g.id in AGELESS ? AGELESS[g.id as keyof typeof AGELESS].short : g.name)], games.map((g, i) => [g.name, ...matrix[i].map((n, j) => i === j ? `(${n})` : n || "")]))}<p><small>Entre parenthèses : toutes les mécaniques du jeu.</small></p>
<h3>Partagées par plusieurs jeux</h3>${table(["Mécanique", "Sorte", "Jeux"], shared.map((l) => [l.name, KINDS[l.kind].name, gamesOf(l).map(nameOf).join(", ")]))}
<h3>Des bâtiments aux autres jeux (items/links.ts)</h3><p><small>Chaque bâtiment d’un deck porte une chose ; elle ouvre un bonus dans les jeux joués en arène. « Même chose » : même nom et même image ; « base » : toujours là, sans bâtiment.</small></p>
${table(["Jeu", "Bonus", "Sorte", "Choses qui l’ouvrent", "Bâtiments qui en portent"], d.links.carries.opens.map((o) => [o.game, o.bonus, o.base ? "base" : o.same ? "même chose" : "variante", o.of.join(", ") || "–", o.base ? "–" : o.buildings]))}
<details><summary>Les decks : ${d.links.carries.decks.length}</summary>${table(["Deck", "Bâtiments", "Choses différentes", "Dont qui ouvrent ailleurs par leur nom"], d.links.carries.decks.map((k) => [k.name, k.buildings, k.things, k.named]))}</details>
<h3>Ce qui n’est qu’à un jeu ou à un âge</h3>${table(["Jeu", "Mécaniques", "Dont à lui seul"], games.map((g) => [g.name, g.lines, g.own]))}
${BOOK.filter((g) => !(g in AGELESS)).map((g) => `<details><summary>${esc(nameOf(g))}, lieu par lieu</summary>${table(["Âge", "Lieu", "Mécaniques", "Propres à ce lieu"], places.filter((p) => p.game === g).map((p) => [p.age ?? "–", p.name, p.lines, p.own.join(", ") || "rien"]))}</details>`).join("")}`;
}

function loops(d: Data): string {
  return d.loops.map((l) => `<h3 id="jeu-${l.game}">${esc(l.name)}</h3>
${noteOf(d.notes, l.game)}
<details><summary>Constantes lues dans le code (${l.constants.length})</summary>${table(["Quoi", "Valeur", "Fichier"], l.constants.map((c) => [c.label, c.value, c.source]))}</details>
${l.measured.length ? `<p><b>Mesuré (sans écran, par un automate, pas par une personne)</b></p>${table(["Quoi", "Valeur", "Comment"], l.measured.map((m) => [m.label, m.value, m.how]))}` : `<p><small>Rien de mesuré.</small></p>`}
${l.unmeasured.length ? `<p><small>Non mesuré : ${l.unmeasured.map(esc).join(" ; ")}.</small></p>` : ""}`).join("");
}

function strip(d: Data, s: Scene, line?: Line): string {
  const shot = d.shots[s.id], says = line?.uses.find((u) => u.game === s.game && u.place.id === (s.place ?? s.game))?.says ?? line?.uses.find((u) => u.game === s.game)?.says ?? "";
  const pics = (shot?.pictures ?? []).map((p) => `<a href="img/scenes/${p.file}" target="_blank"><img loading="lazy" src="img/scenes/${p.file}" alt="${esc(s.mechanic)} ${esc(p.label)}">${esc(p.label)}</a>`).join("");
  return `<article><h3>${esc(NAMES[s.game] ?? s.game)}${s.place ? ` <small>${esc(s.place)}</small>` : ""}</h3><p>${esc(says)}</p>
<div class="strip">${pics}</div><small>Photographié le ${day(d.state[`scene:${s.id}`]?.at)}${d.redone[`scene:${s.id}`] ? ` <span class="new">refait (${esc(d.redone[`scene:${s.id}`])})</span>` : ""}</small></article>`;
}

function effects(d: Data): string {
  const lineOf = (s: Scene) => LINES.find((l) => l.name === s.mechanic && l.uses.some((u) => u.game === (s.game as BookId))) ?? LINES.find((l) => l.name === s.mechanic);
  const done = d.scenes.filter((s) => d.shots[s.id]?.pictures.length && !d.shots[s.id].failed), by = Map.groupBy(done, (s) => s.mechanic);
  const many = [...by].filter(([, l]) => l.length > 1).sort(([a], [b]) => a.localeCompare(b, "fr")), alone = done.filter((s) => by.get(s.mechanic)!.length === 1);
  const missing = d.scenes.filter((s) => !done.includes(s));
  return `<h3>Même mécanique, plusieurs jeux : se ressemblent-elles ?</h3>
${many.map(([name, list]) => `<details><summary><b>${esc(name)}</b> : ${list.length} jeux</summary><div class="side-by">${list.map((s) => strip(d, s, lineOf(s))).join("")}</div></details>`).join("")}
<h3>Les autres effets, par jeu</h3>
${[...Map.groupBy(alone, (s) => s.game)].map(([g, list]) => `<details><summary>${esc(NAMES[g] ?? g)} : ${list.length}</summary><div class="side-by">${list.map((s) => `<div><b>${esc(s.mechanic)}</b>${strip(d, s, lineOf(s))}</div>`).join("")}</div></details>`).join("")}
<h3 id="non-capture">Non capturé (${missing.length})</h3>
${missing.length ? table(["Jeu", "Mécanique", "Raison"], missing.map((s) => [NAMES[s.game] ?? s.game, s.mechanic, d.shots[s.id]?.failed ?? "pas encore photographié"])) : "<p>Tout le catalogue est photographié.</p>"}`;
}

/** The files that name the classes of an element: its styles and its code. */
function filesOf(d: Data, sel: string): string {
  const cls = [...(sel.split(" > ").pop() ?? "").matchAll(/\.([\w-]+)/g)].map((m) => m[1])[0] ?? [...sel.matchAll(/\.([\w-]+)/g)].map((m) => m[1])[0];
  if (!cls) return "–";
  const css = new RegExp(`\\.${cls}(?![\\w-])`), code = new RegExp(`["'\` .]${cls}(?![\\w-])`);
  return d.code.filter(([f, t]) => (f.endsWith(".css") ? css : code).test(t)).map(([f]) => f.replace(/^js\//, "")).slice(0, 4).join(", ") || "–";
}
/** Where it could go instead, from where it sits now and how large it is. */
function elsewhere(e: Found): string {
  const [, y, w, h] = e.box, middle = y + h / 2;
  if (w * h > 0.12) return "coin haut gauche, en petit";
  if (e.stays) return middle < 0.5 ? "bandeau du haut, sous les compteurs" : "bord bas, sous les 25 % du centre, entre manette et bouton";
  return "tout en haut, sur une ligne";
}
/** What one game has in its middle: each element once, with its longest stay and the screens where it is seen. */
export function middleOf(d: Data, game: string) {
  const out = new Map<string, Found & { where: string[] }>();
  for (const c of d.cases.filter((c) => c.game === game)) {
    for (const e of d.centre[c.id]?.elements ?? []) {
      const where = `${c.view === "pc" ? "ordi" : c.view === "large" ? "couché" : "debout"}${c.third ? " 3D" : ""}`, had = out.get(e.sel);
      if (!had) out.set(e.sel, { ...e, where: [where] });
      else had.where.push(where), had.seconds = Math.max(had.seconds, e.seconds), had.stays ||= e.stays;
    }
  }
  return [...out.values()].sort((a, b) => b.seconds - a.seconds);
}
export const CENTRE_HEAD = ["Élément", "Texte vu", "Reste ou passe", "Au plus", "Écrans", "Fichiers", "Où le mettre"];
export const centreRows = (d: Data, game: string): string[][] => middleOf(d, game).map((e) => [e.sel, e.text || "–", e.stays ? "reste" : "passe", `${e.seconds >= 13 ? "tout le temps" : `${String(e.seconds).replace(".", ",")} s`}`, e.where.join(", "), filesOf(d, e.sel), elsewhere(e)]);

function centre(d: Data): string {
  const games = [...new Set(d.cases.map((c) => c.game))];
  return `<p>Zone gardée libre pendant le jeu : les ${ZONE.w * 100} % × ${ZONE.h * 100} % du milieu de l’écran (cadre rose sur les images). « Reste » : vu ${STAYS} s ou plus d’affilée. Pauses, fins de partie et choix qui arrêtent le jeu ne comptent pas.</p>
${noteOf(d.notes, "centre")}
<h3>Dessiné dans la scène (lu dans le code, non mesuré)</h3>${table(["Jeux", "Quoi", "Où dans le code"], d.drawn.map((x) => [x.games.map((g) => NAMES[g]).join(", "), x.what, x.where]))}
${games.map((g) => {
    const mine = d.cases.filter((c) => c.game === g), done = mine.filter((c) => d.centre[c.id]), failed = done.filter((c) => d.centre[c.id].failed), list = middleOf(d, g);
    return `<details><summary><b>${esc(NAMES[g])}</b> : ${done.length ? `${list.filter((e) => e.stays).length} restent, ${list.filter((e) => !e.stays).length} passent` : "pas encore mesuré"}${done.length && done.length < mine.length ? ` (${done.length}/${mine.length} écrans)` : ""}</summary>
${list.length ? table(CENTRE_HEAD, centreRows(d, g)) : done.length ? "<p>Rien dans la zone.</p>" : ""}
${failed.length ? `<p class="new">Non mesuré : ${failed.map((c) => esc(`${c.id} (${d.centre[c.id].failed})`)).join(" ; ")}</p>` : ""}
<div class="shots">${done.filter((c) => d.centre[c.id].picture).map((c) => `<a href="img/centre/${d.centre[c.id].picture}" target="_blank"><img loading="lazy" src="img/centre/${d.centre[c.id].picture}" alt="${esc(c.id)}">${esc(VIEWS[c.view].name)}${c.third ? ", 3D" : ""}</a>`).join("")}</div></details>`;
  }).join("")}`;
}

function panels(d: Data): string {
  return `${d.panelAlerts.length ? grouped(d.panelAlerts) : "<p>Aucune alerte sur le code.</p>"}` + [...Map.groupBy(d.panels, (p) => p.game)].map(([g, list]) => `<details><summary><b>${esc(NAMES[g] ?? g)}</b> : ${list.length} panneaux</summary>${list.map((p) => {
    const r = d.panelShots[p.id], key = `panel:${p.id}`;
    return `<h3>${esc(p.name)}</h3><p>${esc(p.use)}</p>${r?.failed ? `<p class="new">Non capturé : ${esc(r.failed)}</p>` : ""}
<div class="shots">${(r?.pictures ?? []).map((s) => `<a href="img/panels/${s.file}" target="_blank"><img loading="lazy" src="img/panels/${s.file}" alt="${esc(p.name)} ${esc(s.label)}">${esc(s.label)}</a>`).join("")}</div>
${r?.cut.length ? `<p><small>Coupé ou dépassant : ${[...new Set(r.cut)].map(esc).join(" ; ")}</small></p>` : ""}<small>Photographié le ${day(d.state[key]?.at)}${d.redone[key] ? ` <span class="new">refait (${esc(d.redone[key])})</span>` : ""}</small>`;
  }).join("")}</details>`).join("");
}

export function report(d: Data): Promise<string> {
  const shotOk = d.scenes.filter((s) => d.shots[s.id]?.pictures.length && !d.shots[s.id].failed).length, panelOk = d.panels.filter((p) => d.panelShots[p.id]?.pictures.length).length;
  const cut = d.panels.flatMap((p) => (d.panelShots[p.id]?.cut ?? []).map((c): Alert => ({ kind: "Texte coupé ou dépassant (panneaux)", where: p.name, text: c })));
  const errors = [...d.scenes.map((s) => ({ where: `${NAMES[s.game]} · ${s.mechanic}`, list: d.shots[s.id]?.errors })), ...d.panels.map((p) => ({ where: p.name, list: d.panelShots[p.id]?.errors }))].flatMap((e) => (e.list ?? []).map((t): Alert => ({ kind: "Erreur dans la console du jeu", where: e.where, text: t })));
  const games = [...new Set(d.cases.map((c) => c.game))];
  const stays = games.flatMap((g) => middleOf(d, g).filter((e) => e.stays).map((e): Alert => ({ kind: "Reste au milieu de l’écran pendant le jeu", where: `${NAMES[g]} · ${e.sel}`, text: `${e.text || "sans texte"} (${e.where.join(", ")})` })));
  const redone = Object.keys(d.redone).length;
  const body = `${CSS}<h1>Audit des jeux du donjon</h1>
<p><small>Mis à jour le ${day(Date.now())}. ${redone ? `${redone} élément(s) refait(s) à cette passe.` : "Rien à refaire à cette passe."}</small></p>
<nav><a href="#resume">Résumé et alertes</a><a href="#mecaniques">Mécaniques</a><a href="#liens">Liens entre jeux</a><a href="#boucles">Boucles de jeu</a><a href="#effets">Effets à l’écran</a><a href="#panneaux">Panneaux</a><a href="#centre">Milieu de l’écran</a></nav>
<h2 id="resume">Résumé et alertes</h2>
${tiles([["Mécaniques", String(LINES.length), `${d.links.shared.length} partagées entre jeux`], ["Effets photographiés", `${shotOk} / ${d.scenes.length}`, "avant, pendant, après"], ["Panneaux photographiés", `${panelOk} / ${d.panels.length}`, "ordinateur et téléphone"], ["Alertes", String(d.links.alerts.length + d.panelAlerts.length + cut.length + errors.length + stays.length), "détail ci-dessous"]])}
${noteOf(d.notes, "synthese")}
${grouped([...stays, ...d.links.alerts, ...cut, ...errors])}
<h2 id="mecaniques">Mécaniques, par jeu et par âge</h2>${mechanics()}
<h2 id="liens">Liens entre jeux</h2>${linked(d)}
<h2 id="boucles">Boucles et dynamique des jeux</h2><p><small>Cadre violet : résumé et jugement de l’IA. Tableaux : lus ou mesurés par les scripts.</small></p>${loops(d)}
<h2 id="effets">Effets à l’écran</h2>${noteOf(d.notes, "effets")}${effects(d)}
<h2 id="panneaux">Panneaux des jeux</h2>${noteOf(d.notes, "panneaux")}${panels(d)}
<h2 id="centre">Rien au milieu de l’écran</h2>${centre(d)}`;
  return publish("dungeons/audit.html", "Audit des jeux du donjon", body);
}
