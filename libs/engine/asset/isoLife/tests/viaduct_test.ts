import { assert } from "jsr:@std/assert@1";
import { VIADUCTS } from "../ways/viaduct.ts";

Deno.test("the road viaduct is paved as the stone path, the rail one is not", () => {
  const setts = (label: string) => VIADUCTS[label]().filter((f) => f.color === 0xc1c3c9).length;
  assert(setts("bridge_viaduct_mid_up2") > 20);
  assert(setts("bridge_viaduct_rail_up2") === 0);
});
