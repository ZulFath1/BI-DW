# Tahap 14: revisi insight dan satu run acuan (4 Des 2026)

## 1. Yang dikerjakan
- Tren cakupan dihitung ulang untuk 2023–2026 (bukti 53). Hasilnya naik pada 2024, lalu turun dua tahun.
- Insight 1 dan 5 diganti di dashboard, laporan, dan PPT (K69). Dashboard mendapat grafik antartahun di tab Tren.
- Penyebutan tren "2024–2026" diperbaiki di `ringkasan_ml.md`, `usulan_revisi_insight.md`, bahan laporan, dan persiapan demo. Laporan tahap 12 dan bukti 46 dibiarkan sebagai catatan saat itu.
- Run acuan data asli disatukan ke `ukur_x1__20261116`, 78 detik (K70). Screenshot 32 diambil ulang dari run itu.

## 2. Hasil uji
- Dashboard tanpa exception untuk 4 tahun dan beberapa filter kecamatan, puskesmas, dan cluster (bukti 54). Angka acuan tetap (58,7%; 475/487).
- Pola bertahan tanpa baris anomali dan tanpa Puskesmas Beruntung Raya (bukti 53 bagian I).
- Laporan 39 halaman dan PPT 10 slide dirender dan diperiksa.

## 3. Koreksi atas pekerjaan sebelumnya
- Usulan 22 Nov memakai 2024 (titik tertinggi) sebagai awal dan menyebut sasaran "stabil 24 ribu". Keduanya dikoreksi.
- "16 task sukses" dikoreksi menjadi 15 sukses dan `quarantine` dilewati.

## 4. Penjelasan untuk demo
- *Di mana insight dihitung?* `dashboard/app.py`, blok "# 1. Tren cakupan" dan "# 5. Posyandu baru". Judul mengikuti data terfilter, jadi tidak selalu menyebut penurunan.
- *Kenapa Jan–Agu?* Bulan terakhir 2026 dengan minimal 80% posyandu melapor adalah Agustus.
- *Apa penyebabnya?* Belum diketahui; perlu verifikasi Dinkes.

## 5. Butuh tindakan pemilik
- Tanggal konsultasi dosen untuk K68 belum diisi.

## 6. Untuk pemilik (git)
Berkas: `dashboard/app.py`, `docs/KEPUTUSAN.md`, `docs/usulan_revisi_insight.md`, `docs/ringkasan_ml.md`, `docs/bahan_laporan_ppt.md`, `docs/persiapan_demo.md`, `docs/laporan/PPT_UAS_BigData_Posyandu.pptx`, `docs/laporan/generator/{ppt.js,laporan.js}`, `docs/laporan_tahap/tahap_14_revisi_insight.md`, `docs/bukti/README.md`, `docs/bukti/ambil_screenshot.py`, `docs/bukti/{32,40,41,42,43,44,50,51,55}_*.png`, `docs/bukti/{53,54}_*.txt`. Laporan .docx diabaikan `.gitignore`.

Usulan pesan commit: `Ganti insight 1 dan 5 dengan tren cakupan 2023-2026 dan posyandu baru, satukan run acuan`

Pemeriksaan sensitif tanpa git: berkas baru hanya memuat angka agregat; tanpa data kader. Jalankan `git status` dan `git diff --cached` sebelum commit.
