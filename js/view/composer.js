// Kartu kosong untuk menulis tugas baru. Warnanya berubah selagi diketik,
// jadi langsung terlihat apa yang terbaca dari kalimatnya.

import { addDays, clock, describeDue, toDay } from "../dates.js";
import { $, autoGrow, el } from "../dom.js";
import { highlight, parseTask } from "../parse.js";
import { NEW_LABEL, TYPED_LABEL, fillLabels } from "./select.js";

const QUICK = [
  ["Hari ini", 0],
  ["Besok", 1],
  ["Lusa", 2],
];

export function createComposer({ getBoard, onSubmit, onNewLabel }) {
  const form = $("tulis");
  const input = $("tulis-judul");
  const select = $("tulis-matkul");
  const days = $("tulis-hari");
  const marks = $("tulis-tanda");
  const fresh = () => ({ label: undefined, due: undefined, skip: {} });
  // Pilihan yang diklik menang atas yang terbaca dari kalimat.
  let picked = fresh();

  const read = () => {
    const skip = {
      label: picked.label !== undefined || picked.skip.label,
      due: picked.due !== undefined || picked.skip.due,
    };
    const parsed = parseTask(input.value, { labels: getBoard().labels, now: new Date(), skip });
    return {
      ...parsed,
      label: picked.label !== undefined ? picked.label : parsed.label,
      due: picked.due !== undefined ? picked.due : parsed.due,
    };
  };

  function draw() {
    const { labels } = getBoard();
    const task = read();
    const label = labels.find(({ id }) => id === task.label);
    fillLabels(select, labels, task.label, task.newLabel);
    form.className = `composer folder ${label?.color ?? "abu"}`;
    form.classList.toggle("is-open", input.value !== "" || form.contains(document.activeElement));
    // Contohnya cukup sampai ada yang berhasil dikenali.
    $("tulis-bantuan").classList.toggle("is-learned", Boolean(label || task.newLabel || task.due));
    drawMarks(task);
    drawDays(task);
    autoGrow(input);
  }

  /** Kata yang dikenali ditandai stabilo, di balik tulisannya. */
  function drawMarks(task) {
    const parts = highlight(input.value, task.title);
    parts.forEach(([text, known], index) => {
      const tag = known ? "MARK" : "SPAN";
      const old = marks.children[index];
      // Elemen yang sama dipertahankan, supaya goresannya tidak mengulang tiap ketikan.
      if (old?.tagName === tag) old.textContent = text;
      else if (old) old.replaceWith(el(tag, {}, text));
      else marks.append(el(tag, {}, text));
    });
    while (marks.children.length > parts.length) marks.lastElementChild.remove();
  }

  let drawnDays = "";
  function drawDays(task) {
    const now = new Date();
    // Tombol yang diganti di tengah klik tidak pernah menerima kliknya, jadi hanya kalau berubah.
    const key = [toDay(now), task.due, task.time].join();
    if (key === drawnDays) return;
    drawnDays = key;

    if (task.due) {
      const said = describeDue(task, now);
      const text = said.state === "late" ? "Sudah lewat" : said.day;
      const clear = el("button", { class: "day is-chosen", type: "button", "data-clear": "" });
      clear.append(task.time ? `${text}, ${clock(task.time)}` : text, el("span", {}, "×"));
      clear.setAttribute("aria-label", `Deadline ${text}. Hapus deadline`);
      days.replaceChildren(clear);
      return;
    }
    const today = toDay(now);
    days.replaceChildren(
      ...QUICK.map(([name, ahead]) =>
        el("button", { class: "day", type: "button", "data-day": addDays(today, ahead) }, name),
      ),
      el(
        "label",
        { class: "day" },
        "Tanggal",
        el("input", {
          type: "date",
          id: "tulis-tanggal",
          min: today,
          "aria-label": "Pilih tanggal",
        }),
      ),
    );
  }

  days.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (button) {
      if (button.dataset.day) picked.due = button.dataset.day;
      else if (picked.due !== undefined) picked.due = undefined;
      else picked.skip.due = true;
      draw();
      input.focus();
    } else if (event.target.matches("input")) {
      event.target.showPicker?.();
    }
  });
  days.addEventListener("change", (event) => {
    if (!event.target.value) return;
    picked.due = event.target.value;
    draw();
    input.focus();
  });

  select.addEventListener("change", async () => {
    if (select.value === NEW_LABEL) {
      const id = await onNewLabel();
      if (id) picked.label = id;
    } else if (select.value !== TYPED_LABEL) {
      picked.label = select.value || null;
    }
    draw();
    input.focus();
  });

  input.addEventListener("input", () => {
    if (input.value === "") picked = fresh();
    draw();
  });
  input.addEventListener("keydown", (event) => {
    // Saat memakai IME, Enter berarti memilih huruf, bukan mengirim.
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      form.requestSubmit();
    } else if (event.key === "Escape") {
      input.value = "";
      picked = fresh();
      input.blur();
      draw();
    }
  });
  form.addEventListener("focusin", draw);
  form.addEventListener("focusout", (event) => {
    if (!form.contains(event.relatedTarget)) requestAnimationFrame(draw);
  });
  form.addEventListener("click", (event) => {
    if (event.target.closest("button, select, label")) return;
    input.focus();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const task = read();
    if (task.title === "") {
      form.animate(
        [{ translate: "0" }, { translate: "-6px" }, { translate: "6px" }, { translate: "0" }],
        180,
      );
      input.focus();
      return;
    }
    const from = form.getBoundingClientRect();
    input.value = "";
    picked = fresh();
    onSubmit(task, from);
    draw();
  });

  return {
    draw,
    focus() {
      // Di HP kartunya tersembunyi sebelum dipakai, dan yang tersembunyi tidak bisa difokus.
      form.classList.add("is-open");
      input.focus();
    },
  };
}
