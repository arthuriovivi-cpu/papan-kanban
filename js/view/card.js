import { COLUMNS, DONE } from "../board.js";
import { describeDue, fullDate, lateness } from "../dates.js";
import { el, setText } from "../dom.js";

const SHEETS = 4;

/** Satu tugas dalam bentuk stopmap. Elemennya dipakai ulang selama tugasnya masih ada. */
export function createCard(id) {
  const tab = el("span");
  const sheets = el("div", { class: "sheets", "aria-hidden": "true" });
  const open = el("button", { class: "open", type: "button" });
  const due = el("span", { class: "due" });
  const steps = el("span", { class: "steps-done" });
  const next = el("button", { class: "next", type: "button" });
  const stampDate = el("small");
  const stampLate = el("small");
  const node = el(
    "li",
    { class: "folder", "data-id": id },
    el("div", { class: "tab" }, tab),
    sheets,
    el(
      "div",
      { class: "front" },
      open,
      el("div", { class: "meta" }, el("div", { class: "facts" }, due, steps), next),
    ),
    el("span", { class: "stamp" }, el("b", {}, "DITUMPUK"), stampDate, stampLate),
  );

  let color = "abu";
  node.classList.add(color);

  return {
    node,
    open,
    update({ task, label, column, now }) {
      const done = column === DONE;
      // className tidak ditimpa, karena kartu bisa sedang diseret atau diangkat.
      node.classList.remove(color);
      color = label?.color ?? "abu";
      node.classList.add(color);
      node.classList.toggle("is-done", done);
      setText(tab, label?.name ?? "Tanpa mata kuliah");
      setText(open, task.title);

      const time = done ? null : describeDue(task, now);
      due.className = `due is-${time?.state}`;
      due.hidden = !time;
      if (time) setText(due, [time.day, time.time].filter(Boolean).join(", "));

      const finished = task.steps.filter((step) => step.done).length;
      steps.hidden = task.steps.length === 0;
      setText(steps, `${finished} dari ${task.steps.length}`);
      steps.setAttribute("aria-label", `${finished} dari ${task.steps.length} langkah selesai`);

      // Makin banyak langkah selesai, makin tebal isi mapnya.
      const thickness = Math.ceil((finished / Math.max(1, task.steps.length)) * SHEETS);
      if (sheets.children.length !== thickness) {
        sheets.replaceChildren(
          ...Array.from({ length: thickness }, (_, i) => el("i", { style: `--n: ${i}` })),
        );
      }

      const step = COLUMNS.find(({ id: key }) => key === column).next;
      next.hidden = !step;
      setText(next, step ?? "");
      next.setAttribute("aria-label", `${step}: ${task.title}`);

      if (done) {
        setText(stampDate, fullDate(new Date(task.submitted)).toUpperCase());
        const late = lateness(task);
        setText(stampLate, late.toUpperCase());
        stampLate.hidden = late === "";
      }
    },
  };
}
