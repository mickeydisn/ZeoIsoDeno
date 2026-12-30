/** What is said of a building site, in the tooltip (play/screen/tips.ts) and in its window: the words of siteStatus.ts. */
import { type SiteHelper, siteKey, type SiteStatus, siteStatus } from "@iso-engine/game/sites/siteStatus.ts";
import { wordOf } from "@iso-engine/game/rules/lookup.ts";
import type { GameState, Placed, Rules, Stack } from "@iso-engine/game/types.ts";

/** What is still to bring (a stage: what neither the bag nor the reserves near have). */
export const lacking = (st: SiteStatus): Stack[] =>
  st.staged ? st.short : st.materials.map((m) => ({ id: m.id, n: m.need - m.brought })).filter((x) => x.n > 0);

export const amount = (rules: Rules, x: Stack): string => `${x.n} ${wordOf(rules, x.id)}`;

/** One line of state. */
export function stateLine(rules: Rules, st: SiteStatus): string {
  const lack = lacking(st), n = Math.round(st.progress * 100);
  if (lack.length) return `Il manque : ${lack.map((x) => amount(rules, x)).join(", ")}`;
  if (st.staged) return `Tout est là pour l'étape ${st.stage!.n} sur ${st.stage!.of}`;
  if (st.state === "building") return `En construction : ${n} %`;
  return n ? `Chantier : ${n} %` : "Tout est là, reste à bâtir";
}

/** What one of those who work at the site does. */
export function helperDoes(rules: Rules, h: SiteHelper): string {
  if (h.doing === "fetch") return `va chercher : ${wordOf(rules, h.item!)}`;
  if (h.doing === "haul") return `apporte ${amount(rules, { id: h.item!, n: h.n ?? 0 })}`;
  return h.doing === "walk" ? "arrive pour bâtir" : h.doing === "wait" ? "attend les matériaux" : "construit";
}

/** One line about the people. Empty: nothing to say (the feast). */
export function peopleLine(rules: Rules, st: SiteStatus): string {
  const [first, ...more] = st.helpers;
  if (first) {
    if (more.length && st.helpers.every((h) => h.doing === "build")) return `${st.helpers.length} habitants construisent`;
    return `${first.name} ${helperDoes(rules, first)}${more.length ? ` (+${more.length})` : ""}`;
  }
  switch (st.state) {
    case "empty":
      return "Personne ne vient : pas encore d'habitant";
    case "nobody":
      return "Personne ne vient : aucun habitant libre";
    case "busy":
      return "Personne ne vient : tous occupés ailleurs";
    case "far":
      return "Personne ne vient : trop loin, sans sentier";
    case "missing":
      return st.staged ? "Pas assez dans le sac et les réserves proches" : `Rien dans les réserves : ${st.short.map((x) => wordOf(rules, x.id)).join(", ")}`;
    case "ready":
      return "Un habitant libre va venir";
    default:
      return "";
  }
}

/** What the player can do about it. Empty: nothing to do. */
export function adviceLine(st: SiteStatus): string {
  switch (st.state) {
    case "empty":
      return "Tiens le clic sur le chantier pour bâtir toi-même.";
    case "nobody":
      return "Retire quelqu'un d'un atelier, ou bâtis une hutte.";
    case "busy":
      return "Ils viendront quand ils auront fini.";
    case "far":
      return "Trace un sentier d'une hutte jusqu'ici.";
    case "missing":
      if (st.staged) return "Mets-en dans une réserve proche (30 cases) ou dans ton sac.";
      return st.short.some((x) => st.materials.find((m) => m.id === x.id)!.inBag > 0) ? "Donne-le de ton sac." : "Récolte ou fabrique ce qui manque.";
    default:
      return "";
  }
}

/** `siteStatus`, asked again only when the site changes (at most once a game second for the rest). */
export function siteMemo(): (s: GameState, rules: Rules, p: Placed) => SiteStatus | null {
  let key = "", last: SiteStatus | null = null, of: GameState | null = null;
  return (s, rules, p) => {
    const next = siteKey(s, p);
    if (next !== key || of?.paths !== s.paths) key = next, last = siteStatus(s, rules, p);
    of = s;
    return last;
  };
}
