# Status instruksi UAS (4 Des 2026)

Berkas ini dibuat pada pemeriksaan akhir. Status: **Selesai** = ada dan terbukti berjalan; **Sebagian** = ada dengan
batasan yang disebut; **Pemilik** = hanya bisa dikerjakan pemilik. "Bukti NN" = `docs/bukti/NN_*`.

## A. Komponen wajib

| No | Instruksi | Status | Isi | Bukti |
|---|---|---|---|---|
| 1 | 3V/5V dihubungkan ke dataset dan arsitektur | Selesai | Volume diakui kecil (106.020 baris fakta, DWH 179,7 MiB per 13 Des, bukti 65); Variety 3 format; Velocity batch; Veracity 2.073 baris anomali; Value daftar prioritas | Laporan 1.7, slide 2, bukti 57 |
| 2 | Sumber data internal dan eksternal | Selesai | Excel Dinkes (6 sheet), PDF Disdukcapil (E1), tabel web Satu Data (E2). E3 dan E4 (pendukung) tidak dikerjakan | Laporan 2.3, slide 3 |
| 3 | Ingestion → data lake / raw zone | Selesai | Silo (S3), kunci `sumber/tanggal/berkas`, SHA-256, tidak ditimpa, manifest lineage | Bukti 15, 21, 37–39 |
| 4 | Pipeline berjalan: extract → raw → staging → transform → curated → load → DWH/mart | Selesai | 5 + 8 + 12 + 11 tabel; aturan T01–T19 | Bukti 16, 17, 20, 31, 58 |
| 5 | Data quality + quality gate | Selesai | Q01–Q09, 9 dari 9 lulus; data buruk masuk karantina | Bukti 18, 19, 22 |
| 6 | Error handling | Selesai | Retry, callback, outbox, log, karantina, rollback; API gagal, DB mati, data corrupt, transform gagal diuji | Bukti 13, 19, 22–24, 34, 35 |
| 7 | DWH terbentuk dan berisi data | Selesai | Galaxy schema: 5 fakta, 7 dimensi, PK, FK, surrogate key, SCD tipe 2 (503 versi) | Bukti 14, 20; ERD `docs/diagram/` |
| 8 | Disaster recovery | Sebagian | Backup harian, retensi 7 + 4, uji restore 18 detik. Salinan masih di satu laptop | Bukti 28, 30; `backup/README.md` |
| 9 | ML: baseline → improvement → comparison → terpilih | Selesai | Baseline aturan (0,068) → rekayasa fitur → perbandingan nilai K → K-Means K = 6 (Silhouette 0,211; DBI 1,274). Tanpa pembanding algoritma lain di penyajian, sesuai konsultasi dosen (K68). Struktur cluster lemah, diakui | Bukti 26, 45, 48, 51; `docs/ringkasan_ml.md` |
| 10 | Dashboard membaca DWH/mart dan hasil ML | Selesai | Streamlit, 5 tab, 5 filter, akun baca-saja, unduh CSV | Bukti 40–44, 50–52, 54, 55 |
| 11 | Insight 3–5 buah dengan pola lengkap | Selesai | 5 insight; insight 1 dan 5 diganti (K69); penyebab perlu verifikasi Dinkes | Bukti 53, 54; laporan 4.9 |
| 12 | PPT maksimal 10 slide | Selesai | 10 slide dengan catatan pembicara | `docs/laporan/PPT_UAS_BigData_Posyandu.pptx` |
| 13 | Orkestrasi dan penjadwalan | Selesai | `posyandu_pipeline` (16 task, tanggal 10) dan `posyandu_backup` (harian) | Bukti 30–36 |
| 14 | Evaluasi performa dan skalabilitas | Selesai | ×1 78 detik, ×10 409 detik, ×50 3.316 detik; latensi 4 query. Salinan sintetis, bukan data nyata besar | Bukti 31–33 |

## B. Isi repository

| Instruksi | Status | Lokasi |
|---|---|---|
| Ingestion, ETL, preprocessing | Selesai | `ingestion/`, `etl/` |
| Airflow DAG, scheduling, error handling, logging | Selesai | `dags/`, `common/batch.py` |
| Quality validation | Selesai | `quality/` |
| Konfigurasi data lake | Selesai | `ingestion/lake_setup.py`, `docker-compose.yml` |
| SQL fact & dimension, query validasi | Selesai | `sql/ddl/`, `sql/validasi/` |
| ML (feature engineering, evaluasi) | Selesai | `ml/` |
| Source code dashboard | Selesai | `dashboard/` |
| Docker Compose, requirements, README, .env.example | Selesai | README diuji dari nol (bukti 56); `.env.example` memuat semua variabel, tanpa nilai rahasia |
| Dataset tersedia di repository | Selesai | Data asli privat, dikonfirmasi dosen tidak perlu di-commit (K05). Tersedia dataset sampel sintetis `data_sampel/` |

## C. Pemeriksaan akhir (4 Des 2026)

| Pemeriksaan | Hasil |
|---|---|
| Angka laporan, PPT, dashboard, `persiapan_demo.md`, README vs database | Cocok setelah enam perbaikan kecil (`docs/laporan_tahap/tahap_15_pemeriksaan_akhir.md`); matriks di bukti 57 |
| Jalan dari nol dengan data sampel | 15 task sukses, Q01–Q09 lulus, dashboard tanpa error (bukti 56) |
| Jalan dari nol dengan data asli setelah perubahan terakhir | Identik dengan stack utama, 0 baris berbeda (bukti 58) |
| Data sensitif pada berkas yang tidak diabaikan `.gitignore` | Lihat bukti 59 |

## D. Belum selesai: tindakan pemilik

- [ ] Isi tanggal konsultasi dosen di K68 dan di Lembar Konsultasi laporan, lalu minta paraf.
- [ ] Tanda tangan Lembar Persetujuan Maju UAS.
- [ ] Baca ulang laporan `.docx`, lalu simpan sebagai PDF.
- [ ] Periksa `git status` dan `git diff --cached`, commit, push, lalu buka repository dari browser tanpa login.
- [ ] Putuskan riwayat git: versi lama `docs/bukti/42_dashboard_3.png` dan PPT memuat nama posyandu beserta cakupannya.
      Versi baru sudah disamarkan, tetapi commit lama (bila sudah di-push) tetap bisa dibuka.
- [ ] Buat `Link_Repository_GitHub.txt` dan ZIP `Nama_NIM_BIGDATA_JudulProject.zip` (laporan PDF, PPT, berkas tautan).
- [ ] Salin folder `backup/output/` ke lokasi lain di luar laptop (bukan repository publik).
- [ ] Latihan demo: `docker compose up -d`, tunggu enam layanan `healthy`, lalu ikuti `docs/persiapan_demo.md`.
