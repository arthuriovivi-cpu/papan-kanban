// Aturan papan. Semua fungsi mengembalikan papan baru dan tidak mengubah yang
// lama, jadi urungkan cukup dengan kembali ke papan sebelumnya.

import { deadline } from "./dates.js";
import { COLORS, nextColor } from "./labels.js";

export const COLUMNS = [
  { id: "belum", name: "Belum mulai", short: "Belum", next: "Mulai", arrive: null },
  {
    id: "jalan",
    name: "Dikerjakan",
    short: "Dikerjakan",
    next: "Siap dicek",
    arrive: "Mulai dikerjakan",
  },
  { id: "cek", name: "Tinggal dicek", short: "Dicek", next: "Tumpuk", arrive: "Siap dicek" },
  { id: "tumpuk", name: "Meja dosen", short: "Ditumpuk", next: null, arrive: "Cap, lalu tumpuk" },
];
export const DONE = "tumpuk";
export const COLUMN_IDS = COLUMNS.map((column) => column.id);
export const LIMITS = { min: 1, max: 9 };

export const emptyBoard = () => ({
  labels: [],
  tasks: {},
  columns: { belum: [], jalan: [], cek: [], tumpuk: [] },
  limit: 3,
});

export const newId = () => Math.random().toString(36).slice(2, 10);

export const columnOf = (board, id) =>
  COLUMN_IDS.find((column) => board.columns[column].includes(id));

export const labelOf = (board, task) => board.labels.find((label) => label.id === task.label);

export const openTasks = (board) =>
  COLUMN_IDS.filter((column) => column !== DONE).flatMap((column) =>
    board.columns[column].map((id) => board.tasks[id]),
  );

const withColumn = (board, column, ids) => ({
  ...board,
  columns: { ...board.columns, [column]: ids },
});

/** Tugas baru masuk paling atas di kolom pertama, tempat orang sedang melihat. */
export function addTask(board, fields, id = newId()) {
  const task = {
    id,
    title: fields.title,
    label: fields.label ?? null,
    due: fields.due ?? null,
    time: fields.due ? (fields.time ?? null) : null,
    steps: fields.steps ?? [],
    note: fields.note ?? "",
    submitted: null,
  };
  return withColumn({ ...board, tasks: { ...board.tasks, [id]: task } }, "belum", [
    id,
    ...board.columns.belum,
  ]);
}

export function updateTask(board, id, patch) {
  const task = { ...board.tasks[id], ...patch };
  if (!task.due) task.time = null;
  // Isian yang sama tidak dihitung perubahan, supaya urungkan tidak terasa macet.
  if (JSON.stringify(task) === JSON.stringify(board.tasks[id])) return board;
  return { ...board, tasks: { ...board.tasks, [id]: task } };
}

export function removeTask(board, id) {
  const column = columnOf(board, id);
  const tasks = { ...board.tasks };
  delete tasks[id];
  return withColumn(
    { ...board, tasks },
    column,
    board.columns[column].filter((x) => x !== id),
  );
}

/**
 * Pindahkan ke kolom lain atau ke urutan lain. Posisinya disebut dengan
 * tetangganya, bukan nomor urut: saat filter menyala, nomor urut yang terlihat
 * berbeda dari yang sebenarnya.
 */
export function moveTask(
  board,
  id,
  column,
  { before = null, after = null } = {},
  now = new Date(),
) {
  const from = columnOf(board, id);
  const rest = board.columns[column].filter((x) => x !== id);
  let index = 0;
  if (before && rest.includes(before)) index = rest.indexOf(before);
  else if (after && rest.includes(after)) index = rest.indexOf(after) + 1;

  const target = [...rest.slice(0, index), id, ...rest.slice(index)];
  if (from === column) {
    const same = target.every((x, i) => x === board.columns[column][i]);
    return same ? board : withColumn(board, column, target);
  }

  const moved = withColumn(
    withColumn(
      board,
      from,
      board.columns[from].filter((x) => x !== id),
    ),
    column,
    target,
  );
  // Cap hanya milik tugas yang ada di meja dosen.
  const submitted = column === DONE ? now.toISOString() : null;
  return { ...moved, tasks: { ...moved.tasks, [id]: { ...board.tasks[id], submitted } } };
}

/** Deadline terdekat di atas, tanpa deadline di bawah, sisanya tetap berurutan. */
export function sortByDue(board, column) {
  const at = (id) => (board.tasks[id].due ? deadline(board.tasks[id]).getTime() : Infinity);
  const sorted = [...board.columns[column]].sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b)));
  const same = sorted.every((id, i) => id === board.columns[column][i]);
  return same ? board : withColumn(board, column, sorted);
}

export function setLimit(board, limit) {
  const value = Math.min(LIMITS.max, Math.max(LIMITS.min, limit));
  return value === board.limit ? board : { ...board, limit: value };
}

export function addLabel(board, name, id = newId(), color = nextColor(board.labels)) {
  return { ...board, labels: [...board.labels, { id, name, color }] };
}

export function updateLabel(board, id, patch) {
  const old = board.labels.find((label) => label.id === id);
  const next = { ...old, ...patch };
  if (!next.name.trim() || !COLORS.includes(next.color)) return board;
  if (next.name === old.name && next.color === old.color) return board;
  return { ...board, labels: board.labels.map((label) => (label.id === id ? next : label)) };
}

/** Tugasnya tetap ada, hanya jadi tanpa mata kuliah. */
export function removeLabel(board, id) {
  const tasks = Object.fromEntries(
    Object.entries(board.tasks).map(([key, task]) => [
      key,
      task.label === id ? { ...task, label: null } : task,
    ]),
  );
  return { ...board, tasks, labels: board.labels.filter((label) => label.id !== id) };
}

/** Buang tugas contoh, beserta mata kuliah yang hanya dipakai tugas contoh. */
export function clearSamples(board) {
  const kept = Object.values(board.tasks).filter((task) => !task.sample);
  const ids = new Set(kept.map((task) => task.id));
  const labels = new Set(kept.map((task) => task.label));
  return {
    ...board,
    labels: board.labels.filter((label) => !label.sample || labels.has(label.id)),
    tasks: Object.fromEntries(kept.map((task) => [task.id, task])),
    columns: Object.fromEntries(
      COLUMN_IDS.map((column) => [column, board.columns[column].filter((id) => ids.has(id))]),
    ),
  };
}

export const hasSamples = (board) => Object.values(board.tasks).some((task) => task.sample);
