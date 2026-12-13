"""Membuat SALINAN SINTETIS data posyandu yang diperbesar ×N untuk uji skalabilitas (bukan data asli).

    docker compose exec airflow-scheduler python -m tests.buat_data_skala --faktor 10

Hasil: data/uji/skala_x<N>/Laporan Kunjungan Posyandu.xlsx (+ salinan PDF E1 apa adanya), dipakai stack uji
`posyandu_skala` lewat UJI_SUMBER_DIR (tests/uji_skala.sh). Berkas asli di data/source tidak diubah; folder
data/ tidak di-commit.

Setiap posyandu "digandakan" N−1 kali sebagai posyandu sintetis bernama "<nama> SINTETIS 02", "... 03", dst.:
  - sheet 2023–2026 : baris laporan disalin di akhir sheet (semua nilai bulanan sama);
  - sheet Antrop    : baris alat disalin SEBELUM baris total (identitas wilayah diisi lengkap), angka baris total
                      dikalikan N agar rekonsiliasi T14 tetap berlaku;
  - sheet Kader     : baris kader disalin dengan nama posyandu sintetis (nama kader tetap dipseudonimkan pipeline).
Dengan begitu posyandu sintetis punya data alat & kader seperti aslinya (versi pertama generator hanya
memperbanyak laporan; akibatnya fitur ML posyandu sintetis kosong — lihat docs/bukti/31_uji_skala_x10_v1.txt).
Workbook ditulis dalam mode write-only (streaming) agar hemat memori; sel gabungan header tidak dipertahankan,
tetapi nilai header tetap di posisi yang sama (staging membaca nilai, bukan format).
"""

from __future__ import annotations

import argparse
import shutil

import openpyxl

from common.config import SUMBER_DIR, UJI_DIR
from etl.staging_excel import IDENTITAS_LAPORAN, SHEET_LAPORAN, _cari_header

NAMA_XLSX = "Laporan Kunjungan Posyandu.xlsx"
NAMA_PDF = "Buku Data Agregat Kependudukan Kota Banjarmasin Semester 2 Tahun 2025.pdf"


def akhiran(nama, k: int):
    return f"{nama} SINTETIS {k:02d}" if nama not in (None, "") else nama


def kosong(r) -> bool:
    return all(c is None or (isinstance(c, str) and not c.strip()) for c in r)


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--faktor", type=int, required=True)
    f = p.parse_args().faktor
    tujuan = UJI_DIR / f"skala_x{f}"
    tujuan.mkdir(parents=True, exist_ok=True)
    src = openpyxl.load_workbook(SUMBER_DIR / NAMA_XLSX, read_only=True, data_only=True)
    out = openpyxl.Workbook(write_only=True)
    ringkas = {}
    for nama in src.sheetnames:
        ws = out.create_sheet(nama)
        rows = [list(r) for r in src[nama].iter_rows(values_only=True)]
        if nama in SHEET_LAPORAN:
            h = _cari_header(rows, IDENTITAS_LAPORAN[0])
            data = [r for r in rows[h + 3:] if not kosong(r)]
            for r in rows:
                ws.append(r)
            no = len(data)
            for k in range(2, f + 1):
                for r in data:
                    no += 1
                    ws.append([no] + r[1:4] + [akhiran(r[4], k)] + r[5:])
            ringkas[nama] = no
        elif nama == "Antrop":
            h = _cari_header(rows, "NO")
            awal, data, total = rows[:h + 3], [], []
            isi = [None, None, None]  # kecamatan, puskesmas, kelurahan (isi dari baris atas, T14)
            for r in rows[h + 3:]:
                if kosong(r):
                    continue
                ada_identitas = any(c not in (None, "") for c in r[:6])
                if not ada_identitas:
                    total.append(r)
                    continue
                for j in range(3):
                    if r[1 + j] not in (None, ""):
                        isi[j] = r[1 + j]
                data.append((r, list(isi)))
            for r in awal:
                ws.append(r)
            for r, _ in data:
                ws.append(r)
            for k in range(2, f + 1):
                for r, idt in data:
                    ws.append([r[0]] + idt + [r[4], akhiran(r[5], k)] + r[6:])
            for r in total:  # baris total dikalikan faktor
                ws.append([c * f if isinstance(c, (int, float)) and not isinstance(c, bool) else c for c in r])
            ringkas[nama] = len(data) * f
        elif nama == "Kader":
            h = _cari_header(rows, "No")
            header = [str(c).strip() if c is not None else "" for c in rows[h]]
            jn = header.index("Nama Posyandu")
            data = [r for r in rows[h + 1:] if not kosong(r)]
            for r in rows:
                ws.append(r)
            no = len(data)
            for k in range(2, f + 1):
                for r in data:
                    no += 1
                    r2 = list(r)
                    r2[0] = no
                    r2[jn] = akhiran(r[jn], k)
                    ws.append(r2)
            ringkas[nama] = no
        else:
            for r in rows:
                ws.append(r)
    src.close()
    out.save(tujuan / NAMA_XLSX)
    shutil.copy2(SUMBER_DIR / NAMA_PDF, tujuan / NAMA_PDF)
    ukuran = (tujuan / NAMA_XLSX).stat().st_size
    print(f"faktor {f}: " + ", ".join(f"{s} {v} baris" for s, v in ringkas.items())
          + f"; berkas {ukuran / 1_048_576:.1f} MB -> {tujuan}")


if __name__ == "__main__":
    main()
