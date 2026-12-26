// Membaca satu baris seperti "Laporan modul 5 #jarkom besok 23.59".

import { DAYS, addDays, daysBetween, fromDay, isDay, toDay } from "./dates.js";
import { labelName, searchLabels } from "./labels.js";

const HASHTAG = /(^|\s)#([\p{L}\d][\p{L}\d_-]*)/u;

const DAY_NAMES = "senin|selasa|rabu|kamis|jum'?at|sabtu|minggu";
const MONTH_NAMES =
  "jan(?:uari)?|feb(?:ruari)?|mar(?:et)?|apr(?:il)?|mei|juni?|juli?|ag(?:u(?:stus)?|t|s)|sept?(?:ember)?|okt(?:ober)?|nov(?:ember)?|des(?:ember)?";
const MONTH_KEYS = "jan feb mar apr mei jun jul ag sep okt nov des".split(" ");

// Semua pola menempel di akhir teks. "Esai Minggu Berdarah" jadi tetap judul biasa.
const DATES = [
  [/(?:hari ini|malam ini|nanti malam)$/, (today) => today],
  [/besok(?: (?:pagi|siang|sore|malam))?$/, (today) => addDays(today, 1)],
  [/lusa$/, (today) => addDays(today, 2)],
  [/(\d{1,2}) hari lagi$/, (today, count) => addDays(today, Number(count))],
  [/(\d{1,2}) minggu lagi$/, (today, count) => addDays(today, Number(count) * 7)],
  [/minggu depan$/, (today) => addDays(today, 7)],
  [new RegExp(`(?:hari )?(${DAY_NAMES})(?: (ini|depan))?$`), weekday],
  [/(?:tanggal|tgl)\.? ?(\d{1,2})$/, dayOfMonth],
  [
    new RegExp(`(\\d{1,2}) ?(${MONTH_NAMES})(?: (\\d{4}))?$`),
    (today, date, month, year) =>
      calendar(today, date, MONTH_KEYS.findIndex((key) => month.startsWith(key)) + 1, year),
  ],
  [/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/, calendar],
];

const PART = "(pagi|siang|sore|malam|wib)";
const SPOKEN_TIME = new RegExp(`(?:jam|pukul|pkl)\\.? ?(\\d{1,2})(?:[.:](\\d{2}))?(?: ?${PART})?$`);
const BARE_TIME = new RegExp(`(\\d{1,2})[.:](\\d{2})(?: ?${PART})?$`);

// Kata sambung sebelum tanggal ikut dibuang: "Slide, deadline Senin" menjadi "Slide".
const JOINER =
  /(?:[\s,;:(-]+|(?:^|\s)(?:deadline|dl|tenggat|batas|batasnya|sebelum|paling lambat|maksimal|sampai|untuk|buat|pada|hari))$/i;

/**
 * Hasilnya judul yang sudah bersih, ditambah mata kuliah dan deadline yang
 * dikenali. `skip` berisi bagian yang tidak boleh dibaca, karena penulisnya
 * sudah membatalkannya atau memilih sendiri.
 */
export function parseTask(text, { labels, now, skip = {} }) {
  let title = text.replace(/\s+/g, " ").trim();
  let label = null;
  let newLabel = null;

  const tag = skip.label ? null : HASHTAG.exec(title);
  if (tag) {
    label = searchLabels(labels, tag[2])[0]?.id ?? null;
    if (!label) newLabel = labelName(tag[2]);
    title = title.replace(tag[0], "").replace(/\s+/g, " ").trim();
  }

  if (skip.due) return { title, label, newLabel, due: null, time: null };
  const found = readDeadline(title, now);
  return { title: found.title, label, newLabel, due: found.due, time: found.time };
}

function readDeadline(title, now) {
  const today = toDay(now);
  let rest = title;
  let due = null;
  let time = null;

  // Jam boleh ditulis sebelum atau sesudah harinya.
  for (let turn = 0; turn < 3; turn += 1) {
    const spoken = !time && takeTime(rest, SPOKEN_TIME);
    const date = !due && takeDate(rest, today);
    const bare = !time && !date && takeTime(rest, BARE_TIME);
    const hit = spoken || date || bare;
    if (!hit) break;
    // "Rangkum bab 2.10" bukan pukul 02.10, jadi jam polos butuh hari di dekatnya.
    if (hit === bare && !due && !takeDate(trimJoiner(bare.rest), today)) break;
    if (hit === date) due = date.day;
    else time = hit.time;
    rest = trimJoiner(hit.rest);
  }

  if (!due && !time) return { title, due: null, time: null };
  if (!due) due = nextTime(time, now);
  return { title: rest, due, time };
}

function takeDate(text, today) {
  const lower = text.toLowerCase();
  for (const [pattern, resolve] of DATES) {
    const match = pattern.exec(lower);
    if (!match || !startsWord(lower, match.index)) continue;
    const day = resolve(today, ...match.slice(1));
    if (day) return { rest: text.slice(0, match.index), day };
  }
  return null;
}

function takeTime(text, pattern) {
  const lower = text.toLowerCase();
  const match = pattern.exec(lower);
  if (!match || !startsWord(lower, match.index)) return null;
  const time = toTime(Number(match[1]), Number(match[2] ?? 0), match[3]);
  return time && { rest: text.slice(0, match.index), time };
}

const startsWord = (text, index) => index === 0 || /[\s,;:(-]/.test(text[index - 1]);

function trimJoiner(text) {
  let rest = text;
  while (JOINER.test(rest)) rest = rest.replace(JOINER, "");
  return rest;
}

function toTime(hour, minute, part) {
  let value = hour;
  if (part === "malam" && hour === 12) return "23:59";
  if ((part === "sore" || part === "malam") && hour < 12) value += 12;
  if (part === "siang" && hour < 7) value += 12;
  if (value === 24 && minute === 0) return "23:59"; // "24.00" maksudnya sampai hari itu habis
  if (value > 23 || minute > 59) return null;
  return `${String(value).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** Jam saja, tanpa hari: hari ini kalau belum lewat, besok kalau sudah. */
function nextTime(time, now) {
  const [hour, minute] = time.split(":").map(Number);
  const passed = now.getHours() * 60 + now.getMinutes() >= hour * 60 + minute;
  return addDays(toDay(now), passed ? 1 : 0);
}

function weekday(today, name, which) {
  const target = DAYS.findIndex((day) => day.toLowerCase() === name.replace("'", ""));
  const current = fromDay(today).getDay();
  if (which === "depan") {
    const monday = addDays(today, 7 - ((current + 6) % 7));
    return addDays(monday, (target + 6) % 7);
  }
  const distance = (target - current + 7) % 7;
  return addDays(today, distance === 0 && which !== "ini" ? 7 : distance);
}

/** "tgl 5": tanggal 5 terdekat yang belum lewat. */
function dayOfMonth(today, date) {
  const [year, month] = today.split("-").map(Number);
  for (let ahead = 0; ahead < 12; ahead += 1) {
    const at = new Date(year, month - 1 + ahead, 1);
    const day = format(at.getFullYear(), at.getMonth() + 1, date);
    if (isDay(day) && day >= today) return day;
  }
  return null;
}

/** Tanpa tahun, "5 Jan" berarti 5 Januari berikutnya. */
function calendar(today, date, month, year) {
  if (year) return valid(format(year, month, date));
  const thisYear = Number(today.slice(0, 4));
  for (let ahead = 0; ahead < 5; ahead += 1) {
    const day = format(thisYear + ahead, month, date);
    if (isDay(day) && daysBetween(today, day) >= 0) return day;
  }
  return null;
}

const format = (year, month, date) =>
  `${year}-${String(month).padStart(2, "0")}-${String(date).padStart(2, "0")}`;
const valid = (day) => (isDay(day) ? day : null);

/**
 * Potong kalimatnya menjadi bagian yang dikenali dan yang tetap jadi judul, supaya
 * yang dikenali bisa ditandai: [["Laporan ", false], ["#jarkom besok", true]].
 * Judul selalu berisi kata-kata aslinya dengan urutan yang sama.
 */
export function highlight(text, title) {
  const words = title === "" ? [] : title.split(" ");
  const parts = [];
  const add = (piece, known) => {
    const last = parts.at(-1);
    if (last?.[1] === known) last[0] += piece;
    else if (piece !== "") parts.push([piece, known]);
  };

  let gap = "";
  for (const [piece] of text.matchAll(/\S+|\s+/g)) {
    if (/^\s/.test(piece)) {
      gap = piece;
      continue;
    }
    // Tanda baca setelah kata terakhir judul ikut dibuang, tapi "Slide," tetap milik judul.
    const known = words.length === 0 || !piece.startsWith(words[0]);
    if (!known) words.shift();
    // Spasi hanya ditandai kalau kedua sisinya dikenali.
    add(gap, known && (parts.at(-1)?.[1] ?? false));
    add(piece, known);
    gap = "";
  }
  add(gap, false);
  return parts;
}
