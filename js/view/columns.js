// Menggambar papan: empat kolom, jumlahnya, tumpukan di meja dosen, dan
// gambar kecil semua kolom di bilah bawah HP.

import { COLUMNS, COLUMN_IDS, DONE, LIMITS, labelOf } from "../board.js";
import { describeDue } from "../dates.js";
import { $, arrange, el, setText } from "../dom.js";
import { isFiltering, matches } from "../filter.js";
import { createCard } from "./card.js";
import { slide, smooth } from "./motion.js";

const MINI = 5; // map yang digambar di bilah bawah untuk tiap kolom

export function createColumns() {
  const lists = Object.fromEntries(COLUMN_IDS.map((id) => [id, $(`daftar-${id}`)]));
  const cards = new Map();
  const slot = el("li", { class: "slot" });
  const pile = lists[DONE];
  const scroller = $("papan");

  const tabs = Object.fromEntries(
    COLUMNS.map(({ id, short }) => {
      const mini = el("span", { class: "mini", "aria-hidden": "true" });
      const count = el("span", { class: "count" });
      const tab = el(
        "button",
        { type: "button", "data-tab": id },
        mini,
        el("span", {}, `${short} `, count),
      );
      tab.addEventListener("click", () => openTab(id));
      return [id, { tab, mini, count }];
    }),
  );
  $("tab").append(...COLUMN_IDS.map((id) => tabs[id].tab));

  $("batas").append(
    ...Array.from({ length: LIMITS.max }, (_, i) =>
      el("option", { value: i + 1 }, `Maksimal ${i + 1}`),
    ),
  );

  // Tebal batang gulir berbeda di tiap sistem: nol di HP dan Mac, sekitar 11 px di Windows.
  const bar = lists.belum.offsetWidth - lists.belum.clientWidth;
  document.documentElement.style.setProperty("--bar", `${bar}px`);

  let fanned = false;

  $("buka-tumpukan").addEventListener("click", () => {
    slide(pile.children, () => {
      fanned = !fanned;
      drawPile();
    });
    if (!fanned) pile.scrollTop = 0;
  });

  function draw({ board, filter, now }) {
    const focused = document.activeElement;

    const visible = Object.fromEntries(
      COLUMN_IDS.map((column) => [
        column,
        board.columns[column].filter((id) => {
          const task = board.tasks[id];
          return matches(task, labelOf(board, task), filter, now);
        }),
      ]),
    );
    for (const id of cards.keys()) if (!board.tasks[id]) cards.delete(id);

    for (const column of COLUMN_IDS) {
      const nodes = visible[column].map((id) => {
        if (!cards.has(id)) cards.set(id, createCard(id));
        const card = cards.get(id);
        const task = board.tasks[id];
        const label = labelOf(board, task);
        card.update({ task, label, shelf: board.labels.indexOf(label), column, now });
        return card.node;
      });
      if (column === "jalan") nodes.push(...freeSlot(board, filter));
      arrange(lists[column], nodes);
      drawCount(column, visible[column].length, board);
      drawMini(column, visible[column], board, now);
    }
    drawPile();

    $("urutkan").hidden = visible.belum.length < 2;
    $("batas").value = board.limit;
    // Memindahkan elemen di halaman menghapus fokusnya, jadi dikembalikan.
    if (focused !== document.activeElement && focused?.isConnected) {
      focused.focus({ preventScroll: true });
    }
  }

  function drawCount(column, shown, board) {
    const total = board.columns[column].length;
    const partly = shown < total;
    setText(tabs[column].count, String(shown));
    if (column === DONE) {
      setText($("jumlah-tumpuk"), partly ? `${shown} dari ${total} tugas` : pileText(total));
      return;
    }
    setText($(`jumlah-${column}`), partly ? `${shown} dari ${total}` : String(total));
    if (column === "jalan") {
      const over = total > board.limit;
      $("jumlah-jalan").classList.toggle("is-over", over);
      if (over && !partly) setText($("jumlah-jalan"), `${total}, lebih ${total - board.limit}`);
    }
  }

  function drawMini(column, ids, board, now) {
    const looks = ids.slice(0, MINI).map((id) => {
      const task = board.tasks[id];
      const late = column !== DONE && describeDue(task, now)?.state === "late";
      return `${labelOf(board, task)?.color ?? "abu"}${late ? " is-late" : ""}`;
    });
    const { mini } = tabs[column];
    if (mini.dataset.look === looks.join()) return;
    mini.dataset.look = looks.join();
    mini.replaceChildren(...looks.map((look) => el("i", { class: look })));
  }

  function freeSlot(board, filter) {
    const free = board.limit - board.columns.jalan.length;
    if (free <= 0 || isFiltering(filter)) return [];
    setText(slot, `Sisa ${free} tempat`);
    return [slot];
  }

  /** Tumpukan tertutup hanya memperlihatkan map teratas. Sisanya tinggal pinggirannya. */
  function drawPile() {
    const nodes = [...pile.children];
    if (nodes.length < 2) fanned = false;
    pile.classList.toggle("is-fanned", fanned);
    nodes.forEach((node, index) => {
      node.style.setProperty("--i", index);
      node.inert = !fanned && index > 0;
    });
    const button = $("buka-tumpukan");
    button.hidden = nodes.length < 2;
    button.setAttribute("aria-expanded", String(fanned));
    setText(button, fanned ? "Rapikan" : `Lihat semua ${nodes.length}`);
  }

  /** Geser kartu yang sedang diseret ke tempat calon barunya. */
  function place(node, column, before) {
    const list = lists[column];
    const anchor = before ?? (column === "jalan" && slot.isConnected ? slot : null);
    const neighbors = [...node.parentElement.children, ...list.children].filter((x) => x !== node);
    slide(new Set(neighbors), () => {
      list.insertBefore(node, anchor);
      drawPile();
    });
  }

  function showColumn(column, behavior = smooth()) {
    const section = lists[column].closest(".column");
    scroller.scrollTo({ left: section.offsetLeft - scroller.offsetLeft, behavior });
  }

  /** Di HP semua kolom berbagi satu gulungan, jadi kolom yang baru dibuka mulai dari atasnya. */
  function openTab(column) {
    const { top } = scroller.getBoundingClientRect();
    if (top < 0) scrollBy({ top, behavior: "instant" });
    showColumn(column);
  }

  function markTab() {
    const middle = scroller.getBoundingClientRect().left + scroller.clientWidth / 2;
    for (const id of COLUMN_IDS) {
      const { left, right } = lists[id].closest(".column").getBoundingClientRect();
      const here = left <= middle && middle < right;
      if (here) tabs[id].tab.setAttribute("aria-current", "true");
      else tabs[id].tab.removeAttribute("aria-current");
    }
  }
  scroller.addEventListener("scroll", markTab, { passive: true });
  new ResizeObserver(markTab).observe(scroller);

  return {
    lists,
    draw,
    place,
    showColumn,
    card: (id) => cards.get(id),
    tab: (column) => tabs[column].tab,
    all: () => [...cards.values()].map((card) => card.node).filter((node) => node.isConnected),
    /** Batas bawah papan yang terlihat: tepi bilah bawah di HP, tepi layar di tempat lain. */
    bottom: () => $("tab").getBoundingClientRect().top || innerHeight,
    /** Hanya sebagian kolom yang muat di layar. */
    isPaged: () => scroller.scrollWidth > scroller.clientWidth + 8,
  };
}

function pileText(total) {
  return total === 0 ? "Belum ada yang ditumpuk" : `${total} tugas sudah ditumpuk`;
}
