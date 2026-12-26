import { addDays, toDay } from "./dates.js";
import { shorthandGap } from "./labels.js";

export const NO_FILTER = { text: "", labels: [], soon: false };
export const SOON_DAYS = 3;

export const isFiltering = ({ text, labels, soon }) =>
  text.trim() !== "" || labels.length > 0 || soon;

const plain = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** Deadline hari ini sampai dua hari lagi, termasuk yang sudah lewat. */
export const isSoon = (task, now) => Boolean(task.due) && task.due < addDays(toDay(now), SOON_DAYS);

export function matches(task, label, filter, now) {
  if (filter.labels.length > 0 && !filter.labels.includes(task.label)) return false;
  if (filter.soon && !isSoon(task, now)) return false;

  const query = plain(filter.text).trim();
  if (query === "") return true;
  // Mengetik "jarkom" juga menemukan semua tugas Jaringan Komputer.
  if (label && shorthandGap(query, label.name) >= 0) return true;
  const haystack = plain([task.title, task.note, ...task.steps.map((step) => step.text)].join(" "));
  return query.split(/\s+/).every((word) => haystack.includes(word));
}
