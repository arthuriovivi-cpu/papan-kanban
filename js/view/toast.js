import { $, el } from "../dom.js";

let timer;

/** Kabar singkat di bawah layar, dengan satu tindakan kalau perlu. Tanpa teks, kabarnya ditutup. */
export function toast(text, action, { stays = false } = {}) {
  const box = $("kabar");
  clearTimeout(timer);
  const hide = () => {
    clearTimeout(timer);
    box.classList.remove("is-shown");
    timer = setTimeout(() => box.replaceChildren(), 200);
  };
  if (text === null) {
    hide();
    return;
  }
  const wait = () => {
    clearTimeout(timer);
    if (!stays) timer = setTimeout(hide, 6000);
  };

  const button = action && el("button", { type: "button" }, action.label);
  button?.addEventListener("click", () => {
    hide();
    action.run();
  });
  box.replaceChildren(el("span", {}, text), ...(button ? [button] : []));
  box.classList.add("is-shown");
  // Jangan menghilang saat tombolnya sedang dituju.
  box.onpointerenter = () => clearTimeout(timer);
  box.onpointerleave = wait;
  box.onfocusin = () => clearTimeout(timer);
  box.onfocusout = wait;
  wait();
}
