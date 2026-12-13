// Diagram arsitektur & ERD (grayscale) -> diagram.pptx; diekspor ke PNG lewat PowerPoint (ekspor_png.ps1)
const path = require("path");
const pptxgen = require("pptxgenjs");
const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
const F = "Arial", HITAM = "1A1A1A", ABU = "E7E6E6", ABU2 = "F5F5F5", GARIS = "404040";

function kotak(s, x, y, w, h, judul, isi = [], o = {}) {
  s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: o.fill || "FFFFFF" }, line: { color: GARIS, width: o.tebal || 1 } });
  const teks = [{ text: judul, options: { bold: true, fontSize: o.fj || 13, color: HITAM, breakLine: isi.length > 0 } }]
    .concat(isi.map((b, i) => ({ text: b, options: { fontSize: o.fi || 10.5, color: "333333", breakLine: i < isi.length - 1 } })));
  s.addText(teks, { x: x + 0.06, y: y + 0.04, w: w - 0.12, h: h - 0.08, fontFace: F, align: o.align || "center", valign: o.valign || "middle", margin: 0, paraSpaceAfter: 1 });
}
const panah = (s, x1, y1, x2, y2, o = {}) => s.addShape(pres.shapes.LINE, {
  x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 0.0001, h: Math.abs(y2 - y1) || 0.0001,
  flipH: x2 < x1, flipV: y2 < y1, line: { color: GARIS, width: o.w || 1.25, endArrowType: o.tanpaPanah ? undefined : "triangle", dashType: o.putus ? "dash" : "solid" } });
function polyline(s, titik, o = {}) { for (let i = 0; i < titik.length - 1; i++) panah(s, ...titik[i], ...titik[i + 1], { ...o, tanpaPanah: i < titik.length - 2 || o.tanpaPanah }); }
const label = (s, x, y, w, t, o = {}) => s.addText(t, { x, y, w, h: 0.3, fontFace: F, fontSize: o.fs || 10, italic: o.italic !== false, color: "555555", align: o.align || "center", margin: 0 });

// ---------------------------------------------------------------- 1. arsitektur
let s = pres.addSlide();
s.background = { color: "FFFFFF" };
kotak(s, 0.4, 0.35, 12.53, 0.6, "Orkestrasi: Apache Airflow 3.3.2 (DAG posyandu_pipeline setiap tanggal 10, DAG posyandu_backup setiap hari)", [], { fill: ABU, fj: 13 });
// baris A
const yA = 1.45, hA = 1.55;
kotak(s, 0.4, yA, 2.2, hA, "Sumber data", ["Excel laporan (Dinkes)", "PDF penduduk (Disdukcapil)", "Tabel web stunting (Satu Data)"], { fi: 10 });
kotak(s, 3.05, yA, 2.1, hA, "Ingestion", ["Python", "checksum SHA-256", "manifest lineage"]);
kotak(s, 5.6, yA, 2.25, hA, "Data lake (raw zone)", ["Silo, kompatibel S3", "raw/sumber/tanggal/", "tidak pernah ditimpa"], { fill: ABU2 });
kotak(s, 8.3, yA, 2.1, hA, "Staging", ["schema stg", "nilai asli + nomor", "baris sumber"], { fill: ABU2 });
kotak(s, 10.85, yA, 2.08, hA, "Transformasi", ["schema curated", "aturan T01 sampai T19"], { fill: ABU2 });
[[2.6, 3.05], [5.15, 5.6], [7.85, 8.3], [10.4, 10.85]].forEach(([a, b]) => panah(s, a, yA + hA / 2, b, yA + hA / 2));
label(s, 5.6, yA + hA + 0.05, 2.25, "Bronze");
label(s, 8.3, yA + hA + 0.05, 4.63, "Silver");
// sambungan ke baris B
const yB = 3.85, hB = 1.45;
polyline(s, [[11.89, yA + hA], [11.89, 3.5], [1.5, 3.5], [1.5, yB]]);
kotak(s, 0.4, yB, 2.2, hB, "Quality gate", ["9 pemeriksaan Q01 sampai Q09"], { tebal: 1.75 });
kotak(s, 0.4, yB + hB + 0.55, 2.2, 0.75, "Karantina", ["dq.quarantine, DWH tidak berubah"], { fi: 9.5 });
panah(s, 1.5, yB + hB, 1.5, yB + hB + 0.55, { putus: true });
label(s, 1.55, yB + hB + 0.1, 1.2, "gagal", { align: "left", fs: 9 });
kotak(s, 3.05, yB, 2.1, hB, "Data warehouse", ["schema dw", "galaxy schema", "5 fakta, 7 dimensi"], { fill: ABU });
kotak(s, 5.6, yB, 2.25, hB, "Data mart", ["schema mart", "11 tabel KPI dan profil"], { fill: ABU });
kotak(s, 8.3, yB, 2.1, hB, "Machine learning", ["clustering K-Means", "hasil ke mart"]);
kotak(s, 10.85, yB, 2.08, hB, "Dashboard", ["Streamlit", "akun baca-saja"]);
label(s, 2.6, yB + hB / 2 - 0.32, 0.45, "lulus", { fs: 9 });
[[2.6, 3.05], [5.15, 5.6], [7.85, 8.3], [10.4, 10.85]].forEach(([a, b]) => panah(s, a, yB + hB / 2, b, yB + hB / 2));
label(s, 3.05, yB + hB + 0.05, 4.8, "Gold");
// pita bawah
kotak(s, 3.05, 6.3, 4.8, 0.85, "Monitoring dan lineage", ["dq.batch_log, dq.dq_log, dq.ingest_manifest, dq.quality_result"], { fill: ABU2, fi: 10 });
kotak(s, 8.3, 6.3, 4.63, 0.85, "Backup harian", ["pg_dump DWH dan metadata Airflow, salinan raw zone"], { fill: ABU2, fi: 10 });

// ---------------------------------------------------------------- 2. ERD galaxy schema
s = pres.addSlide();
s.background = { color: "FFFFFF" };
const fakta = { fill: ABU, align: "left", valign: "top", fj: 12, fi: 10 };
const dimensi = { fill: "FFFFFF", align: "left", valign: "top", fj: 12, fi: 10 };
kotak(s, 0.3, 0.9, 2.45, 1.0, "dim_status_data", ["PK status_key", "nama_status"], dimensi);
kotak(s, 0.3, 3.0, 2.45, 1.0, "dim_alat", ["PK alat_key", "nama_alat, kategori_standar"], dimensi);
kotak(s, 0.3, 5.45, 2.45, 1.0, "dim_kelompok_sasaran", ["PK kelompok_key", "nama_kelompok"], dimensi);
kotak(s, 3.3, 0.6, 2.85, 1.7, "fact_kunjungan_bulanan", ["PK/FK posyandu_key, waktu_key,", "        kelompok_key", "FK status_key", "sasaran, cakupan, persen_dilayani,", "dirujuk, flag_anomali"], fakta);
kotak(s, 3.3, 2.95, 2.85, 1.2, "fact_alat_snapshot", ["PK/FK posyandu_key, alat_key,", "        waktu_key", "jumlah_baik, jumlah_rusak"], fakta);
kotak(s, 3.3, 4.5, 2.85, 1.15, "fact_kader_snapshot", ["PK kader_snapshot_key", "FK posyandu_key, waktu_key", "kader_kode (pseudonim), pelatihan"], fakta);
kotak(s, 6.75, 1.4, 2.45, 1.55, "dim_posyandu (SCD 2)", ["PK posyandu_key", "posyandu_id (kunci tetap)", "FK kelurahan_key", "puskesmas, berlaku_mulai/s.d."], dimensi);
kotak(s, 6.75, 4.55, 2.45, 1.0, "dim_waktu", ["PK waktu_key (YYYYMM)", "tahun, bulan"], dimensi);
kotak(s, 9.75, 0.6, 2.45, 1.0, "dim_kelurahan", ["PK kelurahan_key", "nama_kelurahan, kecamatan"], dimensi);
kotak(s, 9.75, 2.3, 2.45, 1.2, "fact_penduduk_kelurahan", ["PK/FK kelurahan_key, waktu_key,", "  kelompok_umur_key, jk", "jumlah_penduduk"], fakta);
kotak(s, 9.75, 3.95, 2.45, 1.0, "fact_stunting_kelurahan", ["PK/FK kelurahan_key, waktu_key", "jumlah_stunting"], fakta);
kotak(s, 9.75, 5.55, 2.45, 1.0, "dim_kelompok_umur", ["PK kelompok_umur_key", "FK kelompok_key"], dimensi);
const rel = (a, b, c, d) => panah(s, a, b, c, d, { w: 1 });
rel(3.3, 1.3, 2.75, 1.4); polyline(s, [[3.3, 2.0], [3.02, 2.0], [3.02, 5.95], [2.75, 5.95]], { w: 1 }); rel(3.3, 3.5, 2.75, 3.5);
rel(6.15, 1.35, 6.75, 1.9); rel(6.15, 3.3, 6.75, 2.5); rel(6.15, 4.8, 6.75, 2.8);
rel(6.15, 2.2, 6.75, 4.75); rel(6.15, 3.9, 6.75, 5.0); rel(6.15, 5.3, 6.75, 5.25);
rel(9.2, 1.7, 9.75, 1.2);
rel(10.95, 2.3, 10.95, 1.6);
polyline(s, [[12.2, 4.3], [12.55, 4.3], [12.55, 1.25], [12.2, 1.25]], { w: 1 });
polyline(s, [[12.2, 2.9], [12.85, 2.9], [12.85, 6.05], [12.2, 6.05]], { w: 1 });
rel(9.75, 3.2, 9.2, 4.75); rel(9.75, 4.5, 9.2, 5.1);
polyline(s, [[9.75, 6.3], [9.45, 6.3], [9.45, 6.95], [1.5, 6.95], [1.5, 6.45]], { w: 1 });
s.addText("Kotak abu-abu: tabel fakta. Kotak putih: tabel dimensi. Panah menunjuk dari tabel yang memiliki foreign key ke tabel yang dirujuk.",
  { x: 0.3, y: 0.15, w: 12.7, h: 0.35, fontFace: F, fontSize: 11, color: "555555", italic: true, margin: 0 });

// ---------------------------------------------------------------- 3. alur ETL dan quality gate
s = pres.addSlide();
s.background = { color: "FFFFFF" };
const y1 = 0.55, h1 = 1.75;
kotak(s, 0.3, y1, 2.2, h1, "Raw zone", ["berkas asli XLSX, PDF, HTML", "checksum SHA-256", "dq.ingest_manifest"], { fill: ABU2 });
kotak(s, 2.95, y1, 2.75, h1, "Extract dan staging", ["schema stg, 5 task paralel", "header 3 tingkat diratakan", "nilai asli + nomor baris sumber"], { fill: ABU2 });
kotak(s, 6.15, y1, 3.25, h1, "Transform (T01 sampai T19)", ["unpivot, konversi tipe, persen teks", "standardisasi nama, status data", "penanda anomali, join data eksternal,", "pseudonim kader -> schema curated"], { fill: ABU2 });
kotak(s, 9.85, y1, 3.15, h1, "Quality gate sebelum load", ["Q01 jumlah baris, Q02 kunci unik,", "Q03 persen numerik, Q07 pemetaan", "kelurahan, Q08 penduduk, Q09 kader"], { tebal: 1.75 });
[[2.5, 2.95], [5.7, 6.15], [9.4, 9.85]].forEach(([a, b]) => panah(s, a, y1 + h1 / 2, b, y1 + h1 / 2));
// cabang gate
const y2 = 3.25, h2 = 1.55;
kotak(s, 9.85, y2, 3.15, h2, "Karantina", ["task quarantine, dq.quarantine", "status gagal di dq.batch_log", "DWH tetap versi lama"], { fill: "FFFFFF", fi: 10 });
panah(s, 11.42, y1 + h1, 11.42, y2, { putus: true });
label(s, 11.5, y1 + h1 + 0.25, 1.4, "kritis gagal", { align: "left", fs: 9.5 });
polyline(s, [[10.6, y1 + h1], [10.6, 2.75], [7.8, 2.75], [7.8, y2]]);
label(s, 8.0, 2.45, 2.4, "lulus", { fs: 9.5 });
kotak(s, 5.5, y2, 3.95, h2, "Load data warehouse (satu transaksi)", ["upsert dimensi, SCD 2 dim_posyandu", "muat ulang fakta", "Q04 rekonsiliasi, Q05 FK, Q06 data pribadi"], { fill: ABU, tebal: 1.75 });
kotak(s, 0.3, y2, 2.35, h2, "ROLLBACK", ["pemeriksaan di dalam transaksi", "gagal: semua perubahan dibatalkan"], { fill: "FFFFFF", fi: 10 });
panah(s, 5.5, y2 + h2 / 2, 2.65, y2 + h2 / 2, { putus: true });
label(s, 2.7, y2 + h2 / 2 - 0.33, 2.75, "gagal", { fs: 9.5 });
const y3 = 5.4, h3 = 1.0;
kotak(s, 5.5, y3, 1.95, h3, "COMMIT", ["schema dw"], { fill: ABU });
kotak(s, 7.85, y3, 1.65, h3, "build_mart", ["schema mart"], { fill: ABU });
kotak(s, 9.9, y3, 1.45, h3, "train_ml", ["K-Means"]);
kotak(s, 11.75, y3, 1.25, h3, "refresh", ["dashboard"]);
panah(s, 6.48, y2 + h2, 6.48, y3);
label(s, 6.55, y2 + h2 + 0.15, 1.0, "lulus", { align: "left", fs: 9.5 });
[[7.45, 7.85], [9.5, 9.9], [11.35, 11.75]].forEach(([a, b]) => panah(s, a, y3 + h3 / 2, b, y3 + h3 / 2));
kotak(s, 0.3, y3, 4.75, h3 + 0.55, "Berlaku pada setiap task", ["retry 3 kali dengan jeda bertambah", "callback menulis dq.batch_log dan dq.dq_log", "outbox bila database sedang mati"], { fill: ABU2, fi: 10 });
s.addText("Garis putus-putus: jalur kegagalan. Kotak tebal: titik pemeriksaan mutu data.",
  { x: 0.3, y: 0.12, w: 12.7, h: 0.32, fontFace: F, fontSize: 11, color: "555555", italic: true, margin: 0 });

// ---------------------------------------------------------------- 4. backup dan disaster recovery
s = pres.addSlide();
s.background = { color: "FFFFFF" };
kotak(s, 0.3, 0.55, 12.7, 0.55, "Backup: DAG posyandu_backup setiap hari pukul 01.00 WITA", [], { fill: ABU, fj: 13 });
const yb = 1.4, hb = 1.85;
kotak(s, 0.3, yb, 3.9, hb, "backup_database", ["pg_dump -Fc DWH dan metadata Airflow", "verifikasi pg_restore --list", "manifest: SHA-256, jumlah baris,", "checksum isi dw dan mart"]);
kotak(s, 4.7, yb, 3.6, hb, "mirror_lake", ["salin objek raw zone baru", "beserta metadata objek", "append-only, tidak menghapus"]);
kotak(s, 8.8, yb, 4.2, hb, "retensi", ["7 dump harian terbaru", "4 dump mingguan terbaru", "berlaku di folder lokal dan bucket"]);
[[4.2, 4.7], [8.3, 8.8]].forEach(([a, b]) => panah(s, a, yb + hb / 2, b, yb + hb / 2));
const yl = 3.6, hl = 0.95;
kotak(s, 0.3, yl, 3.9, hl, "Bucket backup di data lake", ["salinan dump database"], { fill: ABU2, fi: 10 });
kotak(s, 4.7, yl, 8.3, hl, "Folder backup/output di laptop (di luar volume Docker)", ["dump database dan mirror raw zone"], { fill: ABU2, fi: 10 });
panah(s, 1.5, yb + hb, 1.5, yl); panah(s, 3.6, yb + hb, 5.2, yl); panah(s, 6.5, yb + hb, 6.5, yl);
label(s, 1.6, yb + hb + 0.03, 1.6, "salinan dump", { align: "left", fs: 9.5 });
label(s, 6.6, yb + hb + 0.03, 1.2, "objek raw", { align: "left", fs: 9.5 });
kotak(s, 0.3, 4.9, 12.7, 0.5, "Pemulihan: backup.restore semua", [], { fill: ABU, fj: 13 });
const yr = 5.65, hr = 1.45;
kotak(s, 0.3, yr, 2.35, hr, "Kerusakan", ["volume hilang atau", "database rusak"], { fi: 10 });
kotak(s, 3.05, yr, 2.45, hr, "Restore database", ["pg_restore --clean", "--single-transaction"], { fi: 10 });
kotak(s, 5.9, yr, 2.3, hr, "Restore raw zone", ["unggah ulang objek", "dan metadata"], { fi: 10 });
kotak(s, 8.6, yr, 2.1, hr, "Verifikasi", ["jumlah baris dan", "checksum = manifest"], { fi: 10, tebal: 1.75 });
kotak(s, 11.1, yr, 1.9, hr, "Run ulang", ["pipeline dari", "raw zone"], { fi: 10 });
[[2.65, 3.05], [5.5, 5.9], [8.2, 8.6], [10.7, 11.1]].forEach(([a, b]) => panah(s, a, yr + hr / 2, b, yr + hr / 2));
s.addText("RPO 24 jam (backup sekali sehari). RTO hasil uji: 18 detik sampai data terverifikasi, 172 detik termasuk run ulang pipeline.",
  { x: 0.3, y: 0.12, w: 12.7, h: 0.32, fontFace: F, fontSize: 11, color: "555555", italic: true, margin: 0 });

pres.writeFile({ fileName: path.join(__dirname, "diagram.pptx") }).then(f => console.log("ditulis", f));
