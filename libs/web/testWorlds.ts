/** What the two pages say of a test world (libs/server/play/testWorlds.ts). */
import type { LandWorlds } from "../server/play/testWorlds.ts";

export const roundName = (l: LandWorlds) => `${l.round}${l.commit ? ` (${l.commit})` : ""}`;

export const worldFacts = ({ latest }: LandWorlds): string =>
  latest ? `âge ${latest.age}, jour ${latest.day}, ${latest.people} habitants, ${new Date(latest.date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}` : "en cours d'écriture";

export const byRound = (lands: LandWorlds[]): LandWorlds[][] => [...Map.groupBy(lands, (l) => l.round).values()];

export const reportLink = (id: string) => `/game-mayor/?onglet=historique&partie=${encodeURIComponent(`monde:${id}`)}`;
export const mapLink = (id: string) => `/game-world/#${encodeURIComponent(`test:${id}`)}`;
/** Opens a copy of it in the game. */
export const gameLink = (id: string) => `/game-iso2/?monde=${encodeURIComponent(id)}&direct`;
