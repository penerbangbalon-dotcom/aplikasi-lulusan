// SPMB (v5.3): data pendaftar 2026/2027, pencarian nama, generate formulir pendaftaran Paket A/B/C, upload Excel, cek data, rekap.
// Memakai fungsi bawaan index.html dan kesiswaan.js: $, E, api, can, ini, tab, lgu, doc, jpg, kop2, jd, ttd, pmenu, terap, kd, kTg, kCsv, kHari, ksBacaExcel, ksBacaCsv, kTbl.
// Pembuat formulir ada di spmb-form.js (window.SMFORM).
const SM = { all: [], rows: [], tahun: [], th: '', jen: '', sel: new Set(), m: new Map() };
let smT, SMG = { items: [], i: 0 }, SMI = null;
const SMB = { skl: 'SKL', ijazah: 'Ijazah terakhir', kk: 'KK', ktp: 'KTP', akta: 'Akta lahir', surat_pindah: 'Surat pindah', rapor: 'Rapor pindahan', foto: 'Foto', dapodik: 'Input Dapodik' };
const SMJ = { baru: 'Baru', pindahan: 'Pindahan', do: 'DO / putus sekolah' };
const SM_KELAS = ['I (Satu)', 'II (Dua)', 'III (Tiga)', 'IV (Empat)', 'V (Lima)', 'VI (Enam)', 'VII (Tujuh)', 'VIII (Delapan)', 'IX (Sembilan)', 'X (Sepuluh)', 'XI (Sebelas)', 'XII (Dua Belas)'];
const SMF_CSS = '@page Section1{size:595.3pt 841.9pt;margin:24pt 28pt}@page{size:A4 portrait;margin:8mm 10mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0}';
const smBerkasN = r => Object.keys(SMB).filter(k => (r.berkas || {})[k]).length;

// bagian isian formulir ubah data: [kunci, label, tipe ("sel:a,b" atau "a|label"), 'f' = selebar dua kolom]
const SMS = [
  ['Identitas peserta didik', [['nama', 'Nama lengkap', 'text', 'f'], ['jk', 'Jenis kelamin', 'sel:,L|Laki-laki,P|Perempuan'], ['nisn', 'NISN'], ['nik', 'NIK'], ['no_kk', 'No. KK'], ['nis', 'NIS / NIPD'], ['tempat_lahir', 'Tempat lahir'], ['tgl_lahir', 'Tanggal lahir', 'date'], ['anak_ke', 'Anak ke', 'number'], ['bb', 'Berat badan (kg)', 'number'], ['tb', 'Tinggi badan (cm)', 'number']]],
  ['Pendaftaran', [['tahun_ajaran', 'Tahun ajaran'], ['no_urut', 'No. urut / No. pendaftaran', 'number'], ['tgl_daftar', 'Tanggal daftar', 'date'], ['jenjang', 'Jenjang', 'sel:,Paket A,Paket B,Paket C'], ['kelas', 'Kelas', 'sel:,' + SM_KELAS.join(',')], ['jenis', 'Status daftar', 'sel:baru|Baru,pindahan|Pindahan,do|DO / putus sekolah'], ['pindahan_dari', 'Pindahan / DO dari'], ['asal_sekolah', 'Asal sekolah'], ['tahun_lulus', 'Tahun lulus', 'number'], ['no_ijazah_asal', 'No. seri ijazah asal'], ['program', 'Program', 'sel:,Reguler,Non reguler'], ['kip', 'Penerima KIP', 'sel:,Ya,Tidak'], ['referensi', 'Referensi'], ['tatap_muka', 'Belajar tatap muka', 'chk'], ['daring', 'Belajar daring', 'chk'], ['catatan', 'Catatan', 'text', 'f']]],
  ['Alamat dan kontak', [['alamat', 'Alamat lengkap (satu baris)', 'text', 'f'], ['hp_siswa', 'No. HP peserta didik'], ['hp_ortu', 'No. HP orang tua / wali']]],
  ['Orang tua', [['ayah', 'Nama ayah'], ['pekerjaan_ayah', 'Pekerjaan ayah'], ['ibu', 'Nama ibu'], ['pekerjaan_ibu', 'Pekerjaan ibu']]],
];
const SMT = [['agama', 'Agama', 'sel:,Islam,Kristen Protestan,Katolik,Hindu,Budha'], ['kebutuhan_khusus', 'Kebutuhan khusus'], ['rt', 'RT'], ['rw', 'RW'], ['dusun', 'Dusun'], ['kelurahan', 'Kelurahan / Desa'], ['kecamatan', 'Kecamatan'], ['kode_pos', 'Kode pos'],
  ['jenis_tinggal', 'Jenis tinggal', 'sel:,Bersama Orangtua,Bersama Wali'], ['alat_transportasi', 'Alat transportasi'], ['email', 'E-mail aktif'], ['no_peserta_ujian', 'No. peserta ujian'], ['no_kip', 'No. KIP'], ['jarak', 'Jarak rumah ke sekolah', 'sel:,Kurang dari 1 Kilometer,Lebih dari 1 Kilometer'], ['waktu_tempuh', 'Waktu tempuh ke sekolah'], ['jml_saudara', 'Jumlah saudara kandung'],
  ['ayah_tahun_lahir', 'Tahun lahir ayah'], ['ayah_pendidikan', 'Pendidikan ayah', 'sel:,Tidak Sekolah,TK,SD,SMP,SMA,D1,D2,D3,S1'], ['ayah_penghasilan', 'Penghasilan ayah'], ['ayah_kebutuhan', 'Kebutuhan khusus ayah'],
  ['ibu_tahun_lahir', 'Tahun lahir ibu'], ['ibu_pendidikan', 'Pendidikan ibu', 'sel:,Tidak Sekolah,TK,SD,SMP,SMA,D1,D2,D3,S1'], ['ibu_penghasilan', 'Penghasilan ibu'], ['ibu_kebutuhan', 'Kebutuhan khusus ibu']];

// ================= kerangka halaman (dibuat sekali) =================
document.addEventListener('DOMContentLoaded', () => {
  document.head.insertAdjacentHTML('beforeend', `<style>
.smg{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:8px}.smt{background:#f3f5fb;border-radius:12px;padding:10px 12px;border:0;text-align:left;color:var(--ink)}.smt b{display:block;font-size:20px;line-height:1.2}.smt small{color:var(--mut);font-size:12px}
.smt.k{cursor:pointer}.smt.k:hover{background:#e7ecfa}.fr.w{flex-wrap:wrap}.fr.w>*{flex:1 1 150px}.smck{display:flex;gap:8px;align-items:center;margin:8px 2px 0;font-size:13px;color:var(--mut)}.smck input{width:auto;margin:0}
.smc{display:flex;align-items:flex-start;padding-top:12px}.smc input{width:18px;height:18px;margin:0}.smbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;background:#e8efff;border-radius:12px;padding:8px 12px;margin:10px 0 0;font-size:14px}.smbar button{border-radius:99px;padding:5px 12px;font-size:13px}.smbar button.p{background:#2563eb;border-color:#2563eb;color:#fff}
#sm-d{max-width:780px;max-height:92vh;overflow:auto}#sm-d h4{margin:14px 0 8px;font-size:14px;color:#1e40af}#sm-d .chk{display:flex;gap:8px;align-items:center;color:var(--ink);font-size:14px}#sm-d .chk input{width:auto;margin:0}#sm-d details{margin-top:12px;border:1px solid var(--line);border-radius:10px;padding:8px 12px}#sm-d summary{cursor:pointer;font-weight:600;color:#1e40af}
#sm-pv{max-width:900px;width:96%;max-height:94vh;padding:12px;background:#e5e9f2}.smpvh{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;position:sticky;top:0;z-index:3;background:#e5e9f2;padding-bottom:6px}.smpvh b{flex:1 1 180px;text-align:center;font-size:14px}.smpvh button{border-radius:10px;padding:7px 12px;font-size:13px}.smpvh button.p{background:#2563eb;border-color:#2563eb;color:#fff}
#sm-pvw{overflow:auto;max-height:76vh}.smpage{width:794px;background:#fff;padding:30px 36px;box-sizing:border-box;box-shadow:0 2px 14px rgba(0,0,0,.18);margin:0 auto}
</style>`);
  $('#t9').innerHTML = `<div class="mc up srch"><div class="dc" id="sm-onl" style="margin:0 0 12px"></div><div class="dc" id="sm-ring" style="margin:0 0 12px"></div>
<div class="sbx"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="sm-q" type="search" placeholder="Cari nama peserta didik..." autocomplete="off" oninput="smTunda()" onkeydown="if(event.key=='Enter')smTampil()"></div>
<label class="smck"><input type="checkbox" id="sm-lebih" onchange="smTampil()"> Cari juga di NISN, NIK, asal sekolah, nama orang tua, alamat, dan no. HP</label>
<div class="chips" id="sm-jc"><button class="on" onclick="smJen('',this)">Semua</button><button onclick="smJen('Paket A',this)">Paket A</button><button onclick="smJen('Paket B',this)">Paket B</button><button onclick="smJen('Paket C',this)">Paket C</button></div>
<div class="fr w"><select id="sm-th" onchange="smTahun(this.value)"></select><select id="sm-kl" onchange="smTampil()"></select>
<select id="sm-js" onchange="smTampil()"><option value="">Semua status daftar</option><option value="baru">Baru</option><option value="pindahan">Pindahan</option><option value="do">DO / putus sekolah</option></select>
<select id="sm-sd" onchange="smTampil()"><option value="">Pendaftaran online: semua</option><option value="baru">Online: baru masuk</option><option value="diverifikasi">Online: diverifikasi</option><option value="diterima">Online: diterima</option><option value="ditolak">Online: ditolak</option></select>
<select id="sm-pg" onchange="smTampil()"><option value="">Semua program</option><option value="Reguler">Reguler</option><option value="Non reguler">Non reguler</option></select>
<select id="sm-kp" onchange="smTampil()"><option value="">KIP: semua</option><option value="Ya">Penerima KIP</option><option value="Tidak">Bukan penerima KIP</option></select>
<select id="sm-bk" onchange="smTampil()"><option value="">Berkas: semua</option>${Object.entries(SMB).map(([k, l]) => `<option value="${k}">Belum ada ${l}</option>`).join('')}</select>
<select id="sm-ms" onchange="smTampil()"><option value="">Data: semua</option><option value="any">Ada yang perlu dicek</option><option value="nisn">NISN bermasalah</option><option value="nik">NIK bermasalah</option><option value="kk">No. KK bermasalah</option><option value="hp">No. HP kosong</option><option value="tgl_lahir">Tanggal lahir kosong</option><option value="tgl_daftar">Tanggal daftar kosong</option><option value="alamat">Alamat kosong</option><option value="asal">Asal sekolah kosong</option><option value="kelas">Kelas kosong</option></select></div>
<div class="fr w"><button onclick="smReset()">Reset filter</button>
<div class="pm"><button class="pb p" onclick="pmenu(event)">${PR} Generate formulir &#9662;</button><div class="pml" hidden><button onclick="smGenPilih()">Yang dicentang</button><button onclick="smGenTampil()">Semua yang tampil</button><button onclick="smGenKosong('Paket A')">Formulir kosong Paket A</button><button onclick="smGenKosong('Paket B')">Formulir kosong Paket B</button><button onclick="smGenKosong('Paket C')">Formulir kosong Paket C</button></div></div>
<button data-iz="ppdb.kelola" onclick="smForm()">+ Tambah pendaftar</button><button data-iz="ppdb.kelola" onclick="$('#sm-f').click()">Upload Excel/CSV</button><button onclick="smEkspor()">Ekspor CSV</button>
<div class="pm"><button class="pb" onclick="pmenu(event)">Cetak daftar &#9662;</button><div class="pml" hidden><button onclick="smDaftar('pdf')">Cetak PDF</button><button onclick="smDaftar('word')">Unduh Word</button></div></div>
<button onclick="smRekap()">Rekap</button><button onclick="smCek()">Cek data</button></div>
<input id="sm-f" type="file" accept=".xlsx,.csv" hidden onchange="smImpor(this)">
<div class="smbar" id="sm-bar" hidden></div><div class="cnt" id="sm-cnt" style="margin:10px 4px"></div><div id="sm-rows"></div></div>`;
  document.body.insertAdjacentHTML('beforeend', `
<dialog id="sm-d"><form method="dialog" onsubmit="smSimpan(event);return false"><h3 id="sm-dt" style="margin:0 0 4px;font-size:16px">Data pendaftar</h3><div id="sm-fb"></div>
<div class="bar" style="margin:14px 0 0;justify-content:end"><button type="button" class="adm" id="sm-hp" onclick="smHapus()">Hapus</button><button type="button" onclick="this.closest('dialog').close()">Batal</button><button class="p">Simpan</button></div></form></dialog>
<dialog id="sm-pv"><div class="smpvh"><button onclick="smNav(-1)">&#8249; Sebelumnya</button><b id="sm-pvn"></b><button onclick="smNav(1)">Berikutnya &#8250;</button></div>
<div class="smpvh"><button class="p" onclick="smCetak('pdf')" id="sm-b1">Cetak PDF</button><button onclick="smCetak('jpg')">Simpan JPG (halaman ini)</button><button onclick="smCetak('word')">Unduh Word</button><span style="flex:1"></span><button data-iz="ppdb.kelola" id="sm-bu" onclick="smUbahPv()">Lengkapi data</button><button onclick="$('#sm-pv').close()">Tutup</button></div>
<div id="sm-pvw"><div id="sm-pvb"></div></div></dialog>
<dialog id="sm-di" style="max-width:980px"><h3 style="margin:0 0 2px;font-size:16px">Pratinjau upload data pendaftar SPMB</h3><div id="sm-if" style="font-size:13px;color:var(--mut);margin-bottom:10px"></div>
<div style="display:flex;gap:18px;flex-wrap:wrap;margin-bottom:8px;font-size:14px;align-items:center"><label style="display:flex;gap:6px;align-items:center;color:var(--ink);font-size:14px">Tahun ajaran<input id="sm-ita" style="width:110px;margin:0" value="2026/2027" onchange="smPrat()"></label>
<label style="display:flex;gap:6px;align-items:center;color:var(--ink);font-size:14px"><input type="radio" name="sm-m" value="lewati" checked style="width:auto;margin:0" onchange="smMode(this.value)">Lewati data yang sudah ada</label>
<label style="display:flex;gap:6px;align-items:center;color:var(--ink);font-size:14px"><input type="radio" name="sm-m" value="perbarui" style="width:auto;margin:0" onchange="smMode(this.value)">Perbarui data yang sudah ada (hanya kolom yang terisi)</label></div>
<div class="tg" id="sm-is" style="margin-bottom:8px"></div><div style="max-height:44vh;overflow:auto;border:1px solid var(--line);border-radius:6px"><table id="sm-it" style="width:100%;border-collapse:collapse"></table></div>
<div class="bar" style="margin:14px 0 0;justify-content:end"><button type="button" onclick="$('#sm-di').close()">Batal</button><button type="button" class="p" id="sm-iok" onclick="smImporSimpan()" disabled>Simpan</button></div></dialog>
<dialog id="sm-ck" style="max-width:640px"><h3 style="margin:0 0 4px;font-size:16px">Cek kualitas data</h3><p class="mut" style="margin:0 0 10px;font-size:13px">Data yang kosong atau janggal bisa membuat formulir tidak lengkap. Klik Tampilkan untuk melihat dan memperbaikinya.</p><div id="sm-ckb"></div><div class="bar" style="margin:14px 0 0;justify-content:end"><button type="button" onclick="$('#sm-ck').close()">Tutup</button></div></dialog>
<dialog id="sm-rk" style="max-width:900px"><div class="bar" style="justify-content:space-between;margin:0 0 8px"><h3 style="margin:0;font-size:16px">Rekap SPMB</h3><div class="pm"><button class="pb" onclick="pmenu(event)">${PR} Cetak &#9662;</button><div class="pml" hidden><button onclick="smRekapOut('pdf')">Cetak PDF</button><button onclick="smRekapOut('jpg')">Simpan JPG</button><button onclick="smRekapOut('word')">Unduh Word</button></div></div></div>
<div id="sm-rkb" style="overflow:auto;font-family:'Times New Roman',serif;color:#000"></div><div class="bar" style="margin:14px 0 0;justify-content:end"><button type="button" onclick="$('#sm-rk').close()">Tutup</button></div></dialog>`);
  terap();
});

// ================= data, filter, dan pencarian =================
async function smMuat() {
  smOnline();
  const d = await api('spmb'); SM.all = d.rows || []; SM.tahun = d.tahun || [];
  if (!SM.th || (SM.tahun.length && !SM.tahun.includes(SM.th))) SM.th = SM.tahun[0] || '2026/2027';
  smData();
}
function smData() {
  SM.rows = SM.all.filter(r => r.tahun_ajaran == SM.th);
  const ada = new Set(SM.rows.map(r => r.id)); SM.sel = new Set([...SM.sel].filter(id => ada.has(id)));
  smHitung();
  const th = [...new Set([...SM.tahun, SM.th])]; $('#sm-th').innerHTML = th.map(x => `<option ${x == SM.th ? 'selected' : ''}>${E(x)}</option>`).join('');
  const kl = [...new Set(SM.rows.map(r => r.kelas).filter(Boolean))].sort((a, b) => SM_KELAS.indexOf(a) - SM_KELAS.indexOf(b)), kv = $('#sm-kl').value;
  $('#sm-kl').innerHTML = '<option value="">Semua kelas</option>' + kl.map(x => `<option ${x == kv ? 'selected' : ''}>${E(x)}</option>`).join('');
  smRing(); smTampil(); terap();
}
function smTahun(v) { SM.th = v; SM.sel.clear(); smData(); }
function smTunda() { clearTimeout(smT); smT = setTimeout(smTampil, 160); }
function smJen(v, el) { SM.jen = v; document.querySelectorAll('#sm-jc button').forEach(x => x.classList.toggle('on', x == el)); smTampil(); }
function smReset() { SM.jen = ''; document.querySelectorAll('#sm-jc button').forEach((x, i) => x.classList.toggle('on', i == 0)); $('#sm-q').value = ''; $('#sm-lebih').checked = false; ['#sm-kl', '#sm-js', '#sm-sd', '#sm-pg', '#sm-kp', '#sm-bk', '#sm-ms'].forEach(s => $(s).value = ''); smTampil(); }

// daftar masalah data per pendaftar: [{k: kategori, t: teks}]
function smHitung() {
  const nik = {}; SM.rows.forEach(r => { if (r.nik) (nik[r.nik] = nik[r.nik] || []).push(r.nama); });
  SM.m = new Map(SM.rows.map(r => {
    const m = [], p = (k, t) => m.push({ k, t });
    if (!r.nisn) p('nisn', 'NISN kosong'); else if (!/^\d{10}$/.test(r.nisn)) p('nisn', 'NISN bukan 10 digit angka');
    if (!r.nik) p('nik', 'NIK kosong'); else if (!/^\d{16}$/.test(r.nik)) p('nik', 'NIK bukan 16 digit angka'); else if (nik[r.nik].length > 1) p('nik', 'NIK sama dengan ' + nik[r.nik].filter(x => x != r.nama).join(', '));
    if (r.no_kk && !/^\d{16}$/.test(r.no_kk)) p('kk', 'No. KK bukan 16 digit angka');
    if (!r.hp_siswa && !r.hp_ortu) p('hp', 'No. HP kosong');
    if (!r.tgl_lahir) p('tgl_lahir', 'Tanggal lahir kosong'); if (!r.tgl_daftar) p('tgl_daftar', 'Tanggal daftar kosong');
    if (!r.alamat) p('alamat', 'Alamat kosong'); if (!r.asal_sekolah) p('asal', 'Asal sekolah kosong'); if (!r.kelas) p('kelas', 'Kelas kosong');
    return [r.id, m];
  }));
}
const smMasalah = r => SM.m.get(r.id) || [];
function smF() {
  const q = $('#sm-q').value.trim().toLowerCase().split(/\s+/).filter(Boolean), luas = $('#sm-lebih').checked;
  const kl = $('#sm-kl').value, sd = $('#sm-sd').value, js = $('#sm-js').value, pg = $('#sm-pg').value, kp = $('#sm-kp').value, bk = $('#sm-bk').value, ms = $('#sm-ms').value;
  return SM.rows.filter(r => {
    if (SM.jen && r.jenjang != SM.jen) return false;
    if (sd && r.status_daftar != sd) return false; if (kl && r.kelas != kl) return false; if (js && r.jenis != js) return false; if (pg && r.program != pg) return false; if (kp && r.kip != kp) return false;
    if (bk && (r.berkas || {})[bk]) return false;
    if (ms) { const m = smMasalah(r); if (ms == 'any' ? !m.length : !m.some(x => x.k == ms)) return false; }
    if (q.length) { const h = (r.nama + (luas ? ' ' + [r.no_daftar, r.nisn, r.nik, r.no_kk, r.asal_sekolah, r.ayah, r.ibu, r.alamat, r.hp_siswa, r.hp_ortu].join(' ') : '')).toLowerCase(); if (!q.every(k => h.includes(k))) return false; }
    return true;
  });
}
function smRing() {
  const R = SM.rows, n = R.length, j = x => R.filter(r => r.jenjang == x), lp = a => `${a.filter(r => r.jk == 'L').length} L · ${a.filter(r => r.jk == 'P').length} P`;
  const bad = R.filter(r => smMasalah(r).length).length, bk = n ? Math.round(R.reduce((s, r) => s + smBerkasN(r), 0) / (n * 9) * 100) : 0;
  const t = (a, b, c, k) => `<${k ? 'button' : 'div'} class="smt ${k ? 'k' : ''}" ${k ? `onclick="${k}"` : ''}><b>${a}</b><small>${b}</small>${c ? `<small style="display:block">${c}</small>` : ''}</${k ? 'button' : 'div'}>`;
  $('#sm-ring').innerHTML = `<div class="dh"><h3>SPMB ${E(SM.th)}</h3><small class="mut">${n} pendaftar</small></div><div class="smg">`
    + t(n, 'Total pendaftar', lp(R)) + ['A', 'B', 'C'].map(x => t(j('Paket ' + x).length, 'Paket ' + x, lp(j('Paket ' + x)), `smJen('Paket ${x}',document.querySelectorAll('#sm-jc button')[${'ABC'.indexOf(x) + 1}])`)).join('')
    + t(R.filter(r => r.jenis != 'baru').length, 'Pindahan / DO', `${R.filter(r => r.jenis == 'baru').length} siswa baru`) + t(R.filter(r => r.kip == 'Ya').length, 'Penerima KIP', '')
    + t(bk + '%', 'Berkas terkumpul', 'rata-rata dari 9 jenis berkas') + t(R.filter(r => r.status_daftar == 'baru').length, 'Online: perlu verifikasi', 'klik untuk lihat', "$('#sm-sd').value='baru';smTampil()") + t(bad, 'Perlu dicek', 'klik untuk rinci', 'smCek()') + '</div>';
}

// ================= daftar kartu =================
const smPilih = (id, on) => { on ? SM.sel.add(id) : SM.sel.delete(id); smBar(); };
function smPilihSemua(on) { smF().forEach(r => on ? SM.sel.add(r.id) : SM.sel.delete(r.id)); smTampil(); }
function smBar() {
  const n = SM.sel.size, b = $('#sm-bar'); b.hidden = false;
  b.innerHTML = `<b>${n ? n + ' dicentang' : 'Pilih beberapa peserta didik'}</b><button onclick="smPilihSemua(true)">Centang semua yang tampil</button>${n ? `<button onclick="SM.sel.clear();smTampil()">Batal centang</button><button class="p" onclick="smGenPilih()">Generate formulir (${n})</button><button class="p" data-iz="ppdb.kelola" onclick="smJadikan([...SM.sel])">Jadikan siswa aktif (${n})</button>` : ''}`;
  terap();
}
function smTampil() {
  clearTimeout(smT); const L = smF(), maks = 300;
  $('#sm-cnt').textContent = L.length + ' dari ' + SM.rows.length + ' pendaftar' + (L.length > maks ? ` (menampilkan ${maks} pertama, persempit dengan pencarian atau filter)` : '');
  const kel = can('ppdb.kelola');
  $('#sm-rows').innerHTML = L.slice(0, maks).map(r => {
    const m = smMasalah(r), nb = smBerkasN(r), kurang = Object.keys(SMB).filter(k => !(r.berkas || {})[k]).map(k => SMB[k]).join(', ');
    return `<div class="lc"><label class="smc"><input type="checkbox" ${SM.sel.has(r.id) ? 'checked' : ''} onchange="smPilih(${r.id},this.checked)" aria-label="Pilih ${E(r.nama)}"></label><div class="lav j${E((r.jenjang || '').slice(-1))}">${E(ini(r.nama))}</div><div class="lb"><b>${E(r.nama)}</b>
<small>No. ${r.no_urut ? String(r.no_urut).padStart(3, '0') : '-'}${r.no_daftar ? ' (' + E(r.no_daftar) + ')' : ''} · Daftar ${kTg(r.tgl_daftar) || '-'} · NISN ${E(r.nisn) || '-'}</small>
<div class="tg"><span class="tag j${E((r.jenjang || '').slice(-1))}">${E(r.jenjang)}</span><span class="tag">${r.kelas ? 'Kelas ' + E(r.kelas) : 'Kelas -'}</span><span class="tag ${r.jenis == 'baru' ? 's-diambil' : 's-tercetak'}">${SMJ[r.jenis] || ''}</span>${r.kip == 'Ya' ? '<span class="tag s-lulus">KIP</span>' : ''}${r.program == 'Non reguler' ? '<span class="tag">Non reguler</span>' : ''}${r.sumber == 'publik' ? '<span class="tag">Daftar online</span>' : ''}${r.status_daftar ? `<span class="tag ${kStat[r.status_daftar] || ''}">${E(r.status_daftar)}</span>` : ''}${r.siswa_id ? '<span class="tag s-diambil">Sudah jadi siswa</span>' : ''}
<span class="tag ${nb == 9 ? 's-diambil' : nb >= 5 ? 's-tercetak' : 's-duplikat'}" title="${nb == 9 ? 'Berkas lengkap' : 'Belum ada: ' + E(kurang)}">Berkas ${nb}/9</span>${m.length ? `<span class="tag s-duplikat" title="${E(m.map(x => x.t).join('; '))}">⚠ ${m.length} data dicek</span>` : ''}</div>
<small>${E([r.tempat_lahir, kTg(r.tgl_lahir)].filter(Boolean).join(', ')) || '-'} · ${r.jk == 'L' ? 'Laki-laki' : r.jk == 'P' ? 'Perempuan' : '-'}${r.hp_siswa || r.hp_ortu ? ' · HP ' + E(r.hp_siswa || r.hp_ortu) : ''}${r.asal_sekolah ? ' · dari ' + E(r.asal_sekolah) : ''}</small>
<div class="ac"><button class="p" onclick="smGen([${r.id}])">Generate formulir</button>${kel ? `<button onclick="smForm(${r.id})">Ubah / lengkapi data</button>` : ''}${kel && r.status_daftar == 'baru' ? `<button onclick="smStatus(${r.id},'diverifikasi')">Tandai diverifikasi</button>` : ''}${kel && !r.siswa_id && r.status_daftar && r.status_daftar != 'ditolak' ? `<button onclick="smStatus(${r.id},'ditolak')">Tolak</button>` : ''}${kel && r.status_daftar == 'ditolak' && !r.siswa_id ? `<button onclick="smStatus(${r.id},'baru')">Buka lagi</button>` : ''}${kel && !r.siswa_id && r.status_daftar != 'ditolak' ? `<button ${r.status_daftar ? 'class="p"' : ''} onclick="smJadikan([${r.id}])">${r.status_daftar ? 'Terima (jadikan siswa aktif)' : 'Jadikan siswa aktif'}</button>` : ''}</div></div></div>`;
  }).join('') || `<div class="kosong">${SM.rows.length ? 'Tidak ada pendaftar yang cocok dengan pencarian atau filter.' : 'Belum ada data SPMB untuk tahun ajaran ini. Jalankan impor-spmb-2627.sql di database, atau pakai tombol Upload Excel/CSV.'}</div>`;
  smBar();
}

// ================= ubah / tambah data =================
function smKolom([k, l, t, w], r, ph) {
  const v = r[k] != null ? r[k] : '';
  if (t == 'chk') return `<label class="chk"><input type="checkbox" name="${k}" ${r[k] ? 'checked' : ''}> ${l}</label>`;
  if (t && t.startsWith('sel:')) return `<label>${l}<select name="${k}">${t.slice(4).split(',').map(o => { const [a, b] = o.split('|'); return `<option value="${E(a)}" ${a == v ? 'selected' : ''}>${E(b || a)}</option>`; }).join('')}</select></label>`;
  return `<label style="${w == 'f' ? 'grid-column:1/3' : ''}">${l}<input name="${k}" type="${t || 'text'}" value="${E(String(v).slice(0, 200))}" ${ph && ph[k] ? `placeholder="otomatis: ${E(ph[k])}"` : ''} ${k == 'nama' ? 'required' : ''} ${k == 'alamat' ? 'oninput="smPh()"' : ''}></label>`;
}
function smPh() {
  const a = SMFORM.pecahAlamat($('#sm-fb [name=alamat]').value);
  Object.entries({ rt: a.rt, rw: a.rw, dusun: a.dusun, kelurahan: a.kelurahan, kecamatan: a.kecamatan }).forEach(([k, v]) => { const e = $('#sm-fb [name=t_' + k + ']'); if (e) e.placeholder = v ? 'otomatis: ' + v : ''; });
}
function smForm(id) {
  const r = id == null ? { tahun_ajaran: SM.th, jenis: 'baru', jenjang: SM.jen || '', no_urut: Math.max(0, ...SM.rows.map(x => x.no_urut || 0)) + 1, tgl_daftar: kHari(), berkas: {}, tambahan: {} } : SM.rows.find(x => x.id == id);
  if (!r) return; const ph = {};
  $('#sm-dt').textContent = id == null ? 'Tambah pendaftar SPMB' : 'Ubah / lengkapi data pendaftar';
  $('#sm-fb').innerHTML = SMS.map(([h, L]) => `<h4>${h}</h4><div class="g">${L.map(c => smKolom(c, r, ph)).join('')}</div>`).join('')
    + `<h4>Kelengkapan berkas</h4><div class="g">${Object.entries(SMB).map(([k, l]) => `<label class="chk"><input type="checkbox" name="b_${k}" ${(r.berkas || {})[k] ? 'checked' : ''}> ${l}</label>`).join('')}</div>`
    + `<details ${Object.keys(r.tambahan || {}).length ? 'open' : ''}><summary>Isian khusus formulir (agama, RT/RW, orang tua, dll.)</summary><p class="mut" style="font-size:12.5px;margin:8px 0">Kosongkan jika tidak ada. RT, RW, dusun, kelurahan, dan kecamatan terisi otomatis dari alamat; isi di sini hanya bila hasil otomatis keliru.</p>
<div class="g">${SMT.map(([k, l, t]) => smKolom(['t_' + k, l, t], { ['t_' + k]: (r.tambahan || {})[k] }, null)).join('')}</div></details><input type="hidden" name="id" value="${r.id || ''}">`;
  $('#sm-hp').hidden = !r.id || !can('ppdb.kelola'); $('#sm-d').showModal(); smPh();
}
async function smSimpan(e) {
  const f = e.target, o = Object.fromEntries(new FormData(f));
  Object.keys(SMB).forEach(k => o['b_' + k] = f.elements['b_' + k].checked ? 'true' : 'false'); o.tatap_muka = f.elements.tatap_muka.checked ? 'true' : 'false'; o.daring = f.elements.daring.checked ? 'true' : 'false';
  await api('spmb', o); $('#sm-d').close(); await smMuat();
  if ($('#sm-pv').open) { SMG.items = SMG.items.map(it => it.id ? SM.rows.find(r => r.id == it.id) || it : it); smPv(); }
}
async function smHapus() { const id = $('#sm-fb [name=id]').value; if (!id || !confirm('Hapus data pendaftar ini dari SPMB? (Data di Data Siswa tidak ikut terhapus.)')) return; await api('spmb?id=' + id, null, 'DELETE'); $('#sm-d').close(); SM.sel.delete(+id); await smMuat(); }
async function smJadikan(ids) {
  if (!ids.length) return;
  if (!confirm(`Jadikan ${ids.length} pendaftar sebagai siswa aktif di Data Siswa?\n\nData disalin (nama, NISN, NIK, tempat/tanggal lahir, orang tua, alamat, HP, jenjang, kelas, asal sekolah). Yang sudah pernah dijadikan siswa dilewati.`)) return;
  const d = await api('spmb', { aksi: 'jadikan_siswa', ids });
  alert(`${d.dibuat} siswa baru ditambahkan ke Data Siswa.` + (d.dilewati.length ? '\n\nDilewati:\n' + d.dilewati.slice(0, 15).map(x => '- ' + x.nama + ': ' + x.alasan).join('\n') + (d.dilewati.length > 15 ? '\n... dan ' + (d.dilewati.length - 15) + ' lainnya' : '') : ''));
  SM.sel.clear(); await smMuat();
}

// ================= generate formulir: pratinjau, cetak PDF, JPG, Word =================
function smGen(ids) {
  const set = new Set(ids), items = SM.rows.filter(r => set.has(r.id));
  if (!items.length) return alert('Belum ada peserta didik yang dipilih. Centang dulu di daftar, atau pakai tombol Generate formulir pada kartu siswa.');
  SMG = { items, i: 0 }; smPv(); if (!$('#sm-pv').open) $('#sm-pv').showModal(); smZoom();
}
const smGenPilih = () => smGen([...SM.sel]);
function smGenTampil() { const L = smF(); if (L.length > 80 && !confirm(`Membuat ${L.length} formulir sekaligus. Lanjutkan?`)) return; smGen(L.map(r => r.id)); }
function smGenKosong(j) { SMG = { items: [{ jenjang: j, kosong: true }], i: 0 }; smPv(); $('#sm-pv').showModal(); smZoom(); }
function smNav(d) { SMG.i = Math.max(0, Math.min(SMG.items.length - 1, SMG.i + d)); smPv(); $('#sm-pvw').scrollTop = 0; }
function smPv() {
  const r = SMG.items[SMG.i], n = SMG.items.length;
  $('#sm-pvb').innerHTML = `<div class="smpage">${SMFORM.smFormulir(r, { logo: lgu(), akhir: true })}</div>`;
  $('#sm-pvn').textContent = r.kosong ? 'Formulir kosong ' + r.jenjang : `${SMG.i + 1} / ${n} — ${r.nama}`;
  $('#sm-b1').textContent = n > 1 ? `Cetak PDF (${n} formulir)` : 'Cetak PDF'; $('#sm-bu').hidden = !!r.kosong || !can('ppdb.kelola'); smZoom();
}
function smZoom() { const w = $('#sm-pvw').clientWidth; if (w) $('#sm-pvb').style.zoom = Math.min(1, (w - 12) / 794); }
addEventListener('resize', () => { if ($('#sm-pv') && $('#sm-pv').open) smZoom(); });
function smUbahPv() { const r = SMG.items[SMG.i]; if (r && r.id) smForm(r.id); }
function smCetak(fmt) {
  const it = SMG.items; if (!it.length) return; const logo = lgu();
  if (fmt == 'jpg') { const r = it[SMG.i]; return jpg(doc(SMFORM.smFormulir(r, { logo, akhir: true }), 'portrait', SMF_CSS + 'body{padding:22px 28px;background:#fff}'), 794, 'Formulir - ' + (r.nama || r.jenjang)); }
  const inner = it.map((r, i) => SMFORM.smFormulir(r, { logo, akhir: i == it.length - 1 })).join(''), nama = it.length == 1 ? 'Formulir - ' + (it[0].nama || 'kosong ' + it[0].jenjang) : `Formulir pendaftaran (${it.length} siswa)`;
  smKeluar(fmt, inner, nama);
}
function smKeluar(fmt, inner, nama, o, extra) {
  o = o || 'portrait'; extra = extra == null ? SMF_CSS : extra;
  if (fmt == 'word') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff', doc(inner, o, extra)], { type: 'application/msword' })); a.download = nama.replace(/[\\/:*?"<>|]/g, '') + '.doc'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return; }
  const w = open('', '_blank'); if (!w) return alert('Peramban memblokir jendela baru. Izinkan pop-up untuk situs ini, lalu coba lagi.');
  w.document.write(doc(inner, o, extra)); w.document.close();
  Promise.all([...(w.document.images || [])].map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 4000); }))).then(() => setTimeout(() => { w.focus(); w.print(); }, 250));
}

// ================= upload Excel / CSV =================
async function smBacaExcel(f) {
  await kMuatExcel(); const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(await f.arrayBuffer()); } catch (e) { throw new Error('Berkas Excel tidak bisa dibaca. Pastikan formatnya .xlsx (bukan .xls lama).'); }
  const ws = wb.worksheets.find(s => /spmb/i.test(s.name) && !/rekap/i.test(s.name)) || wb.worksheets[0]; if (!ws) throw new Error('Berkas Excel tidak memiliki lembar kerja');
  const rows = [], kol = ws.columnCount;
  ws.eachRow({ includeEmpty: false }, (row, n) => { const v = []; for (let i = 1; i <= kol; i++) v.push(kSelTeks(row.getCell(i).value)); if (v.some(x => x !== '')) rows.push({ v, n }); });
  return rows;
}
async function smImpor(el) {
  const f = el.files[0]; el.value = ''; if (!f) return; const nm = (f.name || '').toLowerCase(); let rows;
  try {
    if (/\.xlsx$/.test(nm)) rows = await smBacaExcel(f);
    else if (/\.xls$/.test(nm)) return alert('Format .xls (Excel lama) tidak didukung. Buka di Excel, pilih Simpan Sebagai, lalu pilih format .xlsx atau CSV.');
    else if (/\.(csv|txt)$/.test(nm)) rows = ksBacaCsv(await f.text());
    else return alert('Pilih berkas Excel (.xlsx) atau CSV (.csv).');
  } catch (e) { return alert(e.message); }
  // baris judul kolom tidak harus di baris pertama (berkas SPMB memuat judul laporan di atasnya)
  const hi = rows.slice(0, 15).findIndex(r => r.v.some(x => /^nama( peserta didik| peserta| siswa| lengkap)?$/i.test(String(x).trim())) && r.v.filter(x => String(x).trim()).length >= 3);
  if (hi < 0) return alert('Baris judul kolom tidak ditemukan. Pastikan ada kolom "NAMA PESERTA DIDIK" atau "Nama".');
  const h = rows[hi].v.map(x => String(x).trim()), ni = h.findIndex(x => /^nama( peserta didik| peserta| siswa| lengkap)?$/i.test(x));
  const data = rows.slice(hi + 1).filter(r => String(r.v[ni] || '').trim());
  if (!data.length) return alert('Tidak ada baris data di bawah judul kolom.'); if (data.length > 10000) return alert('Terlalu banyak baris (' + data.length + '). Maksimal 10.000 baris per berkas.');
  SMI = { mode: 'lewati', seq: 0, baris: data.map(({ v, n }) => { const o = { _baris: n }; h.forEach((k, i) => { if (k) o[k] = String(v[i] || '').trim(); }); return o; }) };
  if (JSON.stringify(SMI.baris).length > 4e6) { SMI = null; return alert('Berkas terlalu besar untuk dikirim sekali. Pecah menjadi beberapa berkas.'); }
  $('#sm-if').textContent = f.name + ' • ' + SMI.baris.length + ' baris data'; $('#sm-ita').value = SM.th || '2026/2027'; $('[name=sm-m][value=lewati]').checked = true; $('#sm-di').showModal(); await smPrat();
}
function smMode(m) { SMI.mode = m; smPrat(); }
async function smPrat() {
  const id = ++SMI.seq; $('#sm-iok').disabled = true; $('#sm-it').innerHTML = ''; $('#sm-is').textContent = 'Memeriksa...';
  let d; try { d = await api('spmb', { aksi: 'impor', baris: SMI.baris, mode: SMI.mode, tahun_ajaran: $('#sm-ita').value.trim(), simpan: false }); } catch (e) { $('#sm-is').textContent = ''; return; }
  if (id != SMI.seq) return; SMI.d = d; const r = d.ringkasan, tulis = r.baru + r.perbarui;
  const chip = (l, n, c) => n ? `<span class="tag" style="background:${c[0]};color:${c[1]}">${l}: ${n}</span>` : '';
  $('#sm-is').innerHTML = chip('Baru', r.baru, ['#dcfce7', '#166534']) + chip('Diperbarui', r.perbarui, ['#dbeafe', '#1e40af']) + chip('Dilewati', r.lewati, ['#e6eaef', '#475569']) + chip('Salah', r.salah, ['#fee2e2', '#991b1b'])
    + (d.diabaikan.length ? `<span class="mut" style="font-size:12.5px;align-self:center">Kolom tidak dikenal (diabaikan): ${E(d.diabaikan.join(', '))}</span>` : '');
  const HI = { baru: 'Baru', perbarui: 'Diperbarui', lewati: 'Dilewati', salah: 'Salah' };
  $('#sm-it').innerHTML = `<tr><th ${kTbl}>Baris</th><th ${kTbl}>Nama</th><th ${kTbl}>Jenjang</th><th ${kTbl}>NISN</th><th ${kTbl}>Hasil</th><th ${kTbl}>Catatan</th></tr>` + d.baris.map(x => `<tr><td ${kTbl}>${x.n}</td><td ${kTbl}>${E(x.nama)}</td><td ${kTbl}>${E(x.jenjang) || '-'}</td><td ${kTbl}>${E(x.nisn) || '-'}</td><td ${kTbl}>${HI[x.hasil] || ''}</td><td ${kTbl}>${x.galat.map(g => `<div style="color:#991b1b">✕ ${E(g)}</div>`).join('')}${x.peringatan.map(g => `<div style="color:#92400e">⚠ ${E(g)}</div>`).join('')}</td></tr>`).join('');
  const b = $('#sm-iok'); b.disabled = !!d.error || !tulis; b.textContent = d.error ? 'Perbaiki dulu baris yang salah' : tulis ? `Simpan ${tulis} data` : 'Tidak ada yang perlu disimpan';
}
async function smImporSimpan() {
  const r = SMI.d.ringkasan; if (!confirm(`Simpan ${r.baru} pendaftar baru dan perbarui ${r.perbarui} pendaftar?`)) return;
  const d = await api('spmb', { aksi: 'impor', baris: SMI.baris, mode: SMI.mode, tahun_ajaran: $('#sm-ita').value.trim(), simpan: true });
  $('#sm-di').close(); alert(d.disimpan ? 'Upload selesai.' : 'Tidak ada yang disimpan.'); SMI = null; await smMuat();
}

// ================= cek data, ekspor, daftar cetak, rekap =================
const SMK = { nisn: 'NISN kosong atau bukan 10 digit', nik: 'NIK kosong, bukan 16 digit, atau kembar', kk: 'No. KK bukan 16 digit', hp: 'No. HP kosong', tgl_lahir: 'Tanggal lahir kosong', tgl_daftar: 'Tanggal daftar kosong', alamat: 'Alamat kosong', asal: 'Asal sekolah kosong', kelas: 'Kelas kosong' };
function smCek() {
  const hit = {}; SM.rows.forEach(r => { new Set(smMasalah(r).map(x => x.k)).forEach(k => (hit[k] = hit[k] || []).push(r.nama)); });
  const any = SM.rows.filter(r => smMasalah(r).length).length;
  $('#sm-ckb').innerHTML = `<div class="rw"><span><b>Semua yang perlu dicek</b></span><b>${any} orang <button class="s" onclick="smLihat('any')">Tampilkan</button></b></div>` + Object.entries(SMK).map(([k, l]) => (hit[k] || []).length ? `<div class="rw"><span>${l}<br><small>${E(hit[k].slice(0, 4).join(', '))}${hit[k].length > 4 ? ', ...' : ''}</small></span><b>${hit[k].length} <button class="s" onclick="smLihat('${k}')">Tampilkan</button></b></div>` : '').join('') || '<div class="kosong">Tidak ada masalah data. Bagus!</div>';
  $('#sm-ck').showModal();
}
function smLihat(k) { $('#sm-ck').close(); $('#sm-ms').value = k; smTampil(); scrollTo(0, 0); }
function smEkspor() {
  const L = smF(); if (!L.length) return alert('Tidak ada data untuk diekspor');
  const base = ['no_urut', 'tgl_daftar', 'nis', 'nama', 'jk', 'nisn', 'no_kk', 'nik', 'tempat_lahir', 'tgl_lahir', 'ayah', 'pekerjaan_ayah', 'ibu', 'pekerjaan_ibu', 'alamat', 'asal_sekolah', 'tahun_lulus', 'no_ijazah_asal', 'jenjang', 'kelas', 'jenis', 'pindahan_dari', 'anak_ke', 'bb', 'tb', 'kip', 'hp_siswa', 'hp_ortu', 'referensi', 'program', 'tatap_muka', 'daring'];
  const kolom = base.concat(Object.keys(SMB).map(k => 'b_' + k), SMT.map(x => 't_' + x[0]), ['catatan']), yt = v => v ? 'Ya' : 'Tidak';
  const d = L.map(r => { const o = { ...r, tatap_muka: yt(r.tatap_muka), daring: yt(r.daring) }; Object.keys(SMB).forEach(k => o['b_' + k] = yt((r.berkas || {})[k])); SMT.forEach(x => o['t_' + x[0]] = (r.tambahan || {})[x[0]] || ''); return o; });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([kCsv(d, kolom)], { type: 'text/csv;charset=utf-8' })); a.download = 'spmb-' + SM.th.replace('/', '-') + '-' + kHari() + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const smTb = (h, rows) => { const s = 'border:1px solid #000;padding:2px 4px;font-size:8pt;vertical-align:top'; return `<table style="border-collapse:collapse;width:100%"><tr>${['No'].concat(h).map(x => `<th style="${s};background:#e8e8e8">${x}</th>`).join('')}</tr>${rows.map((r, i) => `<tr><td style="${s}">${i + 1}</td>${r.map(c => `<td style="${s}">${E(c)}</td>`).join('')}</tr>`).join('')}</table>`; };
function smDaftar(fmt) {
  const L = smF(); if (!L.length) return alert('Tidak ada data untuk dicetak');
  const f = [SM.jen, $('#sm-kl').value, $('#sm-js').value && SMJ[$('#sm-js').value], $('#sm-q').value.trim() && 'pencarian "' + $('#sm-q').value.trim() + '"'].filter(Boolean).join(', ');
  const html = kop2() + jd('<u>DAFTAR PESERTA DIDIK BARU (SPMB)</u><br>TAHUN PELAJARAN ' + E(SM.th)) + (f ? `<p style="margin:0 0 6px;font-size:10pt">Filter: ${E(f)}</p>` : '')
    + smTb(['Tgl daftar', 'Nama', 'L/P', 'NISN', 'Tempat, tgl lahir', 'Nama ayah', 'Nama ibu', 'Asal sekolah', 'Paket', 'Kelas', 'Status', 'No. HP'],
      L.map(r => [kTg(r.tgl_daftar), r.nama, r.jk, r.nisn, [r.tempat_lahir, kTg(r.tgl_lahir)].filter(Boolean).join(', '), r.ayah, r.ibu, r.asal_sekolah, r.jenjang, r.kelas, SMJ[r.jenis], r.hp_siswa || r.hp_ortu]))
    + ttd(['Mengetahui,<br>Kepala ' + E(I.nama || ''), I.kepala]);
  keluarkan(fmt, html, 'landscape', 'Daftar SPMB ' + SM.th.replace('/', '-'));
}
function smRekapHtml() {
  const R = SM.rows, c = (a, f) => a.filter(f).length, row = (nama, a) => [nama, c(a, r => r.jk == 'L'), c(a, r => r.jk == 'P'), a.length, c(a, r => r.jenis == 'baru'), c(a, r => r.jenis == 'pindahan'), c(a, r => r.jenis == 'do'), c(a, r => r.kip == 'Ya'), c(a, r => r.program == 'Reguler'), c(a, r => r.program == 'Non reguler')];
  const L = [['Paket A (setara SD)', R.filter(r => r.jenjang == 'Paket A')], ['Paket B (setara SMP)', R.filter(r => r.jenjang == 'Paket B')], ['Paket C (setara SMA)', R.filter(r => r.jenjang == 'Paket C')]].map(([n, a]) => row(n, a)).concat([row('JUMLAH', R)]);
  const s = 'border:1px solid #000;padding:3px 6px;font-size:10pt', head = ['Program', 'L', 'P', 'Jumlah', 'Baru', 'Pindahan', 'DO', 'Penerima KIP', 'Reguler', 'Non reguler'];
  return kop2() + jd('<u>REKAPITULASI PENDAFTAR SPMB</u><br>TAHUN PELAJARAN ' + E(SM.th)) + `<table style="border-collapse:collapse;width:100%"><tr>${head.map(x => `<th style="${s};background:#e8e8e8">${x}</th>`).join('')}</tr>${L.map((r, i) => `<tr>${r.map((x, j) => `<td style="${s};${j ? 'text-align:center' : ''}${i == L.length - 1 ? ';font-weight:bold' : ''}">${E(x)}</td>`).join('')}</tr>`).join('')}</table>`
    + `<p style="font-size:10pt;margin:8px 0 0">Berkas terkumpul lengkap (9 jenis): ${c(R, r => smBerkasN(r) == 9)} dari ${R.length} pendaftar. Sudah dijadikan siswa aktif: ${c(R, r => r.siswa_id)} pendaftar.</p>` + ttd(['Mengetahui,<br>Kepala ' + E(I.nama || ''), I.kepala]);
}
function smRekap() { $('#sm-rkb').innerHTML = smRekapHtml(); $('#sm-rk').showModal(); }
function smRekapOut(fmt) { keluarkan(fmt, smRekapHtml(), 'portrait', 'Rekap SPMB ' + SM.th.replace('/', '-')); }

// ================= pendaftaran online: pengaturan dan verifikasi =================
async function smOnline() {
  try { KPC = await api('ppdb?pengaturan=1'); } catch (e) { KPC = {}; }
  const url = location.origin + '/daftar.html';
  $('#sm-onl').innerHTML = `<div class="dh"><h3>Pendaftaran online ${KPC.buka ? '<span class="tag s-diambil">DIBUKA</span>' : '<span class="tag s-duplikat">DITUTUP</span>'}</h3><button class="p" data-iz="ppdb.kelola" onclick="kpPeng()">Atur pendaftaran online</button></div>
<p class="mut" style="margin:0 0 6px;font-size:13px">Tahun ajaran: <b>${E(KPC.tahun_ajaran) || '-'}</b>. Calon siswa mendaftar lewat tautan ini dan langsung masuk ke daftar di bawah (tag "Daftar online"):</p>
<div style="display:flex;gap:8px;flex-wrap:wrap"><input readonly value="${E(url)}" onclick="this.select()" style="flex:1;min-width:220px"><button onclick="navigator.clipboard&&navigator.clipboard.writeText('${E(url)}').then(()=>alert('Tautan disalin'))">Salin tautan</button></div>`;
  terap();
}
async function smStatus(id, status) {
  let catatan;
  if (status == 'ditolak') { catatan = prompt('Alasan penolakan (opsional):'); if (catatan === null) return; }
  await api('spmb', { aksi: 'status_daftar', id, status, catatan }); await smMuat();
}
