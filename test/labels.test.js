import assert from "node:assert/strict";
import { test } from "node:test";
import { COLORS, labelName, nextColor, searchLabels, shorthandGap } from "../js/labels.js";

test("singkatan diambil dari awal tiap kata", () => {
  assert.equal(shorthandGap("jarkom", "Jaringan Komputer"), 0);
  assert.equal(shorthandGap("strukdat", "Struktur Data"), 0);
  assert.equal(shorthandGap("pbo", "Pemrograman Berorientasi Objek"), 0);
  assert.equal(shorthandGap("ap", "Algoritma dan Pemrograman"), 1, "kata 'dan' dilewati");
});

test("satu lompatan di tengah kata untuk singkatan seperti alpro", () => {
  assert.equal(shorthandGap("alpro", "Algoritma dan Pemrograman"), -1);
  assert.equal(shorthandGap("alpro", "Algoritma dan Pemrograman", 1), 1);
  assert.equal(
    shorthandGap("pkn", "Pendidikan Pancasila", 1),
    -1,
    "dua lompatan sudah menebak-nebak",
  );
});

test("yang bukan singkatannya ditolak", () => {
  assert.equal(shorthandGap("komjar", "Jaringan Komputer"), -1);
  assert.equal(shorthandGap("jarkomx", "Jaringan Komputer"), -1);
  assert.equal(shorthandGap("ringan", "Jaringan Komputer"), -1);
  assert.equal(shorthandGap("", "Jaringan Komputer"), -1);
});

test("nama yang sama persis menang atas singkatan", () => {
  const labels = [
    { id: 1, name: "Pemrograman Web" },
    { id: 2, name: "PW" },
    { id: 3, name: "Praktikum Pemrograman Web" },
  ];
  const ids = (query) => searchLabels(labels, query).map((label) => label.id);
  assert.deepEqual(ids("pw"), [2, 1, 3]);
  assert.deepEqual(ids("prak"), [3]);
  assert.deepEqual(ids("zzz"), []);
  assert.deepEqual(ids("pemweb"), [1, 3]);
});

test("nama baru dan warna baru", () => {
  assert.equal(labelName("metode-penelitian"), "Metode Penelitian");
  assert.equal(labelName("PBO"), "PBO");
  assert.equal(nextColor([]), COLORS[0]);
  assert.equal(nextColor([{ color: COLORS[0] }]), COLORS[1]);
  const everyColor = COLORS.map((color) => ({ color }));
  assert.equal(
    nextColor([...everyColor, { color: COLORS[0] }]),
    COLORS[1],
    "paling jarang dipakai",
  );
});
