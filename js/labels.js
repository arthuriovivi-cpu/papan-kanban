// Mata kuliah: warna stopmapnya, dan cara mengenalinya dari singkatan.

export const COLORS = ["biru", "kuning", "merah", "hijau", "jingga", "ungu", "toska"];

const wordsOf = (text) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
const squash = (text) => wordsOf(text).join("");

/**
 * Mahasiswa menyingkat mata kuliah dengan mengambil awal tiap katanya: "jarkom"
 * dari JARingan KOMputer, "matdis" dari MATematika DISkrit, "pbo" dari huruf
 * pertamanya. Hasilnya jumlah kata yang dilewati, atau -1 kalau tidak cocok.
 *
 * `jumps` adalah berapa kali boleh melompat di tengah kata. Satu lompatan cukup
 * untuk "alpro" dari ALgoritma dan PemROgraman.
 */
export function shorthandGap(query, name, jumps = 0) {
  const words = wordsOf(name);
  const eat = (rest, index, left) => {
    if (rest === "") return 0;
    let best = -1;
    for (let at = index; at < words.length; at += 1) {
      for (const [length, jumped] of heads(rest, words[at], left)) {
        const gap = eat(rest.slice(length), at + 1, left - jumped);
        if (gap >= 0 && (best < 0 || gap + at - index < best)) best = gap + at - index;
      }
    }
    return best;
  };
  const text = squash(query);
  return text === "" ? -1 : eat(text, 0, jumps);
}

/** Potongan awal `rest` yang bisa berasal dari `word`: [panjang, jumlah lompatan]. */
function heads(rest, word, jumps) {
  const found = [];
  let from = 0;
  let jumped = 0;
  for (let i = 0; i < rest.length; i += 1) {
    let at = from;
    if (word[at] !== rest[i]) {
      // Huruf pertama tidak boleh dilompati, karena singkatan selalu mulai dari situ.
      at = i > 0 && jumped < jumps ? word.indexOf(rest[i], from) : -1;
      jumped += 1;
    }
    if (at < 0) break;
    found.push([i + 1, jumped]);
    from = at + 1;
  }
  return found;
}

/** Mata kuliah yang cocok, paling mirip lebih dulu. */
export function searchLabels(labels, query) {
  const text = squash(query);
  return labels
    .map((label) => {
      const name = squash(label.name);
      const gap = shorthandGap(text, label.name);
      const looseGap = text.length > 2 ? shorthandGap(text, label.name, 1) : -1;
      let rank = looseGap < 0 ? Infinity : 100 + looseGap;
      if (gap >= 0) rank = 2 + gap;
      if (name.startsWith(text)) rank = 1;
      if (name === text) rank = 0;
      return { label, rank };
    })
    .filter(({ rank }) => rank < Infinity)
    .sort((a, b) => a.rank - b.rank)
    .map(({ label }) => label);
}

/** "#metode-penelitian" yang belum dikenal menjadi "Metode Penelitian". */
export const labelName = (text) =>
  text
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");

/** Warna yang paling jarang dipakai, supaya dua mata kuliah tidak kembar. */
export function nextColor(labels) {
  const used = (color) => labels.filter((label) => label.color === color).length;
  return COLORS.reduce((best, color) => (used(color) < used(best) ? color : best));
}
