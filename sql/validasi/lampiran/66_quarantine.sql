-- Isi tabel karantina dq.quarantine (kolom data tidak ditampilkan karena memuat posyandu_id dari nama posyandu)
SELECT q_id, batch_id, tahap, sumber, left(alasan, 58) AS alasan
FROM dq.quarantine ORDER BY q_id;
