// Pilihan mata kuliah memakai <select> asli, jadi keyboard, pembaca layar, dan
// pemilih bawaan HP langsung bekerja. Browser yang mendukung menampilkan warnanya.

import { el } from "../dom.js";

export const NEW_LABEL = "+";
export const TYPED_LABEL = "?";

const swatch = (color) => el("span", { class: `swatch ${color}`, "aria-hidden": "true" });
const drawn = new WeakMap();

/** `typed` adalah mata kuliah baru yang baru diketik dan belum tersimpan. */
export function fillLabels(select, labels, chosen, typed = null) {
  // Mengganti isinya saat pilihannya terbuka akan menutupnya, jadi hanya kalau berubah.
  const key = JSON.stringify([labels, typed]);
  if (drawn.get(select) !== key) {
    drawn.set(select, key);
    select.replaceChildren(
      ...(typed ? [el("option", { value: TYPED_LABEL }, swatch("abu"), `${typed} (baru)`)] : []),
      el("option", { value: "" }, swatch("abu"), "Tanpa mata kuliah"),
      ...labels.map(({ id, name, color }) => el("option", { value: id }, swatch(color), name)),
      el("option", { value: NEW_LABEL }, "Tambah mata kuliah…"),
    );
  }
  select.value = typed ? TYPED_LABEL : (chosen ?? "");
}
