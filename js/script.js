'use strict';
/* ===== Helper ===== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rp = n => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage penuh/diblokir */ } }
};
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };

/* Validasi formulir: tampilkan / hapus pesan error di bawah input */
function setError(input, msg) {
  const box = input.closest('.field').querySelector('.error');
  box.textContent = msg || '';
  input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !msg;
}
function checkNum(input, label, min, max, int = false) {
  const raw = input.value.trim();
  if (raw === '') return setError(input, `${label} wajib diisi.`);
  const v = Number(raw);
  if (Number.isNaN(v)) return setError(input, `${label} harus berupa angka.`);
  if (int && !Number.isInteger(v)) return setError(input, `${label} harus bilangan bulat.`);
  if (v < min || v > max) return setError(input, `${label} harus antara ${min.toLocaleString('id-ID')} dan ${max.toLocaleString('id-ID')}.`);
  return setError(input, '');
}

/* ===== Tema gelap/terang + navigasi (semua halaman) ===== */
document.documentElement.dataset.theme = store.get('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
const themeBtn = $('#themeBtn');
const syncThemeIcon = () => { themeBtn.textContent = document.documentElement.dataset.theme === 'dark' ? '☀️' : '🌙'; };
syncThemeIcon();
themeBtn.addEventListener('click', () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t; store.set('theme', t); syncThemeIcon();
});
const menuBtn = $('#menuBtn'), nav = $('#nav');
menuBtn.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', open);
});
const page = location.pathname.split('/').pop() || 'index.html';
$$('#nav a').forEach(a => { if (a.getAttribute('href') === page) a.setAttribute('aria-current', 'page'); });
$('#year').textContent = new Date().getFullYear();

/* ===== Simulasi (kurva pertumbuhan) dipakai beranda & kalkulator ===== */
function simulate(setor, tabungan, tahun, imbal) {
  const mr = imbal / 100 / 12; let bal = tabungan; const yearly = [];
  for (let y = 1; y <= tahun; y++) {
    for (let m = 0; m < 12; m++) bal = bal * (1 + mr) + setor;
    yearly.push(bal);
  }
  return yearly;
}
function drawBars(box, data, label) {
  box.replaceChildren();
  const max = Math.max(...data, 1);
  data.forEach((v, i) => {
    const b = el('span'); b.style.height = Math.max(3, v / max * 100) + '%';
    b.title = `${label} ${i + 1}: ${rp(v)}`; box.appendChild(b);
  });
}

/* ===== Beranda: simulasi cepat ===== */
const quick = $('#quick');
if (quick) {
  const run = () => {
    const s = +$('#qSetor').value, t = +$('#qTahun').value;
    $('#qSetorV').textContent = rp(s); $('#qTahunV').textContent = t + ' tahun';
    const d = simulate(s, 0, t, 8);
    $('#qHasil').textContent = rp(d[d.length - 1]);
    drawBars($('#qChart'), d, 'Tahun');
  };
  quick.addEventListener('input', run); run();
}

/* ===== Kalkulator Dana Pensiun ===== */
const fp = $('#formPensiun');
if (fp) {
  const f = fp.elements, out = $('#hasil');
  const rules = [
    ['usia', 'Usia saat ini', 17, 70, true], ['pensiun', 'Usia pensiun', 30, 80, true],
    ['biaya', 'Pengeluaran bulanan', 100000, 1e9], ['lama', 'Lama masa pensiun', 1, 50, true],
    ['inflasi', 'Inflasi', 0, 30], ['imbal', 'Imbal hasil', 0, 30], ['tabungan', 'Tabungan saat ini', 0, 1e12]
  ];
  const saved = store.get('rencana', null);
  if (saved) { rules.forEach(([k]) => { f[k].value = saved.input[k]; }); show(saved); }

  function validate() {
    let ok = rules.map(([k, l, a, b, i]) => checkNum(f[k], l, a, b, i)).every(Boolean);
    if (ok && +f.pensiun.value <= +f.usia.value) ok = setError(f.pensiun, 'Usia pensiun harus lebih besar dari usia saat ini.');
    return ok;
  }
  function hitung(v) {
    const n = v.pensiun - v.usia, inf = v.inflasi / 100, r = v.imbal / 100;
    const biayaNanti = v.biaya * (1 + inf) ** n;                       // pengeluaran bulanan saat pensiun
    const rr = (1 + r) / (1 + inf) - 1;                                // imbal hasil riil
    const A = biayaNanti * 12;
    const dana = rr === 0 ? A * v.lama : A * (1 - (1 + rr) ** -v.lama) / rr;
    const fvTab = v.tabungan * (1 + r / 12) ** (12 * n);
    const gap = Math.max(0, dana - fvTab), mr = r / 12;
    const setor = gap === 0 ? 0 : mr === 0 ? gap / (12 * n) : gap * mr / ((1 + mr) ** (12 * n) - 1);
    return { input: v, n, biayaNanti, dana, fvTab, setor };
  }
  function show(h) {
    out.replaceChildren();
    const grid = el('div', 'res-grid');
    [['Pengeluaran bulanan saat pensiun', rp(h.biayaNanti)], ['Dana pensiun yang dibutuhkan', rp(h.dana)],
     ['Tabungan Anda kelak', rp(h.fvTab)], ['Setoran bulanan yang disarankan', h.setor ? rp(h.setor) : 'Sudah tercukupi 🎉']]
      .forEach(([l, v], i) => { const s = el('div', 'stat' + (i === 3 ? ' hl' : '')); s.append(el('small', '', l), el('b', '', v)); grid.appendChild(s); });
    const chart = el('div', 'chart'); chart.setAttribute('role', 'img'); chart.setAttribute('aria-label', 'Grafik pertumbuhan dana per tahun');
    out.append(el('h2', '', `Rencana ${h.n} tahun menuju pensiun`), grid, el('p', 'hint', 'Pertumbuhan dana per tahun (arahkan kursor pada batang):'), chart);
    drawBars(chart, simulate(h.setor, h.input.tabungan, h.n, h.input.imbal), 'Tahun ke-');
  }
  fp.addEventListener('submit', e => {
    e.preventDefault();
    if (!validate()) { $('[aria-invalid=true]', fp).focus(); return; }
    const v = Object.fromEntries(rules.map(([k]) => [k, +f[k].value]));
    const h = hitung(v); store.set('rencana', h); show(h);
    $('#pesan').textContent = 'Rencana dihitung dan disimpan di perangkat Anda.';
  });
  fp.addEventListener('input', e => { if (e.target.id) setError(e.target, ''); });
  fp.addEventListener('reset', () => {
    localStorage.removeItem('rencana'); $$('.error', fp).forEach(x => x.textContent = '');
    out.replaceChildren(el('p', 'empty', 'Isi formulir lalu tekan Hitung rencana untuk melihat hasilnya.')); $('#pesan').textContent = '';
  });
}

/* ===== Portofolio Investasi ===== */
const fa = $('#formAset');
if (fa) {
  const WARNA = { Saham: '#0b7a75', 'Reksa Dana': '#f0b429', Obligasi: '#3b6ea8', Emas: '#c9892b', Deposito: '#8a6bbf', Kripto: '#d35a7a' };
  let aset = store.get('aset', null) ?? [
    { id: 1, nama: 'Reksa Dana Pasar Uang', jenis: 'Reksa Dana', modal: 5000000, nilai: 5240000 },
    { id: 2, nama: 'Emas Batangan 5 gr', jenis: 'Emas', modal: 4200000, nilai: 4650000 }
  ];
  const save = () => store.set('aset', aset);
  function render() {
    const q = $('#cari').value.trim().toLowerCase(), jn = $('#filterJenis').value;
    const tampil = aset.filter(a => (jn === 'semua' || a.jenis === jn) && a.nama.toLowerCase().includes(q));
    const list = $('#daftar'); list.replaceChildren();
    if (!tampil.length) list.appendChild(el('li', 'empty', aset.length ? 'Tidak ada aset yang cocok dengan pencarian.' : 'Belum ada aset. Tambahkan aset pertama Anda di formulir.'));
    tampil.forEach(a => {
      const li = el('li', 'item'); li.style.borderLeftColor = WARNA[a.jenis];
      const gain = a.nilai - a.modal, pct = gain / a.modal * 100;
      const info = el('div'); info.append(el('span', 'tag', a.jenis), el('h3', '', a.nama), el('small', '', `Modal ${rp(a.modal)}`));
      const val = el('div'); val.append(el('b', '', rp(a.nilai)), document.createElement('br'),
        el('small', gain >= 0 ? 'up' : 'down', `${gain >= 0 ? '+' : ''}${rp(gain)} (${pct.toFixed(1)}%)`));
      const del = el('button', 'btn danger sm', 'Hapus'); del.type = 'button'; del.setAttribute('aria-label', 'Hapus ' + a.nama);
      del.addEventListener('click', () => { aset = aset.filter(x => x.id !== a.id); save(); render(); });
      li.append(info, val, del); list.appendChild(li);
    });
    const tm = aset.reduce((s, a) => s + a.modal, 0), tn = aset.reduce((s, a) => s + a.nilai, 0);
    $('#sumModal').textContent = rp(tm); $('#sumNilai').textContent = rp(tn);
    const r = $('#sumReturn'), p = tm ? (tn - tm) / tm * 100 : 0;
    r.textContent = `${p >= 0 ? '+' : ''}${p.toFixed(2)}%`; r.className = p >= 0 ? 'up' : 'down';
    const al = $('#alokasi'), lg = $('#legend'); al.replaceChildren(); lg.replaceChildren();
    Object.keys(WARNA).forEach(j => {
      const sum = aset.filter(a => a.jenis === j).reduce((s, a) => s + a.nilai, 0); if (!sum) return;
      const seg = el('i'); seg.style.width = sum / tn * 100 + '%'; seg.style.background = WARNA[j]; seg.title = j; al.appendChild(seg);
      const s = el('span'); const dot = el('b'); dot.style.background = WARNA[j]; s.append(dot, `${j} ${(sum / tn * 100).toFixed(0)}%`); lg.appendChild(s);
    });
  }
  fa.addEventListener('submit', e => {
    e.preventDefault(); const f = fa.elements;
    const nama = f.nama.value.trim();
    const okNama = setError(f.nama, nama.length < 3 ? 'Nama aset wajib diisi (minimal 3 karakter).' : nama.length > 40 ? 'Nama aset maksimal 40 karakter.' : '');
    const okM = checkNum(f.modal, 'Modal', 1000, 1e12), okN = checkNum(f.nilai, 'Nilai sekarang', 0, 1e12);
    if (!(okNama && okM && okN)) return;
    aset.unshift({ id: Date.now(), nama, jenis: f.jenis.value, modal: +f.modal.value, nilai: +f.nilai.value });
    save(); fa.reset(); render(); $('#pesanAset').textContent = `"${nama}" berhasil ditambahkan.`;
  });
  fa.addEventListener('input', e => { if (e.target.id) setError(e.target, ''); $('#pesanAset').textContent = ''; });
  $('#cari').addEventListener('input', render); $('#filterJenis').addEventListener('change', render);
  $('#resetAset').addEventListener('click', () => { if (confirm('Hapus semua aset tersimpan?')) { aset = []; save(); render(); } });
  render();
}

/* ===== Edukasi: filter + pencarian artikel & formulir pertanyaan ===== */
const wrap = $('#artikel');
if (wrap) {
  const data = [
    ['Dasar', 'Mengapa pensiun perlu disiapkan sejak muda', 'Bunga majemuk bekerja paling kuat pada waktu. Memulai 10 tahun lebih awal bisa menggandakan hasil akhir dengan setoran yang sama.'],
    ['Dasar', 'Dana darurat sebelum berinvestasi', 'Siapkan 6 kali pengeluaran bulanan di instrumen likuid agar investasi tidak perlu dicairkan saat terdesak.'],
    ['Instrumen', 'Reksa dana: pilihan awal yang praktis', 'Dikelola manajer investasi dan bisa dimulai dari nominal kecil. Pilih jenis sesuai tujuan dan jangka waktu.'],
    ['Instrumen', 'Obligasi dan SBN untuk arus kas stabil', 'Surat berharga negara menawarkan kupon rutin dan risiko lebih rendah dibanding saham.'],
    ['Instrumen', 'Emas sebagai pelindung nilai', 'Emas cenderung menjaga daya beli dalam jangka panjang, tetapi tidak menghasilkan bunga atau dividen.'],
    ['Strategi', 'Diversifikasi: jangan simpan semua telur di satu keranjang', 'Sebar dana ke beberapa jenis aset agar kerugian satu instrumen tidak menghancurkan seluruh portofolio.'],
    ['Strategi', 'Dollar cost averaging', 'Investasi dengan nominal tetap secara rutin menurunkan risiko salah waktu masuk pasar.'],
    ['Strategi', 'Menghitung dampak inflasi', 'Pengeluaran Rp5 juta hari ini bisa menjadi lebih dari Rp12 juta dalam 25 tahun pada inflasi 3,7% per tahun.']
  ].map(([k, j, i]) => ({ k, j, i }));
  let kat = 'Semua';
  const draw = () => {
    const q = $('#cariArtikel').value.trim().toLowerCase(); wrap.replaceChildren();
    const hasil = data.filter(a => (kat === 'Semua' || a.k === kat) && (a.j + a.i).toLowerCase().includes(q));
    if (!hasil.length) wrap.appendChild(el('p', 'empty', 'Artikel tidak ditemukan. Coba kata kunci lain.'));
    hasil.forEach(a => { const c = el('article', 'card'); c.append(el('span', 'tag', a.k), el('h3', '', a.j), el('p', '', a.i)); wrap.appendChild(c); });
  };
  $$('.chip').forEach(c => c.addEventListener('click', () => {
    $$('.chip').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); });
    c.classList.add('on'); c.setAttribute('aria-pressed', 'true'); kat = c.dataset.k; draw();
  }));
  $('#cariArtikel').addEventListener('input', draw); draw();

  const fk = $('#formKontak');
  fk.addEventListener('submit', e => {
    e.preventDefault(); const f = fk.elements;
    const a = setError(f.nama, f.nama.value.trim().length < 3 ? 'Nama minimal 3 karakter.' : '');
    const em = f.email.value.trim();
    const b = setError(f.email, !em ? 'Email wajib diisi.' : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em) ? 'Format email tidak valid, contoh: nama@email.com.' : '');
    const m = f.pesan.value.trim();
    const c = setError(f.pesan, m.length < 10 ? 'Pertanyaan minimal 10 karakter.' : '');
    if (!(a && b && c)) return;
    const arr = store.get('pertanyaan', []); arr.push({ nama: f.nama.value.trim(), email: em, pesan: m, waktu: new Date().toISOString() });
    store.set('pertanyaan', arr); fk.reset(); $('#pesanKontak').textContent = 'Terima kasih! Pertanyaan Anda sudah tersimpan.';
  });
  fk.addEventListener('input', e => { if (e.target.id) setError(e.target, ''); });
}
