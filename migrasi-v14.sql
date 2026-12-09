-- v14: kenaikan kelas dan kelulusan per tahun ajaran. Aman dijalankan berulang; data lama tidak berubah.
-- Setelah menjalankan ini, buka menu Kenaikan Kelas dan tandai tahun ajaran siswa aktif satu kali.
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
