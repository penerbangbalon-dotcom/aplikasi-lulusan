-- v10: jenis surat baru (panggilan dan pernyataan orang tua). Aman dijalankan berulang; data tidak diubah.
alter table surat drop constraint if exists surat_jenis_check;
alter table surat add constraint surat_jenis_check check (jenis in ('aktif','diterima','mutasi','panggilan','pernyataan'));
