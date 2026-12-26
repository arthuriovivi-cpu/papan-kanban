import {
  DONE,
  addLabel,
  addTask,
  clearSamples,
  columnOf,
  COLUMNS,
  COLUMN_IDS,
  hasSamples,
  labelOf,
  moveTask,
  newId,
  openTasks,
  removeTask,
  setLimit,
  sortByDue,
} from "./board.js";
import { deadline, describeDue } from "./dates.js";
import { $, el, setText } from "./dom.js";
import { NO_FILTER, isFiltering, matches } from "./filter.js";
import { sampleBoard } from "./sample.js";
import { KEY, loadBoard, readBoard, saveBoard } from "./storage.js";
import { createStore } from "./store.js";
import { createColumns } from "./view/columns.js";
import { createComposer } from "./view/composer.js";
import { createDetail } from "./view/detail.js";
import { enableDrag } from "./view/drag.js";
import { createFilters, summarize } from "./view/filters.js";
import { enableKeyboard } from "./view/keyboard.js";
import { createLabelDialog } from "./view/labels.js";
import { fly, land, nudge, pressStamp, reflow } from "./view/motion.js";
import { toast } from "./view/toast.js";

const page = $("halaman");
const loaded = loadBoard(localStorageOrNull());
const store = createStore(loaded.board ?? sampleBoard(new Date()), update);
let filter = NO_FILTER;
let dropped = null; // kartu yang baru dilepas dan diterbangkan sendiri oleh onDrop

/** Beberapa browser melempar kesalahan hanya karena localStorage disentuh. */
function localStorageOrNull() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const say = (text) => setText($("kabar-geser"), text);
const isVisible = (id) => {
  const task = store.board.tasks[id];
  return matches(task, labelOf(store.board, task), filter, new Date());
};

// ---------- Bagian-bagian halaman ----------

const columns = createColumns();

const drawFilters = createFilters({
  onToggleLabel(id) {
    const labels = filter.labels.includes(id)
      ? filter.labels.filter((label) => label !== id)
      : [...filter.labels, id];
    setFilter({ labels });
  },
  onToggleSoon: () => setFilter({ soon: !filter.soon }),
  onManage: () => labelDialog.open(),
});

const labelDialog = createLabelDialog({
  store,
  onClose({ start }) {
    // Kalau dibuka dari rincian tugas, perubahan ini ikut satu langkah urungkan di sana.
    if (!detail.isOpen()) store.change(store.board, { from: start });
  },
});

const detail = createDetail({
  store,
  onNewLabel: () => labelDialog.create(),
  onRemove(id, start) {
    const { title } = store.board.tasks[id];
    store.change(removeTask(store.board, id), { from: start });
    toast(`“${title}” dihapus`, { label: "Urungkan", run: undo });
  },
  onClose({ id, start }) {
    store.change(store.board, { from: start });
    if (columns.card(id)?.node.isConnected) columns.card(id).open.focus({ preventScroll: true });
  },
});

const composer = createComposer({
  getBoard: () => store.board,
  onNewLabel: () => labelDialog.create(),
  onSubmit(task, from) {
    let { board } = store;
    let { label } = task;
    if (task.newLabel) {
      label = newId();
      board = addLabel(board, task.newLabel, label);
    }
    const id = newId();
    store.change(addTask(board, { ...task, label }, id));

    const card = columns.card(id)?.node;
    if (!card?.isConnected) {
      toast("Tugas ditambahkan, tapi tersembunyi oleh saringan", {
        label: "Tampilkan semua",
        run: clearFilter,
      });
      return;
    }
    columns.lists.belum.scrollTop = 0;
    land(card, from);
    say(`${task.title} ditambahkan ke Belum mulai.`);
  },
});

// ---------- Menggambar ----------

/** Dipanggil tiap kali papan berubah. */
function update(board) {
  if (!saveBoard(localStorageOrNull(), board)) {
    warn("Browser ini tidak mengizinkan penyimpanan, jadi papan akan hilang saat halaman ditutup.");
  }
  reflow(columns.all(), draw, {
    skip: dropped,
    fallback: tabWhenHidden,
    onLand: (card, from) => {
      if (card.closest(".pile") && from !== columns.lists[DONE]) pressStamp(card);
    },
  });
}

function draw() {
  const state = { board: store.board, filter, now: new Date() };
  columns.draw(state);
  drawFilters(state);
  drawSummary(state);
  composer.draw();
  $("contoh").hidden = !hasSamples(state.board);
}

/** Di HP, kartu yang pindah ke kolom yang tidak terlihat terbang ke tabnya. */
function tabWhenHidden(card) {
  const { left, right } = card.getBoundingClientRect();
  if (right > 8 && left < innerWidth - 8) return null;
  return columns.tab(card.closest(".column").dataset.column).getBoundingClientRect();
}

let summaryKey = "";
function drawSummary({ board, now }) {
  const urgent = openTasks(board)
    .filter((task) => task.due)
    .sort((a, b) => deadline(a) - deadline(b))
    .map((task) => ({ task, said: describeDue(task, now) }));

  let parts;
  if (isFiltering(filter)) {
    const shown = COLUMN_IDS.flatMap((column) => board.columns[column]).filter(isVisible).length;
    parts = [
      shown > 0 ? `${shown} tugas cocok. ` : "Tidak ada tugas yang cocok. ",
      { text: "Tampilkan semua", run: clearFilter },
    ];
  } else {
    parts = [summarize(board, urgent)];
    if (urgent.length > 0) {
      const [{ task, said }] = urgent;
      const late = said.state === "late";
      const when = said.day.replace(/^(Hari ini|Besok|Lusa|Lewat|Baru)/, (word) =>
        word.toLowerCase(),
      );
      parts.push(
        el("br"),
        late ? "Paling mendesak: " : "Paling dekat: ",
        { text: task.title, run: () => showCard(task.id) },
        `, ${when}${said.time && ` pukul ${said.time}`}.`,
      );
    }
  }

  const key = parts.map((part) => part.text ?? part.id ?? part).join("|");
  if (key === summaryKey) return;
  summaryKey = key;
  $("ringkasan").replaceChildren(
    ...parts.map((part) => {
      if (!part.run) return part;
      const button = el("button", { type: "button" }, part.text);
      button.addEventListener("click", part.run);
      return button;
    }),
  );
}

function showCard(id) {
  const { node, open } = columns.card(id);
  columns.showColumn(columnOf(store.board, id));
  node.scrollIntoView({ block: "nearest", inline: "nearest" });
  open.focus({ preventScroll: true });
  nudge(node);
}

function warn(text) {
  $("peringatan").hidden = false;
  setText($("peringatan"), text);
}

// ---------- Tindakan ----------

function setFilter(change) {
  filter = { ...filter, ...change };
  reflow(columns.all(), draw);
}

function clearFilter() {
  $("cari").value = "";
  setFilter(NO_FILTER);
}

function undo() {
  if (store.undo()) toast("Diurungkan", { label: "Ulangi", run: () => store.redo() });
}

/** Tombol di kartu: maju satu kolom tanpa menyeret. */
function advance(id) {
  const column = columnOf(store.board, id);
  const target = COLUMN_IDS[COLUMN_IDS.indexOf(column) + 1];
  const { title } = store.board.tasks[id];
  const [before] = store.board.columns[target].filter(isVisible);
  store.change(moveTask(store.board, id, target, target === DONE ? {} : { before }));

  const { name } = COLUMNS.find((entry) => entry.id === target);
  say(`${title} dipindah ke ${name}.`);
  if (tabWhenHidden(columns.card(id).node)) {
    toast(`Dipindah ke ${name}`, { label: "Urungkan", run: undo });
  } else {
    columns.card(id).open.focus({ preventScroll: true });
  }
}

page.addEventListener("click", (event) => {
  const card = event.target.closest(".folder[data-id]");
  if (!card) return;
  if (event.target.closest(".next")) advance(card.dataset.id);
  else if (event.target.closest(".open")) detail.open(card.dataset.id);
});

const drag = enableDrag({
  page,
  columns,
  onStart: (card) => say(`${store.board.tasks[card.dataset.id].title} diangkat.`),
  async onDrop({ card, float, column, before, after }) {
    const { id } = card.dataset;
    const from = columnOf(store.board, id);
    dropped = card;
    store.change(moveTask(store.board, id, column, { before, after }));
    dropped = null;
    draw(); // tempatnya bisa tidak berubah, jadi pastikan papan kembali rapi
    card.scrollIntoView({ block: "nearest", inline: "nearest" });
    await fly(card, { from: float });
    card.classList.remove("is-source");
    if (column === DONE && from !== DONE) pressStamp(card);
    say(`${store.board.tasks[id]?.title} ditaruh di ${COLUMNS.find((c) => c.id === column).name}.`);
  },
  async onCancel({ card, float, putBack }) {
    reflow(columns.all(), () => putBack() && draw(), { skip: card });
    await fly(card, { from: float });
    card.classList.remove("is-source");
  },
});

const keyboard = enableKeyboard({
  page,
  columns,
  store,
  isVisible,
  say,
  preview: (board) => store.preview(board),
  onDrop({ id, start }) {
    store.change(store.board, { from: start });
    if (columnOf(store.board, id) === DONE && columnOf(start, id) !== DONE) {
      pressStamp(columns.card(id).node);
    }
  },
});

$("cari").addEventListener("input", (event) => setFilter({ text: event.target.value }));
$("cari").addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  event.target.value = "";
  setFilter({ text: "" });
  event.target.blur();
});
$("urutkan").addEventListener("click", () => store.change(sortByDue(store.board, "belum")));
$("batas").addEventListener("change", (event) =>
  store.change(setLimit(store.board, Number(event.target.value))),
);
$("baru").addEventListener("click", () => {
  columns.showColumn("belum");
  composer.focus();
});
$("hapus-contoh").addEventListener("click", () => {
  store.change(clearSamples(store.board));
  toast("Tugas contoh dihapus", { label: "Urungkan", run: undo });
  composer.focus();
});

const isBusy = () =>
  drag.isActive() || keyboard.isLifting() || document.querySelector("dialog[open]") !== null;

document.addEventListener("keydown", (event) => {
  if (isBusy() || event.target.closest("input, textarea, select")) return;
  const key = event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey) {
    if (key === "z" && !event.shiftKey) undo();
    else if (key === "y" || key === "z") store.redo();
    else return;
  } else if (event.altKey) {
    return;
  } else if (key === "n") {
    $("baru").click();
  } else if (key === "/") {
    $("cari").focus();
  } else {
    return;
  }
  event.preventDefault();
});

// Papan yang sama terbuka di tab lain.
addEventListener("storage", (event) => {
  if (event.key !== KEY || !event.newValue || isBusy()) return;
  const board = readBoard(event.newValue);
  if (board) store.replace(board);
});

// "Besok" berubah jadi "Hari ini" lewat tengah malam, dan "Lewat 5 menit" terus bertambah.
setInterval(() => isBusy() || draw(), 30_000);
document.addEventListener("visibilitychange", () => document.hidden || isBusy() || draw());

if (loaded.problem === "broken") {
  warn(
    "Papan yang tersimpan tidak terbaca, jadi yang tampil papan contoh. Data lamanya masih disimpan terpisah.",
  );
}
draw();
