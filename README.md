# Data Lulusan dan Kendali Blanko
1. Buat database PostgreSQL gratis (Neon atau Supabase), jalankan isi schema.sql. Jika sudah memakai versi sebelumnya (v1 sampai v3), cukup jalankan migrasi-v4.sql (tabel pengguna, peran, dan pengaturan lembaga).
2. Push folder ini ke GitHub (repositori WAJIB private), impor ke Vercel. Berkas data siswa (impor-*.sql) ada di data-lokal/ dan diabaikan git; jangan diunggah.
3. Environment Variables di Vercel: DATABASE_URL, SECRET (teks acak panjang), ADMIN_PASSWORD, OPERATOR_PASSWORD.
4. Laporan (menu Laporan): isi Identitas lembaga dulu (nama, kota, alamat, provinsi, rayon, kode satuan pendidikan, kepala). Laporan "Kendali blanko ijazah" berorientasi landscape, lalu Unduh Word (.doc) atau Cetak atau simpan PDF.
5. Impor CSV: baris pertama berisi nama kolom (nama, nisn, nik, tempat_lahir, tgl_lahir, ortu, jenjang, jurusan, tahun_lulus, no_ijazah, status). Aturan lengkap ada di bagian Versi 4.2.
6. Login siswa: pilih tahun lulusan, isi nama lengkap persis seperti di data, kata sandi = tanggal lahir (17082008, 17-08-2008, atau 2008-08-17). Siswa hanya melihat datanya sendiri. Tanggal lahir di data lulusan wajib terisi.
7. Jika database menumpang di proyek Supabase yang sudah dipakai aplikasi lain: pastikan nama tabel lulusan, blanko, blanko_log, login_gagal belum ada. schema.sql sudah memuat pengaman RLS (keamanan.sql). Untuk proyek yang sudah menjalankan schema.sql lama, jalankan keamanan.sql saja.

## Versi 4: pengguna, peran, dan cetak
8. Masuk pertama kali sebagai admin dengan username dikosongkan dan kata sandi = ADMIN_PASSWORD. Buka menu Pengguna & Peran untuk membuat pengguna. Kata sandi ADMIN_PASSWORD dan OPERATOR_PASSWORD tetap berfungsi sebagai akun cadangan (username dikosongkan), jadi Anda tidak terkunci jika lupa kata sandi pengguna.
9. Peran: Administrator (bawaan, selalu semua hak akses) dan Operator (bawaan, dapat diubah). Anda dapat membuat peran baru dan mencentang hak akses: lihat/ubah/hapus lulusan, lihat/pakai/stok/status blanko, laporan, identitas lembaga, kelola pengguna. Perubahan peran langsung berlaku tanpa pengguna perlu masuk ulang. Server memeriksa hak akses pada setiap permintaan, bukan hanya menyembunyikan tombol.
10. Pengguna dapat mengganti kata sandi sendiri lewat menu Ganti Kata Sandi (minimal 8 karakter). Admin dapat mengatur ulang kata sandi pengguna lewat tombol Ubah.
11. Halaman siswa kini sama dengan halaman Detail Lulusan (hanya baca). Menu Cetak tersedia di halaman siswa, detail lulusan (admin), dan Laporan: Cetak PDF (jendela cetak peramban, pilih Simpan sebagai PDF) atau Simpan JPG.
12. Identitas lembaga dan logo kini disimpan di server (sebelumnya di peramban admin) supaya muncul juga di cetakan siswa. Data lama di peramban admin dipindahkan otomatis saat admin yang berhak mengubah lembaga masuk pertama kali.
13. Simpan JPG memuat pustaka html2canvas 1.4.1 dari cdn.jsdelivr.net saat dipakai pertama kali, jadi perlu koneksi internet.

## Versi 4.1
14. Jalankan migrasi-v5.sql (menambah kolom NIS) SEBELUM memakai versi ini. NIS = NIPD di Dapodik. Pada impor CSV, kolom bernama nis atau nipd sama-sama masuk ke NIS; kolom peserta_upk (atau upk) masuk ke Nomor Peserta UPK. migrasi-v5.sql juga menambah kolom peserta_upk.
15. (Diganti oleh versi 4.2, lihat di bawah.) Pilihan tahun di login siswa otomatis bertambah.
16. Cetakan siswa kini memuat nama lembaga, logo, dan tanda tangan kepala (dari Identitas lembaga). Jika masih bertuliskan NAMA LEMBAGA, buka login admin, menu Laporan, Identitas lembaga, lalu klik Simpan sekali.
17. Dashboard siswa dikembalikan seperti v3.8 (Beranda, Data Diri, Ijazah, progres ijazah). Tombol Cetak Data di Beranda membuka halaman detail dengan menu Cetak PDF/JPG, dan tombol Kembali kembali ke dashboard.

## Versi 4.2: impor CSV aman, bisa memperbarui, NISN unik per jenjang
18. Jalankan migrasi-v6.sql di database SEBELUM memakai versi ini (aman dijalankan berulang, data lama tidak berubah). Instalasi baru cukup schema.sql.
19. NISN kini unik per jenjang, bukan di seluruh database. Siswa yang lulus Paket B lalu Paket C dapat tercatat dua kali dengan NISN yang sama. Pasangan NISN + jenjang yang sama tetap ditolak. Nomor ijazah tetap unik di seluruh database.
20. Impor CSV kini bertahap: (a) pilih berkas, (b) server memeriksa SEMUA baris dan menampilkan pratinjau (baru, diperbarui, dilewati, salah, peringatan) tanpa menyimpan apa pun, (c) tombol Simpan menyimpan semuanya dalam satu transaksi. Bila ada satu baris salah, tombol Simpan nonaktif dan tidak ada data yang masuk. Server memeriksa ulang saat Simpan, jadi pratinjau tidak bisa dilewati.
21. Dua mode impor. "Lewati data yang sudah ada" (bawaan): baris yang NISN + jenjangnya sudah ada diabaikan. "Perbarui data yang sudah ada": data lama dicocokkan lewat NISN + jenjang lalu diperbarui. Hanya kolom yang terisi di CSV yang menimpa; sel kosong TIDAK menghapus data lama. Pratinjau menampilkan nilai lama dan baru per kolom.
22. Aturan pemeriksaan baris. Salah (memblokir simpan): nama kosong; tanggal tidak valid (misalnya 31-02-2005); jenjang bukan Paket A/B/C; jurusan bukan IPA/IPS; status tidak dikenal; tahun lulus bukan 4 digit; NISN atau NIK rusak oleh Excel (contoh 1.23E+09); jenjang kosong padahal NISN terisi; NISN + jenjang atau nomor ijazah ganda di dalam berkas; nomor ijazah sudah dipakai orang lain; jumlah kolom lebih banyak dari judul. Peringatan (tidak memblokir): NISN bukan 10 digit, NIK bukan 16 digit, baris tanpa NISN (tidak bisa dicocokkan, selalu dihitung baru). Kolom yang judulnya tidak dikenal ditampilkan dan diabaikan.
23. Format tanggal yang diterima: YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, DD.MM.YYYY (urutan hari-bulan-tahun). Berkas CSV dari Excel (UTF-8 dengan BOM), pemisah koma, titik koma, atau tab, dan sel bertanda kutip yang memuat koma sudah didukung. Maksimal 10.000 baris per berkas (cukup untuk impor banyak tahun sekaligus; bila lebih, pecah per beberapa tahun).

## Versi 4.3: riwayat perubahan, ekspor CSV, batas impor 10.000 baris
24. Jalankan migrasi-v7.sql (tabel lulusan_log) SEBELUM memakai versi ini. Instalasi baru cukup schema.sql. Urutan untuk database lama: migrasi-v6.sql lalu migrasi-v7.sql.
25. Riwayat perubahan data lulusan: setiap tambah, ubah, hapus (manual maupun lewat impor CSV) dicatat bersama nama petugas dan waktunya, dalam transaksi yang sama dengan perubahannya. Rincian ubah memuat nilai lama dan baru per kolom. Rincian hapus menyimpan salinan lengkap data yang dihapus. Dibuka lewat tombol Riwayat di Data Lulusan (semua data) atau di form edit (satu data).
26. Hak akses baru: "Melihat riwayat perubahan data lulusan" (riwayat.lihat). Administrator otomatis memilikinya. Peran lain, termasuk Operator bawaan, TIDAK memilikinya sampai dicentang di menu Pengguna & Peran.
27. Batasan riwayat: perubahan sebelum v7 tidak tercatat. Login dengan kata sandi bawaan (ADMIN_PASSWORD atau OPERATOR_PASSWORD) hanya tercatat sebagai "admin" atau "operator", jadi untuk melacak orangnya buatlah pengguna sendiri di menu Pengguna & Peran. Pemakaian blanko tetap tercatat di riwayat blanko, bukan di riwayat lulusan.
28. Ekspor CSV (tombol di Data Lulusan): mengunduh seluruh data lulusan, memakai pemisah titik koma dan UTF-8, sehingga langsung terbuka benar di Excel Indonesia. Kolomnya sama dengan format impor: berkas bisa diedit lalu diimpor lagi dengan mode "Perbarui". Ekspor BUKAN cadangan lengkap (tidak memuat blanko, riwayat, dan pengguna). Lihat PANDUAN-CADANGAN.md.
29. Impor CSV: batas naik menjadi 10.000 baris per berkas. Pratinjau menampilkan paling banyak 3.000 baris (baris salah didahulukan), tetapi SEMUA baris tetap diperiksa dan disimpan. NISN yang kehilangan angka 0 di depan akibat Excel (12345678 menjadi 0012345678) dilengkapi otomatis, termasuk saat mencocokkan dengan data lama.

## Versi 4.5: tampilan dashboard, pencarian nama, privasi siswa
- Kartu "Lulusan per Jenjang" kini setinggi kartu Data Lembaga dan Perkembangan Kelulusan. Tiap jenjang menampilkan jumlah dan persentase dari total.
- Data Lulusan: kolom pencarian nama di bagian atas. Bawaannya mencari di nama saja (beberapa kata, urutan bebas, misalnya "santoso budi"). Pilih "Cari juga NIS, NISN, NIK, no. ijazah, dll." untuk mencari di semua kolom seperti sebelumnya. Tidak perlu migrasi database.
- Login siswa: NIK, Tanggal Diambil, dan Nama Penerima tidak lagi tampil di Data Diri, Ijazah, detail, maupun hasil cetak (PDF/JPG). Data ini juga tidak lagi dikirim oleh api/saya.js, jadi tidak bisa dilihat lewat inspeksi peramban. Tampilan admin tidak berubah.

## Versi 4.6: data lulusan dianggap sudah tercetak, pengambilan dicatat terpisah
- Jalankan migrasi-v8.sql SEBELUM memakai versi ini (aman dijalankan berulang). Data berstatus "lulus" menjadi "ijazah tercetak", dan yang sudah punya tanggal diambil menjadi "sudah diambil". Instalasi baru cukup schema.sql.
- Lulusan baru (manual maupun impor CSV) otomatis berstatus "ijazah tercetak", tanpa perlu memakai blanko. Bila tanggal diambil terisi (di form atau kolom tgl_diambil pada CSV), statusnya otomatis "sudah diambil".
- Kartu Perkembangan Kelulusan: "Ijazah Tercetak" = tercetak + sudah diambil; "Belum Pegang Blanko" diganti "Belum Diambil". Persentase = sudah diambil dari total lulusan.
- Data Lulusan: tombol "Tandai diambil" per lulusan (tanggal dan nama pengambil, bisa diwakilkan), "Batal diambil", dan "Tandai semua yang tampil diambil" untuk satu gelombang (atur filter dulu). Semua tercatat di riwayat perubahan. Filter status "belum diambil" sama dengan status ijazah tercetak.
- Modul blanko menjadi opsional: ijazah lama tidak wajib punya catatan nomor blanko, dan dashboard tidak lagi menampilkan kekurangan stok untuk data historis.
- Revisi 4.6: dua tombol di Data Lulusan. "Tandai semua diambil" (semua yang tampil sesuai filter) dan "Tandai satu per satu" (mode centang: centang lulusan yang sudah mengambil, lalu "Tandai terpilih diambil"). Nomor ijazah memakai kolom no_ijazah dari data yang diunggah, sehingga format berbeda tiap tahun tidak masalah. Tampilan daftar dan detail lulusan tidak lagi memakai nomor seri blanko.

## Versi 5.0: kesiswaan, surat, dan pendaftaran siswa baru
- Jalankan migrasi-v9.sql SEBELUM memakai versi ini (aman dijalankan berulang; tidak mengubah data lulusan, blanko, maupun pengguna). Instalasi baru cukup schema.sql. Tidak ada Environment Variable baru.
- **Data Siswa**: siswa aktif per angkatan (status aktif, pindah, lulus, nonaktif), tambah/ubah/hapus, ekspor CSV, dan impor CSV dengan pratinjau. Impor menerima langsung file hasil menu "Unduh Data Siswa" di aplikasi absensi (kolom NISN, NIPD, Nama, JK, Jenjang, Program, Kelas, Tempat Lahir, Tanggal Lahir, Alamat, No HP, Status). Program Paket B/C dipakai sebagai jenjang; bila hanya ada jenjang, SD = Paket A, SMP = Paket B, SMA = Paket C. Impor memakai NISN + jenjang untuk mengenali siswa yang sudah ada.
- **Surat**: Surat Keterangan Aktif Sekolah, Surat Keterangan Menerima Siswa Pindahan, dan Surat Keterangan Pindah (Mutasi). Nomor surat otomatis (urut per jenis dan tahun) dan bisa diubah. Semua tersimpan di register dan bisa dicetak ulang (PDF, JPG, Word) dengan isi persis seperti saat dibuat. Surat mutasi otomatis mengubah status siswa menjadi "pindah"; surat menerima siswa pindahan bisa sekaligus menambahkan siswa ke Data Siswa.
- **Identitas Lembaga** kini punya isian tambahan untuk kop dan nomor surat: yayasan, NPSN, SK Kemenhukum, izin operasional, wilayah, jabatan penanda tangan, NIP, dan format nomor tiap jenis surat ({n}, {nnn}, {bulan}, {tahun}). Isi dulu sebelum mencetak surat.
- **Pendaftaran Siswa Baru**: formulir publik di /daftar.html (tanpa login), dibuka/ditutup dari menu Pendaftaran Siswa Baru. Pendaftar diverifikasi, diterima (otomatis menjadi siswa aktif), atau ditolak. Perlindungan: kolom jebakan robot, batas 10 pendaftaran per 15 menit per alamat IP, dan penolakan data kembar.
- Hak akses baru di Pengguna & Peran: siswa.lihat/ubah/hapus, surat.lihat/buat/hapus, ppdb.lihat/kelola. Peran Operator yang sudah ada tidak otomatis mendapat hak baru; centang sendiri di Pengguna & Peran. Kata sandi operator bawaan (Environment Variable) mendapat siswa.lihat/ubah, surat.lihat/buat, dan ppdb.lihat.
- Jumlah fungsi server menjadi 10 (batas paket Hobby Vercel: 12).

## Versi 5.1: Upload Data Siswa (Excel dan CSV)
- Menu baru **Upload Data Siswa**: unggah berkas Excel (.xlsx) atau CSV, lihat pratinjau dan daftar baris yang salah, baru Simpan. Tidak ada data yang masuk sebelum Simpan. Maksimal 10.000 baris per berkas. Format .xls lama tidak didukung (simpan ulang sebagai .xlsx).
- Tersedia template Excel (kolom teks sudah diatur agar angka 0 di depan NISN tidak hilang) dan template CSV. Berkas hasil menu "Unduh Data Siswa" di aplikasi absensi juga langsung bisa dipakai.
- Pengenal siswa: NISN + Jenjang. Bila tanpa NISN, dipakai Nama + Tanggal Lahir + Jenjang. Siswa tanpa keduanya tidak bisa dicek ganda dan akan diberi peringatan di pratinjau. Pilihan "Lewati" atau "Perbarui" siswa yang sudah ada muncul di pratinjau.
- Angka panjang (NIK, NISN) yang sudah dibulatkan Excel (kolom berformat angka) ditolak sebagai "rusak oleh Excel". Ubah kolomnya menjadi format Teks lalu isi ulang.
- Pembaca Excel (ExcelJS 4.4.0, lisensi MIT) disertakan sebagai public/exceljs.min.js dan hanya dimuat saat berkas Excel dipilih. Tidak ada Environment Variable atau migrasi baru.

## Versi 5.2: surat panggilan dan pernyataan orang tua
- Jalankan migrasi-v10.sql SEBELUM memakai versi ini.
- Surat Panggilan mengikuti format aplikasi NUSA. Uraian dan nama wali kelas diisi manual.
- Surat Pernyataan Orang Tua adalah draf; periksa isinya sebelum dipakai.

## Versi 5.3: SPMB 2026/2027 dan generate formulir pendaftaran
- Jalankan migrasi-v11.sql SEBELUM memakai versi ini (aman dijalankan berulang). Instalasi baru cukup schema.sql. Lalu jalankan impor-spmb-2627.sql satu kali untuk memasukkan 128 pendaftar dari berkas Excel SPMB 2026/2027 (aman diulang: nomor urut yang sama dilewati). Tidak ada Environment Variable baru. Jumlah fungsi server menjadi 11 (batas Hobby Vercel: 12).
- Menu baru **SPMB & Formulir**. Pencarian nama (beberapa kata, urutan bebas, ketikan langsung tampil), filter paket, kelas, status daftar, program, KIP, berkas yang belum ada, dan data yang perlu dicek.
- **Generate formulir**: tombol pada tiap kartu, atau centang beberapa/semua yang tampil lalu Generate. Pratinjau per halaman, lalu Cetak PDF (semua), Simpan JPG (halaman aktif), atau Unduh Word. Formulir Paket A (merah), B (biru), C (kuning) mengikuti format PDF asli; pilihan yang tidak dipilih (mis. Laki-laki/Perempuan) otomatis dicoret; NIK dan No. HP dipisah per empat digit; RT, RW, dusun, desa, kecamatan dipecah otomatis dari alamat. Formulir kosong Paket A/B/C juga tersedia.
- **Ubah / lengkapi data**: isian khusus formulir yang tidak ada di Excel (agama, kode pos, pendidikan dan penghasilan orang tua, jarak, dll.) disimpan sekali dan dipakai di formulir berikutnya.
- Upload Excel/CSV (judul kolom boleh tidak di baris pertama, lembar bernama SPMB dipilih otomatis), pratinjau sebelum simpan, mode Lewati/Perbarui. Ekspor CSV memakai kolom yang sama sehingga bisa diedit lalu diunggah lagi.
- **Cek data**: NISN/NIK/KK janggal atau kembar, HP, tanggal, alamat kosong. **Rekap** SPMB dan **Cetak daftar** (PDF/Word). **Jadikan siswa aktif** menyalin pendaftar ke Data Siswa.
- Hak akses: melihat dan generate memakai ppdb.lihat; tambah, ubah, upload, hapus, dan jadikan siswa memakai ppdb.kelola (jadikan siswa juga butuh siswa.ubah).

## Versi 5.4: keamanan dan penggabungan endpoint (tidak perlu migrasi database)
- **Data siswa keluar dari repo**: impor-lulusan-2026.sql dan impor-spmb-2627.sql dipindah ke data-lokal/ dan masuk .gitignore. Jika repo pernah publik atau berisi berkas itu, hapus dari riwayat git (git filter-repo) dan anggap datanya sudah terbuka.
- **Batas percobaan terpisah**: pendaftaran publik memakai penghitung sendiri ("daftar:"+IP), tidak lagi memblokir login dari IP yang sama. Login siswa kini juga dibatasi per nama + tahun (8 gagal per 15 menit, berapa pun IP-nya).
- **Penggabungan endpoint**: login, akun, saya, ppdb, spmb digabung ke api/[f].js (kode asli di api/_login.js dst.). Alamat /api/... tidak berubah. Jumlah fungsi server turun dari 11 menjadi 7 (batas Hobby: 12).
- **vercel.json**: header keamanan (nosniff, anti-frame, HSTS, no-referrer) dan no-store untuk /api. Content-Security-Policy masih Report-Only: setelah dicoba (cetak PDF, JPG, Word, impor Excel) tanpa pelanggaran di Console peramban, ganti kuncinya menjadi Content-Security-Policy.
- Pesan galat server tidak lagi membocorkan detail database (dicatat di log Vercel). Perbandingan kata sandi bawaan memakai timingSafeEqual. Permintaan tanpa isi tidak lagi menyebabkan galat 500. Tanda kutip tunggal ikut di-escape di tampilan.

## Versi 5.5: pendaftaran online disatukan ke SPMB, dan riwayat perubahan umum
- Jalankan **migrasi-v12.sql** SEBELUM memakai versi ini (aman diulang). Instalasi baru cukup schema.sql. Tidak ada Environment Variable baru.
- **Pendaftaran online menyatu dengan SPMB.** Formulir publik /daftar.html kini menulis ke tabel spmb (tag "Daftar online", status baru, nomor PPDB-tahun-nomor). Menu "Pendaftaran Siswa Baru" dihapus; pengaturan buka/tutup, tautan, filter status, Tandai diverifikasi, Tolak, dan Terima (jadikan siswa aktif) kini ada di menu **SPMB & Pendaftaran**. Pendaftar online juga bisa langsung dicetak formulirnya. Tahun ajaran pendaftaran wajib berbentuk 2027/2028.
- migrasi-v12.sql menyalin pendaftar lama (tabel pendaftar) ke spmb satu kali. Yang tidak ikut tersalin: pendaftar tanpa jenjang, dan yang NISN + jenjang-nya kembar dengan data lain pada tahun ajaran yang sama. Tabel pendaftar tidak dihapus; periksa isinya bila perlu.
- **Riwayat Perubahan** (menu baru, hak akses riwayat.lihat): menggabungkan riwayat lulusan (lulusan_log) dengan riwayat baru untuk Data Siswa, Surat, SPMB, dan pengaturan pendaftaran (tabel audit_log). Menghapus siswa, surat, atau pendaftar menyimpan salinan datanya. Jika migrasi-v12.sql belum dijalankan, perubahan data tetap berhasil tetapi tidak tercatat.
- Tahun ajaran bawaan SPMB tidak lagi dikunci 2026/2027 melainkan mengikuti tahun ajaran berjalan (Juli-Juni).
- Jumlah fungsi server: 7 dari 12.

## Versi 5.6: Laporan lintas menu (tanpa migrasi database)
Menu Laporan kini memuat laporan dari semua menu, dikelompokkan di daftar jenis laporan. Kelompok yang tampil mengikuti hak akses pengguna (mis. laporan SPMB hanya muncul bila punya ppdb.lihat). Semua laporan memakai kop, tanda tangan, Unduh Word, Cetak PDF, dan Simpan JPG yang sama dengan laporan ijazah.
- **Ringkasan**: ringkasan data lembaga (siswa, pendaftar, lulusan, blanko).
- **Pendaftaran (SPMB)**: rekap pendaftar (per jenjang, L/P, jenis, KIP, asal dan status pendaftaran, kelengkapan berkas); daftar pendaftar; pendaftar online per status; pendaftar dengan berkas belum lengkap.
- **Data siswa**: rekap siswa per kelas; daftar siswa; mutasi siswa (pindah, lulus, nonaktif) per periode; siswa aktif dengan data belum lengkap.
- **Surat**: register surat keluar per periode (tanpa periode, memakai tahun berjalan).
- **Lulusan**: rekap lulusan per tahun dan jenjang; ijazah belum diambil.
- **Aktivitas**: riwayat perubahan data per periode (maksimal 300 catatan terbaru).
Kode laporan baru ada di public/laporan-lain.js; menambah laporan cukup menambah satu entri di sana.

## Versi 5.7: Upload Data Siswa dari Word, PDF, dan gambar; menu dikelompokkan jadi sub menu (tanpa migrasi database)
- **Upload Data Siswa** kini menerima Excel (.xlsx), CSV, **Word (.docx)**, **PDF**, dan **JPG/PNG** (boleh ditarik ke kotak unggah). Semua dibaca di peramban, tidak dikirim ke server, dan memakai pratinjau + pilihan Lewati/Perbarui yang sama; tidak ada yang tersimpan sebelum menekan Simpan.
  - Word: tabel dengan kolom "Nama" dibaca langsung (judul kolom lain seperti NISN, Tanggal Lahir dikenali seperti Excel). Tanpa tabel, teks dibaca per baris.
  - PDF: teks dan tabel dibaca dengan pdf.js (salinan lokal di public/lib/, lisensi Apache-2.0). PDF hasil scan dibaca dengan OCR (maks. 10 halaman).
  - Gambar dan PDF scan: OCR tesseract.js 5.1.1 + data bahasa Indonesia dari CDN jsdelivr (perlu internet; unduhan pertama beberapa MB). Hasil OCR SELALU tampil di kotak "Periksa hasil pembacaan" untuk diperbaiki dulu. Untuk memakai OCR tanpa internet, salin tesseract.js (worker, core, dan ind.traineddata.gz) ke public/ dan ubah UP.OCR / UP.LANG di public/upload-siswa.js.
  - Format .doc dan .xls lama tidak didukung (simpan ulang sebagai .docx / .xlsx). Maks. 20 MB per berkas dan 10.000 baris.
- **Sub menu** di sidebar: Lulusan & Ijazah (Data Lulusan, Tambah Lulusan, Impor CSV, Blanko Ijazah, Tambah Stok Blanko), Kesiswaan (Data Siswa, Upload Data Siswa, SPMB & Pendaftaran, Surat), Laporan (Laporan, Buku Induk, Riwayat Perubahan), dan Pengaturan (Identitas Lembaga, Insert Logo, Pengguna & Peran, Ganti Kata Sandi). Grup bisa dibuka/ditutup (diingat per peramban), terbuka otomatis sesuai halaman aktif, ikut pencarian menu, dan grup tanpa hak akses disembunyikan. Mode menu ciut (ikon saja) tetap menampilkan semua ikon.
- Content-Security-Policy (Report-Only) di vercel.json disesuaikan untuk OCR (jsdelivr, worker, WebAssembly).

## Versi 5.8

- **Beranda**: kartu *Ringkasan Data Siswa* (grafik batang L/P per kelas atau per jenjang, hanya siswa aktif, plus total dan jumlah moda) di atas Data Lembaga dan grafik kelulusan. Tampil untuk izin `siswa.lihat`.
- **Moda Pembelajaran** (Daring / Reguler (Tatap Muka)): kolom baru `siswa.moda`, kolom TERAKHIR pada template Excel/CSV, form siswa, ekspor, dan Laporan Siswa. Pendaftar SPMB yang dijadikan siswa otomatis membawa moda-nya.
- **Wajib jalankan `migrasi-v13.sql`** di database sebelum memakai versi ini (sudah ikut di `schema.sql` untuk instalasi baru).
- Kartu ringkasan siswa di beranda juga menampilkan tiga kotak **Paket A / Paket B / Paket C** (jumlah siswa aktif, persentase, L/P, Reguler, Daring).

## Versi 5.9: kenaikan kelas dan kelulusan per tahun ajaran

- **Wajib jalankan `migrasi-v14.sql`** di database sebelum memakai versi ini (aman diulang; sudah ikut di `schema.sql` untuk instalasi baru). Menambah kolom `siswa.tahun_ajaran` dan tabel `kenaikan_kelas` serta `kenaikan_kelas_item`. Tidak ada Environment Variable baru. Jumlah fungsi server tetap 7 (endpoint baru digabung ke `api/[f].js`).
- **Hak akses baru `siswa.kenaikan`** (Pengguna & Peran). Administrator otomatis memilikinya; peran lain, termasuk Operator bawaan, tidak sampai dicentang.
- **Menu baru Data Siswa > Kenaikan Kelas.** Aplikasi mendeteksi pergantian tahun ajaran (Juli sampai Juni, waktu WIB). Setelah 1 Juli muncul banner di Beranda, lalu admin membuka Pratinjau, menghilangkan centang siswa yang tidak ikut (misalnya tinggal kelas), dan menekan Proses. Tidak ada data yang berubah sebelum Proses ditekan.
- **Aturan.** Paket A kelas I sampai VI, Paket B kelas VII sampai IX, Paket C kelas X sampai XII. Kelas selain yang terakhir naik satu tingkat; kelas terakhir menjadi status `lulus` (tanggal lulus bawaan 30 Juni, bisa diubah). Penulisan kelas dibaca fleksibel dan gayanya dipertahankan: `9`, `IX`, `Kelas 9`, `8 B`, `IX (Sembilan)`, `XI IPS` menjadi `10`, `X`, `Kelas 10`, `9 B`, `X (Sepuluh)`, `XII IPS`.
- **Perlu dicek (tidak diproses otomatis):** kelas kosong atau tidak terbaca, kelas di luar rentang jenjangnya, jenjang kosong, atau tertinggal lebih dari satu tahun ajaran. Siswa berstatus pindah atau nonaktif tidak ikut.
- **Langkah awal (sekali).** Siswa lama belum punya catatan tahun ajaran, jadi belum ikut diproses. Di halaman Kenaikan Kelas, pilih tahun ajaran yang kelasnya sekarang tercatat (biasanya tahun ajaran berjalan) lalu klik Tandai semua. Siswa yang ditambah sesudahnya (form, Upload Data Siswa, atau Jadikan siswa dari SPMB) otomatis tercatat.
- **Pilihan saat proses:** salin yang lulus ke Data Lulusan (status `lulus`, ijazah belum dicetak, yang sudah ada dilewati), dan buat siswa baru di jenjang berikutnya (Paket A ke B, Paket B ke C, yang sudah ada dilewati).
- **Batalkan proses terakhir.** Mengembalikan kelas dan status, menghapus siswa jenjang berikutnya yang dibuat, dan menghapus data lulusan yang dibuat. Data yang sudah diubah manual sesudah proses tidak ditimpa, dan lulusan yang sudah diproses lebih lanjut (misalnya sudah memakai blanko) tidak dihapus.
- **Riwayat.** Setiap proses tercatat di Riwayat Perubahan (satu catatan ringkas) dan rinciannya per siswa bisa dibuka dari halaman Kenaikan Kelas. Penambahan data lulusan dan pembatalannya masuk riwayat lulusan.
- **Otomatis penuh (opsional, tidak diaktifkan).** Penjadwalan Vercel Cron bisa ditambahkan, tetapi tidak disarankan karena siswa yang tinggal kelas ikut naik tanpa pemeriksaan.

