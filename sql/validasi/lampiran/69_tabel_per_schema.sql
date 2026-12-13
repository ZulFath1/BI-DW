-- Jumlah tabel dan baris pada setiap schema database posyandu_dw
SELECT t.table_schema AS schema, count(*) AS jumlah_tabel,
       sum((xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM %I.%I', t.table_schema, t.table_name),
           false, true, '')))[1]::text::bigint) AS jumlah_baris,
       pg_size_pretty(sum(pg_total_relation_size(format('%I.%I', t.table_schema, t.table_name)::regclass))) AS ukuran
FROM information_schema.tables t
WHERE t.table_schema IN ('stg', 'curated', 'dq', 'dw', 'mart') AND t.table_type = 'BASE TABLE'
GROUP BY t.table_schema
ORDER BY array_position(ARRAY['stg', 'curated', 'dq', 'dw', 'mart'], t.table_schema::text);
