import { DONE, openTasks } from "../board.js";
import { $, arrange, el, setText } from "../dom.js";
import { isSoon } from "../filter.js";

/** Tombol saring: satu untuk tiap mata kuliah, satu untuk deadline dekat. */
export function createFilters({ onToggleLabel, onToggleSoon, onManage }) {
  const chips = new Map();
  const manage = el("button", { class: "link", type: "button" });
  manage.addEventListener("click", onManage);

  function chip(key, onClick) {
    if (!chips.has(key)) {
      const name = el("span");
      const count = el("span", { class: "count" });
      const node = el("button", { type: "button" }, name, count);
      if (key !== "soon") node.prepend(el("span", { class: "swatch", "aria-hidden": "true" }));
      node.addEventListener("click", onClick);
      chips.set(key, { node, name, count });
    }
    return chips.get(key);
  }

  return function draw({ board, filter, now }) {
    const open = openTasks(board);
    const nodes = board.labels.map((label) => {
      const { node, name, count } = chip(label.id, () => onToggleLabel(label.id));
      node.className = `chip ${label.color}`;
      node.setAttribute("aria-pressed", String(filter.labels.includes(label.id)));
      setText(name, label.name);
      node.title = label.name;
      setText(count, String(open.filter((task) => task.label === label.id).length));
      return node;
    });

    const soonTasks = open.filter((task) => isSoon(task, now)).length;
    if (soonTasks > 0 || filter.soon) {
      const { node, name, count } = chip("soon", onToggleSoon);
      node.className = "chip";
      node.setAttribute("aria-pressed", String(filter.soon));
      setText(name, "Deadline dekat");
      node.title = "Hari ini sampai lusa, termasuk yang sudah lewat";
      setText(count, String(soonTasks));
      nodes.push(node);
    }

    setText(manage, board.labels.length > 0 ? "Atur" : "Tambah mata kuliah");
    manage.setAttribute(
      "aria-label",
      board.labels.length > 0 ? "Atur mata kuliah" : "Tambah mata kuliah",
    );
    arrange($("saringan"), [...nodes, manage]);
    for (const key of chips.keys()) {
      if (key !== "soon" && !board.labels.some((label) => label.id === key)) chips.delete(key);
    }
  };
}

/** Satu-dua kalimat di atas papan: berapa yang tersisa dan mana yang paling mendesak. */
export function summarize(board, urgent) {
  const open = openTasks(board).length;
  const done = board.columns[DONE].length;
  if (open === 0) {
    return done === 0
      ? "Belum ada tugas. Tulis yang pertama di bawah."
      : "Semua tugas sudah ditumpuk.";
  }
  const late = urgent.filter(({ said }) => said.state === "late").length;
  const total = `${open} tugas belum ditumpuk`;
  return late > 0 ? `${total}, ${late} lewat deadline.` : `${total}.`;
}
