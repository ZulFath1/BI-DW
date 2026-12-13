	# Ringkasan Komponen Machine Learning (bahan konsultasi)

Disusun 22 Nov 2026 dari `ml/clustering.py`, `etl/build_mart.py`, `ml/README.md`,
`docs/bukti/26_ml_perbandingan.txt`, `docs/KEPUTUSAN.md`, `docs/laporan_tahap/tahap_10_ml_dashboard_backup_e2e.md`,
dan query baca (SELECT) ke database DWH. Model tidak dilatih ulang untuk ringkasan ini.

Sumber angka: run `final2_tahap10__20261116` (bukti 26). Isi `mart` saat ini berasal dari run sesudahnya,
`ukur_x1__20261116` (run pengukuran performa); log ML01 kedua run identik (Silhouette 0,2113, DBI 1,2741,
ARI antar seed 0,906, ARI vs baseline 0,102, preprocessing sama), sehingga metrik 4 desimal di bagian 6
dibaca dari `mart.ml_evaluasi` saat ini.

Catatan: angka lama di K41 dan K50 (Silhouette 0,208 → 0,179; K = 5 Silhouette 0,205 dengan 96 posyandu)
berasal dari run sebelum K58 dan sudah diperbarui di `docs/KEPUTUSAN.md` pada 22 Nov 2026.

> **Hasil konsultasi dosen (dicatat 4 Des 2026, K68):** K-Means saja diperbolehkan, tanpa pembanding algoritma lain.
> Slide, dashboard, dan laporan hanya menyajikan K-Means K = 6. Perbandingan di bagian 5 dan 6 dokumen ini
> dipertahankan sebagai catatan pengujian pendukung.

---

## 1. Masalah bisnis dan alasan memilih clustering

**Masalah bisnis.** Dinkes Kota Banjarmasin membina sekitar 490 posyandu dengan sumber daya terbatas.
Pertanyaannya: posyandu mana yang perlu dibina lebih dulu, dan jenis pembinaan apa yang cocok
(menaikkan cakupan, mengganti alat, melatih kader, atau memverifikasi pencatatan)?

**Kenapa clustering.**

| Pendekatan | Alasan tidak dipakai sebagai model utama |
|---|---|
| Klasifikasi | Tidak ada label "posyandu bermasalah/baik" di data. Dinkes tidak punya penilaian resmi per posyandu yang bisa dijadikan target |
| Regresi | Satu-satunya angka kontinu yang bisa dijadikan target adalah cakupan, tetapi cakupan adalah fitur kinerja itu sendiri; memprediksinya dari data tahun yang sama tidak menjawab "siapa yang dibina lebih dulu" |
| Forecasting | Deret hanya 44 bulan terisi sampai Agustus 2026, kategori layanan berubah antartahun, dan 2026 belum lengkap (K04, K42) |

Clustering cocok karena tujuannya mengelompokkan posyandu yang profilnya mirip, lalu memberi tiap kelompok
satu jenis intervensi.

**Variabel target.** Tidak ada. Data laporan posyandu hanya berisi Sasaran, Cakupan, dan Dirujuk per bulan;
data alat dan kader hanya berisi kondisi. Tidak ada kolom yang menyatakan hasil akhir yang ingin
diprediksi (misalnya status akreditasi posyandu atau penilaian kinerja). Karena itu metode yang dipakai
adalah unsupervised, dan evaluasinya memakai metrik internal cluster, bukan akurasi.

## 2. Data input

| Hal | Isi |
|---|---|
| Tabel sumber | `mart.posyandu_profil`, dibangun task `build_mart` dari `dw.fact_kunjungan_bulanan`, `dw.fact_alat_snapshot`, `dw.fact_kader_snapshot`, `dw.dim_posyandu` (versi berlaku), `dw.dim_kelurahan`, dan view `dw.v_rasio_stunting_balita` |
| Grain | satu baris per posyandu (versi `dim_posyandu` yang berlaku), fitur kinerja dari tahun 2025 |
| Filter | `is_layak_ml = true`, artinya posyandu punya minimal satu bulan berstatus Terlapor pada 2025 |
| Jumlah baris training | **487 posyandu** (dari 490 posyandu di mart; 3 posyandu yang baru muncul 2026 tidak ikut, K42) |
| Urutan baris | diurutkan menurut `posyandu_id` agar hasil K-Means sama di lingkungan mana pun (K51) |
| Pembagian train/test | tidak ada; clustering memakai seluruh 487 posyandu |

Periode fitur tidak seragam: kinerja dari 2025, alat dari snapshot Juni 2026, kader dari snapshot 2026 (K42).

## 3. Daftar fitur

| Fitur | Arti sederhana | Cara hitung dari DWH | Dipakai di model terpilih |
|---|---|---|---|
| `persen_ibu_hamil_2025` | cakupan ibu hamil 2025 | Σ cakupan ÷ Σ sasaran × 100, kelompok ibu hamil, tahun 2025, hanya baris lolos filter KPI K38 (status Terlapor, bukan A1, cakupan tidak kosong, sasaran > 0) | ya |
| `persen_bayi_balita_2025` | cakupan bayi balita 2025 | sama seperti di atas, kelompok bayi balita | ya |
| `kelengkapan_2025` | seberapa rutin posyandu melapor | jumlah bulan 2025 berstatus Terlapor ÷ 12 | tidak (hanya v1) |
| `persen_anomali_2025` | mutu pencatatan | baris Terlapor 2025 dengan `flag_anomali > 0` ÷ semua baris Terlapor 2025 × 100 | ya (di-log1p) |
| `rasio_alat_baik` | kelengkapan alat antropometri | jumlah jenis alat (dari 5) yang kategori Standar dan `jumlah_baik > 0`, dibagi 5; snapshot Juni 2026 | ya |
| `jumlah_kader` | jumlah tenaga kader | jumlah baris `fact_kader_snapshot` per posyandu (baris kader, bukan orang unik, K22) | ya |
| `persen_kader_terlatih` | mutu kader | kader dengan pelatihan 25 keterampilan ÷ jumlah kader × 100 | ya |
| `rasio_stunting_kelurahan_2025` | beban stunting di wilayah posyandu (eksternal) | jumlah balita stunting kelurahan 2025 ÷ penduduk 0–4 tahun kelurahan (Disdukcapil Sem. II 2025) × 100, dari view `dw.v_rasio_stunting_balita`; nilainya sama untuk semua posyandu dalam satu kelurahan | tidak (hanya set pembanding) |

Tidak ada kolom nama, alamat, atau usia kader di `mart` (Q06). Fitur kader hanya berupa hitungan agregat per posyandu.

## 4. Preprocessing dan feature engineering

| Langkah | Yang dilakukan | Alasan |
|---|---|---|
| Kader 0 dianggap kosong | `jumlah_kader = 0` diubah menjadi kosong (K58) | 5 posyandu tidak punya baris di data kader (tidak terpetakan), bukan benar-benar tanpa kader. Sebelum perbaikan, 4 di antaranya masuk 10 besar prioritas dengan alasan "0 kader" |
| Clip persen | semua fitur `persen_*` dipotong ke rentang 0–100 | cakupan > sasaran adalah anomali pencatatan, bukan kinerja di atas 100% |
| Clip kader | `jumlah_kader` dipotong di persentil 99 | mencegah beberapa posyandu dengan kader sangat banyak mendominasi jarak. Batas p99 = **10 kader**; **3 posyandu** dipotong ke 10 (`dq.dq_log` ML01) |
| Missing value | diisi median kolom | jumlah baris sedikit (487), membuang baris berarti posyandu itu tidak mendapat cluster. Jumlah nilai yang diisi (`dq.dq_log` ML01): `persen_ibu_hamil_2025` **3**, `jumlah_kader` **5** (K58), `persen_kader_terlatih` **5** (posyandu yang sama tanpa data kader); fitur lain di model terpilih tidak punya nilai kosong |
| Buang `kelengkapan_2025` (v2) | fitur tidak dipakai | 475 dari 487 posyandu bernilai 100% (K40). Setelah standardisasi, 12 posyandu sisanya menjadi pencilan ekstrem dan menarik cluster sendiri |
| log1p `persen_anomali_2025` (v2) | `log(1 + x)` | distribusinya sangat menceng (median 0, persentil 95 sekitar 25%, K40) |
| Standardisasi | z-score (`StandardScaler`) | K-Means memakai jarak Euclid; tanpa standardisasi fitur bersatuan besar (persen 0–100) mengalahkan fitur rasio 0–1 |

Outlier tidak dibuang. Selain clip di atas, pencilan tetap ikut agar tidak ada posyandu yang hilang dari daftar prioritas.

## 5. Semua kandidat yang diuji

Total 45 konfigurasi: 3 set fitur × (1 baseline aturan + K-Means K = 2–8 + Agglomerative ward K = 2–8).
K-Means memakai `n_init=20`, `random_state=42`.

Set fitur:
- `v1_internal`: 7 fitur internal apa adanya.
- `v2_internal`: 6 fitur (tanpa kelengkapan, anomali di-log1p).
- `v2_internal+eksternal`: v2 + rasio stunting kelurahan.

Baseline aturan (sama untuk ketiga set, hanya ruang metriknya berbeda): **Prioritas tinggi** bila cakupan bayi
balita < 50% atau kelengkapan < 75%; **Perlu perhatian** bila alat standar < 5 jenis, kader < 5, atau kader
terlatih < 50%; **Baik** untuk sisanya.

Aturan pemilihan (K39): K 3–6, stabilitas ARI antar 10 seed ≥ 0,80, cluster terkecil ≥ 5% posyandu (≥ 25 dari 487),
lalu Silhouette tertinggi; bila selisih Silhouette < 0,02, dipilih Davies-Bouldin terkecil. Pada run ini semua
K-Means punya ARI ≥ 0,84, jadi syarat ARI tidak menggugurkan model mana pun. Yang menggugurkan adalah rentang K
dan syarat ukuran cluster.

Persentase ukuran cluster dihitung terhadap 487 posyandu. Silhouette makin besar makin baik (−1 sampai 1),
Davies-Bouldin makin kecil makin baik.

### 5a. Baseline dan K-Means

| Nama model | K | Fitur | Silhouette | Davies-Bouldin | Terkecil – terbesar | Syarat ≥ 5% | Keputusan |
|---|---|---|---|---|---|---|---|
| `aturan_v1_internal` | 3 | v1 (7) | 0,063 | 2,272 | 54 (11,1%) – 307 (63,0%) | ya | baseline pembanding |
| `aturan_v2_internal` | 3 | v2 (6) | 0,068 | 2,188 | 54 (11,1%) – 307 (63,0%) | ya | baseline pembanding |
| `aturan_v2_internal+eksternal` | 3 | v2 + stunting (7) | 0,053 | 2,427 | 54 (11,1%) – 307 (63,0%) | ya | baseline pembanding |
| `kmeans_v1_internal_k2` | 2 | v1 | 0,168 | 2,125 | 234 (48,0%) – 253 (52,0%) | ya | gugur: K di luar 3–6 |
| `kmeans_v1_internal_k3` | 3 | v1 | 0,185 | 1,607 | 16 (3,3%) – 249 (51,1%) | tidak | gugur: cluster terkecil < 5% |
| `kmeans_v1_internal_k4` | 4 | v1 | 0,213 | 1,420 | 16 (3,3%) – 217 (44,6%) | tidak | gugur: cluster terkecil < 5% |
| `kmeans_v1_internal_k5` | 5 | v1 | 0,235 | 1,292 | 16 (3,3%) – 211 (43,3%) | tidak | gugur: cluster terkecil < 5% |
| `kmeans_v1_internal_k6` | 6 | v1 | 0,243 | 1,167 | 15 (3,1%) – 143 (29,4%) | tidak | gugur: cluster terkecil < 5% |
| `kmeans_v1_internal_k7` | 7 | v1 | 0,244 | 1,109 | 15 (3,1%) – 137 (28,1%) | tidak | gugur: K di luar 3–6 dan < 5% |
| `kmeans_v1_internal_k8` | 8 | v1 | 0,245 | 1,166 | 15 (3,1%) – 132 (27,1%) | tidak | gugur: K di luar 3–6 dan < 5% |
| `kmeans_v2_internal_k2` | 2 | v2 | 0,178 | 2,018 | 233 (47,8%) – 254 (52,2%) | ya | gugur: K di luar 3–6 |
| `kmeans_v2_internal_k3` | 3 | v2 | 0,187 | 1,737 | 83 (17,0%) – 214 (43,9%) | ya | lolos syarat, Silhouette lebih rendah |
| `kmeans_v2_internal_k4` | 4 | v2 | 0,211 | 1,514 | 38 (7,8%) – 185 (38,0%) | ya | lolos syarat, Silhouette setara, DBI kalah |
| `kmeans_v2_internal_k5` | 5 | v2 | 0,211 | 1,349 | 38 (7,8%) – 144 (29,6%) | ya | lolos syarat, Silhouette setara, DBI kalah |
| **`kmeans_v2_internal_k6`** | **6** | **v2** | **0,211** | **1,274** | **31 (6,4%) – 121 (24,8%)** | **ya** | **terpilih** |
| `kmeans_v2_internal_k7` | 7 | v2 | 0,218 | 1,321 | 28 (5,7%) – 113 (23,2%) | ya | gugur: K di luar 3–6 |
| `kmeans_v2_internal_k8` | 8 | v2 | 0,224 | 1,318 | 34 (7,0%) – 97 (19,9%) | ya | gugur: K di luar 3–6 |
| `kmeans_v2_internal+eksternal_k2` | 2 | v2 + stunting | 0,157 | 2,222 | 230 (47,2%) – 257 (52,8%) | ya | gugur: K di luar 3–6 |
| `kmeans_v2_internal+eksternal_k3` | 3 | v2 + stunting | 0,165 | 1,908 | 85 (17,5%) – 210 (43,1%) | ya | lolos syarat, Silhouette lebih rendah |
| `kmeans_v2_internal+eksternal_k4` | 4 | v2 + stunting | 0,183 | 1,677 | 38 (7,8%) – 184 (37,8%) | ya | lolos syarat, Silhouette lebih rendah |
| `kmeans_v2_internal+eksternal_k5` | 5 | v2 + stunting | 0,189 | 1,553 | 40 (8,2%) – 150 (30,8%) | ya | lolos syarat, terbaik di set eksternal, kalah dari terpilih |
| `kmeans_v2_internal+eksternal_k6` | 6 | v2 + stunting | 0,181 | 1,512 | 38 (7,8%) – 112 (23,0%) | ya | lolos syarat, Silhouette lebih rendah |
| `kmeans_v2_internal+eksternal_k7` | 7 | v2 + stunting | 0,185 | 1,438 | 31 (6,4%) – 107 (22,0%) | ya | gugur: K di luar 3–6 |
| `kmeans_v2_internal+eksternal_k8` | 8 | v2 + stunting | 0,189 | 1,401 | 26 (5,3%) – 97 (19,9%) | ya | gugur: K di luar 3–6 |

### 5b. Agglomerative (ward), pembanding tambahan

| Nama model | K | Fitur | Silhouette | Davies-Bouldin | Terkecil – terbesar | Syarat ≥ 5% | Keputusan |
|---|---|---|---|---|---|---|---|
| `agglo_v1_internal_k2` | 2 | v1 | 0,494 | 0,785 | 16 (3,3%) – 471 (96,7%) | tidak | gugur: K di luar 3–6 dan < 5% (Silhouette tertinggi mutlak) |
| `agglo_v1_internal_k3` | 3 | v1 | 0,357 | 0,992 | 16 (3,3%) – 436 (89,5%) | tidak | gugur: cluster terkecil < 5% |
| `agglo_v1_internal_k4` | 4 | v1 | 0,170 | 1,480 | 16 (3,3%) – 307 (63,0%) | tidak | gugur: < 5% |
| `agglo_v1_internal_k5` | 5 | v1 | 0,189 | 1,509 | 16 (3,3%) – 160 (32,9%) | tidak | gugur: < 5% |
| `agglo_v1_internal_k6` | 6 | v1 | 0,212 | 1,324 | 16 (3,3%) – 160 (32,9%) | tidak | gugur: < 5% |
| `agglo_v1_internal_k7` | 7 | v1 | 0,212 | 1,221 | 16 (3,3%) – 160 (32,9%) | tidak | gugur: K di luar 3–6 dan < 5% |
| `agglo_v1_internal_k8` | 8 | v1 | 0,211 | 1,229 | 16 (3,3%) – 160 (32,9%) | tidak | gugur: K di luar 3–6 dan < 5% |
| `agglo_v2_internal_k2` | 2 | v2 | 0,149 | 2,390 | 182 (37,4%) – 305 (62,6%) | ya | gugur: K di luar 3–6 |
| `agglo_v2_internal_k3` | 3 | v2 | 0,155 | 1,861 | 42 (8,6%) – 305 (62,6%) | ya | lolos syarat, Silhouette lebih rendah |
| `agglo_v2_internal_k4` | 4 | v2 | 0,166 | 1,768 | 42 (8,6%) – 230 (47,2%) | ya | lolos syarat, Silhouette lebih rendah |
| `agglo_v2_internal_k5` | 5 | v2 | 0,159 | 1,656 | 42 (8,6%) – 140 (28,7%) | ya | lolos syarat, Silhouette lebih rendah |
| `agglo_v2_internal_k6` | 6 | v2 | 0,173 | 1,448 | 30 (6,2%) – 140 (28,7%) | ya | lolos syarat, terbaik Agglomerative, kalah dari terpilih |
| `agglo_v2_internal_k7` | 7 | v2 | 0,190 | 1,424 | 30 (6,2%) – 105 (21,6%) | ya | gugur: K di luar 3–6 |
| `agglo_v2_internal_k8` | 8 | v2 | 0,196 | 1,387 | 29 (6,0%) – 105 (21,6%) | ya | gugur: K di luar 3–6 |
| `agglo_v2_internal+eksternal_k2` | 2 | v2 + stunting | 0,121 | 2,580 | 213 (43,7%) – 274 (56,3%) | ya | gugur: K di luar 3–6 |
| `agglo_v2_internal+eksternal_k3` | 3 | v2 + stunting | 0,104 | 2,072 | 85 (17,5%) – 274 (56,3%) | ya | lolos syarat, Silhouette lebih rendah |
| `agglo_v2_internal+eksternal_k4` | 4 | v2 + stunting | 0,134 | 1,814 | 34 (7,0%) – 240 (49,3%) | ya | lolos syarat, Silhouette lebih rendah |
| `agglo_v2_internal+eksternal_k5` | 5 | v2 + stunting | 0,136 | 1,994 | 34 (7,0%) – 130 (26,7%) | ya | lolos syarat, Silhouette lebih rendah |
| `agglo_v2_internal+eksternal_k6` | 6 | v2 + stunting | 0,132 | 1,764 | 34 (7,0%) – 128 (26,3%) | ya | lolos syarat, Silhouette lebih rendah |
| `agglo_v2_internal+eksternal_k7` | 7 | v2 + stunting | 0,145 | 1,730 | 34 (7,0%) – 128 (26,3%) | ya | gugur: K di luar 3–6 |
| `agglo_v2_internal+eksternal_k8` | 8 | v2 + stunting | 0,143 | 1,578 | 34 (7,0%) – 128 (26,3%) | ya | gugur: K di luar 3–6 |

## 6. Alasan model terpilih: `kmeans_v2_internal_k6`

**Kenapa bukan kandidat Silhouette 0,357 (`agglo_v1_internal_k3`).** Model itu menaruh 436 dari 487 posyandu
(89,5%) di satu cluster. Dua cluster lainnya berisi 35 posyandu dengan anomali data tinggi dan 16 posyandu dengan
laporan tidak lengkap (bukti 26 bagian C). Silhouette tingginya datang dari memisahkan segelintir pencilan.
Bagi dinas, hasil itu hanya berkata "hampir semua posyandu sama", sehingga tidak bisa dipakai menyusun
prioritas. Hal yang sama berlaku untuk Silhouette 0,494 (`agglo_v1_internal_k2`, 471 vs 16 posyandu).

**Syarat yang dipakai (K39).** Cluster terkecil minimal 5% posyandu adalah syarat bisnis: kelompok yang lebih
kecil dari itu tidak layak dijadikan program pembinaan tersendiri. Rentang K 3–6 dipilih karena lebih dari 6
kelompok sulit ditindaklanjuti dinas. **Perlu disampaikan terus terang:** syarat ukuran cluster ditambahkan
setelah percobaan pertama memilih model 436/35/16. Aturan ini disesuaikan setelah melihat hasil, dan hal itu
dicatat di K39. Syarat ini tidak menaikkan metrik; model terpilih justru ber-Silhouette lebih rendah (P15).

**Di antara yang lolos.** K-Means v2 dengan K = 4, 5, dan 6 sama-sama Silhouette 0,211 bila dibulatkan
3 desimal, jadi pemilih kedua adalah Davies-Bouldin terkecil. Rinciannya ada di bagian 6a.

### 6a. K = 4, 5, dan 6 dengan 4 desimal

Dibaca dari `mart.ml_evaluasi` (K-Means, set fitur v2_internal).

| K | Silhouette | Davies-Bouldin | Calinski-Harabasz | ARI antar seed | Ukuran cluster (urut nama K1..Kn) |
|---|---|---|---|---|---|
| 4 | **0,2114** | 1,5140 | 101,8 | 0,918 | Cakupan rendah 183 · Kader banyak, cakupan rendah 38 · Pencatatan perlu diverifikasi 81 · Kinerja baik 185 |
| 5 | 0,2106 | 1,3491 | **103,8** | **0,963** | Cakupan rendah 144 · Kader banyak, cakupan rendah 38 · Pencatatan perlu diverifikasi 76 · Cakupan baik, kader belum terlatih 126 · Mendekati rata-rata kota 103 |
| 6 (terpilih) | 0,2113 | **1,2741** | 101,7 | 0,906 | Cakupan rendah 121 · Kader banyak, cakupan rendah 31 · Kekurangan alat antropometri 59 · Pencatatan perlu diverifikasi 71 · Cakupan baik, kader belum terlatih 117 · Kinerja baik 88 |

Yang perlu dicatat jujur:
- Dengan 4 desimal, Silhouette tertinggi justru milik **K = 4 (0,2114)**, bukan K = 6 (0,2113). Selisih ketiganya
  di bawah 0,001, jauh di bawah ambang 0,02 aturan K39 (dengan seed lain urutannya berbalik, bagian 6c).
  Jadi Silhouette **tidak membedakan** K = 4, 5, 6;
  K = 6 menang karena pemutus seri Davies-Bouldin (1,2741 vs 1,3491 vs 1,5140).
- Davies-Bouldin bukan satu-satunya metrik. K = 5 unggul tipis di Calinski-Harabasz (103,8 vs 101,7) dan lebih
  stabil antar seed (ARI 0,963 vs 0,906). Bila stabilitas dijadikan pemutus, K = 5 yang terpilih. Ambang 0,02
  dan urutan pemutus (Davies-Bouldin) ditetapkan penyusun di K39, bukan hasil pengujian.
- Dari sisi metrik saja, alasan memilih K = 6 atas K = 5 **tidak kuat**. Alasan yang lebih kuat adalah
  interpretasi bisnis di bawah.

**Cluster K = 6 yang tergabung pada K = 5** (tabulasi silang di bukti 26 bagian E, jumlah posyandu):

| Cluster K = 6 | → Cakupan rendah | → Kader banyak, cakupan rendah | → Pencatatan perlu diverifikasi | → Cakupan baik, kader belum terlatih | → Mendekati rata-rata kota |
|---|---|---|---|---|---|
| K1 Cakupan rendah (121) | 117 | 0 | 0 | 4 | 0 |
| K2 Kader banyak, cakupan rendah (31) | 0 | 31 | 0 | 0 | 0 |
| **K3 Kekurangan alat antropometri (59)** | 20 | 3 | 4 | 5 | **27** |
| K4 Pencatatan perlu diverifikasi (71) | 0 | 0 | 71 | 0 | 0 |
| K5 Cakupan baik, kader belum terlatih (117) | 0 | 4 | 0 | 113 | 0 |
| **K6 Kinerja baik (88)** | 7 | 0 | 1 | 4 | **76** |

Empat cluster (K1, K2, K4, K5) muncul utuh atau hampir utuh di kedua K. Perbedaannya ada pada dua cluster:
- **K3 Kekurangan alat antropometri hilang di K = 5.** Ke-59 posyandunya tersebar ke kelima cluster; terbanyak
  27 ke "Mendekati rata-rata kota" dan 20 ke "Cakupan rendah". Posyandu dengan rata-rata hanya 0,8 dari 5 jenis
  alat standar baik tidak lagi terlihat sebagai satu kelompok sasaran pengadaan alat.
- **"Mendekati rata-rata kota" (103) di K = 5 adalah gabungan** 76 posyandu K6 Kinerja baik dan 27 posyandu K3
  Kekurangan alat. Cluster itu tidak memberi arah tindakan (aturan penamaan ke-7) dan mencampur posyandu
  percontohan dengan posyandu yang kekurangan alat.

Kesimpulan: K = 6 dipilih karena pemutus Davies-Bouldin pada aturan K39 dan karena memisahkan satu kelompok
yang bisa ditindaklanjuti (pengadaan alat). Silhouette tidak memberi alasan memilih K = 6 dibanding K = 4 atau
K = 5, dan K = 5 sebenarnya sedikit lebih stabil. Ketergantungan pada pemutus seri ini sebaiknya disampaikan
sebagai keterbatasan, bukan disembunyikan.

Pada K = 4, cluster alat juga tidak ada, dan cluster "Kinerja baik" (185) menggabungkan 108 posyandu K5
(kader terlatih rata-rata 8,7%) dengan 59 posyandu K6 (89,8%), sehingga kebutuhan pelatihan kader tidak terlihat.

### 6b. Letak aturan pemilihan di kode dan kapan aturan itu dibuat

**Letak di kode** (`ml/clustering.py`):

| Baris | Isi |
|---|---|
| [33–37](../ml/clustering.py#L33-L37) | docstring aturan pemilihan K39, termasuk catatan bahwa syarat ukuran cluster ditambahkan setelah percobaan pertama |
| [74–76](../ml/clustering.py#L74-L76) | `K_RENTANG = range(2, 9)`, `K_KANDIDAT = range(3, 7)`, `ARI_MIN, SIL_SELISIH, PORSI_MIN = 0.80, 0.02, 0.05` |
| [175–183](../ml/clustering.py#L175-L183) | `pilih_model()`: saring kandidat (K 3–6, ARI ≥ 0,80, cluster terkecil ≥ 5%), ambil Silhouette tertinggi, anggap seri semua kandidat yang selisihnya < 0,02 (`SIL_SELISIH`, baris 182), lalu pilih Davies-Bouldin terkecil di antara yang seri (baris 183) |

**Kapan dibuat.** Aturan ini dibuat **sesudah** melihat hasil, bukan ditetapkan sebelum eksperimen. Buktinya
riwayat `dq.dq_log` kode ML01 (query baca 22 Nov 2026):

| Waktu (UTC) | Batch | Model terpilih |
|---|---|---|
| 15 Nov 2026 16.02 | `manual__dev_mart1` | `agglo_internal_k3` (Silhouette 0,3566; cluster 436/35/16) |
| 15 Nov 2026 16.04 | `manual__dev_mart1` | `kmeans_v2_internal_k6` (Silhouette 0,2078) |
| 16 Nov 2026 07.45 | `final2_tahap10__20261116` | `kmeans_v2_internal_k6` (Silhouette 0,2113, setelah K58) |

Di antara dua run pertama yang berjarak dua menit itu, set fitur v2 (K40) dan syarat cluster terkecil ≥ 5% (K39)
ditambahkan. Ambang seri 0,02 dan pemutus Davies-Bouldin pertama kali tercatat di K39 bersama syarat ukuran.
Apakah pemutus itu sudah ada sejak run 16.02 **tidak bisa dipastikan** dari dokumen: tidak ada catatan aturan
pemilihan versi awal. Untuk run 16.02 hal itu tidak berpengaruh, karena kandidat terdekat berselisih jauh lebih
dari 0,02. Riwayat perubahan `ml/clustering.py` hanya bisa diperiksa pemilik lewat riwayat git (Claude Code tidak
menjalankan git).

**Dampaknya pada pilihan akhir.** Pada run final, pemutus seri itulah yang menentukan K = 6. Tanpa ambang 0,02,
aturan "Silhouette tertinggi" memilih **K = 4** (0,2114 vs 0,2113). Angka 0,02 dan pilihan Davies-Bouldin sebagai
pemutus adalah keputusan penyusun; tidak ada pengujian yang membenarkan nilai 0,02. Pembelaan yang jujur:
selisih Silhouette < 0,001 tidak bermakna secara praktis, sehingga memilih K = 4 hanya karena angka itu sama
lemahnya dengan memilih K = 6 karena Davies-Bouldin. Alasan yang bisa dipertanggungjawabkan adalah
interpretasi di bagian 6a (cluster kekurangan alat dan pemisahan kader terlatih). Aturan pemilihan ini sebaiknya
disebut sebagai kriteria yang disusun setelah eksplorasi, bukan sebagai protokol yang ditetapkan di awal.

### 6c. Apakah ambang seri 0,02 masuk akal? Variasi alami Silhouette (bukti 48)

Diukur 22 Nov 2026 tanpa melatih ulang model produksi: data dan preprocessing sama (487 posyandu, set v2), hasil
hanya di memori. Aturan pemilihan tidak diubah.

**A. Ganti seed (data penuh, `n_init=20` seperti produksi, seed 0–19)**

| K | Rata-rata | Simpangan baku | Min | Maks |
|---|---|---|---|---|
| 4 | 0,2094 | 0,0028 | 0,2005 | 0,2108 |
| 5 | 0,2105 | 0,0002 | 0,2099 | 0,2107 |
| 6 | 0,2119 | 0,0007 | 0,2102 | 0,2127 |

Nilai produksi K = 4 (0,2114, seed 42) lebih tinggi dari semua 20 seed lain. Dengan seed lain, urutannya
justru K = 6 > K = 5 > K = 4. "K = 4 tertinggi" di bagian 6a adalah kebetulan seed.

**B. Subsampling 200 kali** (80% posyandu tanpa pengembalian; sampel yang sama dipakai untuk K = 4/5/6)

| | Rata-rata | Simpangan baku | Interval 95% |
|---|---|---|---|
| Silhouette K = 4 | 0,2087 | 0,0068 | 0,1930 – 0,2195 |
| Silhouette K = 5 | 0,2113 | 0,0046 | 0,2024 – 0,2197 |
| Silhouette K = 6 | 0,2131 | 0,0047 | 0,2049 – 0,2234 |
| Selisih K6 − K4 | 0,0044 | 0,0064 | −0,0056 – 0,0195 |
| Selisih K6 − K5 | 0,0018 | 0,0040 | −0,0076 – 0,0100 |
| Selisih K5 − K4 | 0,0026 | 0,0061 | −0,0061 – 0,0162 |

- K dengan Silhouette tertinggi per sampel (tanpa ambang seri): K = 6 pada 120 sampel, K = 4 pada 45, K = 5 pada 35.
- Dengan aturan K39 (seri < 0,02 → Davies-Bouldin terkecil): K = 6 pada 194 dari 200 sampel, K = 5 pada 6.

**Penilaian.** Selisih Silhouette antar K = 4/5/6 bervariasi sekitar ±0,004–0,006 (simpangan baku) hanya karena
sampel posyandu berubah, dan 98–100% selisih berpasangan berada di bawah 0,02. Jadi memperlakukan K = 4/5/6
sebagai seri memang sesuai dengan data: Silhouette tidak bisa membedakan ketiganya. Ambang 0,02 kira-kira sama
dengan batas atas interval 95% selisih (0,0195 untuk K6 − K4), atau sekitar 3 simpangan baku. Ambang ini
**cenderung longgar tetapi tidak berlebihan**; ambang sekitar 0,01 (± 2 simpangan baku) juga akan menyatakan
ketiganya seri pada sebagian besar sampel. Kesimpulan untuk konsultasi: ambang 0,02 tidak didapat dari
pengujian (bagian 6b), tetapi besarnya sejalan dengan variasi alami yang diukur sesudahnya. Pemutus
Davies-Bouldin memilih K = 6 secara konsisten (194/200). Tanpa ambang seri pun, K = 6 paling sering tertinggi
(120/200), sedangkan K = 4 hanya unggul pada seed 42.

Catatan: tanpa pengulangan inisialisasi (`n_init=1`), Silhouette berubah jauh lebih besar (sd 0,010–0,012);
`n_init=20` di produksi memang diperlukan.

### 6d. Fitur stunting, arti metrik, dan reproduksibilitas

**Kenapa tanpa fitur stunting (K41).** Pada run final, menambah rasio stunting menurunkan Silhouette K = 6 dari
0,211 menjadi 0,181 (terbaik di set eksternal hanya 0,189 pada K = 5). Nilai fitur ini sama untuk semua
posyandu dalam satu kelurahan, sehingga cluster lebih terpecah menurut wilayah daripada menurut kinerja.
Data stunting tetap dipakai di dashboard (tab stunting). Angka di tabel K41 (0,208 → 0,179) berasal dari run
sebelum K58.

**Arti metrik model terpilih.**

| Metrik | Nilai | Arti |
|---|---|---|
| Silhouette | 0,2113 | cluster terpisah, tetapi batasnya tumpang tindih (struktur lemah). Sekitar 3 kali baseline aturan (0,068) |
| Davies-Bouldin | 1,2741 | turun dari 2,188 pada baseline; cluster lebih rapat dan lebih terpisah dibanding pengelompokan aturan |
| Calinski-Harabasz | 101,7 | baseline 50 |
| ARI antar 10 seed | 0,906 | bila seed diganti, pembagiannya hampir sama |
| ARI vs baseline aturan | 0,102 | pembagian cluster sangat berbeda dari pembagian aturan manual |

**Reproduksibilitas (K51).** Uji E2E menemukan bahwa urutan baris dari surrogate key membuat K-Means (seed
sama) memberi solusi lain. Setelah data diurutkan menurut `posyandu_id`, label identik di stack utama, stack
E2E, dan stack pemulihan (0 dari 487 berbeda). Solusi alternatif yang sempat muncul punya 6 nama cluster yang
sama dan ARI 0,928 terhadap solusi terpilih.

**Perbaikan data kader (K58).** Setelah `jumlah_kader = 0` diperlakukan sebagai kosong, Silhouette naik dari
0,208 menjadi 0,211 dan ukuran cluster bergeser sedikit (120/117/90/71/59/30 → 121/117/88/71/59/31); nama
cluster tidak berubah.

## 7. Profil 6 cluster

Rata-rata skala asli (sebelum standardisasi), run `final2_tahap10__20261116`.

| Cluster | Posyandu | Prioritas | Cakupan ibu hamil | Cakupan bayi balita | Baris anomali | Alat standar baik | Kader | Kader terlatih | Ciri utama |
|---|---|---|---|---|---|---|---|---|---|
| K1 Cakupan rendah | 121 | Tinggi | 35,4% | 44,6% | 0,5% | 4,2/5 | 5,0 | 43,6% | cakupan jauh di bawah kota, padahal alat dan kader mendekati rata-rata |
| K2 Kader banyak, cakupan rendah | 31 | Tinggi | 65,0% | 49,5% | 0,5% | 2,9/5 | 8,1 | 49,7% | kader paling banyak, cakupan bayi balita tetap rendah |
| K3 Kekurangan alat antropometri | 59 | Sedang | 59,3% | 57,8% | 1,7% | 0,8/5 | 5,1 | 65,8% | hanya 0,8 dari 5 jenis alat standar dalam kondisi baik |
| K4 Pencatatan perlu diverifikasi | 71 | Sedang | 70,8% | 69,2% | 16,3% | 4,1/5 | 5,2 | 39,3% | banyak baris anomali, sehingga cakupannya belum bisa dipercaya penuh |
| K5 Cakupan baik, kader belum terlatih | 117 | Sedang | 75,2% | 71,0% | 0,4% | 4,0/5 | 5,1 | 8,7% | cakupan di atas kota, hampir semua kader belum ikut pelatihan |
| K6 Kinerja baik (percontohan) | 88 | Rendah | 76,2% | 67,5% | 0,2% | 4,1/5 | 5,0 | 89,8% | semua indikator di atas atau mendekati rata-rata kota |
| Kota | 487 | | 62,3% | 60,6% | 2,9% | 3,6/5 | 5,3 | 46,0% | |

**Cara label dan prioritas ditentukan.** Pembagian posyandu ke cluster dilakukan K-Means. Nama, tingkat
prioritas, dan rekomendasi tidak dipelajari model; ketiganya berasal dari **aturan manual yang ditulis di kode**
(`kategori_bisnis()` di `ml/clustering.py`, K48) lalu diterapkan otomatis pada setiap run. Aturan membaca
z-score rata-rata cluster terhadap rata-rata kota dan dicek berurutan; aturan pertama yang cocok dipakai:

1. anomali z ≥ 1 → Pencatatan perlu diverifikasi (Sedang)
2. alat standar z ≤ −1 → Kekurangan alat antropometri (Sedang)
3. jumlah kader z ≥ 1 dan cakupan z ≤ −0,5 → Kader banyak, cakupan rendah (Tinggi)
4. cakupan (nilai terkecil dari ibu hamil dan bayi balita) z ≤ −0,5 → Cakupan rendah (Tinggi)
5. kader terlatih z ≤ −0,5 → Cakupan baik, kader belum terlatih (Sedang)
6. semua indikator (arah baik) z ≥ −0,3 → Kinerja baik / percontohan (Rendah)
7. selain itu → Mendekati rata-rata kota (Sedang)

Prinsip tingkat: Tinggi = hasil layanan (cakupan) rendah; Sedang = masalah input atau proses (alat,
pencatatan, pelatihan) dengan cakupan tidak rendah; Rendah = tidak perlu intervensi khusus. Ambang z-score
(1; −1; −0,5; −0,3) adalah pilihan penyusun, bukan hasil optimasi. Dengan aturan ini nama tetap benar walaupun
nomor cluster berubah antar-run.

Selain label cluster, setiap posyandu mendapat skor kebutuhan (rata-rata z-score 6 fitur dengan arah dibalik),
peringkat (tingkat cluster dulu, lalu skor), dan alasan (maksimal 2 indikator dengan z ≤ −0,5) (K49).

## 8. Reproducibility

| Hal | Isi |
|---|---|
| Seed | `random_state=42` (konstanta `SEED`), `n_init=20`; stabilitas diuji dengan seed 43–52 |
| Urutan data | `ORDER BY posyandu_id` (K51) |
| Versi model | `model_id = kmeans_v2_internal_k6`; tidak ada berkas model (pickle/joblib). Model dilatih ulang setiap DAG run oleh task `train_ml`, dan run final tercatat dengan `batch_id = final2_tahap10__20261116` |
| Pustaka | Python 3.12, scikit-learn 1.9.1, pandas 3.0.5, numpy 2.5.3 (`requirements.txt`) |
| Hasil disimpan di | `mart.ml_evaluasi` (45 baris metrik semua kandidat, kolom `is_terpilih`), `mart.hasil_cluster` (cluster, label, jarak ke centroid, tingkat, skor, peringkat, alasan per posyandu), `mart.cluster_profil` (rata-rata dan z-score per fitur per cluster, karakter, rekomendasi). Ringkasan preprocessing dan metrik ditulis ke `dq.dq_log` kode ML01. Cetakan tabel: `python -m ml.laporan` → `docs/bukti/26_ml_perbandingan.txt` |
| Alur | DAG `posyandu_pipeline`: `load_dw → build_mart → train_ml → refresh_dashboard` |
| Dashboard | `dashboard/app.py` membaca `mart.hasil_cluster`, `mart.cluster_profil`, `mart.ml_evaluasi` dengan user read-only. Cache Streamlit dikunci pada `batch_id` terakhir di `mart.dashboard_refresh`, yang ditulis task `refresh_dashboard`, sehingga hasil run baru terbaca tanpa restart (K47). Filter cluster dan tab ML memakai data 2025 (K53) |

## 9. Keterbatasan model

1. **Struktur cluster lemah.** Silhouette 0,211 berarti batas antarcluster tumpang tindih. Label cocok sebagai
   alat bantu urutan pembinaan, bukan klasifikasi pasti. Posyandu di dekat batas bisa berpindah cluster bila
   data sedikit berubah.
2. **Aturan pemilihan disesuaikan setelah melihat hasil.** Syarat cluster terkecil ≥ 5% ditambahkan setelah
   percobaan pertama (K39). Alasannya kebutuhan bisnis, tetapi tetap merupakan keputusan pasca-hasil.
   Selain itu, K = 4, 5, 6 seri pada Silhouette (selisih < 0,001); K = 6 terpilih lewat pemutus Davies-Bouldin,
   sedangkan K = 5 lebih stabil antar seed (bagian 6a). Tanpa ambang seri 0,02, K = 4 yang terpilih pada seed
   produksi, dan aturan itu disusun sesudah melihat hasil percobaan pertama (bagian 6b). Uji variasi
   (bagian 6c) menunjukkan ambang itu sejalan dengan variasi alami dan K = 6 tetap terpilih pada 194 dari 200
   subsampel, tetapi pengujian itu dilakukan sesudah aturan dibuat.
3. **Label dan prioritas berbasis aturan manual.** Ambang z-score dan urutan aturan dipilih penyusun dan belum
   divalidasi dengan penilaian Dinkes.
4. **Tidak ada validasi eksternal.** Belum ada data lapangan untuk memastikan cluster "Cakupan rendah" memang
   posyandu yang paling membutuhkan pembinaan. Kesesuaian dengan baseline aturan rendah: ARI **0,102** pada
   run final (`dq.dq_log` ML01). Aturan manual hanya melihat ambang satu-dua fitur, cluster melihat kombinasi
   enam fitur, sehingga keduanya membagi posyandu dengan cara yang berbeda.
5. **Periode fitur tidak selaras.** Kinerja 2025, alat Juni 2026, kader 2026 (K42).
6. **Fitur kader kasar.** `jumlah_kader` menghitung baris, bukan orang unik (K19, K22). Cluster K2 (31 posyandu,
   6,4%) dibedakan terutama oleh jumlah kader, jadi perlu dicek lapangan sebelum dipakai untuk kebijakan.
   5 posyandu tanpa data kader diisi median (K58).
7. **Mutu data sumber.** Cakupan dihitung dari Sasaran yang ditulis posyandu; 2.073 baris anomali menunjukkan
   Sasaran tidak selalu wajar. Cluster K4 menunjukkan cakupan bisa tampak baik karena pencatatan bermasalah.
8. **Data kecil.** 487 baris dan 6 fitur; ini bukan beban big data untuk algoritma. Skalabilitas diuji terpisah
   dengan data sintetis berlabel (K59), bukan untuk menilai mutu model.
9. **Fitur eksternal tidak masuk model.** Rasio stunting tingkat kelurahan terlalu kasar untuk membedakan posyandu (K41).
10. **Posyandu baru terlalu banyak di cluster "Cakupan rendah".** 46 dari 121 posyandu K1 (38,0%) baru melapor
    sejak 2025, padahal posyandu baru hanya 18,9% dari 487 (bukti 46 bagian H). Label K1 sebagian mencerminkan
    "posyandu tahun pertama"; daftar prioritas sebaiknya dibaca terpisah untuk posyandu lama dan baru.
11. **Cakupan berubah antartahun di seluruh kota**: naik lalu turun, 68,1% → 74,2% → 60,5% → 52,1% (Jan–Agu 2023–2026, bukti 53). Model
    memakai 2025 saja, sehingga posisi relatif posyandu bisa berubah bila dilatih dengan data 2026.

## 10. Usulan jika dosen meminta model prediksi

Usulan ini belum dikerjakan. Clustering tetap menjadi model utama; model prediksi menjadi tambahan yang
memakai `mart.posyandu_profil` yang sama, dan hasilnya dapat ditampilkan berdampingan dengan label cluster.

### Opsi A (disarankan): klasifikasi "cakupan bayi balita rendah tahun berikutnya"

| Hal | Usulan |
|---|---|
| Pertanyaan bisnis | posyandu mana yang berisiko cakupan bayi balitanya rendah tahun depan, agar pembinaan dimulai lebih awal |
| Grain | posyandu × tahun |
| Target | 1 bila cakupan bayi balita tahun t+1 < 50% (ambang yang sama dengan baseline aturan), 0 bila tidak |
| Fitur | nilai tahun t: cakupan ibu hamil dan bayi balita, kelengkapan, % anomali, perubahan cakupan dari t−1 (bila ada), kecamatan; alat dan kader hanya bila periodenya bisa dipertanggungjawabkan (snapshot 2026 tidak boleh dipakai untuk memprediksi 2024 karena terjadi sesudahnya) |
| Pembagian data | menurut waktu: latih fitur 2023 → target 2024, uji fitur 2024 → target 2025 (395 posyandu per pasangan tahun; posyandu baru 2025 tidak punya riwayat). Jumlah pasti dan proporsi kelas: bagian 10c |
| Baseline | "rendah tahun ini → rendah tahun depan" (persistensi) |
| Kandidat | Logistic Regression (mudah dijelaskan) dan Random Forest/Gradient Boosting, dengan `class_weight` bila kelas tidak seimbang |
| Metrik | recall kelas "rendah" (posyandu berisiko yang tertangkap), precision, F1, PR-AUC; dibandingkan dengan baseline persistensi |
| Risiko | data kecil (ratusan baris); kategori layanan berubah antartahun (K42) sehingga pola 2023→2024 belum tentu berlaku untuk 2024→2025; model bisa tidak lebih baik dari baseline persistensi, dan itu harus dilaporkan apa adanya |

### Opsi B: klasifikasi "laporan bulan depan bertanda anomali"

| Hal | Usulan |
|---|---|
| Pertanyaan bisnis | posyandu mana yang perlu diverifikasi puskesmas sebelum laporan bulan depan masuk |
| Grain | posyandu × bulan (dari `mart.kunjungan_posyandu_bulanan`) |
| Target | 1 bila bulan m+1 punya minimal satu baris Terlapor dengan `flag_anomali > 0` |
| Fitur | jumlah anomali 3 dan 6 bulan terakhir, perubahan Sasaran antarbulan, jumlah bulan terlapor, kecamatan |
| Pembagian data | menurut waktu (misalnya latih 2023–2024, uji 2025) |
| Baseline | "bulan lalu anomali → bulan depan anomali" |
| Metrik | PR-AUC, recall, precision (kelas positif jarang: 4,9–10,4% per tahun pada grain posyandu × bulan, bagian 10c) |
| Risiko | target berasal dari aturan T09 kita sendiri, sehingga model belajar meniru aturan; A3 memakai median tahun yang sama sehingga fitur harus disusun hati-hati agar tidak bocor informasi masa depan; kelas sangat tidak seimbang |

Forecasting cakupan bulanan tetap tidak disarankan (K04): deret pendek, kategori berubah, 2026 belum lengkap.

### 10c. Cek kelayakan dari data nyata (22 Nov 2026)

Dihitung dengan query SELECT ke `dw.fact_kunjungan_bulanan` (tabel sementara, tidak ada yang ditulis ke
database); keluaran lengkap di `docs/bukti/45_ml01_k456_kelayakan_prediksi.txt`. Tidak ada model yang dilatih. Cakupan memakai filter KPI K38. "Baseline persistensi" = menebak
tahun/bulan depan sama dengan sekarang; angkanya ditampilkan karena model prediksi harus mengalahkannya.

**Kelengkapan 2026** (posyandu Terlapor dari 490 per bulan):

| Bulan | Jan | Feb | Mar | Apr | Mei | Jun | Jul | Agu | Sep | Okt–Des |
|---|---|---|---|---|---|---|---|---|---|---|
| Terlapor | 467 | 465 | 470 | 469 | 468 | 472 | 465 | 431 | 191 | 0 |

Januari sampai Juli lengkap (95–96%), Agustus 88%, September baru 39%. Data uji dari 2026 hanya layak memakai
**Januari–Agustus**; September sebaiknya dibuang atau dilaporkan terpisah. Sejak 22 Nov 2026 dashboard menandai
bulan dengan pelaporan < 80% sebagai "data belum lengkap" (K66).

**Opsi A (posyandu × tahun, target cakupan bayi balita < 50%)**

| Tahun | Posyandu dengan cakupan bayi balita | Positif (< 50%) | Proporsi positif |
|---|---|---|---|
| 2023 | 395 | 39 | 9,9% |
| 2024 | 395 | 13 | 3,3% |
| 2025 | 487 | 126 | 25,9% |
| 2026 (Jan–Sep, sebagian) | 482 | 202 | 41,9% |

| Pasangan fitur → target | Baris | Positif | Proporsi | Baseline persistensi: recall | precision |
|---|---|---|---|---|---|
| 2023 → 2024 | 395 | 13 | 3,3% | 8/13 = 61,5% | 8/39 = 20,5% |
| 2024 → 2025 | 395 | 79 | 20,0% | 8/79 = 10,1% | 8/13 = 61,5% |
| 2025 → 2026 (Jan–Agu kedua sisi) | 480 | 196 | 40,8% | 94/196 = 48,0% | 94/116 = 81,0% |

Penilaian:
- Jumlah baris cukup untuk model sederhana (latih 395 atau 790 bila dua pasangan digabung, uji 480), tetapi
  kelas positif di data latih sedikit: 13 (2023→2024) atau 92 bila digabung.
- **Proporsi positif bergeser tajam**: 3,3% → 20,0% → 40,8%. Ini drift berat; model yang dilatih pada tahun
  dengan sedikit posyandu bercakupan rendah akan meremehkan risiko pada 2026.
- **Asal pergeseran sudah ditelusuri (22 Nov 2026, bukti 46)**. Hasilnya: pergeseran ada di data laporan, bukan
  efek cara hitung.
  - KPI hanya menjumlahkan bulan yang benar-benar dilaporkan, jadi sasaran dan cakupan selalu dari bulan yang
    sama. Hampir tidak ada baris bersasaran tetapi bercakupan 0 (0–2 baris per bulan).
  - Pada bulan yang sama (Jan–Agu), cakupan kota 68,1% (2023) → 74,2% (2024) → 60,5% (2025) → 52,1% (2026),
    dan posyandu < 50%: 8,4% → 2,5% → 23,8% → 41,1%. Jadi naik dulu, lalu turun (bukti 53).
  - 92 posyandu baru 2025 bercakupan lebih rendah (47,3% Jan–Agu 2025), tetapi hanya sebagian penyebab: 388
    posyandu yang sama di keempat tahun berpola sama, 68,0% → 74,1% → 63,0% → 53,8%. Kelima kecamatan juga.
  - Rata-rata per bulan (Jan–Agu 2023/2024/2025/2026): sasaran 26,1 / 24,4 / 23,5 / 25,7 ribu, sedangkan balita
    ditimbang 17,8 / 18,1 / 14,2 / 13,4 ribu.
  - "% Dilayani" yang tertulis di berkas sumber turun dengan pola yang sama (median 71,1% → 74,7% → 63,3% → 54,8%),
    dan Q04 (total staging = total fakta) lolos. Jadi penurunan bukan akibat transform.
  - Apakah ini penurunan kunjungan nyata atau perubahan cara pengisian laporan **tidak bisa dipastikan dari
    data**; perlu konfirmasi Dinkes.
- Akibatnya bagi opsi A: target berambang tetap 50% ikut bergeser bersama tren kota. Target relatif (peringkat
  dalam tahun yang sama) lebih masuk akal bila opsi ini dikerjakan.
- 92 posyandu baru 2025 tidak punya riwayat 2024, sehingga hanya ikut pasangan 2025 → 2026.
- Bila tetap dikerjakan, target relatif (misalnya "masuk 25% terbawah kota tahun depan") lebih tahan terhadap
  pergeseran level cakupan daripada ambang tetap 50%. Ini usulan, belum diuji.

**Opsi B (posyandu × bulan, target bulan depan ada baris beranomali)**

Sampel = pasangan bulan m dan m+1 yang sama-sama Terlapor (lintas tahun ikut dihitung).

| Tahun bulan target | Baris | Positif | Proporsi | Positif karena A3 | Baseline persistensi: recall | precision |
|---|---|---|---|---|---|---|
| 2023 | 4.269 | 216 | 5,1% | 5 | 162/216 = 75,0% | 162/226 = 71,7% |
| 2024 | 4.719 | 229 | 4,9% | 7 | 174/229 = 76,0% | 174/222 = 78,4% |
| 2025 | 5.720 | 496 | 8,7% | 254 | 346/496 = 69,8% | 346/429 = 80,7% |
| 2026 (target Jan–Sep) | 3.860 | 403 | 10,4% | 22 | 231/403 = 57,3% | 231/448 = 51,6% |

Penilaian:
- Baris jauh lebih banyak (latih 2023–2024: 8.988 baris, 445 positif = 5,0%; uji 2025: 5.720 baris), tetapi
  kelas positif jarang sehingga PR-AUC dan recall lebih bermakna daripada akurasi.
- **Baseline persistensi sudah kuat** (recall 70–76%, precision 72–81% pada 2023–2025). Anomali cenderung
  berulang pada posyandu yang sama, jadi model harus mengalahkan angka ini agar layak dipakai.
- **Definisi label tidak stabil antartahun**: anomali A3 menyumbang 254 positif pada 2025 tetapi hanya 5–22 pada
  tahun lain. A3 memakai median tahun yang sama, sehingga label 2026 (tahun belum lengkap) masih bisa berubah
  setelah data Oktober–Desember masuk, dan fitur yang memakai median tahun berjalan membocorkan informasi masa depan.
- 2026 sebagai data uji: Januari–Agustus layak, tetapi persistensi turun tajam (precision 51,6%), tanda pola
  2026 berbeda dari tahun sebelumnya. Penyebab turunnya persistensi anomali **belum ditelusuri** (penelusuran
  22 Nov 2026 hanya mencakup penurunan cakupan, opsi A). Salah satu dugaan yang perlu dicek: A3 dihitung dari
  median tahun berjalan yang belum lengkap.

**Kesimpulan kelayakan.** Kedua opsi bisa dibuat dari data yang ada, tetapi keduanya berisiko: opsi A
terhambat drift proporsi positif dan sedikitnya kelas positif di data latih; opsi B punya data cukup tetapi
labelnya buatan aturan T09 dan baseline sederhana sudah kuat. Bila dosen meminta model prediksi, opsi B lebih
aman dari sisi jumlah data (latih 2023–2024, uji 2025, uji tambahan 2026 Jan–Agu), dengan syarat fitur hanya
memakai bulan-bulan sebelum m+1 dan hasilnya selalu dibandingkan dengan baseline persistensi. Opsi A layak
bila targetnya dibuat relatif.

## 11. Kalimat untuk kolom "Metode/Model Analitik"

**Semua model pada run final** (`mart.ml_evaluasi`, 45 baris, dibaca 22 Nov 2026; isinya sama dengan run
`final2_tahap10__20261116`):

| Algoritma | Pengaturan | Nilai K | Set fitur | Jumlah |
|---|---|---|---|---|
| Baseline berbasis aturan | 3 kelompok tetap (Prioritas tinggi / Perlu perhatian / Baik) | 3 | v1, v2, v2 + stunting | 3 |
| K-Means | `n_init=20`, `random_state=42` | 2, 3, 4, 5, 6, 7, 8 | v1, v2, v2 + stunting | 21 |
| Agglomerative | linkage ward (deterministik) | 2, 3, 4, 5, 6, 7, 8 | v1, v2, v2 + stunting | 21 |
| **Total** | | | | **45** |

Hanya K 3–6 yang boleh terpilih (K39). Semua model dievaluasi dengan Silhouette, Davies-Bouldin,
Calinski-Harabasz, ukuran cluster terkecil; K-Means juga dengan inertia dan stabilitas ARI antar 10 seed.
Algoritma lain (DBSCAN, Gaussian Mixture, dan sebagainya) **tidak** diuji.

**Kalimat usulan (diperbarui 4 Des 2026 sesuai hasil konsultasi dosen, K68):**

Clustering (unsupervised learning); baseline: pengelompokan berbasis aturan (3 kelompok), model: K-Means dengan 6 fitur internal, jumlah cluster dipilih dari K = 3–6 berdasarkan Silhouette, Davies-Bouldin, stabilitas antar seed, dan kejelasan tindakan tiap cluster; (model terpilih: K-Means K = 6, Silhouette 0,211, Davies-Bouldin 1,274).
