-- Daftar tabel schema dw beserta jumlah barisnya (bukti 63). Jalankan sebagai etl_user.
SELECT current_user AS pengguna, current_database() AS basis_data, version() ~ 'PostgreSQL 16' AS postgres_16;
SELECT t.table_name AS tabel,
       CASE WHEN t.table_name LIKE 'fact%' THEN 'fakta' ELSE 'dimensi' END AS jenis,
       (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM dw.%I', t.table_name), false, true, '')))[1]::text::bigint AS jumlah_baris
FROM information_schema.tables t
WHERE t.table_schema = 'dw' AND t.table_type = 'BASE TABLE'
ORDER BY 2 DESC, 1;
SELECT count(*) AS tabel_dw,
       sum((xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM dw.%I', table_name), false, true, '')))[1]::text::bigint) AS total_baris
FROM information_schema.tables WHERE table_schema = 'dw' AND table_type = 'BASE TABLE';
