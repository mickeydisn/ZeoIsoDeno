/** Les types de la page. Le document est le JSON du fichier, pas un type précis : la page garde les champs qu'elle ne connaît pas. */
// deno-lint-ignore no-explicit-any
export type Doc = Record<string, any>;
// deno-lint-ignore no-explicit-any
export type Row = Record<string, any>;

export interface ServerState {
  /** Un fichier par âge. */
  rules: Record<string, string>;
  /** Les noms du domaine generator-building. */
  buildings: string[];
  /** Les noms du domaine asset-voxel-building. */
  looks: string[];
}

export interface LoadedRules {
  name: string;
  rev: string;
  value: Doc;
  problems: string[];
}

export type SectionId =
  | "items" | "recipes" | "harvest" | "builds" | "unlocks" | "objectives" | "ages" | "settings" | "texts" | "chain" | "all";
