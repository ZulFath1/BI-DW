-- Contoh baris fakta 2025 bertanda anomali: dua baris per nilai bitmask flag_anomali (Sasaran terbesar).
-- Posyandu ditampilkan sebagai surrogate key, tanpa nama.
SELECT posyandu_key, kecamatan, bulan, kelompok, sasaran, cakupan, flag_anomali, jenis FROM (
  SELECT f.posyandu_key, k.nama_kecamatan AS kecamatan, w.bulan, ks.nama_kelompok AS kelompok,
         f.sasaran, f.cakupan, f.flag_anomali,
         concat_ws(' ', CASE WHEN f.flag_anomali & 1 > 0 THEN 'A1' END, CASE WHEN f.flag_anomali & 2 > 0 THEN 'A2' END,
                   CASE WHEN f.flag_anomali & 4 > 0 THEN 'A3' END, CASE WHEN f.flag_anomali & 8 > 0 THEN 'C>S' END,
                   CASE WHEN f.flag_anomali & 16 > 0 THEN 'NEG' END, CASE WHEN f.flag_anomali & 32 > 0 THEN 'S0C' END,
                   CASE WHEN f.flag_anomali & 64 > 0 THEN 'PERSEN' END) AS jenis,
         row_number() OVER (PARTITION BY f.flag_anomali ORDER BY f.sasaran DESC NULLS LAST, f.posyandu_key, w.bulan) AS urut
  FROM dw.fact_kunjungan_bulanan f
  JOIN dw.dim_posyandu p USING (posyandu_key) JOIN dw.dim_kelurahan k ON k.kelurahan_key = p.kelurahan_key
  JOIN dw.dim_waktu w USING (waktu_key) JOIN dw.dim_kelompok_sasaran ks USING (kelompok_key)
  WHERE f.flag_anomali > 0 AND w.tahun = 2025) x
WHERE urut <= 2
ORDER BY flag_anomali, urut;
