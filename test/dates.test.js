import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, daysBetween, describeDue, isDay, lateness, toDay } from "../js/dates.js";

const at = (hour, minute = 0, date = 26) => new Date(2026, 11, date, hour, minute);
const say = (due, time, now) => {
  const { state, day, time: clock } = describeDue({ due, time }, now);
  return [state, day, clock];
};

test("tanggal melewati bulan dan tahun", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(daysBetween("2026-12-26", "2027-01-05"), 10);
  assert.equal(toDay(at(0, 5)), "2026-12-26", "lewat tengah malam tetap tanggal lokal");
  assert.equal(isDay("2026-02-30"), false);
  assert.equal(isDay(undefined), false);
});

test("deadline yang belum lewat", () => {
  assert.deepEqual(say("2026-12-26", "23:59", at(18)), ["soon", "Hari ini", "23.59"]);
  assert.deepEqual(say("2026-12-27", null, at(18)), ["soon", "Besok", ""]);
  assert.deepEqual(say("2026-12-28", null, at(18)), ["later", "Lusa", ""]);
  assert.deepEqual(say("2026-12-30", null, at(18)), ["later", "Rabu 30 Des", ""]);
  assert.deepEqual(say("2027-01-04", null, at(18)), ["later", "4 Jan", ""]);
  assert.deepEqual(say("2028-01-04", null, at(18)), ["later", "4 Jan 2028", ""]);
});

test("tanpa jam, tugas baru telat setelah harinya habis", () => {
  assert.equal(say("2026-12-26", null, at(23, 59))[0], "soon");
  assert.deepEqual(say("2026-12-26", null, at(0, 1, 27)), ["late", "Lewat 1 hari", ""]);
});

test("dengan jam, telatnya dihitung sampai menit", () => {
  assert.equal(say("2026-12-26", "18:00", at(18))[1], "Baru saja lewat");
  assert.equal(say("2026-12-26", "18:00", at(18, 25))[1], "Lewat 25 menit");
  assert.equal(say("2026-12-25", "23:59", at(8))[1], "Lewat 8 jam");
  assert.equal(say("2026-12-23", "10:00", at(18))[1], "Lewat 3 hari");
});

test("keterangan di cap", () => {
  const task = (submitted, time = "10:00") => ({ due: "2026-12-26", time, submitted });
  assert.equal(lateness(task(at(9).toISOString())), "");
  assert.equal(lateness(task(at(13).toISOString())), "Telat 3 jam");
  assert.equal(lateness(task(at(13).toISOString(), null)), "");
  assert.equal(lateness({ due: null, submitted: at(9).toISOString() }), "");
});
