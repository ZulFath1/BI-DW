-- Ringkasan evaluasi K-Means (set fitur utama) dari mart.ml_evaluasi
SELECT k, round(silhouette::numeric, 3) AS silhouette, round(davies_bouldin::numeric, 3) AS davies_bouldin,
       round(calinski_harabasz::numeric, 0) AS calinski_h, round(inertia::numeric, 0) AS inertia,
       round(stabilitas_ari::numeric, 2) AS ari_seed, is_terpilih AS terpilih
FROM mart.ml_evaluasi
WHERE algoritma = 'kmeans' AND set_fitur = (SELECT set_fitur FROM mart.ml_evaluasi WHERE is_terpilih LIMIT 1)
ORDER BY k;
