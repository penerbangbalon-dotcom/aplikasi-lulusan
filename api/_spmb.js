// SPMB (v5.3): data pendaftar per tahun pelajaran, impor Excel/CSV, dan "jadikan siswa aktif".
const { pool, auth, fail, err } = require('./_lib');
const { tgl } = require('./_impor');
const { audit } = require('./_audit');
const { selisih } = require('./_log');

const JENJANG = ['Paket A', 'Paket B', 'Paket C'];
const BERKAS = ['skl', 'ijazah', 'kk', 'ktp', 'akta', 'surat_pindah', 'rapor', 'foto', 'dapodik'];
const TAMBAHAN = ['agama', 'kebutuhan_khusus', 'rt', 'rw', 'dusun', 'kelurahan', 'kecamatan', 'kode_pos', 'jenis_tinggal', 'alat_transportasi', 'email', 'no_peserta_ujian', 'no_kip',
  'ayah_tahun_lahir', 'ayah_pendidikan', 'ayah_penghasilan', 'ayah_kebutuhan', 'ibu_tahun_lahir', 'ibu_pendidikan', 'ibu_penghasilan', 'ibu_kebutuhan', 'jarak', 'waktu_tempuh', 'jml_saudara'];
const KOL = ['tahun_ajaran', 'no_urut', 'tgl_daftar', 'nis', 'nama', 'jk', 'nisn', 'no_kk', 'nik', 'tempat_lahir', 'tgl_lahir', 'ayah', 'pekerjaan_ayah', 'ibu', 'pekerjaan_ibu', 'alamat',
  'asal_sekolah', 'tahun_lulus', 'no_ijazah_asal', 'jenjang', 'kelas', 'jenis', 'pindahan_dari', 'anak_ke', 'bb', 'tb', 'kip', 'hp_siswa', 'hp_ortu', 'referensi', 'program', 'tatap_muka', 'daring', 'catatan'];
const SEL = 'id,' + KOL.map(k => k == 'tgl_daftar' || k == 'tgl_lahir' ? `to_char(${k},'YYYY-MM-DD') ${k}` : k).join(',') + ',berkas,tambahan,siswa_id,no_daftar,sumber,status_daftar';

// nama kolom di berkas (huruf kecil, selain huruf/angka jadi "_") -> nama kolom di database
const ALIAS = {
  no: 'no_urut', nomor: 'no_urut', tanggal_daftar: 'tgl_daftar', nipd: 'nis', nama_peserta_didik: 'nama', nama_peserta: 'nama', nama_lengkap: 'nama',
  l_p: 'jk', jenis_kelamin: 'jk', nomor_kk: 'no_kk', nomor_nik: 'nik', tanggal_lahir: 'tgl_lahir', nama_ayah: 'ayah', nama_ibu: 'ibu', alamat_lengkap: 'alamat',
  no_seri_ijazah_asal: 'no_ijazah_asal', baru_pindahan: 'jenis', status_daftar: 'jenis', pindahan_do_dari: 'pindahan_dari', berat_badan: 'bb', tinggi_badan: 'tb',
  penerima_kip: 'kip', no_hp: 'hp_siswa', hp: 'hp_siswa', nama_siswa: 'nama', no_hp_peserta_didik: 'hp_siswa', no_hp_siswa: 'hp_siswa', no_hp_orang_tua_wali: 'hp_ortu', no_hp_orang_tua: 'hp_ortu', keterangan: 'program',
  skl: 'b_skl', ijazah_terakhir: 'b_ijazah', ijazah: 'b_ijazah', kk: 'b_kk', ktp: 'b_ktp', akta_lahir: 'b_akta', akta: 'b_akta', surat_pindah: 'b_surat_pindah',
  rapor_pindahan: 'b_rapor', rapor: 'b_rapor', photo: 'b_foto', foto: 'b_foto', infut_dapodik: 'b_dapodik', input_dapodik: 'b_dapodik', dapodik: 'b_dapodik',
};
const norm = k => String(k).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const DIKENAL = new Set([...KOL, ...BERKAS.map(b => 'b_' + b), ...TAMBAHAN.map(x => 't_' + x), 'umur']);

const t = v => { v = v == null ? '' : String(v).trim().replace(/\s+/g, ' '); return v === '' ? null : v; };
const kosongStrip = v => { v = t(v); return v === null || /^[-–—.]+$/.test(v) ? null : v; };      // "-" berarti kosong
const angka = v => { v = kosongStrip(v); return v === null ? null : v.replace(/\.0+$/, ''); };      // 3130974526.0 -> 3130974526
const pad10 = v => /^\d{1,9}$/.test(v) ? v.padStart(10, '0') : v;                                   // angka 0 di depan NISN yang hilang di Excel
const rusakExcel = v => /e[+-]?\d/i.test(v) || /^\d+[.,]\d+$/.test(v);
const BLN = { januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12, jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, agu: 8, ags: 8, agt: 8, sep: 9, okt: 10, nov: 11, des: 12 };
const ROM = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const KATA = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas', 'Dua Belas'];

function tglId(s) {
  s = t(s); if (!s) return null;
  s = s.replace(/T.*$/, '');
  const d = tgl(s); if (d) return d;
  const m = s.toLowerCase().match(/^(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})$/);
  if (m && BLN[m[2]]) return tgl(`${m[3]}-${BLN[m[2]]}-${m[1]}`);
  return null;
}
// "X (Sepuluh)", "x( sepuluh)", " X (Sepuluh)", "1 (satu)" -> bentuk baku "X (Sepuluh)" / "I (Satu)"
function kelasBaku(s) {
  s = t(s); if (!s) return null;
  const m = s.match(/^(\d{1,2}|[IVX]{1,4})\b/i); if (!m) return s;
  let n = /^\d+$/.test(m[1]) ? +m[1] : ROM.indexOf(m[1].toUpperCase());
  return n >= 1 && n <= 12 ? `${ROM[n]} (${KATA[n]})` : s;
}
const bool = v => { v = String(v == null ? '' : v).trim().toLowerCase(); return v === '' ? null : /^(true|ya|y|ada|1|v|x|sudah|ok|✓)$/.test(v); };

// Rapikan satu baris mentah. Mengembalikan { v, berkas, tambahan, galat, peringatan, ada } ("ada" = kolom yang benar-benar ada isinya, untuk mode perbarui).
function bersih(mentah) {
  const o = {}, galat = [], peringatan = [];
  for (const [k0, val] of Object.entries(mentah || {})) { if (k0[0] == '_') continue; let k = norm(k0); k = ALIAS[k] || k; if (k) o[k] = val; }
  const v = {};
  v.tahun_ajaran = t(o.tahun_ajaran);
  if (v.tahun_ajaran && !/^\d{4}\/\d{4}$/.test(v.tahun_ajaran)) { galat.push('Tahun ajaran harus seperti 2026/2027'); v.tahun_ajaran = null; }
  v.nama = t(o.nama); if (!v.nama) galat.push('Nama wajib diisi'); else v.nama = v.nama.slice(0, 150);
  v.nis = angka(o.nis);
  if (v.nis && rusakExcel(v.nis)) { galat.push('NIS rusak oleh Excel (angka panjang berubah format)'); v.nis = null; }
  if (t(o.jk)) { const j = String(o.jk).trim().toLowerCase(); v.jk = /^(l|laki|pria)/.test(j) ? 'L' : /^(p|perempuan|wanita)/.test(j) ? 'P' : (galat.push('Jenis kelamin harus L atau P'), null); } else { v.jk = null; peringatan.push('Jenis kelamin belum diisi'); }
  for (const [k, lbl, len] of [['nisn', 'NISN', 10], ['no_kk', 'No. KK', 16], ['nik', 'NIK', 16]]) {
    let x = angka(o[k]);
    if (x && rusakExcel(x)) { galat.push(lbl + ' rusak oleh Excel (angka panjang berubah format)'); x = null; }
    if (x && k == 'nisn') x = pad10(x);
    if (x && !new RegExp('^\\d{' + len + '}$').test(x)) peringatan.push(lbl + ' bukan ' + len + ' digit angka');
    v[k] = x ? x.slice(0, 40) : null;
  }
  v.tempat_lahir = t(o.tempat_lahir);
  if (t(o.tgl_lahir)) { v.tgl_lahir = tglId(o.tgl_lahir); if (!v.tgl_lahir) galat.push('Tanggal lahir tidak valid: ' + o.tgl_lahir); } else { v.tgl_lahir = null; peringatan.push('Tanggal lahir belum diisi'); }
  if (t(o.tgl_daftar)) { v.tgl_daftar = tglId(o.tgl_daftar); if (!v.tgl_daftar) peringatan.push('Tanggal daftar tidak valid dan dikosongkan: ' + o.tgl_daftar); } else v.tgl_daftar = null;
  for (const k of ['ayah', 'pekerjaan_ayah', 'ibu', 'pekerjaan_ibu', 'asal_sekolah', 'referensi']) v[k] = t(o[k]);
  v.pindahan_dari = kosongStrip(o.pindahan_dari);
  v.alamat = t(o.alamat); v.catatan = t(o.catatan);
  v.no_ijazah_asal = angka(o.no_ijazah_asal);
  if (v.no_ijazah_asal && /e[+-]?\d/i.test(v.no_ijazah_asal)) { peringatan.push('No. seri ijazah asal rusak oleh Excel'); v.no_ijazah_asal = null; }
  const bil = (k, lbl, min, max) => { const x = angka(o[k]); if (x === null) { v[k] = null; return; } const n = +x; if (Number.isInteger(n) && n >= min && n <= max) v[k] = n; else { v[k] = null; peringatan.push(lbl + ' tidak valid dan dikosongkan: ' + x); } };
  bil('no_urut', 'No. urut', 1, 99999); bil('tahun_lulus', 'Tahun lulus', 1950, 2100); bil('anak_ke', 'Anak ke', 1, 30); bil('bb', 'Berat badan', 10, 200); bil('tb', 'Tinggi badan', 50, 230);
  const jen = t(o.jenjang);
  if (jen) { const m = JENJANG.find(x => x.toLowerCase() === jen.toLowerCase()); if (m) v.jenjang = m; else { galat.push('Jenjang harus Paket A, Paket B, atau Paket C: ' + jen); v.jenjang = null; } } else { v.jenjang = null; galat.push('Jenjang wajib diisi (Paket A, B, atau C)'); }
  v.kelas = kelasBaku(o.kelas);
  const js = t(o.jenis); v.jenis = !js ? null : /pindah/i.test(js) ? 'pindahan' : /^(do|drop)/i.test(js) ? 'do' : /baru/i.test(js) ? 'baru' : (galat.push('Status daftar harus Baru, Pindahan, atau DO: ' + js), null);
  const kp = t(o.kip); v.kip = !kp ? null : /^(ya|y)$/i.test(kp) ? 'Ya' : /^(tidak|t)$/i.test(kp) ? 'Tidak' : null;
  for (const k of ['hp_siswa', 'hp_ortu']) { const x = kosongStrip(o[k]); v[k] = x ? x.replace(/\s+/g, '').slice(0, 40) : null; }
  const pr = t(o.program); v.program = !pr ? null : /non/i.test(pr) ? 'Non reguler' : /reguler/i.test(pr) ? 'Reguler' : null;
  v.tatap_muka = bool(o.tatap_muka); v.daring = bool(o.daring);
  for (const k of ['nama', 'tempat_lahir', 'ayah', 'ibu', 'asal_sekolah', 'pekerjaan_ayah', 'pekerjaan_ibu', 'pindahan_dari', 'kelas', 'referensi']) if (v[k] && v[k].length > 150) galat.push(k + ' terlalu panjang');
  if (v.alamat && v.alamat.length > 400) galat.push('Alamat terlalu panjang');
  if (v.catatan && v.catatan.length > 400) galat.push('Catatan terlalu panjang');
  // berkas dan isian tambahan: hanya kunci yang dikirim yang dibawa
  const berkas = {}; for (const b of BERKAS) { const x = bool(o['b_' + b]); if (x !== null) berkas[b] = x; }
  const tambahan = {}; for (const k of TAMBAHAN) { const x = t(o['t_' + k]); if (x !== null) tambahan[k] = x.slice(0, 150); else if (o['t_' + k] !== undefined) tambahan[k] = ''; }
  const dikenal = Object.keys(o).filter(k => !DIKENAL.has(k) && k != 'id' && k != 'aksi');
  return { v, berkas, tambahan, galat, peringatan, dikenal };
}

const kunci = v => v.nisn ? 'n|' + v.nisn + '|' + v.jenjang : 'k|' + String(v.nama || '').toLowerCase() + '|' + (v.tgl_lahir || '') + '|' + v.jenjang;
const dupErr = e => e && e.code === '23505' ? err(409, 'Data kembar: NISN + jenjang atau nomor urut sudah dipakai pada tahun ajaran ini') : e;
const TA = b => { if (/^\d{4}\/\d{4}$/.test(String(b || ''))) return b; const d = new Date(), y = d.getFullYear() - (d.getMonth() < 6 ? 1 : 0); return y + '/' + (y + 1); }; // tahun ajaran berjalan (Juli-Juni)

module.exports = async (req, res) => {
  const u = await auth(req, res, req.method === 'GET' ? 'ppdb.lihat' : 'ppdb.kelola'); if (!u) return;
  try {
    if (req.method === 'GET') {
      const th = String(req.query.tahun || '');
      const rows = (await pool.query(`select ${SEL} from spmb where ($1='' or tahun_ajaran=$1) order by tahun_ajaran desc, no_urut nulls last, id limit 5000`, [th])).rows;
      const tahun = (await pool.query('select distinct tahun_ajaran from spmb order by 1 desc')).rows.map(r => r.tahun_ajaran);
      res.setHeader('Cache-Control', 'no-store');
      return res.json({ rows, tahun });
    }
    if (req.method === 'DELETE') {
      const id = +req.query.id; if (!Number.isInteger(id)) throw err(400, 'ID tidak valid');
      const lama = (await pool.query(`select ${SEL} from spmb where id=$1`, [id])).rows[0];
      const r = await pool.query('delete from spmb where id=$1', [id]);
      if (!r.rowCount) throw err(404, 'Data tidak ditemukan');
      await audit(null, [{ tabel: 'spmb', id, aksi: 'hapus', nama: lama && lama.nama, detail: { salinan: lama }, oleh: u.oleh }]);
      return res.json({ ok: 1 });
    }
    if (req.method !== 'POST') return res.status(405).end();
    const b = req.body || {};

    // ---- impor Excel/CSV: pratinjau (simpan=false) tidak menulis apa pun; simpan=true menyimpan semuanya dalam satu transaksi ----
    if (b.aksi === 'impor') {
      const rows = Array.isArray(b.baris) ? b.baris : [];
      if (!rows.length || rows.length > 10000) throw err(400, 'Kirim 1 sampai 10.000 baris');
      const perbarui = b.mode === 'perbarui', th0 = TA(b.tahun_ajaran), c = await pool.connect();
      try {
        await c.query('begin');
        const hasil = rows.map((m, i) => ({ n: m._baris || i + 2, ...bersih(m) }));
        for (const h of hasil) h.v.tahun_ajaran = h.v.tahun_ajaran || th0;
        const tahunList = [...new Set(hasil.map(h => h.v.tahun_ajaran))];
        const ada = new Map();
        for (const r of (await c.query('select id,nisn,lower(nama) nm,to_char(tgl_lahir,\'YYYY-MM-DD\') tl,jenjang,tahun_ajaran from spmb where tahun_ajaran=any($1)', [tahunList])).rows) {
          ada.set(r.tahun_ajaran + '|' + kunci({ nisn: r.nisn, nama: r.nm, tgl_lahir: r.tl, jenjang: r.jenjang }), r.id);
          if (r.nisn) ada.set(r.tahun_ajaran + '|' + kunci({ nisn: null, nama: r.nm, tgl_lahir: r.tl, jenjang: r.jenjang }), r.id);
        }
        const lihat = new Set(), jejak = [], ringkas = { baru: 0, perbarui: 0, lewati: 0, salah: 0 };
        for (const h of hasil) {
          if (!h.v.nama || !h.v.jenjang) { h.hasil = 'salah'; ringkas.salah++; continue; }
          h.kunci = h.v.tahun_ajaran + '|' + kunci(h.v);
          if (lihat.has(h.kunci)) h.galat.push('Data kembar di dalam berkas (NISN/nama + tanggal lahir + jenjang sama)'); lihat.add(h.kunci);
          if (h.galat.length) { h.hasil = 'salah'; ringkas.salah++; continue; }
          const id = ada.get(h.kunci) || (h.v.nisn && ada.get(h.v.tahun_ajaran + '|' + kunci({ ...h.v, nisn: null, nama: h.v.nama.toLowerCase() })));
          h.hasil = id ? (perbarui ? 'perbarui' : 'lewati') : 'baru'; h.id = id; ringkas[h.hasil]++;
        }
        const error = ringkas.salah > 0;
        if (b.simpan && !error) {
          const maks = {};
          for (const h of hasil) {
            if (h.hasil === 'baru') {
              const v = { ...h.v };
              if (v.no_urut == null) { if (maks[v.tahun_ajaran] == null) maks[v.tahun_ajaran] = (await c.query('select coalesce(max(no_urut),0) m from spmb where tahun_ajaran=$1', [v.tahun_ajaran])).rows[0].m; v.no_urut = ++maks[v.tahun_ajaran]; }
              v.jenis = v.jenis || 'baru'; v.tatap_muka = !!v.tatap_muka; v.daring = !!v.daring;
              const bk = {}; for (const x of BERKAS) bk[x] = !!h.berkas[x];
              const ins = await c.query(`insert into spmb(${KOL},berkas,tambahan) values(${KOL.map((_, i) => '$' + (i + 1))},$${KOL.length + 1},$${KOL.length + 2}) returning id`, [...KOL.map(k => v[k]), JSON.stringify(bk), JSON.stringify(Object.fromEntries(Object.entries(h.tambahan).filter(([, x]) => x !== '')))]);
              jejak.push({ tabel: 'spmb', id: ins.rows[0].id, aksi: 'impor-tambah', nama: v.nama, oleh: u.oleh });
            } else if (h.hasil === 'perbarui') { // hanya kolom yang terisi di berkas yang diganti
              const ks = KOL.filter(k => k != 'tahun_ajaran' && k != 'no_urut' && h.v[k] != null);
              const sets = ks.map((k, i) => k + '=$' + (i + 1)), par = ks.map(k => h.v[k]);
              sets.push('berkas=berkas||$' + (par.length + 1) + '::jsonb'); par.push(JSON.stringify(h.berkas));
              sets.push('tambahan=tambahan||$' + (par.length + 1) + '::jsonb'); par.push(JSON.stringify(Object.fromEntries(Object.entries(h.tambahan).filter(([, x]) => x !== ''))));
              await c.query(`update spmb set ${sets}, diubah=now() where id=$${par.length + 1}`, [...par, h.id]);
              jejak.push({ tabel: 'spmb', id: h.id, aksi: 'impor-ubah', nama: h.v.nama, detail: { kolom: ks }, oleh: u.oleh });
            }
          }
        }
        await c.query(b.simpan && !error ? 'commit' : 'rollback');
        if (b.simpan && !error) await audit(c, jejak);
        const diabaikan = [...new Set(hasil.flatMap(h => h.dikenal))].slice(0, 30);
        return res.json({ ringkasan: ringkas, error, disimpan: !!b.simpan && !error, diabaikan,
          baris: hasil.filter(h => h.galat.length || h.peringatan.length).concat(hasil.filter(h => !h.galat.length && !h.peringatan.length)).slice(0, 2000)
            .map(h => ({ n: h.n, nama: h.v.nama, nisn: h.v.nisn, jenjang: h.v.jenjang, hasil: h.hasil, galat: h.galat, peringatan: h.peringatan })) });
      } catch (e) { await c.query('rollback').catch(() => {}); throw dupErr(e); } finally { c.release(); }
    }

    // ---- jadikan siswa aktif (salin ke Data Siswa) ----
    if (b.aksi === 'jadikan_siswa') {
      if (!u.izin.has('siswa.ubah')) throw err(403, 'Peran Anda tidak punya hak akses untuk mengubah Data Siswa');
      const ids = [...new Set((Array.isArray(b.ids) ? b.ids : []).map(Number).filter(Number.isInteger))];
      if (!ids.length || ids.length > 2000) throw err(400, 'Pilih 1 sampai 2.000 pendaftar');
      const c = await pool.connect(), dibuat = [], dilewati = [], jejak = [];
      try {
        await c.query('begin');
        for (const id of ids) {
          const p = (await c.query('select * from spmb where id=$1 for update', [id])).rows[0];
          if (!p) { dilewati.push({ nama: '#' + id, alasan: 'tidak ditemukan' }); continue; }
          if (p.siswa_id) { dilewati.push({ nama: p.nama, alasan: 'sudah dijadikan siswa' }); continue; }
          const kelas = p.kelas ? p.kelas.split(' ')[0] : null, ang = +String(p.tahun_ajaran).slice(0, 4) || new Date().getFullYear();
          await c.query('savepoint s');
          try {
            const r = await c.query(`insert into siswa(nis,nisn,nik,nama,jk,tempat_lahir,tgl_lahir,ayah,ibu,alamat,hp,jenjang,kelas,angkatan,asal_sekolah,status,tgl_status,moda,tahun_ajaran)
              values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'aktif',current_date,$16,$17) returning id`,
              [p.nis, p.nisn, p.nik, p.nama, p.jk, p.tempat_lahir, p.tgl_lahir, p.ayah, p.ibu, p.alamat, p.hp_siswa || p.hp_ortu, p.jenjang, kelas, ang, p.asal_sekolah, p.daring ? 'daring' : p.tatap_muka ? 'reguler' : null, /^\d{4}\/\d{4}$/.test(p.tahun_ajaran || '') ? p.tahun_ajaran : null]);
            await c.query("update spmb set siswa_id=$1, status_daftar='diterima', diubah=now() where id=$2", [r.rows[0].id, id]);
            jejak.push({ tabel: 'spmb', id, aksi: 'jadikan-siswa', nama: p.nama, detail: { siswa_id: r.rows[0].id }, oleh: u.oleh }, { tabel: 'siswa', id: r.rows[0].id, aksi: 'tambah', nama: p.nama, detail: { dari: 'SPMB ' + p.tahun_ajaran }, oleh: u.oleh });
            await c.query('release savepoint s'); dibuat.push(p.nama);
          } catch (e) {
            if (e.code !== '23505') throw e;
            await c.query('rollback to savepoint s'); dilewati.push({ nama: p.nama, alasan: 'NISN dengan jenjang yang sama sudah ada di Data Siswa' });
          }
        }
        await c.query('commit');
        await audit(c, jejak);
        return res.json({ ok: 1, dibuat: dibuat.length, dilewati });
      } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
    }

    // ---- verifikasi / tolak pendaftar online (menerima = "Jadikan siswa aktif") ----
    if (b.aksi === 'status_daftar') {
      const id = +b.id; if (!Number.isInteger(id)) throw err(400, 'ID tidak valid');
      if (!['baru', 'diverifikasi', 'ditolak'].includes(b.status)) throw err(400, 'Status tidak valid (untuk menerima, pakai Jadikan siswa aktif)');
      const cat = t(b.catatan); if (cat && cat.length > 400) throw err(400, 'Catatan terlalu panjang');
      const r = await pool.query(`update spmb set status_daftar=$1, catatan=coalesce($2,catatan), diubah=now() where id=$3 and siswa_id is null returning nama`, [b.status, cat, id]);
      if (!r.rowCount) throw err(404, 'Pendaftar tidak ditemukan atau sudah dijadikan siswa');
      await audit(null, [{ tabel: 'spmb', id, aksi: 'status-daftar', nama: r.rows[0].nama, detail: { status: b.status, catatan: cat }, oleh: u.oleh }]);
      return res.json({ ok: 1 });
    }

    // ---- tambah / ubah satu pendaftar ----
    const { v, berkas, tambahan, galat } = bersih(b);
    if (galat.length) throw err(400, galat[0]);
    v.tahun_ajaran = v.tahun_ajaran || TA(b.tahun_ajaran); v.jenis = v.jenis || 'baru'; v.tatap_muka = !!v.tatap_muka; v.daring = !!v.daring;
    const bk = {}; for (const x of BERKAS) bk[x] = !!berkas[x];
    const tb = Object.fromEntries(Object.entries(tambahan).filter(([, x]) => x !== ''));
    try {
      if (b.id) {
        const id = +b.id; if (!Number.isInteger(id)) throw err(400, 'ID tidak valid');
        const lama = (await pool.query(`select ${SEL} from spmb where id=$1`, [id])).rows[0];
        if (v.no_urut == null) v.no_urut = (await pool.query('select no_urut from spmb where id=$1', [id])).rows[0]?.no_urut ?? null;
        const r = await pool.query(`update spmb set ${KOL.map((k, i) => k + '=$' + (i + 1))}, berkas=$${KOL.length + 1}, tambahan=$${KOL.length + 2}, diubah=now() where id=$${KOL.length + 3} returning id`,
          [...KOL.map(k => v[k]), JSON.stringify(bk), JSON.stringify(tb), id]);
        if (!r.rowCount) throw err(404, 'Data tidak ditemukan');
        const s = lama ? selisih(lama, v, KOL) : [];
        if (s.length) await audit(null, [{ tabel: 'spmb', id, aksi: 'ubah', nama: v.nama, detail: { perubahan: s }, oleh: u.oleh }]);
        return res.json({ ok: 1, id });
      }
      if (v.no_urut == null) v.no_urut = (await pool.query('select coalesce(max(no_urut),0)+1 n from spmb where tahun_ajaran=$1', [v.tahun_ajaran])).rows[0].n;
      const r = await pool.query(`insert into spmb(${KOL},berkas,tambahan) values(${KOL.map((_, i) => '$' + (i + 1))},$${KOL.length + 1},$${KOL.length + 2}) returning id`, [...KOL.map(k => v[k]), JSON.stringify(bk), JSON.stringify(tb)]);
      await audit(null, [{ tabel: 'spmb', id: r.rows[0].id, aksi: 'tambah', nama: v.nama, oleh: u.oleh }]);
      return res.json({ ok: 1, id: r.rows[0].id });
    } catch (e) { throw dupErr(e); }
  } catch (e) { fail(res, e); }
};
module.exports.bersih = bersih; module.exports.kelasBaku = kelasBaku; // dipakai skrip impor SQL
