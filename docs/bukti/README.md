# Bukti eksekusi

Semua berkas di folder ini sudah diperiksa: tidak memuat nama/alamat kader, `kader_kode`, isi `.env`,
kata sandi, atau token. Data yang tampil hanya agregat dan nama wilayah/fasilitas dari data terbuka.

| Berkas | Tahap | Yang dibuktikan | Untuk laporan/slide |
|---|---|---|---|
| `01_versi_tools.png`, `01_compose_ps.txt`, `01_docker_stats.txt`, `01_cek_schema_role.txt` | 1 Infrastruktur | Versi tools, layanan healthy, pemakaian sumber daya, schema & role | Arsitektur |
| `02_docker_desktop_wsl2.png`, `03_docker_resources.png`, `04_wsl_status.png`, `05_ruang_disk.png` | 1 Infrastruktur | Lingkungan Docker/WSL 2 dan ruang disk | Arsitektur, scalability |
| `excel_daftar_sheet.png`, `09_pdf_tabel8_12.png` | Sumber data | Struktur sheet Excel; tabel PDF E1 | Dataset |
| `10_run_pipeline_minggu1.txt` | 2–3 Ingestion & staging | Run CLI ingestion → staging, batch_log | Pipeline |
| `11_validasi_staging.txt` | 3 Staging | Validasi V01–V11 (jumlah baris, rekonsiliasi, privasi) | Pipeline, data quality |
| `12_uji_view_rasio.txt` | 4 Schema DWH | Uji view rasio stunting (ROLLBACK) | DWH |
| `13_uji_error_handling.txt` | 2–3 | Uji E1–E5 (DB terputus, web gagal, fallback, korup, struktur) | Error handling |
| `14_schema_dw.txt` | 4 Schema DWH | Tabel, PK/FK, grain | DWH |
| `15_isi_raw_zone.txt` | 2 Data lake | Daftar objek raw zone (nama & ukuran, tanpa isi) | Data lake |
| `16_run_dag_minggu2.txt` | 7 Orkestrasi | DAG run terjadwal & manual sukses; status per task; batch_log | Pipeline & orkestrasi |
| `17_transform_ringkasan.txt` | 5 Transform | Ringkasan dq_log T02–T18, K16 | Pipeline, data quality |
| `18_quality_gate.txt` | 6 Quality gate | Hasil Q01–Q09 | Data quality |
| `19_uji_quality_gate.txt` | 6 Quality gate | Uji E6 rollback, E7 quarantine, E8 idempotensi; uji ulang E1–E5 | Error handling |
| `20_validasi_dwh.txt` | 6 Load DWH | DWH vs angka acuan (D01–D13) | DWH, evaluasi |
| `21_ingest_web_tidak_berubah.txt` | 2 Ingestion | Status `tidak_berubah` dari checksum isi tabel | Data lake, velocity |

| `22_uji_dag_data_buruk_karantina.txt` | 8 Uji kegagalan (b) | DAG run nyata dengan salinan uji buruk: Q02 kritis gagal → `quarantine`, DWH tidak berubah (md5 sama) | Error handling, data quality |
| `23_uji_dag_db_mati_retry_callback.txt` | 8 Uji kegagalan (a) | DB DWH tidak menerima koneksi → retry kode (5×) + retry Airflow (4 percobaan) → gagal; callback retry/gagal ke outbox lalu `dq.batch_log` | Error handling |
| `24_uji_dag_pulih_rerun_sukses.txt` | 8 Uji kegagalan (c) | Rerun setelah DB pulih: 16 task sukses, outbox terkirim | Error handling, DR |
| `25_validasi_mart.txt` | 9 Data mart & ML | Mart vs angka acuan (M01–M09), evaluasi model. Metrik & nama cluster di berkas ini dari run tahap 9 (sebelum K51/K58: Silhouette 0,208); angka ML final ada di `26_ml_perbandingan.txt` | DWH/mart, ML, evaluasi |
| `26_ml_perbandingan.txt` | 10 ML | 45 model (baseline, K-Means & Agglomerative K2–8, 3 set fitur); terpilih vs terbaik tanpa syarat ukuran; profil & rekomendasi 6 cluster; uji K = 4/5 (`python -m ml.laporan`) | ML, evaluasi |
| `27_performa_skalabilitas.txt` | 10 Performa | Durasi tiap task run sukses terakhir; ukuran data per layer (raw, stg, curated, dq, dw, mart, metadata, backup) | Evaluasi & scalability |
| `28_backup.txt` | 10 Backup | DAG `posyandu_backup`: dump + manifest, mirror inkremental, retensi; 2 percobaan gagal + callback retry tercatat | Disaster recovery |
| `29_uji_e2e_bersih.txt` | 10 Uji E2E | Stack baru volume kosong → run terjadwal 16 task sukses, Q01–Q09 lulus, validasi identik dengan stack utama, dashboard OK (`tests/uji_e2e_bersih.sh`) | Pipeline, evaluasi |
| `30_uji_pemulihan.txt` | 10 Uji DR | Stack kosong tanpa berkas sumber → restore + verifikasi (RTO 18 detik) → pipeline ulang dari raw zone, hasil identik (`tests/uji_pemulihan.sh`) | Disaster recovery |
| `31_uji_skala_x1.txt` | 11 Skalabilitas | Data asli ×1, run `ukur_x1__20261116` di stack utama: 78 detik, durasi task, ukuran per layer, memori, latensi query. Dirapikan 22 Nov 2026: keluaran ×10 yang sempat terselip (baris 94–191) dipindah ke `arsip_skala/32_uji_skala_x10_run2_lengkap.txt` | Evaluasi & scalability |
| `32_uji_skala_x10.txt` | 11 Skalabilitas | Data sintetis ×10, run ke-3 (16 Nov 22:39 WITA): 409 detik, Q01–Q09 lulus, lengkap dengan latensi. **Angka ×10 resmi.** `32_uji_skala_x10_v1.txt` = **RUN GAGAL** (generator v1, K60), ditandai di baris pertama | Evaluasi & scalability |
| `33_uji_skala_x50.txt` | 11 Skalabilitas | Data sintetis ×50, run ke-1 (sukses): 5.301.000 baris fakta, 3.316 detik, Q01–Q09 lulus, DWH 4,9 GB, memori puncak scheduler 5,6 GiB. Bagian latensi ditambahkan 22 Nov 2026, diukur pada DWH ×50 run ke-2 (diberi catatan di berkas). Isi lama berkas ini (run ke-2 yang **GAGAL**) dipindah ke arsip | Evaluasi & scalability |
| `arsip_skala/` | 11 Skalabilitas | Run uji skala lain, tidak dipakai di laporan: `32_..._run1` (×10 sukses, 450 detik, tanpa latensi), `32_..._run2_lengkap` dan `32_..._run2_tanpa_ukur` (×10 run ke-2 yang sama, sukses; versi tanpa ukur ditandai TIDAK LENGKAP), `33_..._run1` (sumber ×50), `33_..._run2_GAGAL` (×50 terputus karena Docker mati; status task dan latensi dibaca 22 Nov 2026 sebelum stack dihapus) | Arsip |
| `../diagram/arsitektur.png`, `../diagram/erd_galaxy_schema.png` | 11 Dokumen | Diagram arsitektur end-to-end dan ERD galaxy schema | Laporan, PPT |
| `30_airflow_daftar_dag.png`, `33_airflow_daftar_run.png` | 7–8 Orkestrasi | DAG aktif, daftar run sukses/gagal | Pipeline & orkestrasi |
| `31_airflow_graph.png`, `32_airflow_grid_run_sukses.png` | 7–9 Orkestrasi | Graph 16 task; grid run sukses | Pipeline & orkestrasi |
| `34_airflow_run_gagal_db_retry.png`, `35_airflow_retry_init_schema.png` | 8 Uji (a) | Run gagal, `init_schema` 4 percobaan (Task Tries 1–4) | Error handling |
| `34_airflow_run_gagal_karantina.png` | 8 Uji (b) | Cabang `quarantine` gagal, `load_dw` dilewati | Error handling |
| `36_airflow_detail_dag_jadwal.png` | 7 Orkestrasi | Jadwal `0 2 10 * *`, next run 2026-12-09 18:00 UTC = 10 Des 02.00 WITA, catchup false | Pipeline & orkestrasi |
| `37_lake_daftar_bucket.png`, `38_lake_raw_zone.png`, `39_lake_raw_laporan.png` | 2 Data lake (diambil ulang 14 Des 2026) | Bucket raw & backup (versioning aktif), folder per sumber/tanggal, awalan `uji/`; raw 19 objek 38,0 MiB termasuk 1 objek uji, folder tanggal 2026-12-10 | Data lake |
| `40–44_dashboard_*.png` | 9 Dashboard | Lima tab dashboard tahun 2025 (KPI & insight, tren, ML, stunting, kualitas). Diambil ulang 10 Des 2026 setelah tampilan dirapikan (K74); sebelumnya 22 Nov 2026 setelah K66 (label periode "Jan–Des 2025", garis ambang kelengkapan 80%). Diperiksa: tanpa data pribadi kader; tab ML memuat nama posyandu, bukan nama kader | Dashboard, insight |
| `51_dashboard_alasan_k.png` | 9 Dashboard (4 Des 2026) | Panel "Alasan memilih K = 6" di tab ML: Silhouette, Davies-Bouldin, stabilitas, tindakan tiap cluster; hanya K-Means (K68). Diperiksa: tanpa data pribadi | ML, dashboard |
| `52_uji_dashboard_kmeans.txt` | 9 Dashboard (4 Des 2026) | AppTest tahun 2023–2026 tanpa exception; Agglomerative tidak tampil; `mart.ml_evaluasi` tetap 45 baris; jumlah baris per tahun | ML, dataset |
| `53_tren_cakupan_2023_2026.txt` | Insight (4 Des 2026) | Cakupan bayi balita 2023–2026: Jan–Agu, setahun penuh, posyandu < 50%, 388 posyandu yang sama, per kecamatan, posyandu baru per cluster, ketahanan tanpa baris anomali. **Acuan insight 1 dan 5**; melengkapi bukti 46 yang sebagian tabelnya mulai dari 2024 | Insight |
| `54_uji_dashboard_insight.txt` | Dashboard (4 Des 2026) | AppTest setelah insight diganti: 4 tahun dan 5 kombinasi filter tanpa exception, teks kelima insight | Dashboard |
| `55_dashboard_tren_antartahun.png` | Dashboard (4 Des 2026) | Grafik cakupan antartahun di tab Tren (semua posyandu dan 388 posyandu yang sama). Diperiksa: tanpa data pribadi | Insight, dashboard |
| `56_uji_dari_nol_data_sampel.txt` | Pemeriksaan akhir (4 Des 2026) | Salinan berkas repository + data sampel sintetis dijalankan dari nol: 15 task sukses, Q01–Q09 lulus, 6 cluster, dashboard tanpa error | Repository, reprodusibilitas |
| `57_angka_acuan_final.txt` | Pemeriksaan akhir | Angka acuan dari database dan matriks kemunculannya di laporan, PPT, dashboard, persiapan demo, README | Semua |
| `58_uji_e2e_akhir.txt` | Pemeriksaan akhir | Uji end-to-end data asli dari volume kosong setelah perubahan terakhir; identik dengan stack utama | Reprodusibilitas |
| `59_pindai_data_sensitif.txt` | Pemeriksaan akhir | Pemindaian berkas yang tidak diabaikan `.gitignore`: nama/alamat kader, rahasia `.env`, pola data pribadi (hanya jumlah) | Privasi |
| `60_ukuran_layer_dan_run_terjadwal.txt` | Lembar persetujuan (12 Des) | Jumlah baris dan ukuran tiap layer per tabel (raw, stg, curated, dq, dw, mart, backup); run terjadwal pertama `posyandu_pipeline` 10 Des (76 detik, 15 sukses + 1 skipped, hasil identik run acuan); retry nyata DAG backup 11 Des | Jumlah/ukuran data, A4, B1, B3 |
| `61_analisis_drift_2023_2026.txt` | Lembar persetujuan (12 Des) | Drift distribusi cakupan per posyandu 2023–2026 (kuantil, PSI, uji KS), karakteristik input per tahun, dampak ke fitur model 2025→2026 per cluster | A8 |
| `62_lineage_satu_baris.txt` | Lembar persetujuan (12 Des) | Penelusuran satu baris fakta DWH ke baris/kolom Excel di staging, manifest, objek raw zone, dan SHA-256 (`sql/validasi/05_lineage.sql`) | A5 |
| `63_psql_tabel_dwh.txt` / `.png` | Pelengkap laporan (13 Des) | Keluaran psql `sql/validasi/06_daftar_tabel_dw.sql` sebagai `etl_user`: 12 tabel schema dw (5 fakta, 7 dimensi) dan jumlah barisnya, total 115.871. PNG = teks yang sama dirender bergaya terminal oleh `tests/render_psql_png.py` (tanpa ketik ulang) | Lampiran 7 |
| `64_psql_uji_dashboard_ro.txt` / `.png` | Pelengkap laporan (13 Des) | Keluaran psql `sql/validasi/07_uji_dashboard_ro.sql` sebagai `dashboard_ro`: 3 SELECT berhasil; INSERT/UPDATE/DELETE/CREATE ditolak (read-only transaction); setelah `SET default_transaction_read_only = off`, UPDATE ditolak (permission denied). Semua perintah tulis memakai `WHERE false`. Tanpa kata sandi (koneksi socket lokal di container) | Lampiran 6 |
| `65_ukuran_ulang_13des.txt` | Pelengkap laporan (13 Des) | Ukur ulang (baca saja) ukuran raw zone per sumber dan database DWH per schema; angka byte eksak; penjelasan selisih dengan angka lama (17 objek/26,95, 176). Satuan MiB | Laporan 1.7, 2.x tabel perubahan, 3.4, 4.2; slide 2 dan 6; README |
| `66_psql_quarantine.txt/.png` | Lampiran (13 Des) | Isi `dq.quarantine` (kolom `data` tidak ditampilkan karena memuat posyandu_id dari nama posyandu); `sql/validasi/lampiran/66_quarantine.sql` | Lampiran 6 |
| `67_psql_quality_gate.txt/.png` | Lampiran (13 Des) | Hasil Q01–Q09 batch DWH saat ini | Lampiran 6 |
| `68_psql_contoh_anomali.txt/.png` | Lampiran (13 Des) | Dua baris per nilai bitmask `flag_anomali` 2025; posyandu sebagai surrogate key tanpa nama | Lampiran 6 |
| `69_psql_tabel_per_schema.txt/.png` | Lampiran (13 Des) | Jumlah tabel, baris, ukuran per schema | Lampiran 7 |
| `70_psql_query_join.txt/.png` | Lampiran (13 Des) | Query OLAP fakta + 5 dimensi beserta hasil (cakupan bayi balita 2025 per kecamatan, kota 58,7%) | Lampiran 7 |
| `71_psql_ml_evaluasi.txt/.png` | Lampiran (13 Des) | Ringkasan K-Means K=2–8 dari `mart.ml_evaluasi` | Lampiran 8 |
| `72_lake_versioning_objek.txt/.png` | Lampiran (13 Des) | Versioning bucket raw (Enabled) dan objek per sumber; `tests/bukti_lampiran_lake.py 72` | Lampiran 4 |
| `73_lake_metadata_checksum.txt/.png` | Lampiran (13 Des) | `head_object` Excel di raw zone: metadata sha256, sumber, waktu ambil (tanpa kredensial) | Lampiran 4 |
| `74_backup_folder_bucket.txt/.png` | Lampiran (13 Des) | Isi `backup/output` dan bucket `backup` | Lampiran 5 |
| `75_log_restore.txt/.png` | Lampiran (13 Des) | Potongan bukti 30 bagian 1–2 (restore, verifikasi, RTO 18 detik), isi tidak diubah | Lampiran 5 |
| `76_airflow_log_quality_gate.png` | Lampiran (13 Des) | Log task quality_gate run terjadwal 10 Des (screenshot `url`) | Lampiran 5 |
| `77_airflow_backup_retry.png` | Lampiran (13 Des) | DAG `posyandu_backup` 11 Des: `backup_database` sukses pada percobaan ke-2 | Lampiran 5 |
| `78_excel_header_sampel.png` | Lampiran (13 Des) | Header 3 tingkat sheet 2025 dari DATASET SAMPEL SINTETIS (`tests/bukti_excel_html.py`), bukan data asli | Lampiran 3 |
| `79_web_stunting_2025.png` | Lampiran (13 Des) | Portal Satu Data E2 2025 (data publik), dipotong hanya panel tabel; panel metadata yang memuat nama pejabat tidak dipotret | Lampiran 3 |
| `80_grafik_skala_durasi.png`, `81_grafik_skala_memori.png` | Lampiran (13 Des) | Grafik dari angka bukti 31–33 (`docs/laporan/generator/grafik_skala.js`) | Lampiran 10 |
| `82`–`86_dashboard_penuh_tab1..5.png` | Lampiran (13 Des) | Setiap tab dashboard satu halaman penuh, `?samarkan=1` (`ambil_screenshot.py dashboard_penuh`) | Lampiran 9 |
| `87_profil_cluster_heatmap.png` | Lampiran (13 Des) | Potongan 84: jumlah posyandu dan heatmap profil cluster | Lampiran 8 |
| `88_bb25_sesudah_laporan_janggal.png` | Lampiran (13 Des) | Potongan 86: grafik laporan janggal setelah perbaikan BB25 (label 523 utuh) | Lampiran 11 |
| `89_psql_isi_mart.txt` / `.png` | Laporan akhir (14 Des) | 11 tabel mart dan jumlah barisnya, total 108.687 (`sql/validasi/lampiran/89_isi_mart.sql`, baca saja) | Tabel 3.4, Gambar L.25 |
| `50_dashboard_2026_tren.png` | 9 Dashboard (22 Nov 2026) | Tab Tren tahun 2026: periode "Jan–Sep 2026", September diarsir "belum lengkap (39%)", Okt–Des tidak digambar. Diperiksa: tanpa data pribadi | Dashboard |
| `45_ml01_k456_kelayakan_prediksi.txt` | 10 ML (22 Nov 2026) | Log ML01 run final (imputasi, batas p99 kader, ARI vs baseline); Silhouette 4 desimal K-Means v2 K = 2–8; cek kelayakan usulan model prediksi (baris, kelas positif, baseline persistensi, kelengkapan 2026). Query SELECT saja, tanpa melatih ulang | ML, evaluasi, konsultasi |
| `46_penelusuran_cakupan_2026.txt` | ML/insight (22 Nov 2026) | Penurunan cakupan bayi balita 2024–2026: per bulan, Jan–Agu antartahun, posyandu lama vs baru, panel tetap, per kecamatan, % Dilayani sumber vs hitung ulang, posyandu baru per cluster, kelengkapan 2026 | Insight, konsultasi |
| `47_cek_ukur_x1_tanpa_sintetis.txt` | Uji skala (22 Nov 2026) | Run `ukur_x1` = run biasa data asli di stack utama; tidak ada data sintetis di 41 tabel skema utama; label cluster mart = run final (0 dari 487 berbeda, dibandingkan dengan dump backup tanpa restore) | Evaluasi, integritas data |
| `48_variasi_silhouette_k456.txt` | ML (22 Nov 2026) | Variasi Silhouette K-Means K = 4/5/6 antar 20 seed dan 200 subsampel; pembanding ambang seri 0,02 (tanpa melatih ulang model produksi) | ML, evaluasi |
| `49_uji_dashboard_periode.txt` | Dashboard (22 Nov 2026) | Uji AppTest dashboard tahun 2023/2025/2026: periode KPI, tanda data belum lengkap, kartu bulan lengkap terakhir | Dashboard |

Screenshot diambil oleh `ambil_screenshot.py` di container Playwright (`docker compose --profile bukti run
--rm screenshot airflow|lake|dashboard`) dan sudah diperiksa satu per satu (16 Nov 2026): hanya memuat nama
task/run/bucket/folder, angka agregat, serta nama posyandu & kelurahan (nama fasilitas, bukan data pribadi).
Tidak ada nama/alamat kader, kata sandi, token, atau isi `.env`. Waktu di UI Airflow ditampilkan dalam UTC.

## Pengujian black box dashboard (12 Des 2026, K76; diuji ulang 13 Des 2026 setelah perbaikan, K77)

Folder `blackbox/`, dibuat ulang oleh `bash tests/uji_blackbox.sh`. Rincian kasus ada di `docs/pengujian_blackbox.md`.

| Berkas | Isi | Untuk |
|---|---|---|
| `blackbox/00_oracle_dwh.txt` | Nilai harapan dari query DWH (`tests/blackbox_oracle.sql`) | Laporan 3.11, Lampiran 11 |
| `blackbox/01_hasil_uji_ui.txt` | Hasil 26 kasus antarmuka (Playwright) run 13 Des: harapan, aktual, status, durasi (26 berhasil) | Laporan 3.11, Lampiran 11 |
| `blackbox/02_hasil_uji_readonly.txt` | BB27: 7 percobaan tulis lewat `dashboard_ro`, semua ditolak | Laporan 3.11, slide 9 |
| `blackbox/BB01_*.png` … `BB26_*.png` | Screenshot tiap kasus run 13 Des (`?samarkan=1`, nama posyandu diganti nomor). BB25 tidak punya PNG karena hanya dipotret bila gagal | Slide 9 |
| `blackbox/sesudah_perbaikan_kualitas_data.png` | Potongan `BB02_tab5.png` (grafik dan tabel tab Kualitas data setelah perbaikan) | Gambar 3.4 |
| `blackbox/sebelum_perbaikan_12des/` | Hasil run 12 Des (25 berhasil, 2 gagal) dan screenshot temuan BB25 (`BB25_label_terpotong_1–3.png`) serta BB26 sebelum perbaikan | Gambar 3.3 (BB25_label_terpotong_1) |

Screenshot sudah diperiksa: tanpa nama posyandu asli, data kader, kata sandi, atau isi `.env`. CSV unduhan BB20 tidak disimpan.
