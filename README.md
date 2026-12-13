# Data Warehouse & Analitik Kunjungan Posyandu — Kota Banjarmasin

Nama : Muhammad Dzul Fathi Ahyan
NIM : 2410817210011

Proyek UAS Kecerdasan Bisnis (bidang Big Data). Membangun pipeline data dari laporan
kunjungan posyandu dan data terbuka kependudukan/stunting menjadi data lake, data
warehouse (galaxy schema), data mart, model clustering, dan dashboard.

> **Status (4 Des 2026):** pipeline, data warehouse, data mart, machine learning, dashboard, backup, laporan, dan PPT
> selesai. DWH berisi 106.020 baris fakta kunjungan (2023–2026); data mart 11 tabel; clustering K-Means K = 6 atas 487
> posyandu; DAG `posyandu_pipeline` (16 task, tanggal 10 setiap bulan) dan `posyandu_backup` (harian).
> Run acuan `ukur_x1__20261116`: 78 detik (bukti 31). Ukuran per 13 Des 2026 (bukti 65): raw zone 18 objek 35,85 MiB,
> database DWH 179,7 MiB (stg + curated 87,4 MiB; dw + mart 82,3 MiB).
> Checklist instruksi UAS: [docs/status_uas.md](docs/status_uas.md). Rincian per tahap: [docs/laporan_tahap/](docs/laporan_tahap/).
>
> Dataset asli privat dan tidak ada di repository. Pipeline bisa langsung dijalankan dengan **dataset sampel sintetis**
> di [data_sampel/](data_sampel/README.md).

## Arsitektur

```
Sumber (Excel, PDF, web)
   │  ingestion (Python)
   ▼
Data lake / raw zone ── Silo (object storage kompatibel S3, fork MinIO oleh Pigsty)
   │
   ▼
PostgreSQL 16: stg → curated → dw (galaxy schema) → mart      dq: batch_log, dq_log, quarantine
   │                                    ▲
   │        orkestrasi: Apache Airflow 3.3.2 (LocalExecutor)
   ▼
ML (scikit-learn) → mart  ──►  Dashboard Streamlit (user read-only)
```

| Layanan | Image (di-pin ke digest) | Alamat |
|---|---|---|
| PostgreSQL | `postgres:16.13` | `127.0.0.1:5432` |
| Data lake — S3 API | `pgsty/silo:RELEASE.2026-11-12T00-00-00Z` | `http://127.0.0.1:9000` |
| Data lake — konsol web | (image yang sama) | `http://127.0.0.1:9001` |
| Airflow (UI & API) | `apache/airflow:3.3.2-python3.12` + `docker/airflow/Dockerfile` | `http://127.0.0.1:8081` |
| Dashboard | `python:3.12-slim` + `dashboard/Dockerfile` (Streamlit) | `http://127.0.0.1:8501` |

Semua port hanya di-bind ke `127.0.0.1` (tidak terbuka ke jaringan).

### Catatan pemilihan versi

- **Silo, bukan image MinIO resmi:** image community MinIO tidak lagi tersedia
  (per 15 Nov 2026 `minio/minio` di Docker Hub menolak akses). Silo adalah fork MinIO
  yang dipelihara Pigsty (AGPL-3.0, <https://github.com/pgsty/silo>) dan kompatibel
  dengan API S3. Bucket dibuat dengan boto3 (`ingestion/lake_setup.py`).
- **Airflow 3.3.2:** cabang 3.3 sudah berakhir dukungannya pada 7 Nov 2026
  (endoflife.date). Tetap dipakai karena patch matang, sistem hanya berjalan lokal
  untuk demo, dan 3.4.0 masih terlalu baru. Upgrade ke 3.4.x adalah pengembangan lanjutan.
- **Python 3.12** di semua container (didukung Airflow 3.3.2 dan semua pustaka).
- **Streamlit** dipakai untuk dashboard agar source code dashboard ada di repository.

## Struktur repository

```
├── docker-compose.yml      # semua layanan
├── .env.example            # contoh konfigurasi (salin ke .env)
├── requirements.txt        # pustaka pipeline (dipasang di image Airflow)
├── docker/                 # Dockerfile Airflow & Playwright, compose stack uji, pembuat .env
├── common/                 # modul bersama: koneksi DB & data lake, batch_log/dq_log, pseudonim
├── ingestion/              # extract & unggah ke data lake
├── etl/                    # staging, transform, load
├── quality/                # quality gate Q01–Q09
├── dags/                   # DAG Airflow
├── sql/                    # init database, schema DWH, query validasi
├── ml/                     # feature engineering, training, evaluasi
├── dashboard/              # aplikasi Streamlit
├── backup/                 # backup & restore
├── tests/                  # uji error handling, uji E2E bersih, uji pemulihan, ukur performa
├── data/                   # data asli, TIDAK di-commit (lihat data/README.md)
├── data_sampel/            # dataset sampel SINTETIS (format sama, isi karangan)
└── docs/                   # keputusan, laporan per tahap, bukti eksekusi
```

## Menjalankan dari nol

Prasyarat: Docker Desktop (atau Docker Engine + Compose v2) dengan memori minimal ±6 GB untuk Docker, koneksi internet
untuk build pertama, dan port 5432, 8081, 8501, 9000, 9001 yang tidak dipakai. Python tidak perlu dipasang di laptop.

### 1. Ambil kode

```bash
git clone https://github.com/ZulFath1/BI-DW.git
cd BI-DW
```

### 2. Pilih data dan buat `.env`

**A. Data sampel sintetis** (tanpa data asli; cocok untuk penilai):

```bash
docker run --rm -v "${PWD}:/w" -w /w python:3.12-slim python docker/buat_env.py --sampel
```

**B. Data asli** (hanya pemilik data): letakkan berkas sesuai [data/README.md](data/README.md), lalu

```bash
docker run --rm -v "${PWD}:/w" -w /w python:3.12-slim python docker/buat_env.py
```

Perintah itu menyalin `.env.example` menjadi `.env` dan mengisi semua kata sandi dan kunci dengan nilai acak. `.env` yang
sudah ada tidak ditimpa. Di Git Bash Windows, awali perintah dengan `MSYS_NO_PATHCONV=1`. Cara manual: salin
`.env.example` ke `.env`, lalu isi nilai yang kosong menurut petunjuk di dalamnya.

### 3. Nyalakan layanan

```bash
docker compose up -d --build
docker compose ps -a
```

Tunggu sampai enam layanan berstatus `healthy`. `airflow-init` dan `datalake-init` adalah layanan sekali jalan dan berakhir
dengan `Exited (0)`.

### 4. Jalankan pipeline

```bash
docker compose exec airflow-scheduler airflow dags unpause posyandu_pipeline
```

Setelah diaktifkan, scheduler langsung membuat satu run untuk jadwal terakhir; tidak perlu trigger manual. Run selesai
dalam ±1–2 menit: 15 task sukses dan `quarantine` dilewati.

### 5. Buka hasilnya

| Halaman | Alamat | Login (lihat `.env`) |
|---|---|---|
| Dashboard | <http://127.0.0.1:8501> | tanpa login |
| Airflow | <http://127.0.0.1:8081> | `AIRFLOW_ADMIN_USER` / `AIRFLOW_ADMIN_PASSWORD` |
| Konsol data lake | <http://127.0.0.1:9001> | `LAKE_ROOT_USER` / `LAKE_ROOT_PASSWORD` |

Dengan data sampel, dashboard menampilkan peringatan "DATA SINTETIS (CONTOH)". Angkanya berbeda dari laporan dan PPT.
Langkah 2–5 dengan data sampel sudah diuji dari lingkungan kosong (`docs/bukti/56_uji_dari_nol_data_sampel.txt`).

Mematikan layanan (data tetap tersimpan di volume): `docker compose down`.

**Jangan mencampur data sampel dan data asli dalam satu stack.** Untuk berpindah, pakai nama project lain
(`docker compose -p posyandu_sampel ...`, setelah stack pertama dihentikan) atau hapus volumenya dengan
`docker compose down -v`. Perintah terakhir **menghapus permanen** database dan data lake stack itu.

### Menjalankan pipeline

Cara utama: DAG Airflow **`posyandu_pipeline`** (UI <http://127.0.0.1:8081>). DAG berjalan otomatis
tanggal 10 setiap bulan pukul 02.00 WITA; untuk menjalankan ulang kapan saja:

```bash
docker compose exec airflow-scheduler airflow dags trigger posyandu_pipeline
```

Alur DAG: `init_schema → ingest_excel/ingest_pdf/ingest_web → load_staging (5 task) → transform →
quality_gate → load_dw → build_mart → train_ml → refresh_dashboard` (atau `quarantine` bila pemeriksaan
kritis gagal). Lihat [dags/README.md](dags/README.md).

Uji kegagalan di DAG run nyata (bukti di `docs/bukti/22–24_*.txt`):

```bash
# data buruk: salinan uji (bukan data asli) -> quality gate -> karantina, DWH tidak berubah
docker compose exec airflow-scheduler python -m tests.buat_data_uji
docker compose exec airflow-scheduler airflow dags trigger posyandu_pipeline --conf '{"skenario_uji": "data_buruk"}'
# status task satu run (state, percobaan ke-)
docker compose exec airflow-scheduler python -m tests.status_run <run_id>
```

Cara alternatif (pengembangan/uji), fungsi yang sama lewat CLI:

```bash
docker compose exec airflow-scheduler python -m etl.cli semua          # schema → ... → refresh_dashboard
# validasi hasil staging, DWH, dan mart (dibandingkan dengan angka acuan)
docker compose exec -T postgres sh -c 'psql -U "$ETL_USER" -d "$DW_DB"' < sql/validasi/01_staging.sql
docker compose exec -T postgres sh -c 'psql -U "$ETL_USER" -d "$DW_DB"' < sql/validasi/03_dwh.sql
docker compose exec -T postgres sh -c 'psql -U "$ETL_USER" -d "$DW_DB"' < sql/validasi/04_mart.sql
# uji error handling: DB terputus, web gagal, data korup, struktur berubah (E1–E5)
docker compose exec airflow-scheduler python -m tests.uji_error_handling
# uji quality gate: rollback Q06, quarantine Q02, idempotensi load (E6–E8)
docker compose exec airflow-scheduler python -m tests.uji_quality_gate
```

Status setiap task tercatat di `dq.batch_log`; temuan kualitas di `dq.dq_log`; berkas/data yang
ditolak di `dq.quarantine`; lineage berkas mentah di `dq.ingest_manifest`; hasil Q01–Q09 di
`dq.quality_result`. Callback Airflow (retry/gagal) tercatat di `dq.batch_log` dengan tahap `orkestrasi`;
bila database DWH sedang tidak tersedia, catatan ditunda di outbox dan dikirim run berikutnya.

### Data mart, machine learning, dashboard

- **Data mart** (schema `mart`, dibangun `etl/build_mart.py`): KPI cakupan per kecamatan × bulan × kelompok,
  kelengkapan laporan, profil per posyandu (fitur ML), KPI kelurahan (stunting), ringkasan kualitas, hasil
  quality gate terakhir. KPI cakupan = Σ cakupan ÷ Σ sasaran, baris Terlapor, bukan A1, sasaran > 0 (K38).
- **ML** (`ml/clustering.py`, lihat [ml/README.md](ml/README.md)): K-Means K = 6 dengan 6 fitur internal (K68);
  pengujian pendukung pemilihan K tersimpan di `mart.ml_evaluasi`. Hasil di `mart.hasil_cluster`,
  `mart.cluster_profil`.
- **Dashboard** (`dashboard/app.py`, <http://127.0.0.1:8501>): lima tab — ringkasan & insight, tren cakupan,
  posyandu prioritas (hasil ML), stunting kelurahan, kualitas data — dengan filter tahun, kecamatan,
  puskesmas, cluster, kelompok. Insight berpola Data → Temuan → Interpretasi → Impact → Rekomendasi,
  dihitung ulang sesuai filter (insight 1 dan 5 memakai periode tetap). Parameter `?samarkan=1` mengganti nama
  posyandu dengan nomor, dipakai untuk screenshot publik. Hanya membaca `mart`, dengan user read-only.
- **Laporan evaluasi ML:** `docker compose exec airflow-scheduler python -m ml.laporan`.

### Backup, pemulihan, uji end-to-end

```bash
docker compose exec airflow-scheduler airflow dags trigger posyandu_backup   # juga terjadwal 01.00 WITA
bash tests/uji_e2e_bersih.sh     # stack terpisah dari volume kosong -> run terjadwal -> validasi identik
bash tests/uji_pemulihan.sh      # stack kosong tanpa berkas sumber -> restore -> pipeline dari raw zone
docker compose exec airflow-scheduler python -m tests.ukur_performa          # durasi task & ukuran layer
```

Rincian kebijakan backup & langkah pemulihan: [backup/README.md](backup/README.md).

### Screenshot bukti

Screenshot diambil di container Playwright (tidak ada instalasi global):

```bash
docker compose --profile bukti run --rm screenshot airflow     # juga: lake, dashboard
```

### Database

`sql/init/00_init.sh` dijalankan otomatis **hanya saat volume PostgreSQL pertama kali dibuat**:

| Database | Pemilik | Isi |
|---|---|---|
| `posyandu_dw` | `etl_user` | schema `stg`, `curated`, `dq`, `dw`, `mart` |
| `airflow` | `airflow_user` | metadata Airflow |

`dashboard_ro` hanya boleh `SELECT` pada schema `dw` dan `mart`, dan setiap
transaksinya read-only.

## Privasi data

Dataset asli (termasuk data pribadi kader) tidak pernah di-commit; yang ada di repository hanya dataset sampel sintetis. Nama kader
dipseudonimkan dengan kunci di `.env`, alamat kader tidak dimuat, dan screenshot
bukti di `docs/bukti/` tidak memuat data pribadi maupun nama posyandu.

Berkas turunan dataset juga diperlakukan sebagai **data privat** dan tidak di-commit:
`etl/pemetaan_posyandu_manual.csv` (pemetaan manual nama posyandu Antrop/Kader, berisi nama posyandu
persis seperti di dataset) dan salinan uji di `data/uji/`. Pipeline tetap berjalan tanpa berkas pemetaan
(hasilnya sedikit berbeda: fakta alat 4.890, bukan 4.900). Rinciannya di [data/README.md](data/README.md).
