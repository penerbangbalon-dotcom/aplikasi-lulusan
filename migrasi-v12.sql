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
