-- =====================================================================
-- blackbox_oracle.sql: nilai harapan (oracle) untuk uji black box dashboard.
-- Dihitung langsung dari DWH (dw.*) dan keluaran model (mart.hasil_cluster, mart.ml_evaluasi),
-- TIDAK memakai kode dashboard, sehingga menjadi pembanding yang independen.
-- Keluaran: baris "kunci|nilai". Dijalankan oleh tests/uji_blackbox.sh.
-- =====================================================================
\pset format unaligned
\pset tuples_only on
\pset fieldsep '|'

-- Basis: fakta kunjungan + waktu + versi posyandu + kelurahan
CREATE TEMP VIEW v AS
SELECT w.tahun, w.bulan, p.posyandu_id, f.puskesmas_baris, kl.nama_kecamatan, f.kelompok_key, f.status_key,
       f.flag_anomali, f.sasaran, f.cakupan
FROM (SELECT f.*, p2.puskesmas AS puskesmas_baris FROM dw.fact_kunjungan_bulanan f
      JOIN dw.dim_posyandu p2 USING (posyandu_key)) f
JOIN dw.dim_waktu w USING (waktu_key)
JOIN dw.dim_posyandu p USING (posyandu_key)
JOIN dw.dim_kelurahan kl ON kl.kelurahan_key = p.kelurahan_key
WHERE w.bulan BETWEEN 1 AND 12;

-- KPI K38: Terlapor, bukan A1 (bit 1), cakupan terisi, sasaran > 0
CREATE TEMP VIEW kpi AS SELECT * FROM v
WHERE status_key = 1 AND flag_anomali & 1 = 0 AND cakupan IS NOT NULL AND sasaran > 0;

SELECT 'posyandu_' || tahun, count(DISTINCT posyandu_id) FROM v GROUP BY tahun ORDER BY tahun;

-- 2026: bulan terakhir yang punya laporan, dan bulan dengan < 80% posyandu melapor
SELECT 'bulan_data_terakhir_2026', max(bulan) FROM v WHERE tahun = 2026 AND status_key = 1;
SELECT 'bulan_kurang_2026', string_agg(bulan || ':' || pct, ',' ORDER BY bulan) FROM (
  SELECT bulan, round(100.0 * count(DISTINCT posyandu_id) FILTER (WHERE status_key = 1)
                     / count(DISTINCT posyandu_id)) AS pct
  FROM v WHERE tahun = 2026 GROUP BY bulan) x
WHERE pct > 0 AND pct < 80;

SELECT 'kpi_bayi_balita_2025_kota', round(100.0 * sum(cakupan) / sum(sasaran), 1)
FROM kpi WHERE tahun = 2025 AND kelompok_key = 2;
SELECT 'kpi_bayi_balita_2025_' || replace(lower(nama_kecamatan), ' ', '_'), round(100.0 * sum(cakupan) / sum(sasaran), 1)
FROM kpi WHERE tahun = 2025 AND kelompok_key = 2 GROUP BY nama_kecamatan ORDER BY 1;
SELECT 'kpi_bayi_balita_2023_kota', round(100.0 * sum(cakupan) / sum(sasaran), 1)
FROM kpi WHERE tahun = 2023 AND kelompok_key = 2;

SELECT 'posyandu_2025_utara', count(DISTINCT posyandu_id) FROM v WHERE tahun = 2025 AND nama_kecamatan = 'BANJARMASIN UTARA';
SELECT 'puskesmas_utara', count(DISTINCT puskesmas_baris) FROM v WHERE nama_kecamatan = 'BANJARMASIN UTARA';
SELECT 'posyandu_2025_teluk_dalam', count(DISTINCT posyandu_id) FROM v WHERE tahun = 2025 AND puskesmas_baris = 'TELUK DALAM';
SELECT 'posyandu_2025_k1', count(DISTINCT v.posyandu_id) FROM v JOIN mart.hasil_cluster h USING (posyandu_id)
WHERE v.tahun = 2025 AND h.label_cluster LIKE 'K1 %';
SELECT 'posyandu_2025_utara_k1', count(DISTINCT v.posyandu_id) FROM v JOIN mart.hasil_cluster h USING (posyandu_id)
WHERE v.tahun = 2025 AND v.nama_kecamatan = 'BANJARMASIN UTARA' AND h.label_cluster LIKE 'K1 %';
-- Kombinasi yang seharusnya kosong
SELECT 'posyandu_2025_belum_dicluster', count(DISTINCT v.posyandu_id) FROM v LEFT JOIN mart.hasil_cluster h USING (posyandu_id)
WHERE v.tahun = 2025 AND h.posyandu_id IS NULL;
SELECT 'posyandu_2025_9nopember_k2', count(DISTINCT v.posyandu_id) FROM v JOIN mart.hasil_cluster h USING (posyandu_id)
WHERE v.tahun = 2025 AND v.puskesmas_baris = '9 NOPEMBER' AND h.label_cluster LIKE 'K2 %';

-- Keluaran model
SELECT 'prioritas_' || lower(tingkat_prioritas), count(*) FROM mart.hasil_cluster GROUP BY 1 ORDER BY 1;
SELECT 'cluster_' || split_part(label_cluster, ' ', 1), count(*) FROM mart.hasil_cluster GROUP BY 1 ORDER BY 1;
SELECT 'model_k', k FROM mart.ml_evaluasi WHERE is_terpilih;
SELECT 'model_silhouette', round(silhouette::numeric, 3) FROM mart.ml_evaluasi WHERE is_terpilih;
SELECT 'model_dbi', round(davies_bouldin::numeric, 3) FROM mart.ml_evaluasi WHERE is_terpilih;
SELECT 'model_ari', round(stabilitas_ari::numeric, 2) FROM mart.ml_evaluasi WHERE is_terpilih;
SELECT 'baseline_silhouette', round(e.silhouette::numeric, 3) FROM mart.ml_evaluasi e
JOIN mart.ml_evaluasi t ON t.is_terpilih AND t.set_fitur = e.set_fitur WHERE e.algoritma = 'aturan';

-- Tren antartahun bayi balita, Jan–Agu (bulan lengkap terakhir 2026), kota dan dua puskesmas untuk uji judul insight
SELECT 'tren_jan_agu_kota', string_agg(tahun || ':' || p, ',' ORDER BY tahun) FROM (
  SELECT tahun, round(100.0 * sum(cakupan) / sum(sasaran), 1) p FROM kpi WHERE kelompok_key = 2 AND bulan <= 8 GROUP BY tahun) x;
SELECT 'tren_jan_agu_' || replace(lower(puskesmas_baris), ' ', '_'), string_agg(tahun || ':' || p, ',' ORDER BY tahun) FROM (
  SELECT puskesmas_baris, tahun, round(100.0 * sum(cakupan) / sum(sasaran), 1) p FROM kpi
  WHERE kelompok_key = 2 AND bulan <= 8 AND puskesmas_baris IN ('9 NOPEMBER', 'PEKAUMAN') GROUP BY 1, 2) x GROUP BY 1;
