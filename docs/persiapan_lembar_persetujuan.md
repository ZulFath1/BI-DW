# Persiapan Lembar Persetujuan Maju UAS

Dokumen ini memetakan setiap poin Lembar Persetujuan Maju UAS (A1–A10, B1–B6) ke bukti yang sudah ada di repository. Tiap poin berisi:

- apa yang ditunjukkan ke dosen (layar, berkas, atau query);
- angka buktinya;
- status kita.

Status **siap** berarti bukti sudah ada dan sudah diuji. Status **kurang** berarti ada bagian yang belum dikerjakan atau hanya dikerjakan sebagian. Bagian yang kurang ditulis terus terang, beserta cara menjawabnya.

Semua angka diambil dari hasil kode yang dijalankan. Angka layer dan run terjadwal diukur ulang 12 Des 2026 (bukti 60). Batch yang sekarang ada di DWH dan mart adalah `scheduled__2026-12-09T18:00:00+00:00`, yaitu run terjadwal tanggal 10 Des. Hasilnya identik dengan run acuan `ukur_x1__20261116`: 106.020 baris fakta, Σ sasaran 6.283.900, 2.073 baris anomali, model K-Means K = 6, dan ukuran cluster yang sama.

Catatan satuan: skrip `tests/ukur_performa.py` mencetak "MB" untuk 1.048.576 byte (MiB). Di dokumen ini satuan itu ditulis MiB.

---

## 1. Ringkasan status

| Poin | Status | Bukti utama |
|---|---|---|
| A1 Business Problem & 3V/5V | siap | laporan bab 1–2, slide 2 |
| A2 Data Sources & Ingestion | siap, E3/E4 tidak dikerjakan | bukti 15, 21, 60; `ingestion/` |
| A3 Data Lake Raw-Staging-Curated | siap | bukti 37–39, 60 |
| A4 ETL & Orchestration | siap | bukti 31, 32, 36, 60 |
| A5 Data Quality, Governance & Security | siap | bukti 18, 19, 22, 59, 62 |
| A6 DWH/Data Mart | siap | bukti 14, 20, 25; ERD |
| A7 ML (baseline, feature engineering, alasan model) | siap | bukti 26, 42, 51 |
| A8 Evaluation & Drift | evaluasi siap; drift dianalisis manual, **monitoring otomatis kurang** | bukti 26, 48, 61 |
| A9 Scalability, Performance & Recovery | siap; **backup masih di satu laptop** | bukti 28, 30, 31–33 |
| A10 Dashboard, Insight & Reproducibility | siap | bukti 40–44, 55, 56, 58 |
| B1 Performa pipeline | siap | bukti 31, 60 |
| B2 Scalability | siap (uji beban sintetis) | bukti 31–33 |
| B3 Reliability (retry, recovery, idempotency) | siap | bukti 19, 22–24, 30, 60 |
| B4 Konsistensi source–DWH–model–dashboard | siap | bukti 57, 58, 62 |
| B5 Reproducibility | siap | bukti 56, 58; `data_sampel/` |
| B6 Dashboard UI/UX | siap | bukti 40–44, 50, 55; `docs/pengujian_blackbox.md` (27 kasus, 27 berhasil setelah perbaikan 13 Des) |

---

## 2. Kolom "Jumlah/Ukuran Data"

Isian singkat untuk lembar:

> Sumber: 3 jenis berkas, 12.081.249 byte (±11,5 MiB). Excel 2.524.269 byte (6 sheet), PDF Disdukcapil 9.108.359 byte (163 halaman), dua halaman HTML Satu Data 224.296 dan 224.325 byte.
> Raw zone: 18 objek, 35,85 MiB.
> Staging: 110.154 baris. Curated: 120.587 baris. DWH: 115.871 baris di 12 tabel, dengan fakta utama 106.020 baris (posyandu × bulan × kelompok, 2023–2026). Data mart: 108.687 baris di 11 tabel.
> Database DWH 179,62 MiB.

Rincian per layer (bukti 60, diukur 12 Des 2026):

| Layer | Isi | Baris | Ukuran disk |
|---|---|---:|---:|
| Sumber (`data/source/`, tidak di-commit) | Excel 6 sheet, PDF 163 halaman, 2 HTML | Excel: 395/395/487/490 posyandu per sheet, 490 baris alat, 2.545 kader | 12.081.249 byte |
| Raw zone (bucket `raw`) | 18 objek dalam 3 tanggal ingest, ditambah 1 objek `uji/` (2,20 MiB) | — | 35,85 MiB (38,05 MiB termasuk `uji/`) |
| `stg` | 5 tabel, nilai asli + nomor baris sumber | 110.154 | 45,04 MiB |
| `curated` | 8 tabel hasil transform | 120.587 | 42,32 MiB |
| `dq` | 5 tabel: batch_log 252, dq_log 1.278, ingest_manifest 70, quality_result 129, quarantine 5 | 1.734 | 0,80 MiB |
| `dw` | 5 fakta + 7 dimensi | 115.871 | 38,21 MiB |
| `mart` | 11 tabel, termasuk hasil ML | 108.687 | 44,11 MiB |
| Database DWH total | termasuk katalog | — | 179,62 MiB |
| Database metadata Airflow | terpisah | — | 11,81 MiB |
| Backup lokal | 7 dump database + mirror raw zone | — | 61,01 MiB |

Isi DWH per tabel:

| Tabel | Baris |
|---|---:|
| fact_kunjungan_bulanan | 106.020 |
| fact_alat_snapshot | 4.900 |
| fact_kader_snapshot | 2.542 |
| fact_penduduk_kelurahan | 1.664 |
| fact_stunting_kelurahan | 104 |
| dim_posyandu (SCD tipe 2) | 503 |
| dim_kelurahan | 52 |
| dim_waktu | 49 |
| dim_kelompok_umur | 16 |
| dim_alat | 11 |
| dim_kelompok_sasaran | 5 |
| dim_status_data | 5 |

Kalau ditanya:

- **Kenapa dim_waktu 49, bukan 48; dim_alat 11, bukan 10; dim_status_data 5, bukan 4?** Ketiganya dicatat sebagai keputusan, bukan kesalahan:
  - `dim_waktu` punya anggota `202600` "bulan tidak diketahui (2026)" untuk snapshot kader yang hanya bertanggal "Tahun 2026" (P05).
  - `dim_alat` memuat tensimeter dengan keterangan "data tidak tersedia" (T14).
  - `dim_status_data` punya status ke-5 "Cakupan tanpa sasaran" untuk 459 baris yang Sasaran-nya kosong tetapi Cakupan-nya lebih dari 0 (K37).
- **Kenapa raw zone bertambah dari 17 objek (16 Nov) menjadi 18 objek data?** Raw zone bersifat append-only per tanggal ingest. Run terjadwal 10 Des menambah folder `2026-12-10` berisi Excel dan PDF yang SHA-256-nya sama. E2 tidak diunggah ulang karena isi portal tidak berubah.

---

## 3. Bagian A

### A1. Business Problem & 3V/5V

**Tunjukkan:** laporan bab 1 dan 2, slide 2, dan tab "Ringkasan & insight" di dashboard.

**Angka bukti:**
- Masalah bisnis: cakupan bayi balita turun dari 74,2% (2024) menjadi 52,1% (2026, Jan–Agu). Ada 335 dari 490 posyandu dengan alat rusak atau tidak standar. Ada 2.073 baris laporan janggal.
- Volume: 106.020 baris fakta dan database 179,62 MiB. Ini kecil, dan diakui terus terang.
- Variety: Excel berheader 3 tingkat, PDF tabel, dan HTML portal.
- Velocity: batch bulanan (cron tanggal 10), E1 semesteran, E2 tahunan.
- Veracity: 2.073 baris anomali; persen tersimpan sebagai teks; tidak ada kode posyandu resmi.
- Value: daftar posyandu prioritas dan alat yang perlu diganti.

**Status:** siap.

### A2. Data Sources & Ingestion

**Tunjukkan:**
- Folder `ingestion/`.
- Task `ingest_internal_laporan_posyandu`, `ingest_e1_disdukcapil_agregat_2025s2`, dan `ingest_web` di Airflow Graph (bukti 31).
- Tabel `dq.ingest_manifest`.

**Angka bukti:**
- Sumber internal: Excel 6 sheet.
- Sumber eksternal: E1 PDF Disdukcapil (Tabel 8–12) dan E2 HTML stunting 2024 dan 2025.
- Setiap berkas dicatat di manifest dengan SHA-256, ukuran, dan waktu ambil. Manifest berisi 70 baris.
- Run 10 Des: `ingest_web` membandingkan isi portal dan mencatat `tidak_berubah` (bukti 60, juga bukti 21). Jika portal gagal, ada fallback ke `data/source/eksternal/`.

**Status:** siap, dengan catatan:
- E3 (BPS) dan E4 (jumlah posyandu) **tidak dikerjakan**. Di rancangan, keduanya memang pendukung dengan prioritas rendah.
- Fallback HTML E2 di `data/source/eksternal/` belum diisi pemilik.

### A3. Data Lake Raw–Staging–Curated

**Tunjukkan:**
- Konsol Silo di http://127.0.0.1:9001: bucket `raw` per `sumber/tanggal_ingest/` (bukti 37–39).
- Schema `stg` dan `curated` lewat psql `\dt stg.*`.

**Angka bukti:**
- Raw 18 objek (35,85 MiB), tidak pernah diubah.
- `stg` 5 tabel, 110.154 baris, dengan nilai asli dan `baris_sumber`.
- `curated` 8 tabel, 120.587 baris.
- Baris total Antrop disimpan di staging dengan `is_baris_total` dan tidak diteruskan ke DWH (491 baris = 490 posyandu + 1 total).

**Status:** siap.

### A4. ETL & Orchestration

**Tunjukkan:**
- Airflow http://127.0.0.1:8081: DAG `posyandu_pipeline` (Graph, bukti 31; Grid, bukti 32).
- Jadwal cron `0 2 10 * *` WITA (bukti 36).
- Folder `etl/` dan `dags/`.

**Angka bukti:**
- 16 task. Retry 3× dengan jeda 2 → 4 → 8 menit. `quality_gate` bercabang ke `load_dw` atau `quarantine`.
- Run terjadwal pertama yang berjalan sendiri, 10 Des: sukses dalam 76 detik (bukan run acuan; run acuan tetap `ukur_x1__20261116` 78 detik), 15 task sukses dan 1 skipped (`quarantine`), semuanya pada percobaan pertama (bukti 60).
- Run itu dimulai 17.28 WITA, bukan 02.00, karena pada jam tersebut laptop belum menyala. Dengan `catchup=False`, Airflow menjalankan interval terakhir begitu scheduler hidup.
- Ada juga DAG `posyandu_backup` harian pukul 01.00 WITA.

**Status:** siap.

### A5. Data Quality, Governance & Security

**Tunjukkan:**
- **Kualitas:** tab "Kualitas data" di dashboard, `mart.quality_gate_terakhir`, folder `quality/`, bukti 18–19.
- **Karantina:** bukti 22 dan screenshot 34.
- **Lineage:** jalankan `sql/validasi/05_lineage.sql` (bukti 62).
- **Kredensial:** `.env.example` dan `docker/buat_env.py`.

**Angka bukti:**
- **Quality gate:**
  - Ada Q01–Q09. Q02, Q04, Q05, dan Q06 bersifat kritis.
  - Q04–Q06 berjalan di dalam transaksi load. Jika gagal, terjadi rollback dan DWH tidak berubah.
  - Uji data buruk: Q02 gagal, batch dikarantina, DWH tidak berubah (bukti 22).
  - `dq_log` berisi 1.278 catatan.
- **Lineage:**
  - Setiap baris membawa `batch_id`. Staging menyimpan `manifest_id`, `tahun_sheet`, `baris_sumber`, dan `kolom_sumber_awal`.
  - Bukti 62 menelusuri satu baris fakta Desember 2025 sampai kolom Excel ke-286, objek `raw/internal_laporan_posyandu/2026-12-10/...xlsx`, dan SHA-256 `f21c45b8000f…`. Nilai asli sama dengan nilai di DWH.
- **Privasi:**
  - Nama kader dipseudonimkan dengan HMAC; kuncinya ada di `.env`.
  - Alamat kader tidak dimuat ke mana pun.
  - Usia diubah menjadi kelompok umur.
  - Q06 memastikan tidak ada kolom nama atau alamat di `dw` dan `mart`.
  - Pemindaian berkas repo: 0 nama kader dan 0 rahasia (bukti 59).
  - Screenshot publik memakai `?samarkan=1`.
- **Kredensial:**
  - Semua kata sandi ada di `.env`, yang tidak di-commit. `buat_env.py` membuat nilai acak.
  - Dashboard memakai user `dashboard_ro` yang hanya bisa membaca.
  - Semua port di-bind ke 127.0.0.1.

**Status:** siap.

### A6. DWH / Data Mart

**Tunjukkan:**
- ERD `docs/diagram/erd_galaxy_schema.png`.
- `sql/ddl/03_dw.sql` dan `07_mart.sql`.
- Query `sql/validasi/03_dwh.sql` dan `04_mart.sql` (bukti 20 dan 25).

**Angka bukti:**
- Galaxy schema: 5 fakta dan 7 dimensi, dengan PK, FK, dan surrogate key.
- Grain fakta utama: posyandu × bulan × kelompok sasaran, 106.020 baris.
- `dim_posyandu` memakai SCD tipe 2: 503 versi untuk 490 posyandu (13 pindah puskesmas).
- Mart berisi 11 tabel, termasuk `posyandu_profil` (490 baris) dan `hasil_cluster` (487 baris).
- View `v_rasio_stunting_balita`.

**Status:** siap.

### A7. Machine Learning (baseline/pembanding, feature engineering, alasan model)

**Tunjukkan:**
- Tab "Posyandu prioritas (ML)": empat kartu, dengan kartu Silhouette yang memuat baseline, ditambah kotak info dan bagian "Alasan memilih K = 6" (bukti 42 dan 51).
- `ml/clustering.py`.
- `docs/ringkasan_ml.md`.

**Angka bukti:**
- **Baseline:** pengelompokan aturan manual, Silhouette 0,068.
- **Model terpilih:** K-Means K = 6. Silhouette 0,211 (sekitar 3,1 kali baseline), Davies-Bouldin 1,274, stabilitas antar seed ARI 0,906.
- **Feature engineering:**
  - 6 fitur: cakupan ibu hamil 2025, cakupan bayi balita 2025, log1p persen anomali, rasio alat baik, jumlah kader, persen kader terlatih.
  - Clip 0–100.
  - Kader dipotong di p99 = 10.
  - Imputasi median.
  - StandardScaler.
- **Aturan pemilihan K:**
  - K berada di 3–6.
  - ARI ≥ 0,80.
  - Cluster terkecil ≥ 5%.
  - Silhouette tertinggi; jika selisih < 0,02, dipilih yang DBI-nya terkecil.
- **Alasan memilih K-Means:**
  - Tidak ada label "posyandu bermasalah", jadi tugas ini unsupervised.
  - Centroid mudah dijelaskan sebagai profil cluster.
  - Stabil antar seed.
- **Pembanding:** 45 konfigurasi tersimpan di `mart.ml_evaluasi`, mencakup K 2–8, 3 set fitur, Agglomerative, dan baseline. Yang disajikan hanya K-Means, sesuai hasil konsultasi dosen (K68). Kode dan hasil pembanding tidak dihapus.

**Status:** siap.

**Kalau ditanya** "Silhouette 0,211 kan rendah?": Ya, rendah. Batas antar cluster belum tegas. Karena itu label cluster dipakai sebagai alat bantu menentukan prioritas pembinaan, bukan klasifikasi pasti. Kalimat ini sekarang selalu tampil di dashboard (K75).

### A8. Evaluation & Drift

**Tunjukkan:**
- Metrik di tab ML.
- Bukti 26 (perbandingan) dan 48 (variasi Silhouette).
- Untuk drift: bukti 61 dan tab "Tren cakupan" (bukti 55).

**Angka bukti evaluasi:**
- Silhouette, DBI, inertia/elbow, dan ARI untuk K = 2–8.
- Pada 200 subsampel, K = 6 terpilih 194 kali (bukti 48).
- Karakter tiap cluster dijelaskan lewat z-score centroid.

**Analisis drift** (baru, bukti 61; hanya membaca mart, model tidak dilatih ulang). Cakupan per posyandu dihitung sebagai Σ cakupan ÷ Σ sasaran (filter K38) untuk Jan–Agu, karena 2026 baru lengkap sampai Agustus.

Bayi balita:

| Tahun | Posyandu | Cakupan kota | Median per posyandu | p10 | Posyandu < 50% |
|---|---:|---:|---:|---:|---:|
| 2023 | 395 | 68,1% | 71,0% | 51,6% | 8,4% |
| 2024 | 395 | 74,2% | 74,2% | 57,1% | 2,5% |
| 2025 | 487 | 60,5% | 63,9% | 36,4% | 23,8% |
| 2026 | 482 | 52,1% | 54,8% | 27,2% | 41,1% |

Uji pergeseran distribusi cakupan per posyandu:

| Pasangan | PSI bayi balita | KS D (p) bayi balita | PSI ibu hamil | KS D (p) ibu hamil |
|---|---:|---:|---:|---:|
| 2023 → 2024 | 0,125 | 0,132 (0,002) | 0,016 | 0,060 (0,48) |
| 2024 → 2025 | 0,602 | 0,284 (5×10⁻¹⁶) | 0,333 | 0,214 (4×10⁻⁹) |
| 2025 → 2026 | 0,233 | 0,199 (7×10⁻⁹) | 0,174 | 0,188 (8×10⁻⁸) |
| 2023 → 2026 | 1,206 | 0,375 (1×10⁻²⁷) | 0,933 | 0,357 (8×10⁻²⁴) |

Ambang PSI yang lazim dipakai (konvensi praktik, bukan aturan baku): < 0,1 stabil, 0,1–0,25 sedang, > 0,25 besar.

Cara membaca hasilnya:

1. **Drift terbesar terjadi pada 2024 → 2025** (PSI 0,602). Ini bersamaan dengan bertambahnya 92 posyandu baru (395 → 487). Pada saat yang sama, kelompok usia sekolah, usia produktif, dan lansia, yang pada 2023–2024 hanya terisi 16–27% baris, mulai 2025 terisi lebih dari 90%. Akibatnya baris Terlapor Jan–Agu naik dari 54,1% menjadi 95,6%. Jadi cara pelaporannya ikut berubah, bukan hanya nilainya.
2. **2025 → 2026 masih bergeser** (PSI 0,233 bayi balita, 0,174 ibu hamil; kategori sedang). Ini berlaku juga untuk posyandu yang sama. Dari 480 posyandu ber-cluster yang punya data bayi balita di kedua tahun, median selisihnya −5,7 poin, dan 89 posyandu (18,5%) turun lebih dari 20 poin.
3. **Dampak ke model:** cluster K4 "Pencatatan perlu diverifikasi" turun paling dalam. Median cakupan bayi balitanya turun dari 77,9% menjadi 61,5% (−16,4 poin). K5 turun −7,4 poin, sedangkan cluster lain −1,8 sampai −4,8 poin. Jadi label cluster 2025 mulai tidak mewakili kondisi 2026, terutama untuk K4 dan K5.
4. **Fitur snapshot** (alat Juni 2026, kader 2026) hanya punya satu titik waktu, sehingga drift-nya tidak bisa diukur.
5. **Yang tidak dapat disimpulkan:** apakah penurunan ini nyata di lapangan atau berasal dari perubahan cara pengisian laporan. Bukti 46 dan 53 menunjukkan penurunan tetap ada pada panel 388 posyandu yang sama, dan juga setelah baris anomali dikeluarkan. Penyebab pastinya tetap perlu dicek ke register kunjungan.

**Status:**
- Evaluasi: siap.
- Analisis drift: siap, tetapi dilakukan manual dengan skrip sekali jalan.
- **Monitoring drift otomatis: kurang.** Belum ada task di DAG yang menghitung PSI setiap run dan memberi peringatan.
- **Jawaban ke dosen:** usulan pengembangan berikutnya adalah task `cek_drift` setelah `build_mart`. Task itu menghitung PSI fitur terhadap tahun latih. Jika PSI di atas 0,25, peringatan ditulis ke `dq.dq_log` dan model dilatih ulang dengan data tahun berjalan setelah datanya lengkap.

### A9. Scalability, Performance & Recovery

**Tunjukkan:**
- Bukti 31–33 (uji skala).
- Bukti 28 (backup).
- Bukti 30 (uji pemulihan).
- Folder `backup/`.
- Laporan bagian 4.8, termasuk tabel titik kegagalan tunggal.

**Angka bukti:**
- **Uji skala:** pipeline ×1 78 detik, ×10 409 detik, ×50 3.316 detik (5.301.000 baris fakta, database 4.920 MiB).
- **Backup:**
  - `pg_dump` dua database dan mirror raw zone ke bucket `backup`, setiap hari pukul 01.00 WITA.
  - Retensi 7 harian + 4 mingguan.
  - Saat ini ada 7 dump, dengan total backup lokal 61,01 MiB.
- **Restore:** data terverifikasi dalam 18 detik (RTO). Waktu dari stack kosong sampai restore dan pipeline selesai: 172 detik.

**Status:** siap, dengan catatan:
- **Backup masih berada di laptop yang sama.** Salinan di lokasi lain belum dibuat dan termasuk tugas pemilik.
- PostgreSQL, data lake, dan scheduler masing-masing hanya satu node. Hal ini sudah ditulis di tabel titik kegagalan tunggal.

### A10. Dashboard, Insight & Reproducibility

**Tunjukkan:**
- Dashboard di http://127.0.0.1:8501. Lima tab: ringkasan & insight, tren cakupan, posyandu prioritas (ML), stunting kelurahan, kualitas data.
- Lima kartu insight dengan pola Data → Temuan → Interpretasi → Impact → Rekomendasi.
- README bagian "Menjalankan dari nol".

**Angka bukti:**
- KPI tahun 2025:

| KPI | Nilai |
|---|---|
| Cakupan bayi balita | 58,7% |
| Kelengkapan laporan Desember | 475/487 |
| Posyandu dengan kader < 5 | 31/482 |
| Alat lengkap | 164/490 |
| Rasio stunting | 3,85% |

- Dashboard hanya membaca mart lewat user read-only.
- Reproducibility: lihat B5.

**Status:** siap.

---

## 4. Bagian B

### B1. Performa pipeline

**Tunjukkan:** bukti 31 (run acuan) dan bukti 60 (run terjadwal 10 Des), serta durasi task di Airflow Grid.

**Angka bukti:**
- Run acuan `ukur_x1__20261116`: 78 detik untuk 106.020 baris fakta. Task terlama `train_ml` 23,0 detik dan `staging_pdf` 20,9 detik.
- Run terjadwal 10 Des (bukan run acuan): 76 detik. Task terlama `train_ml` 19,6 detik, `staging_pdf` 15,9 detik, `transform` 10,0 detik, dan `staging_laporan` 9,2 detik.
- Latensi query (×1): Q1 OLAP join 4 dimensi 110,9 ms; Q3 query dashboard 14,7 ms; Q4 KPI siap pakai 3,5 ms.
- Memori puncak (×1): scheduler 784 MiB, PostgreSQL 271 MiB.

Bukti 31 mencetak "total 79 detik" karena pembulatan dari detik pecahan. Dokumen lain memakai 78 detik (K70).

**Status:** siap.

### B2. Scalability

**Tunjukkan:** bukti 31–33 dan tabel skala di laporan 4.8 dan slide 8.

**Angka bukti:**

| Skala | Baris fakta | Durasi pipeline | Ukuran DB | Q1 | Q4 |
|---|---:|---:|---:|---:|---:|
| ×1 | 106.020 | 78 detik | 176 MiB | 110,9 ms | 3,5 ms |
| ×10 | 1.060.200 | 409 detik | 982 MiB | 560,9 ms | 2,9 ms |
| ×50 | 5.301.000 | 3.316 detik | 4.920 MiB | 1.998,8 ms | 2,9 ms |

Q4 tetap sekitar 3 ms di semua skala karena dashboard membaca agregat di mart.

**Catatan jujur:**
- Data ×10 dan ×50 adalah salinan sintetis dari data asli.
- Durasi naik kira-kira linear. Bottleneck ada di transform dan `train_ml` yang berjalan dalam satu proses. Usulan perbaikannya ada di laporan: proses inkremental per tahun/batch, transformasi di database, dan sampling untuk ML.

**Status:** siap.

### B3. Reliability (retry, recovery, idempotency)

**Tunjukkan:**
- Bukti 23 dan screenshot 34: database DWH dimatikan, retry berjalan, lalu callback mencatat kegagalan.
- Bukti 24: rerun setelah pulih berhasil.
- Bukti 22: data buruk masuk karantina.
- Bukti 19 baris E8: idempotensi.
- Bukti 30: restore.
- Bukti 60 bagian 5: retry yang terjadi sungguhan, bukan simulasi.

**Angka bukti:**
- **Retry 3×** dengan backoff 2 → 4 → 8 menit. Callback `on_retry` dan `on_failure` menulis ke `dq.batch_log`.
- **Retry nyata:** pada 11 Des, `backup_database` gagal pada percobaan 1. Log berhenti di tahap Pre Execute tanpa pesan error, sehingga penyebab pastinya belum dipastikan. Percobaan 2, lima menit kemudian, berhasil.
- **Idempotensi:** `load_dw` dijalankan 2× berturut-turut. Jumlah baris, Σ sasaran, dan Σ surrogate key tetap sama (106.020; 6.283.900; 4.900).
- **Uji database mati:** isi fakta setelah pulih sama dengan sebelum uji (md5 sama).
- **Restore:** RTO 18 detik.

**Status:** siap.

### B4. Konsistensi source–DWH–model–dashboard

**Tunjukkan:**
- Bukti 57 (matriks angka di semua dokumen).
- Query `04_mart.sql`.
- Batch di sidebar dashboard.
- Bukti 62 (lineage).

**Angka bukti:**
- 106.020 baris sama di `stg`, `curated`, `dw`, dan `mart`.
- Q04 merekonsiliasi Σ sasaran dan Σ cakupan dari staging ke fakta di dalam transaksi load.
- Model membaca `mart.posyandu_profil` (487 posyandu ber-data 2025) dan menulis ke `mart.hasil_cluster`.
- Dashboard menampilkan `batch_id` yang sama dengan isi mart.
- Angka yang sama muncul di dashboard, laporan, dan slide:

| Angka | Nilai |
|---|---|
| Cakupan bayi balita 2025 | 58,7% |
| Kelengkapan laporan Desember 2025 | 475/487 |
| Baris anomali | 2.073 |
| Silhouette | 0,211 |

**Status:** siap.

### B5. Reproducibility

**Tunjukkan:**
- README "Menjalankan dari nol".
- `data_sampel/` dan `docker/buat_env.py`.
- Bukti 56 dan 58.

**Angka bukti:**
- **Dari folder salinan repo tanpa data asli dan tanpa `.env`:** stack siap dalam 96 detik dengan image yang sudah ada di cache, lalu pipeline sukses dengan data sampel sintetis (bukti 56).
- **Dari volume kosong dengan data asli:** 184 detik, dan hasil query validasinya identik dengan stack utama (bukti 58).
- **Faktor yang menjaga hasil tetap sama:**
  - Versi dikunci: image Silo di-pin ke digest, Airflow 3.3.2, PostgreSQL 16, dan `requirements.txt`.
  - Seed ML 42, dan data diurutkan berdasarkan `posyandu_id`.

**Status:** siap.

### B6. Dashboard UI/UX

**Tunjukkan:**
- Dashboard langsung, atau screenshot 40–44, 50, dan 55.
- **Pengujian black box:** [docs/pengujian_blackbox.md](pengujian_blackbox.md) dan `docs/bukti/blackbox/` (K76).

**Angka/fitur bukti:**
- **Filter:** tahun, kecamatan, puskesmas, cluster, kelompok sasaran.
- **Navigasi:** lima tab.
- **Keterangan:**
  - Tooltip pada kartu KPI.
  - Bulan 2026 yang laporannya belum lengkap ditandai di grafik.
  - Angka di kartu, grafik, dan insight memakai format Indonesia (koma desimal), dan nama bulan berbahasa Indonesia.
- **Kotak info di tab ML** menjelaskan batas keandalan model (K75).
- **Tombol unduh CSV** untuk daftar prioritas.
- **Privasi:** parameter `?samarkan=1` untuk screenshot publik.
- Tampilan sudah dirapikan atas masukan pemilik (K74).
- **Hasil black box:** 27 kasus.
  - Run 12 Des: 25 berhasil, 2 gagal (label angka di ujung batang terpotong pada 3 grafik; tabel Kualitas data memakai 6246 dan 5.9%).
  - Perbaikan 13 Des (K77), lalu uji ulang dengan skrip yang sama: **27 dari 27 berhasil**.
  - Akun `dashboard_ro` juga diuji langsung dengan psql (bukti 64).

**Status:** siap.

---

## 5. Yang masih kurang dan tindakan pemilik

| Hal | Poin | Status | Tindakan |
|---|---|---|---|
| Monitoring drift otomatis | A8 | belum ada | Jelaskan sebagai pengembangan (task `cek_drift`, PSI > 0,25 → peringatan). Analisis manual ada di bukti 61 |
| E3 BPS, E4 jumlah posyandu | A2 | tidak dikerjakan | Jelaskan bahwa keduanya pendukung prioritas rendah di rancangan |
| Salinan backup di lokasi lain | A9 | belum | Pemilik menyalin isi `backup/output/` ke penyimpanan lain (tidak di-commit) |
| Fallback HTML E2 lokal | A2 | kosong | Pemilik menyimpan dua halaman E2 ke `data/source/eksternal/` |
| Tanggal konsultasi K68 | A7 | belum dicatat | Pemilik mengisi di `docs/KEPUTUSAN.md` |
| Dua temuan black box (BB25, BB26) | B6 | selesai 13 Des (K77) | Tidak ada. Uji ulang 27/27 berhasil |
| Scan lembar persetujuan dan konsultasi | - | belum | Pemilik menempel scan resmi di dua halaman pertama laporan (penanda [TEMPEL SCAN ...]) |
| Referensi yang belum diverifikasi | - | belum | Lihat K78: Permendagri 13/2024 dan KMK HK.01.07/MENKES/51/2022 perlu dicek pemilik sebelum dipakai |

## 6. Urutan menunjukkan bukti saat demo (±5 menit)

1. **Airflow** (8081): Graph DAG, run terjadwal 10 Des di Grid, lalu satu run gagal yang di-retry. Poin: A4, B1, B3.
2. **Konsol Silo** (9001): bucket `raw` per tanggal ingest. Poin: A2, A3.
3. **psql:** jalankan `sql/validasi/05_lineage.sql`, lalu `select count(*)` fakta. Poin: A5, A6, B4.
4. **Dashboard** (8501):
   - Ringkasan dan insight: A1, A10.
   - Tren 2023–2026: A8.
   - Tab ML, kartu Silhouette dan kotak info: A7.
   - Kualitas data: A5.
5. **Berkas bukti:** bukti 33 (×50) dan 30 (restore 18 detik). Poin: A9, B2.
