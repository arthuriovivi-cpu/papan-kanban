// Memegang kartu dengan mouse, jari, atau pena lewat Pointer Events: diseret,
// dilempar, atau di layar sentuh digeser ke samping untuk maju dan mundur.
// Drag and drop bawaan HTML tidak dipakai karena tidak jalan di layar sentuh.

import { COLUMNS, COLUMN_IDS } from "../board.js";
import { floating } from "./motion.js";

const HOLD = 220; // ms jari menahan kartu sebelum terangkat
const MOUSE_SLOP = 5; // px
const TOUCH_SLOP = 9; // px
const EDGE = 56; // px dari tepi daftar tempat gulungan otomatis mulai
const TURN = 450; // ms menahan kartu di tepi layar sebelum pindah halaman kolom
const SWIPE = 88; // px geseran ke samping yang dihitung pindah kolom
const FLICK = 0.5; // px per ms, geseran pendek tapi cepat juga dihitung
const THROW = 0.9; // px per ms, kartu yang dilepas secepat ini meluncur terus
const GLIDE = 220; // ms kartu meluncur setelah dilempar

/**
 * `columns` adalah tampilan papan. `onDrop` dan `onSwipe` menerima tujuan kartu
 * dan tiruannya yang masih melayang, supaya bisa didaratkan dengan mulus.
 */
export function enableDrag({ page, columns, onStart, onDrop, onSwipe, onCancel }) {
  let press = null;
  let drag = null;
  let swipe = null;
  let trail = []; // posisi terakhir penunjuk, untuk menghitung kecepatan lemparannya

  page.addEventListener("pointerdown", (event) => {
    // Jari kedua berarti mencubit untuk memperbesar, bukan memegang map.
    if (!event.isPrimary) {
      release();
      if (swipe) cancelSwipe();
      return;
    }
    if (press || drag || swipe || event.button !== 0) return;
    const card = event.target.closest(".folder[data-id]");
    if (!card || event.target.closest(".next")) return;
    const touch = event.pointerType === "touch";
    press = { card, pointer: event.pointerId, x: event.clientX, y: event.clientY, touch };
    trail = [];
    if (touch) press.timer = setTimeout(begin, HOLD);
  });

  page.addEventListener("pointermove", (event) => {
    const { pointerId, clientX: x, clientY: y } = event;
    if (press?.pointer === pointerId) {
      const [across, down] = [Math.abs(x - press.x), Math.abs(y - press.y)];
      if (press.touch && Math.max(across, down) > TOUCH_SLOP) {
        if (across > down) beginSwipe();
        else release();
      } else if (!press.touch && Math.hypot(across, down) > MOUSE_SLOP) begin();
    }
    trail = [...trail.slice(-7), { x, y, time: event.timeStamp }];
    if (drag?.pointer === pointerId) [drag.x, drag.y] = [x, y];
    if (swipe?.pointer === pointerId) moveSwipe(x);
  });

  page.addEventListener("pointerup", (event) => {
    release();
    if (drag?.pointer === event.pointerId) finish(event.timeStamp);
    if (swipe?.pointer === event.pointerId) finishSwipe(event.timeStamp);
  });
  page.addEventListener("pointercancel", (event) => {
    release();
    if (drag?.pointer === event.pointerId) cancel();
    if (swipe?.pointer === event.pointerId) cancelSwipe();
  });
  const giveUp = () => {
    release();
    if (drag) cancel();
    if (swipe) cancelSwipe();
  };
  addEventListener("blur", giveUp);
  addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !(drag || swipe)) return;
      event.stopPropagation();
      giveUp();
    },
    true,
  );

  // Selama kartu dipegang, jari tidak boleh sekaligus menggulung halaman.
  document.addEventListener(
    "touchmove",
    (event) => (drag || swipe) && event.cancelable && event.preventDefault(),
    { passive: false },
  );
  page.addEventListener("contextmenu", (event) => {
    if (press?.touch || drag) event.preventDefault();
  });

  function release() {
    clearTimeout(press?.timer);
    press = null;
  }

  /** Kecepatan penunjuk dalam px per ms. Nol kalau sempat berhenti sebelum dilepas. */
  function speed(now) {
    const recent = trail.filter(({ time }) => now - time < 90);
    if (recent.length < 2) return { x: 0, y: 0 };
    const [first, last] = [recent[0], recent.at(-1)];
    const time = Math.max(8, last.time - first.time);
    return { x: (last.x - first.x) / time, y: (last.y - first.y) / time };
  }

  // ---------- Diseret ----------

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
      swing: 0,
      lift: 0,
    };
    drag.float.style.transformOrigin = `${drag.grab.x}px ${drag.grab.y}px`;
    page.setPointerCapture(pointer);
    card.classList.add("is-source");
    document.documentElement.classList.add("is-dragging");
    if (touch) navigator.vibrate?.(12);
    onStart(card);
    drag.frame = requestAnimationFrame(follow);
  }

  function follow(time) {
    const { float, grab, x, y } = drag;
    // Kartu berayun dari titik yang dipegang, seperti kertas yang dijepit dua jari.
    const lean = Math.max(-16, Math.min(16, (x - drag.lastX) * 1.1));
    drag.swing = (drag.swing + (lean - drag.tilt) * 0.14) * 0.78;
    drag.tilt += drag.swing;
    drag.lift += (1 - drag.lift) * 0.25;
    drag.lastX = x;
    float.style.transform = `translate(${x - grab.x}px, ${y - grab.y}px) rotate(${drag.tilt}deg) scale(${1 + drag.lift * 0.04})`;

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
    drag.overTab = spot.tab;
    const next = nextCard(card);
    if (card.parentElement !== list || next !== before) columns.place(card, spot.column, before);
  }

  function columnAt(x, y) {
    for (const [column, list] of Object.entries(columns.lists)) {
      const tab = columns.tab(column).getBoundingClientRect();
      const onBar = tab.width > 0 && y >= tab.top - 6;
      if (onBar) {
        if (x >= tab.left && x < tab.right) return { column, tab: true };
        continue;
      }
      const { left, right } = list.closest(".column").getBoundingClientRect();
      if (x >= left && x < right) return { column, tab: false };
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
    const top = scrolls ? list.getBoundingClientRect().top : 0;
    const bottom = scrolls ? list.getBoundingClientRect().bottom : columns.bottom();
    const into = y < top + EDGE ? y - top - EDGE : y > bottom - EDGE ? y - bottom + EDGE : 0;
    if (!into) return;
    const step = Math.max(-1, Math.min(1, into / EDGE)) * 13;
    if (scrolls) list.scrollTop += step;
    else scrollBy(0, step);
  }

  /** Di HP: tahan kartu di tepi layar atau di atas bilah bawah untuk membuka kolom lain. */
  function turnPage(spot, time) {
    if (!columns.isPaged()) return;
    let goal = spot?.tab ? spot.column : null;
    if (!goal && drag.column) {
      const at = COLUMN_IDS.indexOf(drag.column);
      if (drag.x > innerWidth - 34) goal = COLUMN_IDS[at + 1];
      else if (drag.x < 34) goal = COLUMN_IDS[at - 1];
    }
    if (goal !== drag.goal) [drag.goal, drag.since] = [goal, time];
    if (goal && time - drag.since > TURN) {
      columns.showColumn(goal);
      drag.since = time + 500;
    }
  }

  /** Dilepas sambil diayun: kartunya mendarat di kolom yang dituju lemparannya. */
  function glide(now) {
    const { x, y } = speed(now);
    if (Math.hypot(x, y) < THROW) return;
    const goal = {
      x: Math.max(1, Math.min(innerWidth - 1, drag.x + x * GLIDE)),
      y: Math.max(1, Math.min(innerHeight - 1, drag.y + y * GLIDE)),
    };
    if (columnAt(goal.x, goal.y)?.column === drag.column) return;
    [drag.x, drag.y] = [goal.x, goal.y];
    aim(now);
  }

  function end() {
    const ended = drag;
    cancelAnimationFrame(ended.frame);
    mark(null);
    document.documentElement.classList.remove("is-dragging");
    drag = null;
    letGo(ended.pointer);
    return ended;
  }

  function letGo(pointer) {
    if (page.hasPointerCapture(pointer)) page.releasePointerCapture(pointer);
    // Melepas tombol mouse setelah menyeret juga memicu klik, yang akan membuka kartunya.
    const swallow = (event) => event.stopPropagation() || event.preventDefault();
    addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => removeEventListener("click", swallow, true));
  }

  function finish(now) {
    glide(now);
    const { card, float, overTab } = end();
    onDrop({
      card,
      float,
      column: card.closest(".column").dataset.column,
      before: nextCard(card)?.dataset.id ?? null,
      after: card.previousElementSibling?.dataset.id ?? null,
      overTab,
    });
  }

  function cancel() {
    const { card, float, home } = end();
    onCancel({ card, float, putBack: () => home.list.insertBefore(card, home.next) });
  }

  // ---------- Digeser ke samping ----------

  function beginSwipe() {
    const { card, pointer, x } = press;
    release();
    const at = COLUMN_IDS.indexOf(card.closest(".column").dataset.column);
    const rect = card.getBoundingClientRect();
    swipe = { card, pointer, x, rect, float: floating(card, rect), moved: 0, at };
    page.setPointerCapture(pointer);
    card.classList.add("is-source");
  }

  function moveSwipe(x) {
    const { card, rect, float, at } = swipe;
    let moved = x - swipe.x;
    const goal = COLUMNS[at + Math.sign(moved)];
    // Tidak ada kolom di sebelah kirinya, jadi terasa tertahan.
    if (!goal) moved *= 0.25;
    const ready = Boolean(goal) && Math.abs(moved) > SWIPE;
    if (ready && !swipe.ready) navigator.vibrate?.(10);
    Object.assign(swipe, { moved, goal, ready });

    card.dataset.move = goal ? (moved > 0 ? goal.arrive : `Kembali ke ${goal.name}`) : "";
    card.classList.toggle("goes-back", moved < 0);
    card.classList.toggle("is-ready", ready);
    float.style.transform = `translate(${rect.left + moved}px, ${rect.top}px) rotate(${moved * 0.025}deg)`;
  }

  function endSwipe() {
    const ended = swipe;
    swipe = null;
    ended.card.classList.remove("goes-back", "is-ready");
    delete ended.card.dataset.move;
    letGo(ended.pointer);
    return ended;
  }

  function finishSwipe(now) {
    const { moved, goal, ready } = swipe;
    const { x } = speed(now);
    const flicked =
      Math.abs(moved) > 24 && Math.abs(x) > FLICK && Math.sign(x) === Math.sign(moved);
    if (!goal || !(ready || flicked)) {
      cancelSwipe();
      return;
    }
    const { card, float } = endSwipe();
    onSwipe({ card, float, column: goal.id });
  }

  function cancelSwipe() {
    const { card, float } = endSwipe();
    onCancel({ card, float, putBack: () => false });
  }

  return { isActive: () => Boolean(drag || swipe) };
}

function nextCard(card) {
  let next = card.nextElementSibling;
  while (next && !next.dataset.id) next = next.nextElementSibling;
  return next;
}
