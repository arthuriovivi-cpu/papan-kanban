import assert from "node:assert/strict";
import { test } from "node:test";
import { NO_FILTER, isFiltering, matches } from "../js/filter.js";

const now = new Date(2026, 11, 26, 18, 45);
const label = { id: "a", name: "Jaringan Komputer" };
const task = {
  title: "Laporan praktikum modul 5",
  label: "a",
  due: "2026-12-27",
  note: "Format PDF",
  steps: [{ text: "Tabel routing" }],
};
const hit = (filter, other = {}) =>
  matches({ ...task, ...other }, label, { ...NO_FILTER, ...filter }, now);

test("pencarian melihat judul, catatan, langkah, dan mata kuliah", () => {
  for (const text of ["LAPORAN", "modul laporan", "pdf", "routing", "jarkom", "jaringan k"]) {
    assert.equal(hit({ text }), true, text);
  }
  assert.equal(hit({ text: "basdat" }), false);
  assert.equal(hit({ text: "laporan basdat" }), false);
});

test("mata kuliah dan deadline bisa digabung", () => {
  assert.equal(hit({ labels: ["a"], soon: true }), true);
  assert.equal(hit({ labels: ["b"] }), false);
  assert.equal(hit({ soon: true }, { due: "2026-12-28" }), true);
  assert.equal(hit({ soon: true }, { due: "2026-12-29" }), false);
  assert.equal(hit({ soon: true }, { due: "2026-12-01" }), true, "yang lewat tetap mendesak");
  assert.equal(hit({ soon: true }, { due: null }), false);
});

test("spasi saja bukan filter", () => {
  assert.equal(isFiltering({ ...NO_FILTER, text: "  " }), false);
  assert.equal(isFiltering({ ...NO_FILTER, soon: true }), true);
});
