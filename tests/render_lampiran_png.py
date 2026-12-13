"""Render bukti lampiran menjadi PNG (dijalankan di container Playwright, profil `bukti`).

1. Berkas teks bukti (keluaran psql/skrip apa adanya) -> PNG bergaya terminal. Baris komentar '# ' di awal berkas
   dibuang; baris '# Perintah: ...' ditampilkan sebagai baris perintah. Tidak ada angka yang diketik ulang.
2. Berkas HTML di /lamp (header Excel sampel, grafik uji skala) -> PNG.
3. Halaman publik portal Satu Data (E2 stunting 2025) -> PNG (tidak memuat data pribadi).

    MSYS_NO_PATHCONV=1 docker compose --profile bukti run --rm -v "$(pwd -W)/tests:/uji" -v "<folder html>:/lamp" \
        --entrypoint python screenshot /uji/render_lampiran_png.py [nama_bukti_teks ...]
"""
from __future__ import annotations

import base64
import html
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BUKTI = Path("/bukti")
LAMP = Path("/lamp")
TEKS = ["66_psql_quarantine", "67_psql_quality_gate", "68_psql_contoh_anomali", "69_psql_tabel_per_schema",
        "70_psql_query_join", "71_psql_ml_evaluasi", "72_lake_versioning_objek", "73_lake_metadata_checksum",
        "74_backup_folder_bucket", "75_log_restore", "89_psql_isi_mart"]
HTML = [("excel_sampel.html", "78_excel_header_sampel.png"), ("grafik_durasi.html", "80_grafik_skala_durasi.png"),
        ("grafik_memori.html", "81_grafik_skala_memori.png")]
WEB = ("https://satudata.banjarmasinkota.go.id/data-statistik/32e25001-5c8f-4b01-ae2c-efbcde39c695",
       "79_web_stunting_2025.png")

# potongan dari screenshot dashboard penuh (tanpa mengambil ulang): sumber, (x, y, lebar, tinggi), keluaran
POTONG = [("84_dashboard_penuh_tab3.png", (385, 1130, 1130, 490), "87_profil_cluster_heatmap.png"),
          ("86_dashboard_penuh_tab5.png", (385, 200, 530, 350), "88_bb25_sesudah_laporan_janggal.png")]

GAYA = """
body { margin: 0; background: #ffffff; }
.term { margin: 16px; background: #1e1e1e; color: #e6e6e6; border-radius: 6px; padding: 14px 18px;
        font: 13px/1.38 'DejaVu Sans Mono', 'Liberation Mono', monospace; white-space: pre; display: inline-block; }
.cmd { color: #9cdcfe; } .err { color: #f48771; } .sql { color: #dcdcaa; } .hd { color: #b5cea8; }
"""
AWAL_SQL = ("SELECT", "FROM", "WHERE", "ORDER", "GROUP", "JOIN", "LIMIT", "CASE", "SUM(", "ROUND(", "COUNT(", "PG_SIZE",
            "CONCAT_WS", "ROW_NUMBER", "AND ", "--", "(XPATH", ")", "FALSE,")


def kelas(b: str) -> str:
    s = b.lstrip()
    if "ERROR:" in b:
        return "err"
    if s.startswith("$ "):
        return "cmd"
    if s.startswith("## ") or s.startswith("== "):
        return "hd"
    if s.upper().startswith(AWAL_SQL) and "|" not in b:
        return "sql"
    return ""


def teks_ke_html(nama: str) -> str:
    baris = (BUKTI / f"{nama}.txt").read_text(encoding="utf-8").splitlines()
    perintah = ""
    while baris and (baris[0].startswith("# ") or not baris[0].strip()):
        if baris[0].startswith("# Perintah:"):
            perintah = "$ " + baris[0][len("# Perintah:"):].strip()
        baris.pop(0)
    isi = ([f'<span class="cmd">{html.escape(perintah)}</span>'] if perintah else [])
    isi += [f'<span class="{kelas(x)}">{html.escape(x)}</span>' if kelas(x) else html.escape(x) for x in baris]
    return f"<html><head><meta charset='utf-8'><style>{GAYA}</style></head><body><div class='term'>" + "\n".join(isi) + "</div></body></html>"


def main() -> None:
    # argumen opsional: hanya bukti teks tertentu (tanpa membuat ulang HTML, potongan, dan halaman web)
    hanya = sys.argv[1:]
    with sync_playwright() as p:
        b = p.chromium.launch()
        hal = b.new_page(viewport={"width": 1200, "height": 800}, device_scale_factor=2)
        for n in (hanya or TEKS):
            hal.set_content(teks_ke_html(n))
            hal.locator(".term").screenshot(path=str(BUKTI / f"{n}.png"))
            print("ditulis", f"{n}.png")
        if hanya:
            b.close()
            return
        for masuk, keluar in HTML:
            if (LAMP / masuk).exists():
                hal.set_content((LAMP / masuk).read_text(encoding="utf-8"))
                hal.wait_for_timeout(300)
                el = hal.locator("svg, .wrap").first
                el.screenshot(path=str(BUKTI / keluar))
                print("ditulis", keluar)
        for src, (x, y, w, h), dst in POTONG:
            hal2 = b.new_page(viewport={"width": 1700, "height": 2200})
            hal2.set_content(f"<html><body style='margin:0'><img src='data:image/png;base64,"
                             + base64.b64encode((BUKTI / src).read_bytes()).decode() + "'></body></html>")
            hal2.screenshot(path=str(BUKTI / dst), clip={"x": x, "y": y, "width": w, "height": h})
            hal2.close()
            print("ditulis", dst, "(potongan", src + ")")
        web = b.new_page(viewport={"width": 1400, "height": 1300})
        try:
            web.goto(WEB[0], wait_until="domcontentloaded", timeout=90000)
            web.wait_for_timeout(15000)
            # hanya panel tabel; panel metadata (nama pejabat penanggung jawab) tidak ikut dipotret
            web.screenshot(path=str(BUKTI / WEB[1]), clip={"x": 140, "y": 430, "width": 745, "height": 870})
            print("ditulis", WEB[1])
        except Exception as e:  # portal bisa lambat/menolak; bukti lain tetap dibuat
            print("GAGAL web:", type(e).__name__, str(e)[:200])
        b.close()


if __name__ == "__main__":
    main()
