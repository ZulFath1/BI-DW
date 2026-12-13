# Panduan belajar: cara kerja sistem data posyandu

Panduan ini menjelaskan alur dan konsep sistem dengan bahasa sederhana, tanpa membahas baris kode. Satu-satunya yang perlu
diketik ada di bagian 5.

**Urutan belajar yang disarankan (±3 jam):** bagian 1 dan 2 sampai bisa diceritakan ulang tanpa melihat → bagian 4 →
bagian 5 sambil dipraktikkan → bagian 6 sebagai latihan tanya jawab → bagian 3 terakhir, sebagai peta.

**Kalau hanya sempat menghafal satu kalimat:**

> Sistem ini mengambil laporan posyandu, data penduduk, dan data stunting, menyimpan berkas aslinya, membersihkan dan
> memeriksanya, menyusunnya di gudang data, mengelompokkan 487 posyandu menjadi 6 kelompok, lalu menampilkan hasilnya di
> dashboard untuk menentukan posyandu mana yang dibina lebih dulu.

---

## 1. Gambaran besar

### Masalahnya

Dinas Kesehatan menerima laporan dari hampir 500 posyandu setiap bulan. Laporannya berupa Excel yang sangat lebar, 305 kolom.
Dari berkas itu sulit menjawab tiga pertanyaan:

1. Posyandu mana yang perlu dibina lebih dulu?
2. Posyandu mana yang alat ukurnya kurang atau rusak?
3. Angka laporan mana yang tidak wajar?

### Analogi: dapur restoran

Data mentah seperti bahan belanjaan. Bahan itu belum bisa disajikan sebelum dicuci, dipotong, diperiksa, dan dimasak.

| Di restoran | Di sistem ini | Nama alatnya |
|---|---|---|
| Pemasok mengirim bahan dari beberapa pasar | Data datang dari Excel, PDF, dan halaman web | — |
| Gudang menyimpan bahan apa adanya | **Data lake**: berkas asli disimpan tanpa diubah | Silo |
| Meja bongkar: bahan dikeluarkan dan ditata | **Staging**: isi berkas disalin ke tabel, nilainya masih asli | PostgreSQL |
| Dapur: bahan dicuci dan dipotong seragam | **Transform**: data dibersihkan dan diseragamkan | Python |
| Pemeriksa mutu di pintu dapur | **Quality gate**: sembilan pemeriksaan | Python |
| Rak khusus bahan yang ditolak | **Karantina** | PostgreSQL |
| Lemari saji yang tertata rapi | **Data warehouse** | PostgreSQL |
| Piring yang siap diantar | **Data mart**: ringkasan siap pakai | PostgreSQL |
| Manajer mengelompokkan pelanggan | **Machine learning**: posyandu dikelompokkan | scikit-learn |
| Pelayan menyajikan ke meja tamu | **Dashboard** | Streamlit |
| Kepala dapur mengatur urutan dan jam kerja | **Orkestrasi** | Airflow |
| Salinan buku resep di brankas | **Backup** | — |

Semua alat itu berjalan di dalam **Docker**. Docker seperti kotak bekal: tiap alat punya kotaknya sendiri, lengkap dengan
semua yang ia butuhkan. Karena itu sistem bisa dijalankan di laptop lain tanpa memasang alatnya satu per satu.

---

## 2. Alur data langkah demi langkah

Bayangkan satu angka: *"Posyandu A, Maret 2025, balita yang seharusnya datang 50, yang datang 30."* Berikut perjalanannya.

```
Excel ─┐
PDF  ──┼─> 1 Ambil ─> 2 Data lake ─> 3 Staging ─> 4 Transform ─> 5 Quality gate ─┬─> 6 Data warehouse ─> 7 Data mart ─> 8 ML ─> 9 Dashboard
Web  ──┘                                                                         └─> Karantina (bila gagal pemeriksaan kritis)
```

### Langkah 1: data diambil (ingestion)

| Sumber | Bentuk | Isi | Diperbarui |
|---|---|---|---|
| Laporan Kunjungan Posyandu, Dinas Kesehatan | Excel, 6 lembar | laporan 2023, 2024, 2025, 2026; alat ukur; kader | tiap bulan |
| Buku data kependudukan, Disdukcapil | PDF, 163 halaman | jumlah penduduk per kelurahan menurut umur | tiap semester |
| Portal Satu Data Banjarmasin | halaman web | jumlah balita stunting per kelurahan | tiap tahun |

Sistem memeriksa bahwa berkasnya tidak rusak, lalu mencatat "sidik jari"-nya (checksum). Kalau satu huruf saja berubah,
sidik jarinya ikut berubah.

### Langkah 2: berkas asli disimpan di data lake

Berkas disimpan apa adanya, dikelompokkan menurut sumber dan tanggal pengambilan. Berkas lama **tidak pernah ditimpa**.
Gunanya: kalau nanti ada yang meragukan sebuah angka, berkas aslinya masih bisa dibuka.

### Langkah 3: isi berkas disalin ke staging

Excel yang melebar diubah menjadi memanjang. Di Excel, satu posyandu menempati satu baris dengan 305 kolom. Di staging, satu
baris hanya berisi satu posyandu, satu bulan, dan satu kelompok sasaran.

| Sebelum (Excel) | Sesudah (staging) |
|---|---|
| 1 baris, 305 kolom: Januari ibu hamil, Januari balita, ..., Desember lansia | 60 baris: 12 bulan × 5 kelompok sasaran |

Nilainya belum diperbaiki. Nomor baris Excel ikut dicatat, jadi setiap angka bisa dilacak ke asalnya.

Di langkah ini juga **nama kader diganti kode acak** dan **alamat kader tidak ikut disalin**.

### Langkah 4: data dibersihkan (transform)

Ada 19 aturan, T01 sampai T19. Yang paling mudah diceritakan:

- Persen yang tersimpan sebagai teks diubah menjadi angka.
- Nama posyandu yang ditulis berbeda-beda disamakan. "PYD CONTOH 02", "Posyandu Contoh II", dan "CONTOH 2" dianggap satu.
- Sel kosong tetap kosong, **tidak** dianggap nol. "Tidak lapor" berbeda dengan "nol orang datang".
- Angka janggal **ditandai, tidak dihapus**, misalnya sasaran 10.000 orang untuk satu posyandu. Ada 2.073 baris bertanda.

Hasilnya disimpan di tempat bernama **curated**, artinya data yang sudah rapi.

### Langkah 5: mutu diperiksa (quality gate)

Sembilan pemeriksaan, Q01 sampai Q09. Enam dijalankan sebelum data masuk gudang, tiga saat proses memasukkan.

- **Lulus** → lanjut ke gudang data.
- **Gagal pada pemeriksaan kritis** → masuk karantina atau dibatalkan. Gudang data tidak berubah, dan dashboard tetap
  memakai data lama yang benar.

### Langkah 6: data masuk gudang (data warehouse)

Data disusun menjadi 5 tabel fakta (angka kejadian) dan 7 tabel dimensi (keterangan). Tabel utamanya berisi **106.020 baris**:

| Tahun | Posyandu | Baris (posyandu × 60) |
|---|---|---|
| 2023 | 395 | 23.700 |
| 2024 | 395 | 23.700 |
| 2025 | 487 | 29.220 |
| 2026 | 490 | 29.400 |

### Langkah 7: dibuat ringkasan (data mart)

Gudang data lengkap, tetapi terlalu rinci untuk dibuka berulang-ulang. Data mart berisi 11 tabel yang sudah diringkas,
misalnya cakupan per kecamatan dan profil tiap posyandu.

### Langkah 8: posyandu dikelompokkan (machine learning)

Sebanyak 487 posyandu yang punya data 2025 dibagi menjadi 6 kelompok berdasarkan 6 ciri. Hasilnya disimpan kembali ke data mart.

### Langkah 9: ditampilkan di dashboard

Dashboard **hanya membaca data mart**, tidak pernah membaca Excel. Akunnya hanya bisa membaca, jadi tidak mungkin mengubah data.

### Siapa yang menjalankan semua itu?

**Airflow**, seperti alarm sekaligus mandor. Setiap tanggal 10 pukul 02.00 WITA ia menjalankan langkah 1 sampai 9 secara
berurutan. Satu kali jalan memakan waktu sekitar 1–2 menit; run yang dipakai sebagai acuan di laporan selesai dalam 78 detik.
Ada 16 pekerjaan (task). Pada run normal 15 sukses dan 1 dilewati, yaitu karantina, karena memang tidak dibutuhkan.

---

## 3. Peta folder dan berkas

Tidak perlu dihafal semua. Cukup tahu **folder mana untuk apa** dan sepuluh berkas bertanda ★.

### Folder utama

| Folder | Isinya |
|---|---|
| `ingestion/` | mengambil data dari sumber |
| `etl/` | menata, membersihkan, dan memasukkan data |
| `quality/` | memeriksa mutu data |
| `dags/` | jadwal dan urutan kerja Airflow |
| `sql/` | rancangan tabel database |
| `ml/` | pengelompokan posyandu |
| `dashboard/` | tampilan untuk pengguna |
| `backup/` | cadangan dan pemulihan |
| `common/` | alat bantu yang dipakai semua bagian |
| `tests/` | pengujian dan pembuat data uji |
| `data_sampel/` | data palsu agar orang lain bisa mencoba |
| `data/` | data asli, tidak diunggah ke GitHub |
| `docs/` | laporan, keputusan, dan bukti |

### Berkas penting

| Berkas | Fungsinya dalam satu kalimat |
|---|---|
| ★ `docker-compose.yml` | daftar semua layanan yang dinyalakan bersama |
| `.env` | tempat kata sandi; hanya ada di laptop, tidak diunggah |
| `.env.example` | contoh `.env` tanpa kata sandi |
| ★ `dags/posyandu_pipeline.py` | urutan 16 pekerjaan, jadwal tanggal 10, dan aturan mencoba ulang |
| `dags/posyandu_backup.py` | jadwal backup setiap hari pukul 01.00 WITA |
| ★ `ingestion/ingest_files.py` | mengambil Excel dan PDF, memeriksanya, lalu menyimpannya ke data lake |
| `ingestion/ingest_web.py` | mengambil tabel stunting dari portal web, dengan cadangan bila portal mati |
| `ingestion/lake_setup.py` | menyiapkan dua wadah di data lake: `raw` dan `backup` |
| ★ `etl/staging_excel.py` | mengubah Excel 305 kolom yang melebar menjadi baris memanjang |
| `etl/staging_pdf.py` | membaca tabel penduduk dari PDF |
| `etl/staging_web.py` | membaca tabel stunting dari halaman web |
| ★ `etl/transform.py` | membersihkan data dengan aturan T01–T19 dan menandai angka janggal |
| `etl/normalisasi.py` | menyamakan nama posyandu yang ditulis berbeda-beda |
| ★ `etl/load_dw.py` | memasukkan data bersih ke gudang data, semua berhasil atau semua batal |
| `etl/build_mart.py` | membuat tabel ringkasan untuk dashboard dan ML |
| `etl/refresh_dashboard.py` | memberi tahu dashboard bahwa ada data baru |
| ★ `quality/quality_gate.py` | menjalankan pemeriksaan Q01–Q09 dan mengatur karantina |
| ★ `sql/ddl/03_dw.sql` | rancangan tabel fakta dan dimensi |
| `sql/ddl/07_mart.sql` | rancangan tabel ringkasan |
| `sql/validasi/03_dwh.sql` | pertanyaan ke database untuk membuktikan isinya benar |
| ★ `ml/clustering.py` | mengelompokkan posyandu, memilih jumlah kelompok, dan memberi nama kelompok |
| ★ `dashboard/app.py` | seluruh tampilan dashboard: KPI, grafik, filter, insight |
| `backup/backup.py` | membuat cadangan database dan data lake |
| `backup/restore.py` | memulihkan dari cadangan dan memeriksa hasilnya |
| `common/batch.py` | buku catatan: pekerjaan apa yang jalan, sukses, atau gagal |
| `common/db.py` | menyambung ke database dan mencoba lagi bila terputus |
| `common/privasi.py` | mengganti nama kader dengan kode rahasia |
| `docker/buat_env.py` | membuat `.env` berisi kata sandi acak |
| `tests/buat_data_sampel.py` | membuat data palsu di `data_sampel/` |

### Kalau dosen berkata "coba tunjukkan bagiannya"

| Yang diminta | Buka | Yang dikatakan |
|---|---|---|
| Jadwal dan urutan | `dags/posyandu_pipeline.py`, bagian paling bawah | "Tanda panah menunjukkan urutan. Di sini quality gate bercabang ke load atau karantina." |
| Transformasi | `etl/transform.py`, keterangan paling atas | "Ini daftar bagian dan aturan T01–T19 yang dikerjakan berkas ini." |
| Pemeriksaan mutu | `quality/quality_gate.py` | "Setiap pemeriksaan punya bagian sendiri, dari Q01 sampai Q09." |
| Tabel fakta dan dimensi | `sql/ddl/03_dw.sql` | "Nama berawalan `fact_` adalah fakta, `dim_` adalah dimensi." |
| Model | `ml/clustering.py`, keterangan paling atas | "Ini daftar fitur, praproses, metrik, dan aturan memilih jumlah kelompok." Bila ditanya soal *Agglomerative*: "Itu cara pengelompokan lain yang pernah diuji sebagai pendukung. Model yang dipakai K-Means." |
| Dashboard | `dashboard/app.py` | "Bagian atas membaca data mart; sesudahnya satu bagian untuk tiap tab." |

Setiap berkas utama diawali keterangan berbahasa Indonesia. Bacalah keterangan itu untuk sepuluh berkas bertanda ★ sebelum demo.

---

## 4. Penjelasan konsep

### Data lake

Gudang untuk **berkas asli**. Excel tetap Excel, PDF tetap PDF. Bedanya dengan folder biasa: setiap berkas dicatat asal, waktu,
dan sidik jarinya, dan tidak ditimpa.
**Kenapa perlu?** Kalau proses pembersihan ternyata salah, data bisa diolah ulang dari berkas asli.

### ETL

Singkatan dari tiga pekerjaan:

- **Extract**: mengambil data dari sumber.
- **Transform**: membersihkan dan menyeragamkan.
- **Load**: memasukkan ke gudang data.

### Quality gate

Pos pemeriksaan sebelum data dipakai, seperti pemeriksaan bagasi di bandara.

| Kode | Yang diperiksa | Kritis? |
|---|---|---|
| Q01 | jumlah baris sesuai: posyandu × 60 | |
| Q02 | tidak ada posyandu yang tercatat dua kali | ya |
| Q03 | semua persen sudah menjadi angka | |
| Q04 | total angka sebelum dan sesudah diolah sama | ya |
| Q05 | setiap fakta punya pasangan di tabel keterangan | ya |
| Q06 | tidak ada kolom nama atau alamat kader | ya |
| Q07 | semua kelurahan dari sumber luar dikenali | |
| Q08 | jumlah balita per kelurahan sama dengan total kecamatan | |
| Q09 | jenis kelamin kader lengkap dan jumlah barisnya cocok | |

Yang **kritis** menghentikan proses. Yang lain hanya memberi peringatan. Pada run acuan, 9 dari 9 lulus.

### Karantina

Tempat mencatat data yang ditolak beserta alasannya, seperti ruang isolasi. Data itu tidak masuk gudang dan tidak hilang begitu
saja, sehingga bisa diperiksa dan diperbaiki.

### Retry

Mencoba lagi secara otomatis saat gagal, seperti menelepon ulang ketika nomor sibuk. Sistem mencoba pada dua tingkat:

1. Sambungan database dicoba 5 kali dengan jeda makin lama.
2. Bila tetap gagal, Airflow mengulang pekerjaan itu sampai 3 kali.

Retry cocok untuk gangguan sementara. Kalau datanya yang salah, mencoba ulang tidak menolong; itu tugas karantina.

### Data warehouse: fakta, dimensi, grain

Gudang data yang disusun supaya mudah ditanya.

- **Fakta** = angka kejadian. Contoh: sasaran 50, datang 30.
- **Dimensi** = keterangan tentang angka itu. Contoh: posyandu mana, bulan apa, kelompok siapa.
- **Grain** = satu baris mewakili apa. Di tabel utama, satu baris = **satu posyandu, satu bulan, satu kelompok sasaran**.

Seperti struk belanja: jumlah dan harga adalah fakta; nama barang, tanggal, dan toko adalah dimensi; satu baris struk adalah grain.

**Galaxy schema** berarti beberapa tabel fakta memakai tabel keterangan yang sama. Di sini 5 tabel fakta (kunjungan, alat,
kader, penduduk, stunting) berbagi dimensi seperti kelurahan dan waktu.

**SCD tipe 2** adalah cara menyimpan riwayat perubahan. Ada 13 posyandu yang pindah puskesmas. Data lamanya tidak ditimpa, tetapi
dibuat versi baru. Karena itu 490 posyandu punya 503 versi.

### Cakupan

Persentase orang yang datang dibandingkan dengan yang seharusnya datang. Sasaran 50 dan datang 30 berarti cakupan 60%.
Untuk satu kota, semua yang datang dijumlahkan, lalu dibagi jumlah semua sasaran. Bukan rata-rata dari persen tiap posyandu.

### K-Means

Cara komputer mengelompokkan hal yang mirip, tanpa diberi tahu jawabannya. Bayangkan mengelompokkan siswa berdasarkan nilai dan
kehadiran:

1. Tentukan mau berapa kelompok, misalnya 6.
2. Letakkan 6 titik pusat.
3. Setiap siswa ikut ke titik pusat terdekat.
4. Geser setiap titik ke tengah anggotanya.
5. Ulangi langkah 3 dan 4 sampai tidak banyak berubah.

Enam ciri posyandu yang dipakai: cakupan ibu hamil, cakupan balita, persen laporan janggal, kelengkapan alat, jumlah kader, dan
persen kader terlatih. Sebelum dihitung, semua ciri disetarakan skalanya supaya ciri berangka besar tidak mendominasi.

| Kelompok | Jumlah | Prioritas | Tindakan |
|---|---|---|---|
| K1 Cakupan rendah | 121 | Tinggi | kunjungan rumah; posyandu baru didampingi |
| K2 Kader banyak, cakupan rendah | 31 | Tinggi | awasi pembagian tugas kader |
| K3 Kekurangan alat | 59 | Sedang | pengadaan alat lebih dulu |
| K4 Pencatatan perlu diverifikasi | 71 | Sedang | periksa angka sasaran |
| K5 Cakupan baik, kader belum terlatih | 117 | Sedang | pelatihan kader |
| K6 Kinerja baik | 88 | Rendah | jadikan percontohan |

Komputer hanya membagi kelompoknya. **Nama dan prioritasnya berasal dari aturan yang ditetapkan penyusun.**

### Silhouette

Nilai seberapa jelas batas antarkelompok, dari −1 sampai 1. **Makin besar makin baik.** Pertanyaannya: apakah anggota lebih dekat
ke kelompoknya sendiri daripada ke kelompok lain?

Nilai model ini **0,211**. Artinya kelompoknya ada, tetapi batasnya masih tumpang tindih. Sebagai pembanding, pengelompokan dengan
aturan manual hanya 0,068. Jadi hasilnya dipakai sebagai alat bantu, bukan keputusan akhir.

### Davies-Bouldin

Membandingkan seberapa padat tiap kelompok dengan seberapa jauh jaraknya dari kelompok lain. **Makin kecil makin baik.** Nilainya
**1,274**, terkecil di antara pilihan 3 sampai 6 kelompok.

**Cara mengingat:** Silhouette mau besar, Davies-Bouldin mau kecil.

### Stabilitas (ARI)

K-Means dimulai dari titik acak, jadi hasilnya bisa sedikit berbeda. Pengujian diulang dengan 10 titik awal berbeda, lalu
kemiripannya dinilai; 1 berarti sama persis. Nilainya 0,91, di atas syarat 0,80 yang ditetapkan penyusun.

### Backup dan restore

- **Backup** = membuat salinan cadangan, setiap hari pukul 01.00 WITA. Yang disalin: database dan berkas asli.
- **Restore** = mengembalikan dari salinan itu. Sudah diuji di lingkungan kosong: selesai dan terverifikasi dalam **18 detik**.
- **RTO** = berapa lama sampai pulih. Hasil uji: 18 detik.
- **RPO** = paling banyak kehilangan data berapa lama. Di sini 24 jam, karena backup dilakukan sekali sehari.

Yang disimpan: 7 cadangan harian dan 4 mingguan. Kelemahannya: semua masih di satu laptop.

---

## 5. Menjalankan sistem dan demo

Perintah di bawah disalin ke **PowerShell**, satu per satu.

### A. Persiapan (±15 menit sebelum maju)

1. Colokkan laptop ke listrik, lalu buka **Docker Desktop** dan tunggu tulisan *Engine running*.
2. Masuk ke folder project:

   ```powershell
   cd "D:\TUGAS\semester 5\BI\uts bi\posyandu-bigdata"
   ```

3. Nyalakan semua layanan:

   ```powershell
   docker compose up -d
   ```

4. Periksa keadaannya. Ulangi sampai enam layanan bertuliskan `healthy`, biasanya 1–2 menit:

   ```powershell
   docker compose ps
   ```

5. Buka tiga halaman ini di browser dan **login sebelum maju**, supaya kata sandi tidak terlihat di layar:

   | Halaman | Alamat | Login |
   |---|---|---|
   | Dashboard | http://127.0.0.1:8501 | tidak perlu |
   | Airflow | http://127.0.0.1:8081 | `AIRFLOW_ADMIN_USER` dan `AIRFLOW_ADMIN_PASSWORD` di berkas `.env` |
   | Data lake | http://127.0.0.1:9001 | `LAKE_ROOT_USER` dan `LAKE_ROOT_PASSWORD` di berkas `.env` |

   Tutup berkas `.env` setelah login. **Jangan membukanya di depan proyektor.**

### B. Demo (±10 menit)

**1. Tunjukkan semua layanan hidup**

```powershell
docker compose ps
```

> "Ada enam layanan: database, data lake, tiga bagian Airflow, dan dashboard."

**2. Jalankan pipeline.** Pastikan internet tersambung, karena data stunting diambil dari portal web. Di Airflow, klik `posyandu_pipeline`, lalu tombol **Trigger** di kanan atas, dan konfirmasi. Sambil
menunggu 1–2 menit, tunjukkan tampilan graph.

> "Pengambilan data berjalan bersamaan, lalu staging, pembersihan, dan pemeriksaan mutu. Di sini alurnya bercabang: lulus masuk
> gudang data, gagal masuk karantina. Karantina berwarna merah muda karena dilewati, bukan karena error."

**3. Tunjukkan run yang gagal.** Buka daftar run, pilih `uji_b_data_buruk__20261116`.

> "Ini uji dengan data rusak yang sengaja dibuat. Sistem menolaknya, dan gudang data tidak berubah."

Cukup tunjukkan riwayatnya. Jangan menjalankan uji kegagalan secara langsung saat demo.

**4. Tunjukkan data lake.** Buka bucket `raw`, lalu folder `internal_laporan_posyandu`.

> "Berkas asli disimpan per sumber dan per tanggal, dan tidak pernah ditimpa."

**Jangan mengunduh atau membuka Excel-nya**, karena ada data pribadi kader.

**5. Tunjukkan gudang data**

Daftar tabel fakta dan dimensi:

```powershell
docker compose exec postgres psql -U postgres -d posyandu_dw -P pager=off -c "\dt dw.*"
```

Jumlah baris per tahun:

```powershell
docker compose exec postgres psql -U postgres -d posyandu_dw -P pager=off -c "select tahun, count(*) as jumlah_baris from mart.kunjungan_posyandu_bulanan group by tahun order by tahun"
```

Hasil pemeriksaan mutu (`t` berarti ya):

```powershell
docker compose exec postgres psql -U postgres -d posyandu_dw -P pager=off -c "select kode_cek, is_kritis, lulus from mart.quality_gate_terakhir order by kode_cek"
```

Hasil pengelompokan:

```powershell
docker compose exec postgres psql -U postgres -d posyandu_dw -P pager=off -c "select label_cluster, count(*) as posyandu from mart.hasil_cluster group by label_cluster order by label_cluster"
```

**6. Tunjukkan dashboard**

1. Tab *Ringkasan & insight*: sebut cakupan 58,7% tahun 2025, lalu bacakan insight 1.
2. Ubah tahun ke 2026: tunjukkan tanda "data belum lengkap".
3. Tab *Tren cakupan*: gulir ke grafik antartahun, naik pada 2024 lalu turun.
4. Tab *Posyandu prioritas (ML)*: tunjukkan daftar prioritas, kolom alasan, lalu buka panel "Alasan memilih K = 6".
5. Pilih satu puskesmas di filter: tunjukkan daftar ikut berubah.

### C. Setelah selesai

```powershell
docker compose stop
```

Data tetap tersimpan. **Jangan pernah mengetik `docker compose down -v`**, karena perintah itu menghapus seluruh data.

### D. Kalau ada masalah

| Masalah | Yang dilakukan |
|---|---|
| Perintah `docker` menampilkan "failed to connect" | Docker Desktop belum menyala; buka dan tunggu *Engine running* |
| Layanan belum `healthy` | tunggu 1–2 menit, lalu ulangi `docker compose ps` |
| Dashboard kosong atau error | jalankan `docker compose restart dashboard`, tunggu 30 detik, muat ulang halaman |
| Airflow tidak terbuka | jalankan `docker compose restart airflow-apiserver`, tunggu 1 menit |
| Internet mati saat demo | **jangan menekan Trigger**: pengambilan data web akan gagal dan diulang beberapa kali dengan jeda beberapa menit. Tunjukkan run sukses `ukur_x1__20261116` di riwayat. Dashboard tetap berjalan tanpa internet |
| Semuanya gagal | gunakan screenshot di `docs/bukti/` dan slide PPT |

---

## 6. Dua puluh pertanyaan dan jawaban singkat

**Tentang masalah dan data**

1. **Apa masalah yang diselesaikan?**
   Dinas sulit menentukan posyandu mana yang dibina dulu, karena datanya tersebar dan Excel-nya 305 kolom. Sistem ini mengubahnya
   menjadi daftar prioritas beserta alasannya.

2. **Datanya hanya 106 ribu baris. Kenapa disebut big data?**
   Volumenya memang kecil, dan saya akui. Yang kuat adalah ragam datanya (Excel, PDF, web) dan masalah mutunya: 2.073 baris janggal.
   Arsitekturnya juga sudah diuji dengan data tiruan 50 kali lebih besar.

3. **Dari mana datanya?**
   Laporan posyandu dari Dinas Kesehatan, data penduduk dari Disdukcapil, dan data stunting dari portal Satu Data Banjarmasin.

4. **Kenapa data aslinya tidak ada di GitHub?**
   Ada data pribadi kader, dan dosen sudah mengonfirmasi tidak perlu diunggah. Sebagai gantinya tersedia data palsu dengan format
   sama, sehingga sistem tetap bisa dicoba.

5. **Bagaimana melindungi data kader?**
   Nama diganti kode rahasia, alamat tidak disimpan di gudang data, dan usia diubah menjadi kelompok umur. Pemeriksaan Q06
   memastikan tidak ada kolom nama atau alamat.

**Tentang pipeline**

6. **Kenapa perlu data lake? Kenapa tidak langsung ke database?**
   Supaya berkas asli tetap ada. Kalau pengolahannya salah, data bisa diproses ulang dari awal. Ini sudah diuji: berkas sumber
   dihapus, dan sistem tetap bisa membangun ulang semuanya dari data lake.

7. **Kenapa diproses sebulan sekali, bukan langsung terus-menerus?**
   Sumbernya berubah bulanan, semesteran, dan tahunan. Pemrosesan terus-menerus tidak memberi manfaat tambahan.

8. **Apa yang terjadi kalau portal web mati?**
   Sistem mencoba 3 kali, lalu mencari berkas cadangan bila pemilik sudah menyiapkannya. Kalau tidak ada, task gagal dan tercatat.
   Gudang data tetap memakai data terakhir yang benar.

9. **Kalau database mati di tengah proses?**
   Sambungan dicoba 5 kali, lalu Airflow mengulang pekerjaannya sampai 3 kali. Memasukkan data bersifat semua atau tidak sama
   sekali, jadi tidak ada data setengah masuk.

10. **Kalau datanya rusak?**
    Berkas rusak ditolak sejak awal. Data yang gagal pemeriksaan kritis masuk karantina. Dua-duanya sudah diuji, dan gudang data
    tidak berubah.

11. **Kenapa angka janggal tidak dihapus?**
    Karena belum tentu salah, dan menghapus berarti menghilangkan bukti. Angkanya ditandai, dan daftarnya menjadi bahan verifikasi
    puskesmas. Sasaran 10.000 ke atas tidak ikut dihitung dalam KPI cakupan.

**Tentang gudang data**

12. **Apa grain tabel fakta utama?**
    Satu baris adalah satu posyandu, satu bulan, dan satu kelompok sasaran.

13. **Kenapa memakai galaxy schema?**
    Ada lima jenis kejadian yang berbeda, yaitu kunjungan, alat, kader, penduduk, dan stunting. Kelimanya berbagi keterangan yang
    sama, misalnya waktu dan wilayah.

14. **Kenapa 490 posyandu punya 503 versi?**
    Ada 13 posyandu yang pindah puskesmas. Riwayatnya disimpan sebagai versi baru, sehingga laporan lama tetap tercatat di
    puskesmas lama.

**Tentang machine learning**

15. **Kenapa K-Means, bukan model prediksi?**
    Tidak ada label seperti "posyandu bermasalah" yang bisa dipelajari. Tujuannya menemukan kelompok yang mirip, dan itu tugas
    clustering. K-Means dipilih karena hasilnya mudah dijelaskan, dan sudah dikonsultasikan dengan dosen.

16. **Kenapa 6 kelompok?**
    Nilai Silhouette untuk 4, 5, dan 6 kelompok hampir sama. Davies-Bouldin pada 6 kelompok paling kecil, dan semua kelompok punya
    tindakan yang jelas. Dengan 5 kelompok, kelompok kekurangan alat hilang. Saya akui 5 kelompok sedikit lebih stabil.

17. **Silhouette hanya 0,211. Bukankah itu jelek?**
    Nilainya memang rendah, artinya batas kelompok tumpang tindih. Kinerja posyandu berubah bertahap, tidak terpisah tajam. Tetap
    sekitar tiga kali lebih baik daripada aturan manual (0,068). Hasilnya alat bantu yang perlu dicek di lapangan.

**Tentang hasil dan keandalan**

18. **Apa temuan paling penting, dan apa sebabnya?**
    Pada Januari–Agustus, cakupan balita naik dari 68,1% (2023) ke 74,2% (2024), lalu turun ke 60,5% (2025) dan 52,1% (2026).
    Sebabnya belum diketahui: bisa kunjungan berkurang, bisa cara pengisian laporan berubah. Dinas perlu memverifikasinya.

19. **Bagaimana kalau laptopnya rusak?**
    Ada backup harian, dan pemulihannya sudah diuji dalam 18 detik. Kelemahannya, cadangan masih di laptop yang sama, sehingga perlu
    disalin ke tempat lain.

20. **Apa kelemahan sistem ini, dan apa langkah berikutnya?**
    Volume datanya kecil, kelompoknya masih tumpang tindih, data alat dan kader berasal dari 2026 sedangkan cakupan dari 2025, dan
    semuanya berjalan di satu laptop. Langkah berikutnya: memisahkan server database, menyalin backup ke lokasi lain, dan memproses
    hanya data yang baru.

### Kalau tidak tahu jawabannya

Jangan menebak angka. Katakan: *"Saya perlu memeriksa buktinya"*, lalu buka `docs/persiapan_demo.md` (tanya jawab lebih rinci) atau
`docs/bukti/README.md` (daftar semua bukti).

---

## Kartu hafalan

| Angka | Arti |
|---|---|
| 3 | sumber data: Excel, PDF, web |
| 106.020 | baris di tabel fakta utama |
| 2.073 | baris bertanda janggal; 826 di antaranya pada 2025 |
| 19 dan 9 | aturan pembersihan dan pemeriksaan mutu |
| 5 dan 7 | tabel fakta dan tabel dimensi |
| 16 | pekerjaan Airflow; 15 sukses, 1 dilewati |
| 78 detik | lama satu run acuan |
| 487 dan 6 | posyandu yang dikelompokkan dan jumlah kelompoknya |
| 0,211 dan 1,274 | Silhouette (mau besar) dan Davies-Bouldin (mau kecil) |
| 58,7% | cakupan balita setahun penuh 2025 |
| 335 dari 490 | posyandu dengan alat rusak atau tidak standar |
| 18 detik | waktu pemulihan dari backup |
