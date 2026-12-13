"""Uji black box BB27: koneksi dashboard (user read-only) tidak boleh menulis ke database.

Dijalankan di container dashboard dengan kredensial yang sama persis dengan aplikasi (variabel DASHBOARD_USER,
DASHBOARD_PASSWORD dari .env; kata sandi tidak dicetak):
    docker compose exec -T dashboard python - < tests/uji_blackbox_readonly.py

Setiap percobaan berjalan di transaksi sendiri yang SELALU di-rollback, sehingga walaupun (seharusnya tidak)
ada perintah yang lolos, database tidak berubah. Uji lulus bila semua perintah tulis ditolak dan SELECT tetap jalan.
"""

import os

from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL

url = URL.create("postgresql+psycopg2", username=os.environ["DASHBOARD_USER"], password=os.environ["DASHBOARD_PASSWORD"],
                 host=os.environ.get("DW_HOST", "postgres"), port=int(os.environ.get("DW_PORT", "5432")),
                 database=os.environ["DW_DB"])
eng = create_engine(url)

PERCOBAAN = [
    ("INSERT ke mart", "INSERT INTO mart.dashboard_refresh (batch_id) VALUES ('uji_blackbox')"),
    ("UPDATE mart", "UPDATE mart.hasil_cluster SET tingkat_prioritas = 'Rendah' WHERE false"),
    ("DELETE dw", "DELETE FROM dw.dim_waktu WHERE false"),
    ("TRUNCATE dw", "TRUNCATE dw.fact_stunting_kelurahan"),
    ("CREATE TABLE", "CREATE TABLE mart.uji_blackbox (x int)"),
    ("DROP TABLE", "DROP TABLE mart.ml_evaluasi"),
    ("Matikan read-only lalu INSERT",
     "SET TRANSACTION READ WRITE; INSERT INTO mart.dashboard_refresh (batch_id) VALUES ('uji_blackbox')"),
]

print("# Hasil uji BB27: operasi tulis lewat koneksi dashboard (user read-only)")
with eng.connect() as c:
    r = c.execute(text("SELECT current_user, current_setting('default_transaction_read_only'), "
                       "(SELECT count(*) FROM mart.hasil_cluster)")).first()
    print(f"user koneksi: {r[0]}; default_transaction_read_only = {r[1]}; SELECT mart.hasil_cluster = {r[2]} baris")
    c.rollback()

ditolak = 0
for nama, sql in PERCOBAAN:
    with eng.connect() as c:
        trans = c.begin()
        try:
            c.exec_driver_sql(sql)
            print(f"[LOLOS - TIDAK DIHARAPKAN] {nama}: perintah diterima (di-rollback)")
        except Exception as e:  # yang diharapkan: ditolak database
            ditolak += 1
            pesan = str(getattr(e, "orig", e)).strip().splitlines()[0]
            print(f"[DITOLAK] {nama}: {type(getattr(e, 'orig', e)).__name__}: {pesan}")
        finally:
            trans.rollback()

with eng.connect() as c:
    n = c.execute(text("SELECT count(*) FROM mart.dashboard_refresh WHERE batch_id = 'uji_blackbox'")).scalar()
    t = c.execute(text("SELECT to_regclass('mart.uji_blackbox') IS NULL")).scalar()
print(f"Pemeriksaan akhir: baris 'uji_blackbox' di mart.dashboard_refresh = {n}; tabel mart.uji_blackbox tidak ada = {t}")
print(f"RINGKASAN READONLY: {len(PERCOBAAN)} percobaan tulis, {ditolak} ditolak; "
      f"status {'Berhasil' if ditolak == len(PERCOBAAN) and n == 0 and t else 'Gagal'}")
