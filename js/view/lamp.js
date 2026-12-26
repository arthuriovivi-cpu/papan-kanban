// Lampu meja: tarik rantainya untuk berpindah antara siang dan malam.
// Rantainya titik-titik yang saling mengikat (integrasi Verlet), jadi ikut berayun.

import { $ } from "../dom.js";
import { isCalm } from "./motion.js";

const KEY = "numpuk-lampu";
const LINKS = 9;
const GRAVITY = 0.7;
const PULL = 16; // px tarikan sampai lampunya berpindah
const STRETCH = 34; // px paling jauh rantai bisa ditarik

export function createLamp(storage) {
  const button = $("lampu");
  const chain = $("lampu-rantai");
  const bob = $("lampu-bandul");
  const root = document.documentElement;
  let chosen = read();
  let night = false;

  // ---------- Siang atau malam ----------

  function read() {
    try {
      return storage?.getItem(KEY) ?? null;
    } catch {
      return null;
    }
  }

  /** Tanpa pilihan sendiri, ikut tema perangkat. Warnanya dibaca dari CSS (lihat .lamp). */
  function apply() {
    root.style.colorScheme = chosen === null ? "" : chosen === "malam" ? "dark" : "light";
    night = getComputedStyle(button).color === "rgb(0, 0, 0)";
    root.style.setProperty("--night", Number(night));
    root.style.setProperty("--day", Number(!night));
    button.setAttribute("aria-pressed", String(night));
  }

  function toggle() {
    chosen = night ? "siang" : "malam";
    try {
      storage?.setItem(KEY, chosen);
    } catch {
      // Tidak tersimpan, tapi lampunya tetap berpindah.
    }
    navigator.vibrate?.(8);
    apply();
  }

  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", apply);
  new MutationObserver(apply).observe(root, { attributeFilter: ["data-theme"] });

  // ---------- Rantai ----------

  let link = 0;
  let points = [];
  let held = null;
  let frame = 0;
  let quiet = 0;

  function hang() {
    const { width, height } = button.getBoundingClientRect();
    link = (height - 18) / (LINKS - 1);
    points = Array.from({ length: LINKS }, (_, i) => {
      const [x, y] = [width / 2, i * link];
      return { x, y, oldX: x, oldY: y };
    });
    draw();
  }

  function step() {
    const [anchor] = points;
    let motion = 0;
    for (const point of points.slice(1)) {
      const [x, y] = [point.x, point.y];
      point.x += (x - point.oldX) * 0.975;
      point.y += (y - point.oldY) * 0.975 + GRAVITY;
      [point.oldX, point.oldY] = [x, y];
      motion += Math.abs(point.x - x) + Math.abs(point.y - y - GRAVITY);
    }
    for (let round = 0; round < 12; round++) {
      if (held) Object.assign(points.at(-1), { x: held.x, y: held.y });
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]];
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const length = Math.hypot(dx, dy) || 1;
        const slack = ((length - link) / length) * (i === 1 ? 1 : 0.5);
        if (a !== anchor) [a.x, a.y] = [a.x + dx * slack, a.y + dy * slack];
        [b.x, b.y] = [b.x - dx * slack, b.y - dy * slack];
      }
    }
    if (held) Object.assign(points.at(-1), { x: held.x, y: held.y });
    return motion;
  }

  function draw() {
    chain.setAttribute("d", `M${points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`)}`);
    const [before, last] = points.slice(-2);
    const angle = (Math.atan2(last.x - before.x, last.y - before.y) * -180) / Math.PI;
    bob.setAttribute("transform", `translate(${last.x} ${last.y}) rotate(${angle})`);
  }

  function run() {
    const moving = step() > 0.6 || held;
    quiet = moving ? 0 : quiet + 1;
    draw();
    frame = quiet < 30 ? requestAnimationFrame(run) : 0;
  }

  function wake() {
    quiet = 0;
    frame ||= requestAnimationFrame(run);
  }

  /** Tarikan paling jauh dibatasi, seperti rantai yang sudah tegang. */
  function hold(x, y) {
    const [anchor] = points;
    const rest = link * (LINKS - 1);
    const [dx, dy] = [x - anchor.x, y - anchor.y];
    const reach = Math.hypot(dx, dy) || 1;
    const limit = Math.min(reach, rest + STRETCH);
    held = {
      ...held,
      x: anchor.x + (dx / reach) * limit,
      y: anchor.y + (dy / reach) * limit,
    };
    if (reach > rest + PULL && !held.done) {
      held.done = true;
      toggle();
    }
    wake();
  }

  button.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || isCalm()) return;
    button.setPointerCapture(event.pointerId);
    const last = points.at(-1);
    held = { x: last.x, y: last.y, offX: last.x - event.clientX, offY: last.y - event.clientY };
    wake();
  });
  button.addEventListener("pointermove", (event) => {
    if (held) hold(event.clientX + held.offX, event.clientY + held.offY);
  });
  const letGo = () => {
    pulled = held?.done;
    held = null;
  };
  let pulled = false;
  button.addEventListener("pointerup", letGo);
  button.addEventListener("pointercancel", letGo);

  /** Klik dan keyboard: rantainya disentak sebentar. */
  button.addEventListener("click", () => {
    if (pulled) {
      pulled = false;
      return;
    }
    toggle();
    if (isCalm()) return;
    const last = points.at(-1);
    held = { x: last.x + 3, y: last.y + PULL, done: true };
    wake();
    setTimeout(() => (held = null), 90);
  });
  button.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse" || held || isCalm()) return;
    points.at(-1).oldX += event.movementX > 0 ? -3 : 3;
    wake();
  });

  addEventListener("resize", hang);
  apply();
  hang();
}
