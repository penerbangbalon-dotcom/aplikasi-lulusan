// Laporan lintas menu (v5.6): pendaftaran/SPMB, siswa, surat, lulusan, ringkasan, dan riwayat perubahan.
// Memakai kerangka menu Laporan yang sama (kop, tanda tangan, Unduh Word, Cetak PDF, Simpan JPG). Laporan ijazah & blanko lama tidak diubah.
const LAPL = (() => {
  const JEN = ['Paket A', 'Paket B', 'Paket C'], ST_SIS = ['aktif', 'pindah', 'lulus', 'nonaktif'], ST_ONL = ['baru', 'diverifikasi', 'diterima', 'ditolak'];
  const ONL_L = { baru: 'Baru masuk', diverifikasi: 'Diverifikasi', diterima: 'Diterima', ditolak: 'Ditolak' };
  const MODA = { reguler: 'Reguler (tatap muka)', daring: 'Daring' };
  const jmlL = (a, x) => a.filter(r => r.jk == x).length, uc = s => s ? s[0].toUpperCase() + s.slice(1) : '';
  const dlok = x => x ? new Date(x).toLocaleDateString('sv') : ''; // tanggal setempat YYYY-MM-DD dari cap waktu
  const dalam = (x, F) => { if (!F.d && !F.s) return true; const v = dd(x); return !!v && (!F.d || v >= F.d) && (!F.s || v <= F.s); };
  const periode = F => F.d || F.s ? `Periode ${F.d ? tg(F.d) : 'awal'} s.d. ${F.s ? tg(F.s) : 'sekarang'}` : '';
  const tbl = (h, rows, jml) => `<table><tr><th>No</th>${h.map(x => `<th>${x}</th>`).join('')}</tr>${rows.map((r, i) => `<tr><td>${i + 1}</td>${r.map(c => `<td>${E(c)}</td>`).join('')}</tr>`).join('')
    || `<tr><td colspan="${h.length + 1}" style="text-align:center">Tidak ada data</td></tr>`}${jml ? `<tr><td></td>${jml.map(c => `<td><b>${E(c)}</b></td>`).join('')}</tr>` : ''}</table>`;
  const sub = t => `<p style="margin:14px 0 4px"><b>${t}</b></p>`;
  const kepala = () => ttd(['Mengetahui, Kepala', I.kepala]);
  const judul = (t, ket) => kop() + jd(t) + (ket.filter(Boolean).length ? `<p style="text-align:center;margin:0 0 8px">${E(ket.filter(Boolean).join(' · '))}</p>` : '');
  const jenKel = R => { const s = JEN.filter(j => R.some(r => r.jenjang == j)); if (R.some(r => !JEN.includes(r.jenjang))) s.push(''); return s.length ? s : JEN; };
  let cache = null;
  const spmb = async () => { if (cache && Date.now() - cache.t < 30000) return cache.d; const d = await api('spmb'); cache = { t: Date.now(), d }; return d; };
  const ambilSpmb = async F => { const d = await spmb(), ta = F.ta || (d.tahun || [])[0] || ''; return { ta, R: (d.rows || []).filter(r => r.tahun_ajaran == ta && (!F.jen || r.jenjang == F.jen) && (!F.kelas || r.kelas == F.kelas) && dalam(r.tgl_daftar, F)) }; };
  const ambilSiswa = async F => (await api('siswa?semua=1')).filter(r => (!F.jen || r.jenjang == F.jen) && (!F.kelas || r.kelas == F.kelas));
  const ambilLulusan = async F => (await api('lulusan?semua=1&tahun=' + (F.th || ''))).filter(r => !F.jen || r.jenjang == F.jen);
  const nb = r => Object.keys(SMB).filter(k => (r.berkas || {})[k]).length;
  const ttl = r => [r.tempat_lahir, tg(r.tgl_lahir)].filter(Boolean).join(', ');

  const D = {
    ringkasan: { g: 'Ringkasan', n: 'Ringkasan data lembaga', iz: 'laporan.lihat', f: [], async buat() {
      const baris = [];
      if (can('siswa.lihat')) { const S = (await api('siswa?semua=1')); const a = S.filter(r => r.status == 'aktif'); baris.push(['Siswa', 'Siswa aktif (laki-laki / perempuan)', `${a.length} (${jmlL(a, 'L')} / ${jmlL(a, 'P')})`], ['Siswa', 'Siswa pindah / lulus / nonaktif', ['pindah', 'lulus', 'nonaktif'].map(s => S.filter(r => r.status == s).length).join(' / ')]); }
      if (can('ppdb.lihat')) { const d = await spmb(), ta = (d.tahun || [])[0] || '', R = (d.rows || []).filter(r => r.tahun_ajaran == ta); baris.push(['Pendaftaran', `Pendaftar SPMB ${ta || '-'}`, R.length], ['Pendaftaran', 'Pendaftar online menunggu verifikasi', R.filter(r => r.status_daftar == 'baru').length], ['Pendaftaran', 'Sudah dijadikan siswa aktif', R.filter(r => r.siswa_id).length]); }
      if (can('lulusan.lihat')) { const L = await api('lulusan?semua=1&tahun='); baris.push(['Lulusan', 'Total data lulusan', L.length], ['Lulusan', 'Ijazah belum diambil', L.filter(r => r.status != 'sudah diambil' && r.status != 'duplikat').length]); }
      if (can('blanko.lihat')) { const R = (await api('blanko?semua=1')).ringkas || {}; baris.push(['Blanko ijazah', 'Tersedia / terpakai', `${R.tersedia || 0} / ${R.terpakai || 0}`], ['Blanko ijazah', 'Rusak / hilang / dikembalikan', `${R.rusak || 0} / ${R.hilang || 0} / ${R.dikembalikan || 0}`]); }
      return judul('RINGKASAN DATA LEMBAGA', ['Per ' + tg(new Date())]) + tbl(['Bidang', 'Keterangan', 'Jumlah'], baris) + kepala();
    } },

    spmb_rekap: { g: 'Pendaftaran (SPMB)', n: 'Rekap pendaftar SPMB', iz: 'ppdb.lihat', f: ['ta', 'jen', 'tgl'], tgl: 'Tanggal daftar dari', async buat(F) {
      const { ta, R } = await ambilSpmb(F), J = jenKel(R), per = (j, f) => R.filter(r => (j ? r.jenjang == j : !JEN.includes(r.jenjang)) && (!f || f(r)));
      const baris = J.map(j => { const a = per(j); return [j || 'Tanpa jenjang', a.length, jmlL(a, 'L'), jmlL(a, 'P'), a.filter(r => r.jenis == 'baru').length, a.filter(r => r.jenis == 'pindahan').length, a.filter(r => r.jenis == 'do').length, a.filter(r => r.kip == 'Ya').length, a.filter(r => r.siswa_id).length]; });
      const jml = ['JUMLAH', ...[1, 2, 3, 4, 5, 6, 7, 8].map(i => baris.reduce((s, b) => s + b[i], 0))];
      const onl = R.filter(r => r.sumber == 'publik');
      return judul('REKAPITULASI PENDAFTAR SPMB', ['Tahun ajaran ' + ta, F.jen, periode(F)]) + tbl(['Jenjang', 'Jumlah', 'L', 'P', 'Siswa baru', 'Pindahan', 'DO', 'Penerima KIP', 'Sudah jadi siswa'], baris, jml)
        + sub('Asal pendaftaran dan status') + tbl(['Keterangan', 'Jumlah'], [['Didaftarkan petugas / impor', R.length - onl.length], ['Mendaftar online', onl.length], ...ST_ONL.map(s => ['Online: ' + ONL_L[s], onl.filter(r => r.status_daftar == s).length])])
        + sub('Kelengkapan berkas') + tbl(['Berkas', 'Sudah ada', 'Belum ada'], Object.entries(SMB).map(([k, l]) => [l, R.filter(r => (r.berkas || {})[k]).length, R.filter(r => !(r.berkas || {})[k]).length]))
        + `<p>Berkas lengkap (9 dari 9): ${R.filter(r => nb(r) == 9).length} dari ${R.length} pendaftar.</p>` + kepala();
    } },
    spmb_daftar: { g: 'Pendaftaran (SPMB)', n: 'Daftar pendaftar SPMB', iz: 'ppdb.lihat', f: ['ta', 'jen', 'kelas', 'st', 'tgl'], st: ST_ONL.map(s => [s, 'Online: ' + ONL_L[s]]), tgl: 'Tanggal daftar dari', o: 'landscape', async buat(F) {
      const { ta, R } = await ambilSpmb(F), L = R.filter(r => !F.st || r.status_daftar == F.st);
      return judul('DAFTAR PENDAFTAR SPMB', ['Tahun ajaran ' + ta, F.jen, F.kelas && 'Kelas ' + F.kelas, F.st && 'Status ' + ONL_L[F.st], periode(F)]) + tbl(['Nama', 'L/P', 'Tempat, tgl lahir', 'NISN', 'Jenjang', 'Kelas', 'Jenis', 'Asal sekolah', 'No. HP', 'Tgl daftar', 'Status'],
        L.map(r => [r.nama, r.jk, ttl(r), r.nisn, r.jenjang, r.kelas, SMJ[r.jenis] || r.jenis, r.asal_sekolah, r.hp_siswa || r.hp_ortu, tg(r.tgl_daftar), r.siswa_id ? 'Siswa aktif' : (ONL_L[r.status_daftar] || '')])) + `<p>Jumlah: ${L.length} pendaftar</p>` + kepala();
    } },
    spmb_online: { g: 'Pendaftaran (SPMB)', n: 'Pendaftar online (verifikasi)', iz: 'ppdb.lihat', f: ['ta', 'jen', 'st', 'tgl'], st: ST_ONL.map(s => [s, ONL_L[s]]), tgl: 'Tanggal daftar dari', o: 'landscape', async buat(F) {
      const { ta, R } = await ambilSpmb(F), L = R.filter(r => r.sumber == 'publik' && (!F.st || r.status_daftar == F.st));
      return judul('DAFTAR PENDAFTAR ONLINE', ['Tahun ajaran ' + ta, F.jen, F.st && ONL_L[F.st], periode(F)]) + tbl(['No. pendaftaran', 'Nama', 'L/P', 'Tempat, tgl lahir', 'Jenjang', 'Jenis', 'Asal sekolah', 'No. HP', 'Tgl daftar', 'Status', 'Catatan'],
        L.map(r => [r.no_daftar, r.nama, r.jk, ttl(r), r.jenjang, SMJ[r.jenis] || r.jenis, r.asal_sekolah, r.hp_siswa, tg(r.tgl_daftar), r.siswa_id ? 'Diterima (siswa aktif)' : ONL_L[r.status_daftar], r.catatan])) + `<p>Jumlah: ${L.length} pendaftar online</p>` + kepala();
    } },
    spmb_berkas: { g: 'Pendaftaran (SPMB)', n: 'Kelengkapan berkas pendaftar', iz: 'ppdb.lihat', f: ['ta', 'jen', 'kelas'], o: 'landscape', async buat(F) {
      const { ta, R } = await ambilSpmb(F), L = R.filter(r => nb(r) < 9 && !r.siswa_id);
      return judul('PENDAFTAR DENGAN BERKAS BELUM LENGKAP', ['Tahun ajaran ' + ta, F.jen, F.kelas && 'Kelas ' + F.kelas]) + tbl(['Nama', 'Jenjang', 'Kelas', 'No. HP', 'Berkas ada', 'Berkas yang belum ada'],
        L.map(r => [r.nama, r.jenjang, r.kelas, r.hp_siswa || r.hp_ortu, nb(r) + ' dari 9', Object.keys(SMB).filter(k => !(r.berkas || {})[k]).map(k => SMB[k]).join(', ')])) + `<p>Belum lengkap: ${L.length} dari ${R.length} pendaftar (yang sudah menjadi siswa aktif tidak dihitung).</p>` + kepala();
    } },

    sis_rekap: { g: 'Data siswa', n: 'Rekap siswa per kelas', iz: 'siswa.lihat', f: ['jen', 'st'], st: ST_SIS.map(s => [s, uc(s)]), async buat(F) {
      const S = await ambilSiswa(F), st = F.st || 'aktif', R = S.filter(r => r.status == st), ks = [...new Set(R.map(r => r.kelas || ''))].sort((a, b) => SM_KELAS.indexOf(a) - SM_KELAS.indexOf(b));
      const baris = []; JEN.concat('').forEach(j => ks.forEach(k => { const a = R.filter(r => (j ? r.jenjang == j : !JEN.includes(r.jenjang)) && (r.kelas || '') == k); if (a.length) baris.push([j || 'Tanpa jenjang', k || 'Tanpa kelas', jmlL(a, 'L'), jmlL(a, 'P'), a.length]); }));
      return judul('REKAPITULASI SISWA PER KELAS', ['Status ' + st, F.jen]) + tbl(['Jenjang', 'Kelas', 'L', 'P', 'Jumlah'], baris, ['JUMLAH', '', jmlL(R, 'L'), jmlL(R, 'P'), R.length])
        + sub('Moda pembelajaran (status ' + st + ')') + tbl(['Moda', 'L', 'P', 'Jumlah'], [['reguler', 'Reguler (tatap muka)'], ['daring', 'Daring'], [null, 'Belum diisi']].map(([m, n]) => { const a = R.filter(r => (r.moda || null) === m); return [n, jmlL(a, 'L'), jmlL(a, 'P'), a.length]; }))
        + sub('Jumlah siswa menurut status') + tbl(['Status', 'L', 'P', 'Jumlah'], ST_SIS.map(s => { const a = S.filter(r => r.status == s); return [uc(s), jmlL(a, 'L'), jmlL(a, 'P'), a.length]; })) + kepala();
    } },
    sis_daftar: { g: 'Data siswa', n: 'Daftar siswa', iz: 'siswa.lihat', f: ['jen', 'kelas', 'st'], st: ST_SIS.map(s => [s, uc(s)]), o: 'landscape', async buat(F) {
      const L = (await ambilSiswa(F)).filter(r => !F.st || r.status == F.st);
      return judul('DAFTAR SISWA', [F.jen, F.kelas && 'Kelas ' + F.kelas, F.st && 'Status ' + F.st]) + tbl(['Nama', 'L/P', 'NIS', 'NISN', 'Tempat, tgl lahir', 'Jenjang', 'Kelas', 'Orang tua', 'No. HP', 'Status', 'Moda pembelajaran'],
        L.map(r => [r.nama, r.jk, r.nis, r.nisn, ttl(r), r.jenjang, r.kelas, [r.ayah, r.ibu].filter(Boolean).join(' / '), r.hp, r.status, MODA[r.moda] || ''])) + `<p>Jumlah: ${L.length} siswa</p>` + kepala();
    } },
    sis_mutasi: { g: 'Data siswa', n: 'Mutasi siswa (pindah, lulus, nonaktif)', iz: 'siswa.lihat', f: ['jen', 'st', 'tgl'], st: ST_SIS.filter(s => s != 'aktif').map(s => [s, uc(s)]), tgl: 'Tanggal status dari', o: 'landscape', async buat(F) {
      const L = (await ambilSiswa(F)).filter(r => r.status != 'aktif' && (!F.st || r.status == F.st) && dalam(r.tgl_status, F)).sort((a, b) => dd(a.tgl_status).localeCompare(dd(b.tgl_status)));
      return judul('LAPORAN MUTASI SISWA', [F.jen, F.st && uc(F.st), periode(F)]) + tbl(['Nama', 'NISN', 'Jenjang', 'Kelas', 'Status', 'Tanggal', 'Keterangan'], L.map(r => [r.nama, r.nisn, r.jenjang, r.kelas, uc(r.status), tg(r.tgl_status), r.catatan])) + `<p>Jumlah: ${L.length} siswa</p>` + kepala();
    } },
    sis_lengkap: { g: 'Data siswa', n: 'Kelengkapan data siswa', iz: 'siswa.lihat', f: ['jen', 'kelas'], o: 'landscape', async buat(F) {
      const C = [['nisn', 'NISN'], ['nik', 'NIK'], ['tgl_lahir', 'Tgl lahir'], ['jk', 'L/P'], ['ayah', 'Ayah'], ['ibu', 'Ibu'], ['alamat', 'Alamat'], ['hp', 'No. HP']];
      const R = (await ambilSiswa(F)).filter(r => r.status == 'aktif'), L = R.map(r => [r, C.filter(([k]) => !String(r[k] || '').trim()).map(c => c[1])]).filter(x => x[1].length);
      return judul('SISWA AKTIF DENGAN DATA BELUM LENGKAP', [F.jen, F.kelas && 'Kelas ' + F.kelas]) + tbl(['Nama', 'Jenjang', 'Kelas', 'Data yang masih kosong'], L.map(([r, k]) => [r.nama, r.jenjang, r.kelas, k.join(', ')])) + `<p>${L.length} dari ${R.length} siswa aktif perlu dilengkapi.</p>` + kepala();
    } },

    sur_register: { g: 'Surat', n: 'Register surat keluar', iz: 'surat.lihat', f: ['tgl'], tgl: 'Tanggal surat dari', o: 'landscape', async buat(F) {
      const thn = y => +String(y || '').slice(0, 4), a = thn(F.d) || thn(F.s) || new Date().getFullYear(), b = thn(F.s) || a, th = []; for (let y = Math.min(a, b); y <= Math.max(a, b) && th.length < 5; y++) th.push(y);
      let L = []; for (const y of th) L = L.concat(await api('surat?tahun=' + y)); L = L.filter(r => dalam(r.tgl_surat, F) || (!F.d && !F.s)).sort((x, y) => dd(x.tgl_surat).localeCompare(dd(y.tgl_surat)) || x.id - y.id);
      const J = [...new Set(L.map(r => r.jenis))];
      return judul('REGISTER SURAT KELUAR', [F.d || F.s ? periode(F) : 'Tahun ' + th[0]]) + tbl(['Nomor surat', 'Jenis', 'Tanggal', 'Nama / perihal', 'Petugas'], L.map(r => [r.nomor, uc(r.jenis), tg(r.tgl_surat), r.nama, r.oleh]))
        + `<p>Jumlah: ${L.length} surat` + (J.length ? ' (' + J.map(j => uc(j) + ' ' + L.filter(r => r.jenis == j).length).join(', ') + ')' : '') + '</p>' + kepala();
    } },

    lul_rekap: { g: 'Lulusan', n: 'Rekap lulusan per tahun', iz: 'lulusan.lihat', f: ['jen'], async buat(F) {
      const L = await ambilLulusan({ ...F, th: '' }), ths = [...new Set(L.map(r => r.tahun_lulus).filter(Boolean))].sort((a, b) => b - a), pk = r => r.status == 'sudah diambil', baris = [];
      ths.forEach(t => JEN.forEach(j => { const a = L.filter(r => r.tahun_lulus == t && r.jenjang == j); if (a.length) baris.push([t, j, a.length, a.filter(r => r.status == 'ijazah tercetak').length, a.filter(pk).length, a.filter(r => !pk(r) && r.status != 'duplikat').length]); }));
      return judul('REKAPITULASI LULUSAN PER TAHUN', [F.jen]) + tbl(['Tahun lulus', 'Jenjang', 'Jumlah lulusan', 'Ijazah tercetak', 'Sudah diambil', 'Belum diambil'], baris, ['JUMLAH', '', ...[2, 3, 4, 5].map(i => baris.reduce((s, b) => s + b[i], 0))]) + kepala();
    } },
    lul_belum: { g: 'Lulusan', n: 'Ijazah belum diambil', iz: 'lulusan.lihat', f: ['jen', 'th'], o: 'landscape', async buat(F) {
      const L = (await ambilLulusan(F)).filter(r => r.status != 'sudah diambil' && r.status != 'duplikat');
      return judul('DAFTAR IJAZAH BELUM DIAMBIL', [F.th && 'Lulusan ' + F.th, F.jen]) + tbl(['Nama', 'NISN', 'Jenjang', 'Tahun lulus', 'No. ijazah', 'Status', 'Catatan'], L.map(r => [r.nama, r.nisn, r.jenjang, r.tahun_lulus, r.no_ijazah, r.status, r.catatan])) + `<p>Jumlah: ${L.length} ijazah</p>` + kepala();
    } },

    aud_log: { g: 'Aktivitas', n: 'Riwayat perubahan data', iz: 'riwayat.lihat', f: ['tgl'], tgl: 'Tanggal dari', o: 'landscape', async buat(F) {
      const L = (await api('audit?tabel=&aksi=&q=')).filter(x => dalam(dlok(x.waktu), F));
      return judul('RIWAYAT PERUBAHAN DATA', [periode(F), 'maksimal 300 catatan terbaru']) + tbl(['Waktu', 'Data', 'Aksi', 'Nama', 'Oleh', 'Rincian'], L.map(x => [new Date(x.waktu).toLocaleString('id-ID'), (AUD_T[x.tabel] || x.tabel), (AUD_A[x.aksi] || x.aksi), x.nama, x.oleh, audRinci(x.detail)])) + `<p>Jumlah: ${L.length} catatan</p>` + kepala();
    } },
  };

  const filt = f => f.f || [];
  const ui = () => { // tampilkan hanya isian yang dipakai laporan terpilih
    const j = $('#lj').value, d = D[j], baru = !!d, tampil = (id, on) => { const e = $(id); if (e) (e.closest('label') || e).hidden = !on; };
    tampil('#lt', baru ? filt(d).includes('th') : true); tampil('#lp', baru ? filt(d).includes('jen') : true);
    tampil('#lta', baru && filt(d).includes('ta')); tampil('#lkl', baru && filt(d).includes('kelas')); tampil('#lst', baru && filt(d).includes('st'));
    tampil('#ld', baru ? filt(d).includes('tgl') : true); tampil('#ls', baru ? filt(d).includes('tgl') : true);
    $('#ld-l').textContent = baru && d.tgl ? d.tgl : 'Diambil dari';
    if (baru && d.st) $('#lst').innerHTML = '<option value="">Semua status</option>' + d.st.map(([v, l]) => `<option value="${v}">${E(l)}</option>`).join('');
    if (baru && filt(d).includes('ta')) spmb().then(x => { const v = $('#lta').value, t = x.tahun || []; $('#lta').innerHTML = t.map(a => `<option ${a == v ? 'selected' : ''}>${E(a)}</option>`).join('') || '<option value="">(belum ada data)</option>'; }).catch(() => {});
  };
  const siapkan = () => {
    const s = $('#lj');
    if (!$('#lj optgroup')) { const g = document.createElement('optgroup'); g.label = 'Ijazah & Blanko'; [...s.options].forEach(o => g.appendChild(o)); s.appendChild(g); }
    s.querySelectorAll('optgroup[data-baru]').forEach(g => g.remove());
    const grup = {}; Object.entries(D).forEach(([k, d]) => { if (can(d.iz)) (grup[d.g] = grup[d.g] || []).push([k, d.n]); });
    Object.entries(grup).forEach(([g, L]) => { const o = document.createElement('optgroup'); o.label = g; o.dataset.baru = 1; L.forEach(([k, n]) => { const p = document.createElement('option'); p.value = k; p.textContent = n; o.appendChild(p); }); s.appendChild(o); });
    ui();
  };
  const buat = async j => {
    const d = D[j], F = { ta: $('#lta').value, jen: $('#lp').value, kelas: $('#lkl').value, st: $('#lst').value, d: $('#ld').value, s: $('#ls').value, th: $('#lt').value };
    O = d.o || 'portrait'; $('#pv').innerHTML = '<p class="mut">Menyusun laporan…</p>';
    try { $('#pv').innerHTML = await d.buat(F); } catch (e) { $('#pv').innerHTML = '<p class="mut">Laporan gagal dibuat.</p>'; throw e; }
  };
  document.addEventListener('DOMContentLoaded', () => {
    const bar = $('#t3 .bar'), tombol = bar.querySelector('button.p');
    tombol.insertAdjacentHTML('beforebegin', `<select id="lta" aria-label="Tahun ajaran" hidden></select><select id="lkl" aria-label="Kelas" hidden><option value="">Semua kelas</option>${SM_KELAS.map(k => `<option>${E(k)}</option>`).join('')}</select><select id="lst" aria-label="Status" hidden></select>`);
    $('#ld').parentElement.firstChild.textContent = ''; $('#ld').insertAdjacentHTML('beforebegin', '<span id="ld-l">Diambil dari</span> ');
    $('#lj').addEventListener('change', ui);
  });
  return { ada: j => !!D[j], buat, siapkan, ui };
})();
