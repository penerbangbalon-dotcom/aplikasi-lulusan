// Kenaikan kelas dan kelulusan per tahun ajaran (v5.9). Alamat: /api/kenaikan (digabung lewat api/[f].js). Perlu hak akses siswa.kenaikan.
//   GET                        status: tahun ajaran berjalan, jumlah siswa per tahun ajaran, riwayat proses
//   GET ?id=N                  rincian satu proses
//   POST { aksi:'tandai' }     menandai tahun ajaran siswa aktif (sekali di awal, atau untuk siswa yang dipilih)
//   POST { aksi:'pratinjau' }  daftar rencana naik / lulus / perlu dicek, tanpa menyimpan apa pun
//   POST { aksi:'proses' }     melaksanakan rencana dalam satu transaksi; rencana dihitung ulang di server
//   POST { aksi:'batal' }      membatalkan proses TERAKHIR
const { pool, auth, fail, err } = require('./_lib');
const { audit } = require('./_audit');
const { catat } = require('./_log');
const T = require('./_ta');

const ints = a => [...new Set((Array.isArray(a) ? a : []).map(Number).filter(Number.isInteger))];
const urut = (a, b) => (a.jenjang || '').localeCompare(b.jenjang || '') || (a.n || 99) - (b.n || 99) || (a.kelas || '').localeCompare(b.kelas || '') || a.nama.localeCompare(b.nama) || a.id - b.id;
const SISWA = `id,nama,nisn,nis,nik,jk,tempat_lahir,to_char(tgl_lahir,'YYYY-MM-DD') tgl_lahir,to_char(tgl_status,'YYYY-MM-DD') tgl_status,ayah,ibu,alamat,hp,jenjang,kelas,angkatan,asal_sekolah,moda,status,tahun_ajaran`;

// Siswa aktif yang tahun ajarannya lebih lama dari taKe, beserta rencananya. kunci=true mengunci barisnya selama transaksi.
async function ambilRencana(db, taKe, kunci) {
  const rows = (await db.query(`select ${SISWA} from siswa where status='aktif' and tahun_ajaran is not null and tahun_ajaran < $1 ${kunci ? 'for update' : ''}`, [taKe])).rows;
  return rows.map(s => ({ ...s, n: (T.bacaKelas(s.kelas) || {}).n, ...T.rencana(s, taKe) })).sort(urut);
}
// taKe boleh tahun ajaran berjalan, atau satu tahun sesudahnya (memproses lebih awal, misalnya setelah rapat kenaikan kelas di Juni)
const cekTaKe = v => {
  const now = T.taBerjalan(), pilihan = [now, T.taBerikut(now)];
  const ta = v == null || v === '' ? now : String(v);
  if (!T.taValid(ta) || !pilihan.includes(ta)) throw err(400, `Tahun ajaran tujuan harus ${pilihan.join(' atau ')}`);
  return ta;
};
const tglValid = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || '')); if (!m) return false; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]; };

module.exports = async (req, res) => {
  const u = await auth(req, res, 'siswa.kenaikan'); if (!u) return;
  try {
    try { return await tangani(req, res, u); }
    catch (e) { // migrasi-v14.sql belum dijalankan
      if (e && (e.code === '42P01' || e.code === '42703')) throw err(500, 'Database belum diperbarui. Jalankan migrasi-v14.sql lebih dulu.');
      throw e;
    }
  } catch (e) { fail(res, e); }
};

async function tangani(req, res, u) {
  if (req.method === 'GET') {
    if (req.query.id !== undefined) {
      const id = +req.query.id; if (!Number.isInteger(id)) throw err(400, 'ID tidak valid');
      const k = (await pool.query('select * from kenaikan_kelas where id=$1', [id])).rows[0]; if (!k) throw err(404, 'Proses tidak ditemukan');
      const item = (await pool.query(`select i.siswa_id,i.aksi,i.kelas_lama,i.kelas_baru,i.siswa_baru_id,i.lulusan_id,s.nama,s.jenjang
        from kenaikan_kelas_item i left join siswa s on s.id=i.siswa_id where i.kenaikan_id=$1 order by s.jenjang,i.kelas_lama,s.nama`, [id])).rows;
      return res.json({ ...k, item });
    }
    const ta = T.taBerjalan();
    const per = (await pool.query(`select coalesce(tahun_ajaran,'') ta, count(*)::int n from siswa where status='aktif' group by 1 order by 1`)).rows;
    const riwayat = (await pool.query('select id,ta_dari,ta_ke,oleh,waktu,naik,lulus,lanjut,ke_lulusan,dibatalkan from kenaikan_kelas order by id desc limit 20')).rows;
    return res.json({
      ta_berjalan: ta, ta_berikut: T.taBerikut(ta), per_ta: per,
      siap: per.filter(x => x.ta && x.ta < ta).reduce((a, x) => a + x.n, 0),
      belum_dicatat: (per.find(x => x.ta === '') || { n: 0 }).n,
      riwayat,
    });
  }
  if (req.method !== 'POST') return res.status(405).end();
  const b = req.body || {};

  if (b.aksi === 'tandai') { // tandai tahun ajaran: tanpa ids = semua siswa aktif yang belum punya catatan; dengan ids = siswa aktif yang dipilih
    const ta = String(b.ta || ''); if (!T.taValid(ta) || ta > T.taBerikut(T.taBerjalan())) throw err(400, 'Tahun ajaran tidak valid (contoh 2026/2027)');
    const ids = b.ids === undefined ? null : ints(b.ids);
    if (ids && (!ids.length || ids.length > 10000)) throw err(400, 'Pilih 1 sampai 10.000 siswa');
    const r = ids
      ? await pool.query(`update siswa set tahun_ajaran=$1, diubah=now() where status='aktif' and id=any($2) returning id`, [ta, ids])
      : await pool.query(`update siswa set tahun_ajaran=$1, diubah=now() where status='aktif' and tahun_ajaran is null returning id`, [ta]);
    await audit(null, [{ tabel: 'siswa', aksi: 'tahun-ajaran', nama: `Tandai tahun ajaran ${ta} (${r.rowCount} siswa)`, detail: { tahun_ajaran: ta, jumlah: r.rowCount, massal: true }, oleh: u.oleh }]);
    return res.json({ ok: 1, diubah: r.rowCount });
  }

  if (b.aksi === 'pratinjau') {
    const ta = cekTaKe(b.ta_ke), rows = await ambilRencana(pool, ta, false);
    const ada = new Set();
    const lj = rows.filter(r => r.lanjut);
    if (lj.length) for (const x of (await pool.query(`select t.sid from unnest($1::int[],$2::text[]) as t(sid,jen) join siswa s on s.id=t.sid
        where exists (select 1 from siswa x where x.jenjang=t.jen and ((x.nisn is not null and x.nisn=s.nisn) or (s.nisn is null and lower(x.nama)=lower(s.nama) and x.tgl_lahir is not distinct from s.tgl_lahir)))`,
        [lj.map(r => r.id), lj.map(r => r.lanjut.jenjang)])).rows) ada.add(x.sid);
    const hit = { naik: 0, lulus: 0, cek: 0 }; rows.forEach(r => hit[r.aksi]++);
    return res.json({
      ta_ke: ta, ta_dari: T.taSebelum(ta), ringkasan: hit, tgl_lulus: ta.slice(0, 4) + '-06-30',
      baris: rows.slice(0, 5000).map(r => ({ id: r.id, nama: r.nama, nisn: r.nisn, jenjang: r.jenjang, kelas: r.kelas, aksi: r.aksi, kelas_baru: r.kelas_baru || null, alasan: r.alasan || null,
        lanjut: r.lanjut ? { ...r.lanjut, sudah_ada: ada.has(r.id) } : null, ta_lama: r.tahun_ajaran })),
    });
  }

  if (b.aksi === 'proses') {
    const ta = cekTaKe(b.ta_ke), kecuali = new Set(ints(b.kecuali)), keLulusan = !!b.ke_lulusan, lanjut = !!b.lanjut;
    const tglLulus = b.tgl_lulus ? String(b.tgl_lulus) : ta.slice(0, 4) + '-06-30';
    if (!tglValid(tglLulus)) throw err(400, 'Tanggal lulus tidak valid (YYYY-MM-DD)');
    const c = await pool.connect();
    let hasil;
    try {
      await c.query('begin');
      await c.query('select pg_advisory_xact_lock(14)'); // dua admin menekan tombol bersamaan: yang kedua menunggu lalu melihat rencana yang sudah kosong
      const rows = (await ambilRencana(c, ta, true)).filter(r => r.aksi !== 'cek' && !kecuali.has(r.id));
      if (!rows.length) throw err(409, 'Tidak ada siswa yang perlu diproses (mungkin sudah diproses)');
      const naik = rows.filter(r => r.aksi === 'naik'), lulus = rows.filter(r => r.aksi === 'lulus');
      const kb = (await c.query('insert into kenaikan_kelas(ta_dari,ta_ke,oleh) values($1,$2,$3) returning id', [T.taSebelum(ta), ta, u.oleh])).rows[0].id;

      if (naik.length) await c.query(`update siswa s set kelas=t.k, tahun_ajaran=$3, diubah=now() from unnest($1::int[],$2::text[]) as t(i,k) where s.id=t.i`, [naik.map(r => r.id), naik.map(r => r.kelas_baru), ta]);
      if (lulus.length) await c.query(`update siswa set status='lulus', tgl_status=$2, diubah=now() where id=any($1)`, [lulus.map(r => r.id), tglLulus]);
      await c.query(`insert into kenaikan_kelas_item(kenaikan_id,siswa_id,aksi,kelas_lama,kelas_baru,status_lama,tgl_status_lama,ta_lama)
        select $1,t.a,t.b,t.c,t.d,'aktif',nullif(t.e,'')::date,t.f from unnest($2::int[],$3::text[],$4::text[],$5::text[],$6::text[],$7::text[]) as t(a,b,c,d,e,f)`,
        [kb, rows.map(r => r.id), rows.map(r => r.aksi), rows.map(r => r.kelas), rows.map(r => r.kelas_baru || null), rows.map(r => r.tgl_status || ''), rows.map(r => r.tahun_ajaran)]);

      // siswa baru di jenjang berikutnya (Paket A lulus lanjut Paket B, Paket B lanjut Paket C); yang sudah ada dilewati
      let nLanjut = 0, lewatiLanjut = 0;
      const lj = lanjut ? lulus.filter(r => r.lanjut) : [];
      if (lj.length) {
        const ada = new Set((await c.query(`select t.sid from unnest($1::int[],$2::text[]) as t(sid,jen) join siswa s on s.id=t.sid
          where exists (select 1 from siswa x where x.jenjang=t.jen and ((x.nisn is not null and x.nisn=s.nisn) or (s.nisn is null and lower(x.nama)=lower(s.nama) and x.tgl_lahir is not distinct from s.tgl_lahir)))`,
          [lj.map(r => r.id), lj.map(r => r.lanjut.jenjang)])).rows.map(x => x.sid));
        const baru = lj.filter(r => !ada.has(r.id)); lewatiLanjut = lj.length - baru.length;
        if (baru.length) {
          const nid = (await c.query(`select nextval(pg_get_serial_sequence('siswa','id'))::int id from generate_series(1,$1)`, [baru.length])).rows.map(x => x.id);
          await c.query(`insert into siswa(id,nis,nisn,nik,nama,jk,tempat_lahir,tgl_lahir,ayah,ibu,alamat,hp,jenjang,kelas,angkatan,asal_sekolah,status,tgl_status,moda,tahun_ajaran)
            select t.nid,s.nis,s.nisn,s.nik,s.nama,s.jk,s.tempat_lahir,s.tgl_lahir,s.ayah,s.ibu,s.alamat,s.hp,t.jen,t.kel,$5::int,s.asal_sekolah,'aktif',current_date,s.moda,$6
            from unnest($1::int[],$2::int[],$3::text[],$4::text[]) as t(nid,sid,jen,kel) join siswa s on s.id=t.sid`,
            [nid, baru.map(r => r.id), baru.map(r => r.lanjut.jenjang), baru.map(r => r.lanjut.kelas), +ta.slice(0, 4), ta]);
          await c.query(`update kenaikan_kelas_item i set siswa_baru_id=t.nid from unnest($2::int[],$3::int[]) as t(nid,sid) where i.kenaikan_id=$1 and i.siswa_id=t.sid`, [kb, nid, baru.map(r => r.id)]);
          nLanjut = baru.length;
        }
      }

      // salin yang lulus ke Data Lulusan (status "lulus": ijazah belum dicetak); yang sudah ada dilewati
      let nLulusan = 0, lewatiLulusan = 0;
      if (keLulusan && lulus.length) {
        const ada = new Set((await c.query(`select s.id from siswa s where s.id=any($1) and exists (select 1 from lulusan l where lower(coalesce(l.jenjang,''))=lower(coalesce(s.jenjang,''))
          and ((s.nisn is not null and l.nisn=s.nisn) or (s.nisn is null and lower(l.nama)=lower(s.nama) and l.tgl_lahir is not distinct from s.tgl_lahir)))`, [lulus.map(r => r.id)])).rows.map(x => x.id));
        const baru = lulus.filter(r => !ada.has(r.id)); lewatiLulusan = lulus.length - baru.length;
        if (baru.length) {
          const lid = (await c.query(`select nextval(pg_get_serial_sequence('lulusan','id'))::int id from generate_series(1,$1)`, [baru.length])).rows.map(x => x.id);
          await c.query(`insert into lulusan(id,nis,nisn,nik,nama,tempat_lahir,tgl_lahir,ortu,jenjang,tahun_lulus,status,catatan)
            select t.lid,s.nis,s.nisn,s.nik,s.nama,s.tempat_lahir,s.tgl_lahir,coalesce(s.ayah,s.ibu),s.jenjang,$3::int,'lulus',$4
            from unnest($1::int[],$2::int[]) as t(lid,sid) join siswa s on s.id=t.sid`, [lid, baru.map(r => r.id), +ta.slice(0, 4), 'Dari kenaikan kelas ' + ta]);
          await c.query(`update kenaikan_kelas_item i set lulusan_id=t.lid from unnest($2::int[],$3::int[]) as t(lid,sid) where i.kenaikan_id=$1 and i.siswa_id=t.sid`, [kb, lid, baru.map(r => r.id)]);
          await catat(c, baru.map((r, i) => ({ id: lid[i], aksi: 'tambah', nama: r.nama, nisn: r.nisn, jenjang: r.jenjang, detail: { dari: 'kenaikan kelas ' + ta }, oleh: u.oleh })));
          nLulusan = baru.length;
        }
      }
      await c.query('update kenaikan_kelas set naik=$2,lulus=$3,lanjut=$4,ke_lulusan=$5 where id=$1', [kb, naik.length, lulus.length, nLanjut, nLulusan]);
      await c.query('commit');
      hasil = { ok: 1, id: kb, naik: naik.length, lulus: lulus.length, lanjut: nLanjut, lanjut_dilewati: lewatiLanjut, ke_lulusan: nLulusan, ke_lulusan_dilewati: lewatiLulusan };
    } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
    await audit(null, [{ tabel: 'siswa', id: null, aksi: 'kenaikan-kelas', nama: `Kenaikan kelas ke ${ta} (${hasil.naik} naik, ${hasil.lulus} lulus)`, detail: { ...hasil, tahun_ajaran: ta, massal: true }, oleh: u.oleh }]);
    return res.json(hasil);
  }

  if (b.aksi === 'batal') {
    const id = +b.id; if (!Number.isInteger(id)) throw err(400, 'ID tidak valid');
    const c = await pool.connect();
    let hasil, k;
    try {
      await c.query('begin');
      await c.query('select pg_advisory_xact_lock(14)');
      k = (await c.query('select * from kenaikan_kelas where id=$1', [id])).rows[0];
      if (!k) throw err(404, 'Proses tidak ditemukan');
      if (k.dibatalkan) throw err(409, 'Proses ini sudah dibatalkan');
      const akhir = (await c.query('select max(id) m from kenaikan_kelas where dibatalkan is null')).rows[0].m;
      if (akhir !== id) throw err(409, 'Hanya proses terakhir yang dapat dibatalkan');
      // hanya data yang belum diubah sesudah proses yang dikembalikan; sisanya dibiarkan dan dilaporkan
      const nk = await c.query(`update siswa s set kelas=i.kelas_lama, tahun_ajaran=i.ta_lama, diubah=now() from kenaikan_kelas_item i
        where i.kenaikan_id=$1 and i.aksi='naik' and s.id=i.siswa_id and s.kelas is not distinct from i.kelas_baru and s.tahun_ajaran=$2 and s.status='aktif'`, [id, k.ta_ke]);
      const lk = await c.query(`update siswa s set status='aktif', tgl_status=i.tgl_status_lama, diubah=now() from kenaikan_kelas_item i
        where i.kenaikan_id=$1 and i.aksi='lulus' and s.id=i.siswa_id and s.status='lulus'`, [id]);
      const sb = await c.query(`delete from siswa where status='aktif' and tahun_ajaran=$2 and id in (select siswa_baru_id from kenaikan_kelas_item where kenaikan_id=$1 and siswa_baru_id is not null)`, [id, k.ta_ke]);
      const lu = await c.query(`delete from lulusan where status='lulus' and blanko_id is null and id in (select lulusan_id from kenaikan_kelas_item where kenaikan_id=$1 and lulusan_id is not null) returning id,nama,nisn,jenjang`, [id]);
      await catat(c, lu.rows.map(x => ({ id: x.id, aksi: 'hapus', nama: x.nama, nisn: x.nisn, jenjang: x.jenjang, detail: { dari: 'pembatalan kenaikan kelas ' + k.ta_ke }, oleh: u.oleh })));
      await c.query('update kenaikan_kelas set dibatalkan=now(), dibatalkan_oleh=$2 where id=$1', [id, u.oleh]);
      await c.query('commit');
      hasil = { ok: 1, naik_kembali: nk.rowCount, naik_dilewati: k.naik - nk.rowCount, lulus_kembali: lk.rowCount, lulus_dilewati: k.lulus - lk.rowCount,
        lanjut_dihapus: sb.rowCount, lulusan_dihapus: lu.rowCount };
    } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
    await audit(null, [{ tabel: 'siswa', id: null, aksi: 'batal-kenaikan', nama: `Pembatalan kenaikan kelas ke ${k.ta_ke}`, detail: { ...hasil, tahun_ajaran: k.ta_ke, massal: true }, oleh: u.oleh }]);
    return res.json(hasil);
  }
  throw err(400, 'Aksi tidak dikenal');
}
