// Upload data siswa dari Word (.docx), PDF, dan gambar JPG/PNG (v5.7). Semua pembacaan terjadi di peramban Anda; berkas tidak dikirim ke server.
// Hasilnya masuk ke alur pratinjau Upload Data Siswa yang sama dengan Excel/CSV, dan tidak ada yang tersimpan sebelum Anda menekan Simpan.
//  - Word: tabel dengan kolom "Nama" dibaca langsung. Tanpa tabel, teksnya dibaca per baris.
//  - PDF: teks dan tabelnya dibaca dengan pdf.js (salinan lokal di /lib). PDF hasil scan dibaca dengan OCR.
//  - Gambar dan PDF scan: OCR (tesseract.js dari CDN jsdelivr, bahasa Indonesia). Hasilnya SELALU ditampilkan dulu untuk diperiksa dan diperbaiki.
const UP = {
  OCR: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
  LANG: 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/ind/4.0.0_best_int',
  H: ['Nama', 'NISN', 'NIK', 'Jenis Kelamin', 'Tempat Lahir', 'Tanggal Lahir', 'Jenjang'], tok: 0, worker: null, pdf: null,
};
const UP_BLN = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
const UP_NAMA = /^nama( lengkap| siswa| peserta didik| murid)?$/i;
const upBaku = s => String(s || '').replace(/\s+/g, ' ').trim();
const upHdr = c => UP_NAMA.test(upBaku(c)) ? 'Nama' : upBaku(c);

// ---------- Word (.docx = zip berisi word/document.xml) ----------
async function upZip(buf, nama) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf); let e = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Berkas tidak valid. Pastikan formatnya .docx (bukan .doc lama).');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const met = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    if (new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)) === nama) {
      const st = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), data = u8.subarray(st, st + csz);
      if (met === 0) return data; if (met !== 8) throw new Error('Format kompresi Word tidak didukung.');
      if (typeof DecompressionStream === 'undefined') throw new Error('Peramban Anda terlalu lama untuk membaca Word. Perbarui peramban, atau simpan data sebagai Excel.');
      const rd = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), bag = []; let tot = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; tot += value.length; if (tot > 30e6) { rd.cancel(); throw new Error('Isi dokumen Word terlalu besar.'); } bag.push(value); }
      const out = new Uint8Array(tot); let o = 0; bag.forEach(b => { out.set(b, o); o += b.length; }); return out;
    }
    p += 46 + nl + xl + cl;
  }
  throw new Error('Isi dokumen Word tidak ditemukan (berkas rusak atau bukan .docx).');
}
async function upDocx(f) {
  const xml = new TextDecoder().decode(await upZip(await f.arrayBuffer(), 'word/document.xml')), doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Isi dokumen Word tidak bisa dibaca.');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', g = (el, t) => [...el.getElementsByTagNameNS(W, t)];
  const dalam = (el, t) => { for (let a = el.parentNode; a; a = a.parentNode) if (a.localName === t) return true; return false; };
  const ptxt = p => { let t = ''; g(p, '*').forEach(x => { if (x.localName === 't') t += x.textContent; else if (x.localName === 'tab' || x.localName === 'br') t += ' '; }); return upBaku(t); };
  const tabel = g(doc, 'tbl').filter(t => !dalam(t, 'tc')).map(t => [...t.childNodes].filter(r => r.localName === 'tr').map(r => {
    const sel = []; [...r.childNodes].filter(c => c.localName === 'tc').forEach(c => {
      sel.push(g(c, 'p').map(ptxt).filter(Boolean).join(' '));
      const gs = g(c, 'gridSpan')[0], span = gs ? +gs.getAttributeNS(W, 'val') || 1 : 1; for (let i = 1; i < Math.min(span, 30); i++) sel.push('');
    }); return sel;
  }));
  const teks = g(doc, 'p').filter(p => !dalam(p, 'tc')).map(ptxt).filter(Boolean);
  return { tabel, teks };
}
function upPilihTabel(tabel) { // gabungkan tabel; baris judul pertama yang memuat "Nama" menjadi header
  const semua = tabel.flat(); const h = semua.findIndex(r => r.some(c => UP_NAMA.test(upBaku(c)))); if (h < 0) return null;
  const head = semua[h].map(upHdr), rows = [{ v: head, n: 1 }];
  semua.slice(h + 1).forEach((r, i) => { const v = r.map(upBaku); if (!v.some(Boolean) || v.map(upHdr).join('|') === head.join('|')) return; rows.push({ v, n: i + 2 }); });
  return rows;
}

// ---------- PDF ----------
async function upPdfLib() {
  if (UP.pdf) return UP.pdf; let m;
  try { m = await import('/lib/pdf.min.mjs'); } catch (e) { throw new Error('Pembaca PDF gagal dimuat. Muat ulang halaman lalu coba lagi.'); }
  m.GlobalWorkerOptions.workerSrc = '/lib/pdf.worker.min.mjs'; return UP.pdf = m;
}
async function upPdf(f, st) {
  const pdfjs = await upPdfLib(); let doc;
  try { doc = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise; } catch (e) { throw new Error('PDF tidak bisa dibuka (rusak atau dilindungi kata sandi).'); }
  if (doc.numPages > 40) throw new Error('PDF terlalu panjang (' + doc.numPages + ' halaman). Maksimal 40 halaman.');
  const baris = []; let huruf = 0;
  for (let i = 1; i <= doc.numPages; i++) {
    st('Membaca halaman ' + i + ' dari ' + doc.numPages + '...');
    const pg = await doc.getPage(i), tc = await pg.getTextContent(), it = tc.items.filter(x => x.str && x.str.trim()).map(x => ({ s: x.str.trim(), x: x.transform[4], y: x.transform[5], w: x.width || 0 }));
    huruf += it.reduce((a, x) => a + x.s.length, 0);
    it.sort((a, b) => b.y - a.y || a.x - b.x); let cur = null;
    it.forEach(x => { if (cur && Math.abs(cur.y - x.y) <= 3) cur.it.push(x); else baris.push(cur = { y: x.y, it: [x] }); });
  }
  baris.forEach(b => b.it.sort((a, c) => a.x - c.x));
  if (huruf < 20) return { scan: true, doc };
  return { baris: baris.map(b => b.it), doc };
}
function upPdfTabel(L) { // susun kolom dari posisi judul "Nama"; baris lanjutan (teks membungkus) digabung ke baris di atasnya
  const hi = L.findIndex(l => l.some(x => UP_NAMA.test(x.s))); if (hi < 0) return null;
  const kolom = []; L[hi].forEach(x => { const k = kolom[kolom.length - 1]; if (k && x.x - k.akhir < 6) { k.s += ' ' + x.s; k.akhir = x.x + x.w; } else kolom.push({ s: x.s, x: x.x, akhir: x.x + x.w }); });
  const head = kolom.map(k => upHdr(k.s)), ni = head.indexOf('Nama'), rows = [{ v: head, n: 1 }], sama = l => l.length >= 2 && l.map(x => upHdr(x.s)).includes('Nama');
  L.slice(hi + 1).forEach((l, i) => {
    if (sama(l)) return; const v = head.map(() => '');
    l.forEach(x => { let c = 0; kolom.forEach((k, j) => { if (k.x <= x.x + 4) c = j; }); v[c] = (v[c] ? v[c] + ' ' : '') + x.s; });
    if (!v[ni] && rows.length > 1) { const pv = rows[rows.length - 1].v; v.forEach((t, j) => { if (t) pv[j] = (pv[j] ? pv[j] + ' ' : '') + t; }); return; }
    if (v[ni]) rows.push({ v, n: i + 2 });
  });
  return rows.length > 1 ? rows : null;
}

// ---------- gambar dan OCR ----------
function upMuatOcr() {
  return window.Tesseract ? Promise.resolve() : new Promise((ok, no) => { const x = document.createElement('script'); x.src = UP.OCR; x.onload = ok; x.onerror = () => no(new Error('Pustaka pembaca gambar (OCR) gagal dimuat. Periksa koneksi internet, atau unggah Excel/Word/PDF berisi teks.')); document.head.appendChild(x); });
}
async function upKanvas(src) { // gambar -> kanvas keabuan, lebar 1800-3000 px agar tulisan kecil terbaca
  const bm = src instanceof Blob ? await createImageBitmap(src) : null, w0 = bm ? bm.width : src.width, h0 = bm ? bm.height : src.height;
  const k = Math.min(3000 / w0, Math.max(1800 / w0, 1)), c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); try { x.filter = 'grayscale(1) contrast(1.25)'; } catch (e) {}
  x.drawImage(bm || src, 0, 0, c.width, c.height); if (bm && bm.close) bm.close(); return c;
}
async function upOcr(kanvasList, st, tok) {
  await upMuatOcr(); st('Menyiapkan pembaca bahasa Indonesia (unduhan pertama kali agak lama)...');
  const w = UP.worker = await Tesseract.createWorker('ind', 1, { langPath: UP.LANG, logger: m => { if (tok === UP.tok && m.status === 'recognizing text') st('Membaca tulisan... ' + Math.round(m.progress * 100) + '%'); } });
  try {
    await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }); let t = '';
    for (let i = 0; i < kanvasList.length; i++) { if (tok !== UP.tok) return ''; if (kanvasList.length > 1) st('Membaca gambar ' + (i + 1) + ' dari ' + kanvasList.length + '...'); t += (await w.recognize(kanvasList[i])).data.text + '\n'; }
    return t;
  } finally { UP.worker = null; try { await w.terminate(); } catch (e) {} }
}

// ---------- teks bebas -> baris siswa ----------
function upParse(teks) {
  const hasil = [], semua = String(teks).split(/\r?\n/).map(l => l.replace(/[|¦_\[\]{}]/g, ' ').replace(/\s+/g, ' ').trim()).filter(l => l.length >= 5);
  const P = [];
  semua.forEach(ln => {
    if (/^(no\.?|nama|daftar|data|kelas|jenis|nisn|tempat|tanggal)\b/i.test(ln) && !/\d{8,}/.test(ln)) return;
    ln = ln.replace(/^\d{1,3}[.)]?\s+(?=\S)/, ''); let nik = '', nisn = '', tgl = '', jk = '', jen = '';
    ln = ln.replace(/\b(nisn|nik|nis)\s*[:.\-]?\s*(?=\d)/gi, ''); // buang label di depan angka
    ln = ln.replace(/\b\d{16}\b/, m => { nik = m; return '\u0001'; }).replace(/\b\d{10}\b/, m => { nisn = m; return '\u0001'; });
    const bl = UP_BLN.join('|'), d = new RegExp('\\b(\\d{1,2})\\s*[-/.]\\s*(\\d{1,2})\\s*[-/.]\\s*(\\d{4})\\b|\\b(\\d{4})-(\\d{2})-(\\d{2})\\b|\\b(\\d{1,2})\\s+(' + bl + ')\\s+(\\d{4})\\b', 'i');
    ln = ln.replace(d, (m, a, b, c, y2, m2, d2, e, f, g) => { const p = n => String(n).padStart(2, '0'); tgl = a ? p(a) + '-' + p(b) + '-' + c : y2 ? d2 + '-' + m2 + '-' + y2 : p(e) + '-' + p(UP_BLN.indexOf(f.toLowerCase()) + 1) + '-' + g; return '\u0002'; });
    ln = ln.replace(/\bpaket\s*([ABC])\b/i, (m, x) => { jen = 'Paket ' + x.toUpperCase(); return '\u0004'; });
    ln = ln.replace(/\b(laki[- ]?laki|pria)\b/i, () => { jk = 'L'; return '\u0003'; }).replace(/\b(perempuan|wanita)\b/i, () => { jk = 'P'; return '\u0003'; });
    if (!jk) ln = ln.replace(/(?<![\w.])([LP])(?![\w.])/, (m, x) => { jk = x; return '\u0003'; });
    let tmp = ''; // pola "Tempat, tanggal": kata tepat sebelum koma + tanggal adalah tempat lahir (dua kata bila diawali Kab./Kota/dsb.)
    ln = ln.replace(/(?:^|\s)((?:(?:kab\.?|kabupaten|kota|jakarta|bandar|batang|tanjung|bukit|sungai|pulau)\s+)?[A-Za-z][A-Za-z.'-]*)\s*,\s*(?=\u0002)/i, (m, t) => { tmp = t.trim(); return ' '; });
    P.push({ ln, nik, nisn, tgl, jk, jen, tmp, id: !!(nik || nisn || tgl || jk) });
  });
  const adaId = P.some(p => p.id);
  P.forEach(p => {
    if (adaId && !p.id) return;
    const segs = p.ln.split(/[\u0001-\u0004]/).map(s => s.replace(/^[\s,.;:-]+|[\s,;:-]+$/g, '')).filter(s => /[A-Za-z]{2}/.test(s));
    if (!segs.length && !p.tmp) return; let nama = segs[0] || '', tempat = p.tmp || '';
    if (p.tmp) { /* tempat sudah pasti; nama = segmen pertama (bisa kosong bila OCR gagal membacanya) */ }
    else if (segs.length > 1) tempat = segs[segs.length - 1];
    else if (p.tgl) { const w = nama.split(' '); if (w.length >= 3) { tempat = w.pop(); nama = w.join(' '); } }
    if (!adaId && (!nama || nama.split(' ').length > 6 || /[.:]$/.test(nama))) return; // tanpa pengenal: hanya baris pendek mirip nama
    nama = nama.replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim(); // nama tidak berisi angka (sisa garis tabel/nomor yang terbaca OCR)
    hasil.push([nama, p.nisn, p.nik, p.jk, tempat, p.tgl, p.jen]);
  });
  return hasil;
}
const upCsv = rows => rows.map(r => r.map(c => /[;"\n]/.test(c) ? '"' + String(c).replace(/"/g, '""') + '"' : c).join(';')).join('\r\n');

// ---------- dialog periksa hasil ----------
function upDialog() {
  if ($('#up-d')) return;
  document.body.insertAdjacentHTML('beforeend', `<dialog id="up-d" style="max-width:1000px;width:min(1000px,96vw)"><h3 style="margin:0 0 4px;font-size:16px">Periksa hasil pembacaan berkas</h3>
<div id="up-st" style="font-size:13px;color:var(--mut);margin-bottom:8px"></div>
<div style="display:flex;gap:12px;flex-wrap:wrap"><img id="up-img" alt="Gambar yang diunggah" hidden style="max-width:min(420px,100%);max-height:50vh;object-fit:contain;border:1px solid var(--line);border-radius:6px;background:#fff">
<div style="flex:1;min-width:280px"><textarea id="up-ta" spellcheck="false" style="width:100%;height:50vh;font:12.5px/1.5 ui-monospace,Menlo,Consolas,monospace;white-space:pre" wrap="off"></textarea></div></div>
<p style="font-size:12.5px;color:var(--mut);margin:8px 0 0">Satu siswa per baris, kolom dipisah titik koma (;). Baris pertama adalah judul kolom. Perbaiki tulisan yang salah terbaca, hapus baris yang bukan siswa, lalu lanjut. Hasil belum disimpan sebelum Anda menekan Simpan di pratinjau berikutnya.</p>
<div class="bar" style="margin:12px 0 0;justify-content:end"><button type="button" onclick="upBatal()">Batal</button><button type="button" class="p" id="up-ok" onclick="upLanjut()" disabled>Lanjut ke pratinjau</button></div></dialog>`);
  $('#up-d').addEventListener('close', () => { UP.tok++; if (UP.worker) { try { UP.worker.terminate(); } catch (e) {} UP.worker = null; } const i = $('#up-img'); if (i.src) URL.revokeObjectURL(i.src); i.removeAttribute('src'); });
}
function upBatal() { $('#up-d').close(); }
function upTampil(f, tok, gambar) { upDialog(); $('#up-ta').value = ''; $('#up-ok').disabled = true; $('#up-st').textContent = f.name; const i = $('#up-img'); i.hidden = !gambar; if (gambar) i.src = URL.createObjectURL(f); if (!$('#up-d').open) $('#up-d').showModal(); }
function upIsi(f, rows, tok, catatan, head) {
  if (tok !== UP.tok) return;
  $('#up-ta').value = upCsv([head || UP.H, ...rows]); $('#up-ok').disabled = false;
  $('#up-st').textContent = f.name + ' • ' + rows.length + ' baris terbaca' + (catatan ? '. ' + catatan : '') + (rows.length ? '' : '. Tidak ada baris siswa yang terbaca; coba foto yang lebih jelas atau pakai Excel.');
}
function upLanjut() {
  const rows = ksBacaCsv($('#up-ta').value), nama = $('#up-st').textContent.split(' • ')[0]; $('#up-d').close(); ksSiapkan(rows, nama);
}

// ---------- pintu masuk dari ksBerkas ----------
async function ksBacaLain(f) {
  if (f.size > 20e6) return alert('Berkas terlalu besar (' + (f.size / 1e6).toFixed(1) + ' MB). Maksimal 20 MB.');
  const nm = (f.name || '').toLowerCase(), tok = ++UP.tok, st = t => { if (tok === UP.tok) $('#up-st').textContent = f.name + ' • ' + t; };
  try {
    if (/\.docx$/.test(nm)) {
      const d = await upDocx(f), rows = upPilihTabel(d.tabel);
      if (rows) return ksSiapkan(rows, f.name);
      upTampil(f, tok, false); return upIsi(f, upParse(d.teks.join('\n')), tok, 'Tabel dengan kolom "Nama" tidak ditemukan, jadi dibaca dari teks per baris');
    }
    if (/\.pdf$/.test(nm)) {
      upTampil(f, tok, false); st('Membuka PDF...'); const r = await upPdf(f, st); if (tok !== UP.tok) return;
      if (!r.scan) {
        const rows = upPdfTabel(r.baris); // tabel: semua kolom ikut apa adanya (alias judul dikenali server seperti Excel)
        if (rows) return upIsi(f, rows.slice(1).map(x => x.v), tok, 'Tabel PDF dibaca per kolom. Teks yang membungkus ke baris berikutnya digabung otomatis, periksa hasilnya', rows[0].v);
        return upIsi(f, upParse(r.baris.map(l => l.map(x => x.s).join(' ')).join('\n')), tok, 'Judul kolom "Nama" tidak ditemukan, jadi dibaca per baris');
      }
      st('PDF berupa hasil scan, dibaca dengan OCR...'); const k = [];
      for (let i = 1; i <= Math.min(r.doc.numPages, 10); i++) { const pg = await r.doc.getPage(i), vp = pg.getViewport({ scale: 2.2 }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; k.push(c); }
      return upIsi(f, upParse(await upOcr(k, st, tok)), tok, 'Hasil OCR, periksa dengan teliti' + (r.doc.numPages > 10 ? ' (hanya 10 halaman pertama dibaca)' : ''));
    }
    upTampil(f, tok, true); st('Menyiapkan gambar...');
    const kv = await upKanvas(f); return upIsi(f, upParse(await upOcr([kv], st, tok)), tok, 'Hasil OCR, periksa dengan teliti');
  } catch (e) { if (tok === UP.tok) { if ($('#up-d') && $('#up-d').open) $('#up-d').close(); alert(e.message || 'Berkas gagal dibaca'); } }
}
