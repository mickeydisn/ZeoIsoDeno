/** The games the asset tools speak of, by their id in the apps menu (libs/web/appNav.ts, where their names are). Pure. */
export const GAMES = ["game-iso2"] as const;
export type GameId = typeof GAMES[number];
