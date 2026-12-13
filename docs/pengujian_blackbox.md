# Pengujian Black Box Dashboard

Dokumen ini mencatat pengujian black box pada dashboard Streamlit (http://127.0.0.1:8501).

- **Run pertama (temuan):** 12 Des 2026, 16.03 WITA: 25 dari 27 berhasil, BB25 dan BB26 gagal.
- **Run ulang setelah perbaikan:** 13 Des 2026, 15.00 WITA (07.00 UTC): **27 dari 27 berhasil**, dengan skrip uji yang sama tanpa perubahan.
- **Data yang diuji:** batch `scheduled__2026-12-09T18:00:00+00:00`.
- **Ruang lingkup:** pengujian tidak mengubah data maupun model. Perbaikan BB25 dan BB26 hanya mengubah tampilan di `dashboard/app.py` (K77).

## 1. Cara pengujian

Pengujian dilakukan dari sisi pengguna. Penguji membuka dashboard di browser, mengklik tab, memilih filter, menggeser slider, membuka panel, dan mengunduh CSV. Hasil yang tampil kemudian dibandingkan dengan hasil yang diharapkan. Penguji tidak melihat isi kode dashboard untuk menentukan lulus atau gagal.

Pengujian memakai empat komponen:

| Komponen | Isi |
|---|---|
| Nilai harapan (oracle) | [tests/blackbox_oracle.sql](../tests/blackbox_oracle.sql): query langsung ke DWH (`dw.fact_kunjungan_bulanan` dan dimensinya) serta keluaran model (`mart.hasil_cluster`, `mart.ml_evaluasi`), tanpa memakai kode dashboard. Hasilnya ada di `docs/bukti/blackbox/00_oracle_dwh.txt` |
| Uji antarmuka | [tests/uji_blackbox_dashboard.py](../tests/uji_blackbox_dashboard.py): browser Chromium dikendalikan Playwright di container `screenshot`. Setiap kasus dibuka di sesi baru |
| Uji akun baca-saja | [tests/uji_blackbox_readonly.py](../tests/uji_blackbox_readonly.py): percobaan menulis lewat koneksi `dashboard_ro` yang dipakai dashboard. Setiap percobaan di-rollback |
| Menjalankan semuanya | `bash tests/uji_blackbox.sh` (stack harus hidup), sekitar 6 menit |

**Privasi.** Dashboard dibuka dengan `?samarkan=1`, sehingga nama posyandu di screenshot dan di CSV unduhan diganti nomor (misalnya "Posyandu 374"). CSV unduhan hanya diperiksa di dalam container dan tidak disimpan. Screenshot tidak memuat data kader, kata sandi, atau isi `.env`.

Semua bukti ada di [docs/bukti/blackbox/](bukti/blackbox/):

- hasil lengkap uji antarmuka: `01_hasil_uji_ui.txt`;
- hasil uji akun baca-saja: `02_hasil_uji_readonly.txt`;
- screenshot `BBnn_*.png`.

## 2. Ringkasan hasil

| Jumlah kasus uji | Berhasil | Gagal |
|---:|---:|---:|
| **27** | **27** | **0** |

| Kasus | Hasil |
|---|---|
| BB01–BB24 (fungsi: tab, filter, data kosong, ML, daftar prioritas, CSV, tren, insight, kecocokan angka) | semua berhasil |
| BB27 (akun read-only) | berhasil: 7 dari 7 percobaan tulis ditolak database |
| BB25, BB26 (tampilan) | berhasil setelah perbaikan 13 Des 2026; pada run 12 Des keduanya gagal (lihat bagian 4) |

Setiap angka yang diperiksa cocok dengan query DWH. Contohnya cakupan bayi balita 2025: 58,7% di kartu KPI dan 58,7% dari DWH; kelima kecamatan juga sama.

## 3. Tabel kasus uji

| ID | Fitur/Tab | Skenario uji | Langkah/input | Hasil yang diharapkan | Hasil aktual | Status | Bukti |
|---|---|---|---|---|---|---|---|
| BB01 | Halaman utama | Dashboard terbuka | Buka dashboard tanpa filter | Judul tampil; keterangan "Kota Banjarmasin · Jan–Des 2025 · 487 posyandu"; tidak ada error | Sesuai harapan, error 0 | Berhasil | BB01_halaman_awal.png |
| BB02 | Semua tab | Lima tab terbuka dan berisi | Klik kelima tab satu per satu | Setiap tab berisi grafik atau tabel; tidak ada error | Ringkasan 1 grafik; Tren 3 grafik, 1 tabel; ML 4 grafik, 2 tabel; Stunting 1 grafik, 1 tabel; Kualitas 2 grafik, 3 tabel; error 0 | Berhasil | BB02_tab1–5.png |
| BB03 | Filter tahun | Tahun 2023 | Tahun = 2023 | Jan–Des 2023, 395 posyandu; cakupan bayi balita 68,5% (DWH) | Jan–Des 2023, 395 posyandu; 68,5% | Berhasil | BB03_tahun_2023.png |
| BB04 | Filter tahun | Tahun 2024 | Tahun = 2024 | Jan–Des 2024, 395 posyandu | Jan–Des 2024, 395 posyandu; 74,4% | Berhasil | BB04_tahun_2024.png |
| BB05 | Filter tahun | Tahun 2025 | Tahun = 2025 | Jan–Des 2025, 487 posyandu | Jan–Des 2025, 487 posyandu; 58,7% | Berhasil | BB05_tahun_2025.png |
| BB06 | Filter tahun | Tahun 2026, data belum lengkap | Tahun = 2026; lihat Ringkasan dan Tren | Jan–Sep 2026, 490 posyandu; label KPI bertanda *; catatan "belum lengkap"; September diarsir "belum lengkap (39%)" | Semua tampil: tanda *, 3 catatan, arsiran September 39% di 2 grafik, keterangan "tahun ini: Sep" | Berhasil | BB06_2026_ringkasan.png, BB06_2026_tren.png |
| BB07 | Filter kecamatan | Satu kecamatan | Kecamatan = Banjarmasin Utara | 101 posyandu; cakupan 58,8% (DWH); grafik berganti per puskesmas | 101 posyandu; 58,8%; grafik "Cakupan bayi balita per puskesmas" | Berhasil | BB07_kecamatan_utara.png |
| BB08 | Filter puskesmas | Satu puskesmas | Puskesmas = Teluk Dalam | 17 posyandu | 17 posyandu, error 0 | Berhasil | BB08_puskesmas_teluk_dalam.png |
| BB09 | Filter cluster | Satu cluster | Cluster = K1 Cakupan rendah | 121 posyandu, "1 cluster dipilih" | 121 posyandu, 1 cluster dipilih | Berhasil | BB09_cluster_k1.png |
| BB10 | Filter kombinasi | Kecamatan dan cluster | Banjarmasin Utara + K1 | 14 posyandu (irisan) | 14 posyandu | Berhasil | BB10_utara_k1.png |
| BB11 | Filter kombinasi | Pilihan puskesmas mengikuti kecamatan | Banjarmasin Utara, lalu buka daftar Puskesmas | Hanya 5 puskesmas Banjarmasin Utara | 5 pilihan: Alalak Selatan, Alalak Tengah, Kayu Tangi, Sei Jingah, Sungai Andai | Berhasil | - |
| BB12 | Data kosong | Tahun dan cluster tanpa data | Tahun 2025 + "Belum dicluster (baru 2026)" | Pesan "Tidak ada data untuk kombinasi filter ini."; tidak ada error | Pesan tampil 1 kali, error 0 | Berhasil | BB12_kosong_belum_dicluster.png |
| BB13 | Data kosong | Puskesmas dan cluster tanpa data | 9 Nopember + K2 | Pesan yang sama; tidak ada error | Pesan tampil 1 kali, error 0 | Berhasil | BB13_kosong_9nopember_k2.png |
| BB14 | Tab ML | Kartu metrik dan kotak info | Buka tab Posyandu prioritas (ML) | K-Means 6 cluster; Silhouette 0,211 dengan baseline 0,068; DBI 1,274; stabilitas 0,91; kotak info tampil | Semua sesuai | Berhasil | BB14_tab_ml_kartu.png |
| BB15 | Tab ML | Grafik cluster | Gulir ke Profil cluster | Batang K1–K6 = 121/31/59/71/117/88 (mart.hasil_cluster); heatmap tampil | 121/31/59/71/117/88 (total 487); heatmap tampil | Berhasil | BB15_profil_cluster.png |
| BB16 | Tab ML | Panel "Alasan memilih K = 6" | Klik panel | Panel terbuka: 4 poin dan 2 grafik per K | 4 poin, 2 grafik, memuat Silhouette 0,211 dan baseline 0,068 | Berhasil | BB16_alasan_k.png |
| BB17 | Daftar prioritas | Tampilan awal | Tanpa mengubah apa pun | Tingkat Tinggi; kartu 152; tabel 25 baris; nama tersamar | Kartu 152; 25 baris; nama tersamar | Berhasil | BB17_daftar_awal.png |
| BB18 | Daftar prioritas | Ganti tingkat prioritas | Tambah Sedang; lalu hapus semua tingkat | Tinggi + Sedang = 399; tanpa tingkat = 0 dan tabel kosong tanpa error | 399; lalu 0 dengan tabel "empty", error 0 | Berhasil | BB18_tinggi_sedang.png, BB18_tanpa_tingkat.png |
| BB19 | Daftar prioritas | Ganti jumlah baris | Geser slider 25 → 50 | Slider 50; tabel 50 baris | Slider 50; 50 baris | Berhasil | BB19_slider_50.png |
| BB20 | Unduh CSV | Tombol "Unduh daftar (CSV)" | Klik tombol (tingkat Tinggi) | posyandu_prioritas.csv terunduh; 152 baris = kartu; kolom dan isi sama dengan tabel; nama tersamar | Terunduh; 152 baris, 10 kolom; 8 kolom yang tampil sama urutannya; 12 baris yang dirender sama sel demi sel; nama tersamar | Berhasil | - |
| BB21 | Tab Tren | Grafik antartahun | Buka tab Tren cakupan | Grafik tampil; 68,1 / 74,2 / 60,5 / 52,1% (DWH, Jan–Agu) | 68,1 / 74,2 / 60,5 / 52,1% | Berhasil | BB21_tren_antartahun.png |
| BB22 | Insight | Judul insight 1 mengikuti filter | Tanpa filter; Puskesmas 9 Nopember; Puskesmas Pekauman | Pola dari tren DWH: kota "tertinggi pada 2024, lalu turun sampai 2026"; 9 Nopember "berubah antartahun"; Pekauman "tertinggi pada 2023, lalu turun sampai 2026" | Ketiga judul sesuai | Berhasil | BB22_insight_9nopember.png |
| BB23 | Insight | Isi insight dihitung ulang | Kecamatan = Banjarmasin Selatan | Angka di kalimat temuan insight 1 berubah | Kota 68,1 / 74,2 / 60,5 / 52,1%; Selatan 68,3 / 77,4 / 70,4 / 55,7% | Berhasil | BB23_insight_selatan.png |
| BB24 | Kecocokan angka | KPI dashboard = query DWH | Tahun 2025, Bayi Balita; bandingkan dengan oracle | Kartu 58,7%; lima kecamatan sama dengan DWH | Kartu 58,7%; Barat 56,8, Selatan 67,1, Tengah 54,4, Timur 52,4, Utara 58,8; semua sama | Berhasil | BB24_kpi_vs_dwh.png |
| BB25 | Tampilan grafik | Label angka batang utuh | Buka kelima tab; periksa label terhadap batas area grafik | Tidak ada label terpotong | Tidak ada label terpotong; label tampil 121, 117, 523, dan 28.037 (run 12 Des: 4 label di 3 grafik terpotong) | Berhasil | BB15_profil_cluster.png, BB02_tab5.png |
| BB26 | Tampilan tabel | Format angka tabel Kualitas data | Tab Kualitas data, tabel per kecamatan | Format Indonesia seperti bagian lain (6.246; 5,9%) | Tidak ada desimal titik dan tidak ada angka ribuan tanpa pemisah; tampil 6.246 dan 5,9% (run 12 Des: 6246 dan 5.9%) | Berhasil | BB26_format_tabel_kualitas.png |
| BB27 | Keamanan akses | Akun dashboard read-only | 7 percobaan tulis lewat `dashboard_ro`: INSERT, UPDATE, DELETE, TRUNCATE, CREATE, DROP, dan mematikan read-only lalu INSERT | Semua ditolak; SELECT tetap jalan; data tidak berubah | 6 ditolak "read-only transaction"; percobaan mematikan read-only ditolak "permission denied"; SELECT 487 baris; tidak ada data tertulis | Berhasil | 02_hasil_uji_readonly.txt |

## 4. Kasus yang gagal pada run 12 Des dan perbaikannya

Pada run 12 Des kedua kegagalan sengaja belum diperbaiki, sesuai permintaan saat itu. Pada 13 Des 2026 pemilik meminta perbaikan; perbaikan diterapkan (K77) lalu seluruh 27 kasus diuji ulang dengan `bash tests/uji_blackbox.sh` tanpa mengubah skrip uji. Bukti run 12 Des disimpan di [bukti/blackbox/sebelum_perbaikan_12des/](bukti/blackbox/sebelum_perbaikan_12des/).

### BB25: label angka di ujung batang terpotong

**Dampak.** Pembaca bisa salah membaca angka. Contohnya, jumlah posyandu K1 terbaca "12", padahal 121. Nilai di data grafik tetap benar.

**Penyebab** (ditemukan dengan membaca kode, tanpa mengubahnya):
- Di [dashboard/app.py:70](../dashboard/app.py#L70), pengaturan `margin=dict(l=8, r=40, t=48 if judul else 12, b=8)` ikut masuk ke dalam komentar `# desimal koma, ribuan titik`. Akibatnya margin yang dimaksud tidak pernah diterapkan.
- Kesalahan ini terjadi saat penataan ulang tampilan 10 Des 2026 (K74): baris baru hilang ketika kode diedit lewat heredoc.
- Label grafik batang memakai `textposition="outside"`, padahal sumbu tidak menyisakan ruang untuk label di ujung batang terpanjang.

**Usulan (12 Des):**
1. Pindahkan `margin=...` ke baris tersendiri agar tidak lagi menjadi komentar.
2. Pada grafik batang horizontal, perlebar sumbu x sekitar 15% dari nilai maksimum (`fig.update_xaxes(range=[0, maks * 1.15])`), atau naikkan margin kanan.
3. Format label dengan pemisah ribuan (`texttemplate="%{x:,}"`, karena `separators=",."` sudah diatur), sehingga 28037 tampil "28.037".

**Perbaikan yang diterapkan (13 Des):** `margin=` dipindah ke baris sendiri di fungsi `rapikan()`; fungsi baru `label_batang_luar()` dipakai oleh tiga grafik batang horizontal (Jumlah posyandu, Laporan janggal per jenis, Status data) untuk memperpanjang sumbu x 20% dari nilai terbesar dan memformat label `%{x:,.0f}` (28.037). **Hasil uji ulang:** berhasil, tidak ada label yang melewati area grafik. Karena kasus berhasil, skrip tidak lagi membuat screenshot BB25; tampilan sesudah perbaikan terlihat pada BB15_profil_cluster.png dan BB02_tab5.png (potongan untuk laporan: sesudah_perbaikan_kualitas_data.png).

### BB26: format angka tabel Kualitas data tidak konsisten

**Dampak.** Pada tabel "Laporan janggal per kecamatan", angka "5.9%" bisa terbaca 59%, karena bagian dashboard lain memakai koma desimal.

**Penyebab:**
- Kolom "Porsi janggal" memakai `ProgressColumn(format="%.1f%%")`, yaitu format printf yang selalu bertitik.
- Kolom "Baris terlapor" dan "Baris janggal" tidak diberi format.

**Usulan (12 Des):** Ubah persen menjadi teks berformat Indonesia (misalnya fungsi `fmt()` yang sudah ada) dan tampilkan bilah progres di kolom terpisah, atau beri `NumberColumn(format="localized")` bila versi Streamlit mendukung. Kolom jumlah baris diberi pemisah ribuan.

**Perbaikan yang diterapkan (13 Des):** ketiga kolom angka ditampilkan sebagai teks dari fungsi `fmt()` (6.246; 5,9%). Format `localized` tidak dipakai karena hasilnya mengikuti bahasa browser, sehingga bisa tetap bertitik desimal. **Konsekuensi yang perlu diketahui:** bilah progres pada kolom "Porsi janggal" hilang, angka rata kiri, dan klik judul kolom sekarang mengurutkan secara teks, bukan angka. Urutan awal tetap dari porsi janggal terbesar. **Hasil uji ulang:** berhasil.

## 5. Catatan pengamatan (tidak dihitung gagal)

1. **Teks insight 1 untuk pola naik.** Pada filter Puskesmas 9 Nopember (BB22), judul insight 1 sudah benar berubah menjadi "berubah antartahun", dan cakupannya memang naik (63,8% → 69,0%). Namun kalimat dampak dan tindakannya tetap kalimat umum, yaitu "Bila kunjungan memang berkurang…" dan "mencocokkan register … laporan 2024–2026". **Usulan:** sesuaikan kalimat dampak dan tindakan dengan arah tren (naik atau turun) dan tahun puncaknya.
2. **CSV berisi semua baris.** Tombol unduh menghasilkan semua posyandu pada tingkat terpilih (152 baris), bukan hanya baris yang tampil di tabel (25). Bagi dinas ini berguna, tetapi tidak tertulis di layar. **Usulan:** ubah label tombol menjadi "Unduh semua (152) posyandu (CSV)" atau tambahkan keterangan.
3. **Sumbu grafik memakai singkatan Inggris.** Grafik Status data memakai "10k, 20k". Ini kecil, tetapi tidak konsisten dengan format Indonesia. Belum diperbaiki karena tidak termasuk permintaan 13 Des.

## 6. Catatan pelaksanaan (apa adanya)

**Run pertama.** Run pertama menghasilkan 16 berhasil dan 8 gagal. Setelah ditelusuri, 6 kegagalan berasal dari skrip uji, bukan dari dashboard:

| Masalah skrip uji | Perbaikan |
|---|---|
| Daftar opsi puskesmas hanya merender ±10 baris, jadi "Teluk Dalam" dan "Pekauman" tidak bisa diklik | Mengetik nama seperti pengguna |
| Opsi "Select all" ikut terhitung | Opsi bantu tidak dihitung |
| Data grafik Plotly tersimpan dalam bentuk terenkode | Membaca nilai yang sudah didekode |
| Baris placeholder "empty" ikut terhitung sebagai baris tabel | Placeholder dikenali sebagai tabel kosong |
| Tabel hanya merender kolom yang terlihat di layar | Membandingkan kolom yang tampil |

Dua kegagalan lain berasal dari dashboard, yaitu BB25 dan BB26. Keduanya ditemukan saat memeriksa screenshot, lalu dijadikan kasus uji otomatis.

**Run 12 Des.** Run ini dijalankan sekali penuh setelah skrip diperbaiki dan menghasilkan 25 berhasil, 2 gagal (BB25, BB26).

**Run 13 Des (setelah perbaikan dashboard).** Run pertama terputus karena laptop dimatikan; run kedua dijalankan penuh dari awal dengan skrip yang sama dan menghasilkan 27 dari 27 berhasil. Tabel di bagian 3 berasal dari run ini.

**Batasan pengujian:**
- Uji dilakukan di satu browser (Chromium) dengan layar 1600 × 1100 piksel.
- Tampilan ponsel dan browser lain belum diuji.
- Uji beban (banyak pengguna serentak) tidak termasuk pengujian ini.

## 7. Untuk laporan dan presentasi

- **Laporan:** sub-subbab "Pengujian Black Box Dashboard" di bawah 3.11 Pengujian Sistem, berisi ringkasan, tabel per kelompok fitur, riwayat temuan BB25/BB26 dan perbaikannya, serta gambar sebelum dan sesudah perbaikan. Tabel lengkap 27 kasus ada di Lampiran 11. Tabel lampiran dibaca otomatis dari tabel bagian 3 dokumen ini oleh `docs/laporan/generator/laporan.js`.
- **Presentasi:** satu baris ringkasan di slide 9 (Dashboard BI Final), karena pengujian ini menguji dashboard tersebut. Jumlah slide tetap 10.
