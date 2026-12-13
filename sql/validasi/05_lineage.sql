-- Query validasi 05: lineage satu baris fakta DWH sampai berkas di raw zone.
-- Jalankan: docker compose exec -T postgres psql -U postgres -d posyandu_dw < sql/validasi/05_lineage.sql
-- Tidak menampilkan nama posyandu; hanya sheet, nomor baris, kolom Excel, nilai asli vs nilai DWH, objek raw, dan SHA-256.
-- Lineage satu baris fakta: DWH -> staging (sheet, baris, kolom Excel) -> manifest -> objek raw zone + SHA-256
SELECT f.batch_id, f.tahun_sheet, f.baris_sumber, s.kolom_sumber_awal, s.bulan_ke, s.kelompok_ke,
       s.sasaran_asli, f.sasaran, s.cakupan_asli, f.cakupan,
       m.bucket || '/' || m.object_key AS objek_raw, left(m.sha256, 12) AS sha256_awal
FROM dw.fact_kunjungan_bulanan f
JOIN dw.dim_waktu w USING (waktu_key)
JOIN stg.kunjungan_bulanan s ON s.batch_id = f.batch_id AND s.tahun_sheet = f.tahun_sheet
     AND s.baris_sumber = f.baris_sumber AND s.bulan_ke = w.bulan AND s.kelompok_ke = f.kelompok_key
JOIN dq.ingest_manifest m ON m.manifest_id = s.manifest_id
WHERE w.tahun = 2025 AND w.bulan = 12 AND f.kelompok_key = 2 AND f.flag_anomali = 0 AND f.status_key = 1
ORDER BY f.baris_sumber LIMIT 3;
