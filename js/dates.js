// Tanggal disimpan sebagai teks "2026-12-26" menurut kalender di perangkat.
// toISOString sengaja tidak dipakai karena memakai jam UTC, jadi bisa meleset sehari.

export const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
export const MONTHS = "Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des".split(" ");

const DAY_MS = 86_400_000;
const pad = (value) => String(value).padStart(2, "0");

export const toDay = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export function fromDay(day) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

export function isDay(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && toDay(fromDay(value)) === value;
}

export const isTime = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export function addDays(day, count) {
  const date = fromDay(day);
  date.setDate(date.getDate() + count);
  return toDay(date);
}

/** Selisih hari kalender. Dibulatkan karena sehari tidak selalu 24 jam di negara lain. */
export const daysBetween = (from, to) => Math.round((fromDay(to) - fromDay(from)) / DAY_MS);

/** Saat deadline lewat. Tanpa jam, tugas masih aman sampai harinya habis. */
export function deadline({ due, time }) {
  const date = fromDay(due);
  if (time) date.setHours(...time.split(":").map(Number));
  else date.setHours(24);
  return date;
}

export const clock = (time) => time.replace(":", ".");

export const shortDate = (date) => `${date.getDate()} ${MONTHS[date.getMonth()]}`;
export const fullDate = (date) => `${shortDate(date)} ${date.getFullYear()}`;

/**
 * Deadline dalam kata-kata. `state`: "late" sudah lewat, "soon" hari ini atau
 * besok, "later" sisanya. Tugas tanpa deadline menghasilkan null.
 */
export function describeDue(task, now) {
  if (!task.due) return null;
  const late = now - deadline(task);
  if (late >= 0) return { state: "late", day: lateText(task, late, now), time: "" };

  const distance = daysBetween(toDay(now), task.due);
  return {
    state: distance <= 1 ? "soon" : "later",
    day: dayText(task.due, distance),
    time: task.time ? clock(task.time) : "",
  };
}

function lateText(task, late, now) {
  if (!task.time) return `Lewat ${daysBetween(task.due, toDay(now))} hari`;
  const minutes = Math.floor(late / 60_000);
  if (minutes < 1) return "Baru saja lewat";
  if (minutes < 60) return `Lewat ${minutes} menit`;
  if (minutes < 1440) return `Lewat ${Math.floor(minutes / 60)} jam`;
  return `Lewat ${Math.floor(minutes / 1440)} hari`;
}

function dayText(day, distance) {
  if (distance < 3) return ["Hari ini", "Besok", "Lusa"][distance];
  const date = fromDay(day);
  if (distance < 7) return `${DAYS[date.getDay()]} ${shortDate(date)}`;
  return distance < 300 ? shortDate(date) : fullDate(date);
}

/** Untuk isian deadline: "Minggu, 27 Des". Tahunnya ditulis kalau masih lama. */
export function longDay(day, now) {
  const date = fromDay(day);
  const near = Math.abs(daysBetween(toDay(now), day)) < 300;
  return `${DAYS[date.getDay()]}, ${near ? shortDate(date) : fullDate(date)}`;
}

/** Tulisan kecil di cap: seberapa telat tugasnya saat ditumpuk. */
export function lateness(task) {
  if (!task.due || !task.submitted) return "";
  const late = new Date(task.submitted) - deadline(task);
  if (late < 0) return "";
  const text = lateText(task, late, new Date(task.submitted));
  return text.replace("Baru saja lewat", "Telat sedikit").replace("Lewat", "Telat");
}
