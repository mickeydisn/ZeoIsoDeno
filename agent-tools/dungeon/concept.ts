// The concept page of the linked arena games: draws the mock-ups and puts concept.md around them.
// Command: deno run -A --no-lock --no-check --config deno.json agent-tools/dungeon/concept.ts
// Output: agent-tools/notebook/dungeons/jeux-relies.html
import { aiFrame, markdown, publish, table } from "../notebook/page.ts";
import {
  AGE_NAMES, AGES, CARD_NAMES, CARDS, cardsOf, goodOf, KEYS, FACES, type Flux, HEART, NEXT_BY_AGE, PAIRS, type Role, ROLE_NAMES, ROLES, SIXTH_BY_AGE,
} from "../../apps/demo-dungeon/web/js/linked/core.ts";
import { check, type Found } from "./linkedBalance.ts";
import { SOURCES } from "../../apps/demo-dungeon/web/js/linked/generated.ts";

type P = [number, number];
const W = 844, H = 390, TW = 30, TH = 15;
const text = (x: number, y: number, s: string, size = 13, fill = "#fff", anchor = "middle", weight = 600) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" font-family="system-ui,sans-serif">${s}</text>`;
const box = (x: number, y: number, w: number, h: number, fill: string, r = 9, stroke = "none", sw = 1.5) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
const poly = (pts: P[], fill: string) => `<polygon points="${pts.map((p) => p.join(",")).join(" ")}" fill="${fill}"/>`;
const iso = (x: number, y: number, z = 0): P => [W / 2 + (x - y) * TW, 52 + (x + y) * TH - z * TH];

/** The ground of an arena, 11 by 11 tiles. */
function ground(a: string, b: string): string {
  let s = "";
  for (let x = 0; x < 11; x++) {
    for (let y = 0; y < 11; y++) s += poly([iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1)], (x + y) % 2 ? a : b);
  }
  return s;
}
/** A block: two walls and a roof. */
function cube(x: number, y: number, h: number, wall: string, roof: string, w = 1, d = 1): string {
  return poly([iso(x, y + d), iso(x + w, y + d), iso(x + w, y + d, h), iso(x, y + d, h)], wall) +
    poly([iso(x + w, y), iso(x + w, y + d), iso(x + w, y + d, h), iso(x + w, y, h)], wall) +
    poly([iso(x + w, y), iso(x + w, y + d), iso(x + w, y + d, h), iso(x + w, y, h)], "rgba(0,0,0,.25)") +
    poly([iso(x, y, h), iso(x + w, y, h), iso(x + w, y + d, h), iso(x, y + d, h)], roof);
}
function rail(pts: [number, number, number?][], color: string): string {
  const q = pts.map(([x, y, z = 0]) => iso(x, y, z));
  const posts = pts.filter((p) => (p[2] ?? 0) > 0).map(([x, y, z]) => `<line x1="${iso(x, y)[0]}" y1="${iso(x, y)[1]}" x2="${iso(x, y, z)[0]}" y2="${iso(x, y, z)[1]}" stroke="#8a7a66" stroke-width="3"/>`).join("");
  const d = q.map((p) => p.join(",")).join(" ");
  return `<polyline points="${d}" fill="none" stroke="${color}" stroke-opacity=".3" stroke-width="19" stroke-linejoin="round" stroke-linecap="round"/>` + posts + `<polyline points="${d}" fill="none" stroke="#2a2436" stroke-width="9" stroke-linejoin="round"/><polyline points="${d}" fill="none" stroke="${color}" stroke-width="4" stroke-linejoin="round" stroke-dasharray="10 3"/>`;
}
function wagon(x: number, y: number, load: string, z = 0): string {
  const [px, py] = iso(x, y, z);
  return box(px - 10, py - 12, 20, 11, "#c7663b", 3) + box(px - 7, py - 18, 14, 7, load, 2) +
    `<circle cx="${px - 6}" cy="${py}" r="3" fill="#222"/><circle cx="${px + 6}" cy="${py}" r="3" fill="#222"/>`;
}
function beast(x: number, y: number, color = "#7b3f8f"): string {
  const [px, py] = iso(x, y);
  return `<ellipse cx="${px}" cy="${py - 7}" rx="10" ry="9" fill="${color}" stroke="#fff" stroke-width="1.5"/><circle cx="${px - 4}" cy="${py - 9}" r="2" fill="#ffe27a"/><circle cx="${px + 4}" cy="${py - 9}" r="2" fill="#ffe27a"/>`;
}
function person(x: number, y: number, coat: string, mood = ""): string {
  const [px, py] = iso(x, y);
  return box(px - 5, py - 16, 10, 14, coat, 4) + `<circle cx="${px}" cy="${py - 20}" r="5" fill="#f3c9a0"/>` + (mood ? text(px, py - 29, mood, 14) : "");
}
function turret(x: number, y: number, kind: string, ammo: number): string {
  const [px, py] = iso(x + 0.5, y + 0.5, 2);
  return cube(x + 0.15, y + 0.15, 1.4, "#6d6f7a", "#9a9ca8", 0.7, 0.7) + `<circle cx="${px}" cy="${py + 4}" r="9" fill="${kind}"/>` +
    `<line x1="${px}" y1="${py + 4}" x2="${px + 17}" y2="${py - 5}" stroke="#222" stroke-width="5"/>` +
    box(px - 14, py - 17, 28, 5, "#222", 2) + box(px - 13, py - 16, 26 * ammo, 3, ammo < 0.3 ? "#ff5a4d" : "#6fe08a", 1);
}
const chip = (x: number, y: number, w: number, s: string, stroke = "#5c5570", fill = "#201c2bee") => box(x, y, w, 28, fill, 14, stroke) + text(x + w / 2, y + 19, s);
const picks = (names: [string, string][], on = 0) =>
  names.map(([sign, name], i) => box(10, 60 + i * 62, 72, 56, i === on ? "#3d3556" : "#201c2bee", 10, i === on ? "#ffc94a" : "#5c5570", 2) + text(46, 88 + i * 62, sign, 20) + text(46, 108 + i * 62, name, 11)).join("");
const action = (label: string, color: string) => `<circle cx="782" cy="318" r="46" fill="${color}" stroke="#fff" stroke-width="3"/>` + text(782, 323, label, 15, "#1b1525", "middle", 800);
const sheet = (title: string, line: string) => box(190, 334, 464, 48, "#201c2bf2", 12, "#5c5570") + text(206, 355, title, 14, "#ffe27a", "start", 700) + text(206, 373, line, 12, "#d9d4e8", "start", 500);
const phone = (inner: string, sky: string, say: string) =>
  `<figure><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${say}" style="border-radius:22px;border:6px solid #111;display:block">${box(0, 0, W, H, sky, 0)}${inner}</svg><figcaption style="margin:8px 0 0"><small>${say}</small></figcaption></figure>`;

const label = (x: number, y: number, h: number, s: string) => {
  const [px, py] = iso(x, y, h);
  return box(px - s.length * 3.4 - 6, py - 20, s.length * 6.8 + 12, 18, "#0b1020e6", 9, "#7de8ff", 1) + text(px, py - 7, s, 11);
};
const rempart = () =>
  phone(
    ground("#6a3a34", "#5f322e") +
      [[0, 0], [1, 0], [0, 1], [10, 9], [9, 10], [10, 10]].map(([x, y]) => cube(x, y, 1.6, "#3a1e1c", "#55302a")).join("") +
      [[6.5, 9], [9, 7.5], [1, 3]].map(([x, y]) => poly([iso(x, y), iso(x + 1.4, y), iso(x + 1.4, y + 0.8), iso(x, y + 0.8)], "#ff5a2a")).join("") +
      cube(4, 4, 0.6, "#5a4636", "#8a6e4a", 3, 3) + [[4.6, 4.6], [5.7, 5.1], [4.9, 6]].map(([x, y]) => cube(x, y, 1.8, "#3f2a1c", "#d9a441", 0.5, 0.5)).join("") +
      rail([[0.5, 9.5], [2.5, 9.5], [2.5, 7.5], [7.5, 7.5], [7.5, 3.5]], "#ffd23c") +
      rail([[2.5, 7.5, 0], [2.5, 4.5, 2], [2.5, 2.5, 3], [5.5, 1.5, 1], [9.5, 1.5, 0]], "#ff4d5e") +
      cube(0, 9, 1.2, "#5a4a6a", "#8a72a8", 1, 2) +
      turret(3, 6, "#ffe08a", 0.8) + turret(8, 4, "#ff8a3c", 0.15) +
      wagon(5, 7.5, "#e8e2d0") + wagon(3.8, 1.9, "#ff3b30", 2) +
      [[10, 1], [10.4, 2.3], [9.6, 2.8], [10, 5], [10.5, 6.2]].map(([x, y]) => beast(x, y, "#b0306a")).join("") +
      chip(10, 10, 170, "Secteur : Gorge rouge", "#ff6a5d", "#2a1014ee") + chip(352, 10, 140, "Vague 3 sur 6", "#ff6a5d", "#2a1014ee") + chip(660, 10, 174, "Prend 2 couteaux", "#ffa23c", "#2a1014ee") +
      picks([["🏹", "Flèches"], ["🔥", "Braises"], ["🛤", "Voie"], ["💣", "Wagon-bombe"]], 3) + action("Lancer", "#ff7a4a") +
      sheet("Tourelle à braises", "Presque vide : sa voie est trop longue. Rapproche le dépôt ou ajoute un wagon."),
    "#240f12",
    "Rempart, ambiance donjon : la voie jaune ravitaille les tourelles, la voie rouge jette le wagon-bombe sur la horde.",
  );
const fonderie = () =>
  phone(
    ground("#25355c", "#213052") +
      rail([[0.5, 5.5], [2.5, 5.5], [2.5, 3.5], [5.5, 3.5], [5.5, 5.5], [8.5, 5.5], [10.5, 5.5]], "#4fd8ff") +
      rail([[0.5, 8.5], [5.5, 8.5], [5.5, 5.5]], "#ffc94a") + rail([[5.5, 3.5], [5.5, 0.5], [9.5, 0.5, 1]], "#b48cff") +
      cube(2, 2, 2.2, "#3d4f86", "#5d74b8", 2, 1) + cube(5, 4, 2.6, "#33659a", "#4d93cc", 1, 1) + cube(8, 4, 2, "#2f7f8f", "#45b0bd", 1, 1) + cube(2, 5, 1.4, "#4a4f8f", "#7078c4") +
      cube(0, 5, 1, "#1f6f63", "#3fbf9f") + cube(0, 8, 1, "#1f6f63", "#3fbf9f") + cube(10, 5, 1, "#8a3f5a", "#e0607a") +
      wagon(1.6, 5.5, "#8d6a3f") + wagon(3.6, 3.5, "#bfc3cc") + wagon(7, 5.5, "#e8e2d0") + wagon(3, 8.5, "#d9c79a") +
      label(3, 2.5, 2.2, "Atelier de silex") + label(5.5, 4.5, 2.6, "Emballeuse") + label(8.5, 4.5, 2, "Laveuse") + label(2.5, 5.5, 1.4, "Déballeuse") +
      chip(10, 10, 210, "Entrée : bois, pierre, fibre", "#3fbf9f", "#0b1020ee") + chip(614, 10, 220, "Sortie : 4 couteaux", "#e0607a", "#0b1020ee") +
      picks([["🛤", "Rails"], ["📦", "Machines"], ["⚒", "Ateliers"], ["⎘", "Copier"]]) + action("Poser", "#4fd8ff") +
      sheet("Atelier de silex · carte gagnée au Donjon", "Bois + pierre + fibre → couteau. La carte en demande 6, tu en fais 4."),
    "#0e1630",
    "Fonderie, bleu nuit : les machines actuelles restent ; entrée et sortie vont au stock commun.",
  );
function foyers(): string {
  const loop = (x: number, y: number, r: number, color: string) => {
    const [px, py] = iso(x, y);
    return `<circle cx="${px}" cy="${py - r}" r="${r}" fill="none" stroke="${color}" stroke-opacity=".35" stroke-width="17"/><circle cx="${px}" cy="${py - r}" r="${r}" fill="none" stroke="#6a4a86" stroke-width="8"/><circle cx="${px}" cy="${py - r}" r="${r}" fill="none" stroke="${color}" stroke-width="4" stroke-dasharray="10 3"/>`;
  };
  const balloon = (x: number, y: number, color: string) => {
    const [px, py] = iso(x, y);
    return `<line x1="${px}" y1="${py}" x2="${px}" y2="${py - 28}" stroke="#555" stroke-width="1"/><ellipse cx="${px}" cy="${py - 35}" rx="7" ry="9" fill="${color}"/>`;
  };
  const field = (x: number, y: number) => poly([iso(x, y), iso(x + 2.4, y), iso(x + 2.4, y + 2), iso(x, y + 2)], "#b98a4e") +
    [0.3, 0.8, 1.3, 1.8].flatMap((dx) => [0.3, 0.8, 1.3, 1.7].map((dy) => { const [px, py] = iso(x + dx, y + dy); return `<path d="M${px} ${py}v-9" stroke="#e8b923" stroke-width="3" stroke-linecap="round"/>`; })).join("");
  return phone(
    ground("#a8dd7c", "#9bd36f") + field(3.5, 3.8) + field(0.8, 5.9) +
      cube(1, 3, 2, "#ffe2b8", "#ff6f7d", 2, 2) + cube(4.5, 1, 2.4, "#fff0cf", "#4fa8ff", 2, 2) + cube(3, 7, 1.6, "#ffe2b8", "#b87bff", 2, 2) + cube(7, 6, 1.4, "#fff0cf", "#ffb02e", 2, 2) +
      rail([[0.5, 2.5], [3.5, 2.5, 2], [7.5, 2.5, 0], [9.5, 4.5, 1.5], [9.5, 9.5, 0], [6, 9.5], [2, 9.5, 1], [0.5, 7.5], [0.5, 2.5]], "#ff3fa4") +
      loop(9.5, 7, 36, "#ff3fa4") + wagon(5.5, 2.5, "#4fa8ff", 1) + wagon(6.2, 2.5, "#ffe27a", 0.65) + wagon(6.9, 2.5, "#ff6f7d", 0.3) + wagon(4, 9.5, "#8a6a3f", 0.5) +
      label(2, 4, 2, "Maisons") + label(5.5, 2, 2.4, "Étude") + label(8, 7, 1.4, "Cantine") + label(4.7, 4.8, 0, "Champs") +
      person(6.3, 5.2, "#4fa8ff") + person(5.8, 7.6, "#ff6f7d") + person(6.8, 4.5, "#b87bff") + person(3, 6, "#ffb02e") + balloon(6, 6, "#ff3fa4") + balloon(5.6, 6.4, "#ffd23c") + balloon(1.4, 8.4, "#4fd8ff") +
      chip(10, 10, 210, "Science 5", "#b87bff", "#3a2a5cee") + chip(332, 10, 180, "Tour : frissons 7 sur 10", "#ff3fa4", "#3a2a5cee") + chip(660, 10, 174, "🍞 14   🪔 2   🧪 0", "#ff6a5d", "#3a2a5cee") +
      picks([["🛤", "Voie"], ["➰", "Figures"], ["🏠", "Maisons"], ["🌾", "Champs"]], 1) + action("Lâcher", "#ff7ac0") +
      sheet("Champs de grain", "Le grain part à la Fonderie. Sans galettes, ces Foyers tournent à moitié."),
    "#bfe8ff",
    "Foyers, clairs et colorés : les champs nourrissent la Fonderie, la boucle de manège livre, les frissons font la science.",
  );
}
function carte(): string {
  const R = 42, cx = 422, cy = 190;
  const hex = (q: number, r: number, fill: string, stroke: string, sign: string, note = "") => {
    const x = cx + R * 1.5 * q * 1.06, y = cy + R * 0.87 * (2 * r + q) * 1.04;
    const pts = [0, 1, 2, 3, 4, 5].map((i) => [x + R * Math.cos(i * Math.PI / 3), y + R * Math.sin(i * Math.PI / 3)] as P);
    const all = pts.map((p) => p.join(",")).join(" "), lower = [pts[0], pts[1], pts[2], pts[3]].map((p) => p.join(",")).join(" ");
    const halved = stroke === warn;
    return `<polygon points="${all}" fill="${halved ? "#241c18" : fill}" stroke="${stroke}" stroke-width="4"${halved ? ' stroke-dasharray="9 5"' : ""}/>` +
      (halved ? `<polygon points="${lower}" fill="${fill}"/>` : "") + text(x, y + (note ? 2 : 8), sign, 22) + (note ? text(x, y + 20, note, 10, note.startsWith("★") ? "#ffe27a" : "#fff") : "");
  };
  const red = "#8a2f2f", blue = "#2c4f8f", light = "#d9862b", dark = "#2a2d3c", ok = "#6fe08a", warn = "#ffa23c", off = "#4b4f66";
  return phone(
    hex(0, 0, "#6a4a9a", "#fff", "❤", "Cœur") + hex(1, -1, blue, ok, "⚙", "★★★") + hex(-1, 1, light, ok, "🏠") + hex(0, -1, blue, ok, "⚙") + hex(-1, 0, red, ok, "🏹", "★★") + hex(1, 0, red, ok, "🏹", "pierre") + hex(0, 1, red, ok, "🏹", "fibre") +
      hex(2, -1, red, warn, "🏹", "½") + hex(3, -2, red, warn, "🏹", "½") + hex(-2, 0, red, ok, "🏹", "argile") + hex(-2, 1, blue, ok, "⚙") +
      hex(4, -2, dark, off, "⚔", "vague 5") + hex(-3, 1, dark, off, "⚔", "vague 3") + hex(2, -2, dark, off, "⚔", "vague 4") + hex(-1, -1, dark, off, "⚔", "vague 2") + hex(2, 0, dark, off, "?") + hex(-2, 2, dark, off, "?") + hex(1, -2, dark, off, "?") +
      chip(10, 10, 190, "Couteaux : il en manque 2", warn) + chip(208, 10, 150, "Bois : 1 en trop", ok) + chip(660, 10, 174, "Science 6 / 8", "#b87bff") +
      picks([["🗺", "Rôles"], ["📊", "Bilan"], ["★", "Étoiles"]]) + action("Aller", "#ffc94a") +
      sheet("Falaise du nord : à moitié", "Il manque 2 couteaux. Resservie, elle repart à plein."),
    "#141826",
    "Grande Carte : rouge = Rempart, bleu = Fonderie, orange = Foyers ; à moitié remplie et en pointillés = à moitié ; sombre = à conquérir.",
  );
}
function cascade(): string {
  const step = (x: number, color: string, title: string, sub: string) =>
    box(x, 10, 168, 76, "#1b1f2e", 12, color, 3) + text(x + 84, 40, title, 14) + text(x + 84, 62, sub, 12, "#c9c6da", "middle", 500) +
    (x < 570 ? text(x + 182, 55, "▶", 16, "#8c86a0") : "");
  return `<figure><figcaption>Une cascade</figcaption><svg viewBox="0 0 760 96" width="100%" role="img" aria-label="Une carte retirée met un rempart à moitié, puis une fonderie">` +
    step(6, "#ffa23c", "Une carte retirée", "plus de torches") + step(200, "#ffa23c", "Rempart à moitié", "du Feu : mal servi") +
    step(394, "#ffa23c", "Moins de viande", "sa récolte baisse") + step(588, "#ffa23c", "Fonderie à moitié", "jusqu'à resservie") + `</svg></figure>`;
}
/** The numbers are those of the game (linked/core.ts); `network` sums the faces placed (index `role * 4 + card`) of age 1. */
const NAMES = CARDS.map((c) => CARD_NAMES[c].name);
const fmt = (f: Flux, sign: number) => Object.entries(f).filter(([, n]) => n! * sign > 0).map(([k, n]) => `${Math.abs(n!)} ${Math.abs(n!) === 1 && !k.includes(" ") && !["bois", "repas"].includes(k) ? k.replace(/s$/, "") : k}`).join(", ") || "–";
const faceOf = (i: number) => FACES[ROLES[i >> 2]][CARDS[i & 3]];
function network(counts: number[], half: number[] = []): { goods: Record<string, number>; science: number } {
  const goods: Record<string, number> = { ...HEART } as Record<string, number>;
  let science = 0;
  counts.forEach((n, i) => {
    if (!n) return;
    const { flux, science: points } = faceOf(i), real = n - (half[i] ?? 0) / 2;
    for (const [k, x] of Object.entries(flux)) goods[k] = (goods[k] ?? 0) + x! * real;
    science += points * real;
  });
  for (const p of PAIRS.filter((p) => CARDS.includes(p.cards[0]))) {
    const r = ROLES.indexOf(p.role) * 4, pairs = Math.min(counts[r + CARDS.indexOf(p.cards[0])], counts[r + CARDS.indexOf(p.cards[1])]);
    for (const [k, x] of Object.entries(p.gives)) goods[k] = (goods[k] ?? 0) + x! * pairs;
    science += p.science * pairs;
  }
  return { goods, science };
}
const accords = (age: number) => `<ul>${PAIRS.filter((p) => cardsOf(age).includes(p.cards[0])).map((p) => `<li><b>Accord (${ROLE_NAMES[p.role]})</b> : ${p.says}.</li>`).join("")}</ul>`;
const facesOf = (age: number) =>
  table(["Carte", "Rempart : récolte", "consomme", "Fonderie : prend", "rend", "Foyers : consomme", "cultive", "science"],
    cardsOf(age).map((c) => {
      const r = FACES.rempart[c].flux, f = FACES.fonderie[c].flux, y = FACES.foyers[c];
      return [CARD_NAMES[c].name, fmt(r, 1), fmt(r, -1), fmt(f, -1), fmt(f, 1), fmt(y.flux, -1), fmt(y.flux, 1), String(y.science)];
    })) + accords(age);
const faces = () => facesOf(1);
/** Where the numbers of an age come from: the time of each good in the ISO rules, its recipe, and the five settings. */
function sources(age: number): string {
  const set = SOURCES.settings[age - 1], goods = SOURCES.goods[age - 1] as unknown as Record<string, { seconds: number; recipe: string }>;
  return `<p><b>Réglages choisis par le générateur</b> (minutes d'une personne) : récolte ${fr(set.harvest)}, armes usées ${fr(set.arms)}, fabrication ${fr(set.make)}, part de la recette ${fr(set.share)}, maison ${fr(set.home)}.</p>` +
    table(["Bien", "Temps ISO pour 1", "Recette ISO"], KEYS.map((key) => {
      const good = goodOf(age, key);
      return [good, `${fr(goods[good].seconds)} s`, goods[good].recipe];
    }));
}
/** Every age: its steps, what the computer finds, a winning map, and its cards. */
const checked = Array.from({ length: AGES }, (_, i) => check(i + 1));
const place = (m: Found) => `${ROLE_NAMES[m.role]} ${m.cards.map((c) => CARD_NAMES[c].short).join(" + ")}`;
function ages(): string {
  const bad = checked.flatMap((c) => c.fails);
  if (bad.length) throw new Error(`balance: ${bad.join(", ")}`);
  return table(["Âge", "Cartes", "Un secteur de plus à", "Âge suivant à", "Mieux avec 5 secteurs", "avec 6", "avec une seule carte"],
    checked.map((c) => [`${c.age}. ${AGE_NAMES[c.age - 1]}`, String(cardsOf(c.age).length), String(SIXTH_BY_AGE[c.age - 1]), String(NEXT_BY_AGE[c.age - 1]), String(c.five.science), String(c.six.science), String(c.alone)])) +
    checked.map((c) => `<h3>Âge ${c.age}, ${AGE_NAMES[c.age - 1]}</h3><p><b>Une carte qui gagne</b> (science ${c.six.science}) : ${c.six.map.map(place).join(" ; ")}.</p>` +
      sources(c.age) + (c.age > 1 ? facesOf(c.age) : "")).join("");
}
const fr = (x: number) => x.toLocaleString("fr-FR");
/** The balance screen: every face once but the torches workshop; who lacks something runs at half, never less. */
function bilan(): string {
  const chosen = [1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 0, 1], half: number[] = [];
  for (let again = true; again;) {
    again = false;
    const { goods } = network(chosen, half);
    chosen.forEach((n, i) => {
      if (n && !half[i] && Object.entries(faceOf(i).flux).some(([k, x]) => x! < 0 && goods[k] < 0)) half[i] = n, again = true;
    });
  }
  const { goods, science } = network(chosen, half);
  const rows = Object.entries(goods).map(([name, x], i) => {
    const y = 66 + i * 28, color = x < 0 ? "#ffa23c" : x === 0 ? "#c9c6da" : "#6fe08a";
    return box(40, y, 400, 24, x < 0 ? "#3a2a12" : "#1b1f2e", 6) + text(56, y + 17, name, 13, "#fff", "start") +
      text(424, y + 17, x < 0 ? `il en manque ${fr(-x)}` : x === 0 ? "juste" : `${fr(x)} en trop`, 13, color, "end");
  }).join("");
  const tech = (y: number, name: string, need: number) =>
    box(470, y, 334, 40, "#1b1f2e", 10, science >= need ? "#6fe08a" : "#4b4f66", 2) + text(486, y + 25, name, 13, "#fff", "start") + text(788, y + 25, `${fr(science)} / ${need}`, 13, "#c79bff", "end");
  const slow = half.flatMap((n, i) => n ? [`${ROLE_NAMES[ROLES[i >> 2]]} : ${NAMES[i & 3].replace(/^Le |^Les /, "")}`] : []);
  return phone(
    text(40, 42, "Ce qui manque, ce qui est en trop", 15, "#ffe27a", "start") + rows + text(470, 42, `Science : ${fr(science)}`, 15, "#c79bff", "start") +
      tech(58, "Couteaux de silex renforcés", 3) + tech(104, "Un sixième secteur", SIXTH_BY_AGE[0]) + tech(150, "Âge 2 : le Hameau", NEXT_BY_AGE[0]) +
      text(470, 220, "À moitié", 13, "#ffa23c", "start") + slow.map((x, i) => box(470, 232 + i * 28, 334, 24, "#3a2a12", 6) + text(482, 249 + i * 28, "½", 14, "#ffa23c", "start", 800) + text(506, 249 + i * 28, x, 12, "#fff", "start", 500)).join(""),
    "#141826",
    "Le bilan quand la Fonderie de torches manque : qui n'est pas servi tourne à moitié, rien ne s'arrête.",
  );
}
/** One card and its three faces. */
function carte3(): string {
  const panel = (x: number, color: string, edge: string, role: Role) => {
    const f = FACES[role][CARDS[1]];
    return box(x, 10, 244, 132, color, 14, edge, 3) + text(x + 122, 40, ROLE_NAMES[role], 17) + text(x + 122, 72, `+ ${fmt(f.flux, 1)}`, 13, "#9ff0b4") +
      text(x + 122, 96, `− ${fmt(f.flux, -1)}`, 13, "#ffb4b4") + (f.science ? text(x + 122, 122, `science ${f.science}`, 13, "#e3ccff") : "");
  };
  return `<figure><figcaption>Une carte, trois faces : ${NAMES[1]}</figcaption><svg viewBox="0 0 760 152" width="100%" role="img" aria-label="Les trois faces d'une carte">${panel(6, "#4a1c1c", "#ff6a5d", "rempart")}${panel(258, "#14234a", "#4fd8ff", "fonderie")}${panel(510, "#3a2a5c", "#ffb02e", "foyers")}</svg></figure>`;
}
function boucle(): string {
  const card = (x: number, y: number, color: string, title: string, sub: string) => box(x, y, 210, 66, color, 14) + text(x + 105, y + 29, title, 17) + text(x + 105, y + 51, sub, 12, "#fff", "middle", 500);
  const arrow = (d: string, label: string, x: number, y: number) => `<path d="${d}" fill="none" stroke="#8c86a0" stroke-width="4" marker-end="url(#a)"/>` + text(x, y, label, 13, "currentColor");
  return `<figure><svg viewBox="0 0 760 360" width="100%" role="img" aria-label="La boucle des trois jeux"><defs><marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L10 5L0 10z" fill="#8c86a0"/></marker></defs>` +
    card(30, 40, "#4f7d3f", "Rempart", "conquérir et récolter") + card(520, 40, "#4a6a90", "Fonderie", "fabriquer") + card(520, 260, "#6a4a8a", "Foyers", "s'amuser et chercher") + card(30, 260, "#8a6a2f", "Cartes", "gagnées aux jeux d'action") +
    arrow("M240 58 H512", "ressources", 380, 48) + arrow("M520 90 H248", "armes et munitions", 380, 112) + arrow("M610 106 V252", "vivres et objets", 558, 150) + arrow("M650 260 V114", "récoltes des champs", 695, 214) +
    arrow("M520 275 L240 106", "science : tourelles, âges", 270, 184) + arrow("M240 282 L520 100", "recettes", 460, 172) + arrow("M135 260 V114", "lieux", 110, 190) +
    `</svg></figure>`;
}

const drawings: Record<string, () => string> = { boucle, rempart, fonderie, foyers, carte, cascade, carte3, faces, ages, bilan };
const words = await Deno.readTextFile(new URL("./concept.md", import.meta.url));
const body = words.split(/^\[dessin:(\w+)\]$/m).map((part, i) => i % 2 ? drawings[part]() : markdown(part)).join("\n");
await publish("dungeons/jeux-relies.html", "Les jeux reliés", `<h1>Les jeux reliés : conquérir, fabriquer, tenir</h1><p>Concept, 2027-01-01. Rien n'est codé ; les maquettes sont dessinées, ce ne sont pas des captures du jeu.</p>${aiFrame(body)}`);
