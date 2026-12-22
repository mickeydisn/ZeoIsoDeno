/** Reading JSON of unknown shape. */

/** A JSON object: not null, not a list. */
export const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** A real number: not NaN, not infinite. */
export const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** `raw` as an object to read keys from: {} when it is not a JSON object. */
export const asRecord = (raw: unknown): Record<string, unknown> => (isObject(raw) ? raw : {});
