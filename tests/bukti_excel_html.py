"""Cetak HTML potongan sheet laporan dari dataset SAMPEL SINTETIS (data_sampel/) untuk lampiran 3.

Memperlihatkan header tiga tingkat (bulan -> kelompok sasaran -> metrik) dan beberapa baris pertama. Dataset asli
tidak dipakai, jadi tidak ada nama posyandu asli. Label header di berkas hanya ada di sel pertama rentangnya, sehingga
lebar rentang dihitung dari sel kosong di sebelah kanannya (sama seperti cara ingestion meratakan header).

    docker compose run --rm --no-deps -T -v "<repo>/data_sampel:/opt/airflow/data_sampel" airflow-scheduler \
        python -m tests.bukti_excel_html > excel_sampel.html
"""
from __future__ import annotations

import html

import openpyxl
from openpyxl.utils import get_column_letter

BERKAS = "/opt/airflow/data_sampel/source/Laporan Kunjungan Posyandu.xlsx"
SHEET, KOLOM, BARIS_DATA = "2025", 10, 6  # 5 kolom identitas + Januari: Ibu Hamil (5 metrik)

GAYA = """
body{margin:0;background:#fff;font:13px Calibri,'Liberation Sans',Arial,sans-serif}
.wrap{display:inline-block;margin:12px;border:1px solid #bbb}
.bar{background:#217346;color:#fff;padding:5px 10px;font-weight:bold}
table{border-collapse:collapse}
td,th{border:1px solid #d0d0d0;padding:3px 6px;white-space:nowrap}
th.col,th.row{background:#efefef;color:#555;font-weight:normal;text-align:center}
td.h{background:#e2efda;font-weight:bold;text-align:center}
td.n{text-align:right}
td.more{color:#777;font-style:italic;text-align:center;background:#fafafa}
.cat{padding:5px 10px;color:#444;font-size:12px}
"""


def main() -> None:
    wb = openpyxl.load_workbook(BERKAS, read_only=False)
    ws = wb[SHEET]
    awal = 1
    while ws.cell(awal, 1).value is None:  # sheet 2025 diawali baris kosong
        awal += 1
    baris = [f"<tr><th class='col'></th>" + "".join(f"<th class='col'>{get_column_letter(c)}</th>" for c in range(1, KOLOM + 1))
             + "<th class='col'>…</th></tr>"]
    # header tingkat 1-3: identitas digabung vertikal; bulan 10 kolom (dipotong), kelompok 5 kolom, metrik 1 kolom
    for i in range(3):
        r = awal + i
        sel = [f"<th class='row'>{r}</th>"]
        c = 1
        while c <= KOLOM:
            v = ws.cell(r, c).value
            if c <= 5:
                if i == 0:
                    sel.append(f"<td class='h' rowspan='3'>{html.escape(str(v))}</td>")
                c += 1
                continue
            lebar = {0: KOLOM - 5, 1: 5, 2: 1}[i]
            sel.append(f"<td class='h' colspan='{lebar}'>{html.escape(str(v))}</td>")
            c += lebar
        lanjut = {0: "Feb … Des", 1: "4 kelompok lain", 2: "… kolom 305"}[i]
        sel.append(f"<td class='more'>{lanjut}</td>")
        baris.append("<tr>" + "".join(sel) + "</tr>")
    for r in range(awal + 3, awal + 3 + BARIS_DATA):
        sel = [f"<th class='row'>{r}</th>"]
        for c in range(1, KOLOM + 1):
            v = ws.cell(r, c).value
            kls = " class='n'" if isinstance(v, (int, float)) or (isinstance(v, str) and v.replace('.', '', 1).isdigit()) else ""
            teks = "" if v is None else str(v)
            teks = teks if len(teks) <= 18 else teks[:17] + "…"  # dipendekkan agar terbaca di halaman A4
            sel.append(f"<td{kls}>{html.escape(teks)}</td>")
        sel.append("<td class='more'>…</td>")
        baris.append("<tr>" + "".join(sel) + "</tr>")
    print(f"<html><head><meta charset='utf-8'><style>{GAYA}</style></head><body><div class='wrap'>"
          f"<div class='bar'>Laporan Kunjungan Posyandu.xlsx — sheet {SHEET} (DATASET SAMPEL SINTETIS)</div>"
          f"<table>{''.join(baris)}</table>"
          f"<div class='cat'>Sheet asli: 305 kolom = 5 identitas + 12 bulan × 5 kelompok × 5 metrik. "
          f"Angka persen sebagian tersimpan sebagai teks. Nama posyandu dan puskesmas pada sampel dikarang.</div>"
          f"</div></body></html>")


if __name__ == "__main__":
    main()
