import { COLUMNS, DONE } from "../board.js";
import { describeDue, fullDate, lateness, shortDate } from "../dates.js";
import { el, setText } from "../dom.js";

const SHEETS = 4;
const TICKS = 6; // lebih dari ini ditulis dengan angka
const SHELVES = 3;

/** Satu tugas dalam bentuk stopmap. Elemennya dipakai ulang selama tugasnya masih ada. */
export function createCard(id) {
  const tab = el("span");
  const flag = el("span", { class: "flag" });
  const sheets = el("div", { class: "sheets", "aria-hidden": "true" });
  const open = el("button", { class: "open", type: "button" });
  const due = el("span", { class: "due" });
  const steps = el("span", { class: "ticks", role: "img" });
  const next = el("button", { class: "next", type: "button" });
  const stampDate = el("small");
  const node = el(
    "li",
    { class: "folder", "data-id": id },
    el("div", { class: "strip" }, el("div", { class: "tab" }, tab), flag),
    sheets,
    el(
      "div",
      { class: "front" },
      open,
      el("div", { class: "meta" }, el("div", { class: "facts" }, due, steps), next),
    ),
    el("span", { class: "stamp" }, el("b", {}, "DITUMPUK"), stampDate),
  );

  let color = "abu";
  let drawnSteps = null;
  node.classList.add(color);

  /** `shelf` menentukan letak lidah map, sama untuk semua tugas satu mata kuliah. */
  function update({ task, label, shelf, column, now }) {
    const done = column === DONE;
    // className tidak ditimpa, karena kartu bisa sedang diseret atau diangkat.
    node.classList.remove(color);
    color = label?.color ?? "abu";
    node.classList.add(color);
    node.classList.toggle("is-done", done);
    node.style.setProperty("--shelf", Math.max(0, shelf) % SHELVES);
    setText(tab, label?.name ?? "Tanpa mata kuliah");
    setText(open, task.title);

    drawDue(done ? null : describeDue(task, now));
    drawSteps(task.steps);

    const step = COLUMNS.find(({ id: key }) => key === column).next;
    next.hidden = !step;
    setText(next, step ?? "");
    next.setAttribute("aria-label", `${step}: ${task.title}`);

    if (done) {
      const date = new Date(task.submitted);
      const late = lateness(task);
      setText(stampDate, (late ? `${shortDate(date)}, ${late}` : fullDate(date)).toUpperCase());
    }
  }

  /** Yang dekat atau lewat ditempel sebagai penanda di atas map, sisanya cukup teks. */
  function drawDue(said) {
    const urgent = said?.state === "late" || said?.state === "soon";
    const text = said ? [said.day, said.time].filter(Boolean).join(", ") : "";
    flag.hidden = !urgent;
    flag.classList.toggle("is-late", said?.state === "late");
    due.hidden = !said || urgent;
    setText(urgent ? flag : due, text);
  }

  function drawSteps(list) {
    const key = list.map((step) => Number(step.done)).join("");
    if (key === drawnSteps) return;
    drawnSteps = key;
    const finished = list.filter((step) => step.done).length;

    steps.hidden = list.length === 0;
    steps.setAttribute("aria-label", `${finished} dari ${list.length} langkah selesai`);
    steps.replaceChildren(
      ...(list.length > TICKS
        ? [`${finished} dari ${list.length}`]
        : list.map((step) => el("i", { class: step.done && "is-done" }))),
    );
    // Makin banyak langkah selesai, makin tebal isi mapnya.
    const thickness = Math.ceil((finished / Math.max(1, list.length)) * SHEETS);
    sheets.replaceChildren(
      ...Array.from({ length: thickness }, (_, i) => el("i", { style: `--n: ${i}` })),
    );
  }

  return { node, open, update };
}
