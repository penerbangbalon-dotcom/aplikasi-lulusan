// Riwayat Perubahan (v5.5): gabungan perubahan data lulusan, siswa, surat, dan SPMB. Perlu hak akses riwayat.lihat.
const AUD_T = { lulusan: 'Lulusan', siswa: 'Siswa', surat: 'Surat', spmb: 'SPMB', pengaturan: 'Pengaturan' };
const AUD_A = { tambah: 'Tambah', ubah: 'Ubah', hapus: 'Hapus', buat: 'Buat', 'impor-tambah': 'Impor (baru)', 'impor-ubah': 'Impor (ubah)', 'daftar-online': 'Daftar online', 'jadikan-siswa': 'Jadikan siswa', 'status-daftar': 'Ubah status daftar', 'kenaikan-kelas': 'Kenaikan kelas', 'batal-kenaikan': 'Batal kenaikan kelas', 'tahun-ajaran': 'Tandai tahun ajaran' };
const AUD_C = { tambah: 's-diambil', buat: 's-diambil', 'impor-tambah': 's-diambil', 'daftar-online': 's-diambil', hapus: 's-duplikat', ubah: 's-tercetak', 'impor-ubah': 's-tercetak', 'jadikan-siswa': 's-lulus', 'status-daftar': 's-lulus', 'kenaikan-kelas': 's-lulus', 'batal-kenaikan': 's-duplikat', 'tahun-ajaran': 's-tercetak' };
let AUD_TM;
document.addEventListener('DOMContentLoaded', () => {
  $('#t10').innerHTML = `<div class="mc up srch"><div class="fr"><select id="au-t" onchange="audMuat()"><option value="">Semua data</option>${Object.entries(AUD_T).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
<select id="au-a" onchange="audMuat()"><option value="">Semua aksi</option>${Object.entries(AUD_A).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
<input id="au-q" type="search" placeholder="Cari nama atau petugas" oninput="clearTimeout(AUD_TM);AUD_TM=setTimeout(audMuat,300)"></div>
<div class="cnt" id="au-cnt"></div><div id="au-rows"></div></div>`;
});
const audRinci = d => {
  if (!d) return '';
  if (Array.isArray(d.perubahan)) return d.perubahan.slice(0, 8).map(x => `${x.k}: ${x.lama == null || x.lama === '' ? '(kosong)' : x.lama} → ${x.baru == null || x.baru === '' ? '(kosong)' : x.baru}`).join('; ') + (d.perubahan.length > 8 ? ` … +${d.perubahan.length - 8}` : '');
  if (d.salinan) return 'Salinan data yang dihapus tersimpan di database';
  if (d.kolom) return 'Kolom diperbarui: ' + d.kolom.join(', ');
  const o = { ...d }; return Object.entries(o).filter(([, v]) => v != null && v !== '' && typeof v != 'object').map(([k, v]) => `${k}: ${v}`).join('; ');
};
async function audMuat() {
  clearTimeout(AUD_TM);
  const r = await api('audit?' + new URLSearchParams({ tabel: $('#au-t').value, aksi: $('#au-a').value, q: $('#au-q').value.trim() }));
  $('#au-cnt').textContent = r.length + ' catatan terbaru' + (r.length >= 300 ? ' (menampilkan 300 terakhir; persempit dengan filter)' : '');
  $('#au-rows').innerHTML = r.map(x => `<div class="lc"><div class="lb"><b>${E(x.nama) || '-'}</b>
<div class="tg"><span class="tag">${E(AUD_T[x.tabel] || x.tabel)}</span><span class="tag ${AUD_C[x.aksi] || ''}">${E(AUD_A[x.aksi] || x.aksi)}</span></div>
<small>${E(new Date(x.waktu).toLocaleString('id-ID'))} · oleh ${E(x.oleh) || '-'}</small>
${audRinci(x.detail) ? `<small>${E(audRinci(x.detail))}</small>` : ''}</div></div>`).join('') || '<div class="kosong">Belum ada catatan.</div>';
}
