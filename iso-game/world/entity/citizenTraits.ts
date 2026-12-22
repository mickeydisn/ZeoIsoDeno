/** The names and traits a citizen can have (the data is in traits/). */
import { CHARACTER_TRAITS } from "./traits/characterTraits.ts";
import { ODD_TRAITS } from "./traits/oddTraits.ts";

export { CITIZEN_NAME } from "./traits/citizenName.ts";

export const CITIZEN_TRAIS = { ...CHARACTER_TRAITS, ...ODD_TRAITS };
