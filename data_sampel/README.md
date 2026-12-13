# Dataset sampel sintetis

**Seluruh isi folder ini dikarang.** Tidak ada baris, nama posyandu, nama kader, atau angka dari data asli Dinas
Kesehatan. Berkas dibuat oleh `tests/buat_data_sampel.py` dengan pembangkit acak berbenih tetap, dan skrip itu tidak
membaca data asli. Yang nyata hanya nama serta kode 52 kelurahan dan 5 kecamatan (wilayah administratif publik),
karena pipeline mencocokkannya.

| Berkas di `source/` | Meniru | Isi |
|---|---|---|
| `Laporan Kunjungan Posyandu.xlsx` | sumber internal | sheet 2023–2026 (305 kolom, header 3 tingkat; 138 posyandu pada 2023–2024, 156 pada 2025–2026), Antrop (156 baris + baris total), Kader (827 baris "Kader Contoh nnnn") |
| `Buku Data Agregat Kependudukan ... Tahun 2025.pdf` | buku Disdukcapil (E1) | Tabel 6–12: penduduk per kelurahan × 16 kelompok umur |
| `eksternal/stunting_2024.html`, `stunting_2025.html` | halaman portal Satu Data (E2) | tabel 52 kelurahan |

Data kotor yang sengaja dimasukkan: persen berupa teks, Sasaran ≥ 10.000, lonjakan Sasaran, Cakupan > Sasaran, nilai
negatif, Cakupan kosong dengan persen 0, kader tanpa jenis kelamin, sel `-`, sel gabungan kosong, baris total tanpa
label, penulisan nama posyandu yang berbeda antarsheet, dan satu kelurahan yang pindah puskesmas (SCD tipe 2).

Cara memakai ada di [README utama](../README.md#menjalankan-dari-nol). Membuat ulang berkas (image Airflow sudah dibangun):

```bash
docker compose run --rm --no-deps -v "./data_sampel:/opt/airflow/data_sampel" airflow-scheduler python -m tests.buat_data_sampel
```

Angka hasil dari data ini **tidak** sama dengan angka di laporan, PPT, atau `docs/bukti/` (kecuali bukti 56), dan tidak
boleh dipakai sebagai insight. **Jangan menaruh data asli di folder ini:** folder ini ikut masuk repository.
