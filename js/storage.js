// Membaca dan menulis papan di localStorage. Isinya bisa saja rusak, hasil
// suntingan tangan, atau dari versi lain, jadi selalu dirapikan dulu.

import { COLUMN_IDS, DONE, LIMITS, emptyBoard } from "./board.js";
import { isDay, isTime } from "./dates.js";
import { COLORS } from "./labels.js";

export const KEY = "numpuk";
const BROKEN_KEY = "numpuk-tidak-terbaca";
const VERSION = 1;

export function loadBoard(storage) {
  let text;
  try {
    text = storage.getItem(KEY);
  } catch {
    return { board: null, problem: "blocked" };
  }
  if (text === null) return { board: null, problem: null };

  const board = readBoard(text);
  if (board) return { board, problem: null };
  // Jangan ditimpa: siapa tahu isinya masih bisa diselamatkan.
  try {
    storage.setItem(BROKEN_KEY, text);
  } catch {
    // Penyimpanan penuh. Tidak ada yang bisa dilakukan selain memberi tahu.
  }
  return { board: null, problem: "broken" };
}

export function saveBoard(storage, board) {
  try {
    storage.setItem(KEY, JSON.stringify({ version: VERSION, ...board }));
    return true;
  } catch {
    return false;
  }
}

export function readBoard(text) {
  try {
    const data = JSON.parse(text);
    return isObject(data) && isObject(data.tasks) && isObject(data.columns) ? clean(data) : null;
  } catch {
    return null;
  }
}

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
const list = (value) => (Array.isArray(value) ? value : []);
const string = (value) => (typeof value === "string" ? value : "");

function clean(data) {
  const board = emptyBoard();
  board.labels = cleanLabels(data.labels);
  const known = new Set(board.labels.map((label) => label.id));

  for (const [id, raw] of Object.entries(data.tasks)) {
    const task = cleanTask(id, raw, known);
    if (task) board.tasks[id] = task;
  }

  // Tiap tugas harus ada di tepat satu kolom.
  const placed = new Set();
  for (const column of COLUMN_IDS) {
    for (const id of list(data.columns[column])) {
      if (!Object.hasOwn(board.tasks, id) || placed.has(id)) continue;
      placed.add(id);
      board.columns[column].push(id);
    }
  }
  for (const id of Object.keys(board.tasks)) if (!placed.has(id)) board.columns.belum.push(id);

  for (const task of Object.values(board.tasks)) {
    const done = board.columns[DONE].includes(task.id);
    if (!done) task.submitted = null;
    else if (!task.submitted) task.submitted = new Date().toISOString();
  }

  const limit = Math.round(data.limit);
  if (limit >= LIMITS.min && limit <= LIMITS.max) board.limit = limit;
  return board;
}

function cleanLabels(raw) {
  const seen = new Set();
  return list(raw)
    .filter(isObject)
    .map((label) => ({
      id: string(label.id),
      name: string(label.name).trim(),
      color: COLORS.includes(label.color) ? label.color : COLORS[0],
      ...(label.sample === true && { sample: true }),
    }))
    .filter(({ id, name }) => id && name && !seen.has(id) && seen.add(id));
}

function cleanTask(id, raw, labels) {
  if (!isObject(raw) || !string(raw.title).trim()) return null;
  const due = isDay(raw.due) ? raw.due : null;
  return {
    id,
    title: raw.title.trim(),
    label: labels.has(raw.label) ? raw.label : null,
    due,
    time: due && isTime(raw.time) ? raw.time : null,
    steps: list(raw.steps)
      .filter((step) => isObject(step) && string(step.text).trim())
      .map((step) => ({ text: step.text, done: step.done === true })),
    note: string(raw.note),
    submitted: Number.isNaN(Date.parse(raw.submitted)) ? null : raw.submitted,
    ...(raw.sample === true && { sample: true }),
  };
}
