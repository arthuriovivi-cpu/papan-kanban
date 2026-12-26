import assert from "node:assert/strict";
import { test } from "node:test";
import { highlight, parseTask } from "../js/parse.js";

const now = new Date(2026, 11, 26, 18, 45); // Sabtu 26 Desember 2026, 18.45
const labels = [
  { id: "a", name: "Jaringan Komputer", color: "biru" },
  { id: "b", name: "Basis Data", color: "kuning" },
  { id: "c", name: "Pemrograman Berorientasi Objek", color: "merah" },
  { id: "d", name: "Matematika Diskrit", color: "hijau" },
];
const parse = (text, skip) => parseTask(text, { labels, now, skip });
const when = (text) => {
  const { title, due, time } = parse(text);
  return [title, due, time];
};

test("kalimat lengkap", () => {
  assert.deepEqual(parse("Laporan modul 5 #jarkom besok 23.59"), {
    title: "Laporan modul 5",
    label: "a",
    newLabel: null,
    due: "2026-12-27",
    time: "23:59",
  });
});

test("singkatan mata kuliah, di mana pun letaknya", () => {
  assert.equal(parse("#basdat ERD toko").label, "b");
  assert.equal(parse("Class diagram #pbo lusa").label, "c");
  assert.equal(parse("Latihan #matdis").label, "d");
  assert.equal(parse("Latihan #MATDIS").label, "d");
});

test("mata kuliah yang belum ada dibuatkan namanya", () => {
  const { label, newLabel, title } = parse("Baca bab 2 #metode-penelitian");
  assert.equal(label, null);
  assert.equal(newLabel, "Metode Penelitian");
  assert.equal(title, "Baca bab 2");
});

test("hari relatif", () => {
  assert.deepEqual(when("Kuis hari ini"), ["Kuis", "2026-12-26", null]);
  assert.deepEqual(when("Kuis lusa"), ["Kuis", "2026-12-28", null]);
  assert.deepEqual(when("Kuis 3 hari lagi"), ["Kuis", "2026-12-29", null]);
  assert.deepEqual(when("Kuis 2 minggu lagi"), ["Kuis", "2027-01-09", null]);
  assert.deepEqual(when("Kuis minggu depan"), ["Kuis", "2027-01-02", null]);
});

test("nama hari berarti yang terdekat, 'depan' berarti pekan berikutnya", () => {
  assert.deepEqual(when("Kuis Senin"), ["Kuis", "2026-12-28", null]);
  assert.deepEqual(when("Kuis hari Minggu"), ["Kuis", "2026-12-27", null]);
  assert.deepEqual(
    when("Kuis Sabtu"),
    ["Kuis", "2027-01-02", null],
    "hari ini Sabtu, jadi pekan depan",
  );
  assert.deepEqual(when("Kuis Rabu depan"), ["Kuis", "2026-12-30", null]);
  assert.deepEqual(when("Kuis Jum'at"), ["Kuis", "2027-01-01", null]);
});

test("tanggal tanpa tahun selalu di depan", () => {
  assert.deepEqual(when("UAS 5 Januari"), ["UAS", "2027-01-05", null]);
  assert.deepEqual(when("UAS 30 des"), ["UAS", "2026-12-30", null]);
  assert.deepEqual(when("UAS 5/1"), ["UAS", "2027-01-05", null]);
  assert.deepEqual(when("UAS tgl 3"), ["UAS", "2027-01-03", null]);
  assert.deepEqual(when("UAS tgl 31"), ["UAS", "2026-12-31", null]);
  assert.deepEqual(when("Wisuda 12 sept 2028"), ["Wisuda", "2028-09-12", null]);
  assert.deepEqual(when("Kabisat 29 feb"), ["Kabisat", "2028-02-29", null]);
});

test("jam", () => {
  assert.deepEqual(when("Kuis besok jam 8 malam"), ["Kuis", "2026-12-27", "20:00"]);
  assert.deepEqual(when("Kuis jam 1 siang besok"), ["Kuis", "2026-12-27", "13:00"]);
  assert.deepEqual(when("Kuis Senin pukul 07.30"), ["Kuis", "2026-12-28", "07:30"]);
  assert.deepEqual(when("Kuis besok jam 24.00"), ["Kuis", "2026-12-27", "23:59"]);
  assert.deepEqual(
    when("Kuis jam 22"),
    ["Kuis", "2026-12-26", "22:00"],
    "belum lewat, jadi hari ini",
  );
  assert.deepEqual(when("Kuis jam 9"), ["Kuis", "2026-12-27", "09:00"], "sudah lewat, jadi besok");
});

test("kata sambung sebelum tanggal ikut dibuang", () => {
  assert.deepEqual(when("Slide kelompok, deadline Senin"), ["Slide kelompok", "2026-12-28", null]);
  assert.deepEqual(when("Slide untuk hari Senin"), ["Slide", "2026-12-28", null]);
  assert.deepEqual(when("Slide paling lambat besok jam 10"), ["Slide", "2026-12-27", "10:00"]);
});

test("yang bukan deadline dibiarkan di judul", () => {
  for (const title of [
    "Esai Minggu Berdarah",
    "Rangkum bab 2.10",
    "Kerjakan modul 5",
    "Laporan 31 Februari",
    "Kuis jam 27",
    "Pantai selusa",
    "C# dasar",
  ]) {
    assert.deepEqual(when(title), [title, null, null]);
  }
});

test("bagian yang dibatalkan kembali menjadi judul biasa", () => {
  assert.equal(parse("Resume film Lusa", { due: true }).title, "Resume film Lusa");
  assert.equal(parse("Resume #jarkom besok", { label: true }).title, "Resume #jarkom");
});

test("yang dikenali bisa ditandai di kalimat aslinya", () => {
  const parts = (text) => highlight(text, parse(text).title);
  assert.deepEqual(parts("Laporan modul 5 #jarkom besok 23.59"), [
    ["Laporan modul 5 ", false],
    ["#jarkom besok 23.59", true],
  ]);
  assert.deepEqual(parts("Kuis #basdat bab 3 lusa "), [
    ["Kuis ", false],
    ["#basdat", true],
    [" bab 3 ", false],
    ["lusa", true],
    [" ", false],
  ]);
  assert.deepEqual(parts("Slide, deadline Senin"), [
    ["Slide, ", false],
    ["deadline Senin", true],
  ]);
  assert.deepEqual(parts("Resume film"), [["Resume film", false]]);
  assert.deepEqual(parts(""), []);
});
