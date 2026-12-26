// Map yang dibuka: semua rincian satu tugas. Tidak ada tombol simpan, karena
// tiap perubahan langsung tersimpan dan bisa diurungkan sekaligus.

import { COLUMNS, columnOf, moveTask, updateTask } from "../board.js";
import { clock, longDay } from "../dates.js";
import { $, autoGrow, closeFromOutside, el, setText } from "../dom.js";
import { SETTLE, isCalm } from "./motion.js";
import { NEW_LABEL, fillLabels } from "./select.js";

export function createDetail({ store, onNewLabel, onRemove, onClose }) {
  const dialog = $("detail");
  const folder = $("detail-form");
  const cover = $("detail-sampul");
  const title = $("detail-judul");
  const label = $("detail-matkul");
  const date = $("detail-tanggal");
  const time = $("detail-jam");
  const note = $("detail-catatan");
  const steps = $("detail-langkah");
  const newStep = $("detail-langkah-baru");
  let id = null;
  let start = null;
  let shape = null; // letak map yang terbuka, tempat mulai terbang saat ditutup

  const task = () => store.board.tasks[id];
  const patch = (fields) => store.preview(updateTask(store.board, id, fields));

  const places = COLUMNS.map(({ id: column, name }) => {
    const input = el("input", { type: "radio", name: "posisi", value: column });
    input.addEventListener("change", () => {
      const [before] = store.board.columns[column];
      store.preview(moveTask(store.board, id, column, { before }));
    });
    $("detail-posisi").append(el("label", {}, input, el("span", {}, name)));
    return input;
  });

  /** `from` adalah letak kartunya di papan, tempat mapnya muncul. */
  function open(taskId, from) {
    id = taskId;
    start = store.board;
    const { due, time: at, note: text } = task();
    title.value = task().title;
    date.value = due ?? "";
    time.value = at ?? "";
    note.value = text;
    newStep.value = "";
    for (const input of places) input.checked = input.value === columnOf(store.board, id);
    drawLabel();
    drawDue();
    drawSteps();
    dialog.showModal();
    // Di HP, langsung fokus ke judul akan memunculkan keyboard dan menutupi separuh isinya.
    dialog.focus();
    autoGrow(title);
    autoGrow(note);
    dialog.querySelector(".paper").scrollTop = 0;
    unfold(from);
  }

  /** Map membesar dari tempatnya di papan, lalu sampulnya terbuka ke kiri. */
  function unfold(from) {
    if (isCalm()) return;
    const to = folder.getBoundingClientRect();
    const scale = from.width / to.width;
    const [x, y] = [from.left - to.left, from.top - to.top];
    const cut = Math.max(0, to.height - from.height / scale);
    folder.animate(
      [
        {
          transform: `translate(${x}px, ${y}px) scale(${scale})`,
          transformOrigin: "0 0",
          clipPath: `inset(-4rem -4rem ${cut}px)`,
        },
        { transform: "none", transformOrigin: "0 0", clipPath: "inset(-4rem)" },
      ],
      { duration: 320, easing: SETTLE },
    );
    setText(cover.firstElementChild, task().title);
    cover.classList.add("is-shown");
    cover
      .animate(
        [
          { transform: "rotateY(0deg)", filter: "brightness(1)" },
          { transform: "rotateY(-88deg)", filter: "brightness(0.7)", opacity: 1, offset: 0.72 },
          { transform: "rotateY(-124deg)", filter: "brightness(0.6)", opacity: 0 },
        ],
        { duration: 460, delay: 170, easing: "cubic-bezier(0.45, 0, 0.4, 1)", fill: "backwards" },
      )
      .finished.catch(() => {})
      .finally(() => cover.classList.remove("is-shown"));
  }

  function drawLabel() {
    const { labels } = store.board;
    fillLabels(label, labels, task().label);
    const color = labels.find((entry) => entry.id === task().label)?.color ?? "abu";
    folder.className = `folder ${color}`;
  }

  function drawDue() {
    const { due, time: at } = task();
    time.disabled = !due;
    $("detail-tanpa-deadline").hidden = !due;
    setText($("detail-tanggal-teks"), due ? longDay(due, new Date()) : "Pilih tanggal");
    setText($("detail-jam-teks"), at ? clock(at) : "Pilih jam");
  }

  // Barisnya dipertahankan selama langkahnya masih ada. Kalau dibuat ulang tiap kali
  // ada yang disimpan, ketukan yang sedang berlangsung di baris itu hilang.
  const rows = [];

  function drawSteps() {
    const list = task().steps;
    while (rows.length > list.length) rows.pop().node.remove();
    while (rows.length < list.length) addRow();
    list.forEach((step, index) => rows[index].update(step));
    const finished = list.filter((step) => step.done).length;
    setText($("detail-hitung"), list.length > 0 ? `${finished} dari ${list.length}` : "");
  }

  function addRow() {
    const check = el("input", { type: "checkbox" });
    const text = el("input", { maxlength: 160, "aria-label": "Langkah" });
    const remove = el("button", { type: "button" }, "×");
    const row = { node: el("li", {}, check, text, remove), update };

    function update(step) {
      check.checked = step.done;
      if (document.activeElement !== text) text.value = step.text;
      row.node.classList.toggle("is-done", step.done);
      check.setAttribute("aria-label", `Selesai: ${step.text}`);
      remove.setAttribute("aria-label", `Hapus langkah: ${step.text}`);
    }

    const save = (fields) => {
      const at = rows.indexOf(row);
      patch({ steps: task().steps.map((step, i) => (i === at ? { ...step, ...fields } : step)) });
      drawSteps();
    };
    const drop = () => {
      const at = rows.indexOf(row);
      rows.splice(at, 1);
      row.node.remove();
      patch({ steps: task().steps.filter((_, i) => i !== at) });
      drawSteps();
    };
    check.addEventListener("change", () => save({ done: check.checked }));
    text.addEventListener("change", () => {
      if (text.value.trim()) save({ text: text.value.trim() });
      else drop();
    });
    remove.addEventListener("click", () => {
      drop();
      newStep.focus();
    });
    rows.push(row);
    steps.append(row.node);
  }

  title.addEventListener("input", () => {
    autoGrow(title);
    // Dikosongkan berarti batal mengganti judul, bukan menyisakan huruf terakhirnya.
    const typed = title.value.replace(/\s+/g, " ").trim();
    patch({ title: typed || start.tasks[id].title });
  });
  title.addEventListener("keydown", (event) => {
    if (event.key === "Enter") event.preventDefault();
  });
  label.addEventListener("change", async () => {
    if (label.value === NEW_LABEL) {
      const created = await onNewLabel();
      if (created) patch({ label: created });
    } else {
      patch({ label: label.value || null });
    }
    drawLabel();
  });
  date.addEventListener("change", () => {
    // Menghapus sebagian tanggal juga mengosongkannya. Jamnya dikembalikan kalau terisi lagi.
    patch({ due: date.value || null, time: time.value || null });
    drawDue();
  });
  time.addEventListener("change", () => {
    patch({ time: time.value || null });
    drawDue();
  });
  // Isiannya transparan di atas tulisan kita sendiri, jadi pemilihnya dibuka langsung.
  for (const input of [date, time]) {
    input.addEventListener("click", () => {
      try {
        input.showPicker();
      } catch {
        // Browser lama: isian aslinya tetap bisa diketik.
      }
    });
  }
  $("detail-tanpa-deadline").addEventListener("click", () => {
    date.value = "";
    time.value = "";
    date.dispatchEvent(new Event("change"));
    date.focus();
  });
  note.addEventListener("input", () => {
    autoGrow(note);
    patch({ note: note.value });
  });
  newStep.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    addStep();
    newStep.scrollIntoView({ block: "nearest" });
  });
  newStep.addEventListener("change", addStep);

  function addStep() {
    const text = newStep.value.trim();
    if (!text) return;
    newStep.value = "";
    patch({ steps: [...task().steps, { text, done: false }] });
    drawSteps();
  }

  $("detail-hapus").addEventListener("click", () => {
    const removed = id;
    id = null;
    dialog.close();
    onRemove(removed, start);
  });
  // Setelah tertutup ukurannya nol, jadi letaknya dicatat sesaat sebelumnya.
  const remember = () => (shape = folder.getBoundingClientRect());
  folder.addEventListener("submit", remember);
  dialog.addEventListener("cancel", remember);
  closeFromOutside(dialog, () => {
    remember();
    dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (id) onClose({ id, start, from: shape });
    id = shape = null;
  });

  return { open, isOpen: () => dialog.open };
}
