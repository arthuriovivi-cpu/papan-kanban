// Map yang dibuka: semua rincian satu tugas. Tidak ada tombol simpan, karena
// tiap perubahan langsung tersimpan dan bisa diurungkan sekaligus.

import { COLUMNS, columnOf, moveTask, updateTask } from "../board.js";
import { $, autoGrow, el, setText } from "../dom.js";
import { NEW_LABEL, fillLabels } from "./select.js";

export function createDetail({ store, onNewLabel, onRemove, onClose }) {
  const dialog = $("detail");
  const title = $("detail-judul");
  const label = $("detail-matkul");
  const date = $("detail-tanggal");
  const time = $("detail-jam");
  const note = $("detail-catatan");
  const steps = $("detail-langkah");
  const newStep = $("detail-langkah-baru");
  let id = null;
  let start = null;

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

  function open(taskId) {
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
  }

  function drawLabel() {
    const { labels } = store.board;
    fillLabels(label, labels, task().label);
    const color = labels.find((entry) => entry.id === task().label)?.color ?? "abu";
    $("detail-form").className = `folder ${color}`;
  }

  function drawDue() {
    time.disabled = !task().due;
    $("detail-tanpa-deadline").hidden = !task().due;
  }

  function drawSteps() {
    const list = task().steps;
    const finished = list.filter((step) => step.done).length;
    setText($("detail-hitung"), list.length > 0 ? `${finished} dari ${list.length}` : "");
    steps.replaceChildren(
      ...list.map((step, index) => {
        const check = el("input", { type: "checkbox", "aria-label": `Selesai: ${step.text}` });
        check.checked = step.done;
        check.addEventListener("change", () => setStep(index, { done: check.checked }));
        const text = el("input", { value: step.text, maxlength: 160, "aria-label": "Langkah" });
        text.addEventListener("change", () =>
          text.value.trim() ? setStep(index, { text: text.value.trim() }) : removeStep(index),
        );
        const remove = el(
          "button",
          { type: "button", "aria-label": `Hapus langkah: ${step.text}` },
          "×",
        );
        remove.addEventListener("click", () => removeStep(index));
        return el("li", { class: step.done && "is-done" }, check, text, remove);
      }),
    );
  }

  function setStep(index, fields) {
    patch({ steps: task().steps.map((step, i) => (i === index ? { ...step, ...fields } : step)) });
    const focus = [...steps.querySelectorAll("input")].indexOf(document.activeElement);
    drawSteps();
    steps.querySelectorAll("input")[focus]?.focus();
  }

  function removeStep(index) {
    patch({ steps: task().steps.filter((_, i) => i !== index) });
    drawSteps();
    newStep.focus();
  }

  title.addEventListener("input", () => {
    autoGrow(title);
    if (title.value.trim()) patch({ title: title.value.replace(/\s+/g, " ").trim() });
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
    patch({ due: date.value || null });
    if (!task().due) time.value = "";
    drawDue();
  });
  time.addEventListener("change", () => patch({ time: time.value || null }));
  $("detail-tanpa-deadline").addEventListener("click", () => {
    date.value = "";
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
  });
  newStep.addEventListener("change", addStep);

  function addStep() {
    const text = newStep.value.trim();
    if (!text) return;
    newStep.value = "";
    patch({ steps: [...task().steps, { text, done: false }] });
    drawSteps();
    newStep.scrollIntoView({ block: "nearest" });
  }

  $("detail-hapus").addEventListener("click", () => {
    const removed = id;
    id = null;
    dialog.close();
    onRemove(removed, start);
  });
  dialog.addEventListener("click", (event) => event.target === dialog && dialog.close());
  dialog.addEventListener("close", () => {
    if (id) onClose({ id, start });
    id = null;
  });

  return { open, isOpen: () => dialog.open };
}
