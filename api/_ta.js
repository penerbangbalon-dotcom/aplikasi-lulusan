// Tahun ajaran dan pembacaan kelas untuk kenaikan kelas otomatis (v5.9). Fungsi murni, tanpa akses database.
const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const NAMA = ['Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas', 'Dua Belas'];
// kelas pertama dan terakhir tiap jenjang (setara SD, SMP, SMA)
const RENTANG = { 'Paket A': [1, 6], 'Paket B': [7, 9], 'Paket C': [10, 12] };
const BERIKUT = { 'Paket A': 'Paket B', 'Paket B': 'Paket C' };

// Jam dinding WIB (UTC+7), supaya pergantian tahun ajaran tepat pada 1 Juli WIB meskipun server berjalan di UTC.
const wib = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3);
// Tahun ajaran berjalan: Juli sampai Juni.
const taBerjalan = d => { const w = wib(d), y = w.getUTCFullYear() - (w.getUTCMonth() < 6 ? 1 : 0); return y + '/' + (y + 1); };
const taValid = ta => { const m = /^(\d{4})\/(\d{4})$/.exec(String(ta || '')); return !!m && +m[2] === +m[1] + 1; };
const taAwal = ta => +String(ta).slice(0, 4);
const taBerikut = ta => { const a = taAwal(ta) + 1; return a + '/' + (a + 1); };
const taSebelum = ta => { const a = taAwal(ta) - 1; return a + '/' + (a + 1); };

// Baca teks kelas ("9", "IX", "Kelas 9", "9 B", "IX (Sembilan)", "XI IPS") menjadi angka 1 sampai 12.
// Mengembalikan null bila tidak terbaca. Bagian lain (awalan "Kelas ", pemisah, rombel) disimpan agar gaya penulisan tetap sama.
const bacaKelas = teks => {
  const s = String(teks == null ? '' : teks).trim(); if (!s) return null;
  const m0 = /^(kelas\s*)?(.*)$/i.exec(s), awalan = m0[1] || '', r = m0[2];
  let m = /^(\d{1,2})(?!\d)(\s*)(.*)$/.exec(r);
  if (m && +m[1] >= 1 && +m[1] <= 12) return { n: +m[1], gaya: 'ang', awalan, sep: m[2], sisa: m[3] };
  m = /^(XII|XI|X|IX|VIII|VII|VI|IV|V|III|II|I)(?![A-Za-z])(\s*)(.*)$/i.exec(r);
  if (m) return { n: ROM.indexOf(m[1].toUpperCase()) + 1, gaya: 'rom', awalan, sep: m[2], sisa: m[3] };
  return null;
};
// Tulis kelas n dengan gaya yang sama seperti p ("9 B" -> "10 B", "IX (Sembilan)" -> "X (Sepuluh)", "Kelas VII" -> "Kelas VIII").
const tulisKelas = (n, p) => {
  const angka = p.gaya === 'ang' ? String(n) : ROM[n - 1];
  let sisa = p.sisa || '';
  if (sisa && new RegExp('^\\(\\s*' + NAMA[p.n - 1] + '\\s*\\)$', 'i').test(sisa)) sisa = '(' + NAMA[n - 1] + ')';
  return (p.awalan || '') + angka + (sisa ? (p.sep == null ? ' ' : p.sep) + sisa : '');
};

// Rencana untuk satu siswa aktif menuju tahun ajaran taKe. s = { jenjang, kelas, tahun_ajaran }.
// Hasil: { aksi: 'naik' | 'lulus' | 'cek', kelas_baru, lanjut: { jenjang, kelas } | null, alasan }
const rencana = (s, taKe) => {
  const sel = taAwal(taKe) - taAwal(s.tahun_ajaran);
  if (sel > 1) return { aksi: 'cek', alasan: `Tertinggal ${sel} tahun ajaran; perbarui kelasnya manual lalu tandai tahun ajarannya` };
  const rt = RENTANG[s.jenjang];
  if (!rt) return { aksi: 'cek', alasan: 'Jenjang kosong atau tidak dikenal' };
  const p = bacaKelas(s.kelas);
  if (!p) return { aksi: 'cek', alasan: s.kelas ? `Kelas "${s.kelas}" tidak terbaca` : 'Kelas kosong' };
  if (p.n < rt[0] || p.n > rt[1]) return { aksi: 'cek', alasan: `Kelas "${s.kelas}" di luar rentang ${s.jenjang} (${ROM[rt[0] - 1]} sampai ${ROM[rt[1] - 1]})` };
  if (p.n === rt[1]) {
    const nj = BERIKUT[s.jenjang];
    return { aksi: 'lulus', lanjut: nj ? { jenjang: nj, kelas: tulisKelas(RENTANG[nj][0], { gaya: p.gaya, awalan: p.awalan, sep: '', sisa: '' }) } : null };
  }
  return { aksi: 'naik', kelas_baru: tulisKelas(p.n + 1, p), lanjut: null };
};

module.exports = { ROM, RENTANG, BERIKUT, taBerjalan, taValid, taAwal, taBerikut, taSebelum, bacaKelas, tulisKelas, rencana };
