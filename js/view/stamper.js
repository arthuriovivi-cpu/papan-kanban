// Stempel yang bisa dipegang. Seret ke map mana saja, atau tekan dulu lalu
// pilih mapnya. Dipakai juga setiap kali tugas sampai di meja dosen.

import { $ } from "../dom.js";
import { SETTLE, SPRING, isCalm } from "./motion.js";

const SLOP = 6; // px sebelum tekanan dihitung sebagai seretan
const REACH = 46; // px stempel naik di atas jari, supaya tidak tertutup

export function createStamper({ onPick, onArm }) {
  const tool = $("stempel");
  const root = document.documentElement;
  let ghost = null; // gambar stempel yang sedang bergerak, di atas segalanya
  let returning = null; // gambar yang sedang pulang ke tempatnya
  let grip = null;
  let aimed = null;
  let armed = false;
  let pressing = null;

  // ---------- Mengangkat dan mengembalikan ----------

  function lift() {
    if (ghost) return;
    returning?.remove();
    const { left, top, width } = tool.getBoundingClientRect();
    ghost = document.createElement("div");
    ghost.className = "stamper-ghost";
    ghost.setAttribute("aria-hidden", "true");
    ghost.append(tool.querySelector("svg").cloneNode(true));
    Object.assign(ghost.style, { left: `${left}px`, top: `${top}px`, width: `${width}px` });
    document.body.append(ghost);
    tool.classList.add("is-away");
  }

  async function goHome() {
    if (!ghost) return;
    const [back, home] = [ghost, tool.getBoundingClientRect()];
    ghost = null;
    returning = back;
    if (!isCalm()) {
      const { translate, scale, rotate } = getComputedStyle(back);
      await back
        .animate(
          [
            { translate, scale, rotate },
            {
              translate: `${home.left - parseFloat(back.style.left)}px ${home.top - parseFloat(back.style.top)}px`,
              scale: "1",
              rotate: "0deg",
            },
          ],
          { duration: 380, easing: SPRING, fill: "forwards" },
        )
        .finished.catch(() => {});
    }
    back.remove();
    if (!ghost) tool.classList.remove("is-away");
  }

  // ---------- Diseret ----------

  tool.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || pressing) return;
    tool.setPointerCapture(event.pointerId);
    grip = {
      x: event.clientX,
      y: event.clientY,
      reach: event.pointerType === "touch" ? REACH : 0,
      moved: false,
    };
  });
  tool.addEventListener("pointermove", (event) => {
    if (!grip) return;
    const [x, y] = [event.clientX - grip.x, event.clientY - grip.y];
    if (!grip.moved && Math.hypot(x, y) < SLOP) return;
    grip.moved = true;
    disarm();
    follow(x, y - grip.reach);
  });
  tool.addEventListener("pointerup", () => {
    if (!grip) return;
    const dragged = grip.moved;
    grip = null;
    if (!dragged) {
      toggle();
      return;
    }
    const card = aimed;
    aim(null);
    if (card) onPick(card.dataset.id);
    // Tanpa animasi tidak ada yang dicap di depan mata, jadi stempelnya langsung pulang.
    if (!pressing) goHome();
  });
  const cancel = () => {
    grip = null;
    aim(null);
    goHome();
  };
  tool.addEventListener("pointercancel", cancel);

  function follow(x, y) {
    lift();
    root.classList.add("is-stamping");
    ghost.style.translate = `${x}px ${y}px`;
    ghost.style.rotate = `${Math.max(-14, Math.min(14, x * 0.03))}deg`;
    const { left, width, bottom } = ghost.getBoundingClientRect();
    // Hanya yang paling atas: map di balik bilah bawah tidak boleh ikut tercap.
    const under = document.elementFromPoint(left + width / 2, bottom - 10);
    aim(under?.closest(".folder[data-id]:not(.is-done)") ?? null);
  }

  function aim(card) {
    if (!card) root.classList.toggle("is-stamping", armed);
    if (card === aimed) return;
    aimed?.classList.remove("is-aimed");
    card?.classList.add("is-aimed");
    if (card) navigator.vibrate?.(6);
    aimed = card;
  }

  // Tanpa ini, ketukan tepat setelah menyeret bisa diabaikan browser.
  tool.addEventListener("touchmove", (event) => event.preventDefault(), { passive: false });

  // ---------- Ditekan dulu, lalu pilih mapnya ----------

  // Ketukan sudah diurus saat jari diangkat. Klik tanpa penunjuk datang dari keyboard.
  tool.addEventListener("click", (event) => event.detail === 0 && toggle());

  function toggle() {
    if (pressing || ghost) return;
    if (armed) disarm();
    else arm();
  }

  function arm() {
    armed = true;
    tool.setAttribute("aria-pressed", "true");
    root.classList.add("is-stamping");
    if (!isCalm()) {
      tool.animate([{ translate: "0 0" }, { translate: "0 -14px" }, { translate: "0 -8px" }], {
        duration: 260,
        easing: SETTLE,
      });
    }
    onArm(true);
  }

  function disarm() {
    if (!armed) return;
    armed = false;
    tool.setAttribute("aria-pressed", "false");
    root.classList.remove("is-stamping");
    onArm(false);
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (grip?.moved) cancel();
    disarm();
  });

  // ---------- Mengecap ----------

  /** Hentakkan stempel tepat di atas capnya. Selesai begitu capnya tercetak. */
  async function press(card) {
    const mark = card.querySelector(".stamp");
    // Tugasnya bisa keburu diurungkan, jadi capnya sudah tidak ada.
    if (isCalm() || pressing || mark.offsetWidth === 0 || tool.offsetWidth === 0) {
      card.classList.remove("is-uninked");
      return;
    }
    disarm();
    lift();
    root.classList.remove("is-stamping");
    pressing = slam(card, mark);
    await pressing;
    pressing = null;
    goHome();
  }

  async function slam(card, mark) {
    const spot = mark.getBoundingClientRect();
    const [left, top] = [parseFloat(ghost.style.left), parseFloat(ghost.style.top)];
    const { offsetWidth: width, offsetHeight: height } = ghost;
    const { translate, rotate } = getComputedStyle(ghost);
    const scale = Math.max(1, (mark.offsetWidth * 1.04) / width);
    // Skalanya dari tengah gambar, sedangkan yang harus pas dengan capnya adalah alasnya.
    const x = spot.left + spot.width / 2 - left - width / 2;
    const y = spot.top + spot.height / 2 - top - height / 2 - height * 0.35 * scale;
    await ghost
      .animate(
        [
          { translate, rotate, scale: "1", easing: "cubic-bezier(0.3, 0, 0.3, 1)" },
          {
            translate: `${x}px ${y - 54}px`,
            rotate: "-13deg",
            scale: String(scale * 1.12),
            offset: 0.68,
            easing: "cubic-bezier(0.7, 0, 1, 0.6)",
          },
          { translate: `${x}px ${y}px`, rotate: "-8deg", scale: String(scale) },
        ],
        { duration: 420, fill: "forwards" },
      )
      .finished.catch(() => {});
    navigator.vibrate?.(28);
    card.classList.remove("is-uninked");
    card
      .querySelector(".front")
      .animate([{ scale: "1" }, { scale: "0.975 0.95" }, { scale: "1" }], { duration: 200 });
    const rest = [{ scale: `${scale} ${scale * 0.94}` }, { scale: String(scale) }];
    await ghost.animate(rest, 90).finished.catch(() => {});
  }

  /** Melompat sekali, untuk memberi tahu bahwa ia bisa diambil. */
  function hop() {
    if (isCalm() || ghost) return;
    tool.animate(
      [
        { translate: "0 0", rotate: "0deg" },
        { translate: "0 -18px", rotate: "-9deg", offset: 0.4 },
        { translate: "0 0", rotate: "0deg", offset: 0.75 },
        { translate: "0 -4px", rotate: "2deg", offset: 0.87 },
        { translate: "0 0", rotate: "0deg" },
      ],
      { duration: 620, easing: "ease-in-out" },
    );
  }

  return {
    press,
    hop,
    disarm,
    isArmed: () => armed,
    isBusy: () => Boolean(grip?.moved),
  };
}
