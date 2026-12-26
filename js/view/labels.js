// Daftar mata kuliah: ganti nama, warna, tambah, dan hapus.

import { addLabel, newId, removeLabel, updateLabel } from "../board.js";
import { $, closeFromOutside, el } from "../dom.js";
import { COLORS } from "../labels.js";

export function createLabelDialog({ store, onClose }) {
  const dialog = $("matkul");
  const list = $("matkul-daftar");
  const input = $("matkul-baru");
  let start = null;
  let created = null;
  let resolve = null;

  function draw() {
    list.replaceChildren(
      ...store.board.labels.map((label) => {
        const color = el(
          "select",
          { "aria-label": `Warna ${label.name}`, class: label.color },
          ...COLORS.map((value) =>
            el(
              "option",
              { value },
              el("span", { class: `swatch ${value}`, "aria-hidden": "true" }),
              value[0].toUpperCase() + value.slice(1),
            ),
          ),
        );
        color.value = label.color;
        color.addEventListener("change", () => {
          row.className = color.value;
          color.className = color.value;
          store.preview(updateLabel(store.board, label.id, { color: color.value }));
        });

        const name = el("input", {
          value: label.name,
          maxlength: 60,
          "aria-label": "Nama mata kuliah",
        });
        name.addEventListener("change", () => {
          store.preview(updateLabel(store.board, label.id, { name: name.value.trim() }));
          name.value = store.board.labels.find(({ id }) => id === label.id).name;
        });

        const remove = el("button", { type: "button", "aria-label": `Hapus ${label.name}` }, "×");
        remove.addEventListener("click", () => {
          store.preview(removeLabel(store.board, label.id));
          draw();
          input.focus();
        });
        const row = el("li", { class: label.color }, name, color, remove);
        return row;
      }),
    );
  }

  function add() {
    const name = input.value.trim();
    if (!name) return;
    input.value = "";
    created = newId();
    store.preview(addLabel(store.board, name, created));
    draw();
    input.scrollIntoView({ block: "nearest" });
  }
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    const pick = resolve;
    add();
    if (pick && created) dialog.close();
  });
  input.addEventListener("change", add);

  closeFromOutside(dialog);
  dialog.addEventListener("close", () => {
    onClose({ start });
    resolve?.(created);
    resolve = null;
  });

  function show() {
    start = store.board;
    created = null;
    input.value = "";
    draw();
    dialog.showModal();
  }

  return {
    open() {
      show();
      dialog.focus();
    },
    /** Dipanggil dari formulir tugas: tutup begitu satu mata kuliah ditambahkan. */
    create() {
      show();
      input.focus();
      return new Promise((done) => {
        resolve = done;
      });
    },
  };
}
