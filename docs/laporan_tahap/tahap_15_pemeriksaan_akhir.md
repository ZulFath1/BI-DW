# Tahap 15: pemeriksaan akhir sebelum UAS (4 Des 2026)

## 1. Angka yang tidak sama dan perbaikannya

Acuan: database (bukti 57). Angka inti (106.020; 2.073; 826; 58,7%; 23.299; 335/490; 31/482; 3,85%; ukuran cluster;
Silhouette 0,211) sudah sama di semua dokumen. Yang tidak sama atau keliru:

| No | Di mana | Sebelum | Sesudah |
|---|---|---|---|
| 1 | Laporan 4.2 | task "mencoba ulang empat kali" | empat percobaan: satu awal dan tiga ulang, run gagal terkendali (bukti 23) |
| 2 | Slide 8 | "run terjadwal 146 detik" | 146 detik dihitung sejak volume kosong sampai pipeline selesai (bukti 29) |
| 3 | Laporan 2.12 | "fitur hanya memakai periode 2025" | cakupan dan anomali 2025; alat dan kader snapshot 2026 (sesuai 4.10) |
| 4 | Laporan 3.4 | mart 108.685 baris (run `final2`) | 108.686 baris (run acuan; selisih satu baris penanda refresh) |
| 5 | Slide 3 | Sasaran terisi 376 dari 395 | 376–377 dari 395, sama dengan laporan |
| 6 | README | status 16 Nov, "Belum: laporan PDF & PPT" | status 4 Des |

Perbedaan yang **memang benar**: cakupan 2026 di dashboard 52,2% (Januari–September) dan di insight 52,1%
(Januari–Agustus); cakupan balita K2 49,5% di tabel dan 49% di kalimat (pembulatan).

## 2. Yang dibuat
- Dataset sampel sintetis dan cara pakainya (K71), pembuat `.env` (K72), mode samar dashboard (K73).
- README "Menjalankan dari nol", `data_sampel/README.md`, `docs/status_uas.md`.

## 3. Hasil uji
- Salinan berkas repository dijalankan dari nol dengan data sampel: sukses pada percobaan pertama (bukti 56).
- Data asli dari volume kosong setelah perubahan kode: validasi identik dengan stack utama, 0 baris berbeda (bukti 58).
- Laporan (39 halaman) dan PPT (10 slide) dibuat ulang.
- Belum diuji: build image tanpa cache dan menjalankan di komputer lain.

## 4. Temuan data sensitif
- Contoh nama di docstring `common/privasi.py` kebetulan sama dengan nama seorang kader; diganti "Nama Contoh".
- Screenshot 42, dan karena itu slide 9, memuat nama 10 posyandu beserta cakupannya; diganti versi samar.
- Tersisa tiga nama posyandu tanpa angka kinerja di dokumen teknis (contoh normalisasi dan catatan pemetaan): fasilitas
  umum, bukan data pribadi.

## 5. Pertanyaan demo
- *Bagaimana saya menjalankan ini tanpa datanya?* `docker/buat_env.py --sampel`, lalu `docker compose up -d --build`.
- *Apakah sampel dari data asli yang disamarkan?* Tidak. Skripnya tidak membaca data asli.
- *Kenapa angkanya beda dari laporan?* Sampel karangan; dashboard memberi peringatan.

## 6. Untuk pemilik (git)
Berkas baru: `data_sampel/` (4 berkas + README), `docker/buat_env.py`, `tests/buat_data_sampel.py`, `docs/status_uas.md`,
`docs/laporan_tahap/tahap_15_pemeriksaan_akhir.md`, `docs/bukti/56`–`59`.
Berkas berubah: `.gitignore`, `.env.example`, `docker-compose.yml`, `docker/uji/compose.uji.yml`, `README.md`, `data/README.md`,
`common/privasi.py`, `ingestion/ingest_web.py`, `dashboard/app.py`, `docs/KEPUTUSAN.md`, `docs/bukti/README.md`,
`docs/bukti/ambil_screenshot.py`, screenshot 40–44, 50, 51, 55, generator dan PPT.

Usulan pesan commit: `Tambah dataset sampel sintetis, panduan jalan dari nol, dan checklist status UAS`

Saat `git status`, pastikan berkas `.xlsx` dan `.pdf` yang muncul **hanya** dua berkas di `data_sampel/source/`.
Tindakan pemilik lain ada di bagian D `docs/status_uas.md`.
