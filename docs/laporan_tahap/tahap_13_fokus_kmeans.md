# Tahap 13: fokus K-Means sesuai konsultasi dosen (4 Des 2026)

## 1. Yang dikerjakan
- K68 dicatat: dosen memperbolehkan K-Means saja, tanpa pembanding algoritma lain.
- PPT dibuat ulang. Slide 7 berisi rancangan K-Means dan 6 cluster, slide 8 berisi empat alasan K = 6. Slide 1 dan 5 tidak lagi menyebut "45 model".
- Dashboard tab ML: panel evaluasi diganti "Alasan memilih K = 6", hanya K-Means.
- Laporan .docx dibuat ulang (39 halaman). Tabel 4.4 membandingkan K = 4, 5, 6; Lampiran 8 memuat K-Means K = 2–8; pengujian pendukung dirangkum satu paragraf di 4.5.
- Kode ML, `mart.ml_evaluasi` (45 baris), dan bukti 26 tidak diubah. Model tidak dilatih ulang.

## 2. Hasil uji
- Dashboard: tahun 2023, 2024, 2025, 2026 tanpa exception; angka acuan tetap (58,7%; 475/487). Bukti 52.
- Teks laporan lama dan baru dibandingkan: perbedaan hanya pada bagian ML dan angka uji skala hasil perapian K67 (data asli 78 detik, 10 kali 409 detik, latensi terisi).
- Baris fakta per tahun: 23.700 (2023), 23.700 (2024), 29.220 (2025), 29.400 (2026).

## 3. Penjelasan untuk demo
- *Kenapa K = 6?* Silhouette setara K = 4 dan 5, Davies-Bouldin terkecil di K 3–6, ARI 0,91 memenuhi syarat 0,80, tindakan tiap cluster jelas.
- *Apakah K = 6 paling stabil?* Tidak. K = 5 lebih stabil (0,96). K = 6 dipilih karena isi clusternya.
- *Di mana alasannya di kode?* `pilih_model()` di `ml/clustering.py`; panelnya di `dashboard/app.py` tab ML.

## 4. Sisa dan tindakan pemilik
- Instruksi UAS tertulis meminta Baseline, Improvement, Comparison. Baseline aturan dan perbandingan nilai K tetap ada singkat. Catat kelonggaran dosen di Lembar Konsultasi.
- Usulan revisi insight (`docs/usulan_revisi_insight.md`) belum diterapkan.
- Scheduler Airflow mati; postgres dan dashboard menyala.

## 5. Untuk pemilik (git)
Berkas: `README.md`, `dashboard/app.py`, `ml/README.md`, `docs/KEPUTUSAN.md`, `docs/ringkasan_ml.md`, `docs/bahan_laporan_ppt.md`, `docs/persiapan_demo.md`, `docs/laporan/PPT_UAS_BigData_Posyandu.pptx`, `docs/laporan/generator/{ppt.js,laporan.js,README.md}`, `docs/laporan_tahap/tahap_13_fokus_kmeans.md`, `docs/bukti/README.md`, `docs/bukti/ambil_screenshot.py`, `docs/bukti/40–44_dashboard_*.png`, `docs/bukti/51_dashboard_alasan_k.png`, `docs/bukti/52_uji_dashboard_kmeans.txt`.
Laporan .docx diabaikan `.gitignore` bila pola `*.docx` masih aktif.

Usulan pesan commit: `Fokuskan penyajian ML pada K-Means K=6 sesuai hasil konsultasi dosen`

Pemeriksaan sensitif tanpa git: berkas baru hanya memuat angka agregat dan nama posyandu, tanpa data kader. Jalankan `git status` dan `git diff --cached` sebelum commit.
