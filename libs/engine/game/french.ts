/** Names of things inside a French sentence: a small letter, and "de" or "d'". Pure. */

/** "Acier" -> "acier". A name with a capital inside or a digit (a code, an acronym) stays. */
export const small = (name: string): string => /^[A-ZÀ-ÝŒ]([^A-Z0-9]|$)/.test(name) ? name[0].toLowerCase() + name.slice(1) : name;

/** The names in h that take "d'" and "l'"; the others ("hache", "hutte", "hublot") keep "de". */
const MUTE_H = /^h(erb|uil|orlog|ôtel|ôpital|élic|uître|abit|omme|ameç)/i;

/** "Acier" -> "d'acier", "Bois" -> "de bois". */
export const ofThing = (name: string): string => /^[aàâeéèêëiîïoôuùûyœ]/i.test(name) || MUTE_H.test(name) ? `d'${small(name)}` : `de ${small(name)}`;

/** The names of things among the holes of a text; the others are names of people and places, or numbers. */
const THINGS = new Set(["item", "build", "what", "items"]);

/** The holes `{x}` of a text filled: a thing in the middle of a sentence is written as above. */
export const fillFrench = (text: string, vars: Record<string, string | number>): string =>
  text.replace(/(\b[Dd]e )?\{(\w+)\}/g, (_, de = "", k: string, at: number) => {
    if (!(k in vars)) return de;
    const v = String(vars[k]);
    if (!THINGS.has(k)) return de + v;
    if (de) return de[0] === "D" ? ofThing(v)[0].toUpperCase() + ofThing(v).slice(1) : ofThing(v);
    // the first word of the text or of a sentence keeps its capital
    return /(^|[.!?] )$/.test(text.slice(0, at)) ? v : small(v);
  });
