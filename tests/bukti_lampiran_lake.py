"""Bukti lampiran (baca saja): versioning dan isi raw zone, metadata/checksum satu objek, isi folder dan bucket backup.

Dijalankan di container scheduler (punya kredensial S3 dari environment, tidak dicetak):

    docker compose exec -T -w /opt/airflow/project airflow-scheduler python -m tests.bukti_lampiran_lake <72|73|74>

Tidak mengubah objek, bucket, maupun berkas backup. Kredensial dan isi .env tidak pernah dicetak.
"""
from __future__ import annotations

import os
import sys
from collections import defaultdict
from pathlib import Path

from common.lake import buat_klien_s3, bucket_raw
from tests.ukur_performa import bucket_backup


def pendek(key: str, n: int = 62) -> str:
    """Nama objek panjang dipendekkan di tengah agar muat di gambar lampiran (key lengkap ada di bukti 15/72 teks)."""
    return key if len(key) <= n else key[: n - 22] + "…" + key[-21:]


def mib(n: int) -> str:
    return f"{n / 1_048_576:,.2f} MiB".replace(",", "_").replace(".", ",").replace("_", ".")


def objek(s3, bucket: str) -> list[dict]:
    return [o for h in s3.get_paginator("list_objects_v2").paginate(Bucket=bucket) for o in h.get("Contents", [])]


def versi(s3, bucket: str) -> dict[str, int]:
    n: dict[str, int] = defaultdict(int)
    for h in s3.get_paginator("list_object_versions").paginate(Bucket=bucket):
        for v in h.get("Versions", []):
            n[v["Key"]] += 1
    return n


def b72(s3) -> None:
    raw = bucket_raw()
    print(f"$ s3.get_bucket_versioning(Bucket='{raw}')")
    print("Status versioning:", s3.get_bucket_versioning(Bucket=raw).get("Status"))
    print(f"\n$ s3.list_objects_v2(Bucket='{raw}') dikelompokkan per sumber (folder pertama)")
    obj, nv = objek(s3, raw), versi(s3, raw)
    per = defaultdict(lambda: [0, 0, 0])
    for o in obj:
        k = o["Key"].split("/")[0]
        per[k][0] += 1
        per[k][1] += o["Size"]
        per[k][2] += nv.get(o["Key"], 0)
    print(f"{'sumber':32} {'objek':>5} {'versi':>5} {'ukuran':>12}")
    print("-" * 58)
    for k, (n, b, v) in sorted(per.items()):
        print(f"{k:32} {n:5} {v:5} {mib(b):>12}")
    print("-" * 58)
    print(f"{'total':32} {len(obj):5} {sum(nv.values()):5} {mib(sum(o['Size'] for o in obj)):>12}")
    print("(objek di folder uji/ adalah berkas uji data buruk, bukan data produksi)")
    print(f"\n$ daftar objek (sumber/tanggal_ingest/berkas)")
    for o in sorted(obj, key=lambda o: o["Key"]):
        print(f"{o['LastModified']:%Y-%m-%d %H:%M}  {o['Size']:>10,}  {pendek(o['Key'])}")


def b73(s3) -> None:
    raw = bucket_raw()
    key = sorted(o["Key"] for o in objek(s3, raw) if o["Key"].startswith("internal_laporan_posyandu/"))[-1]
    h = s3.head_object(Bucket=raw, Key=key)
    print(f"$ s3.head_object(Bucket='{raw}', Key='{key}')")
    for f in ("ContentType", "ContentLength", "ETag", "LastModified", "VersionId"):
        print(f"{f:14}: {h.get(f)}")
    print("Metadata      :")
    for k, v in sorted(h.get("Metadata", {}).items()):
        print(f"  {k:24} = {v}")
    print(f"\n$ semua salinan Excel internal di raw zone dan checksum sha256 di metadata objek")
    for o in sorted((o for o in objek(s3, raw) if o["Key"].startswith("internal_laporan_posyandu/")), key=lambda o: o["Key"]):
        sha = s3.head_object(Bucket=raw, Key=o["Key"]).get("Metadata", {}).get("sha256", "")
        print(f"{o['Key']:68} {o['Size']:>10,}  {sha[:20]}…")


def b74(s3) -> None:
    bk = Path(os.environ.get("BACKUP_DIR", "/opt/airflow/project/backup/output"))
    print(f"$ isi folder backup lokal {bk.relative_to('/opt/airflow/project') if bk.is_relative_to('/opt/airflow/project') else bk}")
    for d in sorted((bk / "db").iterdir()):
        if d.is_dir():
            isi = sorted(p for p in d.iterdir() if p.is_file())
            print(f"db/{d.name}/  " + ", ".join(f"{p.name} {p.stat().st_size:,} B" for p in isi))
    lake = [p for p in (bk / "lake").rglob("*") if p.is_file()] if (bk / "lake").exists() else []
    print(f"lake/  mirror raw zone: {len(lake)} berkas, {mib(sum(p.stat().st_size for p in lake))}")
    tot = sum(p.stat().st_size for p in bk.rglob("*") if p.is_file())
    print(f"total folder backup: {mib(tot)}")
    b = bucket_backup()
    obj = objek(s3, b)
    print(f"\n$ s3.list_objects_v2(Bucket='{b}')  ({len(obj)} objek, {mib(sum(o['Size'] for o in obj))})")
    for o in sorted(obj, key=lambda o: o["Key"]):
        print(f"{o['LastModified']:%Y-%m-%d %H:%M}  {o['Size']:>10,}  {pendek(o['Key'])}")


if __name__ == "__main__":
    {"72": b72, "73": b73, "74": b74}[sys.argv[1]](buat_klien_s3())
