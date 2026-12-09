// Kenaikan Kelas (v5.9): pratinjau lalu proses naik kelas / lulus saat tahun ajaran berganti. Perlu hak akses siswa.kenaikan.
// Memakai fungsi bawaan index.html: $, E, api, can, T, tab.
let KK = null, KP = null;
const kkLabel = { naik: 'Naik kelas', lulus: 'Lulus', cek: 'Perlu dicek' };
const kkWarna = { naik: 's-diambil', lulus: 's-lulus', cek: 's-duplikat' };
const kkWkt = d => new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

document.addEventListener('DOMContentLoaded', () => {
  $('#t11').innerHTML = `<div class="mc up srch"><div class="dc" id="kk-st" style="margin:0 0 12px"></div>
<div class="dc" style="margin:0"><div class="dh"><h3>Riwayat proses</h3></div><div id="kk-rw"></div></div></div>`;
  document.body.insertAdjacentHTML('beforeend', `<dialog id="kk-d" style="max-width:1000px;width:96vw"><h3 style="margin:0 0 2px;font-size:16px" id="kk-dt">Pratinjau kenaikan kelas</h3>
<div id="kk-if" style="font-size:13px;color:var(--mut);margin-bottom:10px"></div>
<div class="fr" style="gap:16px;flex-wrap:wrap;margin-bottom:8px">
<label style="display:flex;gap:6px;align-items:center;color:var(--ink);font-size:14px"><input type="checkbox" id="kk-kl" checked style="width:auto;margin:0"> Salin yang lulus ke Data Lulusan (status "lulus", ijazah belum dicetak)</label>
<label style="display:flex;gap:6px;align-items:center;color:var(--ink);font-size:14px"><input type="checkbox" id="kk-lj" style="width:auto;margin:0"> Buat siswa baru di jenjang berikutnya (Paket A ke B, Paket B ke C)</label>
<label style="display:flex;gap:6px;align-items:center;color:var(--ink);font-size:14px">Tanggal lulus <input type="date" id="kk-tg" style="width:auto"></label></div>
<div class="chips" id="kk-ch"></div>
<div class="tg" id="kk-sm" style="margin:8px 0"></div>
<div style="max-height:44vh;overflow:auto;border:1px solid var(--line);border-radius:6px"><table id="kk-tb" style="width:100%;border-collapse:collapse"></table></div>
<div class="bar" style="margin:14px 0 0;justify-content:end;flex-wrap:wrap"><button type="button" id="kk-tn" hidden onclick="kkTandaiPilih()">Tandai terpilih sudah sesuai</button><button type="button" onclick="$('#kk-d').close()">Batal</button><button type="button" class="p" id="kk-ok" onclick="kkProses()">Proses</button></div></dialog>`);
  terap();
});

// ---------- halaman utama ----------
async function kkMuat() {
  try { KK = await api('kenaikan'); } catch (e) { $('#kk-st').innerHTML = '<div class="kosong">Tidak dapat memuat. Pastikan migrasi-v14.sql sudah dijalankan di database.</div>'; return; }
  const d = KK, per = d.per_ta.filter(x => x.ta).map(x => `${E(x.ta)}: ${x.n}`).join(' · ');
  let h = `<div class="dh"><h3>Tahun ajaran berjalan ${E(d.ta_berjalan)}</h3></div>
<p style="margin:0 0 8px;font-size:14px">Siswa aktif per tahun ajaran kelasnya: <b>${per || '-'}</b>${d.belum_dicatat ? ` · belum tercatat: <b>${d.belum_dicatat}</b>` : ''}</p>`;
  if (d.belum_dicatat) h += `<div class="dc" style="margin:0 0 10px;background:var(--bg2,transparent)"><b>Langkah awal.</b> ${d.belum_dicatat} siswa aktif belum punya catatan tahun ajaran, jadi belum ikut diproses.
<div class="fr" style="margin-top:6px"><select id="kk-ta">${[d.ta_berjalan, d.ta_berikut].map(x => `<option>${E(x)}</option>`).join('')}</select><button class="p" onclick="kkTandaiSemua()">Tandai semua</button></div>
<small class="mut">Pilih tahun ajaran yang kelasnya <b>sekarang</b> tercatat di Data Siswa (biasanya ${E(d.ta_berjalan)}). Dilakukan sekali; siswa baru otomatis tercatat.</small></div>`;
  if (d.siap) h += `<p style="margin:0 0 8px;font-size:14px"><b>${d.siap}</b> siswa siap diproses ke tahun ajaran ${E(d.ta_berjalan)}.</p><div class="fr"><button class="p" onclick="kkPratinjau('${E(d.ta_berjalan)}')">Pratinjau dan proses</button></div>`;
  else h += `<p style="margin:0 0 8px;font-size:14px">Belum ada siswa yang perlu diproses. Pemrosesan berikutnya tersedia mulai <b>1 Juli ${E(d.ta_berikut.slice(0, 4))}</b>.</p>
<div class="fr"><button onclick="kkPratinjau('${E(d.ta_berikut)}')">Proses lebih awal ke ${E(d.ta_berikut)}</button></div>`;
  $('#kk-st').innerHTML = h;
  const akhir = (d.riwayat.find(x => !x.dibatalkan) || {}).id;
  $('#kk-rw').innerHTML = d.riwayat.map(x => `<div class="lc"><div class="lb"><b>Ke tahun ajaran ${E(x.ta_ke)}</b>
<div class="tg"><span class="tag s-diambil">${x.naik} naik</span><span class="tag s-lulus">${x.lulus} lulus</span>${x.lanjut ? `<span class="tag">${x.lanjut} jenjang baru</span>` : ''}${x.ke_lulusan ? `<span class="tag">${x.ke_lulusan} ke Data Lulusan</span>` : ''}${x.dibatalkan ? '<span class="tag s-duplikat">Dibatalkan</span>' : ''}</div>
<small>${E(kkWkt(x.waktu))} · oleh ${E(x.oleh) || '-'}${x.dibatalkan ? ' · dibatalkan ' + E(kkWkt(x.dibatalkan)) : ''}</small>
<div class="fr" style="margin-top:4px"><button onclick="kkRinci(${x.id})">Rincian</button>${x.id == akhir ? `<button class="adm" onclick="kkBatal(${x.id})">Batalkan proses ini</button>` : ''}</div></div></div>`).join('') || '<div class="kosong">Belum ada proses.</div>';
}
async function kkTandaiSemua() {
  const ta = $('#kk-ta').value;
  if (!confirm(`Tandai semua siswa aktif yang belum tercatat sebagai kelasnya tahun ajaran ${ta}?\n\nSiswa ini baru ikut naik kelas pada pergantian tahun ajaran berikutnya.`)) return;
  const r = await api('kenaikan', { aksi: 'tandai', ta }); alert(r.diubah + ' siswa ditandai.'); kkMuat();
}
async function kkRinci(id) {
  const r = await api('kenaikan?id=' + id);
  const baris = r.item.map(x => `${x.nama || '(siswa dihapus)'} (${x.jenjang || '-'}): ${x.aksi == 'naik' ? `${x.kelas_lama} → ${x.kelas_baru}` : `lulus dari kelas ${x.kelas_lama}` + (x.siswa_baru_id ? ', dibuat di jenjang berikutnya' : '') + (x.lulusan_id ? ', masuk Data Lulusan' : '')}`);
  const w = window.open('', '_blank'); if (!w) { alert(baris.join('\n')); return; }
  w.document.write(`<title>Rincian proses ${E(r.ta_ke)}</title><body style="font:14px sans-serif;padding:16px"><h3>Kenaikan kelas ke ${E(r.ta_ke)} (${r.item.length} siswa)</h3><ol>${baris.map(b => `<li>${E(b)}</li>`).join('')}</ol>`); w.document.close();
}
async function kkBatal(id) {
  if (!confirm('Batalkan proses kenaikan kelas terakhir?\n\nKelas dan status siswa dikembalikan, siswa jenjang berikutnya yang dibuat dihapus, dan data lulusan yang dibuat dihapus (kecuali yang sudah diproses lebih lanjut, misalnya sudah memakai blanko). Data yang sudah Anda ubah manual sesudah proses tidak ditimpa.')) return;
  const r = await api('kenaikan', { aksi: 'batal', id });
  alert(`Dibatalkan.\nKelas dikembalikan: ${r.naik_kembali}` + (r.naik_dilewati ? ` (${r.naik_dilewati} dilewati karena sudah diubah manual)` : '') + `\nStatus lulus dikembalikan: ${r.lulus_kembali}` + (r.lulus_dilewati ? ` (${r.lulus_dilewati} dilewati)` : '') + `\nSiswa jenjang berikutnya dihapus: ${r.lanjut_dihapus}\nData lulusan dihapus: ${r.lulusan_dihapus}`);
  try { DS = null } catch (e) {} kkMuat();
}

// ---------- pratinjau ----------
async function kkPratinjau(ta) {
  KP = await api('kenaikan', { aksi: 'pratinjau', ta_ke: ta });
  KP.pilih = new Set(KP.baris.filter(x => x.aksi != 'cek').map(x => x.id)); KP.tanda = new Set(); KP.f = 'semua';
  $('#kk-dt').textContent = 'Pratinjau kenaikan kelas ke tahun ajaran ' + KP.ta_ke;
  $('#kk-if').innerHTML = 'Belum ada yang tersimpan. Hilangkan centang siswa yang <b>tidak</b> ikut diproses (misalnya tinggal kelas). Yang "perlu dicek" tidak diproses otomatis.';
  $('#kk-tg').value = KP.tgl_lulus;
  kkGambar(); $('#kk-d').showModal();
}
function kkGambar() {
  const rs = KP.ringkasan;
  $('#kk-ch').innerHTML = [['semua', 'Semua'], ['naik', `Naik kelas (${rs.naik})`], ['lulus', `Lulus (${rs.lulus})`], ['cek', `Perlu dicek (${rs.cek})`]].map(([k, t]) => `<button class="${KP.f == k ? 'on' : ''}" onclick="KP.f='${k}';kkGambar()">${t}</button>`).join('');
  const lihat = KP.baris.filter(x => KP.f == 'semua' || x.aksi == KP.f), td = 'style="padding:4px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top;font-size:13px"';
  $('#kk-tb').innerHTML = `<tr><th ${td}><input type="checkbox" style="width:auto;margin:0" ${lihat.length && lihat.every(x => (x.aksi == 'cek' ? KP.tanda : KP.pilih).has(x.id)) ? 'checked' : ''} onchange="kkSemua(this.checked)" aria-label="Pilih semua yang tampil"></th><th ${td}>Nama</th><th ${td}>Jenjang</th><th ${td}>Kelas</th><th ${td}>Menjadi</th></tr>` +
    lihat.map(x => {
      const set = x.aksi == 'cek' ? KP.tanda : KP.pilih;
      const menjadi = x.aksi == 'naik' ? E(x.kelas_baru) : x.aksi == 'lulus' ? `<span class="tag s-lulus">Lulus</span>` + (x.lanjut ? `<br><small>${x.lanjut.sudah_ada ? 'sudah terdaftar di' : 'lanjut ke'} ${E(x.lanjut.jenjang)} kelas ${E(x.lanjut.kelas)}</small>` : '') : `<span class="tag s-duplikat">Perlu dicek</span><br><small>${E(x.alasan)}</small>`;
      return `<tr><td ${td}><input type="checkbox" style="width:auto;margin:0" ${set.has(x.id) ? 'checked' : ''} onchange="kkCentang(${x.id},this.checked,'${x.aksi}')" aria-label="Pilih ${E(x.nama)}"></td><td ${td}><b>${E(x.nama)}</b>${x.nisn ? `<br><small>NISN ${E(x.nisn)}</small>` : ''}</td><td ${td}>${E(x.jenjang) || '-'}</td><td ${td}>${E(x.kelas) || '-'}</td><td ${td}>${menjadi}</td></tr>`;
    }).join('') || `<tr><td ${td} colspan="5">Tidak ada data.</td></tr>`;
  const n = KP.pilih.size;
  $('#kk-sm').innerHTML = `<span class="tag s-diambil">${n} siswa akan diproses</span>` + (rs.cek ? `<span class="tag s-duplikat">${rs.cek} perlu dicek (tidak diproses)</span>` : '');
  $('#kk-ok').textContent = `Proses ${n} siswa`; $('#kk-ok').disabled = !n;
  $('#kk-tn').hidden = KP.f != 'cek'; $('#kk-tn').textContent = `Tandai ${KP.tanda.size} terpilih sudah sesuai`; $('#kk-tn').disabled = !KP.tanda.size;
}
function kkCentang(id, on, aksi) { const s = aksi == 'cek' ? KP.tanda : KP.pilih; on ? s.add(id) : s.delete(id); kkGambar(); }
function kkSemua(on) { KP.baris.filter(x => KP.f == 'semua' || x.aksi == KP.f).forEach(x => { const s = x.aksi == 'cek' ? KP.tanda : KP.pilih; on ? s.add(x.id) : s.delete(x.id) }); kkGambar(); }
async function kkTandaiPilih() {
  if (!KP.tanda.size || !confirm(`Tandai ${KP.tanda.size} siswa sebagai sudah sesuai untuk tahun ajaran ${KP.ta_ke}?\n\nKelas mereka tidak diubah dan mereka tidak lagi muncul di daftar ini.`)) return;
  await api('kenaikan', { aksi: 'tandai', ta: KP.ta_ke, ids: [...KP.tanda] }); await kkPratinjau(KP.ta_ke); kkMuat();
}
async function kkProses() {
  const ts = KP.baris.filter(x => KP.pilih.has(x.id)), naik = ts.filter(x => x.aksi == 'naik').length, lulus = ts.length - naik;
  const kl = $('#kk-kl').checked, lj = $('#kk-lj').checked;
  if (!confirm(`Proses kenaikan kelas ke ${KP.ta_ke}?\n\n• ${naik} siswa naik kelas\n• ${lulus} siswa lulus` + (kl && lulus ? '\n• yang lulus disalin ke Data Lulusan' : '') + (lj && lulus ? '\n• siswa jenjang berikutnya dibuat (yang sudah ada dilewati)' : '') + '\n\nProses terakhir ini masih bisa dibatalkan dari halaman Kenaikan Kelas.')) return;
  const kecuali = KP.baris.filter(x => x.aksi != 'cek' && !KP.pilih.has(x.id)).map(x => x.id);
  $('#kk-ok').disabled = true;
  try {
    const r = await api('kenaikan', { aksi: 'proses', ta_ke: KP.ta_ke, kecuali, ke_lulusan: kl, lanjut: lj, tgl_lulus: $('#kk-tg').value });
    alert(`Selesai.\n${r.naik} naik kelas, ${r.lulus} lulus.` + (kl ? `\nMasuk Data Lulusan: ${r.ke_lulusan}` + (r.ke_lulusan_dilewati ? ` (${r.ke_lulusan_dilewati} sudah ada, dilewati)` : '') : '') + (lj ? `\nSiswa jenjang berikutnya dibuat: ${r.lanjut}` + (r.lanjut_dilewati ? ` (${r.lanjut_dilewati} sudah ada, dilewati)` : '') : ''));
    $('#kk-d').close(); try { DS = null } catch (e) {} kkMuat();
  } catch (e) { $('#kk-ok').disabled = false; }
}

// ---------- banner di Beranda (tanpa pesan galat bila migrasi belum dijalankan) ----------
async function kkBanner() {
  const el = $('#kk-bn'); if (!el) return; el.hidden = true;
  if (!can('siswa.kenaikan')) return;
  try {
    const r = await fetch('/api/kenaikan', { headers: { Authorization: 'Bearer ' + T } }); if (!r.ok) return;
    const d = await r.json(); if (!d.siap && !d.belum_dicatat) return;
    el.innerHTML = `<div class="dh"><h3>Kenaikan kelas</h3></div><p style="margin:0 0 8px;font-size:14px">` + (d.siap
      ? `Tahun ajaran <b>${E(d.ta_berjalan)}</b> sudah dimulai. <b>${d.siap}</b> siswa siap naik kelas atau lulus.`
      : `<b>${d.belum_dicatat}</b> siswa aktif belum punya catatan tahun ajaran. Tandai dulu supaya kenaikan kelas bisa berjalan otomatis.`) + `</p><div class="fr"><button class="p" onclick="tab(11)">Buka Kenaikan Kelas</button></div>`;
    el.hidden = false;
  } catch (e) {}
}
