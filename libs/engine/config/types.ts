/**
 * Shapes shared by the config store (server), its routes and the web client.
 * Browser-safe.
 */
import type { ConfigDomainId } from "./pipeline.ts";

/**
 * Revision of a config: a hash of its text as written on disk (of its parts
 * in order, for a folder config). Same text, same rev; null: no such config.
 */
export type ConfigRev = string;

/** One config as the store serves it. */
export interface ConfigEntry<T = unknown> {
  domain: ConfigDomainId;
  name: string;
  rev: ConfigRev;
  /** The parsed JSON (a folder config: { part: parsed JSON }). */
  value: T;
}

/**
 * What happened, as sent to every listener:
 *  - put:    the config was created or its text changed (rev: the new one);
 *  - delete: the config is gone (rev: null);
 *  - build:  the pipeline rebuilt what the config makes (its images: `files`),
 *            or checked it (`issues`), because of `cause`;
 *  - impact: the config did not change, but something it reads did (`cause`):
 *            what it means may have changed (read it again, redraw);
 *  - error:  the pipeline could not build the config (`error`);
 *  - run:    the pipeline starts (`phase` start, `keys`: what it will look at)
 *            or ends (`phase` done) a run;
 *  - resync: the listener may have missed changes (the web client lost the
 *            server, then found it again): read again what you show.
 */
export interface ConfigChange {
  /** Order of the change on the server (0 for a resync made by the client). */
  seq: number;
  kind: "put" | "delete" | "build" | "impact" | "error" | "run" | "resync";
  /** Empty for a run and a resync. */
  domain: ConfigDomainId | "";
  name: string;
  rev: ConfigRev | null;
  /** store: written through the store; disk: seen on disk (another program, a hand edit, an old route); pipeline: build, impact, error, run. */
  source: "store" | "disk" | "client" | "pipeline";
  /** Id of the web client that wrote it through the store, if it said (X-Config-Client header). */
  by?: string;
  /** build, impact, error: the change that started the run ("<domain>/<name>", "image <path>", "startup", "request"). */
  cause?: string;
  /** build: the files written or removed, relative to the repository root. */
  files?: string[];
  /** build: problems found (a missing sheet, a row beyond the sheet...). */
  issues?: string[];
  error?: string;
  phase?: "start" | "done";
  /** run (start): the configs the run looks at, as "<domain>/<name>". */
  keys?: string[];
}

/** Header a web client sends with its writes, so it can tell its own changes from the others'. */
export const CONFIG_CLIENT_HEADER = "X-Config-Client";

/** Base URL of the store's routes (lib/server/config/routes.ts). */
export const CONFIG_API = "/api/config";

/** FNV-1a (32 bits) of `text`, as 8 hex digits: the rev of a config. */
export function configRev(text: string): ConfigRev {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** The rev of a folder config: its parts' texts in order (a missing part counts as empty). */
export const folderRev = (parts: readonly string[], texts: Record<string, string>): ConfigRev =>
  configRev(parts.map((p) => texts[p] ?? "").join("\u0000"));

/** What one pipeline run did (GET /api/config/pipeline, POST /api/config/build). */
export interface RunReport {
  cause: string;
  /** Configs looked at ("domain/name"). */
  keys: string[];
  /** Per config: files written or removed. */
  built: Record<string, string[]>;
  /** Per config: problems found. */
  issues: Record<string, string[]>;
  /** Configs told that something they read changed. */
  impacted: string[];
  errors: Record<string, string>;
  ms: number;
}
