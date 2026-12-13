-- Isi data mart: jumlah baris setiap tabel schema mart dan totalnya (baca saja)
SELECT coalesce(t.table_name, 'TOTAL') AS tabel_mart,
       sum((xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM mart.%I', t.table_name),
           false, true, '')))[1]::text::bigint) AS jumlah_baris
FROM information_schema.tables t
WHERE t.table_schema = 'mart' AND t.table_type = 'BASE TABLE'
GROUP BY ROLLUP (t.table_name)
ORDER BY t.table_name NULLS LAST;
