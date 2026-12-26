import assert from "node:assert/strict";
import { test } from "node:test";
import * as rules from "../js/board.js";
import { sampleBoard } from "../js/sample.js";

const now = new Date(2026, 11, 26, 18, 45);

/** Papan kecil: a, b, c di Belum mulai dan d di Dikerjakan. */
function smallBoard() {
  let board = rules.emptyBoard();
  for (const id of ["c", "b", "a", "d"]) board = rules.addTask(board, { title: id }, id);
  return rules.moveTask(board, "d", "jalan", {}, now);
}
const order = (board) => Object.values(board.columns).map((ids) => ids.join(""));

test("tugas baru masuk paling atas", () => {
  const board = rules.addTask(smallBoard(), { title: "Baru" }, "x");
  assert.deepEqual(order(board), ["xabc", "d", "", ""]);
  assert.equal(board.tasks.x.title, "Baru");
});

test("pindah urutan dan pindah kolom", () => {
  const board = smallBoard();
  assert.deepEqual(order(rules.moveTask(board, "a", "belum", { before: "c" })), [
    "bac",
    "d",
    "",
    "",
  ]);
  assert.deepEqual(order(rules.moveTask(board, "a", "belum", { after: "c" })), [
    "bca",
    "d",
    "",
    "",
  ]);
  assert.deepEqual(order(rules.moveTask(board, "a", "jalan", { after: "d" })), [
    "bc",
    "da",
    "",
    "",
  ]);
  assert.deepEqual(order(board), ["abc", "d", "", ""], "papan lama tidak ikut berubah");
});

test("menaruh kembali di tempat semula bukan perubahan", () => {
  const board = smallBoard();
  assert.equal(rules.moveTask(board, "b", "belum", { before: "c", after: "a" }), board);
});

test("saat difilter, tetangga yang terlihat menentukan tempatnya", () => {
  // Yang terlihat hanya a dan c. d ditaruh di bawah a, jadi harus menempel ke c atau a, bukan ke ujung.
  const board = rules.moveTask(smallBoard(), "d", "belum", { before: "c", after: "a" });
  assert.deepEqual(order(board), ["abdc", "", "", ""]);
});

test("cap hanya ada selama tugas di meja dosen", () => {
  const done = rules.moveTask(smallBoard(), "a", "tumpuk", {}, now);
  assert.equal(done.tasks.a.submitted, now.toISOString());
  assert.equal(rules.moveTask(done, "a", "cek", {}, now).tasks.a.submitted, null);
});

test("urut menurut deadline, tanpa deadline di bawah", () => {
  let board = smallBoard();
  board = rules.updateTask(board, "a", { due: null });
  board = rules.updateTask(board, "b", { due: "2026-12-28", time: "10:00" });
  board = rules.updateTask(board, "c", { due: "2026-12-28", time: "08:00" });
  board = rules.sortByDue(board, "belum");
  assert.deepEqual(order(board), ["cba", "d", "", ""]);
  assert.equal(rules.sortByDue(board, "belum"), board);
});

test("menghapus deadline ikut menghapus jamnya", () => {
  let board = rules.updateTask(smallBoard(), "a", { due: "2026-12-28", time: "10:00" });
  board = rules.updateTask(board, "a", { due: null });
  assert.equal(board.tasks.a.time, null);
});

test("menghapus mata kuliah tidak menghapus tugasnya", () => {
  let board = rules.addLabel(smallBoard(), "Basis Data", "l");
  board = rules.updateTask(board, "a", { label: "l" });
  board = rules.removeLabel(board, "l");
  assert.equal(board.tasks.a.label, null);
  assert.equal(board.labels.length, 0);
});

test("nama mata kuliah tidak boleh kosong", () => {
  const board = rules.addLabel(rules.emptyBoard(), "Basis Data", "l");
  assert.equal(rules.updateLabel(board, "l", { name: "  " }), board);
});

test("batas pengerjaan dijaga antara 1 dan 9", () => {
  assert.equal(rules.setLimit(smallBoard(), 0).limit, 1);
  assert.equal(rules.setLimit(smallBoard(), 40).limit, 9);
});

test("membuang contoh menyisakan tugas sendiri dan mata kuliahnya", () => {
  let board = sampleBoard(now);
  board = rules.addTask(board, { title: "Punyaku", label: "jarkom" }, "x");
  assert.equal(rules.hasSamples(board), true);
  board = rules.clearSamples(board);
  assert.deepEqual(order(board), ["x", "", "", ""]);
  assert.deepEqual(
    board.labels.map((label) => label.id),
    ["jarkom"],
  );
  assert.equal(rules.hasSamples(board), false);
});
