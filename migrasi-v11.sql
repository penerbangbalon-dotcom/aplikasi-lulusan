-- v11: data pendaftar SPMB (Sistem Penerimaan Murid Baru) per tahun pelajaran, lengkap dengan kelengkapan berkas
-- dan isian tambahan untuk formulir pendaftaran Paket A/B/C. Aman dijalankan berulang; data lain tidak diubah.
create table if not exists spmb(
  id serial primary key,
  tahun_ajaran text not null default '2026/2027',
  no_urut int, tgl_daftar date,
  nis text, nama text not null, jk text check (jk in ('L','P')),
  nisn text, no_kk text, nik text, tempat_lahir text, tgl_lahir date,
  ayah text, pekerjaan_ayah text, ibu text, pekerjaan_ibu text, alamat text,
  asal_sekolah text, tahun_lulus int, no_ijazah_asal text,
  jenjang text not null check (jenjang in ('Paket A','Paket B','Paket C')),
  kelas text,
  jenis text not null default 'baru' check (jenis in ('baru','pindahan','do')),
  pindahan_dari text, anak_ke int, bb int, tb int,
  kip text check (kip in ('Ya','Tidak')),
  hp_siswa text, hp_ortu text, referensi text,
  program text check (program in ('Reguler','Non reguler')),
  tatap_muka boolean not null default false, daring boolean not null default false,
  berkas jsonb not null default '{}',      -- skl, ijazah, kk, ktp, akta, surat_pindah, rapor, foto, dapodik (true/false)
  tambahan jsonb not null default '{}',    -- isian khusus formulir: agama, rt, rw, dusun, kelurahan, kecamatan, kode_pos, dst.
  catatan text,
  siswa_id int references siswa(id) on delete set null,
  dibuat timestamptz not null default now(), diubah timestamptz not null default now());
create unique index if not exists spmb_no_uq on spmb(tahun_ajaran, no_urut);
create unique index if not exists spmb_nisn_uq on spmb(tahun_ajaran, nisn, jenjang) where nisn is not null;
create index if not exists spmb_nama_idx on spmb(lower(nama));
create index if not exists spmb_jenjang_idx on spmb(tahun_ajaran, jenjang);
-- Blokir akses lewat API publik Supabase (anon key). Aplikasi tetap bisa mengakses lewat koneksi database.
alter table spmb enable row level security;
