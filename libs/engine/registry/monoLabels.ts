/**
 * The sheet labels of the monorail drawings, without the 3D kit (monorailKit.ts): for each kit, its drawings in the
 * order of the album, each with the height units it is cut in ("droite:01": slices 0 and 1). Pure.
 */

import { DEPOT_DRAWINGS } from "./monoDepotLabels.ts";

export type MonoKit = "sol" | "cotes" | "voie" | "pylones" | "feux" | "feux_diagonale" | "locomotives" | "conteneurs" | "conteneur" | "gares" | "arrets" | "galerie" | "depots";

const LOOK = ["wall", "door", "corner", "inner-corner", "inside", "single", "single-door", "corner-door"];

const signals = (suffix: string): string =>
  ["bloc", "entree", "sortie", "chemin", "sens"].flatMap((k) => ["vert", "rouge"].map((c) => `${k}_${c}_sol${suffix}:0 ${k}_${c}_haut${suffix}:01`)).join(" ");
/** A car on every heading and climb; `down`: an engine also goes down nose first. */
const cars = (name: string, flat: string, down = false): string =>
  [...Array.from({ length: 8 }, (_, n) => `cap_${String(n).padStart(2, "0")}:${flat}`), ...["montee", "montee_douce", ...(down ? ["descente", "descente_douce"] : [])].map((p) => `${p}:${p === "montee_douce" ? flat : "12"}`)]
    .map((p) => `${name}_${p}`).join(" ");
const cells = (name: string, w: number, slices: string): string => slices.split(" ").map((s, k) => `${name}_${k % w}${Math.floor(k / w)}:${s}`).join(" ");

export const MONO_DRAWINGS: Record<MonoKit, string> = {
  sol: "droite:0 virage:0 diagonale:0 raccord_gauche:0 raccord_droite:0 pente_seule:0 pente_debut:0 pente_milieu:0 pente_fin:0 aiguille:0 aiguille_x:0 croisement:0 terminus:0 rampe_1:0 rampe_2:0 rampe_3:01 passage_ouvert:01 passage_ferme:0",
  cotes: "pente_seule_cachee:0 pente_debut_cachee:0 pente_milieu_cachee:0 pente_fin_cachee:0 talus_seule_cache:0 talus_debut_cache:0 talus_milieu_cache:0 talus_fin_cache:0 talus_seule:0 talus_debut:0 talus_milieu:0 talus_fin:0 rampe_seule:01 rampe_debut:01 rampe_milieu:01 rampe_fin:01 pylone_droit_1:01 pylone_droit_2:01 pylone_gauche_1:01 pylone_gauche_2:01 pylone_droite_1:01 pylone_droite_2:01",
  voie: "droite:1 virage:1 diagonale:1 raccord_gauche:1 raccord_droite:1 pente_seule:1 pente_debut:1 pente_milieu:1 pente_fin:1 aiguille:1 aiguille_x:1 croisement:1 terminus:01",
  pylones: "droite:01 virage:01 diagonale:01 raccord_gauche:01 raccord_droite:01 pente_seule:01 pente_debut:01 pente_milieu:01 pente_fin:01 aiguille:01 aiguille_x:01 croisement:01 terminus:01 droite_haute_1:01 virage_haut_1:01 diagonale_haute_1:01 droite_haute_2:01 virage_haut_2:01 diagonale_haute_2:01",
  feux: signals(""),
  feux_diagonale: signals("_diagonale"),
  locomotives: cars("locomotive", "12", true),
  conteneurs: cars("conteneurs", "1"),
  conteneur: cars("conteneur", "1"),
  gares: `${cells("gare", 3, "012 012 012 0123 0123 0123")} ${cells("terminus", 3, "012 012 012 0123 0123 0123")}`,
  arrets: cells("arret", 2, "012 012 0123 012"),
  galerie: "poteau_3:0 poteau_4:01 poteau_5:01 cadre_3:0 cadre_4:1 cadre_5:1",
  depots: DEPOT_DRAWINGS,
};

const known = new Map<string, { label: string; slice: number }[]>();
for (const [kit, list] of Object.entries(MONO_DRAWINGS)) {
  list.split(" ").forEach((entry, i) => {
    const [name, slices] = entry.split(":");
    known.set(`${kit}/${name}`, [...slices].map((s) => ({ label: `3d-monorail_${kit}_${LOOK[Math.floor(i / 3)]}_${i % 3}_${s}`, slice: Number(s) })));
  });
}

/** The pictures of a drawing, one a height unit (`slice`, from the ground of the drawing). None: no such drawing. */
export const monoSlices = (kit: MonoKit, name: string): { label: string; slice: number }[] => known.get(`${kit}/${name}`) ?? [];

/** One picture of each sheet: ask them before a train comes into sight, or its cars arrive late. */
export const MONO_PICTURES: string[] = Object.entries(MONO_DRAWINGS).map(([kit, list]) => monoSlices(kit as MonoKit, list.split(":")[0])[0].label);
