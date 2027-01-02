/// <reference lib="dom" />
/** Le client de l'API des règles (libs/server/rules/gameRulesRoutes.ts). Les écritures sont signées (configClient). */
import { fetchJson } from "./http.ts";
import { configClient } from "./configClient.ts";

// deno-lint-ignore no-explicit-any
export type Doc = Record<string, any>;

export interface ServerState {
  /** Un fichier par âge. */
  rules: Record<string, string>;
  /** Les noms des bâtiments (domaine building-config). */
  buildings: string[];
  /** Les noms des bâtiments qui ont une vue 3D. */
  looks: string[];
}

export interface LoadedRules {
  name: string;
  rev: string;
  value: Doc;
  problems: string[];
}

const API = "/game-rules/api";

export const fetchState = (): Promise<ServerState> => fetchJson(`${API}/state`, { cache: "no-store" });

export const fetchRules = (name: string): Promise<LoadedRules> =>
  fetchJson(`${API}/configs/${encodeURIComponent(name)}`, { cache: "no-store" });

/** Écrit le fichier. `rev` : celle qu'on a lue (409 si le fichier a changé depuis). Le serveur refuse un fichier faux, avec une phrase. */
export const saveRules = (name: string, value: Doc, rev: string): Promise<{ saved: string; changed: boolean; rev: string; value: Doc }> =>
  fetchJson(`${API}/configs/${encodeURIComponent(name)}`, configClient.sign({
    method: "PUT",
    headers: { "Content-Type": "application/json", "If-Match": `"${rev}"` },
    body: JSON.stringify(value),
  }));
