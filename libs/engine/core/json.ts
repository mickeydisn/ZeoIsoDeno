/** Reading JSON of unknown shape. */

/** A JSON object: not null, not a list. */
export const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
