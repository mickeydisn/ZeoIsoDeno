/// <reference lib="dom" />
/**
 * The panel of the research chosen (or of a piece that needs none): picture, name, one sentence, its price, what it
 * opens, why it is blocked, one button. Its group and the rest are folded.
 */
import { lessonSeconds, STUDY_LINE, waitsStage } from "@iso-engine/game/research.ts";
import { researchWait } from "@iso-engine/game/researchWait.ts";
import { availableBuilds, nameOf, unlockOf } from "@iso-engine/game/rules.ts";
import { count } from "@iso-engine/game/inventory.ts";
import type { Action, BuildDef, GameState, Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { ageGoal } from "@iso-engine/game/ageGoal.ts";
import { h } from "../../dom.ts";
import { iconUrl } from "../../itemIcons.ts";
import { directParents, firstToDo, piecesOf, unlockedBy } from "../researchTree.ts";
import { type Group, groupOf, groupRule, isOpened, type Member, plainPiece } from "./groups.ts";
import { type Gives, givesName, givesOf, givesOfKind, kindOf, kindOfPiece, markName } from "./kinds.ts";
import { badge, bar, button, givesSign, pic, sign, square, squares } from "./parts.ts";
import { homeOf, type Piece, pieceOf, researchPiece } from "./pieces.ts";
import { buildUrl, pieceBuild, piecePicture, unlockPicture } from "./pictures.ts";
import { shortName } from "./map.ts";
import { quarterBuild } from "./treeLayout.ts";
import { blockers, KIND_NAME, researchAge, statusOf } from "./status.ts";
import { time, relayWords, showMonument, waitText } from "./text.ts";

export interface SideActions {
  /** Shows another research or piece. */
  pick(id: string): void;
  send(action: Action): void;
  build(id: string): void;
  /** Whether the fold is open: it stays so from one drawing to the next. */
  folded?: { open: boolean };
}

export interface Side {
  body: HTMLElement[];
  foot: HTMLElement[];
}

/** The first sentence of a text. */
export const sentence = (text: string): string => /^.*?[.!?](?=\s|$)/.exec(text)?.[0] ?? text;

const known = (s: GameState, id: string) => s.unlocks.includes(id);

/** The buildings the player may take in hand now. */
const placeable = (s: GameState, rules: Rules): Set<string> => new Set(availableBuilds(s, rules).filter((b) => !b.hidden).map((b) => b.id));

export const head = (url: string, name: string, note: HTMLElement): HTMLElement =>
  h("div", { class: "sv-rhead" }, h("span", { class: "sv-art" }, pic(url)), h("div", {}, h("h2", { class: "sv-h2" }, name), note));

export const state = (kind: string, text: string): HTMLElement => h("small", { class: `sv-state sv-k-${kind}` }, text);

function memberSquare(s: GameState, rules: Rules, m: Member, on: SideActions): HTMLElement {
  if (m.build) {
    const open = isOpened(s, m);
    return square({ url: buildUrl(m.build), title: `${m.build.name}${open ? "" : ` · âge ${m.build.age}`}`, cls: open ? "" : "sv-k-blocked", data: { pick: m.id }, onclick: () => on.pick(m.id) });
  }
  const u = unlockOf(rules, m.id)!, st = statusOf(s, rules, u);
  return square({ url: unlockPicture(rules, u), title: `${u.name} · ${KIND_NAME[st.kind]}`, cls: `sv-k-${st.kind}`, ...(st.kind === "blocked" ? {} : { mark: badge(st.kind, st.line) }), data: { pick: u.id }, onclick: () => on.pick(u.id) });
}

/** What is not needed at a glance, under one line to open. */
function fold(title: string, on: SideActions, ...body: (HTMLElement | null)[]): HTMLElement {
  return h("details", { class: "sv-fold", open: on.folded?.open ?? false, ontoggle: (e: Event) => on.folded && (on.folded.open = (e.target as HTMLDetailsElement).open) },
    h("summary", {}, title), ...body);
}

function groupFold(s: GameState, rules: Rules, g: Group, on: SideActions, extra: HTMLElement[]): HTMLElement | null {
  if (!g.members.length && !extra.length) return null;
  const open = g.members.filter((m) => isOpened(s, m)).length;
  return fold(g.members.length ? `Le groupe · ${open} / ${g.members.length} ouvertes` : "Nouveaux morceaux", on,
    g.members.length ? squares(...g.members.map((m) => memberSquare(s, rules, m, on))) : null,
    g.members.length ? h("p", { class: "sv-says" }, groupRule(s, g)) : null, ...extra);
}

/** For each colour, used of needed; then why it waits, or how long. */
export function runningBlock(s: GameState, rules: Rules): HTMLElement[] {
  const w = researchWait(s, rules);
  if (!w) return [];
  const { text, bad } = waitText(w, relayWords(s, rules));
  return [
    ...w.colours.map((c) =>
      h("div", { class: "sv-colour", title: `sac ${c.bag} · études ${c.school} · réserves ${c.depot}` },
        pic(iconUrl(c.id)), bar(c.need ? c.used / c.need : 1, "sv-blue"), h("b", {}, `${c.used} / ${c.need}`))),
    h("p", { class: `sv-alert sv-wait ${bad ? "" : "sv-info"}` }, text),
  ];
}

/** What a research has been paid or holds of its price, as squares, and the time it takes. */
export function costSquares(s: GameState, rules: Rules, u: UnlockDef): HTMLElement {
  const fed = (s.research?.unlock === u.id ? s.research.fed : s.kept?.[u.id]) ?? {};
  return squares(...u.cost.map((c) => {
    const have = Math.min(c.n, count(s.inventory, c.id) + (fed[c.id] ?? 0));
    return square({ url: iconUrl(c.id), text: `${have}/${c.n}`, title: `${nameOf(rules, c.id)} : ${have} sur ${c.n}`, cls: have >= c.n ? "sv-ok" : "sv-short" });
  }), h("span", { class: "sv-timer", title: "Temps" }, time(Math.ceil(lessonSeconds(s, rules, u)))));
}

/** What it opens: the buildings, then the effects, as pictures with their name. */
function opens(s: GameState, rules: Rules, u: UnlockDef, on: SideActions): HTMLElement | null {
  const can = placeable(s, rules), builds = (u.effects.builds ?? []).map((id) => rules.builds.find((b) => b.id === id)).filter((b) => !!b);
  const rows = [
    ...builds.map((b) => known(s, u.id) && can.has(b.id)
      ? h("button", { type: "button", class: "sv-gain", dataset: { build: b.id }, onclick: () => on.build(b.id) }, pic(buildUrl(b)), h("b", {}, b.name))
      : h("div", { class: "sv-gain" }, pic(buildUrl(b)), h("b", {}, b.name))),
    ...unlockedBy(rules, { ...u, effects: { ...u.effects, builds: [] } }).map((t) => h("div", { class: "sv-gain" }, h("b", {}, t))),
  ];
  return rows.length ? h("div", { class: "sv-gains" }, h("h3", { class: "sv-h3" }, "Débloque"), ...rows) : null;
}

const list = (names: string[], last: string) => names.length > 1 ? `${names.slice(0, -1).join(", ")} ${last} ${names.at(-1)}` : names[0];

/** Why it cannot start, in one line. */
function reason(s: GameState, rules: Rules, u: UnlockDef): HTMLElement | null {
  const st = statusOf(s, rules, u);
  if (st.kind === "line") {
    const before = unlockOf(rules, (st.line === 1 ? s.research?.unlock : s.studies[st.line! - 2]) ?? "")?.name;
    return h("p", { class: "sv-alert sv-info" }, `En file, place ${st.line}${before ? ` : elle part après ${before}` : ""}.`);
  }
  if (st.kind !== "blocked") return null;
  const stage = st.later ? null : waitsStage(s, rules, u);
  if (stage) {
    return h("p", { class: "sv-alert" }, `Attend la fin de l’étape ${stage.n} : `,
      h("button", { type: "button", class: "sv-link", dataset: { monument: stage.build }, onclick: () => showMonument(stage.build) }, stage.name));
  }
  const needs = blockers(s, rules, u).flatMap((b) => "need" in b ? [b.need.name] : []);
  const text = st.later ? `S’ouvre à l’âge ${st.later}.` : u.auto ? `Elle vient toute seule : ${st.reason}`
    : needs.length ? `Il faut d’abord : ${list(needs, u.needsAny && !u.needs?.some((n) => !known(s, n)) ? "ou" : "et")}.` : st.reason || "Pas encore possible.";
  return h("p", { class: "sv-alert" }, text);
}

/** What it came after in an earlier age: no arrow of the tree goes that far, so it is said here. */
function before(s: GameState, rules: Rules, u: UnlockDef, age: number): HTMLElement | null {
  const names = directParents(rules, u).flatMap((id) => {
    const p = unlockOf(rules, id)!, from = researchAge(rules)(p);
    return from < age && known(s, id) ? [`${p.name} (âge ${from})`] : [];
  });
  return names.length ? h("p", { class: "sv-says" }, `Vient après : ${names.join(", ")}.`) : null;
}

function footer(s: GameState, rules: Rules, u: UnlockDef, on: SideActions): HTMLElement[] {
  const st = statusOf(s, rules, u), start = { type: "research", unlock: u.id } as const;
  if (st.kind === "running") return [button("Arrêter (rien n’est perdu)", () => on.send({ type: "stopResearch" }), "sv-main", { stop: "1" })];
  if (st.kind === "line") {
    return [
      button("Retirer", () => on.send({ type: "unstudy", index: st.line! - 1 }), "", { unqueue: u.id }),
      button("Chercher maintenant", () => on.send(start), "sv-main sv-go", { start: u.id }),
    ];
  }
  if (st.kind === "possible") {
    if (!s.research) return [button("Chercher", () => on.send(start), "sv-main sv-go", { start: u.id })];
    const full = s.studies.length >= STUDY_LINE, next = button("Chercher ensuite", () => on.send({ type: "study", unlock: u.id }), "sv-main sv-go", { study: u.id }, full);
    if (full) next.title = `La file est pleine (${STUDY_LINE}).`;
    return [button("Maintenant", () => on.send(start), "", { start: u.id }), next];
  }
  if (st.kind === "known") {
    const can = placeable(s, rules), id = u.effects.builds?.find((b) => can.has(b)), b = rules.builds.find((x) => x.id === id);
    return b ? [button("Poser", () => on.build(b.id), "sv-main sv-go", { build: b.id })] : [];
  }
  if (st.later) {
    const goal = ageGoal(s, rules)?.researches.find((r) => r.state === "startable")?.id ?? s.research?.unlock;
    return goal ? [button("Voir quoi faire maintenant", () => on.pick(goal), "sv-main", { pick: goal })] : [];
  }
  const first = u.auto ? undefined : firstToDo(s, rules, u);
  return first ? [button("Y aller", () => on.pick(first.id), "sv-main", { pick: first.id })] : [];
}

function plainSide(s: GameState, rules: Rules, group: Group, b: BuildDef, on: SideActions): Side {
  const open = b.age <= s.age, can = placeable(s, rules).has(b.id);
  return {
    body: [
      head(buildUrl(b), b.name, state("plain", `Âge ${b.age} · sans recherche`)),
      h("p", { class: "sv-desc" }, !open ? `Elle vient avec l’âge ${b.age}.` : can ? "Rien à chercher : tu peux la poser." : `Elle vient avec : ${group.build.name}.`),
    ],
    foot: open && can ? [button("Poser", () => on.build(b.id), "sv-main sv-go", { build: b.id })] : [],
  };
}

/** What one of a piece gives, in words. */
function gives(rules: Rules, p: Piece): string[] {
  const g = p.kind.gives ?? {}, work = pieceBuild(rules, p), n = p.kind.seats;
  return [
    g.beds ? `${g.beds} lit${g.beds > 1 ? "s" : ""}` : "",
    g.hands ? `${g.hands} place${g.hands > 1 ? "s" : ""} de travail` : "",
    g.capacity ? `${g.capacity} places de réserve en plus` : "",
    work ? `Travail : ${work.name}` : "",
    g.grove ? "Des arbres à couper" : "",
    typeof n === "number" ? `${n} place${n > 1 ? "s" : ""} assise${n > 1 ? "s" : ""}` : "",
  ].filter(Boolean);
}

/** What it gives, said under what it is. */
const givesLine = (g: Gives | undefined): HTMLElement | null => g ? h("p", { class: "sv-brings" }, givesSign(g), givesName(g)) : null;

/** A piece with no research: what it is, its price in goods, what it gives, the quarter that opens it. */
function pieceSide(s: GameState, rules: Rules, p: Piece, on: SideActions): Side {
  const mark = kindOfPiece(p.build, p.kind);
  const open = known(s, p.quarter.id), told = gives(rules, p);
  return {
    body: [
      head(piecePicture(rules, p), p.kind.name, state(open ? "known" : "blocked", open ? `Morceau de ${p.build.name}` : `S’ouvre avec ${p.build.name}`)),
      h("p", { class: "sv-brings" }, mark && sign(mark, true), "Un morceau de quartier, sans recherche"),
      givesLine(givesOfKind(rules, p.kind)),
      p.kind.text ? h("p", { class: "sv-desc", title: p.kind.text }, sentence(p.kind.text)) : null,
      p.kind.cost.length ? squares(...p.kind.cost.map((c) => square({ url: iconUrl(c.id), text: String(c.n), title: `${nameOf(rules, c.id)} : ${c.n}` }))) : null,
      told.length ? h("div", { class: "sv-gains" }, h("h3", { class: "sv-h3" }, "Donne"), ...told.map((t) => h("div", { class: "sv-gain" }, h("b", {}, t)))) : null,
    ].filter((x) => !!x),
    foot: [button("Voir le quartier", () => on.pick(p.quarter.id), "sv-main", { pick: p.quarter.id })],
  };
}

export function sidePanel(s: GameState, rules: Rules, id: string, on: SideActions): Side {
  const piece = pieceOf(rules, id);
  if (piece) return pieceSide(s, rules, piece, on);
  const plain = plainPiece(rules, id);
  if (plain) return plainSide(s, rules, plain.group, plain.build, on);
  const u = unlockOf(rules, id);
  if (!u) return { body: [], foot: [] };
  const st = statusOf(s, rules, u), age = researchAge(rules)(u), home = groupOf(rules, u.id);
  const own = home?.id === u.id ? home : undefined, quarter = !!own || !!quarterBuild(rules, u);
  const brings = kindOf(rules, u), grown = homeOf(rules, u.id);
  // the piece's name is what the player looks for; the quests quote the research's
  const made = researchPiece(rules, u.id)?.kind.name, other = !!made && made.toLowerCase() !== shortName(u.name).toLowerCase();
  // a thing placed alone or grown in its quarter says both
  const where = !grown ? "" : !grown.alone ? `Fait partie de : ${grown.build.name}` : grown.alone.hidden ? `Pousse dans ${grown.build.name}.` : `Se pose seul, ou pousse dans ${grown.build.name}.`;
  const pieces = piecesOf(rules, u).map((t) => h("p", { class: "sv-says" }, `Nouveaux morceaux, ${t}`));
  return {
    body: [
      head(unlockPicture(rules, u), other ? made! : u.name, state(st.kind, `Âge ${age} · ${KIND_NAME[st.kind]}`)),
      other ? h("p", { class: "sv-says" }, `Recherche : ${u.name}`) : null,
      brings ? h("p", { class: "sv-brings" }, sign(brings, quarter || !!home || !!grown), quarter ? "Un quartier" : markName(brings)) : null,
      givesLine(givesOf(rules, u)),
      where || home && !quarter ? h("p", { class: "sv-says sv-partof" }, where || `Fait partie de : ${home!.build.name}`) : null,
      h("p", { class: "sv-desc", title: u.text }, sentence(u.text)),
      reason(s, rules, u),
      before(s, rules, u, age),
      ...(st.kind === "running" ? runningBlock(s, rules) : st.kind === "known" ? [] : [costSquares(s, rules, u)]),
      opens(s, rules, u, on),
      own ? groupFold(s, rules, own, on, pieces) : pieces.length ? fold("Nouveaux morceaux", on, ...pieces) : null,
    ].filter((x) => !!x),
    foot: footer(s, rules, u, on),
  };
}
