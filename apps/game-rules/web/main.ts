/// <reference lib="dom" />
/**
 * Éditeur des règles du jeu : point d'entrée de la page.
 * Empaqueté à la demande par serve.ts (GET /game-rules/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { mountHelpToggle, rememberSections } from "../../../libs/web/appShell.ts";
import { RulesApp } from "./app.ts";

void new RulesApp().start();
mountAppNav("game-rules");
mountHelpToggle("game-rules", undefined, "Aide");
rememberSections("game-rules");
