/** The player build serves the people's files beside the page (build-player.ts copies them). */
(globalThis as { __peopleFiles?: string }).__peopleFiles = "./people";
