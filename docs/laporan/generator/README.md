# Generator laporan dan PPT

Skrip untuk membuat ulang `docs/laporan/Laporan_UAS_BigData_Posyandu.docx` dan `PPT_UAS_BigData_Posyandu.pptx`
dari bukti di `docs/bukti/`. Tidak ada angka uji skala yang diketik tangan: `skala_dari_bukti.js` membacanya dari
berkas bukti 27/31/32/33, dan tabel 45 model dibaca dari bukti 26.

Prasyarat (di folder kerja terpisah, bukan di repo): Node.js, `npm install docx@9.5.1 pptxgenjs@3.12.0`,
Microsoft Word & PowerPoint (untuk memperbarui daftar isi dan ekspor PDF/PNG), skill `pptx` (`apply_theme.js`).

```powershell
node diagram.js;  .\ekspor.ps1 -Mode png -Masuk diagram.pptx -Keluar diagram_png     # -> docs/diagram/*.png (versi lama, tidak dipakai laporan)
# Sejak 14 Des 2026 (K85) Gambar 2.1–2.4 memakai diagram Eraser milik pemilik di docs/laporan/diagram_eraser/,
# diambil apa adanya dari docx pemilik dengan ukuran tampil yang sama (578, 336, 578, 159 px).
node skala_dari_bukti.js <repo>\docs\bukti x1=31_uji_skala_x1.txt x10=32_uji_skala_x10.txt x50=33_uji_skala_x50.txt
node laporan.js <repo>;  .\word_toc.ps1 -Masuk <salinan .docx> -Pdf cek.pdf            # isi daftar isi/tabel/gambar
$env:APPLY_THEME = "<skill pptx>\scripts\apply_theme.js"; node ppt.js <repo>
.\render_pdf.ps1 -Pdf cek.pdf -Keluar halaman                                          # pemeriksaan visual per halaman
```

Isi berkas bukti uji skala (dirapikan 22 Nov 2026, K67): `31` = ×1 run `ukur_x1` (stack utama); `32` = ×10 run ke-3;
`33` = ×50 run ke-1 ditambah bagian latensi yang diukur 22 Nov 2026 pada DWH ×50 run ke-2. Run lain ada di
`docs/bukti/arsip_skala/` dan **tidak** boleh dipakai sebagai masukan. Satu berkas harus berisi satu run: parser memakai
nilai terakhir yang cocok, sehingga berkas berisi dua run menghasilkan angka campuran. Laporan dan PPT di
`docs/laporan/` dibuat ulang 4 Des 2026 dengan bukti yang sudah dirapikan dan fokus K-Means (K68). Bila `apply_theme.js`
tidak menemukan pptxgenjs, set `NODE_PATH` ke folder `node_modules` tempat kerja.

Pembaruan 13 Des 2026 (K77–K79): `diagram.js` menambah slide 3 (alur ETL dan quality gate) dan slide 4 (backup/DR) yang
diekspor ke `docs/diagram/alur_etl_quality_gate.png` dan `alur_backup_dr.png`. Gambar psql pada Lampiran 6–7 dibuat dari
`docs/bukti/63_*.txt` dan `64_*.txt` dengan `tests/render_psql_png.py` (container `screenshot`, profil `bukti`). Judul
laporan dan PPT diambil dari konstanta `JUDUL` di `laporan.js` dan `ppt.js`, jadi keduanya harus diubah bersamaan.

Catatan: keterangan tabel/gambar memakai field SEQ (field TC membuat Word macet, K63). Bila Word pernah dihentikan
paksa, buka salinan berkas dengan nama lain karena Word menahan berkas lama dengan dialog peringatan.

Lampiran (13 Des 2026, K84): grafik Lampiran 10 dibuat `node grafik_skala.js <skala_data.json> <folder>` lalu dirender bersama
gambar terminal (bukti 66–75), header Excel sampel, dan portal E2 oleh `tests/render_lampiran_png.py` (container `screenshot`).
Tab dashboard penuh: `docker compose --profile bukti run --rm screenshot dashboard_penuh` (bukti 82–86).
