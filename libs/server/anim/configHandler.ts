/** How the store checks and formats the animation variants. */
import { DEFAULT_VARIANT, defaultVariant, formatVariant, normalizeVariant, validateVariant } from "@iso-engine/generator/anim/model.ts";
import { joinErrors } from "../config/handler.ts";
import type { DomainHandler } from "../config/store.ts";

const animVariants: DomainHandler = {
  prepare(name, value) {
    const errors = validateVariant(name, value);
    if (errors.length) return { error: joinErrors(errors) };
    const variant = normalizeVariant(value, name);
    variant.name = name;
    return { text: formatVariant(variant) };
  },
  seeds: { [DEFAULT_VARIANT]: () => formatVariant(defaultVariant()) },
  locked: [DEFAULT_VARIANT],
};

export const ANIM_HANDLERS = { "generator-animation": animVariants };
