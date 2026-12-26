// Papan tanpa mouse: panah untuk pindah antar kartu, spasi untuk mengangkat.

import { COLUMNS, COLUMN_IDS, columnOf, moveTask } from "../board.js";

const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

export function enableKeyboard({ page, columns, store, isVisible, say, onDrop, preview }) {
  let lifted = null;

  page.addEventListener("keydown", (event) => {
    if (!event.target.matches(".open")) return;
    const id = event.target.closest("[data-id]").dataset.id;
    const arrow = ARROWS[event.key];

    if (event.key === " ") {
      event.preventDefault();
      if (lifted) drop();
      else lift(id);
    } else if (event.key === "Enter" && lifted) {
      event.preventDefault();
      drop();
    } else if (event.key === "Escape" && lifted) {
      event.preventDefault();
      cancel();
    } else if (arrow && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      if (lifted) shift(...arrow);
      else focusNeighbor(id, ...arrow);
    }
  });
  // Firefox mengirim klik saat spasi dilepas, bukan saat ditekan.
  page.addEventListener("keyup", (event) => {
    if (event.key === " " && event.target.matches(".open")) event.preventDefault();
  });
  page.addEventListener("focusout", (event) => {
    if (!lifted || lifted.moving) return;
    if (event.target.closest("[data-id]")?.dataset.id === lifted.id) drop();
  });

  const cardNode = (id) => columns.card(id).node;
  const visibleIds = (column) => store.board.columns[column].filter(isVisible);

  function describe(id) {
    const column = columnOf(store.board, id);
    const ids = visibleIds(column);
    const { name } = COLUMNS.find((entry) => entry.id === column);
    return `${name}, urutan ${ids.indexOf(id) + 1} dari ${ids.length}`;
  }

  function lift(id) {
    lifted = { id, start: store.board };
    cardNode(id).classList.add("is-lifted");
    const { title } = store.board.tasks[id];
    say(
      `${title} diangkat. ${describe(id)}. Panah untuk memindahkan, spasi untuk menaruh, Escape untuk batal.`,
    );
  }

  function shift(across, down) {
    const { id } = lifted;
    const column = columnOf(store.board, id);
    const ids = visibleIds(column);
    const index = ids.indexOf(id);
    let target = column;
    let place;

    if (across) {
      target = COLUMN_IDS[COLUMN_IDS.indexOf(column) + across];
      if (!target) return;
      const there = visibleIds(target);
      const at = target === "tumpuk" ? 0 : Math.min(index, there.length);
      place = { before: there[at] ?? null, after: there[at - 1] ?? null };
    } else {
      // Di tumpukan yang tertutup hanya map teratas yang bisa dipegang.
      if (!ids[index + down] || cardNode(id).closest(".pile:not(.is-fanned)")) return;
      place = down > 0 ? { after: ids[index + 1] } : { before: ids[index - 1] };
    }

    lifted.moving = true;
    preview(moveTask(store.board, id, target, place));
    const node = cardNode(id);
    node.classList.add("is-lifted");
    columns.showColumn(target);
    node.querySelector(".open").focus({ preventScroll: true });
    node.scrollIntoView({ block: "nearest", inline: "nearest" });
    lifted.moving = false;
    say(describe(id));
  }

  function settle() {
    const { id, start } = lifted;
    lifted = null;
    cardNode(id).classList.remove("is-lifted");
    return { id, start };
  }

  function drop() {
    const { id, start } = settle();
    say(`Ditaruh di ${describe(id)}.`);
    onDrop({ id, start });
  }

  function cancel() {
    const { id, start } = settle();
    preview(start);
    cardNode(id).querySelector(".open").focus();
    say(`Batal. ${store.board.tasks[id].title} kembali ke ${describe(id)}.`);
  }

  function focusNeighbor(id, across, down) {
    const column = columnOf(store.board, id);
    const index = visibleIds(column).indexOf(id);
    let goal = visibleIds(column)[index + down];
    // Ke samping: lewati kolom yang kosong.
    for (let at = COLUMN_IDS.indexOf(column) + across; across && COLUMN_IDS[at]; at += across) {
      const there = visibleIds(COLUMN_IDS[at]);
      goal = there[Math.min(index, there.length - 1)];
      if (COLUMN_IDS[at] === "tumpuk") goal = there[0];
      if (goal) break;
    }
    if (!goal || goal === id) return;
    columns.showColumn(columnOf(store.board, goal));
    columns.card(goal).open.focus();
  }

  return { isLifting: () => Boolean(lifted) };
}
