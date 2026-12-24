/// <reference lib="dom" />
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { GraphPage } from "./app.ts";

void new GraphPage().start();
mountAppNav("game-rules-graph");
