// Semua gerakan lewat sini, supaya pengaturan "kurangi gerakan" cukup dicek di satu tempat.

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const SETTLE = "cubic-bezier(0.2, 0.9, 0.3, 1)";

const sliding = new WeakMap();

/**
 * Jalankan `mutate`, lalu geser tiap elemen dari tempat lamanya ke tempat baru.
 * Elemen yang masih bergerak dilanjutkan dari posisinya sekarang, tidak melompat.
 */
export function slide(elements, mutate) {
  if (calm.matches) {
    mutate();
    return;
  }
  const before = new Map([...elements].map((node) => [node, node.getBoundingClientRect()]));
  mutate();
  for (const node of before.keys()) sliding.get(node)?.cancel();
  for (const [node, from] of before) if (node.isConnected) slideFrom(node, from);
}

function slideFrom(node, from) {
  const to = node.getBoundingClientRect();
  const [x, y] = [from.left - to.left, from.top - to.top];
  if (from.width === 0 || (Math.abs(x) < 1 && Math.abs(y) < 1)) return;
  // `translate` terpisah dari `transform`, jadi kemiringan kartu di tumpukan tidak hilang.
  const move = node.animate([{ translate: `${x}px ${y}px` }, { translate: "0px 0px" }], {
    duration: 220,
    easing: SETTLE,
  });
  sliding.set(node, move);
}

/**
 * Seperti `slide`, tapi untuk perubahan papan apa pun: kartu yang pindah kolom
 * diterbangkan, sisanya digeser. `skip` adalah kartu yang sudah diurus sendiri.
 * `fallback` memberi tujuan lain kalau kolomnya sedang tidak terlihat.
 */
export function reflow(cards, mutate, { skip = null, fallback = () => null, onLand } = {}) {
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
    else land(node, from, fallback(node)).then(() => onLand?.(node, list));
  }
}

const landings = new WeakMap();

/** Sembunyikan kartu asli selama tiruannya terbang, lalu tampilkan lagi. */
export async function land(node, from, fallback = null) {
  const token = {};
  landings.set(node, token);
  node.classList.add("is-landing");
  await fly(node, {
    from,
    to: fallback ?? node.getBoundingClientRect(),
    shrink: Boolean(fallback),
  });
  // Kalau kartunya keburu dipindah lagi, biarkan penerbangan terakhir yang membukanya.
  if (landings.get(node) === token) node.classList.remove("is-landing");
}

/**
 * Terbangkan tiruan kartu ke tujuan, di atas segalanya supaya tidak terpotong
 * tepi kolom. `from` boleh berupa kotak ukuran, atau tiruan yang sudah melayang.
 */
export async function fly(card, { from, to = card.getBoundingClientRect(), shrink = false }) {
  if (calm.matches) {
    if (from instanceof Element) from.remove();
    return;
  }
  const float = from instanceof Element ? from : floating(card, from);
  const start = getComputedStyle(float);
  const end = shrink
    ? {
        transform: `translate(${to.left}px, ${to.top}px) scale(0.2)`,
        width: start.width,
        opacity: 0,
      }
    : { transform: `translate(${to.left}px, ${to.top}px)`, width: `${to.width}px`, opacity: 1 };
  const flight = float.animate(
    [{ transform: start.transform, width: start.width, opacity: 1 }, end],
    { duration: from instanceof Element ? 200 : 320, easing: SETTLE, fill: "forwards" },
  );
  await flight.finished.catch(() => {});
  float.remove();
}

/** Tiruan kartu yang melayang di atas halaman, persis di tempat aslinya. */
export function floating(card, rect = card.getBoundingClientRect()) {
  const float = card.cloneNode(true);
  float.removeAttribute("data-id");
  float.classList.remove("is-source", "is-lifted", "is-landing");
  float.classList.add("is-floating");
  float.inert = true;
  float.style.width = `${rect.width}px`;
  float.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
  document.body.append(float);
  return float;
}

/** Cap jatuh ke atas map, lalu mapnya sedikit tertekan. */
export function pressStamp(card) {
  if (calm.matches) return;
  card.querySelector(".stamp").animate(
    [
      { scale: 2.1, opacity: 0, easing: "cubic-bezier(0.5, 0, 0.9, 0.4)" },
      { scale: 0.94, opacity: 1, offset: 0.55 },
      { scale: 1, opacity: 1 },
    ],
    { duration: 300 },
  );
  card.animate([{ scale: 1 }, { scale: 0.985, offset: 0.55 }, { scale: 1 }], { duration: 340 });
}

/** Tunjukkan kartu yang dimaksud tanpa menggeser apa pun. */
export function nudge(card) {
  if (calm.matches) return;
  card.animate(
    [{ rotate: "0deg" }, { rotate: "-1.6deg" }, { rotate: "1.4deg" }, { rotate: "0deg" }],
    { duration: 320, iterations: 2 },
  );
}

export const smooth = () => (calm.matches ? "auto" : "smooth");
