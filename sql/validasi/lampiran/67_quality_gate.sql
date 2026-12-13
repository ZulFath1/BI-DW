-- Hasil quality gate Q01-Q09 untuk batch yang ada di DWH sekarang
SELECT kode_cek, fase, is_kritis AS kritis, lulus, left(nilai, 78) AS nilai
FROM dq.quality_result
WHERE batch_id = (SELECT max(batch_id) FROM dw.fact_kunjungan_bulanan)
ORDER BY kode_cek;
