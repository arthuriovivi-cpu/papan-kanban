// Papan contoh untuk kunjungan pertama. Tanggalnya dihitung dari hari ini,
// jadi deadline-nya selalu terasa wajar.

import { emptyBoard } from "./board.js";
import { addDays, fromDay, toDay } from "./dates.js";

const LABELS = [
  ["jarkom", "Jaringan Komputer", "biru"],
  ["basdat", "Basis Data", "kuning"],
  ["pbo", "Pemrograman Berorientasi Objek", "merah"],
  ["matdis", "Matematika Diskrit", "hijau"],
];

const TASKS = {
  belum: [
    {
      title: "Normalisasi tabel nilai mahasiswa sampai 3NF",
      label: "basdat",
      due: 4,
      steps: ["Tabel awal", "1NF", "2NF", "3NF"],
    },
    { title: "Latihan soal relasi dan fungsi", label: "matdis", due: 6 },
    {
      title: "Class diagram sistem parkir",
      label: "pbo",
      due: 9,
      steps: ["Daftar class", "Relasi antar class", "Gambar rapi"],
    },
    { title: "Cari referensi topik makalah kelompok", label: null },
  ],
  jalan: [
    {
      title: "Laporan praktikum modul 5",
      label: "jarkom",
      due: 1,
      time: "23:59",
      steps: ["*Screenshot topologi", "*Tabel routing", "*Hasil ping", "Analisis", "Kesimpulan"],
      note: "Format PDF, nama file NRP_Modul5.",
    },
    {
      title: "ERD toko kelontong",
      label: "basdat",
      due: -1,
      steps: ["*Entitas dan atribut", "Relasi", "Kardinalitas"],
      note: "Sudah izin telat, kumpulkan lewat email.",
    },
  ],
  cek: [
    {
      title: "Tabel subnetting untuk 4 divisi",
      label: "jarkom",
      due: 2,
      steps: ["*Hitung kebutuhan host", "*Pilih prefix", "*Isi tabel"],
    },
  ],
  tumpuk: [
    { title: "Kuis inheritance", label: "pbo", due: -1, submitted: -1 },
    { title: "Tabel kebenaran dan tautologi", label: "matdis", due: -3, submitted: -4 },
    { title: "Query SELECT dan JOIN", label: "basdat", due: -6, submitted: -6 },
    { title: "Konfigurasi VLAN dua switch", label: "jarkom", due: -9, submitted: -8 },
    { title: "Class dan object", label: "pbo", due: -12, submitted: -12 },
  ],
};

export function sampleBoard(now) {
  const today = toDay(now);
  const board = emptyBoard();
  board.labels = LABELS.map(([id, name, color]) => ({ id, name, color, sample: true }));

  for (const [column, tasks] of Object.entries(TASKS)) {
    tasks.forEach((task, index) => {
      const id = `contoh-${column}-${index + 1}`;
      board.columns[column].push(id);
      board.tasks[id] = {
        id,
        title: task.title,
        label: task.label,
        due: task.due === undefined ? null : addDays(today, task.due),
        time: task.time ?? null,
        steps: (task.steps ?? []).map((text) => ({
          text: text.replace(/^\*/, ""),
          done: text.startsWith("*"),
        })),
        note: task.note ?? "",
        submitted: task.submitted === undefined ? null : afternoon(addDays(today, task.submitted)),
        sample: true,
      };
    });
  }
  return board;
}

function afternoon(day) {
  const date = fromDay(day);
  date.setHours(15, 20);
  return date.toISOString();
}
