/** The three games, by their id in the apps menu (libs/web/appNav.ts and serve3d.ts, where their names are). Pure. */
export const GAMES = ["game-iso", "game-iso2", "game-3d"] as const;
export type GameId = typeof GAMES[number];
