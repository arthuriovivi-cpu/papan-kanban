// Semua gerakan lewat sini, supaya pengaturan "kurangi gerakan" cukup dicek di satu tempat.

const calm = matchMedia("(prefers-reduced-motion: reduce)");
export const isCalm = () => calm.matches;
export const smooth = () => (calm.matches ? "auto" : "smooth");

export const SETTLE = "cubic-bezier(0.2, 0.9, 0.3, 1)";
/** Pegas: sedikit kelewatan, lalu kembali. */
export const SPRING = spring(0.6, 1.15);

/** Browser lama tidak kenal linear(), jadi diganti kurva yang mirip. */
function spring(damping, swings) {
  if (!CSS.supports("animation-timing-function", "linear(0, 1)")) {
    return "cubic-bezier(0.3, 1.4, 0.5, 1)";
  }
  const speed = swings * 2 * Math.PI;
  const decay = (damping / Math.sqrt(1 - damping ** 2)) * speed;
  const at = (t) =>
    1 - Math.exp(-decay * t) * (Math.cos(speed * t) + (decay / speed) * Math.sin(speed * t));
  const steps = Array.from({ length: 31 }, (_, i) => at(i / 30).toFixed(3));
  return `linear(${steps.join(", ")}, 1)`;
}

const sliding = new WeakMap();

/**
 * Jalankan `mutate`, lalu geser tiap elemen dari tempat lamanya ke tempat baru.
 * Elemen yang masih bergerak dilanjutkan dari posisinya sekarang, tidak melompat.
 */
export function slide(elements, mutate, options) {
  if (calm.matches) {
    mutate();
    return;
  }
  const before = new Map([...elements].map((node) => [node, node.getBoundingClientRect()]));
  mutate();
  for (const node of before.keys()) sliding.get(node)?.cancel();
  for (const [node, from] of before) if (node.isConnected) slideFrom(node, from, options);
}

function slideFrom(node, from, { duration = 240, easing = SETTLE, delay = 0 } = {}) {
  const to = node.getBoundingClientRect();
  const [x, y] = [from.left - to.left, from.top - to.top];
  if (from.width === 0 || (Math.abs(x) < 1 && Math.abs(y) < 1)) return;
  // `translate` terpisah dari `transform`, jadi kemiringan kartu di tumpukan tidak hilang.
  const move = node.animate([{ translate: `${x}px ${y}px` }, { translate: "0px 0px" }], {
    duration,
    easing,
    delay,
    fill: "backwards",
  });
  sliding.set(node, move);
}

/**
 * Seperti `slide`, tapi untuk perubahan papan apa pun: kartu yang pindah kolom
 * diterbangkan, sisanya digeser. `skip` adalah kartu yang sudah diurus sendiri,
 * `fallback` tujuan lain kalau kolomnya sedang tidak terlihat, dan `prepare`
 * dijalankan pada tiruan kartunya sebelum terbang.
 */
export function reflow(cards, mutate, { skip = null, fallback = () => null, prepare } = {}) {
  if (calm.matches) {
    mutate();
    return;
  }
  const before = cards
    .filter((node) => node !== skip)
    .map((node) => ({ node, from: node.getBoundingClientRect(), list: node.parentElement }));
  mutate();
  for (const { node } of before) sliding.get(node)?.cancel();
  for (const { node, from, list } of before) {
    if (!node.isConnected) continue;
    if (node.parentElement === list) slideFrom(node, from);
    else land(node, from, { to: fallback(node), prepare: prepare?.(node, list) });
  }
}

const landings = new WeakMap();

/** Sembunyikan kartu asli selama tiruannya terbang, lalu tampilkan lagi. */
export async function land(node, from, { to = null, prepare } = {}) {
  if (calm.matches) return;
  const token = {};
  landings.set(node, token);
  node.classList.add("is-landing");
  const float = floating(node, from);
  await prepare?.(float);
  await fly(node, { from: float, to: to ?? node.getBoundingClientRect(), shrink: Boolean(to) });
  // Kalau kartunya keburu dipindah lagi, biarkan penerbangan terakhir yang membukanya.
  if (landings.get(node) === token) node.classList.remove("is-landing");
}

/** Terbangkan tiruan kartu ke tujuannya, di atas segalanya supaya tidak terpotong tepi kolom. */
export async function fly(card, { from: float, to = card.getBoundingClientRect(), shrink }) {
  if (calm.matches) {
    float.remove();
    return;
  }
  const { transform, width, height } = getComputedStyle(float);
  const { left, top } = float.getBoundingClientRect();
  const far = Math.hypot(to.left - left, to.top - top);
  const goal = shrink
    ? {
        transform: `translate(${to.left + to.width / 2 - parseFloat(width) / 2}px, ${to.top}px) scale(0.12)`,
        width,
        height,
        opacity: 0.2,
      }
    : {
        transform: `translate(${to.left}px, ${to.top}px)`,
        width: `${to.width}px`,
        height: `${to.height}px`,
        opacity: 1,
      };
  float.style.transformOrigin = shrink ? "50% 0" : "";
  const flight = float.animate([{ transform, width, height, opacity: 1 }, goal], {
    duration: Math.min(560, 260 + far * 0.35),
    easing: shrink ? "cubic-bezier(0.5, 0, 0.6, 1)" : SPRING,
    fill: "forwards",
  });
  await flight.finished.catch(() => {});
  float.remove();
}

/** Tiruan kartu yang melayang di atas halaman, persis di tempat aslinya. */
export function floating(card, rect = card.getBoundingClientRect()) {
  const float = card.cloneNode(true);
  float.removeAttribute("data-id");
  float.classList.remove("is-source", "is-lifted", "is-landing", "is-aimed");
  float.classList.add("is-floating");
  float.inert = true;
  float.style.width = `${rect.width}px`;
  float.style.height = `${rect.height}px`;
  float.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
  document.body.append(float);
  return float;
}

/** Bagikan kartu dari satu titik ke tempatnya masing-masing, seperti awal permainan. */
export async function deal(cards, origin) {
  if (calm.matches) return;
  // Disembunyikan dulu sambil menunggu hurufnya, karena ukuran kartu bergantung padanya.
  for (const card of cards) card.classList.add("is-landing");
  await Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 400))]);
  const start = origin.getBoundingClientRect();
  const seen = cards
    .map((card) => ({ card, to: card.getBoundingClientRect() }))
    .filter(({ card, to }) => {
      const covered = card.matches(".pile:not(.is-fanned) > :nth-child(n + 7)");
      return !covered && to.left < innerWidth && to.top < innerHeight && to.height > 0;
    });
  for (const card of cards) {
    if (!seen.some((entry) => entry.card === card)) card.classList.remove("is-landing");
  }
  const every = Math.min(40, 600 / seen.length);
  await Promise.all(
    seen.map(async ({ card, to }, index) => {
      const float = floating(card, to);
      const x = start.left + start.width / 2 - to.left - to.width / 2;
      const y = start.top - to.top;
      await float
        .animate(
          [
            { translate: `${x}px ${y}px`, rotate: "-24deg", scale: 0.1 },
            { translate: "0px 0px", rotate: "0deg", scale: 1 },
          ],
          { duration: 540, delay: index * every, easing: SPRING, fill: "both" },
        )
        .finished.catch(() => {});
      float.remove();
      card.classList.remove("is-landing");
    }),
  );
}

/** Kartu mengintip ke samping lalu kembali, untuk memberi tahu bahwa ia bisa digeser. */
export async function peek(card, note) {
  if (calm.matches || !card) return;
  const float = floating(card);
  card.classList.add("is-source");
  card.dataset.move = note;
  const show = float.animate(
    [
      { translate: "0px 0px", rotate: "0deg" },
      { translate: "124px 0px", rotate: "2.5deg", offset: 0.35, easing: "ease-in-out" },
      { translate: "124px 0px", rotate: "2.5deg", offset: 0.62, easing: SETTLE },
      { translate: "0px 0px", rotate: "0deg" },
    ],
    { duration: 1500, easing: SETTLE },
  );
  // Begitu layar disentuh, contohnya berhenti.
  const stop = () => show.cancel();
  addEventListener("pointerdown", stop, true);
  await show.finished.catch(() => {});
  removeEventListener("pointerdown", stop, true);
  float.remove();
  card.classList.remove("is-source");
  delete card.dataset.move;
}

/** Tunjukkan kartu yang dimaksud tanpa menggeser apa pun. */
export function nudge(card) {
  if (calm.matches) return;
  card.animate(
    [{ rotate: "0deg" }, { rotate: "-1.6deg" }, { rotate: "1.4deg" }, { rotate: "0deg" }],
    { duration: 320, iterations: 2 },
  );
}
