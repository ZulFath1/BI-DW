-- Uji akses akun dashboard_ro (bukti 64): SELECT harus berhasil, perintah tulis harus ditolak.
-- Aman dijalankan: semua perintah tulis memakai WHERE false atau ditolak sebelum berjalan.
SELECT current_user AS pengguna, current_setting('default_transaction_read_only') AS baca_saja;
SELECT count(*) AS baris_fakta_kunjungan FROM dw.fact_kunjungan_bulanan;
SELECT count(*) AS posyandu_di_mart FROM mart.posyandu_profil;
INSERT INTO dw.dim_status_data SELECT * FROM dw.dim_status_data WHERE false;
UPDATE dw.fact_kunjungan_bulanan SET sasaran = 0 WHERE false;
DELETE FROM mart.posyandu_profil WHERE false;
CREATE TABLE mart.uji_tulis (x int);
SET default_transaction_read_only = off;
UPDATE dw.fact_kunjungan_bulanan SET sasaran = 0 WHERE false;
