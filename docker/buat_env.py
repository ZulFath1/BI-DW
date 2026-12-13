"""Membuat .env dari .env.example: setiap nilai rahasia yang kosong diisi nilai acak.

Dijalankan dari folder project (tidak perlu Python di laptop):
    docker run --rm -v "${PWD}:/w" -w /w python:3.12-slim python docker/buat_env.py            # data asli
    docker run --rm -v "${PWD}:/w" -w /w python:3.12-slim python docker/buat_env.py --sampel   # data sampel sintetis

.env yang sudah ada TIDAK ditimpa. Nilai rahasia tidak dicetak ke terminal.
"""

import base64
import os
import secrets
import sys
from pathlib import Path

CONTOH, TUJUAN = Path(".env.example"), Path(".env")
BUKAN_RAHASIA = {"LAKE_ROOT_USER": "lakeadmin"}
SAMPEL = {"DATA_SUMBER_HOST": "./data_sampel/source", "SUMBER_E2": "lokal"}


def main() -> int:
    if TUJUAN.exists():
        print(".env sudah ada; tidak diubah. Hapus atau ganti namanya dulu bila ingin membuat ulang.")
        return 1
    sampel, diisi, baris = "--sampel" in sys.argv[1:], [], []
    for b in CONTOH.read_text(encoding="utf-8").splitlines():
        nama, sama, nilai = b.partition("=")
        if sama and not b.lstrip().startswith("#"):
            if sampel and nama in SAMPEL:
                nilai = SAMPEL[nama]
            elif not nilai.strip():
                nilai = BUKAN_RAHASIA.get(nama) or (
                    base64.urlsafe_b64encode(os.urandom(32)).decode() if nama == "AIRFLOW_FERNET_KEY"
                    else secrets.token_hex(24))
                diisi.append(nama)
            b = f"{nama}={nilai}"
        baris.append(b)
    TUJUAN.write_text(chr(10).join(baris) + chr(10), encoding="utf-8", newline=chr(10))
    print(f".env dibuat ({'data sampel' if sampel else 'data asli'}); {len(diisi)} nilai kosong diisi: {', '.join(diisi)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
