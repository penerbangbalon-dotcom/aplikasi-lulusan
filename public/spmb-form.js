// Pembuat Formulir Pendaftaran Peserta Didik Baru PKBM Nurul Islam (Paket A/SD, B/SMP, C/SMA).
// Fungsi murni (tidak menyentuh DOM) supaya mudah diuji dan dipakai ulang oleh spmb.js. Tersedia sebagai window.SMFORM.
(function (g) {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const AGAMA = ['Islam', 'Kristen Protestan', 'Katolik', 'Hindu', 'Budha'];
  const TINGGAL = ['Bersama Orangtua', 'Bersama Wali'];
  const DIDIK = ['Tidak Sekolah', 'TK', 'SD', 'SMP', 'SMA', 'D1', 'D2', 'D3', 'S1'];
  const JARAK = ['Kurang dari 1 Kilometer', 'Lebih dari 1 Kilometer'];

  // Warna dan sedikit perbedaan teks tiap paket, mengikuti formulir asli (PDF).
  const PAKET = {
    'Paket A': { warna: '#FF0000', label: 'PAKET A/SD', desa: 'Kelurahan', email: 'E-Mail Aktif*', dapodik: 'DAPODIK', anak: 'Anak ke-', tint: '#F8D7DA' },
    'Paket B': { warna: '#00B0F0', label: 'PAKET B/SMP', desa: 'Kelurahan', email: 'E-Mail Aktif', dapodik: 'DAPODIK', anak: 'Anak ke-', tint: '#B7DEE8' },
    'Paket C': { warna: '#FFFF00', label: 'PAKET C/SMA', desa: 'Kelurahan/Desa', email: 'E-Mail Aktif*', dapodik: 'DAPODIKDAS', anak: 'Anak ke', tint: '#FFFF00' },
  };
  const KOP = {
    yayasan: 'YAYASAN NURUL ISLAM SINDANGPALAY', lembaga: 'PUSAT KEGIATAN BELAJAR MASYARAKAT (PKBM)', nama: 'NURUL ISLAM', npsn: 'NPSN : P9934650',
    sk: 'SK Kemenhukum No : AHU-0011701.AH.01.04',
    izin: 'Ijin Operasional No. 503/3278/23/IMPBM/VIII/DPMPTSP/2020-No. SK. Penyelenggaraan : 421.9/SK-IO-PKBM-001.2/PAUD-DIKMAS',
    alamat: 'Dusun Sindangpalay RT. 009 RW. 003 Desa Pasirmukti Kec. Telagasari Kab. Karawang : 41381',
  };

  // ---------- alamat satu baris -> RT, RW, dusun, desa, kecamatan (tebakan awal; bisa dikoreksi di dialog Lengkapi data) ----------
  function pecahAlamat(a) {
    a = String(a || '').replace(/\s+/g, ' ').trim();
    const o = { jalan: '', rt: '', rw: '', dusun: '', kelurahan: '', kecamatan: '' };
    if (!a) return o;
    const s = a;
    let m = s.match(/\bRT\s*\.?\s*\/?\s*RW\s*\.?\s*:?\s*(\d{1,3})\s*[\/-]\s*(\d{1,3})/i);
    if (m) { o.rt = m[1]; o.rw = m[2]; } else {
      m = s.match(/\bRT\s*\.?\s*:?\s*(\d{1,3})/i); if (m) o.rt = m[1];
      m = s.match(/\bRW\s*\.?\s*:?\s*(\d{1,3})/i); if (m) o.rw = m[1];
    }
    const iRT = s.search(/\bRT\s*\.?\s*[:\/]?\s*(RW|\d)/i);
    let depan = iRT > 0 ? s.slice(0, iRT) : '', belakang = iRT >= 0 ? s.slice(iRT) : s;
    belakang = belakang.replace(/\bRT\s*\.?\s*\/?\s*RW\s*\.?\s*:?\s*\d{1,3}\s*[\/-]\s*\d{1,3}/i, ' ').replace(/\bRT\s*\.?\s*:?\s*\d{1,3}/i, ' ').replace(/\bRW\s*\.?\s*:?\s*\d{1,3}/i, ' ').replace(/^[\s,\/-]+/, '');
    const ambil = (re, t) => { const x = t.match(re); return x ? x[1].trim().replace(/[,.\s]+$/, '') : ''; };
    const stop = '(?=\\s+(?:Kec(?:amatan)?\\b|Kc\\b|Kab(?:upaten)?\\b|Kota\\b|Prov\\b|Kode\\b)|,|$)';
    o.kelurahan = ambil(new RegExp('\\b(?:Desa|Dasa|Des\\.|Kelurahan|Kel\\.?)\\s*\\.?\\s*:?\\s*(.+?)' + stop, 'i'), belakang || s);
    o.kecamatan = ambil(/\b(?:Kec(?:amatan)?|Kc)\s*\.?\s*:?\s*(.+?)(?=\s+(?:Kab(?:upaten)?\b|Kota\b|Prov\b)|,|$)/i, belakang || s);
    if (!depan) { const k = s.search(/\b(Desa|Dasa|Kelurahan|Kel\.|Kec(?:amatan)?\b)/i); depan = k > 0 ? s.slice(0, k) : (o.kelurahan || o.kecamatan ? '' : s); }
    depan = depan.replace(/[,\s]+$/, '').trim();
    o.jalan = depan;
    const d = depan.match(/^(?:Dusun|Dsn\.?|Kampung|Kp\.?)\s*\.?\s*(.+)$/i); if (d) o.dusun = d[1].trim();
    return o;
  }

  const digits = s => String(s == null ? '' : s).replace(/\D/g, '');
  const grup4 = s => { s = String(s == null ? '' : s).trim(); const d = digits(s); return d && d.length === s.replace(/[\s-]/g, '').length ? d.replace(/(\d{4})(?=\d)/g, '$1-') : s; };
  const up = s => String(s == null ? '' : s).trim().toUpperCase();
  const tglKotak = s => /^\d{4}-\d{2}-\d{2}/.test(s || '') ? s.slice(8, 10) + s.slice(5, 7) + s.slice(0, 4) : '';
  const hariDari = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? HARI[new Date(+m[1], +m[2] - 1, +m[3]).getDay()] : ''; };
  const dua = v => { v = String(v == null ? '' : v).trim().replace(/^0+(?=\d)/, ''); return v.length < 2 && v ? v.padStart(2, '0') : v; };   // "004" -> "04"
  const TA = t => { const m = /^(\d{4})\/(\d{4})$/.exec(t || ''); return m ? m[1] + ' /' + m[2] : '2026 /2027'; };

  // ---------- data siswa -> isian formulir. Isian khusus (r.tambahan) menang atas hasil tebakan dari alamat ----------
  function smIsi(r) {
    r = r || {};
    const t = r.tambahan || {}, a = pecahAlamat(r.alamat), P = (k, d) => t[k] != null && t[k] !== '' ? String(t[k]) : (d || '');
    const ortu = (p, nama, kerja) => ({ nama: up(nama), tahun: P(p + '_tahun_lahir'), didik: P(p + '_pendidikan'), kerja: up(kerja), hasil: P(p + '_penghasilan'), khusus: P(p + '_kebutuhan') });
    return {
      hari: hariDari(r.tgl_daftar), tglDaftar: tglKotak(r.tgl_daftar), no: r.no_urut ? String(r.no_urut).padStart(3, '0') : '',
      nama: up(r.nama), jk: r.jk == 'L' ? 'Laki-laki' : r.jk == 'P' ? 'Perempuan' : '', nisn: r.nisn || '', tempat: up(r.tempat_lahir), tglLahir: tglKotak(r.tgl_lahir),
      nik: grup4(r.nik), agama: P('agama'), khusus: up(P('kebutuhan_khusus')), alamat: up(a.jalan || r.alamat),
      rt: dua(P('rt', a.rt)), rw: dua(P('rw', a.rw)), dusun: up(P('dusun', a.dusun)), kel: up(P('kelurahan', a.kelurahan)), kec: up(P('kecamatan', a.kecamatan)), pos: digits(P('kode_pos')),
      tinggal: P('jenis_tinggal'), alat: up(P('alat_transportasi')), hpOrtu: grup4(r.hp_ortu), hpSiswa: grup4(r.hp_siswa), email: P('email'), ujian: P('no_peserta_ujian'),
      kip: r.kip || '', noKip: P('no_kip'), ayah: ortu('ayah', r.ayah, r.pekerjaan_ayah), ibu: ortu('ibu', r.ibu, r.pekerjaan_ibu),
      bb: r.bb ? r.bb + ' kg' : '', tb: r.tb ? r.tb + ' cm' : '', jarak: P('jarak'), waktu: up(P('waktu_tempuh')), saudara: P('jml_saudara'), anak: r.anak_ke ? String(r.anak_ke) : '',
      asal: up(r.asal_sekolah), lulus: r.tahun_lulus ? String(r.tahun_lulus) : '',
    };
  }

  // ---------- potongan HTML (hanya tabel dan gaya inline, supaya sama di layar, cetak PDF, JPG, dan Word) ----------
  const F = 'font-family:Arial,Helvetica,sans-serif;';
  const BOX = F + 'border:1px solid #000;width:17px;height:15px;text-align:center;font-size:9pt;font-weight:bold;padding:0;line-height:13px;';
  // satu tabel kotak berkelompok, mis. [2,2,4] untuk tanggal. Satu tabel saja per baris (tabel yang bersebelahan bisa menyatu di Word).
  const kotak = (grup, s, sisip) => {
    s = String(s || '').replace(/\s/g, ''); let i = 0, h = '<table cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:0;width:auto"><tr>';
    grup.forEach((n, gi) => { if (gi) h += '<td style="border:0;width:11px;padding:0">&nbsp;</td>'; for (let j = 0; j < n; j++) h += `<td style="${BOX}">${esc(s[i++] || '') || '&nbsp;'}</td>`; });
    return h + (sisip || '') + '</tr></table>';
  };
  // pilihan "A/B **)": yang tidak dipilih dicoret (bila belum ada pilihan, tidak ada yang dicoret)
  const opsi = (daftar, pilih) => daftar.map(x => pilih && x !== pilih ? `<s>${esc(x)}</s>` : esc(x)).join('/');
  const TD = (st, h, at) => `<td ${at || ''} style="${F}border:0;padding:1px 4px;font-size:9pt;line-height:1.2;vertical-align:middle;${st || ''}">${h}</td>`;
  const abu = '#D9D9D9';

  // satu baris biasa: nomor, label (gabungan 2 kolom), titik dua, isian
  function baris(no, label, isi, abuAbu, o) {
    o = o || {}; const bg = abuAbu ? abu : '#fff', b = `background:${bg};`, at = `bgcolor="${bg}"`;
    return `<tr style="height:19px">${TD(b + 'text-align:right;padding-right:5px;', no ? no + '.' : '', at)}${TD(b + (o.tint ? `background:${o.tint};` : ''), label, `colspan="2" ${o.tint ? `bgcolor="${o.tint}"` : at}`)}${TD(b + 'text-align:center;', ':', at)}${TD(b, isi, at)}</tr>`;
  }
  const sub = (huruf, label, isi, abuAbu) => { const bg = abuAbu ? abu : '#fff', at = `bgcolor="${bg}"`; return `${TD(`background:${bg};`, huruf + '. ' + label, at)}${TD(`background:${bg};text-align:center;`, ':', at)}${TD(`background:${bg};`, isi, at)}`; };

  function blokOrtu(no, judul, d, o) {
    const kosong = !!o.kosong, p = (x) => esc(x);
    const L = [
      ['a', 'Nama', p(d.nama)],
      ['b', 'Tahun Lahir', kotak([4], d.tahun)],
      ['c', 'Jenjang Pendidikan', opsi(DIDIK, kosong ? '' : d.didik) + ' **)'],
      ['d', 'Pekerjaan', p(d.kerja)],
      ['e', 'Penghasilan', p(d.hasil)],
      ['f', 'Kebutuhan Khusus', p(d.khusus)],
    ];
    return L.map((x, i) => `<tr style="height:19px">${i == 0 ? TD('text-align:right;padding-right:5px;vertical-align:middle;', no + '.', 'rowspan="6" bgcolor="#fff"') + TD('', judul, 'rowspan="6" bgcolor="#fff"') : ''}${sub(x[0], x[1], x[2], i % 2 == 0)}</tr>`).join('');
  }

  // Satu halaman formulir. r = data pendaftar (atau { jenjang, kosong:true } untuk formulir kosong). o = { logo, akhir }
  function smFormulir(r, o) {
    o = o || {}; r = r || {}; const kosong = !!r.kosong, j = PAKET[r.jenjang] || PAKET['Paket C'], x = kosong ? smIsi({}) : smIsi(r), e = esc;
    const logo = o.logo ? `<img src="${e(o.logo)}" alt="" style="width:62px;height:62px;object-fit:contain">` : '';
    const kop = `<table cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;margin:0 0 2px;border-bottom:2px solid #444"><tr>
${TD('width:13%;text-align:center;border:0;padding:0 0 2px;', logo, 'width="13%"')}
${TD('width:74%;text-align:center;line-height:1.25;padding:0 0 2px;',
      `<div style="font-size:9pt;font-weight:bold">${KOP.yayasan}</div><div style="font-size:10pt;font-weight:bold">${KOP.lembaga}</div><div style="font-size:15pt;font-weight:bold;line-height:1.1">${KOP.nama}</div>
<div style="font-size:9pt;font-weight:bold">${KOP.npsn}</div><div style="font-size:7pt">${KOP.sk}</div><div style="font-size:5.5pt">${KOP.izin}</div><div style="font-size:7.5pt">${KOP.alamat}</div>`, 'width="74%"')}
${TD('width:13%;border:0;', '&nbsp;', 'width="13%"')}</tr></table>`;
    const judul = `<table cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;margin:4px 0 0"><tr>${TD(`border:1px solid #000;background:${j.warna};text-align:center;font-weight:bold;font-size:9.5pt;padding:3px;`, `FORMULIR PENDAFTARAN PESERTA DIDIK BARU TAHUN PELAJARAN ${TA(kosong ? '' : r.tahun_ajaran)}`, `bgcolor="${j.warna}"`)}</tr></table>`;

    const hariTgl = `<tr style="height:22px">${TD('', `<table cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;margin:0"><tr>${TD('width:38%;padding-left:28px;', 'Hari, Tanggal')}${TD('width:3%;text-align:center;', ':')}${TD(F + 'width:59%;border:1px solid #000;text-align:center;font-weight:bold;', e(x.hari) || '&nbsp;')}</tr></table>`, 'colspan="3"')}${TD('', '&nbsp;')}${TD('', kotak([2, 2, 4], x.tglDaftar))}</tr>`;

    const noDaftar = kotak([3], x.no, `<td style="border:0;width:150px;padding:0">&nbsp;</td><td style="${F}border:1px solid #000;background:${j.warna};font-weight:bold;font-size:9pt;text-align:center;padding:1px 14px;white-space:nowrap" bgcolor="${j.warna}">${j.label}</td>`);
    const saudara = `<table cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:0;width:auto"><tr><td style="${F}border:1px solid #000;width:62px;height:15px;text-align:center;font-size:8.5pt">${e(x.saudara) || '&nbsp;'}</td><td style="${F}border:0;width:14px">&nbsp;</td><td style="${F}border:1px solid #000;padding:1px 10px;font-size:8.5pt;white-space:nowrap">${j.anak}</td><td style="${F}border:1px solid #000;width:62px;text-align:center;font-size:8.5pt">${e(x.anak) || '&nbsp;'}</td></tr></table>`;
    const asal = `<table cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;margin:0;border:1px solid #000"><tr><td style="${F}border:0;width:76%;padding:1px 4px;font-size:8.5pt;height:15px">${e(x.asal) || '&nbsp;'}</td><td style="${F}border:0;width:4%;text-align:center;font-size:9pt">/</td><td style="${F}border:0;width:20%;padding:1px 4px;font-size:8.5pt;text-align:center">${e(x.lulus) || '&nbsp;'}</td></tr></table>`;
    const pil = (L, v) => opsi(L, kosong ? '' : v) + ' **)';

    const rows = [
      baris(1, 'Nomor Pendaftaran', noDaftar, true),
      baris(2, 'Nama', `<b>${e(x.nama)}</b>`, false),
      baris(3, 'Jenis Kelamin', pil(['Laki-laki', 'Perempuan'], x.jk), true),
      baris(4, 'NISN', e(x.nisn), false),
      baris(5, 'Tempat Lahir', e(x.tempat), true),
      baris(6, 'Tanggal Lahir', kotak([2, 2, 4], x.tglLahir), false),
      baris(7, 'NIK *)', e(x.nik), true),
      baris(8, 'Agama', pil(AGAMA, x.agama), false),
      baris(9, 'Kebutuhan Khusus', e(x.khusus), true),
      baris(10, 'Alamat', e(x.alamat), false),
      baris(11, 'RT', kotak([2], x.rt), true),
      baris(12, 'RW', kotak([2], x.rw), false),
      baris(13, 'Dusun', e(x.dusun), true),
      baris(14, j.desa, e(x.kel), false),
      baris(15, 'Kecamatan', e(x.kec), true),
      baris(16, 'Kode Pos', kotak([5], x.pos), false),
      baris(17, 'Jenis Tinggal', pil(TINGGAL, x.tinggal), true),
      baris(18, 'Alat Transportasi', e(x.alat), false),
      baris(19, 'No. HP Orangtua/ Wali/ Saudara*)', e(x.hpOrtu), true),
      baris(20, 'No.HP Peserta Didik *)', e(x.hpSiswa), false),
      baris(21, j.email, e(x.email), true),
      baris(22, 'No. Peserta Ujian', e(x.ujian), false),
      baris(23, 'Penerima KIP', opsi(['Ya', 'Tidak'], kosong ? '' : x.kip) + ' **)', true),
      baris(24, 'No. KIP', e(x.noKip), false),
      blokOrtu(25, 'Data Ayah', x.ayah, { kosong }),
      blokOrtu(26, 'Data Ibu', x.ibu, { kosong }),
      baris(27, 'Berat Badan', e(x.bb), true),
      baris(28, 'Tinggi Badan', e(x.tb), false),
      baris(29, 'Jarak Rumah ke Sekolah', pil(JARAK, x.jarak), true),
      baris(30, 'Waktu Tempuh ke Sekolah', e(x.waktu), false),
      baris(31, 'Jumlah Saudara Kandung', saudara, true),
      baris(32, 'Asal Sekolah / Lulusan Tahun', asal, false, { tint: j.tint }),
    ].join('');
    const utama = `<table cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;table-layout:fixed;margin:0;border:1px solid #000">
<colgroup><col style="width:5%"><col style="width:19%"><col style="width:19%"><col style="width:2%"><col style="width:55%"></colgroup>${hariTgl}${rows}</table>`;
    const kaki = `<table cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;margin:3px 0 0"><tr>
<td style="${F}border:0;width:64%;padding:0;font-size:7pt;line-height:1.35;vertical-align:top">Keterangan:<br>Formulir pendaftaran sesuai dengan data isian ${j.dapodik}. Jadi, supaya diisi dengan lengkap.<br>Tulis dengan huruf kapital!<br>&nbsp;&nbsp;&nbsp;*) Setiap empat digit angka dipisahkan dengan garis hubung [ - ].<br>&nbsp;&nbsp;&nbsp;**) Coret yang tidak perlu!</td>
<td style="${F}border:0;width:36%;padding:0;font-size:7.5pt;text-align:center;vertical-align:top">Pemohon<div style="height:34px">&nbsp;</div><div style="border-bottom:1px dotted #000;font-weight:bold;font-size:7.5pt;padding-bottom:1px">${e(x.nama) || '&nbsp;'}</div></td></tr></table>`;
    return `<div style="${F}page-break-after:${o.akhir ? 'auto' : 'always'}">${kop}${judul}${utama}${kaki}</div>`;
  }

  g.SMFORM = { smFormulir, smIsi, pecahAlamat, grup4, PAKET, AGAMA, TINGGAL, DIDIK, JARAK, KOP };
  if (typeof module !== 'undefined' && module.exports) module.exports = g.SMFORM;
})(typeof window !== 'undefined' ? window : globalThis);
