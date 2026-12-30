import { serveMayor } from "../../../../../../iso-game/page/mayorWorker.ts"; // the mayor thinks in this thread
import { townSizes } from "../land/earthThings.ts";

serveMayor(townSizes);
