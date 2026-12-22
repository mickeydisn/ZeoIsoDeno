/** The control of one setting: a range with its value, a colour, or an area the section fills. */
import { el } from "./dom.ts";
import type { ParamConfig } from "./types.ts";

export const buildParam = (
  param: ParamConfig,
  scope: string,
  value: number | string,
  onInput: (value: number | string) => void,
): HTMLElement => {
  const wrapper = el("div", { class: "hm-param", "data-param-id": param.id, "data-param-scope": scope });
  const label = param.label ?? param.id;

  if (param.type === "range") {
    const header = el("div", { class: "hm-param-header" },
      el("span", { class: "hm-param-title" }, label),
      el("span", { class: "hm-param-value" }, String(value)),
    );
    const input = el("input", {
      type: "range",
      title: label,
      "aria-label": label,
      min: String(param.min ?? 0),
      max: String(param.max ?? 1),
      step: String(param.step ?? 1),
      value: String(value),
    });
    input.addEventListener("input", () => {
      setParamValue(wrapper, input.value);
      onInput(parseFloat(input.value));
    });
    wrapper.append(header, input);
  } else if (param.type === "color") {
    const input = el("input", { type: "color", title: label, "aria-label": label, value: String(value) });
    input.addEventListener("input", () => onInput(input.value));
    wrapper.append(input);
  } else {
    wrapper.append(el("div", { class: "hm-param-div" }));
  }
  return wrapper;
};

/** Show a value in a control built by `buildParam`. */
export const setParamValue = (wrapper: HTMLElement, value: number | string) => {
  const input = wrapper.querySelector("input");
  if (input) input.value = String(value);
  const readout = wrapper.querySelector(".hm-param-value");
  if (readout) readout.textContent = String(value);
};
