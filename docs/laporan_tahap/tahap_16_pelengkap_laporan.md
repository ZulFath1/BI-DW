# Tahap 16 — Pelengkap laporan UAS (13 Des 2026)

Data dan model tidak diubah. DWH tetap pada batch `scheduled__2026-12-09T18:00:00+00:00`, dan model tetap K-Means K=6
dengan Silhouette 0,2113 dan DBI 1,274. Yang berubah hanya kode tampilan dashboard, generator laporan/PPT, dokumen, dan bukti.

## 1. Pekerjaan per butir

| Butir | Hasil | Berkas |
|---|---|---|
| 1 BB25/BB26 | Margin dipindah ke baris sendiri, helper `label_batang_luar` (sumbu +20 %, pemisah ribuan), tabel kualitas data diformat Indonesia. Uji ulang dengan skrip yang sama: **27 dari 27 berhasil** (26 UI + BB27 read-only 7/7 tulis ditolak). Subbab 3.11, tabel ringkasan uji, Lampiran 11, Saran, dan slide 9 diperbarui | `dashboard/app.py`, `docs/pengujian_blackbox.md`, `docs/bukti/blackbox/*` |
| 2 Kutipan | 19 pustaka, semuanya dikutip di teks (APA). Enam pustaka baru sudah diverifikasi, dan dua dokumen ditandai belum diverifikasi (K78) | `laporan.js`, `docs/KEPUTUSAN.md` |
| 3 Kata Pengantar | Ditambahkan setelah halaman scan | `laporan.js` |
| 4 Rumus | Persamaan 2.1–2.6 (Euclid, J, μk, s(i), S, DBI) beserta arti simbol, di 2.12 | `laporan.js` |
| 5 Diagram Bab II | ERD dipindah ke 2.9 (Gambar 2.3), alur ETL + quality gate (Gambar 2.2), alur backup/DR (Gambar 2.4) | `diagram.js`, `docs/diagram/alur_*.png` |
| 6 Rumusan | Empat rumusan terukur (ke-4: batas volume dan bottleneck), empat tujuan, dan Kesimpulan 5.1 menjawab dengan angka. Rumusan 4 hanya **terjawab sebagian** | `laporan.js` |
| 7 Drift | 4.7 "Analisis data drift 2023 sampai 2026" + Tabel 4.7 dari bukti 61 | `laporan.js` |
| 8 psql | Lampiran 7: daftar 12 tabel dw (115.871 baris). Lampiran 6: uji `dashboard_ro` (baca boleh, 5 tulis ditolak) | `sql/validasi/06_*.sql`, `07_*.sql`, `tests/render_psql_png.py`, `docs/bukti/63_*`, `64_*` |
| 9 Scan | Halaman i dan ii berisi kotak [TEMPEL SCAN ...] | `laporan.js` |
| 10 Judul | Konstanta `JUDUL` sama di laporan (sampul, metadata) dan PPT (slide 1, metadata) | `laporan.js`, `ppt.js` |

## 2. Hasil uji dan pemeriksaan

- Black box: 27/27 berhasil (run 13 Des 2026 pukul 15.00 WITA). Bukti sebelum perbaikan ada di `docs/bukti/blackbox/sebelum_perbaikan_12des/`.
- Laporan dibuat ulang menjadi 48 halaman. Daftar isi, tabel, dan gambar diperbarui Word. Halaman berikut diperiksa visual: sampul, scan, 2.6, 2.11–2.12, 3.11, 4.7, dan Lampiran 7. PPT slide 1 dan 9 juga diperiksa.
- Konsekuensi perbaikan BB26: bilah progres pada kolom porsi hilang, dan klik judul kolom mengurutkan sebagai teks. Tabel sudah diurutkan dari persen terbesar.

## 3. Keterbatasan yang jujur

- Angka "raw 17 objek 26,95 MB / DB 176 MB" pada 1.7/3.4 berasal dari pengukuran lama dan tidak diukur ulang pada tahap ini.
- Belum ditemukan artikel jurnal Indonesia tentang posyandu/stunting yang DOI-nya terverifikasi. Pustaka posyandu memakai dokumen resmi.
- Label sumbu "10k, 20k" pada grafik dashboard belum diubah (observasi 3, dicatat di Saran).

## 4. Pertanyaan demo yang mungkin muncul

1. *Kenapa label terpotong padahal angkanya benar?* Margin grafik tidak sengaja masuk komentar, sehingga label di luar batang terpotong. Datanya tidak berubah, jadi perbaikannya hanya pada kode tampilan, lalu diuji ulang dengan skrip yang sama.
2. *Apa arti DBI 1,274?* Rata-rata rasio sebaran dalam cluster terhadap jarak antarpusat untuk pasangan cluster yang paling mirip. Makin kecil makin baik, dan baseline-nya 2,188.
3. *Drift sebesar itu, apakah model masih layak?* Sebagian drift berasal dari perubahan cara pelaporan pada 2025. Model perlu dilatih ulang setelah data 2026 lengkap, dengan pemicu PSI > 0,25.
4. *Bagaimana membuktikan dashboard tidak bisa menulis?* Lampiran 6: `dashboard_ro` ditolak oleh transaksi read-only. Setelah read-only dimatikan pun, tetap ditolak karena tidak punya hak (permission denied).

## 5. Butuh tindakan pemilik

- Tempel scan lembar persetujuan dan lembar konsultasi pada halaman i dan ii, lalu perbarui daftar isi (klik kanan → Update Field).
- Cek sendiri dua dokumen yang belum diverifikasi (K78): Permendagri 13/2024 tentang Posyandu dan KMK HK.01.07/MENKES/51/2022. Keduanya tidak dikutip di laporan.
- `.gitignore` mengabaikan `*.docx`. Bila laporan Word ingin masuk repo, pakai `git add -f`. Untuk pengumpulan cukup PDF (`docs/laporan/*.pdf` dikecualikan).

## 6. Untuk pemilik (git)

Berkas siap di-commit:

```
dashboard/app.py
docs/pengujian_blackbox.md
docs/bukti/blackbox/   (PNG/txt run 13 Des, sebelum_perbaikan_12des/, sesudah_perbaikan_kualitas_data.png)
docs/bukti/40_dashboard_1.png ... 44_dashboard_5.png
docs/bukti/63_psql_tabel_dwh.png/.txt, docs/bukti/64_psql_uji_dashboard_ro.png/.txt, docs/bukti/README.md
docs/diagram/alur_etl_quality_gate.png, docs/diagram/alur_backup_dr.png
docs/laporan/generator/laporan.js, ppt.js, diagram.js, README.md
docs/laporan/PPT_UAS_BigData_Posyandu.pptx   (docx: opsional, butuh -f)
docs/KEPUTUSAN.md, docs/persiapan_lembar_persetujuan.md
docs/laporan_tahap/tahap_16_pelengkap_laporan.md
sql/validasi/06_daftar_tabel_dw.sql, sql/validasi/07_uji_dashboard_ro.sql
tests/render_psql_png.py
```

Usulan pesan commit:

```
Perbaiki tampilan dashboard (BB25/BB26), uji black box ulang 27/27, lengkapi laporan dan PPT
```

Pemeriksaan sensitif tanpa git:
- Bukti psql 63/64 tidak memuat password. Login lewat socket lokal (trust).
- Screenshot dashboard 40–44 diambil dengan `?samarkan=1`.
- Tabel kader tidak muncul di gambar baru.
- Tidak ada `.env` atau dump di luar path yang di-ignore.

Perintah: `git status` → `git diff --cached` setelah `git add ...` → `git commit -m "..."` → `git push`.

## 7. Tambahan 13 Des 2026 (sore): tiga perbaikan terakhir dan ukur ulang ukuran

| Butir | Hasil |
|---|---|
| Durasi run acuan | Satu angka: `ukur_x1__20261116` = 78 detik di laporan (4.2, 4.8, Kesimpulan), PPT, `persiapan_demo.md`, README. Angka 76 detik = run terjadwal otomatis pertama 10 Des (bukti 60), batch DWH saat ini; di laporan disebut sukses tanpa durasi. `persiapan_demo.md` punya jawaban "kok ada 76 detik?" (K80) |
| Drift 4.7 | Penyebab ditulis sebagai kemungkinan yang perlu diverifikasi Dinkes; ditambah fakta 388 posyandu yang sama juga turun 74,1 → 63,0 → 53,8% (bukti 53) (K81) |
| Rumusan 4 | "Bagaimana performa pipeline ketika data diperbesar hingga 50 kali, dan di tahap mana bottleneck-nya?" Tujuan 4 dan Kesimpulan disesuaikan; kini "terjawab" (K82) |
| Ukur ulang | Bukti 65: raw zone 18 objek 35,85 MiB, DWH 179,7 MiB, stg+curated 87,4 MiB, dw+mart 82,3 MiB. Selisih raw zone dengan angka lama terjelaskan (16 objek produksi + 2 salinan 10 Des). Satuan ditulis MiB (K83). Diperbarui di laporan 1.7, tabel perubahan UTS, 3.4, 4.2, catatan tabel 4.8; PPT slide 2, 6, 8; README; status_uas; bahan_laporan_ppt |

Laporan sekarang 49 halaman (sebelumnya 48). Berkas tambahan untuk commit: `docs/bukti/65_ukuran_ulang_13des.txt`, `README.md`,
`docs/persiapan_demo.md`, `docs/status_uas.md`, `docs/bahan_laporan_ppt.md`. Usulan pesan commit tambahan:
`Samakan run acuan 78 detik, perlunak penyebab drift, ubah rumusan 4, ukur ulang raw zone dan DWH`

## 8. Tambahan 13 Des 2026 (malam): lampiran diperkaya (K84)

- **Sebelum:** 49 halaman, 22 gambar (11 bab + 11 lampiran). **Sesudah:** 67 halaman, 52 gambar (11 bab + 41 lampiran). Daftar Gambar diperbarui Word.
- Per lampiran: L3 3 gambar (Excel sampel sintetis, PDF E1, portal E2), L4 5, L5 10, L6 4, L7 3, L8 3, L9 7 (5 tab penuh + filter aktif + 2026), L10 2 grafik, L11 4 (BB25 sebelum/sesudah, BB24, BB13).
- Data dan model tidak diubah; semua query dan skrip baru hanya membaca. Bukti baru 66–88 terdaftar di `docs/bukti/README.md`.
- Privasi: tidak ada nama/alamat kader, kredensial, atau isi `.env` (dipindai); nama posyandu disamarkan (`?samarkan=1`, surrogate key, atau dataset sintetis).
- Berkas baru untuk commit: `docs/bukti/66`–`88*`, `sql/validasi/lampiran/*.sql`, `tests/bukti_lampiran_lake.py`, `tests/bukti_excel_html.py`,
  `tests/render_lampiran_png.py`, `docs/laporan/generator/grafik_skala.js`, `docs/bukti/ambil_screenshot.py` (mode `dashboard_penuh`).
  Usulan pesan: `Perkaya lampiran laporan menjadi 41 gambar bukti (data lake, DAG, quality, DWH, ML, dashboard, uji skala, black box)`

## 9. Tambahan 14 Des 2026: perbaikan akhir laporan (K85)

- **Data mart (3.7):** paragraf baru dan Tabel 3.4 "Isi data mart" (11 tabel, total 108.687 = Tabel 3.2). Kalimat 2.9 diselaraskan. Kalimat bukti dari Tabel 4.3: Q4 di mart 3,5 ms, Q1 di dw 110,9 ms (data 50 kali: 2,9 ms dan 1.998,8 ms). Q3 tidak diklaim lebih cepat karena Q3 14,7 ms > Q2 5,3 ms.
- **Selisih 108.686/108.687:** `mart.dashboard_refresh` naik dari 6 menjadi 7 baris karena run terjadwal 10 Des (refresh_id 39). Tabel 3.2 sekarang 108.687 + catatan.
- **Silo:** bukti 37–39 diambil ulang 14 Des (19 objek, 38,0 MiB, termasuk 1 objek uji; cocok dengan L.7). Tidak ada kredensial di gambar.
- **Caption:** Tabel 2.6 no. 3 (Airflow); Gambar 3.2/L.9 `final2_tahap10__20261116`; grid `ukur_x1__20261116`; daftar run, uji gagal, dan karantina diberi nama run.
- **Tabel 4.9:** catatan sumber menyebut ukuran schema dw 37 MiB (16 Nov) dan 38,2 MiB (13 Des).
- **Lampiran 7:** "Skema dan Isi Data Warehouse dan Data Mart"; gambar baru L.25 (bukti 89).
- **Diagram Eraser:** disalin dari docx pemilik ke `docs/laporan/diagram_eraser/` (byte identik, ukuran tampil sama). `docs/diagram/` tidak diubah.
- **Catatan:** Docker Desktop dinyalakan untuk query baca-saja; container proyek ikut menyala karena `restart: unless-stopped`. Tidak ada DAG yang dipicu manual. Scheduler bisa menjalankan `posyandu_backup` sesuai jadwal hariannya.
- **Berkas:** `docs/laporan/Laporan_UAS_BigData_Posyandu.docx`, `docs/laporan/generator/laporan.js`, `docs/laporan/generator/README.md`, `docs/laporan/diagram_eraser/*.png` (baru), `sql/validasi/lampiran/89_isi_mart.sql` (baru), `docs/bukti/89_psql_isi_mart.txt`/`.png` (baru), `docs/bukti/37–39_lake_*.png`, `docs/bukti/README.md`, `tests/render_lampiran_png.py`, `docs/KEPUTUSAN.md`, laporan tahap ini.
- **Usulan commit:** `Laporan akhir: isi data mart, angka mart 108.687, screenshot Silo baru, nama run pada caption, diagram Eraser`
