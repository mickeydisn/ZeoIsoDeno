/** Les types de la page. Le document est le JSON du fichier, pas un type précis : la page garde les champs qu'elle ne connaît pas. */
import type { Doc } from "../../../libs/web/gameRulesApi.ts";
export type { Doc, LoadedRules, ServerState } from "../../../libs/web/gameRulesApi.ts";
// deno-lint-ignore no-explicit-any
export type Row = Record<string, any>;

/** A section of the page: a top-level key of the file, or "chain" / "file". */
export type SectionId = string;
