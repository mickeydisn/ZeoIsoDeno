/** One short card when a system opens during play. A card read is remembered in the browser and never comes back. */
import { visitNow } from "@iso-engine/game/towns/visits.ts";
import { needOf } from "@iso-engine/game/current/current.ts";
import { townsOpen } from "@iso-engine/game/towns/towns.ts";
import type { GameState, PathKind, Rules } from "@iso-engine/game/types.ts";
import { openKinds } from "../build/pathKinds.ts";
import { gameStore } from "../games/packedStore.ts";

export const HELP_KEY = "zeoiso-aides-vues";

export interface Help {
  id: string;
  title: string;
  text: string;
  open(s: GameState, rules: Rules): boolean;
}

const kind = (k: PathKind) => (s: GameState, rules: Rules) => openKinds(rules, s.age, s.unlocks).includes(k);

export const HELPS: Help[] = [
  { id: "tools", title: "De meilleurs outils", text: "Chaque âge a ses outils, à fabriquer à la dalle : plus rapides, ils donnent plus ou atteignent plus loin. Un poste peut en recevoir un jeu : ouvre-le.", open: (s) => s.tools.length > 3 },
  { id: "visit", title: "De la visite", text: "Parfois quelqu'un passe (en haut à gauche). Tu peux dire oui, ou le laisser repartir : tu ne perds rien.", open: (s) => !!visitNow(s) },
  { id: "gravel", title: "Le gravier", text: "Casse de la pierre en gravier, puis reprends l'outil sentier : un chemin un peu plus rapide. Repasse sur un sentier pour l'améliorer.", open: (s, r) => s.age <= 3 && kind("gravel")(s, r) },
  { id: "needs", title: "Le village a des besoins", text: "Manger, dormir près du travail, avoir chaud. S'il en manque, chacun travaille moins vite : le bandeau du haut le dira.", open: (s, r) => s.age >= (r.settings.needsFrom ?? Infinity) },
  { id: "night", title: "La nuit tombe aussi sur le travail", text: "Loin de toute lumière, on travaille lentement la nuit. Pose des lampes près des postes et des ateliers.", open: (s, r) => s.age >= (r.settings.nightFrom ?? Infinity) },
  { id: "rail", title: "Les rails", text: "Reprends l'outil sentier et change de sorte : sur des rails, les porteurs vont plus vite et portent plus.", open: kind("rail") },
  { id: "belt", title: "Les tapis roulants", text: "Trace-les du départ vers l'arrivée : ils portent les pièces tout seuls, avec du courant à un bout. Une ligne qui part à côté d'une autre prend une pièce sur deux ; qui finit à côté, les lui donne. Pleine, elle s'arrête. Trace à travers un chemin ou un bâtiment : il passe dessous.", open: kind("belt") },
  { id: "strap", title: "Les courroies", text: "Trace-les du départ vers l'arrivée : elles portent les pièces lentement, sans courant. Elles se partagent et se rejoignent. Un bras pose les pièces dans les machines. Trace à travers un chemin ou un bâtiment : il passe dessous.", open: kind("strap") },
  { id: "power", title: "Le courant", text: "À partir de l'âge 5, chaque quartier a besoin de courant. Des générateurs dans les ateliers le produisent. Tire une ligne électrique au-dessus des routes pour l'amener aux autres quartiers ; la voie du train le porte aussi. Un quartier alimenté allume sa lampe. La carte (couche Courant) montre qui en manque.", open: (s, r) => s.placed.some((p) => p.built && (needOf(r, p) > 0 || !!r.builds.find((b) => b.id === p.build)?.power)) },
  { id: "streets", title: "Des rues", text: "Pose une maison près d'un chemin : elle se tourne vers lui et s'aligne.", open: (s, r) => Object.keys(s.paths).length >= 4 && s.placed.some((p) => r.builds.find((b) => b.id === p.build)?.role === "house") },
  { id: "towns", title: "D'autres villes", text: "Ouvre la carte, clique un endroit déjà vu, fonde une ville. Une liaison lui apporte ce qu'il faut pour grandir.", open: townsOpen },
  { id: "launch", title: "Le pas de tir", text: "Répare les pièces de la capsule, dépose tout dans le pas de tir, puis lance. La fenêtre Lancement dit où trouver ce qui manque.", open: (s, r) => !!r.launch && s.placed.some((p) => p.built && r.builds.find((b) => b.id === p.build)?.role === "launchpad") },
];

export function nextHelp(s: GameState, rules: Rules, seen: ReadonlySet<string>): Help | undefined {
  return HELPS.find((x) => !seen.has(x.id) && x.open(s, rules));
}

/** Which card asks to be read; the left column of the page draws it. */
export class HelpCard {
  private wait = 0;
  private help: Help | null = null;
  private quiet = false;
  /** By game: what was there when it was first seen. Nothing new: no card. */
  private old = new Map<string, Set<string>>();

  /** The card asking to be read, or null. */
  get current(): Help | null {
    return this.quiet ? null : this.help;
  }

  /** "Compris": not shown again. */
  understood(): void {
    if (!this.help) return;
    gameStore().setItem(HELP_KEY, [...this.seen(), this.help.id].join(","));
    this.help = null;
    this.wait = 0;
  }

  /** `quiet`: the tutorial is speaking, no card then. One card at a time. */
  update(s: GameState, rules: Rules, dt: number, quiet = false): void {
    this.quiet = quiet;
    const key = `${s.seed}:${s.world?.id ?? ""}:${s.planet ?? ""}`;
    let old = this.old.get(key);
    if (!old) {
      this.old.set(key, old = new Set(HELPS.filter((x) => x.open(s, rules)).map((x) => x.id)));
      if (this.help && old.has(this.help.id)) this.help = null;
    }
    if (quiet) return;
    this.wait -= dt;
    if (this.wait > 0 || this.help) return;
    this.wait = 2;
    this.help = nextHelp(s, rules, new Set([...this.seen(), ...old])) ?? null;
  }

  private seen(): Set<string> {
    return new Set((gameStore().getItem(HELP_KEY) ?? "").split(",").filter(Boolean));
  }
}
