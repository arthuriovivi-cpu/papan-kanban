// Menyeret kartu dengan mouse, jari, atau pena lewat Pointer Events.
// Drag and drop bawaan HTML tidak dipakai karena tidak jalan di layar sentuh.

import { floating } from "./motion.js";

const HOLD = 220; // ms jari menahan kartu sebelum terangkat. Lebih cepat dari ini dianggap menggulung.
const MOUSE_SLOP = 5; // px
const TOUCH_SLOP = 9; // px
const EDGE = 56; // px dari tepi daftar tempat gulungan otomatis mulai
const TURN = 450; // ms menahan kartu di tepi layar sebelum pindah halaman kolom

/**
 * `columns` adalah tampilan papan. `onDrop` menerima kolom, tetangga, dan
 * tiruan kartu yang masih melayang supaya bisa didaratkan dengan mulus.
 */
export function enableDrag({ page, columns, onStart, onDrop, onCancel }) {
  let press = null;
  let drag = null;

  page.addEventListener("pointerdown", (event) => {
    if (press || drag || !event.isPrimary || event.button !== 0) return;
    const card = event.target.closest(".folder[data-id]");
    if (!card || event.target.closest(".next")) return;
    const touch = event.pointerType === "touch";
    press = { card, pointer: event.pointerId, x: event.clientX, y: event.clientY, touch };
    if (touch) press.timer = setTimeout(begin, HOLD);
  });

  page.addEventListener("pointermove", (event) => {
    if (press?.pointer === event.pointerId) {
      const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y);
      if (press.touch && moved > TOUCH_SLOP) release();
      else if (!press.touch && moved > MOUSE_SLOP) begin();
    }
    if (drag?.pointer === event.pointerId) [drag.x, drag.y] = [event.clientX, event.clientY];
  });

  page.addEventListener("pointerup", (event) => {
    release();
    if (drag?.pointer === event.pointerId) finish();
  });
  page.addEventListener("pointercancel", (event) => {
    release();
    if (drag?.pointer === event.pointerId) cancel();
  });
  addEventListener("blur", () => {
    release();
    if (drag) cancel();
  });
  addEventListener(
    "keydown",
    (event) => {
      if (!drag || event.key !== "Escape") return;
      event.stopPropagation();
      cancel();
    },
    true,
  );

  // Selama kartu diangkat, jari tidak boleh sekaligus menggulung halaman.
  document.addEventListener("touchmove", (event) => drag && event.preventDefault(), {
    passive: false,
  });
  page.addEventListener("contextmenu", (event) => {
    if (press?.touch || drag) event.preventDefault();
  });

  function release() {
    clearTimeout(press?.timer);
    press = null;
  }

  function begin() {
    const { card, pointer, x, y, touch } = press;
    release();
    if (!card.isConnected) return;
    const rect = card.getBoundingClientRect();
    drag = {
      card,
      pointer,
      x,
      y,
      float: floating(card, rect),
      height: rect.height,
      grab: { x: x - rect.left, y: y - rect.top },
      home: { list: card.parentElement, next: card.nextElementSibling },
      lastX: x,
      tilt: 0,
    };
    page.setPointerCapture(pointer);
    card.classList.add("is-source");
    document.documentElement.classList.add("is-dragging");
    if (touch) navigator.vibrate?.(12);
    onStart(card);
    drag.frame = requestAnimationFrame(follow);
  }

  function follow(time) {
    const { float, grab, x, y } = drag;
    // Kartu condong ke arah gerakannya, lalu tegak lagi saat berhenti.
    const lean = Math.max(-7, Math.min(7, (x - drag.lastX) * 0.8));
    drag.tilt += (lean - drag.tilt) * 0.16;
    drag.lastX = x;
    float.style.transform = `translate(${x - grab.x}px, ${y - grab.y}px) rotate(${drag.tilt}deg)`;

    aim(time);
    drag.frame = requestAnimationFrame(follow);
  }

  /** Tentukan kolom dan urutan di bawah kartu, lalu geser kartu asli ke sana. */
  function aim(time) {
    const { card, x, y, grab, height } = drag;
    const spot = columnAt(x, y);
    turnPage(spot, time);
    if (!spot) return;
    const list = columns.lists[spot.column];
    if (!spot.tab) scrollEdge(list, y);

    const others = [...list.children].filter((node) => node !== card && node.dataset.id);
    const stacked = list.classList.contains("pile") && !list.classList.contains("is-fanned");
    const middle = y - grab.y + height / 2;
    const top = list.getBoundingClientRect().top - list.scrollTop;
    // offsetTop tidak terpengaruh animasi geser, jadi kartu tidak bergetar di perbatasan.
    const before =
      spot.tab || stacked
        ? (others[0] ?? null)
        : (others.find((node) => top + node.offsetTop + node.offsetHeight / 2 > middle) ?? null);

    if (spot.column !== drag.column) mark(spot.column);
    const next = nextCard(card);
    if (card.parentElement !== list || next !== before) columns.place(card, spot.column, before);
  }

  function columnAt(x, y) {
    for (const [column, list] of Object.entries(columns.lists)) {
      const tab = columns.tab(column).getBoundingClientRect();
      if (tab.width > 0 && y <= tab.bottom + 6 && x >= tab.left && x < tab.right) {
        return { column, tab: true };
      }
      const { left, right } = list.closest(".column").getBoundingClientRect();
      if (x >= left && x < right && y > tab.bottom) return { column, tab: false };
    }
    return null;
  }

  function mark(column) {
    drag.column = column;
    for (const [id, list] of Object.entries(columns.lists)) {
      list.closest(".column").classList.toggle("is-target", id === column);
      columns.tab(id).classList.toggle("is-target", id === column);
    }
  }

  /** Di layar lebar yang bergulir daftarnya, di HP seluruh halamannya. */
  function scrollEdge(list, y) {
    const scrolls = list.scrollHeight > list.clientHeight + 1;
    const top = scrolls ? list.getBoundingClientRect().top : columns.tabsBottom();
    const bottom = scrolls ? list.getBoundingClientRect().bottom : innerHeight;
    const into = y < top + EDGE ? y - top - EDGE : y > bottom - EDGE ? y - bottom + EDGE : 0;
    if (!into) return;
    const step = Math.max(-1, Math.min(1, into / EDGE)) * 13;
    if (scrolls) list.scrollTop += step;
    else scrollBy(0, step);
  }

  /** Di HP: tahan kartu di tepi layar atau di atas tab untuk membuka kolom lain. */
  function turnPage(spot, time) {
    if (!columns.isPaged()) return;
    const ids = Object.keys(columns.lists);
    let goal = spot?.tab ? spot.column : null;
    if (!goal && drag.column) {
      const at = ids.indexOf(drag.column);
      if (drag.x > innerWidth - 34) goal = ids[at + 1];
      else if (drag.x < 34) goal = ids[at - 1];
    }
    if (goal !== drag.goal) [drag.goal, drag.since] = [goal, time];
    if (goal && time - drag.since > TURN) {
      columns.showColumn(goal);
      drag.since = time + 500;
    }
  }

  function end() {
    const ended = drag;
    cancelAnimationFrame(ended.frame);
    if (page.hasPointerCapture(ended.pointer)) page.releasePointerCapture(ended.pointer);
    mark(null);
    document.documentElement.classList.remove("is-dragging");
    drag = null;
    // Melepas tombol mouse setelah menyeret juga memicu klik, yang akan membuka kartunya.
    const swallow = (event) => event.stopPropagation() || event.preventDefault();
    addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => removeEventListener("click", swallow, true));
    return ended;
  }

  function finish() {
    const { card, float } = end();
    onDrop({
      card,
      float,
      column: card.closest(".column").dataset.column,
      before: nextCard(card)?.dataset.id ?? null,
      after: card.previousElementSibling?.dataset.id ?? null,
    });
  }

  function cancel() {
    const { card, float, home } = end();
    onCancel({ card, float, putBack: () => home.list.insertBefore(card, home.next) });
  }

  return { isActive: () => Boolean(drag) };
}

function nextCard(card) {
  let next = card.nextElementSibling;
  while (next && !next.dataset.id) next = next.nextElementSibling;
  return next;
}
