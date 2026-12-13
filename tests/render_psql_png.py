"""Render keluaran psql (berkas teks bukti) menjadi PNG bergaya terminal untuk lampiran laporan.

Isi gambar adalah teks keluaran psql apa adanya (baris komentar '#' di awal berkas bukti dibuang dan diganti
satu baris perintah). Tidak ada angka yang diketik ulang. Dijalankan di container Playwright:

    MSYS_NO_PATHCONV=1 docker compose --profile bukti run --rm -v "$(pwd -W)/tests:/uji" \
        --entrypoint python screenshot /uji/render_psql_png.py
"""
import html
from pathlib import Path

from playwright.sync_api import sync_playwright

BUKTI = Path("/bukti")
BERKAS = [
    ("63_psql_tabel_dwh.txt", "63_psql_tabel_dwh.png",
     "$ docker compose exec -T postgres psql -U etl_user -d posyandu_dw -e -f - < sql/validasi/06_daftar_tabel_dw.sql"),
    ("64_psql_uji_dashboard_ro.txt", "64_psql_uji_dashboard_ro.png",
     "$ docker compose exec -T postgres psql -U dashboard_ro -d posyandu_dw -e -f /tmp/q2.sql   # isi = sql/validasi/07_uji_dashboard_ro.sql"),
]

GAYA = """
body { margin: 0; background: #ffffff; }
.term { margin: 16px; background: #1e1e1e; color: #e6e6e6; border-radius: 6px; padding: 14px 18px;
        font: 13px/1.38 'DejaVu Sans Mono', 'Liberation Mono', monospace; white-space: pre; display: inline-block; }
.cmd { color: #9cdcfe; }
.err { color: #f48771; }
.sql { color: #dcdcaa; }
"""


def kelas(baris: str) -> str:
    if "ERROR:" in baris:
        return "err"
    if baris.lstrip().upper().startswith(("SELECT", "INSERT", "UPDATE", "DELETE", "CREATE", "SET ", "FROM", "WHERE",
                                          "ORDER", "CASE", "(XPATH", "SUM(")) \
            or (baris.startswith("       ") and "|" not in baris and baris.strip()):
        return "sql"
    return ""


def main() -> None:
    with sync_playwright() as p:
        b = p.chromium.launch()
        hal = b.new_page(viewport={"width": 1200, "height": 800}, device_scale_factor=2)
        for masuk, keluar, perintah in BERKAS:
            baris = [x for x in (BUKTI / masuk).read_text(encoding="utf-8").splitlines() if not x.startswith("#")]
            while baris and not baris[0].strip():
                baris.pop(0)
            isi = [f'<span class="cmd">{html.escape(perintah)}</span>']
            isi += [f'<span class="{kelas(x)}">{html.escape(x)}</span>' if kelas(x) else html.escape(x) for x in baris]
            hal.set_content(f"<html><head><style>{GAYA}</style></head><body><div class='term'>"
                            + "\n".join(isi) + "</div></body></html>")
            hal.locator(".term").screenshot(path=str(BUKTI / keluar))
            print("ditulis", keluar)
        b.close()


if __name__ == "__main__":
    main()
