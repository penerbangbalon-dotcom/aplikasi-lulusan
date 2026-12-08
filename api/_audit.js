// Riwayat perubahan umum (tabel audit_log) untuk siswa, surat, dan SPMB. Data lulusan tetap memakai lulusan_log (_log.js).
// daftar: [{ tabel, id, aksi, nama, detail, oleh }]. Dipanggil SETELAH perubahan utama selesai (commit). Bila tabel audit_log belum ada
// (migrasi-v12.sql belum dijalankan), kegagalan hanya dicatat di log server dan tidak menggagalkan perubahan datanya.
const { pool } = require('./_lib');
exports.audit = async (db, daftar) => {
  daftar = (daftar || []).filter(Boolean); if (!daftar.length) return;
  const kol = f => daftar.map(f);
  try {
    await (db || pool).query(`insert into audit_log(tabel,rid,aksi,nama,detail,oleh)
      select a,b,c,d,e::jsonb,f from unnest($1::text[],$2::int[],$3::text[],$4::text[],$5::text[],$6::text[]) as t(a,b,c,d,e,f)`,
      [kol(x => x.tabel), kol(x => x.id ?? null), kol(x => x.aksi), kol(x => x.nama ?? null), kol(x => x.detail ? JSON.stringify(x.detail) : null), kol(x => x.oleh || null)]);
  } catch (e) { console.error('Riwayat (audit_log) gagal dicatat:', e.message); }
};
