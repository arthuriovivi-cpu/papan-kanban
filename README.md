# Numpuk

Papan kanban untuk tugas kuliah, dimainkan seperti solitaire. Tiap tugas adalah stopmap dengan warna mata kuliahnya. Mapnya berjajar di meja berlapis kain, lalu dikumpulkan ke meja dosen dan dicap.

![Menulis tugas dalam satu kalimat, menyeret map ke meja dosen, lalu dicap](docs/numpuk.gif)

Dibuat dengan HTML, CSS, dan JavaScript murni, tanpa framework dan tanpa dependensi. Papannya tersimpan di browser, jadi tidak perlu akun.

## Yang bisa dicoba

- **Seret map** ke kolom lain, atau lempar saja ke arah meja dosen.
- **Geser map ke samping** di HP: ke kanan untuk maju satu kolom, ke kiri untuk mundur. Tahan sebentar kalau mau mengangkatnya, lalu taruh di gambar kecil di bilah bawah.
- **Pegang stempelnya** dan tekan ke map mana pun yang sudah selesai. Mapnya dicap, lalu terbang ke meja dosen.
- **Tulis tugas dalam satu kalimat.** Warna map dan deadline-nya muncul selagi mengetik.
- **Buka mapnya** untuk mencentang langkah, mengubah deadline, atau menulis catatan.
- **Tarik rantai lampu** untuk berpindah antara siang dan malam.
- **Habiskan semua tugas** untuk melihat apa yang terjadi di akhir permainan.

<img src="docs/hp.jpg" alt="Tampilan di HP: tugas yang belum mulai, map yang terbuka di atas kertas folio, dan meja dosen di malam hari" width="720">

Yang bekerja diam-diam: kolom Dikerjakan memberi tahu kalau isinya lebih dari 3 tugas, isi map makin tebal seiring langkah yang selesai, dan `Ctrl` + `Z` mengurungkan perubahan apa pun di papan.

## Menulis tugas dengan cepat

| Ditulis | Terbaca |
| --- | --- |
| `Laporan modul 5 #jarkom besok 23.59` | Jarkom, besok pukul 23.59 |
| `ERD toko #basdat senin depan` | Basdat, Senin pekan depan |
| `Kuis #pbo jumat jam 10` | PBO, Jumat pukul 10.00 |
| `Makalah #etika-profesi 5 jan` | Mata kuliah baru Etika Profesi, 5 Januari |
| `Baca ulang materi, 3 hari lagi` | Tanpa mata kuliah, 3 hari lagi |

Kata yang dikenali langsung ditandai stabilo. Kalau tebakannya salah, klik × di deadline-nya, atau pilih sendiri mata kuliahnya.

Nama panjang juga dikenali dari singkatannya. Kalau mata kuliahmu tertulis Algoritma dan Pemrograman, `#alpro` tetap ketemu.

## Tombol keyboard

| Tombol | Gunanya |
| --- | --- |
| `N` | Tulis tugas baru |
| `/` | Cari |
| Panah | Pindah antar kartu |
| `Spasi` | Angkat kartu, geser dengan panah, `Spasi` lagi untuk menaruh |
| `Enter` | Buka map |
| `Esc` | Batal |
| `Ctrl` + `Z` dan `Ctrl` + `Shift` + `Z` | Urungkan dan ulangi |

Stempel dan lampunya juga bisa dipakai lewat `Tab` dan `Enter`.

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
| `js/view/drag.js` | Menyeret, melempar, dan menggeser map |
| `js/view/stamper.js` | Stempel yang bisa dipegang |
| `js/view/lamp.js` | Lampu siang dan malam, dengan rantai yang berayun |
| `js/view/victory.js` | Akhir permainan |
| `js/view/motion.js` | Map terbang, bergeser, dan dibagikan |
| `js/view/` lainnya | Kartu, kolom, rincian, saringan, keyboard, dan daftar mata kuliah |
| `css/` | `base` untuk susunan halaman, `folder` untuk map, `desk` untuk meja dosen, `dialog` untuk map yang terbuka |
| `test/` | Tes logika |

## Catatan teknis

- **Seretannya buatan sendiri dengan Pointer Events.** Drag and drop bawaan HTML tidak jalan di layar sentuh. Jari yang bergerak ke samping menggeser map, yang bergerak tegak tetap menggulung halaman, dan yang menahan 220 ms mengangkat mapnya.
- **Lemparan dihitung dari kecepatan terakhir.** Kalau map dilepas lebih cepat dari 0,9 px per ms, tujuannya adalah titik yang akan dicapainya 220 ms kemudian.
- **Rantai lampunya simulasi tali sungguhan:** 9 titik yang saling mengikat dengan integrasi Verlet. Perhitungannya berhenti begitu rantainya diam.
- **Pegasnya fungsi CSS `linear()`** yang dihitung dari rumus pegas teredam, jadi animasinya tetap dijalankan browser tanpa library.
- **Kartu ditaruh menurut tetangganya, bukan nomor urut.** Saat saringan menyala, urutan yang terlihat berbeda dari urutan sebenarnya, jadi nomor urut akan menaruhnya di tempat yang salah.
- **Papan tidak pernah diubah langsung.** Tiap tindakan menghasilkan papan baru, jadi urungkan cukup kembali ke papan sebelumnya.
- **Singkatan dicocokkan dari awal tiap kata:** `jarkom` dari **Jar**ingan **Kom**puter, `pbo` dari **P**emrograman **B**erorientasi **O**bjek. Tidak ada daftar singkatan yang harus diisi dulu.
- **Data yang rusak tidak ditimpa.** Kalau isi localStorage tidak terbaca, salinannya disimpan di kunci lain dan pengguna diberi tahu.
- **Semua animasi berhenti** kalau perangkatnya diatur untuk mengurangi gerakan, dan semua tindakannya tetap bisa dilakukan.

## Batasan

- Papan hanya ada di browser yang dipakai. Belum bisa sinkron antar perangkat, dan hilang kalau data browser dihapus.
- Empat kolomnya tetap, karena meja dosen dan batas pengerjaan bergantung padanya.
- Kalimat tugas hanya dibaca dalam bahasa Indonesia.

## Sumber

- Font: [Archivo](https://github.com/Omnibus-Type/Archivo), lisensi SIL Open Font License (`fonts/OFL.txt`). Isinya dikurangi ke huruf Latin supaya ringan.
- Tekstur kain, kayu, dan kartonnya dibuat dengan kode untuk proyek ini.
