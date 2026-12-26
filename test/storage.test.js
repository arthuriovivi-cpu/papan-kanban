import assert from "node:assert/strict";
import { test } from "node:test";
import { addLabel, addTask, emptyBoard, moveTask } from "../js/board.js";
import { sampleBoard } from "../js/sample.js";
import { KEY, loadBoard, readBoard, saveBoard } from "../js/storage.js";
import { createStore } from "../js/store.js";

const now = new Date(2026, 11, 26, 18, 45);

function memory(start = {}) {
  const data = new Map(Object.entries(start));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}

test("papan yang disimpan terbaca sama persis", () => {
  const storage = memory();
  const board = sampleBoard(now);
  assert.equal(saveBoard(storage, board), true);
  assert.deepEqual(loadBoard(storage), { board, problem: null });
});

test("kunjungan pertama belum punya papan", () => {
  assert.deepEqual(loadBoard(memory()), { board: null, problem: null });
});

test("data rusak tidak ditimpa, tapi dipisahkan", () => {
  const storage = memory({ [KEY]: "{tasks:" });
  assert.deepEqual(loadBoard(storage), { board: null, problem: "broken" });
  assert.equal(storage.data.get("numpuk-tidak-terbaca"), "{tasks:");
});

test("penyimpanan yang diblokir browser tidak membuat halaman gagal", () => {
  const blocked = {
    getItem: () => {
      throw new Error("SecurityError");
    },
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
  };
  assert.deepEqual(loadBoard(blocked), { board: null, problem: "blocked" });
  assert.equal(saveBoard(blocked, emptyBoard()), false);
});

test("isi yang aneh dirapikan", () => {
  const board = readBoard(
    JSON.stringify({
      labels: [{ id: "l", name: "Basdat", color: "neon" }, { id: "", name: "x" }, null],
      tasks: {
        a: {
          title: " Sah ",
          label: "l",
          due: "2026-02-31",
          time: "10:00",
          steps: [{ text: "ok" }, 5],
        },
        b: {
          title: "Tidak ada di kolom mana pun",
          label: "hilang",
          due: "2026-12-28",
          time: "99:99",
        },
        c: { title: "" },
        d: { title: "Selesai tanpa tanggal cap" },
      },
      columns: { belum: ["a", "a", "zzz"], jalan: ["a"], tumpuk: ["d"], asing: ["b"] },
      limit: 500,
    }),
  );
  assert.deepEqual(board.columns, { belum: ["a", "b"], jalan: [], cek: [], tumpuk: ["d"] });
  assert.equal(board.labels[0].color, "biru");
  assert.equal(board.labels.length, 1);
  assert.deepEqual(board.tasks.a.steps, [{ text: "ok", done: false }]);
  assert.equal(board.tasks.a.title, "Sah");
  assert.equal(board.tasks.a.due, null);
  assert.equal(board.tasks.a.time, null);
  assert.equal(board.tasks.b.label, null);
  assert.equal(board.tasks.b.time, null);
  assert.ok(Date.parse(board.tasks.d.submitted));
  assert.equal(board.limit, 3);
});

test("yang bukan papan ditolak", () => {
  for (const text of ["null", "[]", "5", '"x"', "{}", '{"tasks":[],"columns":{}}']) {
    assert.equal(readBoard(text), null, text);
  }
});

test("urungkan dan ulangi", () => {
  const seen = [];
  const store = createStore(emptyBoard(), (board, reason) => seen.push(reason));
  const first = addLabel(store.board, "Basis Data", "l");
  store.change(first);
  const second = addTask(first, { title: "ERD" }, "a");
  store.change(second);
  assert.equal(store.undo(), true);
  assert.equal(store.board, first);
  assert.equal(store.redo(), true);
  assert.equal(store.board, second);
  assert.equal(store.redo(), false);
  store.undo();
  store.change(addTask(first, { title: "Lain" }, "b"));
  assert.equal(store.redo(), false, "perubahan baru menghapus jalur ulangi");
  assert.deepEqual(seen, ["change", "change", "undo", "redo", "undo", "change"]);
});

test("beberapa geseran keyboard dihitung satu urungkan", () => {
  let start = addTask(emptyBoard(), { title: "A" }, "a");
  start = addTask(start, { title: "B" }, "b");
  const store = createStore(start, () => {});
  store.preview(moveTask(store.board, "a", "jalan", {}, now));
  store.preview(moveTask(store.board, "a", "cek", {}, now));
  store.change(store.board, { from: start });
  assert.deepEqual(store.board.columns.cek, ["a"]);
  store.undo();
  assert.equal(store.board, start);
  assert.equal(store.undo(), false);
});
