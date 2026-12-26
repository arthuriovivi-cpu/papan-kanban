# Numpuk

Papan kanban untuk tugas kuliah. Tiap tugas berbentuk stopmap dengan warna mata kuliahnya. Seret mapnya dari kolom ke kolom sampai ke meja dosen, lalu dapat cap.

![Menulis tugas dalam satu kalimat, lalu menyeret map ke meja dosen sampai dicap](docs/numpuk.gif)

Dibuat dengan HTML, CSS, dan JavaScript murni, tanpa framework dan tanpa dependensi. Papannya tersimpan di browser, jadi tidak perlu akun.

## Yang bisa dicoba

- **Seret kartu** dengan mouse atau jari. Di HP, tahan sebentar sampai mapnya terangkat, lalu geser ke tepi layar untuk pindah kolom.
- **Tulis tugas dalam satu kalimat.** Warna map dan deadline-nya muncul selagi mengetik.
- **Batasi yang dikerjakan sekaligus.** Kolom Dikerjakan memberi tahu kalau isinya lebih dari 3 tugas. Angkanya bisa diubah.
- **Pecah jadi langkah kecil.** Makin banyak langkah yang selesai, makin tebal kertas di dalam mapnya.
- **Saring** menurut mata kuliah dan deadline, atau cari dengan singkatan seperti `jarkom`.
- **Urungkan perubahan apa pun di papan** dengan `Ctrl` + `Z`, termasuk tugas yang terhapus.

<img src="docs/hp.png" alt="Tampilan di HP: daftar tugas yang belum mulai, dan tumpukan map di meja dosen" width="520">

## Menulis tugas dengan cepat

| Ditulis | Terbaca |
| --- | --- |
| `Laporan modul 5 #jarkom besok 23.59` | Jaringan Komputer, besok pukul 23.59 |
| `ERD toko #basdat senin depan` | Basis Data, Senin pekan depan |
| `Kuis #alpro jumat jam 10` | Algoritma dan Pemrograman, Jumat pukul 10.00 |
| `Makalah #etika-profesi 5 jan` | Mata kuliah baru Etika Profesi, 5 Januari |
| `Baca ulang materi, 3 hari lagi` | Tanpa mata kuliah, 3 hari lagi |

Kalau tebakannya salah, klik × di deadline-nya, atau pilih sendiri mata kuliahnya.

## Tombol keyboard

| Tombol | Gunanya |
| --- | --- |
| `N` | Tulis tugas baru |
| `/` | Cari |
| Panah | Pindah antar kartu |
| `Spasi` | Angkat kartu, geser dengan panah, `Spasi` lagi untuk menaruh |
| `Enter` | Buka rincian |
| `Esc` | Batal |
| `Ctrl` + `Z` dan `Ctrl` + `Shift` + `Z` | Urungkan dan ulangi |

## Menjalankan

Halaman ini memakai ES modules, jadi harus dibuka lewat server lokal, bukan klik dua kali.

- **VS Code:** pasang ekstensi Live Server, buka folder ini, lalu klik **Go Live**.
- **Terminal:** `npx serve .`

Menjalankan tes (Node.js 22 atau lebih baru):

```
npm test
```

## Isi folder

| File | Isi |
| --- | --- |
| `js/app.js` | Menyambungkan papan, tampilan, dan pintasan keyboard |
| `js/board.js` | Aturan papan: tambah, pindah, urutkan, hapus |
| `js/parse.js` | Membaca mata kuliah dan deadline dari satu kalimat |
| `js/labels.js` | Mencocokkan singkatan mata kuliah |
| `js/dates.js` | Deadline dalam kata-kata: besok, lewat 3 jam |
| `js/filter.js` | Saringan dan pencarian |
| `js/store.js` | Urungkan dan ulangi |
| `js/storage.js` | Simpan ke localStorage, rapikan data yang rusak |
| `js/view/drag.js` | Menyeret dengan mouse, jari, dan pena |
| `js/view/keyboard.js` | Memindahkan kartu tanpa mouse |
| `js/view/motion.js` | Kartu bergeser, terbang, dan dicap |
| `js/view/` lainnya | Kartu, kolom, rincian, saringan, dan daftar mata kuliah |
| `test/` | Tes logika |

## Catatan teknis

- **Seretannya buatan sendiri dengan Pointer Events.** Drag and drop bawaan HTML tidak jalan di layar sentuh. Jari yang menahan 220 ms mengangkat kartu, lebih cepat dari itu dianggap menggulung halaman.
- **Kartu ditaruh menurut tetangganya, bukan nomor urut.** Saat saringan menyala, urutan yang terlihat berbeda dari urutan sebenarnya, jadi nomor urut akan menaruhnya di tempat yang salah.
- **Papan tidak pernah diubah langsung.** Tiap tindakan menghasilkan papan baru, jadi urungkan cukup kembali ke papan sebelumnya.
- **Singkatan dicocokkan dari awal tiap kata:** `jarkom` dari **Jar**ingan **Kom**puter, `pbo` dari **P**emrograman **B**erorientasi **O**bjek. Tidak ada daftar singkatan yang harus diisi dulu.
- **Data yang rusak tidak ditimpa.** Kalau isi localStorage tidak terbaca, salinannya disimpan di kunci lain dan pengguna diberi tahu.
- **Mengikuti pengaturan perangkat:** tema terang atau gelap, dan tanpa animasi kalau gerakan dikurangi.

## Batasan

- Papan hanya ada di browser yang dipakai. Belum bisa sinkron antar perangkat, dan hilang kalau data browser dihapus.
- Empat kolomnya tetap, karena meja dosen dan batas pengerjaan bergantung padanya.
- Kalimat tugas hanya dibaca dalam bahasa Indonesia.

## Sumber

- Font: [Archivo](https://github.com/Omnibus-Type/Archivo), lisensi SIL Open Font License (`fonts/OFL.txt`). Isinya dikurangi ke huruf Latin supaya ringan.
