create table blanko(
 id serial primary key, no_seri text unique not null,
 status text not null default 'tersedia' check (status in ('tersedia','terpakai','rusak','hilang','dikembalikan')),
 keterangan text, diubah timestamptz default now());
create table lulusan(
 id serial primary key, nis text, nisn text, peserta_upk text, nik text, nama text not null, tempat_lahir text, tgl_lahir date, ortu text,
 jenjang text, jurusan text, tahun_lulus int, no_ijazah text unique,
 blanko_id int unique references blanko(id), tgl_terbit date, tgl_diambil date, penerima text,
 status text default 'ijazah tercetak', catatan text, dibuat timestamptz default now());
create table blanko_log(
 id serial primary key, blanko_id int references blanko(id), aksi text, detail text, oleh text, waktu timestamptz default now());
create index on lulusan(tahun_lulus);
create unique index lulusan_nisn_jenjang_uq on lulusan(nisn, lower(coalesce(jenjang,''))) where nisn is not null;
create table login_gagal(ip text, waktu timestamptz default now());
create index on login_gagal(ip, waktu);
-- Blokir akses lewat API publik Supabase (anon key). Aplikasi tetap bisa mengakses lewat koneksi database.
alter table lulusan enable row level security;
alter table blanko enable row level security;
alter table blanko_log enable row level security;
alter table login_gagal enable row level security;
-- v4: pengguna, peran, pengaturan
create table peran(
 id serial primary key, nama text unique not null, keterangan text,
 izin text[] not null default '{}', sistem boolean not null default false, dibuat timestamptz default now());
create table pengguna(
 id serial primary key, username text unique not null, nama text not null, sandi text not null,
 peran_id int not null references peran(id), aktif boolean not null default true, dibuat timestamptz default now());
create table pengaturan(kunci text primary key, nilai text);
insert into peran(nama,keterangan,izin,sistem) values
 ('Administrator','Semua hak akses, termasuk kelola pengguna','{}',true),
 ('Operator','Input data lulusan, pakai blanko, dan laporan','{lulusan.lihat,lulusan.ubah,blanko.lihat,blanko.pakai,laporan.lihat}',false);
alter table peran enable row level security;
alter table pengguna enable row level security;
alter table pengaturan enable row level security;
create table lulusan_log(
  id bigserial primary key, lulusan_id int,
  aksi text not null check (aksi in ('tambah','ubah','hapus','impor-tambah','impor-ubah')),
  nama text, nisn text, jenjang text, detail jsonb, oleh text, waktu timestamptz not null default now());
create index on lulusan_log(lulusan_id, id desc);
create index on lulusan_log(id desc);
alter table lulusan_log enable row level security;

-- v9: kesiswaan, surat, pendaftaran siswa baru
create table if not exists siswa(
  id serial primary key,
  nis text, nisn text, nik text, nama text not null,
  jk text check (jk in ('L','P')),
  tempat_lahir text, tgl_lahir date, ayah text, ibu text, alamat text, hp text,
  jenjang text check (jenjang in ('Paket A','Paket B','Paket C')),
  kelas text, angkatan int, asal_sekolah text,
  status text not null default 'aktif' check (status in ('aktif','pindah','lulus','nonaktif')),
  tgl_status date, catatan text,
  dibuat timestamptz not null default now(), diubah timestamptz not null default now());
create unique index if not exists siswa_nisn_jenjang_uq on siswa(nisn, lower(coalesce(jenjang,''))) where nisn is not null;
create index if not exists siswa_status_idx on siswa(status);
create index if not exists siswa_nama_idx on siswa(lower(nama));

create table if not exists surat(
  id serial primary key,
  jenis text not null check (jenis in ('aktif','diterima','mutasi','panggilan','pernyataan')),
  nomor text not null, tahun int not null, urut int, tgl_surat date not null,
  siswa_id int references siswa(id) on delete set null,
  nama text, data jsonb not null default '{}',
  oleh text, dibuat timestamptz not null default now());
create unique index if not exists surat_jenis_nomor_uq on surat(jenis, nomor);
create index if not exists surat_jenis_tahun_idx on surat(jenis, tahun, urut desc);

create table if not exists pendaftar(
  id serial primary key, no_daftar text unique,
  jenis text not null default 'baru' check (jenis in ('baru','pindahan')),
  nama text not null, nik text, nisn text,
  jk text check (jk in ('L','P')),
  tempat_lahir text, tgl_lahir date, ayah text, ibu text, alamat text, hp text, asal_sekolah text,
  jenjang text check (jenjang in ('Paket A','Paket B','Paket C')),
  tahun_ajaran text,
  status text not null default 'baru' check (status in ('baru','diverifikasi','diterima','ditolak')),
  catatan text, siswa_id int references siswa(id) on delete set null, ip text,
  dibuat timestamptz not null default now(), diubah timestamptz not null default now());
create index if not exists pendaftar_status_idx on pendaftar(status, dibuat desc);

-- Blokir akses lewat API publik Supabase (anon key). Aplikasi tetap bisa mengakses lewat koneksi database.
alter table siswa enable row level security;
alter table surat enable row level security;
alter table pendaftar enable row level security;

-- v11: data pendaftar SPMB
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
-- v12: riwayat perubahan umum (audit_log) dan penyatuan pendaftaran online ke tabel spmb.
-- Aman dijalankan berulang. Tabel pendaftar lama TIDAK dihapus (hanya disalin ke spmb sekali), jadi bisa dipakai sebagai cadangan.

create table if not exists audit_log(
  id bigserial primary key, tabel text not null, rid int, aksi text not null,
  nama text, detail jsonb, oleh text, waktu timestamptz not null default now());
create index if not exists audit_log_id_idx on audit_log(id desc);
create index if not exists audit_log_rid_idx on audit_log(tabel, rid, id desc);
alter table audit_log enable row level security;

alter table spmb add column if not exists no_daftar text;
alter table spmb add column if not exists sumber text not null default 'petugas';
alter table spmb add column if not exists status_daftar text;
alter table spmb add column if not exists ip text;
do $$ begin
  alter table spmb add constraint spmb_status_daftar_chk check (status_daftar is null or status_daftar in ('baru','diverifikasi','diterima','ditolak'));
exception when duplicate_object then null; end $$;
create unique index if not exists spmb_no_daftar_uq on spmb(no_daftar) where no_daftar is not null;

-- salin pendaftar online lama ke spmb (nomor urut melanjutkan nomor yang ada; baris dengan NISN+jenjang kembar di tahun yang sama dilewati)
with p as (
  select p.*, case when p.tahun_ajaran ~ '^[0-9]{4}/[0-9]{4}$' then p.tahun_ajaran else '2026/2027' end ta
  from pendaftar p
  where p.jenjang is not null and p.no_daftar is not null and not exists (select 1 from spmb s where s.no_daftar = p.no_daftar)),
n as (
  select p.*, coalesce((select max(no_urut) from spmb s where s.tahun_ajaran = p.ta), 0) + row_number() over (partition by p.ta order by p.id) rn from p)
insert into spmb(tahun_ajaran,no_urut,tgl_daftar,nama,jk,nisn,nik,tempat_lahir,tgl_lahir,ayah,ibu,alamat,asal_sekolah,jenjang,jenis,hp_siswa,catatan,siswa_id,no_daftar,sumber,status_daftar,ip,dibuat,diubah)
select ta,rn,dibuat::date,nama,jk,nisn,nik,tempat_lahir,tgl_lahir,ayah,ibu,alamat,asal_sekolah,jenjang,jenis,hp,catatan,siswa_id,no_daftar,'publik',status,ip,dibuat,diubah from n
on conflict do nothing;
-- v13: moda pembelajaran siswa (reguler / tatap muka atau daring). Aman dijalankan berulang.
alter table siswa add column if not exists moda text;
do $$ begin
  alter table siswa add constraint siswa_moda_chk check (moda is null or moda in ('reguler','daring'));
exception when duplicate_object then null; end $$;
-- siswa dari SPMB yang sudah terlanjur menjadi siswa: ikuti pilihan moda di formulir pendaftarannya
update siswa s set moda = case when p.daring then 'daring' when p.tatap_muka then 'reguler' end
from spmb p where p.siswa_id = s.id and s.moda is null and (p.daring or p.tatap_muka);


-- v14: kenaikan kelas dan kelulusan per tahun ajaran
alter table siswa add column if not exists tahun_ajaran text;
do $$ begin
  alter table siswa add constraint siswa_ta_chk check (tahun_ajaran is null or tahun_ajaran ~ '^\d{4}/\d{4}$');
exception when duplicate_object then null; end $$;

create table if not exists kenaikan_kelas(
  id serial primary key, ta_dari text, ta_ke text not null, oleh text, waktu timestamptz not null default now(),
  naik int not null default 0, lulus int not null default 0, lanjut int not null default 0, ke_lulusan int not null default 0,
  dibatalkan timestamptz, dibatalkan_oleh text);
create table if not exists kenaikan_kelas_item(
  id serial primary key, kenaikan_id int not null references kenaikan_kelas(id) on delete cascade,
  siswa_id int not null, aksi text not null check (aksi in ('naik','lulus')),
  kelas_lama text, kelas_baru text, status_lama text, tgl_status_lama date, ta_lama text,
  siswa_baru_id int, lulusan_id int);
create index if not exists kenaikan_item_idx on kenaikan_kelas_item(kenaikan_id);
-- Blokir akses lewat API publik Supabase (anon key). Aplikasi tetap bisa mengakses lewat koneksi database.
alter table kenaikan_kelas enable row level security;
alter table kenaikan_kelas_item enable row level security;
