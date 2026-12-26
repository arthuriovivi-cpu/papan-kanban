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
import { $, el, setText, shorten } from "./dom.js";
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
import { createLamp } from "./view/lamp.js";
import { deal, fly, land, nudge, peek, reflow } from "./view/motion.js";
import { createStamper } from "./view/stamper.js";
import { toast } from "./view/toast.js";
import { celebrate } from "./view/victory.js";

const page = $("halaman");
const loaded = loadBoard(localStorageOrNull());
const store = createStore(loaded.board ?? sampleBoard(new Date()), update);
let filter = NO_FILTER;
let dropped = null; // kartu yang baru dilepas dan diterbangkan sendiri oleh onDrop
let missed = null; // papan dari tab lain yang datang saat tab ini sedang sibuk
const isTouch = matchMedia("(hover: none)").matches;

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
    if (detail.isOpen()) return;
    store.change(store.board, { from: start });
    const left = new Set(store.board.labels.map(({ id }) => id));
    const gone = start.labels.filter(({ id }) => !left.has(id));
    if (gone.length === 0) return;
    const names =
      gone.length === 1 ? `“${shorten(gone[0].name, 32)}”` : `${gone.length} mata kuliah`;
    toast(`${names} dihapus`, { label: "Urungkan", run: undo });
  },
});

const detail = createDetail({
  store,
  onNewLabel: () => labelDialog.create(),
  onRemove(id, start) {
    const { title } = store.board.tasks[id];
    store.change(removeTask(store.board, id), { from: start });
    toast(`“${shorten(title, 48)}” dihapus`, { label: "Urungkan", run: undo });
  },
  onClose({ id, start, from }) {
    const changed = store.board !== start;
    store.change(store.board, { from: start });
    const column = columnOf(store.board, id);
    const moved = column !== columnOf(start, id);
    if (moved) announce(id, column);
    // Tanpa keyboard tidak ada Ctrl+Z, jadi tombolnya harus terlihat.
    else if (changed && isTouch) {
      toast("Perubahan disimpan", { label: "Urungkan", run: undo });
    }

    const { node, open } = columns.card(id) ?? {};
    if (!node?.isConnected) return;
    open.focus({ preventScroll: true });
    if (from && !isOffscreen(node)) {
      land(node, from, { prepare: moved && column === DONE ? stampFloat : undefined });
    }
  },
});

const stamper = createStamper({
  onPick: handIn,
  onArm(armed) {
    if (!armed) toast(null);
    else {
      const cancel = { label: "Batal", run: stamper.disarm };
      toast("Pilih map yang sudah selesai", cancel, { stays: true });
    }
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
  missed = null;
  if (!saveBoard(localStorageOrNull(), board)) {
    warn("Browser ini tidak mengizinkan penyimpanan, jadi papan akan hilang saat halaman ditutup.");
  }
  reflow(columns.all(), draw, {
    skip: dropped,
    fallback: tabWhenHidden,
    // Tugas yang selesai dicap dulu di tempatnya, baru terbang ke meja dosen.
    prepare: (card, from) =>
      card.closest(".pile") && from !== columns.lists[DONE] ? stampFloat : undefined,
  });
}

function stampFloat(float) {
  float.classList.add("is-uninked");
  return stamper.press(float);
}

function draw() {
  const state = { board: store.board, filter, now: new Date() };
  columns.draw(state);
  drawFilters(state);
  drawSummary(state);
  composer.draw();
  $("contoh").hidden = !hasSamples(state.board);
}

/** Di layar sempit, sebagian kolom berada di luar layar. */
function isOffscreen(card) {
  const { left, right } = card.getBoundingClientRect();
  return right <= 8 || left >= innerWidth - 8;
}

/** Di HP, kartu yang pindah ke kolom yang tidak terlihat terbang ke gambar kecilnya. */
function tabWhenHidden(card) {
  if (!isOffscreen(card)) return null;
  const tab = columns.tab(card.closest(".column").dataset.column).getBoundingClientRect();
  return tab.width > 0 ? tab : null;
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
    parts = [];
    if (urgent.length > 0) {
      const [{ task, said }] = urgent;
      const late = said.state === "late";
      const when = said.day.replace(/^(Hari ini|Besok|Lusa|Lewat|Baru)/, (word) =>
        word.toLowerCase(),
      );
      const lead = late ? "Paling mendesak:" : "Paling dekat:";
      parts.push(
        el("span", { class: "lead" }, lead),
        " ",
        { text: shorten(task.title, 72), card: task.id },
        " ",
        el("span", { class: `when is-${said.state}` }, when, said.time && ` pukul ${said.time}`),
        el("span", { class: "dot" }, "."),
      );
    } else {
      parts.push(summarize(board));
    }
    if (openTasks(board).length === 0 && board.columns[DONE].length > 0) {
      parts.push(" ", { text: "Rayakan lagi", run: () => win(0) });
    }
  }

  const key = parts.map((part) => part.text ?? part.textContent ?? part).join("|");
  if (key === summaryKey) return;
  summaryKey = key;
  $("ringkasan").replaceChildren(
    ...parts.map((part) => {
      if (!part.text) return part;
      const node = part.card
        ? el("a", { href: `#${part.card}` }, part.text)
        : el("button", { type: "button" }, part.text);
      node.addEventListener("click", (event) => {
        event.preventDefault();
        if (part.card) showCard(part.card);
        else part.run();
      });
      return node;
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

const nameOf = (column) => COLUMNS.find(({ id }) => id === column).name;

/** Pindahkan tugas ke atas kolom lain, dari tombol, geseran, atau stempel. */
function send(id, target) {
  const [before] = store.board.columns[target].filter(isVisible);
  store.change(moveTask(store.board, id, target, target === DONE ? {} : { before }));
  announce(id, target);
}

function announce(id, target, wait) {
  say(`${store.board.tasks[id].title} dipindah ke ${nameOf(target)}.`);
  const last = target === DONE && openTasks(store.board).length === 0;
  if (last) win(wait);
  if (last || isOffscreen(columns.card(id).node)) {
    toast(`Dipindah ke ${nameOf(target)}`, { label: "Urungkan", run: undo });
  }
}

/** Tombol di kartu: maju satu kolom tanpa menyeret. */
function advance(id) {
  send(id, COLUMN_IDS[COLUMN_IDS.indexOf(columnOf(store.board, id)) + 1]);
  const { node, open } = columns.card(id);
  if (!isOffscreen(node)) open.focus({ preventScroll: true });
}

function handIn(id) {
  stamper.disarm();
  send(id, DONE);
}

/** Meja sudah kosong. Tunggu map terakhir mendarat, baru dirayakan. */
function win(wait = 1100) {
  const pile = columns.lists[DONE];
  setTimeout(() => {
    if (openTasks(store.board).length > 0) return;
    const hidden = tabWhenHidden(pile) !== null;
    celebrate([...pile.children], hidden ? columns.tab(DONE) : pile);
  }, wait);
}

/** Setelah satu map maju, map di bawahnya naik ke tempat yang sama. Ketukan ganda tidak dihitung. */
let lastPress = { time: -Infinity, x: 0, y: 0 };
function isRepeat({ detail: clicks, timeStamp: time, clientX: x, clientY: y }) {
  if (clicks === 0) return false; // dari keyboard
  const near = Math.hypot(x - lastPress.x, y - lastPress.y) < 28;
  if (near && time - lastPress.time < 450) return true;
  lastPress = { time, x, y };
  return false;
}

page.addEventListener("click", (event) => {
  const card = event.target.closest(".folder[data-id]");
  if (!card) return;
  const { id } = card.dataset;
  if (stamper.isArmed()) {
    if (columnOf(store.board, id) !== DONE) handIn(id);
  } else if (event.target.closest(".next")) isRepeat(event) || advance(id);
  else if (event.target.closest(".open")) detail.open(id, card.getBoundingClientRect());
});

const drag = enableDrag({
  page,
  columns,
  onStart: (card) => say(`${store.board.tasks[card.dataset.id].title} diangkat.`),
  async onDrop({ card, float, column, before, after, overTab }) {
    const { id } = card.dataset;
    const from = columnOf(store.board, id);
    dropped = card;
    store.change(moveTask(store.board, id, column, { before, after }));
    dropped = null;
    draw(); // tempatnya bisa tidak berubah, jadi pastikan papan kembali rapi
    if (overTab && isOffscreen(card)) {
      await tuckAway({ card, float, column, isNew: from !== column });
      return;
    }
    card.scrollIntoView({ block: "nearest", inline: "nearest" });
    const isNew = column === DONE && from !== DONE;
    card.classList.toggle("is-uninked", isNew);
    float.classList.toggle("is-done", column === DONE);
    float.classList.toggle("is-uninked", isNew);
    await fly(card, { from: float });
    card.classList.remove("is-source");
    if (isNew) await stamper.press(card);
    card.classList.remove("is-uninked");
    announceDrop(id, column);
  },
  onSwipe({ card, float, column }) {
    const { id } = card.dataset;
    const [first] = store.board.columns[column].filter(isVisible);
    dropped = card;
    store.change(moveTask(store.board, id, column, column === DONE ? {} : { before: first }));
    dropped = null;
    tuckAway({ card, float, column, isNew: true });
  },
  async onCancel({ card, float, putBack }) {
    reflow(columns.all(), () => putBack() && draw(), { skip: card });
    await fly(card, { from: float });
    card.classList.remove("is-source");
  },
});

/** Kartu yang dilepas menuju kolomnya. Kalau kolomnya tidak terlihat, ke bilah bawah. */
async function tuckAway({ card, float, column, isNew }) {
  const { id } = card.dataset;
  const to = tabWhenHidden(card);
  if (isNew) announce(id, column);
  if (isNew && column === DONE) {
    float.className = `${card.className} is-floating is-uninked`;
    float.classList.remove("is-source");
    for (const child of float.children) child.style.visibility = "visible";
    float.querySelector(".stamp").replaceWith(card.querySelector(".stamp").cloneNode(true));
    await stamper.press(float);
  }
  await fly(card, { from: float, to: to ?? undefined, shrink: Boolean(to) });
  card.classList.remove("is-source");
}

function announceDrop(id, column) {
  if (columnOf(store.board, id) !== column) return; // keburu diurungkan
  if (column === DONE && openTasks(store.board).length === 0) announce(id, column, 300);
  else say(`${store.board.tasks[id].title} ditaruh di ${nameOf(column)}.`);
}

const keyboard = enableKeyboard({
  page,
  columns,
  store,
  isVisible,
  say,
  preview: (board) => store.preview(board),
  onDrop({ id, start }) {
    store.change(store.board, { from: start });
    if (columnOf(store.board, id) !== DONE || columnOf(start, id) === DONE) return;
    const { node } = columns.card(id);
    node.classList.add("is-uninked");
    stamper.press(node);
    if (openTasks(store.board).length === 0) announce(id, DONE);
  },
});

$("cari").addEventListener("input", (event) => setFilter({ text: event.target.value }));
$("cari").addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  event.target.value = "";
  setFilter({ text: "" });
  event.target.blur();
});
$("urutkan").addEventListener("click", () => {
  const before = store.board;
  store.change(sortByDue(before, "belum"));
  if (store.board === before) toast("Sudah urut menurut deadline");
  else toast("Diurutkan menurut deadline", { label: "Urungkan", run: undo });
});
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
  drag.isActive() ||
  stamper.isBusy() ||
  keyboard.isLifting() ||
  document.querySelector("dialog[open]") !== null;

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

// Papan yang sama terbuka di tab lain. Kalau sedang sibuk, disusulkan setelahnya.
addEventListener("storage", (event) => {
  if (event.key !== KEY || !event.newValue) return;
  missed = event.newValue;
  catchUp();
});
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("close", catchUp);
}

function catchUp() {
  if (missed === null || isBusy()) return;
  const board = readBoard(missed);
  missed = null;
  if (board) store.replace(board);
}

// "Besok" berubah jadi "Hari ini" lewat tengah malam, dan "Lewat 5 menit" terus bertambah.
function refresh() {
  if (document.hidden || isBusy()) return;
  catchUp();
  draw();
}
setInterval(refresh, 30_000);
document.addEventListener("visibilitychange", refresh);

if (loaded.problem === "broken") {
  warn(
    "Papan yang tersimpan tidak terbaca, jadi yang tampil papan contoh. Data lamanya masih disimpan terpisah.",
  );
}
draw();
createLamp(localStorageOrNull());

// Di HP, mulai dari kolom yang berisi tugas paling mendesak.
const [nearest] = openTasks(store.board)
  .filter((task) => task.due)
  .sort((a, b) => deadline(a) - deadline(b));
const opening = nearest ? columnOf(store.board, nearest.id) : COLUMN_IDS[0];
columns.showColumn(opening, "instant");

deal(columns.all(), document.querySelector(".brand img")).then(async () => {
  if (loaded.board || !hasSamples(store.board)) return;
  // Kunjungan pertama: tunjukkan apa yang bisa dilakukan, bukan dijelaskan panjang.
  if (isTouch && !isBusy()) {
    const { arrive } = COLUMNS[COLUMN_IDS.indexOf(opening) + 1];
    await peek(columns.lists[opening].firstElementChild, arrive);
  }
  stamper.hop();
});

// Kopinya bisa diseruput. Habis tiga teguk, lalu diisi lagi.
let level = 1;
$("kopi").addEventListener("click", (event) => {
  level = level < 0.4 ? 1 : level - 0.3;
  event.currentTarget.style.setProperty("--level", level);
});
