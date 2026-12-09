// Penyalur (router): menggabungkan beberapa endpoint menjadi SATU fungsi server Vercel (batas paket Hobby: 12 fungsi).
// Alamat tetap sama (/api/login, /api/akun, /api/saya, /api/ppdb, /api/spmb, /api/audit, /api/kenaikan), dipilih dari bagian akhir alamat.
// Berkas bernama sendiri (lulusan.js, siswa.js, dst.) tetap didahulukan oleh Vercel. Untuk menambah endpoint kecil, daftarkan di sini.
const H = { login: require('./_login'), akun: require('./_akun'), saya: require('./_saya'), ppdb: require('./_ppdb'), spmb: require('./_spmb'), audit: require('./_auditapi'), kenaikan: require('./_kenaikan') };
module.exports = (req, res) => {
  const nama = (String(req.url || '').split('?')[0].split('/').filter(Boolean).pop() || '');
  const h = Object.prototype.hasOwnProperty.call(H, nama) && H[nama];
  return h ? h(req, res) : res.status(404).json({ error: 'Alamat tidak ditemukan' });
};
