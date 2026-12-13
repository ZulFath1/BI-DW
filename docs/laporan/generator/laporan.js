// Draf Laporan UAS BI Big Data (.docx) mengikuti "Format Laporan UAS BI Big Data 2026" dari dosen.
// node laporan.js <folder_project>. Angka uji skala dibaca dari skala_data.json (parser bukti), tabel model dari bukti 26.
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType, ImageRun,
  TableOfContents, LevelFormat, Footer, PageNumber, NumberFormat, BorderStyle, VerticalAlign, SimpleField,
  Math: Rumus, MathRun, MathFraction, MathSum, MathRadical, MathSubScript, MathSuperScript, MathRoundBrackets, MathCurlyBrackets,
  TabStopType,
} = require("docx");

const ROOT = process.argv[2];
const BUKTI = path.join(ROOT, "docs", "bukti");
const DIAGRAM = path.join(ROOT, "docs", "laporan", "diagram_eraser"); // diagram Eraser milik pemilik (diambil dari docx 14 Des 2026), ukuran tampil mengikuti docx
const SD = JSON.parse(fs.readFileSync(path.join(__dirname, "skala_data.json"), "utf8"));
const FONT = "Times New Roman";
const LEBAR = 11906 - 1814 - 1417; // A4; margin kiri 3,2 cm, kanan 2,5 cm
const GARIS = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
const TANPA = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const SPASI = 276; // 1,15
const JUDUL = "Desain Data Warehouse Laporan Kunjungan Posyandu Dinas Kesehatan Kota Banjarmasin"; // judul tunggal dari pemilik (13 Des 2026)

// ---------------------------------------------------------------- angka gaya Indonesia
const id = (v, d = 0) => (v == null || Number.isNaN(v)) ? "belum diukur"
  : Number(v).toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });
const kali = (a, b) => (a && b) ? id(b / a, 1) + " kali" : "belum diukur";

// ---------------------------------------------------------------- helper teks
const t = (s, o = {}) => new TextRun({ text: s, font: FONT, ...o });
const P = (s) => new Paragraph({ children: [t(s)], alignment: AlignmentType.JUSTIFIED, indent: { firstLine: 567 },
  spacing: { after: 120, line: SPASI } });
// paragraf dengan subskrip: "x_{i}" ditulis x dengan subskrip i
const Pm = (s) => new Paragraph({ alignment: AlignmentType.JUSTIFIED, indent: { firstLine: 567 }, spacing: { after: 120, line: SPASI },
  children: s.split(/_\{([^}]*)\}/).map((b, i) => t(b, i % 2 ? { subScript: true } : {})) });
const H2 = (s) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [t(s)] });
const H3 = (s) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [t(s)] });
const N = (s, inst = 0) => new Paragraph({ children: [t(s)], numbering: { reference: "angka", level: 0, instance: inst },
  alignment: AlignmentType.JUSTIFIED, spacing: { after: 60, line: SPASI } });
const kode = (baris) => new Table({ width: { size: LEBAR, type: WidthType.DXA }, columnWidths: [LEBAR], rows: [new TableRow({
  children: [new TableCell({ width: { size: LEBAR, type: WidthType.DXA }, borders: { top: GARIS, bottom: GARIS, left: GARIS, right: GARIS },
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: baris.map(b => new Paragraph({ spacing: { after: 0, line: 240 }, children: [new TextRun({ text: b, font: "Courier New", size: 17 })] })) })] })] });
let nBab = 0, nTab = 0, nGam = 0;
const ROMAWI = ["I", "II", "III", "IV", "V"];
function bab(judul) {
  nBab += 1; nTab = 0; nGam = 0;
  return new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, alignment: AlignmentType.CENTER,
    children: [t(`BAB ${ROMAWI[nBab - 1]}`), t(judul, { break: 1 })] });
}
const judulBagian = (s) => new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, alignment: AlignmentType.CENTER, children: [t(s)] });
const judulDepan = (s, putus = true) => new Paragraph({ alignment: AlignmentType.CENTER, pageBreakBefore: putus, spacing: { after: 240 },
  children: [t(s, { bold: true, size: 28 })] });
function judulTabel(s, kodeNo = null) {
  nTab += 1;
  const [awal, urut] = kodeNo ? ["L.", Number(kodeNo.slice(2))] : [`${nBab}.`, nTab];
  return new Paragraph({ style: "KetTabel", children: [t(`Tabel ${awal}`),
    new SimpleField(`SEQ Tabel${urut === 1 ? " \\r 1" : ""} \\* ARABIC`, String(urut)), t(" " + s)] });
}
function ketGambar(s, sumberTeks = null, kodeNo = null) {
  nGam += 1;
  const [awal, urut] = kodeNo ? ["L.", Number(kodeNo.slice(2))] : [`${nBab}.`, nGam];
  return new Paragraph({ style: "KetGambar", children: [t(`Gambar ${awal}`),
    new SimpleField(`SEQ Gambar${urut === 1 ? " \\r 1" : ""} \\* ARABIC`, String(urut)), t(" " + s + (sumberTeks ? ` (sumber: ${sumberTeks})` : ""))] });
}
const sumber = (s) => new Paragraph({ spacing: { before: 60, after: 160 }, children: [t("Sumber: " + s, { size: 20, italics: true })] });

function tabel(header, baris, porsi, o = {}) {
  const tot = porsi.reduce((a, b) => a + b, 0);
  const lebar = porsi.map(p => Math.floor(LEBAR * p / tot));
  lebar[lebar.length - 1] += LEBAR - lebar.reduce((a, b) => a + b, 0);
  const uk = o.ukuran || 20;
  const sel = (isi, j, kepala) => new TableCell({
    width: { size: lebar[j], type: WidthType.DXA }, borders: { top: GARIS, bottom: GARIS, left: GARIS, right: GARIS },
    margins: { top: 30, bottom: 30, left: 60, right: 60 }, verticalAlign: VerticalAlign.CENTER,
    children: [new Paragraph({ spacing: { after: 0, line: 240 },
      alignment: kepala ? AlignmentType.CENTER : ((o.kanan || []).includes(j) ? AlignmentType.RIGHT
        : (o.tengah || []).includes(j) ? AlignmentType.CENTER : AlignmentType.LEFT),
      children: [t(String(isi), { size: uk, bold: kepala })] })],
  });
  return [new Table({ width: { size: LEBAR, type: WidthType.DXA }, columnWidths: lebar,
    rows: [new TableRow({ tableHeader: true, cantSplit: true, children: header.map((h, j) => sel(h, j, true)) })]
      .concat(baris.map(r => new TableRow({ cantSplit: true, children: r.map((c, j) => sel(c, j, false)) }))) }),
    new Paragraph({ spacing: { before: 0, after: 120, line: 240 }, children: [] })];
}
function gambar(file, lebarPx = 560, tinggiMaks = 0) {
  if (process.env.TANPA_GAMBAR) return new Paragraph({ children: [t("[gambar " + path.basename(file) + "]")] });
  const buf = fs.readFileSync(file);
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  let lebar = lebarPx, tinggi = Math.round(lebarPx * h / w);
  if (tinggiMaks && tinggi > tinggiMaks) { lebar = Math.round(lebar * tinggiMaks / tinggi); tinggi = tinggiMaks; }
  const nama = path.basename(file);
  return new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 0 },
    children: [new ImageRun({ type: "png", data: buf, transformation: { width: lebar, height: tinggi }, altText: { title: nama, description: nama, name: nama } })] });
}
// persamaan bernomor: rumus di tengah, nomor (bab.urut) rata kanan
let nRumus = 0;
const mr = (x) => new MathRun(x);
const sub = (a, b) => new MathSubScript({ children: [mr(a)], subScript: typeof b === "string" ? [mr(b)] : b });
const kurung = (...c) => new MathRoundBrackets({ children: c });
function persamaan(...komponen) {
  nRumus += 1;
  return new Paragraph({ tabStops: [{ type: TabStopType.CENTER, position: Math.floor(LEBAR / 2) }, { type: TabStopType.RIGHT, position: LEBAR }],
    spacing: { before: 120, after: 120 }, keepNext: false,
    children: [t("\t"), new Rumus({ children: komponen }), t(`\t(${nBab}.${nRumus})`)] });
}
const bukti = (n, l, tm) => gambar(path.join(BUKTI, n), l, tm);
const tengah = (s, o = {}, sp = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0, line: SPASI, ...sp }, children: [t(s, o)] });

// ---------------------------------------------------------------- data uji black box (sumber tunggal: tabel bagian 3 docs/pengujian_blackbox.md)
const BB = fs.readFileSync(path.join(ROOT, "docs", "pengujian_blackbox.md"), "utf8").split("\n")
  .filter(l => /^\| BB\d\d /.test(l)).map(l => l.split("|").slice(1, -1).map(c => c.trim().replace(/`/g, ""))).filter(r => r.length === 8);
// kolom: 0 ID, 1 Fitur/Tab, 2 Skenario, 3 Langkah, 4 Harapan, 5 Aktual, 6 Status, 7 Bukti
const bbOk = BB.filter(r => r[6] === "Berhasil").length, bbGagal = BB.length - bbOk;
const BB_KELOMPOK = [
  ["Halaman dan kelima tab", 1, 2], ["Filter tahun 2023 sampai 2026", 3, 6], ["Filter kecamatan, puskesmas, cluster, dan kombinasinya", 7, 11],
  ["Kombinasi filter tanpa data", 12, 13], ["Tab ML dan daftar posyandu prioritas", 14, 19], ["Unduh daftar (CSV)", 20, 20],
  ["Tren antartahun dan insight", 21, 23], ["Kecocokan KPI dengan query DWH", 24, 24], ["Tampilan label grafik dan format tabel", 25, 26],
  ["Akun dashboard baca-saja", 27, 27],
].map(([nama, a, b]) => {
  const r = BB.filter(x => { const n = Number(x[0].slice(2)); return n >= a && n <= b; });
  const ok = r.filter(x => x[6] === "Berhasil").length;
  return [nama, a === b ? `BB${String(a).padStart(2, "0")}` : `BB${String(a).padStart(2, "0")}–BB${String(b).padStart(2, "0")}`, String(r.length), String(ok), String(r.length - ok)];
});
if (BB.length !== 27) throw new Error("tabel black box di docs/pengujian_blackbox.md tidak berisi 27 kasus: " + BB.length);

// ---------------------------------------------------------------- data uji skala
const X = { x1: SD.x1, x10: SD.x10, x50: SD.x50 };
const dur = (k, task) => (X[k].task[task] || {}).detik;
const mb = (k, sc) => (X[k].schema[sc] || {}).mb;
const mem = (k, c) => (X[k].memori[c] || {}).mib;
const lat = (k, q) => (X[k].latensi[q] || {}).ms;
const thr = (k) => X[k].baris_fakta && X[k].total_detik ? X[k].baris_fakta / X[k].total_detik : null;
const latSel = (k, q) => lat(k, q) == null ? "belum diukur" : id(lat(k, q), 1) + " ms";

// ---------------------------------------------------------------- halaman judul (seksi 1)
const sampul = [
  tengah("LAPORAN UJIAN AKHIR SEMESTER", { size: 28, bold: true }, { before: 600 }),
  tengah("MATA KULIAH KECERDASAN BISNIS", { size: 28, bold: true }),
  tengah("BIDANG / PEMINATAN: BIG DATA", { size: 28, bold: true }, { after: 1100 }),
  tengah("DESAIN DATA WAREHOUSE", { size: 30, bold: true }),
  tengah("LAPORAN KUNJUNGAN POSYANDU", { size: 30, bold: true }),
  tengah("DINAS KESEHATAN KOTA BANJARMASIN", { size: 30, bold: true }, { after: 1600 }),
  tengah("Oleh:", { size: 24 }),
  tengah("Muhammad Dzul Fathi Ahyan", { size: 24, bold: true }),
  tengah("NIM 2410817210011", { size: 24 }, { after: 2200 }),
  tengah("PROGRAM STUDI TEKNOLOGI INFORMASI", { size: 26, bold: true }),
  tengah("FAKULTAS TEKNIK", { size: 26, bold: true }),
  tengah("UNIVERSITAS LAMBUNG MANGKURAT", { size: 26, bold: true }),
  tengah("BANJARMASIN", { size: 26, bold: true }),
  tengah("2026", { size: 26, bold: true }),
];

// ---------------------------------------------------------------- halaman depan (seksi 2, romawi)
const ttd = (kiri, kanan) => new Table({ width: { size: LEBAR, type: WidthType.DXA }, columnWidths: [Math.floor(LEBAR / 2), LEBAR - Math.floor(LEBAR / 2)], rows: [new TableRow({
  children: [kiri, kanan].map((b, k) => new TableCell({ width: { size: k ? LEBAR - Math.floor(LEBAR / 2) : Math.floor(LEBAR / 2), type: WidthType.DXA },
    borders: { top: TANPA, bottom: TANPA, left: TANPA, right: TANPA },
    children: b.map((s, i) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0, line: SPASI, before: i === 2 ? 1200 : 0 }, children: [t(s)] })) })) })] });
// Halaman tempat scan lembar resmi dosen: satu kotak bergaris berisi penanda yang diganti dengan gambar hasil scan.
const tempatScan = (penanda, putus) => [
  new Paragraph({ pageBreakBefore: putus, spacing: { after: 0 }, children: [] }),
  new Table({ width: { size: LEBAR, type: WidthType.DXA }, columnWidths: [LEBAR], rows: [new TableRow({ height: { value: 12000, rule: "atLeast" },
    children: [new TableCell({ width: { size: LEBAR, type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER,
      borders: { top: GARIS, bottom: GARIS, left: GARIS, right: GARIS },
      children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [t(penanda, { bold: true, size: 26 })] }),
        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120 }, children: [t("Hapus kotak ini lalu sisipkan gambar hasil scan satu halaman penuh.", { italics: true, size: 20 })] })] })] })] }),
];
const depan = [
  ...tempatScan("[TEMPEL SCAN LEMBAR PERSETUJUAN MAJU UAS]", false),
  ...tempatScan("[TEMPEL SCAN LEMBAR KONSULTASI]", true),
  judulDepan("KATA PENGANTAR"),
  P("Puji syukur penyusun panjatkan kepada Allah SWT karena laporan Ujian Akhir Semester mata kuliah Kecerdasan Bisnis bidang Big Data yang berjudul " + JUDUL + " dapat diselesaikan. Laporan ini disusun untuk memenuhi tugas UAS pada Program Studi Teknologi Informasi, Fakultas Teknik, Universitas Lambung Mangkurat."),
  P("Laporan ini membahas rancangan dan implementasi data warehouse untuk laporan kunjungan posyandu. Sistem mengambil data dari berkas Excel, buku data kependudukan berformat PDF, dan tabel stunting pada portal Satu Data, lalu menyimpannya di data lake, mengolahnya melalui pipeline yang terjadwal, memeriksa mutunya, dan memuatnya ke data warehouse. Hasilnya dipakai untuk mengelompokkan posyandu dengan K-Means dan ditampilkan pada dashboard. Peran penyusun sebagai data engineer Dinas Kesehatan merupakan skenario tugas, sehingga laporan ini bukan dokumen resmi dinas."),
  P("Penyusun mengucapkan terima kasih kepada dosen pengampu mata kuliah Kecerdasan Bisnis atas bimbingan dan masukan selama penyusunan proyek, serta kepada semua pihak yang membantu. Penyusun menyadari bahwa sistem dan laporan ini masih memiliki keterbatasan, dan keterbatasan tersebut dicatat pada subbab 4.10. Kritik dan saran sangat penyusun harapkan untuk perbaikan."),
  new Paragraph({ spacing: { before: 360, after: 0, line: SPASI }, alignment: AlignmentType.RIGHT, children: [t("Banjarmasin, Desember 2026")] }),
  new Paragraph({ spacing: { before: 960, after: 0, line: SPASI }, alignment: AlignmentType.RIGHT, children: [t("Muhammad Dzul Fathi Ahyan")] }),
  judulDepan("DAFTAR ISI"),
  new TableOfContents("Daftar Isi", { hyperlink: true, headingStyleRange: "1-2" }),
  judulDepan("DAFTAR TABEL"),
  new TableOfContents("Daftar Tabel", { hyperlink: true, captionLabelIncludingNumbers: "Tabel" }),
  judulDepan("DAFTAR GAMBAR"),
  new TableOfContents("Daftar Gambar", { hyperlink: true, captionLabelIncludingNumbers: "Gambar" }),
  judulDepan("DAFTAR LAMPIRAN"),
  ...["Lampiran 1. Lembar Persetujuan Maju UAS", "Lampiran 2. Lembar Konsultasi", "Lampiran 3. Sumber dan Sampel Dataset",
    "Lampiran 4. Dokumentasi Data Lake", "Lampiran 5. DAG, Log ETL, dan Monitoring", "Lampiran 6. Data Quality dan Validasi",
    "Lampiran 7. Skema dan Isi Data Warehouse dan Data Mart", "Lampiran 8. Hasil Training dan Evaluasi Model", "Lampiran 9. Screenshot Dashboard Final",
    "Lampiran 10. Dokumentasi Pengujian Skalabilitas dan Performa", "Lampiran 11. Kasus Uji Black Box Dashboard"].map(s => new Paragraph({ spacing: { after: 60, line: SPASI }, children: [t(s)] })),
];

const isi = [];
// ---------------------------------------------------------------- BAB I
isi.push(bab("PENDAHULUAN"),
  H2("1.1 Latar Belakang"),
  P("Posyandu menjadi layanan kesehatan dasar terdekat bagi ibu hamil, balita, remaja, usia produktif, dan lansia. Di Kota Banjarmasin, Dinas Kesehatan menerima laporan kunjungan posyandu dari puskesmas setiap bulan. Jumlah posyandu yang melapor bertambah dari 395 posyandu pada 2023 dan 2024 menjadi 487 posyandu pada 2025 dan 490 posyandu pada 2026."),
  P("Dinas menyimpan seluruh laporan itu dalam satu berkas Excel. Setiap sheet tahunan memuat 305 kolom, yaitu lima kolom identitas dan kombinasi dua belas bulan, lima kelompok sasaran, serta lima metrik. Berkas itu memakai header tiga tingkat, menyimpan persen sebagai teks, dan tidak memiliki kode posyandu resmi. Data pendukung yang relevan berada di tempat lain, yaitu buku data kependudukan dari Disdukcapil dalam bentuk PDF dan tabel stunting per kelurahan pada portal Satu Data."),
  P("Pengolahan manual dengan spreadsheet tidak dapat menggabungkan ketiga sumber tersebut secara konsisten, tidak menyimpan jejak perubahan data, dan tidak mendeteksi angka yang tidak wajar. Dinas memerlukan pipeline yang mengambil data dari beberapa format, menyimpan data mentah untuk audit, memeriksa mutu data, dan menyajikan hasilnya sebagai daftar prioritas. Pendekatan big data dipakai karena karakteristik keragaman format dan mutu data yang rendah, sedangkan volume datanya masih kecil."),
  H2("1.2 Urgensi"),
  P("Laporan posyandu menjadi dasar pemantauan pertumbuhan balita dan deteksi stunting. Pemerintah menetapkan percepatan penurunan stunting sebagai program nasional melalui Peraturan Presiden Nomor 72 Tahun 2021 (Presiden Republik Indonesia, 2021), dan penilaian pertumbuhan balita mengacu pada Standar Antropometri Anak (Kementerian Kesehatan Republik Indonesia, 2020). Survei Kesehatan Indonesia 2023 menyajikan status gizi balita sampai tingkat kabupaten dan kota (Badan Kebijakan Pembangunan Kesehatan, 2024), tetapi pemantauan per posyandu tetap bergantung pada laporan bulanan. Apabila angka cakupan tidak dianalisis tepat waktu, balita yang tidak ditimbang dapat terlewat dan gangguan pertumbuhan terlambat terdeteksi. Cakupan penimbangan bayi balita setahun penuh mencapai 68,5 persen pada 2023, naik menjadi 74,4 persen pada 2024, lalu turun menjadi 58,7 persen pada 2025. Sasaran balita Desember 2025 pada laporan posyandu hanya 59 persen dari jumlah penduduk berusia 0 sampai 4 tahun."),
  P("Angka yang tidak wajar juga berisiko dipakai sebagai target. Laporan 2023 sampai 2026 memuat 2.073 baris anomali, termasuk Sasaran di atas 10.000 orang untuk satu posyandu. Sistem yang dapat memproses ulang data dari arsip mentah, menandai anomali, dan memperbarui hasil setiap bulan akan membantu dinas mengalokasikan pembinaan, alat antropometri, dan pelatihan kader secara lebih tepat."),
  H2("1.3 Rumusan Masalah"),
  N("Bagaimana membangun pipeline terjadwal yang memuat laporan posyandu, data penduduk, dan data stunting dari raw zone sampai data warehouse, sehingga kesembilan pemeriksaan quality gate (Q01 sampai Q09) lulus, selisih total Sasaran dan Cakupan antara staging dan tabel fakta bernilai nol, hasilnya cocok dengan angka acuan UTS, dan data dapat dipulihkan dari backup?"),
  N("Seberapa baik K-Means mengelompokkan posyandu untuk menyusun prioritas pembinaan dibandingkan baseline aturan manual, jika diukur dengan Silhouette, Davies-Bouldin, dan stabilitas antar-seed (Adjusted Rand Index minimal 0,80)?"),
  N("Bagaimana menyajikan hasil pipeline dan model dalam dashboard yang angka KPI-nya sama dengan hasil query data warehouse, lolos pengujian black box, dan menghasilkan sedikitnya tiga insight beserta rekomendasi bagi Dinas Kesehatan?"),
  N("Bagaimana performa pipeline ketika data diperbesar hingga 50 kali, dan di tahap mana bottleneck-nya?"),
  H2("1.4 Tujuan"),
  N("Membangun pipeline terjadwal dari ingestion, data lake, staging, transformasi, quality gate, sampai data warehouse dan data mart, lengkap dengan logging, retry, karantina, dan backup, dengan target sembilan pemeriksaan quality gate lulus, selisih rekonsiliasi nol, dan restore yang teruji.", 1),
  N("Menerapkan clustering posyandu dengan K-Means dan membandingkannya dengan baseline aturan manual memakai Silhouette, Davies-Bouldin, dan Adjusted Rand Index antar-seed.", 1),
  N("Menghasilkan dashboard yang membaca data mart, menampilkan hasil model, menyajikan insight beserta rekomendasi, dan diuji dengan pengujian black box terhadap hasil query data warehouse.", 1),
  N("Mengukur performa pipeline, yaitu durasi, throughput, ukuran penyimpanan, dan memori, pada data asli serta data sintetis 10 kali dan 50 kali, lalu menentukan tahap yang menjadi bottleneck dan langkah pengembangannya.", 1),
  H2("1.5 Manfaat"),
  P("Bagi Dinas Kesehatan, sistem ini menyediakan KPI cakupan yang konsisten, daftar posyandu prioritas, dan daftar angka yang perlu diverifikasi. Bagi puskesmas, daftar prioritas memberi alasan yang dapat diperiksa di lapangan. Dari sisi rekayasa data, pipeline yang terjadwal mengurangi pekerjaan manual, menjaga jejak data dari berkas mentah sampai dashboard, dan memungkinkan pemulihan setelah kerusakan."),
  H2("1.6 Ruang Lingkup dan Batasan"),
  P("Proyek ini mencakup laporan kunjungan posyandu Kota Banjarmasin periode Januari 2023 sampai September 2026, data alat antropometri bulan Juni 2026, data kader tahun 2026, data penduduk Semester II 2025, dan data stunting 2024 serta 2025. Pemrosesan dilakukan secara batch karena sumber diperbarui bulanan, semesteran, dan tahunan. Metode machine learning yang dipakai adalah clustering. Seluruh sistem berjalan pada Docker di satu laptop dengan PostgreSQL 16, object storage kompatibel S3, Apache Airflow, scikit-learn, dan Streamlit."),
  P("Proyek ini tidak menghitung prevalensi stunting karena data stunting hanya berupa jumlah balita, sehingga laporan memakai istilah rasio. Dataset asli bersifat privat dan tidak diunggah ke repository. Repository menyediakan dataset sampel sintetis dengan format yang sama agar pipeline tetap dapat dijalankan. Laporan ini merupakan studi kasus tugas kuliah dan bukan dokumen resmi Dinas Kesehatan maupun saran medis atau saran kebijakan profesional."),
  H2("1.7 Karakteristik Big Data (3V/5V)"),
  P("Laney (2001) menggambarkan big data melalui tiga dimensi, yaitu volume, velocity, dan variety; veracity dan value kemudian lazim ditambahkan sehingga menjadi 5V. Volume data pada proyek ini kecil, dan penyusun menyatakannya secara terbuka. Karakteristik yang dapat dibuktikan dari data adalah variety, velocity, dan veracity, sedangkan value terlihat dari keluaran sistem. Tabel 1.1 merangkum bukti setiap karakteristik."),
  judulTabel("Bukti karakteristik big data pada kasus posyandu"),
  tabel(["Karakteristik", "Bukti pada data dan sistem", "Pengaruh pada rancangan"], [
    ["Volume", "Fakta kunjungan berjumlah 106.020 baris, database DWH 179,7 MiB, dan raw zone 35,9 MiB (18 objek)", "Satu server mencukupi; batasnya diukur dengan uji beban sintetis 10 dan 50 kali"],
    ["Variety", "Excel berheader tiga tingkat, tabel PDF 163 halaman, tabel web, dan data pribadi kader", "Ingestion per format, staging menyimpan nilai asli, dan pseudonimisasi"],
    ["Velocity", "Laporan bulanan, data penduduk semesteran, dan data stunting tahunan", "Pipeline batch terjadwal setiap tanggal 10 dan backup harian"],
    ["Veracity", "2.073 baris anomali, persen berbentuk teks, Sasaran di atas 10.000, dan tidak ada kode posyandu", "19 aturan transformasi, penanda anomali, quality gate, dan karantina"],
    ["Value", "Dinas memerlukan prioritas pembinaan dan daftar angka yang perlu diverifikasi", "Data mart, clustering, daftar prioritas, dan dashboard"],
  ], [16, 46, 38]),
);

// ---------------------------------------------------------------- BAB II
isi.push(bab("DESAIN DAN RANCANGAN BIG DATA"),
  H2("2.1 Analisis Kebutuhan dan Business Requirement"),
  P("Kebutuhan sistem disusun dari masalah bisnis menuju keluaran yang dipakai dinas. Tabel 2.1 merangkum hubungan tersebut."),
  judulTabel("Analisis kebutuhan dari masalah sampai dampak"),
  tabel(["Masalah", "Kebutuhan data", "Kebutuhan analitik", "Keluaran", "Dampak"], [
    ["Prioritas pembinaan tidak jelas", "Cakupan per posyandu, alat, kader", "Pengelompokan profil posyandu", "Daftar prioritas dan rekomendasi", "Pembinaan tepat sasaran"],
    ["Alat antropometri kurang", "Snapshot alat per posyandu", "Kelengkapan alat standar", "Cluster kekurangan alat", "Pengadaan alat terarah"],
    ["Angka tidak wajar", "Nilai asli dan riwayat bulanan", "Deteksi anomali berbasis aturan", "Daftar anomali per puskesmas", "Target dihitung dari angka yang sahih"],
    ["Sasaran tidak sesuai penduduk", "Penduduk 0 sampai 4 tahun per kelurahan", "Perbandingan Sasaran dengan penduduk", "Rasio per kelurahan", "Daftar sasaran diperbarui"],
  ], [20, 20, 20, 20, 20]),
  H2("2.2 Stakeholder, Data Owner, dan User"),
  judulTabel("Pemetaan stakeholder dan hak akses"),
  tabel(["Pihak", "Peran", "Kebutuhan informasi", "Hak akses"], [
    ["Dinas Kesehatan (bidang kesehatan masyarakat)", "Pemilik data laporan dan pengguna utama", "KPI, prioritas, anomali", "Membaca dashboard (akun baca-saja)"],
    ["Puskesmas", "Pengirim laporan dan pelaksana verifikasi", "Daftar prioritas dan anomali di wilayahnya", "Menerima unduhan daftar prioritas"],
    ["Disdukcapil", "Pemilik data penduduk (E1)", "Tidak ada", "Sumber data publik"],
    ["Pengelola portal Satu Data", "Penyedia data stunting (E2)", "Tidak ada", "Sumber data publik"],
    ["Kader posyandu", "Subjek data pribadi", "Tidak ada", "Data dipseudonimkan, alamat tidak dimuat"],
    ["Data engineer", "Pembangun dan pengelola pipeline", "Log, quality gate, backup", "Akun ETL dan admin Airflow"],
  ], [24, 26, 26, 24]),
  H2("2.3 Data Sources dan Data Profiling"),
  P("Sistem memakai satu sumber internal dan dua sumber eksternal, yaitu data agregat kependudukan (Dinas Kependudukan dan Pencatatan Sipil Kota Banjarmasin, 2026) dan jumlah balita stunting per kelurahan (Dinas Kesehatan Kota Banjarmasin, 2025). Tabel 2.3 merinci ketiganya, sedangkan Tabel 2.4 merangkum hasil profiling awal."),
  judulTabel("Sumber data"),
  tabel(["Kode", "Dataset", "Format dan ukuran", "Record dan periode", "Frekuensi"], [
    ["I", "Laporan Kunjungan Posyandu, Dinas Kesehatan (internal)", "Excel 6 sheet, 2,52 MB", "395, 395, 487, dan 490 posyandu per tahun, 2023 sampai September 2026; alat 490 baris (Juni 2026); kader 2.545 baris", "Bulanan"],
    ["E1", "Data Agregat Kependudukan Semester II 2025, Disdukcapil", "PDF 163 halaman, 9,11 MB", "Penduduk 52 kelurahan menurut 16 kelompok umur dan jenis kelamin; 0 sampai 4 tahun sebanyak 39.805 jiwa", "Semesteran"],
    ["E2", "Jumlah balita stunting per kelurahan, Satu Data Kota Banjarmasin", "Tabel web, 2 halaman, masing-masing 0,22 MB", "52 kelurahan; 1.432 balita (2024) dan 1.531 balita (2025)", "Tahunan"],
  ], [6, 26, 18, 38, 12], { tengah: [0] }),
  sumber("dq.ingest_manifest pada run final2_tahap10__20261116 dan inventaris berkas sumber."),
  judulTabel("Hasil profiling awal"),
  tabel(["Aspek", "Temuan"], [
    ["Missing value", "Sasaran pada September sampai Desember 2023 hanya terisi pada 376 sampai 377 dari 395 posyandu; 12.082 baris 2023 dan 10.856 baris 2024 tidak memiliki layanan pada kelompok tersebut"],
    ["Tipe data", "Kolom persen tersimpan sebagai teks; satu sel jumlah alat berisi tanda hubung"],
    ["Duplikasi", "Nama posyandu ditulis dengan format berbeda antartahun; setelah normalisasi tidak ada kunci ganda"],
    ["Outlier dan anomali", "38 sel Sasaran di atas 10.000; Cakupan melebihi Sasaran pada 36, 50, 84, dan 163 sel untuk 2023 sampai 2026; total 2.073 baris bertanda anomali"],
    ["Struktur", "Header sheet 2025 bergeser satu baris; sheet alat memuat satu baris total tanpa label; sheet kader memuat satu kolom tanpa header"],
    ["Data pribadi", "Sheet kader memuat nama, alamat, dan usia; dua baris tidak memiliki jenis kelamin"],
  ], [20, 80]),
  H2("2.4 Arsitektur Big Data End-to-End"),
  P("Gambar 2.1 memperlihatkan arsitektur sistem. Data mengalir dari sumber ke ingestion, raw zone, staging, transformasi, quality gate, data warehouse, data mart, machine learning, dan dashboard. Airflow mengatur seluruh langkah, dan tabel pada schema dq mencatat status serta lineage. Lapisan penyimpanan disusun setara dengan pola Bronze, Silver, dan Gold, yaitu raw zone sebagai Bronze, staging dan curated sebagai Silver, serta data warehouse dan data mart sebagai Gold."),
  gambar(path.join(DIAGRAM, "arsitektur.png"), 578),
  ketGambar("Arsitektur big data end-to-end"),
  H2("2.5 Data Ingestion dan Data Lake"),
  P("Raw zone menyimpan setiap berkas apa adanya dengan pola kunci raw/sumber/tanggal_ingest/nama_berkas. Pola ini berfungsi sebagai partisi menurut sumber dan tanggal pengambilan. Format berkas mengikuti format aslinya, yaitu XLSX, PDF, dan HTML, sehingga skema baru diterapkan ketika data dibaca oleh staging. Objek yang sudah tersimpan tidak pernah ditimpa, dan bucket raw memakai versioning. Setiap pengambilan tercatat pada dq.ingest_manifest bersama checksum SHA-256 agar data dapat diaudit dan diproses ulang. Pola ini mengikuti fungsi utama data lake, yaitu menyimpan data mentah dalam format asli dan menerapkan skema ketika data dibaca, dengan metadata sebagai syarat agar data dapat ditemukan dan dilacak (Nargesian dkk., 2019; Hai dkk., 2023)."),
  H2("2.6 Desain ETL dan Data Pipeline"),
  P("Pipeline memakai pola ETL dengan pemrosesan batch penuh. Tahap extract mengunggah berkas ke raw zone. Tahap staging meratakan header tiga tingkat dan mengubah data menjadi satu baris per posyandu, bulan, dan kelompok sasaran. Tahap transformasi menerapkan aturan T01 sampai T19 yang mencakup cleaning, penanganan missing value, standardisasi nama, validasi, integrasi dengan data eksternal, enrichment rasio stunting, aturan bisnis anomali, konversi tipe, dan pseudonimisasi. Tahap load memuat dimensi secara upsert dan memuat ulang fakta dalam satu transaksi. Gambar 2.2 memperlihatkan alur tersebut beserta titik pemeriksaan mutu data dan jalur kegagalannya."),
  gambar(path.join(DIAGRAM, "alur_etl_quality_gate.png"), 336),
  ketGambar("Alur ETL dengan quality gate, karantina, dan rollback"),
  P("Pemrosesan batch dipilih karena sumber hanya berubah bulanan, semesteran, atau tahunan, sehingga streaming tidak memberi manfaat tambahan. Muat ulang penuh dipakai karena volume masih kecil dan hasilnya selalu sama untuk input yang sama. Uji skalabilitas pada Bab IV menunjukkan kapan pendekatan ini perlu diganti dengan muat inkremental."),
  H2("2.7 Orchestration, Scheduling, dan Dependency"),
  P("Apache Airflow (Apache Software Foundation, 2026) menjalankan DAG posyandu_pipeline setiap tanggal 10 pukul 02.00 WITA, karena laporan puskesmas masuk paling lambat tanggal 5. Tiga task ingestion berjalan paralel, diikuti lima task staging, transformasi, quality gate, load, pembangunan data mart, pelatihan model, dan penyegaran dashboard. Pengaturan catchup bernilai false, max_active_runs bernilai satu, dan setiap task diulang tiga kali dengan jeda yang makin panjang. DAG posyandu_backup berjalan setiap hari pukul 01.00 WITA."),
  H2("2.8 Data Quality, Error Handling, Monitoring, dan Logging"),
  P("Pemeriksaan mutu data disusun dari tiga kegiatan yang juga dipakai untuk menilai perangkat kualitas data, yaitu profiling, pengukuran dengan metrik, dan pemantauan otomatis (Ehrlinger & Wöß, 2022). Quality gate memuat sembilan pemeriksaan. Enam pemeriksaan berjalan sebelum load, dan tiga pemeriksaan berjalan di dalam transaksi load. Ambang batasnya bersifat mutlak: kunci ganda, selisih rekonsiliasi, foreign key tanpa pasangan, dan kolom data pribadi harus bernilai nol. Batch yang gagal pemeriksaan kritis dialihkan ke task quarantine, sedangkan kegagalan di dalam transaksi membatalkan seluruh perubahan. Callback Airflow mencatat setiap percobaan ulang dan kegagalan pada dq.batch_log dan dq.dq_log, dan catatan disimpan sementara di outbox ketika database sendiri sedang mati."),
  H2("2.9 Data Warehouse, Data Mart, dan OLAP"),
  P("Data warehouse dirancang dengan pemodelan dimensional (Kimball & Ross, 2013) dan memakai galaxy schema, yaitu lima tabel fakta yang memakai dimensi secara bersama. Grain tabel fakta utama adalah satu posyandu, satu bulan, dan satu kelompok sasaran. Setiap dimensi memiliki surrogate key. Dimensi posyandu memakai slowly changing dimension tipe 2, sehingga perpindahan posyandu ke puskesmas lain tercatat sebagai versi baru dengan posyandu_id yang tetap. Data warehouse menyimpan data rinci, sedangkan data mart pada schema mart menyimpan ringkasan siap pakai yang dibangun ulang dari dw pada setiap run. Dashboard hanya membaca data mart dengan akun baca-saja, dan model machine learning mengambil inputnya dari tabel profil posyandu pada data mart. Gambar 2.3 memperlihatkan ERD galaxy schema, sedangkan jumlah baris setiap tabel data warehouse dan data mart hasil query psql terdapat pada Lampiran 7."),
  gambar(path.join(DIAGRAM, "erd_galaxy_schema.png"), 578),
  ketGambar("ERD galaxy schema data warehouse"),
  H2("2.10 Metadata, Data Lineage, Governance, dan Security"),
  judulTabel("Rancangan metadata, lineage, dan keamanan"),
  tabel(["Aspek", "Penerapan"], [
    ["Metadata teknis", "DDL dengan komentar tabel, manifest berkas (checksum, ukuran, waktu, asal), dan versi image Docker yang dikunci"],
    ["Metadata operasional", "dq.batch_log (status dan durasi task), dq.quality_result (Q01 sampai Q09), dq.dq_log (temuan per aturan)"],
    ["Metadata bisnis", "Definisi KPI cakupan dan aturan status data dicatat pada komentar tabel dan dokumen keputusan"],
    ["Lineage", "Setiap baris staging, curated, dw, dan mart membawa batch_id; staging menyimpan manifest_id dan nomor baris sumber"],
    ["Credential", "Kata sandi dan kunci pseudonim disimpan di berkas .env yang tidak di-commit"],
    ["Akses berbasis peran", "Akun ETL memiliki schema DWH; akun dashboard hanya dapat SELECT pada dw dan mart dengan transaksi baca-saja"],
    ["Data sensitif", "Nama kader diganti pseudonim HMAC, alamat tidak dimuat, usia diubah menjadi kelompok umur; Q06 memeriksa tidak ada kolom nama atau alamat"],
    ["Jaringan", "Seluruh port hanya terbuka pada 127.0.0.1"],
  ], [24, 76]),
  H2("2.11 Backup dan Disaster Recovery"),
  P("Backup harian mencakup database DWH, database metadata Airflow, dan seluruh objek raw zone. Retensi menyimpan tujuh dump harian dan empat dump mingguan. Target RPO adalah 24 jam karena backup berjalan sekali sehari, sedangkan data hanya berubah ketika pipeline bulanan berjalan. Pipeline bersifat idempoten, sehingga run ulang dengan input yang sama memberi hasil yang sama. Gambar 2.4 memperlihatkan alur backup dan pemulihan."),
  gambar(path.join(DIAGRAM, "alur_backup_dr.png"), 159, 807),
  ketGambar("Alur backup harian dan pemulihan (disaster recovery)"),
  H2("2.12 Rancangan Advanced Analytics dan Machine Learning"),
  P("Masalah analitik pada proyek ini adalah menemukan kelompok posyandu dengan profil kinerja dan sumber daya yang mirip. Data tidak memiliki label, sehingga metode yang dipakai adalah clustering. K-Means dipilih sebagai model karena cepat dan mudah diinterpretasikan melalui pusat cluster. Implementasinya memakai scikit-learn (Pedregosa dkk., 2011) dengan inisialisasi k-means++ (Arthur & Vassilvitskii, 2007). Pengelompokan berbasis aturan manual dipakai sebagai baseline untuk mengukur manfaat model."),
  P("Fitur model berasal dari data mart, yaitu cakupan ibu hamil dan bayi balita 2025, persentase baris laporan beranomali, kelengkapan alat standar, jumlah kader, dan persentase kader terlatih. Clustering tidak memerlukan pembagian data latih dan uji karena tidak ada label untuk diprediksi. Validasi dilakukan dengan metrik internal, stabilitas hasil pada sepuluh seed, kesesuaian dengan baseline, dan uji reprodusibilitas pada lingkungan yang berbeda. Fitur cakupan dan anomali memakai periode 2025, sedangkan fitur alat dan kader memakai snapshot 2026 karena data tahun sebelumnya tidak tersedia."),
  H3("Rumus K-Means dan metrik evaluasi"),
  P("K-Means mengukur kedekatan posyandu dengan pusat cluster memakai jarak Euclid pada fitur yang sudah distandardisasi, seperti pada Persamaan 2.1."),
  persamaan(mr("d"), kurung(sub("x", "i"), mr(", "), sub("μ", "k")), mr(" = "),
    new MathRadical({ children: [new MathSum({ subScript: [mr("j=1")], superScript: [mr("p")], children: [
      new MathSuperScript({ children: [kurung(sub("x", "ij"), mr(" − "), sub("μ", "kj"))], superScript: [mr("2")] })] })] })),
  P("Algoritma mencari pembagian cluster yang meminimumkan fungsi objektif J pada Persamaan 2.2, yaitu jumlah kuadrat jarak setiap posyandu ke pusat cluster-nya. Nilai J inilah yang dilaporkan scikit-learn sebagai inertia. Pusat cluster dihitung ulang sebagai rata-rata anggotanya (Persamaan 2.3), dan kedua langkah diulang sampai pembagian cluster tidak berubah."),
  persamaan(mr("J = "), new MathSum({ subScript: [mr("k=1")], superScript: [mr("K")], children: [
    new MathSum({ subScript: [sub("x", "i"), mr("∈"), sub("C", "k")], children: [
      new MathSuperScript({ children: [mr("d"), kurung(sub("x", "i"), mr(", "), sub("μ", "k"))], superScript: [mr("2")] })] })] })),
  persamaan(sub("μ", "k"), mr(" = "), new MathFraction({ numerator: [mr("1")], denominator: [mr("|"), sub("C", "k"), mr("|")] }),
    new MathSum({ subScript: [sub("x", "i"), mr("∈"), sub("C", "k")], children: [sub("x", "i")] })),
  Pm("Keterangan simbol: x_{i} adalah vektor fitur posyandu ke-i; x_{ij} adalah nilai fitur ke-j pada posyandu tersebut; μ_{kj} adalah nilai fitur ke-j pada pusat cluster ke-k; p adalah jumlah fitur, yaitu enam; K adalah jumlah cluster; C_{k} adalah himpunan posyandu pada cluster ke-k; |C_{k}| adalah jumlah anggotanya; dan μ_{k} adalah pusat (centroid) cluster ke-k."),
  P("Silhouette (Rousseeuw, 1987) dihitung untuk setiap posyandu dengan Persamaan 2.4, lalu dirata-ratakan untuk seluruh n posyandu dengan Persamaan 2.5. Nilai a(i) adalah rata-rata jarak posyandu i ke posyandu lain dalam cluster yang sama, sedangkan b(i) adalah rata-rata jarak posyandu i ke anggota cluster lain yang paling dekat dengannya. Nilai s(i) berada pada rentang −1 sampai 1. Nilai mendekati 1 berarti posyandu jauh lebih dekat ke cluster-nya sendiri, nilai sekitar 0 berarti posyandu berada di perbatasan dua cluster, dan nilai negatif berarti posyandu lebih cocok masuk cluster lain."),
  persamaan(mr("s"), kurung(mr("i")), mr(" = "), new MathFraction({ numerator: [mr("b"), kurung(mr("i")), mr(" − a"), kurung(mr("i"))],
    denominator: [mr("max"), new MathCurlyBrackets({ children: [mr("a"), kurung(mr("i")), mr(", b"), kurung(mr("i"))] })] })),
  persamaan(mr("S = "), new MathFraction({ numerator: [mr("1")], denominator: [mr("n")] }),
    new MathSum({ subScript: [mr("i=1")], superScript: [mr("n")], children: [mr("s"), kurung(mr("i"))] })),
  Pm("Indeks Davies-Bouldin (Davies & Bouldin, 1979) pada Persamaan 2.6 membandingkan sebaran di dalam cluster dengan jarak antarpusat cluster. Simbol σ_{k} adalah rata-rata jarak anggota cluster ke-k ke pusatnya, dan d(μ_{k}, μ_{l}) adalah jarak Euclid antara pusat cluster ke-k dan ke-l. Untuk setiap cluster diambil pasangan cluster lain yang paling mirip, lalu nilainya dirata-ratakan. Nilai yang lebih kecil berarti cluster lebih padat dan lebih terpisah, dan nilai minimumnya nol."),
  persamaan(mr("DBI = "), new MathFraction({ numerator: [mr("1")], denominator: [mr("K")] }),
    new MathSum({ subScript: [mr("k=1")], superScript: [mr("K")], children: [
      new MathSubScript({ children: [new MathRun("max")], subScript: [mr("l≠k")] }),
      new MathFraction({ numerator: [sub("σ", "k"), mr(" + "), sub("σ", "l")], denominator: [mr("d"), kurung(sub("μ", "k"), mr(", "), sub("μ", "l"))] })] })),
  P("Stabilitas antar-seed diukur dengan Adjusted Rand Index (Hubert & Arabie, 1985), yaitu kesamaan dua pembagian cluster yang sudah dikoreksi terhadap kesamaan karena kebetulan. Nilai 1 berarti dua pembagian identik dan nilai sekitar 0 berarti kesamaannya setara pembagian acak. Indeks Calinski-Harabasz (Caliński & Harabasz, 1974) dan inertia dicatat sebagai pembanding tambahan pada Lampiran 8."),
  H2("2.13 Rancangan Uji Skalabilitas dan Performa"),
  P("Uji performa mengukur durasi setiap task, throughput baris, ukuran setiap layer, latensi query analitik, serta pemakaian memori dan CPU setiap container. Uji skalabilitas memakai data sintetis yang diperbesar 10 kali dan 50 kali. Setiap posyandu disalin dengan akhiran SINTETIS pada namanya. Data sintetis hanya dipakai untuk uji beban pada lingkungan Docker terpisah yang dihapus setelah uji, dan tidak dipakai untuk mengklaim volume big data maupun untuk insight."),
  H2("2.14 Rancangan Dashboard BI"),
  P("Dashboard dirancang untuk pengguna dinas yang memerlukan ringkasan cepat dan daftar tindakan. Halaman ringkasan memuat lima KPI, yaitu cakupan, posyandu terlapor, posyandu dengan kader kurang dari lima orang, kelengkapan alat, dan rasio stunting. Dashboard juga memuat tren bulanan, daftar prioritas hasil model, rasio stunting per kelurahan, dan halaman kualitas data. Filter tahun, kecamatan, puskesmas, cluster, dan kelompok sasaran memungkinkan pengguna menelusuri data sampai tingkat puskesmas."),
  H2("2.15 Perubahan dari Rancangan UTS"),
  P("Rancangan pada dokumen UTS nomor BI-DW-001 Rev. 1.3 menjadi dasar sistem ini. Penyusun mengubah beberapa bagian karena kondisi data dan ketersediaan perangkat lunak berbeda dari perkiraan. Tabel 2.6 merangkum perubahan tersebut, dan rinciannya tercatat pada berkas docs/PERUBAHAN_DARI_UTS.md di repository."),
  judulTabel("Ringkasan perubahan dari rancangan UTS"),
  tabel(["No", "Komponen", "Rancangan UTS", "Implementasi UAS dan alasan"], [
    ["1", "Dashboard", "Metabase", "Streamlit, karena source code dashboard harus tersedia di repository"],
    ["2", "Data lake", "MinIO", "PGSTY Silo, karena image MinIO community tidak lagi tersedia"],
    ["3", "Orkestrasi", "Airflow tanpa versi", "Airflow 3.3.2 dikunci versinya agar hasil dapat direproduksi; cabang 3.3 sudah melewati masa dukungan sehingga pembaruan dicatat sebagai pekerjaan lanjutan (subbab 4.10 dan 5.2)."],
    ["4", "Dimensi alat", "10 baris", "11 baris, karena tensimeter dicatat sebagai data tidak tersedia"],
    ["5", "Dimensi waktu", "48 bulan", "49 anggota, karena data kader 2026 tidak memiliki bulan"],
    ["6", "Kelompok umur", "Pemetaan pendekatan", "Hanya kelompok 60 tahun ke atas yang tepat sama dengan kelompok sasaran"],
    ["7", "KPI kader", "32 dari 483 posyandu", "31 dari 482 posyandu, karena angka UTS keliru"],
    ["8", "Status tidak berlaku", "11.728 dan 10.785 baris", "12.082 dan 10.856 baris setelah aturan status diperjelas"],
    ["9", "Cara muat fakta", "Upsert per kunci", "Muat ulang dalam satu transaksi agar proses atomik"],
    ["10", "Cakupan ibu hamil 2025", "56,6%", "56,59% setelah filter KPI disamakan dengan prototipe UTS"],
    ["11", "Status data", "4 status", "5 status, dengan tambahan status cakupan tanpa sasaran"],
    ["12", "Fitur model", "8 fitur", "6 fitur, karena dua fitur tidak menambah mutu cluster"],
    ["13", "Perpindahan kecamatan", "Diperkirakan ada", "Tidak terdeteksi; data hanya memuat 13 perubahan puskesmas"],
    ["14", "Data mart", "3 tabel", "11 tabel sesuai kebutuhan dashboard"],
    ["15", "Pemilihan model", "Metrik internal", "Metrik internal dengan syarat ukuran cluster minimal 5%"],
    ["16", "Keluaran model", "Nomor cluster", "Nama cluster, prioritas, rekomendasi, dan peringkat posyandu"],
    ["17", "Backup", "Dump dan salinan bucket", "Ditambah metadata Airflow, verifikasi, dan retensi"],
    ["18", "Uji end-to-end", "Tidak dirinci", "Uji dari volume kosong dan uji pemulihan"],
    ["19", "Ukuran penyimpanan", "Beberapa sampai puluhan megabita, belum diukur; 3 schema", "179,7 MiB terukur pada 5 schema"],
  ], [6, 20, 28, 46], { tengah: [0] }),
  P("Dokumen UTS bagian 5.3 menyatakan bahwa ukuran penyimpanan diperkirakan beberapa megabita hingga puluhan megabita dan belum diukur. Perkiraan itu sesuai untuk schema dw yang berukuran 38,2 MiB. Ukuran total database mencapai 179,7 MiB (diukur ulang 13 Desember 2026, docs/bukti/65) karena implementasi UAS menambah schema curated dan mart, dan empat schema masing-masing menyimpan sekitar 106 ribu baris kunjungan."),
);

// ---------------------------------------------------------------- BAB III
isi.push(bab("IMPLEMENTASI SISTEM BIG DATA"),
  H2("3.1 Environment, Tools, dan Infrastruktur"),
  P("Seluruh layanan berjalan dengan Docker Compose pada laptop berprosesor Ryzen 7 5800H dengan memori 32 GB. Docker Desktop memakai WSL 2 dan memperoleh alokasi memori 15,5 GiB serta 16 prosesor logis. Tabel 3.1 merinci versi perangkat lunak."),
  judulTabel("Versi perangkat lunak"),
  tabel(["Komponen", "Versi", "Fungsi"], [
    ["Docker / Docker Compose", "29.8.2 / 5.6.0", "Menjalankan seluruh layanan"],
    ["PostgreSQL", "16.13", "Database DWH dan metadata Airflow"],
    ["PGSTY Silo", "RELEASE.2026-11-12", "Object storage kompatibel S3 untuk raw zone"],
    ["Apache Airflow", "3.3.2, Python 3.12", "Orkestrasi dengan LocalExecutor"],
    ["pandas / numpy", "3.0.5 / 2.5.3", "Pengolahan data"],
    ["scikit-learn", "1.9.1", "Clustering dan evaluasi"],
    ["openpyxl / pdfplumber / boto3", "3.1.5 / 0.11.10 / 1.43.75", "Pembacaan Excel, PDF, dan akses S3"],
    ["Streamlit / Plotly", "1.67.0 / 7.1.0", "Dashboard"],
  ], [34, 28, 38]),
  P("Repository disusun per lapisan, yaitu ingestion, etl, quality, dags, sql, ml, dashboard, backup, tests, dan docs. Folder data tidak di-commit karena berisi dataset privat, sedangkan folder data_sampel memuat dataset sintetis."),
  H2("3.2 Implementasi Data Ingestion"),
  P("Task ingest_excel dan ingest_pdf membaca berkas dari folder sumber, memeriksa tanda tangan format berkas, menghitung SHA-256, lalu mengunggah berkas ke bucket raw. Task ingest_web mengambil tabel stunting dari portal Satu Data dan menentukan perubahan dari checksum isi tabel. Potongan kode berikut memperlihatkan aturan bahwa objek lama tidak pernah ditimpa."),
  kode(["key = f\"{sumber}/{tanggal}/{nama}\"",
    "lama = s3.head_object(Bucket=bucket, Key=key)",
    "if lama[\"Metadata\"].get(\"sha256\") == sha:      # isi sama: tidak diunggah ulang",
    "    return HasilUnggah(bucket, key, sha, len(isi), \"sudah_ada\")",
    "key = f\"{sumber}/{tanggal}/{jam}_{nama}\"           # isi berbeda: objek baru",
    "s3.put_object(Bucket=bucket, Key=key, Body=isi, Metadata={\"sha256\": sha, ...})"]),
  H2("3.3 Implementasi Data Lake dan Storage Layer"),
  P("Bucket raw berisi folder per sumber dan satu folder uji. Setiap folder sumber memuat subfolder tanggal pengambilan, dan setiap objek menyimpan metadata checksum, sumber, lokasi asal, dan waktu pengambilan. Layer Silver berada pada schema stg dan curated, sedangkan layer Gold berada pada schema dw dan mart. Gambar 3.1 memperlihatkan isi raw zone pada 14 Desember 2026, yaitu 19 objek berukuran 38,0 MiB. Jumlah itu mencakup satu objek pada folder uji, sehingga raw zone produksi berisi 18 objek berukuran 35,85 MiB."),
  bukti("38_lake_raw_zone.png", 520),
  ketGambar("Isi raw zone pada konsol data lake (diambil 14 Desember 2026)"),
  H2("3.4 Implementasi ETL dan Staging"),
  P("Tabel 3.2 memperlihatkan jumlah baris pada setiap tahap untuk run terakhir. Jumlah baris kunjungan tetap 106.020 dari staging sampai data mart, dan selisih jumlah Sasaran serta Cakupan antara staging dan fakta bernilai nol."),
  judulTabel("Jumlah baris pada setiap tahap pipeline"),
  tabel(["Tahap", "Proses", "Hasil"], [
    ["Raw zone", "Unggah berkas apa adanya dan catat manifest", "18 objek, 35,85 MiB"],
    ["Staging (stg)", "Ratakan header dan simpan nilai asli dengan nomor baris sumber", "5 tabel, 110.154 baris"],
    ["Curated", "Terapkan aturan T01 sampai T19", "8 tabel, 120.587 baris"],
    ["Quality gate", "Jalankan Q01 sampai Q09", "9 dari 9 lulus"],
    ["Data warehouse (dw)", "Upsert dimensi dan muat ulang fakta dalam satu transaksi", "12 tabel, 115.871 baris"],
    ["Data mart (mart)", "Bangun agregat dan tabel siap pakai", "11 tabel, 108.687 baris"],
  ], [24, 50, 26]),
  sumber("docs/bukti/20, 25, 31, 57, dan 89. Jumlah baris data mart diperiksa ulang 14 Desember 2026 dengan query baca-saja. Tabel mart.dashboard_refresh adalah log yang bertambah satu baris pada setiap run sukses, sehingga total data mart naik dari 108.686 baris pada run acuan 16 November 2026 menjadi 108.687 baris setelah run terjadwal 10 Desember 2026. Sepuluh tabel mart lainnya dikosongkan lalu diisi ulang pada setiap run."),
  H2("3.5 Implementasi Orkestrasi dan Otomatisasi"),
  P("Gambar 3.2 memperlihatkan graph DAG posyandu_pipeline. Potongan kode berikut menunjukkan dependency antar task dan cabang quality gate."),
  kode(["schema >> [ingest_excel, ingest_pdf, ingest_web] >> load_staging() >> transform() >> gate",
    "gate >> [load_dw, quarantine]            # quality_gate adalah @task.branch",
    "load_dw >> build_mart() >> train_ml() >> refresh_dashboard()"]),
  bukti("31_airflow_graph.png", 540),
  ketGambar("Graph DAG posyandu_pipeline dengan 16 task (run final2_tahap10__20261116)"),
  H2("3.6 Implementasi Data Quality dan Governance"),
  P("Modul quality/quality_gate.py menjalankan Q01 sampai Q09 dan menyimpan hasilnya pada dq.quality_result. Pemeriksaan Q04 sampai Q06 berjalan di dalam transaksi load, sehingga kegagalan langsung membatalkan perubahan. Role database dibuat oleh skrip inisialisasi dengan kata sandi dari berkas .env, dan akun dashboard diberi pengaturan default_transaction_read_only sehingga setiap transaksinya bersifat baca-saja (PostgreSQL Global Development Group, 2026)."),
  H2("3.7 Implementasi Data Warehouse dan Data Mart"),
  P("Schema dw berisi lima tabel fakta dan tujuh tabel dimensi. Tabel 3.3 memperlihatkan isinya pada run terakhir. Setiap tabel fakta memiliki primary key gabungan dan foreign key ke dimensi, dan tabel fakta kunjungan memiliki indeks tambahan pada waktu dan kelompok sasaran."),
  judulTabel("Isi data warehouse"),
  tabel(["Tabel", "Jenis", "Grain atau isi", "Baris"], [
    ["fact_kunjungan_bulanan", "Fakta", "Posyandu, bulan, dan kelompok sasaran", "106.020"],
    ["fact_alat_snapshot", "Fakta", "Posyandu, jenis alat, dan kategori", "4.900"],
    ["fact_kader_snapshot", "Fakta", "Satu baris per kader dengan pseudonim", "2.542"],
    ["fact_penduduk_kelurahan", "Fakta", "Kelurahan, kelompok umur, dan jenis kelamin", "1.664"],
    ["fact_stunting_kelurahan", "Fakta", "Kelurahan dan tahun", "104"],
    ["dim_posyandu", "Dimensi SCD 2", "490 posyandu dan 13 perubahan puskesmas", "503"],
    ["dim_kelurahan", "Dimensi", "Kelurahan dan kecamatan", "52"],
    ["dim_waktu", "Dimensi", "48 bulan dan satu anggota tanpa bulan", "49"],
    ["dim_kelompok_sasaran", "Dimensi", "Kelompok sasaran layanan", "5"],
    ["dim_status_data", "Dimensi", "Status keterisian data", "5"],
    ["dim_alat", "Dimensi", "Jenis dan kategori alat", "11"],
    ["dim_kelompok_umur", "Dimensi", "Kelompok umur penduduk", "16"],
  ], [30, 16, 40, 14], { kanan: [3] }),
  P("Schema mart dibangun ulang dari schema dw oleh task build_mart pada setiap run, lalu task train_ml menambahkan hasil model. Data warehouse menyimpan data rinci dalam bentuk tabel fakta dan dimensi, sedangkan data mart menyimpan ringkasan siap pakai untuk dashboard dan sebagai input machine learning. Dashboard hanya membaca schema mart melalui akun baca-saja dashboard_ro, sehingga query dashboard tidak perlu menggabungkan banyak tabel fakta dan dimensi. Tabel 3.4 merinci sebelas tabel data mart dengan total 108.687 baris, sama dengan Tabel 3.2."),
  judulTabel("Isi data mart"),
  tabel(["Tabel", "Isi / grain", "Baris", "Dipakai oleh"], [
    ["kunjungan_posyandu_bulanan", "Posyandu, bulan, dan kelompok sasaran dengan Cakupan dan Sasaran yang lolos aturan KPI", "106.020", "Dashboard: Ringkasan, Tren, Kualitas data"],
    ["posyandu_profil", "Satu baris per posyandu dengan fitur 2025, alat, kader, dan rasio stunting", "490", "train_ml (input); dashboard: Ringkasan, Posyandu prioritas (ML)"],
    ["hasil_cluster", "Satu baris per posyandu ber-cluster dengan label, tingkat, dan alasan prioritas", "487", "Ditulis train_ml; dashboard: Ringkasan, Posyandu prioritas (ML)"],
    ["cluster_profil", "Cluster dan fitur: rata-rata, z-score, karakter, dan rekomendasi", "36", "Ditulis train_ml; dashboard: Posyandu prioritas (ML)"],
    ["ml_evaluasi", "Satu baris per model yang diuji dengan metriknya", "45", "Ditulis train_ml; dashboard: Posyandu prioritas (ML)"],
    ["kpi_kelurahan", "Kelurahan dan tahun: stunting, penduduk 0 sampai 4 tahun, dan rasio", "104", "Dashboard: Ringkasan, Stunting kelurahan"],
    ["quality_gate_terakhir", "Hasil Q01 sampai Q09 pada batch terakhir", "9", "Dashboard: Kualitas data"],
    ["dashboard_refresh", "Log satu baris per run sukses (batch dan waktu)", "7", "Ditulis refresh_dashboard; dashboard: kunci cache dan tanggal data"],
    ["kpi_cakupan_bulanan", "Bulan, kecamatan, dan kelompok sasaran: jumlah Cakupan, Sasaran, dan persen", "1.200", "Query Q4 (Tabel 4.3) dan query validasi"],
    ["kelengkapan_bulanan", "Bulan dan kecamatan: posyandu terdaftar dan terlapor", "240", "Query validasi"],
    ["ringkasan_kualitas", "Tahun, kategori, dan butir: jumlah baris per status data dan jenis anomali", "49", "Query validasi"],
    ["Total", "", "108.687", ""],
  ], [24, 40, 10, 26], { kanan: [2] }),
  sumber("query baca-saja sql/validasi/lampiran/89_isi_mart.sql pada 14 Desember 2026 (docs/bukti/89); pemakaian tabel dari dashboard/app.py, ml/clustering.py, etl/refresh_dashboard.py, tests/ukur_performa.py, dan sql/validasi/04_mart.sql."),
  P("Tabel 4.3 membuktikan bahwa query analitik pada data mart berjalan. Query Q4 membaca KPI bulanan siap pakai dari mart.kpi_cakupan_bulanan dalam 3,5 milidetik, sedangkan query Q1 yang menghitung KPI cakupan langsung dari dw dengan join empat dimensi membutuhkan 110,9 milidetik. Pada data sintetis 50 kali, Q4 tetap 2,9 milidetik, sedangkan Q1 naik menjadi 1.998,8 milidetik."),
  H2("3.8 Implementasi Disaster Recovery"),
  P("Modul backup/backup.py menjalankan pg_dump versi 16 sebagai pemilik database, memeriksa hasil dump dengan pg_restore, menghitung checksum, lalu menyalin dump ke bucket backup. Modul yang sama menyalin objek raw zone baru ke folder backup/output di luar volume Docker. Modul backup/restore.py memulihkan kedua database dalam satu transaksi, mengunggah ulang objek raw zone beserta metadatanya, lalu membandingkan jumlah baris, isi tabel, dan checksum dengan manifest backup. Ingestion juga dapat memakai raw zone ketika berkas sumber hilang."),
  H2("3.9 Implementasi Advanced Analytics dan Machine Learning"),
  P("Modul ml/clustering.py memuat data dari mart.posyandu_profil, menyiapkan fitur, melatih K-Means, memilih jumlah cluster, lalu menulis hasil ke data mart. Modul yang sama menyimpan metrik seluruh pengujian pendukung pada tabel mart.ml_evaluasi. Tabel 3.5 merinci praproses dan konfigurasi model."),
  judulTabel("Praproses dan konfigurasi model"),
  tabel(["Langkah", "Konfigurasi"], [
    ["Pembatasan nilai", "Persen dibatasi pada 0 sampai 100; jumlah kader dibatasi pada persentil 99"],
    ["Nilai kosong", "Diisi median; jumlah kader nol dianggap data kosong karena posyandu tersebut tidak memiliki baris kader"],
    ["Transformasi", "Persentase anomali diubah dengan log1p karena sebarannya sangat menceng"],
    ["Standardisasi", "StandardScaler (z-score) karena K-Means memakai jarak Euclid"],
    ["K-Means", "K = 2 sampai 8, n_init = 20, random_state = 42"],
    ["Fitur", "Enam fitur hasil rekayasa; kelengkapan laporan dibuang karena hampir konstan"],
    ["Aturan pemilihan", "K 3 sampai 6, stabilitas antar-seed minimal 0,80, cluster terkecil minimal 5%, lalu Silhouette tertinggi; selisih di bawah 0,02 diputus dengan Davies-Bouldin"],
    ["Reprodusibilitas", "Data diurutkan menurut posyandu_id sebelum pelatihan"],
  ], [24, 76]),
  H2("3.10 Implementasi Dashboard BI"),
  P("Dashboard Streamlit membaca schema mart dengan akun baca-saja. Cache hasil query dikunci dengan batch_id terakhir pada mart.dashboard_refresh, sehingga data baru terbaca setelah task refresh_dashboard berjalan. Tampilan dashboard dibahas pada subbab 4.9."),
  H2("3.11 Pengujian Sistem"),
  judulTabel("Ringkasan pengujian sistem"),
  tabel(["Jenis uji", "Skenario", "Hasil", "Bukti"], [
    ["Fungsional pipeline", "Run terjadwal dan manual", "15 task sukses, quarantine dilewati", "16"],
    ["Error handling", "Database terputus, portal gagal, berkas rusak, struktur berubah", "Retry dan karantina berjalan", "13"],
    ["Quality gate", "Data uji buruk dengan kunci ganda dan persen berupa teks", "Batch masuk karantina, DWH tidak berubah", "22"],
    ["Rollback", "Pemeriksaan kritis gagal di dalam transaksi", "Seluruh perubahan dibatalkan", "19"],
    ["Ketahanan", "Database dimatikan saat run", "Retry, callback ke outbox, lalu run ulang sukses", "23, 24"],
    ["Reprodusibilitas", "Lingkungan baru dari volume kosong", "Hasil validasi identik dengan lingkungan utama", "29"],
    ["Pemulihan", "Lingkungan kosong tanpa berkas sumber", "Restore 18 detik, hasil identik", "30"],
    ["Skalabilitas", "Data sintetis 10 dan 50 kali", "Seluruh task sukses", "31 sampai 33"],
    ["Black box dashboard", `${BB.length} kasus: tab, filter, data kosong, ML, unduh CSV, kecocokan angka, akun baca-saja`, bbGagal ? `${bbOk} berhasil, ${bbGagal} gagal` : `${bbOk} berhasil setelah perbaikan tampilan`, "blackbox"],
  ], [18, 36, 32, 14], { tengah: [3] }),
  H3("Pengujian Black Box Dashboard"),
  P(`Pengujian black box memeriksa dashboard dari sisi pengguna tanpa melihat kode program. Penguji membuka dashboard di browser, memilih tab dan filter, menggeser slider, membuka panel, dan mengunduh CSV. Hasil yang tampil dibandingkan dengan nilai harapan dari query langsung ke data warehouse (tests/blackbox_oracle.sql), sehingga pembandingnya tidak bergantung pada kode dashboard. Langkah pengguna dijalankan oleh browser Chromium yang dikendalikan Playwright (tests/uji_blackbox_dashboard.py). Akun dashboard diuji terpisah dengan tujuh percobaan menulis ke database (tests/uji_blackbox_readonly.py). Pengujian tidak mengubah data maupun model.`),
  judulTabel("Ringkasan pengujian black box dashboard"),
  tabel(["Kelompok uji", "Kasus", "Jumlah", "Berhasil", "Gagal"], [...BB_KELOMPOK, ["Total", "", String(BB.length), String(bbOk), String(bbGagal)]],
    [46, 18, 12, 12, 12], { tengah: [1, 2, 3, 4] }),
  sumber("docs/pengujian_blackbox.md dan docs/bukti/blackbox/. Daftar lengkap kasus uji terdapat pada Lampiran 11."),
  P(`Sebanyak ${bbOk} dari ${BB.length} kasus berhasil. Semua angka yang diperiksa sama dengan hasil query data warehouse; misalnya, cakupan bayi balita 2025 bernilai 58,7% pada kartu KPI dan pada query, dan nilai kelima kecamatan juga sama. Kombinasi filter yang tidak memiliki data menampilkan pesan "Tidak ada data untuk kombinasi filter ini." tanpa pesan galat. Akun dashboard menolak ketujuh percobaan menulis: enam perintah ditolak karena transaksi bersifat baca-saja, dan percobaan mematikan mode baca-saja ditolak karena akun tidak memiliki hak menulis.`),
  P(`Run pertama pada 12 Desember 2026 menghasilkan 25 kasus berhasil dan 2 kasus gagal, dan keduanya menyangkut tampilan. Pada kasus BB25, empat label angka di ujung batang terpotong pada tiga grafik. Contohnya, jumlah posyandu cluster K1 tampil "12", padahal nilainya 121 (Gambar ${nBab}.${nGam + 1}). Penyebabnya adalah pengaturan margin grafik yang tidak sengaja ikut masuk ke dalam komentar kode ketika tampilan dirapikan. Pada kasus BB26, tabel kualitas data menampilkan angka tanpa pemisah ribuan dan persen dengan titik desimal, sehingga tidak sama dengan format bagian lain. Nilai data pada kedua kasus tetap benar.`),
  bukti("blackbox/sebelum_perbaikan_12des/BB25_label_terpotong_1.png", 330, 260),
  ketGambar("Label angka cluster K1 yang terpotong pada run 12 Desember (BB25)"),
  P(`Penyusun kemudian memperbaiki kedua temuan pada kode tampilan dashboard tanpa mengubah data maupun model. Pengaturan margin dipindahkan ke baris tersendiri, sumbu tiga grafik batang diperpanjang 20 persen dari nilai terbesar, dan label diberi pemisah ribuan. Angka pada tabel kualitas data ditampilkan dengan format Indonesia. Seluruh ${BB.length} kasus lalu diuji ulang pada 13 Desember 2026 dengan skrip yang sama, dan hasilnya ${bbOk} kasus berhasil. Gambar ${nBab}.${nGam + 1} memperlihatkan tab kualitas data setelah perbaikan. Perubahan format tabel juga membawa konsekuensi kecil, yaitu bilah progres pada kolom porsi hilang dan klik judul kolom mengurutkan angka sebagai teks.`),
  bukti("blackbox/sesudah_perbaikan_kualitas_data.png", 520, 330),
  ketGambar("Tab kualitas data setelah perbaikan: label 523 dan 28.037 utuh, tabel memakai format Indonesia"),
);

// ---------------------------------------------------------------- BAB IV
const ML45 = (() => {
  const t26 = fs.readFileSync(path.join(BUKTI, "26_ml_perbandingan.txt"), "utf8");
  const a = t26.split("## A.")[1].split("## B.")[0];
  return a.split("\n").filter(l => l.startsWith("| v")).map(l => l.split("|").slice(1, -1).map(c => c.trim().replace(/\*\*/g, "").replace(/–/g, "-")));
})();
const ins = [
  ["Cakupan bayi balita Januari sampai Agustus naik dari 68,1% (2023) menjadi 74,2% (2024), lalu turun menjadi 60,5% (2025) dan 52,1% (2026)", "Laporan bulanan 2023 sampai 2026 pada data mart, Tabel 4.12", "Porsi posyandu dengan cakupan di bawah 50% naik dari 2,5% (2024) menjadi 41,1% (2026). Data laporan tidak dapat membedakan kunjungan yang berkurang dari perubahan cara pengisian, sehingga penyebabnya perlu diverifikasi", "Register penimbangan dicocokkan dengan laporan 2024 sampai 2026 pada posyandu sampel", "Dinas Kesehatan, puskesmas"],
  ["Sasaran balita Desember 2025 hanya 59% dari 39.805 penduduk berusia 0 sampai 4 tahun", "Sasaran laporan dan data Disdukcapil", "Banyak balita tidak tercatat sebagai sasaran, sehingga cakupan tampak lebih baik dari kenyataan", "Daftar sasaran diselaraskan dengan data Disdukcapil setiap semester", "Dinas Kesehatan, puskesmas"],
  ["335 dari 490 posyandu memiliki alat rusak atau tidak standar, dan hanya 164 posyandu memiliki lima jenis alat standar", "Snapshot alat Juni 2026 dan cluster K3", "Pengukuran berat dan tinggi badan berisiko keliru, sehingga status gizi dapat salah diklasifikasikan", "Pengadaan alat didahulukan untuk 59 posyandu pada cluster kekurangan alat", "Dinas Kesehatan"],
  ["826 baris laporan 2025 bertanda anomali; Puskesmas Kayu Tangi 24,4% dan Mantuil 17,7% dari baris terlapor", "Penanda anomali T09 dan T10", "Angka Sasaran tersebut tidak dapat dipakai sebagai penyebut target, sehingga KPI dan logistik bisa keliru", "Puskesmas dengan anomali tertinggi memverifikasi Sasaran sebelum rekap", "Puskesmas"],
  ["Posyandu baru 2025 berjumlah 18,9% dari 487 posyandu, tetapi mengisi 38,0% cluster cakupan rendah (46 dari 121)", "Hasil clustering dan tahun pertama melapor", "Cakupan bayi balita 2025 pada posyandu baru hanya 44,7%, sedangkan posyandu lama 61,5%. Sebabnya belum diketahui dan perlu diverifikasi, termasuk kemungkinan pemekaran posyandu", "Posyandu baru mendapat pendampingan pendataan sasaran, sedangkan 75 posyandu lama mendapat kunjungan rumah", "Dinas Kesehatan, puskesmas"],
];
isi.push(bab("HASIL DAN PEMBAHASAN"),
  H2("4.1 Profil Dataset dan Bukti Karakteristik Big Data"),
  P("Dataset akhir memuat 106.020 baris fakta kunjungan dari 490 posyandu pada 45 bulan laporan, 4.900 baris alat, 2.542 baris kader, 1.664 baris penduduk, dan 104 baris stunting. Variety terbukti dari tiga format sumber yang memerlukan tiga cara ekstraksi. Veracity terbukti dari 2.073 baris anomali, 459 baris yang memiliki cakupan tanpa sasaran, dan 13 posyandu yang namanya berubah format antartahun. Velocity terlihat dari tiga frekuensi pembaruan yang berbeda dan jumlah posyandu yang bertambah 95 posyandu sejak 2023. Value terlihat dari keluaran sistem yang dapat langsung dipakai dinas, yaitu daftar prioritas dan daftar angka yang perlu diverifikasi."),
  H2("4.2 Hasil Data Ingestion, Data Lake, dan Pipeline"),
  P("Run acuan ukur_x1__20261116 pada posyandu_pipeline selesai dalam 78 detik. Lima belas task sukses tanpa percobaan ulang, dan task quarantine dilewati karena quality gate lulus. Run yang sama menjadi acuan data asli pada uji skalabilitas di subbab 4.8. Task terlama adalah train_ml selama 23,0 detik karena melatih model beserta seluruh pengujian pendukungnya, diikuti staging PDF selama 20,9 detik karena mengekstrak tabel dari tiga belas halaman PDF. Run terjadwal otomatis pertama pada 10 Desember 2026, yang menghasilkan batch di data warehouse saat ini, juga sukses dengan 15 task pada percobaan pertama (docs/bukti/60). Pada pengukuran ulang 13 Desember 2026, raw zone berisi 18 objek produksi berukuran 35,85 MiB, karena setiap tanggal ingest menyimpan salinan Excel dan PDF di folder tanggalnya sendiri dengan checksum yang sama (docs/bukti/65). Pada uji kegagalan, task init_schema dijalankan empat kali ketika database dimatikan, yaitu satu percobaan awal dan tiga percobaan ulang. Run itu berakhir gagal secara terkendali, dan run berikutnya sukses setelah database pulih."),
  bukti("32_airflow_grid_run_sukses.png", 520, 330),
  ketGambar("Grid run sukses pada Airflow (run acuan ukur_x1__20261116, 78 detik)"),
  H2("4.3 Hasil Data Quality, Governance, dan Reliability"),
  P("Seluruh sembilan pemeriksaan quality gate lulus pada run terakhir, sehingga pass rate pemeriksaan mencapai 100 persen. Tabel 4.1 memperlihatkan hasilnya."),
  judulTabel("Hasil quality gate pada run terakhir"),
  tabel(["Kode", "Pemeriksaan", "Kritis", "Hasil"], [
    ["Q01", "Jumlah baris sama dengan posyandu dikali 60 untuk setiap tahun", "Tidak", "106.020 baris, lulus"],
    ["Q02", "Kunci posyandu unik dan versi tidak tumpang tindih", "Ya", "0 kunci ganda, lulus"],
    ["Q03", "Tidak ada persen yang bukan angka", "Tidak", "0 nilai, lulus"],
    ["Q04", "Total Sasaran dan Cakupan staging sama dengan fakta", "Ya", "Seimbang pada 4 tahun, lulus"],
    ["Q05", "Tidak ada foreign key tanpa pasangan", "Ya", "0 baris, lulus"],
    ["Q06", "Tidak ada kolom nama atau alamat kader di dw dan mart", "Ya", "Tidak ada, lulus"],
    ["Q07", "Kelurahan pada sumber eksternal terpetakan", "Tidak", "52 dari 52, lulus"],
    ["Q08", "Penduduk 0 sampai 4 tahun per kelurahan sama dengan total kecamatan", "Tidak", "39.805 jiwa, lulus"],
    ["Q09", "Jenis kelamin kader lengkap dan jumlah baris terekonsiliasi", "Tidak", "2.545 baris, lulus"],
  ], [8, 54, 10, 28], { tengah: [0, 2] }),
  sumber("dq.quality_result; docs/bukti/18 dan 29."),
  P("Backup harian berjalan tiga kali dengan sukses. Dua percobaan pertama gagal karena Airflow 3 menyembunyikan string koneksi metadata dari proses task, dan kegagalan itu tercatat oleh callback sebelum diperbaiki. Uji pemulihan pada lingkungan kosong tanpa berkas sumber menyelesaikan restore dan verifikasi dalam 18 detik, sehingga RTO hasil uji adalah 18 detik. Pipeline kemudian berjalan ulang dari raw zone dan memberi hasil yang identik dengan lingkungan utama."),
  H2("4.4 Hasil Data Warehouse, Data Mart, dan Query Analytics"),
  P("Seluruh tabel fakta memenuhi integritas referensial karena pemeriksaan Q05 tidak menemukan foreign key tanpa pasangan. Hasil data warehouse juga cocok dengan angka acuan yang diverifikasi pada UTS, seperti terlihat pada Tabel 4.2."),
  judulTabel("Perbandingan hasil pipeline dengan angka acuan UTS"),
  tabel(["Angka acuan UTS", "Hasil pipeline", "Keterangan"], [
    ["Cakupan bayi balita 2025 sebesar 58,7%", "166.622 dari 283.775, yaitu 58,72%", "Sesuai"],
    ["Cakupan ibu hamil 2025 sebesar 56,6%", "10.564 dari 18.669, yaitu 56,59%", "Sesuai"],
    ["Kelengkapan Desember 2025: 475 dari 487", "475 dari 487 posyandu", "Sesuai"],
    ["Baris anomali 2023 sampai 2026: 2.073", "2.073 baris, 826 di antaranya pada 2025", "Sesuai"],
    ["Sasaran bayi balita Desember 2025: 23.299", "23.299 balita", "Sesuai"],
    ["Posyandu berkader kurang dari lima: 32 dari 483", "31 dari 482 posyandu", "Angka UTS keliru"],
    ["Alat rusak atau tidak standar: 335 dari 490", "335 dari 490 posyandu", "Sesuai"],
    ["Rasio stunting kota 2025: 3,85%", "3,85%", "Sesuai"],
  ], [42, 38, 20]),
  P("Tabel 4.3 memperlihatkan latensi empat query analitik. Query OLAP pada data warehouse menggabungkan tabel fakta dengan empat dimensi, sedangkan query pada data mart membaca tabel yang sudah disiapkan untuk dashboard."),
  judulTabel("Latensi query analitik (median lima kali jalan)"),
  tabel(["Query", "Data asli", "Sintetis 10 kali", "Sintetis 50 kali"], [
    ["Q1 KPI cakupan per kecamatan dan tahun (dw, join 4 dimensi)", ...["x1", "x10", "x50"].map(k => latSel(k, "Q1"))],
    ["Q2 drill-down posyandu per bulan untuk satu kecamatan (dw)", ...["x1", "x10", "x50"].map(k => latSel(k, "Q2"))],
    ["Q3 anomali per puskesmas (mart)", ...["x1", "x10", "x50"].map(k => latSel(k, "Q3"))],
    ["Q4 baca KPI bulanan siap pakai (mart)", ...["x1", "x10", "x50"].map(k => latSel(k, "Q4"))],
  ], [46, 18, 18, 18], { kanan: [1, 2, 3] }),
  sumber("tests/ukur_performa.py; docs/bukti/31 sampai 33. Latensi data 50 kali diukur terpisah pada 22 November 2026."),
  H2("4.5 Feature Engineering dan Eksperimen Model"),
  P("Penyusun melakukan dua perbaikan fitur sebelum melatih model akhir. Fitur kelengkapan laporan dibuang karena 475 dari 487 posyandu bernilai 100 persen, dan persentase anomali diubah dengan log1p karena median nilainya nol. Model akhir memakai enam fitur yang dirinci pada Tabel 4.5. Tabel 4.4 membandingkan K-Means dengan empat, lima, dan enam cluster terhadap baseline aturan manual."),
  judulTabel("Pemilihan jumlah cluster pada K-Means"),
  tabel(["Ukuran", "Baseline aturan", "K = 4", "K = 5", "K = 6 (terpilih)"], [
    ["Silhouette", "0,068", "0,2114", "0,2106", "0,2113"],
    ["Davies-Bouldin", "2,188", "1,514", "1,349", "1,274"],
    ["Stabilitas antar-seed (ARI)", "-", "0,92", "0,96", "0,91"],
    ["Ukuran cluster", "307, 126, 54", "185, 183, 81, 38", "144, 126, 103, 76, 38", "121, 117, 88, 71, 59, 31"],
  ], [24, 16, 19, 20, 21], { tengah: [1, 2, 3, 4] }),
  sumber("mart.ml_evaluasi; docs/bukti/26_ml_perbandingan.txt dan 45_ml01_k456_kelayakan_prediksi.txt."),
  P("Model dengan enam cluster dipilih berdasarkan empat pertimbangan. Nilai Silhouette ketiga pilihan praktis sama karena selisihnya di bawah 0,001. Davies-Bouldin pada enam cluster merupakan nilai terkecil di antara tiga sampai enam cluster. Stabilitas antar-seed sebesar 0,91 memenuhi syarat minimal 0,80, walaupun lima cluster sedikit lebih stabil. Pertimbangan yang paling menentukan adalah isi cluster. Model lima cluster kehilangan kelompok kekurangan alat dan memunculkan 103 posyandu tanpa ciri khusus, sedangkan model empat cluster mencampur posyandu berkader terlatih 90 persen dengan posyandu berkader terlatih 9 persen. Keenam cluster pada model terpilih memiliki tindakan yang jelas bagi dinas."),
  P("Penyusun juga menjalankan pengujian pendukung untuk memeriksa pemilihan jumlah cluster. Pengujian itu mencakup K-Means dan Agglomerative dengan metode Ward (Ward, 1963) dengan dua sampai delapan cluster pada tiga set fitur, serta baseline aturan, sehingga seluruhnya berjumlah 45 konfigurasi. Beberapa konfigurasi memiliki Silhouette lebih tinggi, tetapi konfigurasi dengan nilai tertinggi menempatkan sekitar 90 persen posyandu atau lebih dalam satu cluster sehingga tidak membantu penentuan prioritas. Penambahan rasio stunting kelurahan menurunkan Silhouette enam cluster dari 0,211 menjadi 0,181. Syarat ukuran cluster minimal lima persen dan aturan pemilihan ditetapkan setelah percobaan pertama. Hasil lengkapnya tersimpan pada tabel mart.ml_evaluasi dan berkas docs/bukti/26_ml_perbandingan.txt."),
  H2("4.6 Evaluasi Model"),
  P("Silhouette mengukur seberapa dekat setiap posyandu dengan cluster-nya dibanding cluster lain, dengan rentang negatif satu sampai satu. Nilai 0,211 pada model terpilih menunjukkan cluster yang masih tumpang tindih, sehingga label cluster dipakai sebagai alat bantu prioritas yang tetap memerlukan verifikasi lapangan. Nilai tersebut tiga kali lebih besar daripada baseline aturan yang hanya 0,068. Davies-Bouldin yang lebih kecil menunjukkan pemisahan yang lebih baik, dan nilainya turun dari 2,188 pada baseline menjadi 1,274. Tabel 4.5 dan Tabel 4.6 memperlihatkan profil enam cluster."),
  judulTabel("Rata-rata fitur setiap cluster pada skala asli"),
  tabel(["Cluster", "Posyandu", "Prioritas", "Ibu hamil (%)", "Bayi balita (%)", "Anomali (%)", "Alat baik (dari 5)", "Kader", "Terlatih (%)"], [
    ["K1 Cakupan rendah", "121", "Tinggi", "35,4", "44,6", "0,5", "4,2", "5,0", "43,6"],
    ["K2 Kader banyak, cakupan rendah", "31", "Tinggi", "65,0", "49,5", "0,5", "2,9", "8,1", "49,7"],
    ["K3 Kekurangan alat antropometri", "59", "Sedang", "59,3", "57,8", "1,7", "0,8", "5,1", "65,8"],
    ["K4 Pencatatan perlu diverifikasi", "71", "Sedang", "70,8", "69,2", "16,3", "4,1", "5,2", "39,3"],
    ["K5 Cakupan baik, kader belum terlatih", "117", "Sedang", "75,2", "71,0", "0,4", "4,0", "5,1", "8,7"],
    ["K6 Kinerja baik", "88", "Rendah", "76,2", "67,5", "0,2", "4,1", "5,0", "89,8"],
    ["Rata-rata kota", "487", "-", "62,3", "60,6", "2,9", "3,6", "5,3", "46,0"],
  ], [26, 9, 9, 9, 10, 9, 10, 8, 10], { tengah: [1, 2, 3, 4, 5, 6, 7, 8], ukuran: 19 }),
  sumber("mart.cluster_profil pada run final2_tahap10__20261116."),
  judulTabel("Karakter dan rekomendasi setiap cluster"),
  tabel(["Cluster", "Karakter", "Rekomendasi tindakan"], [
    ["K1", "Cakupan ibu hamil 35% dan bayi balita 45% jauh di bawah rata-rata kota, sedangkan alat dan kader mendekati rata-rata", "Puskesmas melakukan kunjungan rumah, mengirim pengingat jadwal, dan memeriksa kewajaran Sasaran"],
    ["K2", "Posyandu memiliki rata-rata 8,1 kader, tetapi cakupan bayi balita hanya 49%", "Puskesmas menyupervisi pembagian tugas kader serta mengevaluasi lokasi dan jam buka"],
    ["K3", "Posyandu hanya memiliki 0,8 dari 5 jenis alat standar berkondisi baik", "Dinas mendahulukan pengadaan dan penggantian alat standar"],
    ["K4", "Sebanyak 16,3% baris laporan bertanda anomali", "Puskesmas memverifikasi Sasaran dan Cakupan serta mendampingi pengisian laporan"],
    ["K5", "Cakupan di atas rata-rata kota, tetapi baru 9% kader mengikuti pelatihan", "Dinas mengikutkan kader pada pelatihan 25 keterampilan secara bertahap"],
    ["K6", "Seluruh indikator di atas atau mendekati rata-rata kota dan 90% kader sudah terlatih", "Dinas menjadikan posyandu ini percontohan dan mentor"],
  ], [10, 48, 42], { tengah: [0] }),
  H2("4.7 Robustness, Drift, dan Interpretability"),
  P("Stabilitas model diuji dengan melatih ulang K-Means memakai sepuluh seed yang berbeda. Rata-rata Adjusted Rand Index antara hasil seed acuan dan seed lain mencapai 0,91, sehingga pembagian cluster hampir sama. Uji dari database kosong sempat menghasilkan pembagian yang berbeda karena data diurutkan menurut surrogate key. Setelah data diurutkan menurut posyandu_id, tiga lingkungan yang berbeda menghasilkan label yang identik. Solusi dari urutan data yang lain memiliki enam nama cluster yang sama dengan Adjusted Rand Index 0,928 terhadap solusi terpilih."),
  P("Interpretasi setiap cluster diperoleh dari z-score rata-rata fitur terhadap rata-rata kota, dan aturan penamaan tertulis di dalam kode."),
  H3("Analisis data drift 2023 sampai 2026"),
  P("Data drift adalah perubahan sebaran data input dari satu periode ke periode berikutnya. Drift diukur pada cakupan per posyandu periode Januari sampai Agustus, karena data 2026 baru lengkap sampai Agustus. Pengukuran memakai Population Stability Index (PSI) dan statistik D dari uji Kolmogorov-Smirnov dua sampel. Ambang PSI yang dipakai mengikuti konvensi praktik, bukan aturan baku, yaitu di bawah 0,1 stabil, 0,1 sampai 0,25 sedang, dan di atas 0,25 besar. Analisis hanya membaca data mart dan tidak melatih ulang model. Tabel " + nBab + "." + (nTab + 1) + " merangkum hasilnya."),
  judulTabel("Drift cakupan per posyandu, Januari sampai Agustus"),
  tabel(["Ukuran", "2023", "2024", "2025", "2026"], [
    ["Cakupan bayi balita kota", "68,1%", "74,2%", "60,5%", "52,1%"],
    ["Median cakupan bayi balita per posyandu", "71,0%", "74,2%", "63,9%", "54,8%"],
    ["Posyandu dengan cakupan bayi balita di bawah 50%", "8,4%", "2,5%", "23,8%", "41,1%"],
    ["Baris berstatus Terlapor (semua kelompok)", "49,6%", "54,1%", "95,6%", "93,5%"],
    ["PSI bayi balita terhadap tahun sebelumnya", "-", "0,125", "0,602", "0,233"],
    ["KS D bayi balita terhadap tahun sebelumnya", "-", "0,132", "0,284", "0,199"],
    ["PSI ibu hamil terhadap tahun sebelumnya", "-", "0,016", "0,333", "0,174"],
  ], [44, 14, 14, 14, 14], { tengah: [1, 2, 3, 4] }),
  sumber("docs/bukti/61_analisis_drift_2023_2026.txt; mart.kunjungan_posyandu_bulanan batch scheduled__2026-12-09T18:00:00+00:00."),
  P("Drift terbesar terjadi dari 2024 ke 2025, dengan PSI bayi balita 0,602 dan PSI ibu hamil 0,333. Perbandingan 2023 dengan 2026 bahkan menghasilkan PSI 1,206 dan KS D 0,375 untuk bayi balita. PSI dan KS hanya menunjukkan bahwa sebaran berubah, tetapi tidak menunjukkan penyebabnya. Dua perubahan pada data terjadi bersamaan dengan drift tersebut. Porsi baris berstatus Terlapor naik dari 54,1% pada 2024 menjadi 95,6% pada 2025, dan jumlah posyandu bertambah dari 395 menjadi 487. Kedua perubahan itu mungkin menandakan perubahan format atau cara pelaporan, tetapi data yang tersedia tidak memuat keterangan resmi tentang perubahan tersebut. Kemungkinan ini perlu diverifikasi oleh Dinas Kesehatan. Penurunan cakupan juga terjadi pada 388 posyandu yang melapor pada keempat tahun, yaitu 74,1% pada 2024, 63,0% pada 2025, dan 53,8% pada 2026 untuk periode Januari sampai Agustus (docs/bukti/53). Artinya, penurunan tidak hanya berasal dari penambahan posyandu baru. Sebelum penyebabnya dipastikan, angka 2023 sampai 2024 sebaiknya tidak dibandingkan langsung dengan angka 2025 sampai 2026."),
  P("Drift dari 2025 ke 2026 tergolong sedang, tetapi berdampak langsung pada model karena fitur cakupan pada model memakai data 2025. Pada 480 posyandu ber-cluster yang memiliki data bayi balita di kedua tahun, median cakupan turun 5,7 poin, dan 89 posyandu (18,5%) turun lebih dari 20 poin. Pada ibu hamil, median turun 4,8 poin dan 135 dari 463 posyandu (29,2%) turun lebih dari 20 poin. Penurunan terbesar terjadi pada cluster K4 Pencatatan perlu diverifikasi, yaitu median 77,9% menjadi 61,5% atau turun 16,4 poin, sedangkan K5 turun 7,4 poin. Artinya, sebagian posyandu pada cluster berkinerja baik mungkin sudah bergeser ke profil cakupan rendah. Fitur alat dan kader hanya tersedia sebagai snapshot 2026, sehingga drift kedua fitur itu tidak dapat diukur."),
  P("Berdasarkan temuan tersebut, model perlu dilatih ulang setelah data 2026 lengkap. Pemantauan PSI per fitur dapat dijalankan pada setiap run bulanan, dan pelatihan ulang dipicu ketika PSI fitur cakupan melewati 0,25. Hasil cluster lama dan baru perlu dibandingkan dengan Adjusted Rand Index sebelum daftar prioritas diganti."),
  H2("4.8 Hasil Uji Skalabilitas dan Performa"),
  P("Uji skalabilitas memakai data sintetis yang diberi label SINTETIS pada nama posyandu. Generator menyalin setiap posyandu pada sheet laporan, alat, dan kader, sehingga jumlah posyandu menjadi 10 kali dan 50 kali lipat. Data sintetis hanya dipakai pada lingkungan Docker terpisah yang dihapus setelah uji. Tabel " + nBab + "." + (nTab + 1) + " merangkum hasilnya dengan format ringkasan performa."),
  judulTabel("Ringkasan performa pipeline pada tiga ukuran data"),
  tabel(["Tahap", "Volume (baris fakta)", "Durasi", "Throughput", "Status", "Catatan atau bottleneck"], [
    ["Data asli", id(X.x1.baris_fakta), id(X.x1.total_detik) + " detik", id(thr("x1")) + " baris/detik", "Sukses, Q01 sampai Q09 lulus", "train_ml dan staging PDF paling lama"],
    ["Sintetis 10 kali", id(X.x10.baris_fakta), id(X.x10.total_detik) + " detik", id(thr("x10")) + " baris/detik", "Sukses, Q01 sampai Q09 lulus", "transform dan staging laporan paling lama"],
    ["Sintetis 50 kali", id(X.x50.baris_fakta), id(X.x50.total_detik) + " detik (" + id(X.x50.total_detik / 60, 0) + " menit)", id(thr("x50")) + " baris/detik", "Sukses, Q01 sampai Q09 lulus", "train_ml dan transform paling lama"],
  ], [14, 15, 15, 16, 18, 22], { kanan: [1] }),
  judulTabel("Durasi task utama, ukuran data, dan memori pada tiga ukuran data"),
  tabel(["Ukuran", "Data asli", "Sintetis 10 kali", "Sintetis 50 kali", "Kenaikan pada 50 kali"], [
    ["staging_laporan (detik)", id(dur("x1", "staging_laporan"), 1), id(dur("x10", "staging_laporan"), 1), id(dur("x50", "staging_laporan"), 1), kali(dur("x1", "staging_laporan"), dur("x50", "staging_laporan"))],
    ["transform (detik)", id(dur("x1", "transform"), 1), id(dur("x10", "transform"), 1), id(dur("x50", "transform"), 1), kali(dur("x1", "transform"), dur("x50", "transform"))],
    ["load_dw (detik)", id(dur("x1", "load_dw"), 1), id(dur("x10", "load_dw"), 1), id(dur("x50", "load_dw"), 1), kali(dur("x1", "load_dw"), dur("x50", "load_dw"))],
    ["build_mart (detik)", id(dur("x1", "build_mart"), 1), id(dur("x10", "build_mart"), 1), id(dur("x50", "build_mart"), 1), kali(dur("x1", "build_mart"), dur("x50", "build_mart"))],
    ["train_ml (detik)", id(dur("x1", "train_ml"), 1), id(dur("x10", "train_ml"), 1), id(dur("x50", "train_ml"), 1), kali(dur("x1", "train_ml"), dur("x50", "train_ml"))],
    ["Database DWH (MiB)", id(X.x1.db_mb, 0), id(X.x10.db_mb, 0), id(X.x50.db_mb, 0), kali(X.x1.db_mb, X.x50.db_mb)],
    ["Schema dw (MiB)", id(mb("x1", "dw"), 0), id(mb("x10", "dw"), 0), id(mb("x50", "dw"), 0), kali(mb("x1", "dw"), mb("x50", "dw"))],
    ["Memori puncak scheduler (MiB)", id(mem("x1", "airflow-scheduler")), id(mem("x10", "airflow-scheduler")), id(mem("x50", "airflow-scheduler")), "-"],
    ["Memori puncak PostgreSQL (MiB)", id(mem("x1", "postgres")), id(mem("x10", "postgres")), id(mem("x50", "postgres")), "-"],
  ], [28, 16, 18, 18, 20], { kanan: [1, 2, 3] }),
  sumber("docs/bukti/31, 32, dan 33; memori dari docker stats setiap tiga detik. Ukuran database dan schema dw data asli diukur saat run acuan 16 November 2026; pengukuran ulang 13 Desember 2026 menghasilkan 179,7 MiB untuk database dan 38,2 MiB untuk schema dw (docs/bukti/65)."),
  P(`Durasi total naik dari ${id(X.x1.total_detik)} detik menjadi ${id(X.x50.total_detik)} detik ketika data diperbesar 50 kali, sehingga waktu proses tumbuh hampir sebanding dengan volume. Task staging_laporan dan load_dw tumbuh mendekati linear, dengan throughput staging sekitar ${id(X.x50.baris_fakta / dur("x50", "staging_laporan"))} baris per detik pada data 50 kali. Task transform tumbuh ${kali(dur("x1", "transform"), dur("x50", "transform"))} ketika data menjadi 50 kali, karena seluruh baris diproses di memori dengan pandas. Task train_ml tumbuh ${kali(dur("x1", "train_ml"), dur("x50", "train_ml"))} karena jumlah posyandu yang dikelompokkan menjadi 24.350, dan perhitungan Silhouette serta pengujian pendukung membutuhkan jarak antarsemua pasangan posyandu.`),
  P(`Memori puncak scheduler Airflow mencapai ${id(mem("x50", "airflow-scheduler"))} MiB dan memori PostgreSQL mencapai ${id(mem("x50", "postgres"))} MiB pada data 50 kali. Keduanya memakai sekitar ${id((mem("x50", "airflow-scheduler") + mem("x50", "postgres")) / 1024, 1)} GiB dari 15,5 GiB memori Docker. Bottleneck utama berada pada transform dan train_ml. Kedua task itu perlu diubah sebelum volume bertambah lebih jauh, yaitu dengan pemrosesan inkremental per tahun atau per batch, transformasi di dalam database, serta sampling atau model yang tidak menghitung jarak semua pasangan.`),
  H3("Titik kegagalan tunggal"),
  judulTabel("Titik kegagalan tunggal dan usulan pengembangan"),
  tabel(["Komponen", "Dampak gangguan", "Mitigasi saat ini", "Usulan pengembangan"], [
    ["PostgreSQL tunggal untuk DWH dan metadata Airflow", "Pipeline berhenti dan dashboard kosong", "Retry, outbox callback, backup harian, restore teruji", "Pemisahan server dan replikasi dengan failover"],
    ["Data lake satu node", "Ingestion gagal dan raw zone berisiko hilang", "Versioning bucket dan salinan ke folder backup", "Object storage terdistribusi atau layanan cloud"],
    ["Scheduler Airflow tunggal", "Jadwal tidak berjalan", "Restart otomatis dan healthcheck", "Dua scheduler dan executor terdistribusi"],
    ["Satu laptop dan satu disk", "Seluruh layanan berhenti dan backup ikut hilang", "Backup di luar volume Docker", "Salinan backup di lokasi lain"],
  ], [24, 24, 28, 24]),
  H2("4.9 Dashboard BI dan Insight"),
  P("Dashboard memiliki lima tab, yaitu ringkasan, tren cakupan, posyandu prioritas, stunting kelurahan, dan kualitas data. Gambar 4.2 memperlihatkan tab ringkasan, dan Gambar 4.3 memperlihatkan daftar prioritas hasil model. Filter tahun, kecamatan, puskesmas, cluster, dan kelompok sasaran mengubah grafik pada tab yang terkait. Grafik dan insight yang memakai periode tetap diberi keterangan bahwa filter tahun tidak berlaku."),
  bukti("40_dashboard_1.png", 520, 360),
  ketGambar("Tab ringkasan yang memuat KPI, cakupan per kecamatan, dan insight"),
  bukti("42_dashboard_3.png", 520, 360),
  ketGambar("Daftar posyandu prioritas hasil model"),
  P("Tabel " + nBab + "." + (nTab + 1) + " memuat lima insight dan rekomendasi. Setiap baris menjelaskan apa yang terjadi, mengapa terjadi, dampaknya, dan tindakan yang dapat diambil."),
  judulTabel("Insight dan rekomendasi"),
  tabel(["Temuan", "Bukti data atau model", "Interpretasi dan dampak", "Rekomendasi", "Stakeholder"], ins, [24, 16, 26, 22, 12], { ukuran: 19 }),
  P("Tabel " + nBab + "." + (nTab + 1) + " memuat perbandingan antartahun yang mendasari insight pertama. Perbandingan memakai bulan Januari sampai Agustus karena data 2026 baru lengkap sampai Agustus. Pola yang sama muncul pada 388 posyandu yang memiliki data di semua tahun dan pada kelima kecamatan. Pola itu juga bertahan ketika seluruh baris beranomali dikeluarkan, yaitu 69,1 persen, 72,9 persen, 61,3 persen, dan 53,2 persen."),
  judulTabel("Cakupan bayi balita 2023 sampai 2026"),
  tabel(["Ukuran", "2023", "2024", "2025", "2026"], [
    ["Cakupan Januari sampai Agustus", "68,1%", "74,2%", "60,5%", "52,1%"],
    ["Cakupan setahun penuh", "68,5%", "74,4%", "58,7%", "belum lengkap"],
    ["Posyandu dengan cakupan di bawah 50% (Januari sampai Agustus)", "8,4%", "2,5%", "23,8%", "41,1%"],
    ["Cakupan 388 posyandu yang sama (Januari sampai Agustus)", "68,0%", "74,1%", "63,0%", "53,8%"],
    ["Posyandu yang sama dengan cakupan di bawah 50%", "8,5%", "2,6%", "19,1%", "37,6%"],
  ], [44, 14, 14, 14, 14], { tengah: [1, 2, 3, 4] }),
  sumber("docs/bukti/53_tren_cakupan_2023_2026.txt."),
  H2("4.10 Keterbatasan dan Risiko"),
  P("Penyebab penurunan cakupan setelah 2024 belum diketahui karena data laporan tidak memuat register kunjungan. Volume data asli tergolong kecil, sehingga pemilihan arsitektur lebih didorong oleh keragaman format dan mutu data. Nilai Silhouette model hanya 0,211, sehingga daftar prioritas tetap memerlukan verifikasi lapangan. Fitur model memakai data kunjungan 2025, sedangkan data alat dan kader berasal dari 2026. Rasio stunting tidak sama dengan prevalensi, dan penyebut untuk 2024 memakai data penduduk Semester II 2025 sebagai pendekatan."),
  P("Data sumber tidak memiliki kode posyandu resmi, sehingga sistem membentuk kunci dari nama yang dinormalisasi dan tidak dapat mendeteksi perpindahan antarkecamatan. Satu server PostgreSQL masih menampung data warehouse dan metadata Airflow, dan seluruh backup masih tersimpan pada satu laptop. Versi Airflow yang dipakai sudah melewati masa dukungan, sehingga pembaruan versi menjadi pekerjaan lanjutan. Hasil uji beban berasal dari salinan sintetis yang nilainya sama dengan data asli, sehingga pola data nyata pada volume besar mungkin berbeda."),
);

// ---------------------------------------------------------------- BAB V
isi.push(bab("KESIMPULAN DAN SARAN"),
  H2("5.1 Kesimpulan"),
  P(`Rumusan masalah pertama terjawab. Pipeline terjadwal memuat tiga sumber berformat berbeda dari raw zone sampai data mart, dan run acuan selesai dalam 78 detik dengan 15 task sukses. Run terjadwal otomatis pertama pada 10 Desember 2026 juga sukses tanpa percobaan ulang. Kesembilan pemeriksaan quality gate lulus, selisih total Sasaran dan Cakupan antara staging dan fakta bernilai nol, dan tabel fakta kunjungan berisi 106.020 baris. Tujuh dari delapan angka acuan UTS sama dengan hasil data warehouse, sedangkan satu angka acuan UTS terbukti keliru. Data dapat dipulihkan dari backup ke lingkungan kosong dalam 18 detik dengan hasil identik.`),
  P(`Rumusan masalah kedua terjawab. K-Means dengan enam cluster mencapai Silhouette 0,211, sekitar tiga kali baseline aturan manual (0,068), dan Davies-Bouldin 1,274, lebih baik daripada baseline (2,188). Rata-rata Adjusted Rand Index antar-seed 0,91 memenuhi syarat minimal 0,80. Silhouette 0,211 masih rendah, sehingga cluster dipakai sebagai alat bantu menentukan prioritas, bukan klasifikasi pasti. Analisis drift juga menunjukkan bahwa fitur cakupan 2025 sudah bergeser pada 2026, sehingga model perlu dilatih ulang setelah data 2026 lengkap.`),
  P(`Rumusan masalah ketiga terjawab. Dashboard membaca data mart dengan akun baca-saja dan lolos ${bbOk} dari ${BB.length} kasus uji black box setelah dua temuan tampilan diperbaiki. Kartu KPI cakupan bayi balita 2025 sebesar 58,7% dan nilai kelima kecamatan sama dengan hasil query data warehouse, dan akun dashboard menolak ketujuh percobaan menulis. Dashboard menghasilkan lima insight beserta rekomendasi.`),
  P(`Rumusan masalah keempat terjawab. Ketika data diperbesar hingga 50 kali, yaitu ${id(X.x50.baris_fakta)} baris fakta, pipeline tetap sukses dan seluruh pemeriksaan quality gate lulus. Durasi naik dari ${id(X.x1.total_detik)} detik pada data asli menjadi ${id(X.x10.total_detik)} detik pada data 10 kali dan ${id(X.x50.total_detik)} detik pada data 50 kali, sehingga waktu proses tumbuh hampir sebanding dengan volume. Memori puncak scheduler Airflow ${id(mem("x50", "airflow-scheduler"))} MiB dan PostgreSQL ${id(mem("x50", "postgres"))} MiB masih di bawah 15,5 GiB memori Docker. Bottleneck berada pada tahap transform, yang tumbuh ${kali(dur("x1", "transform"), dur("x50", "transform"))} karena seluruh baris diproses di memori dengan pandas, dan tahap train_ml, yang tumbuh ${kali(dur("x1", "train_ml"), dur("x50", "train_ml"))} karena Silhouette menghitung jarak antarsemua pasangan posyandu. Uji ini tidak mencari batas atas volume di atas 50 kali.`),
  P("Penyusun merekomendasikan lima tindakan berikut kepada dinas."),
  N("Dinas dan puskesmas memverifikasi penyebab penurunan cakupan setelah 2024 dengan mencocokkan register penimbangan dan laporan.", 2),
  N("Dinas mendahulukan pengadaan alat untuk posyandu pada cluster kekurangan alat.", 2),
  N("Puskesmas dengan anomali tertinggi memverifikasi angka Sasaran sebelum laporan direkap.", 2),
  N("Puskesmas menyelaraskan daftar sasaran dengan data Disdukcapil setiap semester.", 2),
  N("Puskesmas memisahkan daftar cluster cakupan rendah, yaitu pendampingan untuk posyandu baru dan kunjungan rumah untuk posyandu lama.", 2),
  H2("5.2 Saran"),
  P("Pengembangan berikutnya sebaiknya memisahkan server metadata Airflow dari data warehouse dan menyimpan salinan backup di lokasi lain. Pipeline perlu diubah menjadi pemrosesan inkremental per periode, dan transformasi berat dapat dipindahkan ke SQL di dalam database atau ke mesin pemrosesan terdistribusi seperti Spark apabila volume bertambah. Model clustering dapat dilengkapi pemantauan drift antarperiode setelah data alat dan kader tersedia setiap tahun. Dinas juga perlu menetapkan kode posyandu resmi agar perpindahan wilayah dapat dilacak. Pembaruan Airflow ke cabang 3.4 dan penerapan dashboard pada server internal dinas menjadi langkah lanjutan sebelum sistem dipakai secara rutin. Dua temuan tampilan dari pengujian black box sudah diperbaiki dan lolos uji ulang. Pengujian berikutnya perlu mencakup tampilan ponsel, browser selain Chromium, dan akses banyak pengguna secara serentak, sedangkan label sumbu yang masih memakai singkatan Inggris seperti 10k perlu diseragamkan."),
);

// ---------------------------------------------------------------- DAFTAR PUSTAKA
const PUSTAKA = [
  "Apache Software Foundation. (2026). Apache Airflow documentation (versi 3.3). https://airflow.apache.org/docs/",
  "Arthur, D., & Vassilvitskii, S. (2007). k-means++: The advantages of careful seeding. Proceedings of the Eighteenth Annual ACM-SIAM Symposium on Discrete Algorithms, 1027–1035.",
  "Badan Kebijakan Pembangunan Kesehatan. (2024). Survei Kesehatan Indonesia (SKI) 2023 dalam angka. Kementerian Kesehatan Republik Indonesia. https://www.badankebijakan.kemkes.go.id/repositori/id/eprint/5539/",
  "Caliński, T., & Harabasz, J. (1974). A dendrite method for cluster analysis. Communications in Statistics, 3(1), 1–27.",
  "Davies, D. L., & Bouldin, D. W. (1979). A cluster separation measure. IEEE Transactions on Pattern Analysis and Machine Intelligence, PAMI-1(2), 224–227.",
  "Dinas Kependudukan dan Pencatatan Sipil Kota Banjarmasin. (2026). Buku Data Agregat Kependudukan Kota Banjarmasin Semester II Tahun 2025. https://satudata.banjarmasinkota.go.id/publikasi",
  "Dinas Kesehatan Kota Banjarmasin. (2025). Jumlah balita stunting per kelurahan tahun 2024 dan 2025. Satu Data Kota Banjarmasin. https://satudata.banjarmasinkota.go.id/",
  "Ehrlinger, L., & Wöß, W. (2022). A survey of data quality measurement and monitoring tools. Frontiers in Big Data, 5, 850611. https://doi.org/10.3389/fdata.2022.850611",
  "Hai, R., Koutras, C., Quix, C., & Jarke, M. (2023). Data lakes: A survey of functions and systems. IEEE Transactions on Knowledge and Data Engineering, 35(12), 12571–12590. https://doi.org/10.1109/TKDE.2023.3270101",
  "Hubert, L., & Arabie, P. (1985). Comparing partitions. Journal of Classification, 2(1), 193–218.",
  "Kementerian Kesehatan Republik Indonesia. (2020). Peraturan Menteri Kesehatan Republik Indonesia Nomor 2 Tahun 2020 tentang Standar Antropometri Anak. Berita Negara Republik Indonesia Tahun 2020 Nomor 7. https://www.peraturan.go.id/files/bn7-2020.pdf",
  "Kimball, R., & Ross, M. (2013). The data warehouse toolkit: The definitive guide to dimensional modeling (3rd ed.). Wiley.",
  "Laney, D. (2001). 3D data management: Controlling data volume, velocity, and variety. META Group.",
  "Nargesian, F., Zhu, E., Miller, R. J., Pu, K. Q., & Arocena, P. C. (2019). Data lake management: Challenges and opportunities. Proceedings of the VLDB Endowment, 12(12), 1986–1989. https://doi.org/10.14778/3352063.3352116",
  "Pedregosa, F., Varoquaux, G., Gramfort, A., Michel, V., Thirion, B., Grisel, O., dkk. (2011). Scikit-learn: Machine learning in Python. Journal of Machine Learning Research, 12, 2825–2830.",
  "PostgreSQL Global Development Group. (2026). PostgreSQL 16 documentation. https://www.postgresql.org/docs/16/",
  "Presiden Republik Indonesia. (2021). Peraturan Presiden Republik Indonesia Nomor 72 Tahun 2021 tentang Percepatan Penurunan Stunting. https://peraturan.bpk.go.id/Details/174964",
  "Rousseeuw, P. J. (1987). Silhouettes: A graphical aid to the interpretation and validation of cluster analysis. Journal of Computational and Applied Mathematics, 20, 53–65.",
  "Ward, J. H. (1963). Hierarchical grouping to optimize an objective function. Journal of the American Statistical Association, 58(301), 236–244.",
];
isi.push(judulBagian("DAFTAR PUSTAKA"),
  ...PUSTAKA.map(s => new Paragraph({ children: [t(s)], alignment: AlignmentType.LEFT, indent: { left: 567, hanging: 567 }, spacing: { after: 120, line: SPASI } })));

// ---------------------------------------------------------------- LAMPIRAN
const L = (n, judul) => H2(`Lampiran ${n}. ${judul}`);
let nLampT = 0, nLampG = 0;
const tabL = (s) => { nLampT += 1; return judulTabel(s, `L.${nLampT}`); };
const gamL = (s, src = null) => { nLampG += 1; return ketGambar(s, src, `L.${nLampG}`); };
const gL = (file, ket, lebar = 560, tm = 420) => [bukti(file, lebar, tm), gamL(ket)];
isi.push(judulBagian("LAMPIRAN"),
  L(1, "Lembar Persetujuan Maju UAS"), P("Scan lembar persetujuan maju UAS resmi yang ditandatangani dosen pengampu ditempel pada halaman pertama bagian awal laporan."),
  L(2, "Lembar Konsultasi"), P("Scan lembar konsultasi resmi dari dosen ditempel pada halaman kedua bagian awal laporan."),
  L(3, "Sumber dan Sampel Dataset"),
  P("Dataset internal bersifat privat dan tidak disertakan pada repository sesuai konfirmasi dosen. Repository menjelaskan struktur berkas pada data/README.md dan menyertakan dataset sampel sintetis pada folder data_sampel. Seluruh isi dataset sampel dikarang oleh tests/buat_data_sampel.py, dan pipeline berjalan sukses dengan dataset itu dari lingkungan kosong (docs/bukti/56). Karena itu, contoh struktur Excel pada lampiran ini diambil dari dataset sampel, bukan dari berkas asli."),
  tabL("Sampel agregat cakupan bayi balita 2025 per kecamatan"),
  tabel(["Kecamatan", "Cakupan bayi balita 2025", "Sasaran bayi balita Desember 2025"], [
    ["Banjarmasin Selatan", "67,1%", "5.530"], ["Banjarmasin Utara", "58,8%", "6.281"], ["Banjarmasin Barat", "56,8%", "5.151"],
    ["Banjarmasin Tengah", "54,4%", "3.499"], ["Banjarmasin Timur", "52,4%", "2.838"], ["Kota", "58,7%", "23.299"],
  ], [40, 30, 30], { kanan: [1, 2] }),
  ...gL("78_excel_header_sampel.png", "Header tiga tingkat sheet laporan pada dataset sampel sintetis, yaitu bulan, kelompok sasaran, dan metrik", 575),
  ...gL("09_pdf_tabel8_12.png", "Contoh tabel penduduk per kelurahan pada sumber E1", 380, 470),
  ...gL("79_web_stunting_2025.png", "Tabel jumlah stunting per kelurahan 2025 pada portal Satu Data Kota Banjarmasin (sumber E2)", 400, 470),
  L(4, "Dokumentasi Data Lake"),
  P("Raw zone menyimpan berkas asli per sumber dan per tanggal ingest tanpa pernah menimpanya. Versioning bucket aktif, dan setiap objek membawa metadata checksum SHA-256 yang dicocokkan ulang ketika data diproses dari raw zone."),
  ...gL("37_lake_daftar_bucket.png", "Bucket raw dan backup pada konsol data lake (diambil 14 Desember 2026)"),
  ...gL("38_lake_raw_zone.png", "Folder sumber pada bucket raw: 19 objek, 38,0 MiB, termasuk satu objek uji (diambil 14 Desember 2026)"),
  ...gL("39_lake_raw_laporan.png", "Folder tanggal ingest laporan posyandu pada raw zone, termasuk 2026-12-10 dari run terjadwal (diambil 14 Desember 2026)"),
  ...gL("72_lake_versioning_objek.png", "Status versioning bucket raw dan daftar objek per sumber", 560, 470),
  ...gL("73_lake_metadata_checksum.png", "Metadata objek Excel pada raw zone beserta checksum SHA-256"),
  L(5, "DAG, Log ETL, dan Monitoring"),
  P("Grid run sukses posyandu_pipeline ditampilkan pada Gambar 4.1, sehingga lampiran ini memuat tampilan lain dari Airflow, uji kegagalan, DAG backup, dan bukti pemulihan."),
  ...gL("31_airflow_graph.png", "Graph DAG posyandu_pipeline dengan 16 task dan percabangan quality gate ke load_dw atau quarantine (run final2_tahap10__20261116)"),
  ...gL("76_airflow_log_quality_gate.png", "Log task quality_gate pada run terjadwal 10 Desember 2026 (run scheduled__2026-12-09T18:00:00+00:00)"),
  ...gL("33_airflow_daftar_run.png", "Daftar run DAG per 16 November 2026, termasuk run uji kegagalan uji_a_db_mati__20261116 dan uji_b_data_buruk__20261116"),
  ...gL("34_airflow_run_gagal_db_retry.png", "Run uji_a_db_mati__20261116 yang gagal secara terkendali ketika database dimatikan"),
  ...gL("35_airflow_retry_init_schema.png", "Percobaan ulang task init_schema pada run uji_a_db_mati__20261116 ketika database dimatikan"),
  ...gL("34_airflow_run_gagal_karantina.png", "Run uji_b_data_buruk__20261116 dengan data buruk yang dialihkan ke task quarantine"),
  ...gL("36_airflow_detail_dag_jadwal.png", "Detail jadwal DAG posyandu_pipeline (diambil 16 November 2026, sebelum run terjadwal 10 Desember 2026)"),
  ...gL("77_airflow_backup_retry.png", "DAG posyandu_backup dengan task backup_database yang sukses pada percobaan kedua"),
  ...gL("74_backup_folder_bucket.png", "Isi folder backup lokal dan bucket backup", 520, 470),
  ...gL("75_log_restore.png", "Log uji pemulihan dari stack kosong sampai data terverifikasi dalam 18 detik", 500),
  L(6, "Data Quality dan Validasi"),
  tabL("Jumlah baris bertanda anomali per jenis pada 2025"),
  tabel(["Jenis anomali", "Baris"], [
    ["A3 lonjakan di atas lima kali median", "523"], ["A2 Sasaran di atas ambang kelompok", "262"], ["Cakupan melebihi Sasaran", "84"],
    ["Nilai negatif", "5"], ["Sasaran nol dengan Cakupan lebih dari nol", "5"], ["Selisih persen lebih dari satu poin", "5"],
    ["Total baris beranomali (satu baris dapat memiliki lebih dari satu jenis)", "826"],
  ], [80, 20], { kanan: [1] }),
  P("Gambar berikut merupakan keluaran psql apa adanya dari query pada folder sql/validasi/lampiran. Posyandu pada contoh anomali ditampilkan sebagai surrogate key tanpa nama, dan kolom data pada tabel karantina tidak ditampilkan karena memuat identitas posyandu."),
  ...gL("67_psql_quality_gate.png", "Hasil pemeriksaan Q01 sampai Q09 untuk batch yang ada di data warehouse"),
  ...gL("66_psql_quarantine.png", "Isi tabel dq.quarantine dari uji berkas korup dan uji kunci ganda"),
  ...gL("68_psql_contoh_anomali.png", "Contoh baris fakta 2025 untuk setiap nilai bitmask flag_anomali", 560, 470),
  P("Gambar berikut memperlihatkan uji akses akun dashboard_ro langsung dengan psql. Tiga perintah SELECT berhasil, sedangkan INSERT, UPDATE, DELETE, dan CREATE TABLE ditolak karena transaksi akun bersifat baca-saja. Setelah akun mematikan mode baca-saja pada sesinya, perintah UPDATE tetap ditolak karena akun tidak memiliki hak menulis. Semua perintah tulis memakai kondisi WHERE false, sehingga data tidak berubah walaupun perintah lolos."),
  ...gL("64_psql_uji_dashboard_ro.png", "Uji akses akun dashboard_ro dengan psql: baca berhasil, tulis ditolak", 540, 420),
  L(7, "Skema dan Isi Data Warehouse dan Data Mart"),
  P("ERD galaxy schema terdapat pada Gambar 2.3 subbab 2.9. Lampiran ini memuat hasil query psql terhadap database yang sedang berjalan, yaitu jumlah tabel dan baris setiap schema, daftar dua belas tabel schema dw dengan total 115.871 baris, daftar sebelas tabel schema mart dengan total 108.687 baris, dan satu query OLAP yang menggabungkan tabel fakta dengan empat dimensi. Query tersimpan pada folder sql/validasi."),
  ...gL("69_psql_tabel_per_schema.png", "Jumlah tabel, baris, dan ukuran setiap schema database posyandu_dw"),
  ...gL("63_psql_tabel_dwh.png", "Daftar tabel schema dw dan jumlah barisnya dari psql", 560, 470),
  ...gL("89_psql_isi_mart.png", "Daftar sebelas tabel schema mart dan jumlah barisnya dari psql (14 Desember 2026)", 520, 420),
  ...gL("70_psql_query_join.png", "Query join fakta kunjungan dengan dimensi posyandu, kelurahan, waktu, kelompok sasaran, dan status beserta hasilnya", 540, 470),
  L(8, "Hasil Training dan Evaluasi Model"),
  tabL("Hasil K-Means untuk dua sampai delapan cluster"),
  tabel(["K", "Silhouette", "Davies-Bouldin", "Calinski-Harabasz", "Inertia", "ARI seed", "Ukuran cluster", "Terkecil", "Terpilih"],
    ML45.filter(r => r[0] === "v2_internal" && r[1] === "kmeans").map(r => [r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[11] || ""]),
    [5, 11, 11, 12, 10, 9, 23, 10, 9], { ukuran: 18, tengah: [0, 1, 2, 3, 4, 5, 7, 8] }),
  P("Jumlah cluster yang dapat dipilih dibatasi tiga sampai enam agar hasilnya masih dapat ditindaklanjuti oleh dinas. Nilai Silhouette pada tujuh dan delapan cluster sedikit lebih tinggi, yaitu 0,218 dan 0,224."),
  sumber("docs/bukti/26_ml_perbandingan.txt."),
  ...gL("71_psql_ml_evaluasi.png", "Ringkasan evaluasi K-Means pada tabel mart.ml_evaluasi"),
  ...gL("51_dashboard_alasan_k.png", "Grafik Silhouette dan Davies-Bouldin untuk dua sampai delapan cluster"),
  ...gL("87_profil_cluster_heatmap.png", "Jumlah posyandu dan heatmap rata-rata fitur setiap cluster"),
  L(9, "Screenshot Dashboard Final"),
  P("Setiap tab dipotret satu halaman penuh dengan nama posyandu disamarkan menjadi nomor. Filter bawaan adalah tahun 2025, semua wilayah, dan kelompok bayi balita."),
  ...gL("82_dashboard_penuh_tab1.png", "Tab Ringkasan dan insight", 575, 790),
  ...gL("83_dashboard_penuh_tab2.png", "Tab Tren cakupan", 575, 790),
  ...gL("84_dashboard_penuh_tab3.png", "Tab Posyandu prioritas (ML)", 575, 790),
  ...gL("85_dashboard_penuh_tab4.png", "Tab Stunting kelurahan", 575, 790),
  ...gL("86_dashboard_penuh_tab5.png", "Tab Kualitas data", 575, 790),
  ...gL("blackbox/BB07_kecamatan_utara.png", "Contoh filter aktif kecamatan Banjarmasin Utara"),
  ...gL("blackbox/BB06_2026_ringkasan.png", "Tampilan tahun 2026 dengan keterangan data belum lengkap"),
  L(10, "Dokumentasi Pengujian Skalabilitas dan Performa"),
  P(`Uji skalabilitas berjalan dengan skrip tests/uji_skala.sh pada lingkungan Docker terpisah. Berkas sintetis berukuran ${id(X.x10.berkas_mb, 1)} MB untuk 10 kali dan ${id(X.x50.berkas_mb, 1)} MB untuk 50 kali. Seluruh run pada ketiga ukuran data meloloskan Q01 sampai Q09. Run pertama dengan data 10 kali gagal pada task train_ml karena generator versi pertama hanya menyalin sheet laporan, sehingga posyandu sintetis tidak memiliki data alat dan kader. Pengaman pemilihan model menghentikan task tersebut, lalu generator diperbaiki dan uji diulang. Bukti lengkap tersimpan pada docs/bukti/31 sampai 33, dan kedua grafik dibuat dari angka bukti tersebut oleh docs/laporan/generator/grafik_skala.js.`),
  tabL("Pemakaian memori puncak setiap container pada data 50 kali"),
  tabel(["Container", "Memori puncak (MiB)", "CPU puncak (%)"], Object.entries(X.x50.memori).map(([k, v]) => [k, id(v.mib), id(v.cpu)]), [40, 30, 30], { kanan: [1, 2] }),
  ...gL("80_grafik_skala_durasi.png", "Durasi satu run dan task utama pada data asli, 10 kali, dan 50 kali"),
  ...gL("81_grafik_skala_memori.png", "Memori puncak setiap container pada data asli, 10 kali, dan 50 kali"),
  L(11, "Kasus Uji Black Box Dashboard"),
  P(`Tabel berikut memuat seluruh kasus uji black box. Nama berkas bukti merujuk ke folder docs/bukti/blackbox/. Dashboard dibuka dengan nama posyandu disamarkan, sehingga screenshot tidak memuat nama posyandu asli. Empat gambar setelah tabel memperlihatkan contoh kasus, termasuk grafik BB25 sebelum dan sesudah perbaikan.`),
  tabL("Kasus uji black box dashboard"),
  tabel(["ID", "Fitur/Tab", "Skenario dan langkah", "Hasil yang diharapkan", "Hasil aktual", "Status"],
    BB.map(r => [r[0], r[1], `${r[2]}. ${r[3]}`, r[4], r[5], r[6]]), [7, 12, 22, 22, 26, 11], { ukuran: 16, tengah: [0, 5] }),
  ...gL("blackbox/sebelum_perbaikan_12des/BB25_label_terpotong_2.png", "BB25 sebelum perbaikan (run 12 Desember): label 523 terpotong di tepi grafik", 400),
  ...gL("88_bb25_sesudah_laporan_janggal.png", "BB25 sesudah perbaikan (run 13 Desember): label 523 tampil utuh", 400),
  ...gL("blackbox/BB24_kpi_vs_dwh.png", "BB24: kartu KPI dan cakupan per kecamatan yang dicocokkan dengan query data warehouse"),
  ...gL("blackbox/BB13_kosong_9nopember_k2.png", "BB13: kombinasi filter tanpa data menampilkan pesan, bukan error", 560, 300),
);

// ---------------------------------------------------------------- dokumen
const gaya = (id_, name, size, before, after, lvl, align) => ({ id: id_, name, basedOn: "Normal", next: "Normal", quickFormat: true,
  run: { font: FONT, size, bold: true, color: "000000" },
  paragraph: { spacing: { before, after, line: SPASI }, keepNext: true, outlineLevel: lvl, alignment: align } });
const footer = () => new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 22 })] })] });
const halaman = { size: { width: 11906, height: 16838 }, margin: { top: 1417, bottom: 1417, left: 1814, right: 1417 } };
const doc = new Document({
  creator: "Muhammad Dzul Fathi Ahyan", title: JUDUL,
  styles: { default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [gaya("Heading1", "Heading 1", 28, 0, 360, 0, AlignmentType.CENTER), gaya("Heading2", "Heading 2", 24, 240, 120, 1),
      gaya("Heading3", "Heading 3", 22, 200, 80, 2),
      { id: "KetTabel", name: "Keterangan Tabel", basedOn: "Normal", next: "Normal", run: { font: FONT, size: 22 },
        paragraph: { alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 160, after: 80, line: SPASI } } },
      { id: "KetGambar", name: "Keterangan Gambar", basedOn: "Normal", next: "Normal", run: { font: FONT, size: 22 },
        paragraph: { alignment: AlignmentType.CENTER, spacing: { before: 60, after: 200, line: SPASI } } }] },
  numbering: { config: [{ reference: "angka", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 567, hanging: 340 } } } }] }] },
  sections: [
    { properties: { page: halaman }, children: sampul },
    { properties: { page: { ...halaman, pageNumbers: { start: 1, formatType: NumberFormat.LOWER_ROMAN } } }, footers: { default: footer() }, children: depan.flat() },
    { properties: { page: { ...halaman, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } } }, footers: { default: footer() }, children: isi.flat() },
  ],
});
const out = process.env.KELUAR || path.join(ROOT, "docs", "laporan", "Laporan_UAS_BigData_Posyandu.docx");
fs.mkdirSync(path.dirname(out), { recursive: true });
Packer.toBuffer(doc).then(b => { fs.writeFileSync(out, b); console.log("ditulis", out, b.length, "byte"); });
