# Tahap 12 — Persiapan konsultasi ML, perapian uji skala, dashboard 2026 (22 Nov 2026)

Dikerjakan dalam mode otonom atas permintaan dan persetujuan pemilik. Tidak ada perintah git. Model produksi
tidak dilatih ulang; scheduler Airflow utama tidak dinyalakan selama tahap ini (hanya postgres + dashboard).

## 1. Yang dikerjakan

| Pekerjaan | Berkas |
|---|---|
| Ringkasan ML faktual untuk konsultasi dosen (masalah, data, fitur, preprocessing, 45 kandidat, pemilihan, profil cluster, reproduksibilitas, keterbatasan, usulan model prediksi + cek kelayakan, kalimat lembar konsultasi) | `docs/ringkasan_ml.md` (baru) |
| Angka usang run sebelum K58 diperbarui | `docs/KEPUTUSAN.md` (K41, K50), `docs/PERUBAHAN_DARI_UTS.md` (P12), `docs/persiapan_demo.md`, `ml/README.md`, catatan di `docs/laporan_tahap/tahap_09_mart_ml_dashboard.md` |
| Penelusuran penurunan cakupan bayi balita 2024–2026 | bukti 46, `docs/ringkasan_ml.md` 10c |
| Pemeriksaan run `ukur_x1` dan data sintetis di skema utama | bukti 47 |
| Stack uji `posyandu_skala` yang tertinggal: diarsipkan, diukur latensinya, dihapus; compose uji `restart: "no"` (K65) | `docker/uji/compose.uji.yml`, `docs/bukti/arsip_skala/33_uji_skala_x50_run2_GAGAL.txt` |
| Bukti uji skala dirapikan, satu run per berkas (K67) | `docs/bukti/31_…`, `32_…_v1`, `33_…`, `arsip_skala/*`, `docs/laporan/generator/README.md` |
| Dashboard: periode KPI sebenarnya, tanda data belum lengkap (< 80%), kartu bulan lengkap terakhir (K66) | `dashboard/app.py`, bukti 49 |
| Variasi alami Silhouette K = 4/5/6 (20 seed, 200 subsampel) | bukti 48, `docs/ringkasan_ml.md` 6c |
| Usulan revisi insight (belum diterapkan) | `docs/usulan_revisi_insight.md` (baru) |
| Bukti ML01, Silhouette 4 desimal, kelayakan model prediksi | bukti 45 |

## 2. Hasil uji (apa adanya)

- **Run `ukur_x1`** = run biasa data asli, dipicu manual di Airflow utama. Label cluster mart sekarang identik
  dengan run final `final2_tahap10` (0 dari 487 berbeda; pembanding dibaca dari dump backup tanpa restore). Tidak
  ada data sintetis di 41 tabel stg/curated/dq/dw/mart. Restore tidak diperlukan.
- **Penurunan cakupan** ada di data sumber, bukan efek cara hitung: Jan–Agu 74,2% → 60,5% → 52,1% (2024–2026);
  panel 388 posyandu lama juga turun; "% Dilayani" yang tertulis di sumber turun dengan pola sama. Penyebab
  belum diketahui.
- **Posyandu baru 2025**: 18,9% dari 487, tetapi 38,0% anggota cluster K1 "Cakupan rendah".
- **Aturan pemilihan K**: dibuat sesudah melihat hasil percobaan pertama (riwayat ML01). Tanpa ambang seri 0,02,
  seed produksi memilih K = 4 (0,2114 vs 0,2113). Uji variasi: dengan seed lain K = 6 > K = 5 > K = 4; selisih
  berpasangan antar K bersimpangan baku 0,004–0,006 dan 98–100% < 0,02; aturan K39 memilih K = 6 pada 194/200
  subsampel. Aturan tidak diubah.
- **Dashboard**: AppTest untuk keempat tahun di dataset (2023, 2024, 2025, 2026) tanpa exception; angka acuan tetap
  (2025: 58,7%; Des 2025 475/487). 2024: 74,4%, Des 2024 395/395. Screenshot 40–44 (tahun 2025) diambil ulang dan
  ditambah 50 (tahun 2026, tab Tren) pada 22 Nov 2026.
- **Parser generator** kini membaca ×1 78 s, ×10 409 s, ×50 3.316 s dan latensi ketiganya. Laporan .docx/.pptx
  **belum dibuat ulang** dan masih berisi angka versi lama.

## 3. Keputusan dan penyimpangan

K65, K66, K67 di `docs/KEPUTUSAN.md`. Tidak ada penyimpangan baru dari rancangan UTS.

## 4. Bukti

45, 46, 47, 48, 49 dan `arsip_skala/33_uji_skala_x50_run2_GAGAL.txt`, `arsip_skala/32_uji_skala_x10_run2_lengkap.txt`
(daftar di `docs/bukti/README.md`).

## 5. Persiapan demo

**Kode yang berubah.** `dashboard/app.py`: blok setelah `kunj_fy` menghitung `PCT_LAPOR` (posyandu Terlapor ÷
terdaftar per bulan, tingkat kota), `BULAN_DATA`, `BULAN_KURANG` (< 80%), `BULAN_LENGKAP`, dan `PERIODE`. Fungsi
`tandai_belum_lengkap()` mengarsir bulan belum lengkap di grafik tren. Kartu kelengkapan memakai `BULAN_LENGKAP[-1]`.

**Pertanyaan yang mungkin muncul:**

1. *Kenapa cakupan 2026 turun?* Data tidak bisa membedakan penurunan nyata dan perubahan cara pengisian; yang
   pasti, penurunan sudah ada di berkas sumber dan terjadi pada posyandu yang sama. Perlu verifikasi Dinkes.
2. *Ambang 0,02 dari mana?* Ditetapkan penyusun sesudah melihat hasil. Uji variasi sesudahnya menunjukkan
   selisih Silhouette antar K = 4/5/6 memang di bawah tingkat derau, jadi memperlakukannya sebagai seri wajar.
3. *Kenapa dashboard 2026 memakai Agustus untuk kelengkapan?* September baru 39% posyandu melapor; memakai bulan
   itu akan terlihat seperti laporan anjlok padahal laporan susulan belum masuk.
4. *Apakah uji skalabilitas mencemari DWH utama?* Tidak: stack terpisah, dan pemindaian 41 tabel utama tidak
   menemukan data sintetis (bukti 47).

## 6. Risiko dan butuh tindakan pemilik

- Laporan .docx dan PPT perlu dibuat ulang (generator di folder kerja terpisah dengan Word/PowerPoint) agar
  angka uji skala dan latensi sesuai bukti.
- Usulan revisi insight menunggu keputusan pemilik (`docs/usulan_revisi_insight.md`).
- Riwayat perubahan aturan pemilihan di `ml/clustering.py` hanya bisa diperiksa pemilik lewat git.
- Container postgres dan dashboard stack utama dibiarkan menyala; scheduler Airflow mati.

## 7. Untuk pemilik (git)

Berkas dibuat/diubah (siap di-commit setelah diperiksa):

```
dashboard/app.py
docker/uji/compose.uji.yml
ml/README.md
docs/ringkasan_ml.md
docs/usulan_revisi_insight.md
docs/KEPUTUSAN.md
docs/PERUBAHAN_DARI_UTS.md
docs/persiapan_demo.md
docs/laporan_tahap/tahap_09_mart_ml_dashboard.md
docs/laporan_tahap/tahap_12_konsultasi_ml_perapian.md
docs/laporan/generator/README.md
docs/bukti/README.md
docs/bukti/31_uji_skala_x1.txt
docs/bukti/32_uji_skala_x10_v1.txt
docs/bukti/33_uji_skala_x50.txt
docs/bukti/45_ml01_k456_kelayakan_prediksi.txt
docs/bukti/46_penelusuran_cakupan_2026.txt
docs/bukti/47_cek_ukur_x1_tanpa_sintetis.txt
docs/bukti/48_variasi_silhouette_k456.txt
docs/bukti/49_uji_dashboard_periode.txt
docs/bukti/40_dashboard_1.png … 44_dashboard_5.png, docs/bukti/50_dashboard_2026_tren.png
docs/bukti/ambil_screenshot.py
docs/bukti/arsip_skala/  (32_uji_skala_x10_run2_lengkap.txt, 32_uji_skala_x10_run2_tanpa_ukur.txt, 33_uji_skala_x50_run2_GAGAL.txt)
```

Usulan pesan commit:

```
Ringkasan ML untuk konsultasi, perapian bukti uji skala, dan penanda data belum lengkap di dashboard
```

Pemeriksaan berkas sensitif (tanpa git): berkas baru hanya berisi angka agregat, nama tabel, dan id batch; tidak
ada nama/alamat kader, isi `.env`, kredensial, atau dump. Ekstrak sementara label cluster disimpan di scratchpad
sesi dan sudah dihapus. Jalankan `git status` dan `git diff --cached` sebelum `git commit`, lalu `git push`.
