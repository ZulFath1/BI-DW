# Bahan laporan PDF dan PPT (maksimal 10 slide)

Kerangka untuk pemilik. Setiap angka merujuk ke bukti di `docs/bukti/` (semua dari run nyata, 16 Nov 2026).
Susunan slide mengikuti instruksi UAS. Bagian laporan PDF memakai urutan alur wajib.

## Alur laporan PDF

| Bab | Isi utama | Sumber |
|---|---|---|
| 1. Business problem | Laporan posyandu bulanan 305 kolom; dinas tidak bisa cepat menentukan posyandu prioritas, alat yang kurang, angka janggal | CLAUDE.md 4.1, laporan tahap 2 |
| 2. Big data sources & 3V/5V | Tabel sumber (internal Excel 6 sheet; E1 PDF Disdukcapil; E2 web Satu Data): record, ukuran, periode, format, frekuensi. 3V/5V jujur: Volume kecil (±106 ribu baris fakta, DWH 179,7 MiB per 13 Des, bukti 65); Variety, Velocity batch, Veracity (2.073 baris anomali), Value | bukti 11, 15, 27 |
| 3. Ingestion & data lake | Raw zone `sumber/tanggal_ingest/`, SHA-256, tidak ditimpa, manifest lineage; reprocess dari raw zone | bukti 15, 21, 37–39, 30 |
| 4. ETL/ELT | raw → stg → curated (T01–T19) → dw → mart | bukti 10, 17 |
| 5. Data quality & quality gate | Q01–Q09, karantina, rollback | bukti 18, 19, 22 |
| 6. Error handling | Retry, callback, outbox, quarantine; jawaban 4 skenario (API gagal, DB putus, data corrupt, transform gagal) | bukti 13, 23, 24, persiapan_demo.md |
| 7. Orkestrasi | 2 DAG, jadwal, retry | bukti 16, 30–36 png |
| 8. DWH & data mart | Galaxy schema 5 fakta, 7 dimensi, SCD 2 (503 versi), grain; mart 11 tabel | bukti 14, 20, 25 |
| 9. ML | K-Means K = 6: fitur, praproses, alasan K = 6 (Silhouette, Davies-Bouldin, stabilitas antar seed, tindakan tiap cluster), profil 6 cluster, arti metrik; baseline aturan disebut singkat; satu paragraf pengujian pendukung (K68) | bukti 26, 45, 51, ml/README.md |
| 10. Evaluasi & skalabilitas | Durasi task, ukuran layer, SPOF, rencana scale-up; uji E2E | bukti 27, 29 |
| 11. Disaster recovery | Kebijakan backup, uji restore RTO 18 detik | bukti 28, 30, backup/README.md |
| 12. Dashboard | 5 tab, filter, daftar prioritas | bukti 40–44 |
| 13. Insight & rekomendasi | 5 insight (di bawah) | dashboard tab 1 |
| 14. Kesimpulan & batasan | Volume kecil, struktur cluster lemah (Silhouette 0,21), backup satu laptop, Airflow 3.3 EOL, tanpa kode posyandu resmi | KEPUTUSAN, PERUBAHAN_DARI_UTS |

## Susunan 10 slide

| No | Judul | Isi (visual, bukan paragraf) | Gambar/tabel |
|---|---|---|---|
| 1 | Judul | judul project, nama, NIM, mata kuliah | — |
| 2 | Problem & 3V/5V | 3 pertanyaan bisnis; tabel 5V satu baris per V dengan angka | — |
| 3 | Dataset | tabel sumber: internal / E1 / E2, record, format, periode, frekuensi | `excel_daftar_sheet.png`, `09_pdf_tabel8_12.png` |
| 4 | Arsitektur | diagram: sumber → ingestion → raw zone (Silo) → PostgreSQL (stg/curated/dq/dw/mart) → ML → Streamlit; Airflow di atas; backup ke samping | diagram README |
| 5 | Pipeline & orkestrasi | Graph 16 task; jadwal; quality gate → karantina; run acuan 78 detik (15 sukses, quarantine dilewati) | `31_airflow_graph.png`, `36_airflow_detail_dag_jadwal.png` |
| 6 | Data lake & DWH | struktur raw zone; diagram galaxy schema; grain; SCD 2 | `38_lake_raw_zone.png`, `14_schema_dw.txt` |
| 7 | ML | rancangan K-Means (fitur, praproses, validasi, K = 6) dan profil 6 cluster + tindakan; tanpa tabel 45 model dan tanpa Agglomerative (K68) | bukti 26 |
| 8 | Evaluasi & scalability | tabel alasan K = 6: Silhouette 0,211 (setara K = 4 dan 5), Davies-Bouldin 1,274 (terkecil di K 3–6), ARI 10 seed 0,91 (syarat ≥ 0,80), tindakan tiap cluster jelas; uji beban ×1/×10/×50; titik lemah | bukti 26, 31–33, 45 |
| 9 | Dashboard | 2 screenshot (ringkasan + prioritas ML) | `40_dashboard_1.png`, `42_dashboard_3.png` |
| 10 | Insight & kesimpulan | 3–5 insight singkat (Temuan → Rekomendasi) + batasan | — |

## 5 insight (pola Data → Temuan → Interpretasi → Impact → Recommendation)

| # | Data | Temuan | Interpretasi | Impact | Recommendation |
|---|---|---|---|---|---|
| 1 | Laporan bulanan 2023–2026, bayi balita, Jan–Agu, KPI K38 | Cakupan naik 68,1% (2023) → 74,2% (2024), lalu turun 60,5% (2025) → 52,1% (2026); posyandu < 50%: 8,4% → 2,5% → 23,8% → 41,1%; pola sama pada 388 posyandu yang sama | turun dua tahun berturut-turut; kunjungan berkurang atau cara pengisian berubah belum bisa dibedakan, perlu verifikasi Dinkes | balita tidak terpantau, atau tren KPI menyesatkan | cocokkan register penimbangan dengan laporan 2024–2026 pada posyandu sampel |
| 2 | Sasaran Des 2025 vs penduduk 0–4 Disdukcapil | Sasaran 23.299 = 59% dari 39.805 balita terdaftar | banyak balita tidak tercatat sebagai sasaran posyandu | cakupan terlihat lebih baik dari kenyataan | selaraskan daftar sasaran dengan data Disdukcapil per kelurahan tiap semester |
| 3 | Alat antropometri Juni 2026 | 335 dari 490 posyandu punya alat rusak/tidak standar; hanya 164 lengkap 5 jenis; cluster K3 rata-rata 0,8/5 | pengukuran BB/TB banyak memakai alat tidak standar | status gizi bisa salah klasifikasi | pengadaan alat diprioritaskan ke 59 posyandu K3 |
| 4 | Penanda anomali T09/T10 | 826 baris anomali 2025 (2.073 total 2023–2026); Puskesmas Kayu Tangi 24,4%, Mantuil 17,7% baris Terlapor | Sasaran di sebagian laporan tidak wajar | KPI bias, logistik salah hitung | verifikasi Sasaran oleh puskesmas tsb. (71 posyandu K4) |
| 5 | 92 posyandu baru 2025 dan hasil clustering | 18,9% dari posyandu, tetapi 38,0% (46 dari 121) cluster K1 "Cakupan rendah"; cakupan 2025 44,7% vs 61,5% posyandu lama | berkaitan dengan status baru; sebab perlu verifikasi Dinkes | tindakan yang sama untuk kebutuhan berbeda | 46 posyandu baru didampingi, 75 posyandu lama kunjungan rumah |

## Batasan yang wajib disebut

- Volume data kecil; arsitektur dipilih untuk Variety/Veracity dan kesiapan skala, bukan karena volume.
- Silhouette 0,21: cluster tumpang tindih; daftar prioritas = alat bantu, perlu verifikasi lapangan.
- Fitur ML periode 2025, alat & kader snapshot 2026 (K42).
- Rasio stunting ≠ prevalensi; penyebut 2024 = pendekatan.
- Tidak ada kode posyandu resmi; perpindahan kecamatan tidak terdeteksi (P13).
- Backup masih satu laptop; PostgreSQL tunggal (SPOF); Airflow 3.3 sudah EOL.
- Disclaimer: studi kasus tugas, bukan dokumen resmi Dinkes dan bukan saran medis/kebijakan profesional.
