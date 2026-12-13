-- Query OLAP: cakupan bayi balita 2025 per kecamatan (fakta + 4 dimensi; Terlapor, tanpa anomali A1)
SELECT k.nama_kecamatan AS kecamatan,
       count(DISTINCT p.posyandu_id) AS posyandu,
       sum(f.sasaran) AS sasaran, sum(f.cakupan) AS cakupan,
       round(100.0 * sum(f.cakupan) / sum(f.sasaran), 1) AS persen_cakupan
FROM dw.fact_kunjungan_bulanan f
JOIN dw.dim_posyandu p USING (posyandu_key)
JOIN dw.dim_kelurahan k ON k.kelurahan_key = p.kelurahan_key
JOIN dw.dim_waktu w USING (waktu_key)
JOIN dw.dim_kelompok_sasaran ks USING (kelompok_key)
JOIN dw.dim_status_data s USING (status_key)
WHERE w.tahun = 2025 AND ks.nama_kelompok = 'Bayi Balita' AND s.nama_status = 'Terlapor'
  AND f.flag_anomali & 1 = 0 AND f.cakupan IS NOT NULL
GROUP BY ROLLUP (k.nama_kecamatan)
ORDER BY k.nama_kecamatan NULLS LAST;
