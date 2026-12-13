// Draf PPT UAS 10 slide sesuai "Format Presentasi UAS Big Data". node ppt.js <folder_project>
// Butuh env APPLY_THEME = path ke scripts/apply_theme.js milik skill pptx.
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const { applyTheme } = require(process.env.APPLY_THEME);

const ROOT = process.argv[2];
const BUKTI = path.join(ROOT, "docs", "bukti");
const SD = JSON.parse(fs.readFileSync(path.join(__dirname, "skala_data.json"), "utf8"));
const THEME = {
  name: "Posyandu", headFontFace: "Calibri", bodyFontFace: "Calibri",
  colors: { dk1: "1C2B2A", lt1: "FFFFFF", dk2: "0B4F4B", lt2: "EEF4F3", accent1: "0E7C76", accent2: "D9822B",
    accent3: "5BA89F", accent4: "B5452E", accent5: "8FB8B3", accent6: "E9C46A", hlink: "0E7C76", folHlink: "5BA89F" },
};
const H = THEME.colors, ABU = "5B6B69", GARIS = "C8D4D2";
const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13,33 x 7,5 inci
pres.theme = { headFontFace: "Calibri", bodyFontFace: "Calibri" };
const JUDUL = "Desain Data Warehouse Laporan Kunjungan Posyandu Dinas Kesehatan Kota Banjarmasin"; // judul tunggal dari pemilik (13 Des 2026)
pres.title = JUDUL;
pres.author = "Muhammad Dzul Fathi Ahyan";
const C = pres.SchemeColor;

pres.defineSlideMaster({ title: "GELAP", background: { color: H.dk2 },
  objects: [{ placeholder: { options: { name: "title", type: "title", x: 0.7, y: 1.3, w: 11.9, h: 1.7, fontSize: 40, bold: true, color: C.background1, valign: "bottom", align: "left", margin: 0 }, text: "" } }] });
pres.defineSlideMaster({ title: "ISI", background: { color: "FFFFFF" },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.1, h: 0.75, fontSize: 30, bold: true, color: C.text2, valign: "middle", align: "left", margin: 0 }, text: "" } },
    { text: { text: "UAS Kecerdasan Bisnis, Bidang Big Data", options: { x: 0.6, y: 7.05, w: 8, h: 0.3, fontSize: 10, color: ABU, margin: 0 } } },
  ],
  slideNumber: { x: 12.1, y: 7.05, w: 0.6, h: 0.3, fontSize: 10, color: ABU, align: "right" } });

// ---------------------------------------------------------------- helper
const angka = (v, d = 0) => v == null ? "belum diukur" : Number(v).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
function gambar(s, n, x, y, wMax, hMax, nama, dir = BUKTI) {
  const f = path.join(dir, n), b = fs.readFileSync(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  let ww = wMax, hh = wMax * h / w; if (hh > hMax) { hh = hMax; ww = hMax * w / h; }
  const xx = x + (wMax - ww) / 2;
  s.addImage({ path: f, x: xx, y, w: ww, h: hh, altText: nama, objectName: nama });
  s.addShape(pres.shapes.RECTANGLE, { x: xx, y, w: ww, h: hh, fill: { type: "none" }, line: { color: GARIS, width: 0.75 } });
}
function kartu(s, x, y, w, h, judul, isi, o = {}) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.06, fill: { color: o.fill || H.lt2 }, line: { type: "none" }, objectName: "kartu " + judul });
  s.addText([{ text: judul, options: { bold: true, fontSize: o.fj || 15, color: H.dk2, breakLine: true } }, { text: isi, options: { fontSize: o.fi || 13, color: H.dk1 } }],
    { x: x + 0.15, y: y + 0.08, w: w - 0.3, h: h - 0.16, valign: "top", isTextBox: true, margin: 0, paraSpaceAfter: 3 });
}
function tabel(s, rows, o) {
  const g = (tb, c) => [{ type: "none" }, { type: "none" }, { type: "solid", color: c, pt: tb }, { type: "none" }];
  const al = j => (o.kanan || []).includes(j) ? "right" : (o.tengah || []).includes(j) ? "center" : "left";
  const head = rows[0].map((c, j) => ({ text: c, options: { bold: true, color: H.dk2, fontSize: o.fs || 13, border: g(1.25, H.dk2), align: al(j), valign: "bottom" } }));
  const isi = rows.slice(1).map(r => r.map((c, j) => ({ text: String(c), options: { fontSize: o.fs || 13, color: H.dk1, border: g(0.5, GARIS), align: al(j),
    bold: !!(o.tebal && o.tebal(r, j)) } })));
  s.addTable([head, ...isi], { x: o.x, y: o.y, w: o.w, colW: o.colW, margin: [0.04, 0.06, 0.04, 0.06], rowH: o.rowH || 0.3, objectName: o.nama });
}
const teks = (s, t, x, y, w, h, o = {}) => s.addText(t, { x, y, w, h, fontSize: o.fs || 14, color: o.c || H.dk1, italic: !!o.i, bold: !!o.b, isTextBox: true, margin: 0, valign: o.v || "top", align: o.a || "left" });
const angkaBesar = (s, x, y, w, nilai, label, warna) => s.addText([{ text: nilai, options: { fontSize: 32, bold: true, color: warna, breakLine: true } },
  { text: label, options: { fontSize: 13, color: "FFFFFF" } }], { x, y, w, h: 1.1, isTextBox: true, margin: 0, valign: "top" });
const X = SD, mnt = k => X[k].total_detik / 60;

// 1 ---------------------------------------------------------------- Judul & identitas
pres.addSection({ title: "Pembuka" });
let s = pres.addSlide({ masterName: "GELAP", sectionTitle: "Pembuka" });
s.addText(JUDUL, { placeholder: "title" });
teks(s, "Studi kasus: laporan kunjungan posyandu Dinas Kesehatan Kota Banjarmasin, 2023 sampai 2026", 0.7, 3.2, 11.9, 0.45, { fs: 18, c: H.accent5 });
s.addText([{ text: "Muhammad Dzul Fathi Ahyan · NIM 2410817210011", options: { bold: true, breakLine: true } },
  { text: "UAS Kecerdasan Bisnis, Bidang Big Data · Teknologi Informasi, Universitas Lambung Mangkurat" }],
{ x: 0.7, y: 3.85, w: 11.9, h: 0.8, fontSize: 15, color: "FFFFFF", isTextBox: true, margin: 0 });
teks(s, "Tools: Python 3.12 · PGSTY Silo (S3) · PostgreSQL 16 · Apache Airflow 3.3.2 · scikit-learn · Streamlit · Docker Compose", 0.7, 4.75, 11.9, 0.4, { fs: 13, c: H.accent5 });
[["106.020", "baris fakta kunjungan"], ["16 task", "DAG terjadwal tiap tanggal 10"], ["6 cluster", "dari 487 posyandu (K-Means)"], ["18 detik", "restore dari backup"]]
  .forEach(([v, l], i) => angkaBesar(s, 0.7 + i * 3.05, 5.5, 2.9, v, l, H.accent6));
s.addNotes("Selamat pagi, saya Muhammad Dzul Fathi Ahyan. Proyek saya membangun data warehouse dan analitik untuk laporan kunjungan posyandu Dinas Kesehatan Kota Banjarmasin tahun 2023 sampai 2026. Alatnya Python untuk ingestion, object storage Silo yang kompatibel S3 sebagai data lake, PostgreSQL sebagai data warehouse, Airflow untuk orkestrasi, scikit-learn untuk clustering, dan Streamlit untuk dashboard. Semuanya berjalan di Docker Compose. Empat angka di bawah merangkum hasilnya. Ini studi kasus tugas, bukan dokumen resmi dinas.");

// 2 ---------------------------------------------------------------- Business Problem, Urgensi & 3V/5V
pres.addSection({ title: "Masalah & data" });
s = pres.addSlide({ masterName: "ISI", sectionTitle: "Masalah & data" });
s.addText("Business Problem, Urgensi & 3V/5V", { placeholder: "title" });
["Posyandu mana yang paling perlu dibina, dan bagaimana caranya?", "Posyandu mana yang alat antropometrinya kurang atau rusak?", "Angka laporan mana yang tidak wajar untuk dijadikan target?"].forEach((q, i) => {
  s.addShape(pres.shapes.OVAL, { x: 0.6, y: 1.45 + i * 0.9, w: 0.5, h: 0.5, fill: { color: H.accent2 }, line: { type: "none" } });
  teks(s, String(i + 1), 0.6, 1.45 + i * 0.9, 0.5, 0.5, { fs: 17, b: true, c: "FFFFFF", a: "center", v: "middle" });
  teks(s, q, 1.25, 1.4 + i * 0.9, 4.1, 0.65, { fs: 15, v: "middle" });
});
kartu(s, 0.6, 4.25, 4.75, 1.85, "Urgensi", "Cakupan balita naik ke 74,4% pada 2024, lalu turun ke 58,7% pada 2025. Sasaran balita hanya 59% dari penduduk 0 sampai 4 tahun. Laporan memuat 2.073 baris anomali. Balita yang tidak terpantau berisiko terlambat terdeteksi stunting.", { fi: 14 });
tabel(s, [["V", "Bukti pada data", "Jawaban arsitektur"],
  ["Volume", "Kecil: 106 ribu baris fakta, DWH 180 MiB (diakui terbuka)", "Satu server; diuji beban 10× dan 50×"],
  ["Variety", "Excel berheader 3 tingkat, tabel PDF, tabel web", "Ingestion per format, staging nilai asli"],
  ["Velocity", "Bulanan, semesteran, tahunan; posyandu 395 → 490", "Batch terjadwal tanggal 10, backup harian"],
  ["Veracity", "2.073 baris anomali, Sasaran di atas 10.000", "19 aturan transformasi dan quality gate"],
  ["Value", "Prioritas posyandu dan angka yang perlu diverifikasi", "Data mart, clustering, dashboard"]],
{ x: 5.75, y: 1.45, w: 6.95, colW: [1.1, 3.1, 2.75], fs: 13, rowH: 0.62, nama: "tabel 5V" });
s.addNotes("Dinas menerima laporan posyandu bulanan dalam Excel yang sangat lebar, 305 kolom per sheet, sehingga sulit menjawab tiga pertanyaan di kiri. Urgensinya: cakupan penimbangan balita sempat naik ke 74,4 persen pada 2024 lalu turun ke 58,7 persen pada 2025, dan Sasaran balita hanya 59 persen dari penduduk balita, padahal data ini dasar deteksi stunting. Untuk 5V saya jujur: volumenya kecil, sehingga yang saya buktikan adalah variety dengan tiga format, velocity batch dengan tiga frekuensi, dan veracity berupa 2.073 baris anomali. Batas volume saya ukur lewat uji beban sintetis yang akan saya tunjukkan di slide 8.");

// 3 ---------------------------------------------------------------- Dataset & Data Sources
s = pres.addSlide({ masterName: "ISI", sectionTitle: "Masalah & data" });
s.addText("Dataset & Data Sources", { placeholder: "title" });
tabel(s, [["Sumber", "Format · ukuran", "Record · periode", "Frekuensi"],
  ["Laporan Kunjungan Posyandu, Dinkes (internal)", "Excel, 6 sheet, 2,5\u00A0MB", "395 sampai 490 posyandu per tahun, 2023 sampai Sep 2026; alat 490; kader 2.545 (data pribadi)", "Bulanan"],
  ["E1 Data Agregat Kependudukan Sem. II 2025, Disdukcapil", "PDF, 163 hlm, 9,1\u00A0MB", "52 kelurahan × 16 kelompok umur; 0 sampai 4 tahun 39.805 jiwa", "Semesteran"],
  ["E2 Balita stunting per kelurahan, Satu Data", "Tabel web, 2\u00A0×\u00A00,22\u00A0MB", "52 kelurahan; 1.432 (2024), 1.531 (2025)", "Tahunan"]],
{ x: 0.6, y: 1.4, w: 7.6, colW: [2.1, 1.65, 2.65, 1.2], fs: 12.5, rowH: 0.62, nama: "tabel sumber" });
teks(s, "Profiling awal", 0.6, 4.35, 7.6, 0.35, { fs: 16, b: true, c: H.dk2 });
s.addText([
  { text: "Missing: Sasaran Sep sampai Des 2023 terisi 376–377 dari 395 posyandu", options: { bullet: true, breakLine: true } },
  { text: "Tipe data: persen tersimpan sebagai teks", options: { bullet: true, breakLine: true } },
  { text: "Duplikasi: nama posyandu berubah format antartahun, 0 kunci ganda setelah normalisasi", options: { bullet: true, breakLine: true } },
  { text: "Outlier: 38 sel Sasaran di atas 10.000; Cakupan > Sasaran naik dari 36 menjadi 163 sel", options: { bullet: true, breakLine: true } },
  { text: "Data pribadi kader: nama dipseudonimkan, alamat tidak dimuat", options: { bullet: true } }],
{ x: 0.6, y: 4.75, w: 7.6, h: 2.1, fontSize: 13, color: H.dk1, isTextBox: true, margin: 0, paraSpaceAfter: 3, valign: "top" });
teks(s, "Sheet Excel internal", 8.55, 1.4, 4.15, 0.3, { fs: 11, c: ABU });
gambar(s, "excel_daftar_sheet.png", 8.55, 1.72, 4.15, 0.45, "tab sheet Excel");
teks(s, "Tabel 8 PDF Disdukcapil (agregat publik)", 8.55, 2.3, 4.15, 0.3, { fs: 11, c: ABU });
gambar(s, "09_pdf_tabel8_12.png", 8.55, 2.62, 4.15, 4.25, "tabel PDF Disdukcapil");
s.addNotes("Sumber internalnya satu berkas Excel dari Dinas Kesehatan dengan empat sheet laporan tahunan, satu sheet alat, dan satu sheet kader yang berisi data pribadi. Sumber eksternal pertama adalah buku data kependudukan Disdukcapil dalam PDF, dipakai sebagai penyebut balita per kelurahan. Sumber kedua adalah jumlah balita stunting dari portal Satu Data. Hasil profiling awal di kiri bawah menunjukkan masalah mutu yang nyata: sel kosong, persen sebagai teks, nama tidak konsisten, dan Sasaran yang tidak wajar. Masalah-masalah ini yang ditangani oleh pipeline.");

// 4 ---------------------------------------------------------------- Big Data Architecture
pres.addSection({ title: "Arsitektur & pipeline" });
s = pres.addSlide({ masterName: "ISI", sectionTitle: "Arsitektur & pipeline" });
s.addText("Big Data Architecture", { placeholder: "title" });
const blok = [["Sumber", "Excel · PDF · web"], ["Ingestion", "Python, SHA-256, manifest"], ["Data lake", "Silo (S3), raw zone"], ["Staging", "schema stg, nilai asli"],
  ["Curated", "19 aturan transformasi"], ["Quality gate", "9 pemeriksaan"], ["DWH & mart", "galaxy schema, 11 tabel mart"], ["ML & dashboard", "clustering, Streamlit"]];
const lapis = ["", "", "Bronze", "Silver", "Silver", "", "Gold", ""];
const bw = 1.33, gap = 0.21, x0 = 0.6, yb = 2.45;
blok.forEach(([j, k], i) => {
  const x = x0 + i * (bw + gap);
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: yb, w: bw, h: 1.5, rectRadius: 0.06, fill: { color: i === 5 ? "FBEAD9" : H.lt2 }, line: { color: H.accent1, width: 1 }, objectName: "blok " + j });
  s.addText([{ text: j, options: { bold: true, fontSize: 14, color: H.dk2, breakLine: true } }, { text: k, options: { fontSize: 11.5, color: H.dk1 } }],
    { x: x + 0.05, y: yb + 0.08, w: bw - 0.1, h: 1.34, align: "center", valign: "middle", isTextBox: true, margin: 0 });
  if (lapis[i]) teks(s, lapis[i], x, yb + 1.55, bw, 0.3, { fs: 11, i: true, c: ABU, a: "center" });
  if (i < blok.length - 1) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + bw + 0.02, y: yb + 0.62, w: gap - 0.04, h: 0.26, fill: { color: H.accent1 }, line: { type: "none" } });
});
const lebarPita = 8 * bw + 7 * gap;
s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x0, y: 1.4, w: lebarPita, h: 0.7, rectRadius: 0.06, fill: { color: H.dk2 }, line: { type: "none" } });
teks(s, "Orkestrasi Apache Airflow 3.3.2: DAG pipeline 16 task setiap tanggal 10 pukul 02.00 WITA dan DAG backup setiap hari pukul 01.00 WITA", x0 + 0.2, 1.4, lebarPita - 0.4, 0.7, { fs: 14, c: "FFFFFF", v: "middle" });
s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x0 + 5 * (bw + gap), y: 4.35, w: bw, h: 0.75, rectRadius: 0.06, fill: { color: "FFFFFF" }, line: { color: H.accent4, width: 1, dashType: "dash" } });
teks(s, "Karantina bila gagal", x0 + 5 * (bw + gap), 4.35, bw, 0.75, { fs: 11.5, c: H.accent4, a: "center", v: "middle" });
s.addShape(pres.shapes.LINE, { x: x0 + 5 * (bw + gap) + bw / 2, y: yb + 1.5, w: 0, h: 0.4, line: { color: H.accent4, width: 1, dashType: "dash", endArrowType: "triangle" } });
[["Monitoring & lineage", "batch_log, dq_log, quality_result, dan ingest_manifest menghubungkan berkas mentah dengan baris DWH"],
  ["Backup & DR", "pg_dump DWH dan metadata Airflow, salinan raw zone, retensi 7 harian + 4 mingguan"],
  ["Keamanan", "kredensial di .env, akun dashboard baca-saja, nama kader dipseudonimkan, port hanya 127.0.0.1"]]
  .forEach(([j, k], i) => kartu(s, 0.6 + i * 4.1, 5.35, 3.9, 1.45, j, k, { fi: 12.5 }));
s.addNotes("Ini arsitektur end-to-end. Sumber diambil oleh skrip ingestion yang mencatat checksum dan manifest, lalu disimpan apa adanya di raw zone, yaitu lapisan Bronze. Dari situ data masuk ke staging dan curated di PostgreSQL sebagai lapisan Silver, diperiksa sembilan aturan quality gate, lalu dimuat ke data warehouse dan data mart sebagai lapisan Gold. Batch yang gagal pemeriksaan kritis masuk karantina. Data mart dipakai oleh clustering dan dashboard. Airflow mengatur semua langkah, tabel dq mencatat status dan lineage, dan backup berjalan setiap hari.");

// 5 ---------------------------------------------------------------- Data Pipeline & Orchestration
s = pres.addSlide({ masterName: "ISI", sectionTitle: "Arsitektur & pipeline" });
s.addText("Data Pipeline & Orchestration", { placeholder: "title" });
// diagram DAG native (16 task)
const nw = 1.17, pitch = 1.37, x0d = 0.6, yc = 2.55, nh = 0.56;
const node = (col, y, t1, t2, o = {}) => {
  const x = x0d + col * pitch;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: y - nh / 2, w: nw, h: nh, rectRadius: 0.05, fill: { color: o.fill || H.lt2 }, line: { color: o.garis || H.accent1, width: 1, dashType: o.putus ? "dash" : "solid" }, objectName: "task " + t1 });
  s.addText([{ text: t1, options: { bold: true, fontSize: 11, color: o.warna || H.dk2, breakLine: !!t2 } }].concat(t2 ? [{ text: t2, options: { fontSize: 9.5, color: ABU } }] : []),
    { x: x + 0.03, y: y - nh / 2, w: nw - 0.06, h: nh, align: "center", valign: "middle", isTextBox: true, margin: 0 });
  return { kiri: x, kanan: x + nw, y };
};
const garis = (x1, y1, x2, y2, o = {}) => s.addShape(pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 0.0001, h: Math.abs(y2 - y1) || 0.0001,
  flipV: y2 < y1, line: { color: o.c || H.accent1, width: 1.25, endArrowType: "triangle", dashType: o.putus ? "dash" : "solid" } });
const n0 = node(0, yc, "init_schema");
const ing = [["ingest_web", yc - 0.8], ["ingest_pdf", yc], ["ingest_excel", yc + 0.8]].map(([t, y]) => node(1, y, t));
const n2 = node(2, yc, "load_staging", "5 task");
const n3 = node(3, yc, "transform", "T01 sampai T19");
const n4 = node(4, yc, "quality_gate", "Q01 sampai Q09", { fill: "FBEAD9" });
const n5 = node(5, yc, "load_dw");
const nq = node(5, yc + 0.95, "quarantine", "bila gagal", { fill: "FFFFFF", garis: H.accent4, warna: H.accent4, putus: true });
const n6 = node(6, yc, "build_mart"), n7 = node(7, yc, "train_ml", "K-Means"), n8 = node(8, yc, "refresh", "dashboard");
ing.forEach(g => { garis(n0.kanan, yc, g.kiri, g.y); garis(g.kanan, g.y, n2.kiri, yc); });
[[n2, n3], [n3, n4], [n4, n5], [n5, n6], [n6, n7], [n7, n8]].forEach(([p, q]) => garis(p.kanan, yc, q.kiri, yc));
garis(n4.kanan, yc + 0.1, nq.kiri, nq.y, { c: H.accent4, putus: true });
teks(s, `Run acuan ukur_x1__20261116: 15 task sukses, quarantine dilewati, ${angka(X.x1.total_detik)} detik. Jadwal tanggal 10 setiap bulan pukul 02.00 WITA.`, 0.6, 3.95, 12.1, 0.35, { fs: 12.5, i: true, c: ABU });
[["Batch, bukan streaming", "Sumber berubah bulanan, semesteran, dan tahunan, sehingga streaming tidak memberi manfaat tambahan"],
  ["Dependency & jadwal", "Ingestion berjalan paralel; quality gate bercabang ke load atau karantina; catchup mati, satu run aktif"],
  ["Retry, log, callback", "Koneksi diulang 5 kali, task diulang 3 kali dengan jeda bertambah; status setiap task tercatat di batch_log"],
  ["Sudah diuji nyata", "Data buruk berakhir di karantina; database dimatikan, task mengulang, lalu run berikutnya sukses"]]
  .forEach(([j, k], i) => kartu(s, 0.6 + i * 3.075, 4.55, 2.9, 1.65, j, k, { fi: 12.5 }));
s.addNotes("DAG utama punya 16 task. Tiga ingestion berjalan paralel, lalu lima staging, transform, dan quality gate yang bercabang ke load atau karantina. Setelah load ada build mart, train ML, dan refresh dashboard. Saya memilih batch karena sumber hanya berubah bulanan sampai tahunan, sehingga streaming tidak memberi manfaat. Jadwalnya tanggal 10 karena laporan puskesmas masuk tanggal 5. Error handling saya uji di run nyata: data buruk masuk karantina dan DWH tidak berubah, dan saat database dimatikan task mengulang lalu pulih.");

// 6 ---------------------------------------------------------------- Storage, DWH & Data Quality
s = pres.addSlide({ masterName: "ISI", sectionTitle: "Arsitektur & pipeline" });
s.addText("Storage, DWH & Data Quality", { placeholder: "title" });
gambar(s, "erd_galaxy_schema.png", 0.6, 1.3, 6.75, 3.8, "ERD galaxy schema", path.join(ROOT, "docs", "diagram"));
tabel(s, [["Lapisan", "Isi", "Ukuran"], ["Bronze: raw zone", "18 objek asli, tidak pernah ditimpa", "36 MiB"], ["Silver: stg, curated", "nilai asli dan hasil 19 aturan", "87 MiB"],
  ["Gold: dw, mart", "galaxy schema dan 11 tabel mart", "82 MiB"]], { x: 0.6, y: 5.3, w: 6.75, colW: [1.95, 3.8, 1.0], fs: 12.5, kanan: [2], rowH: 0.36, nama: "tabel lapisan" });
[["Quality gate 9 dari 9 lulus", "Kunci unik, rekonsiliasi staging = fakta, FK lengkap, tanpa kolom data pribadi; gagal kritis berarti karantina atau rollback"],
  ["Lineage & metadata", "batch_id di setiap baris; staging menyimpan manifest_id dan nomor baris sumber; status task di batch_log"],
  ["Governance & security", "Kredensial di .env, akun dashboard hanya SELECT, nama kader dipseudonimkan HMAC, alamat tidak dimuat"],
  ["Disaster recovery", "Backup harian; uji pemulihan tanpa berkas sumber: restore 18 detik (RTO), RPO 24 jam, hasil identik"]]
  .forEach(([j, k], i) => kartu(s, 7.65, 1.3 + i * 1.4, 5.05, 1.28, j, k, { fi: 12.5 }));
s.addNotes("Penyimpanan saya susun dengan pola Bronze, Silver, Gold. Raw zone menyimpan berkas asli dan bisa dipakai memproses ulang. Silver berisi staging dan hasil transformasi, Gold berisi data warehouse galaxy schema dengan lima fakta dan tujuh dimensi, plus data mart. Dimensi posyandu memakai SCD tipe 2 karena ada 13 posyandu yang pindah puskesmas. Di kanan: sembilan pemeriksaan quality gate lulus semua, setiap baris membawa batch_id untuk lineage, data kader dipseudonimkan, dan uji pemulihan dari lingkungan kosong selesai 18 detik dengan hasil identik.");

// 7 ---------------------------------------------------------------- Advanced Analytics / Machine Learning
pres.addSection({ title: "ML & evaluasi" });
s = pres.addSlide({ masterName: "ISI", sectionTitle: "ML & evaluasi" });
s.addText("Advanced Analytics: Clustering 487 Posyandu", { placeholder: "title" });
tabel(s, [["Aspek", "Pilihan dan alasan"],
  ["Metode", "K-Means: tidak ada label, pusat cluster mudah dijelaskan"],
  ["Fitur (2025)", "Cakupan ibu hamil & balita, % anomali, alat standar, jumlah kader, % kader terlatih"],
  ["Preprocessing", "Clip, imputasi median, log1p anomali, z-score"],
  ["Validasi", "Tanpa split (tidak ada label): metrik internal, 10 seed, uji di 3 lingkungan"],
  ["Jumlah cluster", "K = 6, dipilih dari K 3 sampai 6; cluster terkecil ≥ 5% posyandu"],
  ["Pengaturan", "n_init 20, random_state 42, data diurutkan posyandu_id"]],
{ x: 0.6, y: 1.4, w: 6.0, colW: [1.55, 4.45], fs: 13, rowH: 0.45, nama: "tabel rancangan ML" });
const kl = [["K1 Cakupan rendah", "121", "Tinggi", "ibu hamil 35%, balita 45%", "Kunjungan rumah"],
  ["K2 Kader banyak, cakupan rendah", "31", "Tinggi", "8,1 kader, balita 49%", "Supervisi tugas kader"],
  ["K3 Kekurangan alat", "59", "Sedang", "0,8 dari 5 alat standar", "Pengadaan alat lebih dulu"],
  ["K4 Pencatatan perlu verifikasi", "71", "Sedang", "16,3% baris anomali", "Verifikasi Sasaran"],
  ["K5 Kader belum terlatih", "117", "Sedang", "cakupan 75%, terlatih 9%", "Pelatihan 25 keterampilan"],
  ["K6 Kinerja baik", "88", "Rendah", "terlatih 90%, anomali 0,2%", "Percontohan dan mentor"]];
kl.forEach(([n, j, p, c, r], i) => {
  const x = 6.95 + (i % 2) * 2.9, y = 1.4 + Math.floor(i / 2) * 1.75;
  const f = p === "Tinggi" ? "FBEAD9" : p === "Sedang" ? "FBF3DD" : H.lt2;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 2.75, h: 1.55, rectRadius: 0.06, fill: { color: f }, line: { type: "none" }, objectName: n });
  s.addText([{ text: n, options: { bold: true, fontSize: 13, color: H.dk2, breakLine: true } },
    { text: `${j} posyandu · prioritas ${p}`, options: { fontSize: 11.5, color: H.dk1, breakLine: true } },
    { text: c, options: { fontSize: 11.5, color: H.dk1, breakLine: true } },
    { text: r, options: { fontSize: 11.5, bold: true, color: H.accent4 } }],
  { x: x + 0.12, y: y + 0.07, w: 2.51, h: 1.5, valign: "top", isTextBox: true, margin: 0 });
});
s.addNotes("Karena tidak ada label posyandu bermasalah, saya memakai clustering K-Means untuk menemukan profil. Fiturnya enam indikator tahun 2025, distandarkan dengan z-score. Clustering tidak memakai split latih dan uji karena tidak ada label; validasinya memakai metrik internal, stabilitas di sepuluh seed, dan uji ulang di tiga lingkungan. Hasilnya enam cluster di kanan, masing-masing dengan prioritas dan tindakan yang jelas, misalnya 121 posyandu cakupan rendah yang perlu kunjungan rumah.");

// 8 ---------------------------------------------------------------- Evaluasi Model & Scalability
s = pres.addSlide({ masterName: "ISI", sectionTitle: "ML & evaluasi" });
s.addText("Evaluasi Model & Scalability", { placeholder: "title" });
tabel(s, [["Alasan K = 6", "Nilai", "Arti"],
  ["Silhouette", "0,211", "Setara K = 4 dan 5 (beda < 0,001)"],
  ["Davies-Bouldin", "1,274", "Terkecil di antara K = 3 sampai 6"],
  ["Stabilitas 10 seed", "0,91", "ARI di atas syarat 0,80"],
  ["Isi cluster", "6 profil", "Semua punya tindakan jelas; pada K = 5 kelompok kekurangan alat hilang"]],
{ x: 0.6, y: 1.4, w: 5.9, colW: [1.75, 0.95, 3.2], fs: 13, rowH: 0.38, nama: "tabel alasan K" });
teks(s, "Silhouette 0,21 berarti cluster masih tumpang tindih, jadi hasilnya alat bantu prioritas. Nilainya tiga kali baseline aturan manual (0,068).", 0.6, 3.8, 5.9, 0.6, { fs: 13, c: ABU });
kartu(s, 0.6, 4.65, 2.85, 1.45, "Reprodusibilitas", "Dari volume kosong sampai pipeline selesai 146 detik; hasil validasi dan label cluster identik", { fi: 12.5 });
kartu(s, 3.65, 4.65, 2.85, 1.45, "Titik lemah", "Satu PostgreSQL untuk DWH dan metadata Airflow; backup masih di satu laptop", { fi: 12.5 });
s.addChart(pres.charts.BAR, [{ name: "Durasi run (menit)", labels: ["Data asli", "Sintetis 10×", "Sintetis 50×"], values: ["x1", "x10", "x50"].map(k => Math.round(mnt(k) * 10) / 10) }], {
  x: 6.85, y: 1.3, w: 5.85, h: 3.0, barDir: "col", chartColors: [H.accent1], showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.0",
  dataLabelFontSize: 12, dataLabelColor: H.dk1, showTitle: true, title: "Durasi satu run pipeline penuh (menit)", titleFontSize: 14, titleColor: H.dk2,
  titleFontFace: "+mn-lt", catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", dataLabelFontFace: "+mn-lt",
  catAxisLabelColor: ABU, valAxisLabelColor: ABU, catAxisLabelFontSize: 12, valAxisLabelFontSize: 11,
  valGridLine: { color: "E3ECEA", size: 0.5 }, catGridLine: { style: "none" }, showLegend: false, objectName: "grafik durasi skala" });
const r = (k) => [k === "x1" ? "Data asli" : k === "x10" ? "Sintetis 10×" : "Sintetis 50×", angka(X[k].baris_fakta), angka(X[k].baris_fakta / X[k].total_detik), angka(X[k].db_mb), angka((X[k].memori["airflow-scheduler"] || {}).mib)];
tabel(s, [["Ukuran", "Baris fakta", "Baris/detik", "DWH (MiB)", "Memori puncak (MiB)"], r("x1"), r("x10"), r("x50")],
  { x: 6.85, y: 4.45, w: 5.85, colW: [1.35, 1.2, 1.05, 1.0, 1.25], fs: 12, kanan: [1, 2, 3, 4], rowH: 0.36, nama: "tabel skala" });
teks(s, `Bottleneck pada 50×: transform ${angka(X.x50.task.transform.detik / 60, 0)} menit (pandas di memori) dan train_ml ${angka(X.x50.task.train_ml.detik / 60, 0)} menit (jarak semua pasangan 24.350 posyandu). Data sintetis berlabel SINTETIS, hanya untuk uji beban.`, 6.85, 6.05, 5.85, 0.8, { fs: 12, i: true, c: ABU });
s.addNotes(`Di kiri alasan saya memilih enam cluster. Silhouette untuk empat, lima, dan enam cluster praktis sama, jadi yang membedakan adalah Davies-Bouldin, dan enam cluster punya nilai terkecil. Hasilnya stabil di sepuluh seed dengan ARI 0,91, di atas syarat 0,80; lima cluster sebenarnya sedikit lebih stabil, yaitu 0,96, tetapi pada lima cluster kelompok kekurangan alat hilang dan muncul 103 posyandu tanpa ciri khusus. Karena itu saya memilih enam cluster yang semuanya punya tindakan jelas. Silhouette 0,21 berarti cluster masih tumpang tindih, jadi hasilnya alat bantu prioritas. Di kanan uji skalabilitas: data saya perbesar 10 dan 50 kali dengan salinan berlabel sintetis di lingkungan terpisah. Waktu proses tumbuh dari ${angka(X.x1.total_detik)} detik, yaitu run yang sama dengan slide pipeline, menjadi ${angka(mnt("x50"), 0)} menit, hampir sebanding dengan volume, dan semua quality gate tetap lulus. Bottleneck-nya transform dan train ML, yang perlu diubah ke pemrosesan inkremental sebelum volume bertambah.`);

// 9 ---------------------------------------------------------------- Dashboard BI Final
pres.addSection({ title: "Dashboard & insight" });
s = pres.addSlide({ masterName: "ISI", sectionTitle: "Dashboard & insight" });
s.addText("Dashboard BI Final", { placeholder: "title" });
gambar(s, "40_dashboard_1.png", 0.6, 1.35, 6.0, 4.6, "dashboard ringkasan");
gambar(s, "42_dashboard_3.png", 6.75, 1.35, 6.0, 4.6, "dashboard prioritas");
teks(s, "Ringkasan: lima KPI dan insight yang dihitung ulang sesuai filter", 0.6, 6.05, 6.0, 0.35, { fs: 12, c: ABU, a: "center" });
teks(s, "Prioritas hasil ML: peringkat, alasan, rekomendasi, unduh CSV", 6.75, 6.05, 6.0, 0.35, { fs: 12, c: ABU, a: "center" });
// Ringkasan uji black box dibaca dari tabel docs/pengujian_blackbox.md (sumber yang sama dengan laporan)
const BB = fs.readFileSync(path.join(ROOT, "docs", "pengujian_blackbox.md"), "utf8").split("\n").filter(l => /^\| BB\d\d /.test(l))
  .map(l => l.split("|").slice(1, -1).map(c => c.trim())).filter(r => r.length === 8);
const bbOk = BB.filter(r => r[6] === "Berhasil").length;
teks(s, BB.length - bbOk ? `Uji black box: ${BB.length} kasus, ${bbOk} berhasil, ${BB.length - bbOk} gagal. Angka sama dengan query DWH; akun dashboard menolak 7 dari 7 operasi tulis`
  : `Uji black box: ${bbOk} dari ${BB.length} kasus berhasil (2 temuan tampilan sudah diperbaiki dan diuji ulang). Angka sama dengan query DWH; akun dashboard menolak 7 dari 7 operasi tulis`,
  0.6, 6.4, 12.1, 0.5, { fs: 12.5, b: true, c: H.accent1, a: "center" });
s.addNotes(`Dashboard dibuat dengan Streamlit dan hanya membaca data mart memakai akun baca-saja. Ada lima tab: ringkasan dan insight, tren cakupan, posyandu prioritas, stunting kelurahan, dan kualitas data. Filternya tahun, kecamatan, puskesmas, cluster, dan kelompok sasaran; pengecualiannya tertulis di grafik. Di kanan adalah daftar prioritas hasil ML: setiap posyandu punya peringkat sekota, alasan berupa dua indikator terburuknya, dan rekomendasi cluster, dan daftar ini bisa diunduh untuk puskesmas. Dashboard sudah diuji black box sebanyak ${BB.length} kasus dengan browser otomatis: semua filter, data kosong, tab ML, unduh CSV, dan kecocokan angka dengan query data warehouse berhasil. Run pertama menemukan dua kasus gagal, keduanya tampilan: label angka di ujung batang terpotong dan format angka di tabel kualitas data. Nilainya tetap benar. Keduanya sudah saya perbaiki, lalu seluruh ${BB.length} kasus saya uji ulang dengan skrip yang sama dan hasilnya ${bbOk} berhasil. Saat demo saya tunjukkan filter puskesmas dan cluster secara langsung.`);

// 10 ---------------------------------------------------------------- Insight, Recommendation & Conclusion
s = pres.addSlide({ masterName: "GELAP", sectionTitle: "Dashboard & insight" });
teks(s, "Insight, Recommendation & Conclusion", 0.6, 0.35, 12.1, 0.75, { fs: 30, b: true, c: "FFFFFF", v: "middle" });
[["52,1%", "cakupan balita Jan–Agu 2026; naik dari 68,1% (2023) ke 74,2% (2024), lalu turun ke 60,5% (2025)", "Verifikasi penyebab: cocokkan register dan laporan"],
  ["59%", "Sasaran balita dari 39.805 penduduk usia 0 sampai 4 tahun", "Selaraskan sasaran dengan Disdukcapil"],
  ["335/490", "posyandu punya alat rusak atau tidak standar", "Pengadaan alat untuk 59 posyandu K3"],
  ["826", "baris anomali 2025; Kayu Tangi 24,4% dari baris terlapor", "Verifikasi Sasaran di puskesmas tersebut"],
  ["46/121", "posyandu cluster cakupan rendah adalah posyandu baru 2025 (porsi sekota 18,9%)", "Dampingi 46 posyandu baru, kunjungan rumah di 75 posyandu lama"]].forEach(([v, tm, rk], i) => {
  const y = 1.3 + i * 0.92;
  teks(s, v, 0.6, y, 1.9, 0.78, { fs: 26, b: true, c: H.accent6, v: "middle" });
  teks(s, tm, 2.6, y, 5.4, 0.78, { fs: 14, c: "FFFFFF", v: "middle" });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 8.2, y: y + 0.07, w: 4.5, h: 0.64, rectRadius: 0.06, fill: { color: "13625D" }, line: { type: "none" } });
  teks(s, rk, 8.35, y + 0.07, 4.3, 0.64, { fs: 13.5, b: true, c: "FFFFFF", v: "middle" });
});
teks(s, "Kesimpulan: pipeline terjadwal dari tiga sumber sampai dashboard berjalan, angka acuan cocok, dan sistem dapat dibangun ulang serta dipulihkan. Keterbatasan: penyebab turunnya cakupan perlu verifikasi Dinkes, volume asli kecil, cluster masih tumpang tindih, PostgreSQL tunggal, backup di satu laptop.", 0.6, 6.0, 12.1, 0.95, { fs: 13, c: H.accent5 });
s.addNotes("Lima insight utama. Pertama, cakupan balita pada Januari sampai Agustus naik dari 68,1 persen di 2023 menjadi 74,2 persen di 2024, lalu turun menjadi 60,5 persen dan 52,1 persen. Pola ini juga terjadi pada 388 posyandu yang sama, tetapi data laporan tidak bisa menjelaskan sebabnya, sehingga perlu verifikasi Dinkes. Sasaran balita hanya 59 persen dari penduduk balita, jadi daftar sasaran perlu diselaraskan dengan Disdukcapil. 335 dari 490 posyandu punya alat rusak atau tidak standar, sehingga pengadaan diprioritaskan ke cluster kekurangan alat. Ada 826 baris anomali yang terkonsentrasi di beberapa puskesmas. Terakhir, 46 dari 121 posyandu di cluster cakupan rendah adalah posyandu baru 2025, sehingga tindakannya perlu dibedakan dari posyandu lama; sebabnya juga perlu diverifikasi. Kesimpulannya, sistem menjawab ketiga rumusan masalah, dengan keterbatasan yang saya sebutkan. Terima kasih.");

const out = path.join(ROOT, "docs", "laporan", "PPT_UAS_BigData_Posyandu.pptx");
pres.writeFile({ fileName: out }).then(async () => { await applyTheme(out, THEME); console.log("ditulis", out); });
