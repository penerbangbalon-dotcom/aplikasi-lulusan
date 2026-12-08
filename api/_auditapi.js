// GET /api/audit: riwayat perubahan gabungan (siswa, surat, spmb dari audit_log + lulusan dari lulusan_log). Perlu hak riwayat.lihat.
const { pool, auth, fail, err } = require('./_lib');
module.exports = async (req, res) => {
  const u = await auth(req, res, 'riwayat.lihat'); if (!u) return;
  try {
    if (req.method !== 'GET') return res.status(405).end();
    const { tabel = '', aksi = '', q = '', id = '' } = req.query;
    if (id && !/^\d{1,9}$/.test(id)) throw err(400, 'ID tidak valid');
    const like = '%' + String(q).replace(/[\\%_]/g, '\\$&') + '%';
    let r;
    try {
      r = await pool.query(`select * from (
          select waktu,tabel,rid,aksi,nama,detail,oleh from audit_log
          union all select waktu,'lulusan',lulusan_id,aksi,nama,detail,oleh from lulusan_log) x
        where ($1='' or tabel=$1) and ($2='' or aksi=$2) and ($3='' or nama ilike $4 or oleh ilike $4) and ($5='' or rid=nullif($5,'')::int)
        order by waktu desc limit 300`, [tabel, aksi, q, like, id]);
    } catch (e) { throw e.code === '42P01' ? err(500, 'Tabel audit_log belum ada. Jalankan migrasi-v12.sql di database.') : e; }
    res.setHeader('Cache-Control', 'no-store');
    res.json(r.rows);
  } catch (e) { fail(res, e); }
};
