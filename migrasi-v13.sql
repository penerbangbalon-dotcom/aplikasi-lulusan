-- v13: moda pembelajaran siswa (reguler / tatap muka atau daring). Aman dijalankan berulang.
alter table siswa add column if not exists moda text;
do $$ begin
  alter table siswa add constraint siswa_moda_chk check (moda is null or moda in ('reguler','daring'));
exception when duplicate_object then null; end $$;
-- siswa dari SPMB yang sudah terlanjur menjadi siswa: ikuti pilihan moda di formulir pendaftarannya
update siswa s set moda = case when p.daring then 'daring' when p.tatap_muka then 'reguler' end
from spmb p where p.siswa_id = s.id and s.moda is null and (p.daring or p.tatap_muka);
