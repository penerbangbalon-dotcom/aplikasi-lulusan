// Pendaftaran online (v5.5): formulir publik /daftar.html menulis langsung ke tabel spmb (sumber 'publik', status_daftar 'baru'),
// sehingga pendaftar online muncul di menu SPMB bersama data lainnya. File ini hanya memuat bagian publik dan pengaturan buka/tutup.
// Verifikasi, penolakan, dan penerimaan dilakukan dari menu SPMB (api/_spmb.js).
const { pool, auth, limit, gagal, fail, err } = require('./_lib');
const { bersih, t } = require('./_siswa');
const { audit } = require('./_audit');
const FORMAT_TA = /^\d{4}\/\d{4}$/;

async function konfig() {
  const r = (await pool.query("select nilai from pengaturan where kunci='ppdb'")).rows[0];
  let k = {}; try { k = JSON.parse((r && r.nilai) || '{}'); } catch (e) {}
  const idn = (await pool.query("select nilai from pengaturan where kunci='identitas'")).rows[0]; let i = {}; try { i = JSON.parse((idn && idn.nilai) || '{}'); } catch (e) {}
  return { buka: !!k.buka, tahun_ajaran: k.tahun_ajaran || '', info: k.info || '', lembaga: i.nama || '', alamat: i.alamat || '' };
}
const noDaftar = (id, ta) => 'PPDB-' + String(ta).slice(0, 4) + '-' + String(id).padStart(4, '0');

module.exports = async (req, res) => {
  try {
    // ---- bagian publik: tanpa login ----
    if (req.method === 'GET' && req.query.konfigurasi !== undefined) { res.setHeader('Cache-Control', 'no-store'); return res.json(await konfig()); }
    if (req.method === 'POST' && (req.body || {}).aksi === 'daftar') {
      const b = req.body, cfg = await konfig();
      if (!cfg.buka) throw err(403, 'Pendaftaran sedang ditutup');
      if (!FORMAT_TA.test(cfg.tahun_ajaran)) throw err(403, 'Pendaftaran belum siap. Silakan hubungi petugas.');
      if (t(b.website)) return res.json({ ok: 1, no_daftar: 'PPDB-0000-0000' }); // kolom jebakan untuk robot: pura-pura berhasil
      const ip = await limit(req, res, 'daftar:'); if (!ip) return; // penghitung sendiri, tidak mengganggu login
      const { v, galat } = bersih(b);
      if (!v.jenjang) galat.push('Pilih jenjang yang dituju');
      if (!v.tgl_lahir) galat.push('Tanggal lahir wajib diisi');
      if (!v.jk) galat.push('Jenis kelamin wajib diisi');
      if (!v.hp) galat.push('Nomor HP wajib diisi');
      if (galat.length) throw err(400, galat[0]);
      const jenis = b.jenis === 'pindahan' ? 'pindahan' : 'baru', ta = cfg.tahun_ajaran;
      const dup = await pool.query(`select 1 from spmb where tahun_ajaran=$1 and coalesce(status_daftar,'')<>'ditolak' and ((nik is not null and nik=$2) or (lower(nama)=lower($3) and tgl_lahir=$4))`, [ta, v.nik, v.nama, v.tgl_lahir]);
      if (dup.rowCount) throw err(409, 'Pendaftaran dengan data yang sama sudah ada. Silakan hubungi petugas.');
      await gagal(ip); // menghitung percobaan: batas 10 pendaftaran per 15 menit per alamat IP
      let id = null;
      for (let i = 0; i < 5 && !id; i++) { // nomor urut dihitung ulang bila bentrok dengan pendaftar lain yang masuk bersamaan
        try {
          const n = (await pool.query('select coalesce(max(no_urut),0)+1 n from spmb where tahun_ajaran=$1', [ta])).rows[0].n;
          const r = await pool.query(`insert into spmb(tahun_ajaran,no_urut,tgl_daftar,nama,jk,nisn,nik,tempat_lahir,tgl_lahir,ayah,ibu,alamat,asal_sekolah,jenjang,jenis,hp_siswa,sumber,status_daftar,ip)
            values($1,$2,current_date,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'publik','baru',$16) returning id`,
            [ta, n, v.nama, v.jk, v.nisn, v.nik, v.tempat_lahir, v.tgl_lahir, v.ayah, v.ibu, v.alamat, v.asal_sekolah, v.jenjang, jenis, v.hp, ip.replace(/^daftar:/, '')]);
          id = r.rows[0].id;
        } catch (e) {
          if (e.code === '23505' && e.constraint === 'spmb_no_uq') continue;
          if (e.code === '23505') throw err(409, 'Pendaftaran dengan data yang sama sudah ada. Silakan hubungi petugas.');
          throw e;
        }
      }
      if (!id) throw err(503, 'Server sedang sibuk. Silakan coba lagi.');
      const no = noDaftar(id, ta);
      await pool.query('update spmb set no_daftar=$1 where id=$2', [no, id]);
      await audit(null, [{ tabel: 'spmb', id, aksi: 'daftar-online', nama: v.nama, detail: { no_daftar: no }, oleh: 'pendaftar online' }]);
      return res.json({ ok: 1, no_daftar: no });
    }

    // ---- bagian petugas: hanya pengaturan buka/tutup ----
    const u = await auth(req, res, req.method === 'GET' ? 'ppdb.lihat' : 'ppdb.kelola'); if (!u) return;
    if (req.method === 'GET') return res.json(await konfig());
    if (req.method !== 'POST') return res.status(405).end();
    const b = req.body || {};
    if (b.aksi === 'pengaturan') {
      const k = { buka: !!b.buka, tahun_ajaran: String(b.tahun_ajaran || '').trim().slice(0, 20), info: String(b.info || '').trim().slice(0, 600) };
      if (k.tahun_ajaran && !FORMAT_TA.test(k.tahun_ajaran)) throw err(400, 'Tahun ajaran harus berbentuk 2027/2028');
      if (k.buka && !k.tahun_ajaran) throw err(400, 'Isi tahun ajaran sebelum membuka pendaftaran (contoh 2027/2028)');
      await pool.query("insert into pengaturan(kunci,nilai) values('ppdb',$1) on conflict (kunci) do update set nilai=excluded.nilai", [JSON.stringify(k)]);
      await audit(null, [{ tabel: 'pengaturan', id: null, aksi: 'ubah', nama: 'Pendaftaran online', detail: k, oleh: u.oleh }]);
      return res.json({ ok: 1 });
    }
    throw err(400, 'Aksi tidak dikenal');
  } catch (e) { fail(res, e); }
};
