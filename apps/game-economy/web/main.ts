/// <reference lib="dom" />
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { EconomyPage } from "./app.ts";

void new EconomyPage().start();
mountAppNav("game-economy");
