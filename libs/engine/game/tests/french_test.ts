/** Names of things inside the sentences the player reads. */
import { assertEquals } from "@std/assert";
import { fillFrench, ofThing, small } from "../french.ts";

Deno.test("french: de or d', a small letter inside a sentence, the capital kept at its start", () => {
  assertEquals(["Acier", "Bois", "Encre", "Huile", "Hache de fer", "Œuf", "Épi"].map(ofThing), ["d'acier", "de bois", "d'encre", "d'huile", "de hache de fer", "d'œuf", "d'épi"]);
  assertEquals([small("Plaque de coque"), small("SNCF"), small("R2")], ["plaque de coque", "SNCF", "R2"]);
  const v = { item: "Acier", need: 3, have: 1, build: "Four à briques", name: "Éric" };
  assertEquals(fillFrench("Pas assez de {item} : il en faut {need}, tu en as {have}.", v), "Pas assez d'acier : il en faut 3, tu en as 1.");
  assertEquals(fillFrench("{item} : une réserve en a. {build} attend.", v), "Acier : une réserve en a. Four à briques attend.");
  assertEquals(fillFrench("Pose un {build}, dit {name} : {missing}", v), "Pose un four à briques, dit Éric : ");
});
