"""Membuat DATASET SAMPEL SINTETIS: format sama dengan sumber asli, isi seluruhnya dikarang.

    docker compose run --rm --no-deps -v "./data_sampel:/opt/airflow/data_sampel" airflow-scheduler \
        python -m tests.buat_data_sampel

Hasil (folder data_sampel/source/, ikut di-commit agar pipeline bisa dijalankan tanpa data asli):
  Laporan Kunjungan Posyandu.xlsx       sheet 2023-2026 (305 kolom, header 3 tingkat), Antrop, Kader
  Buku Data Agregat ... Tahun 2025.pdf  Tabel 6-12 (penduduk per kelurahan menurut kelompok umur)
  eksternal/stunting_2024.html, _2025   bentuk halaman portal Satu Data

Skrip ini TIDAK membaca data asli. Semua angka berasal dari pembangkit acak berbenih tetap (SEED). Nama posyandu
"CONTOH n", nama kader "Kader Contoh nnn", dan nama puskesmas "PUSKESMAS CONTOH n" adalah karangan. Yang nyata
hanya nama dan kode 52 kelurahan/5 kecamatan (wilayah administratif publik), karena pipeline mencocokkannya.

Kasus data kotor yang sengaja dimasukkan supaya aturan transform dan quality gate terlihat bekerja: persen berupa
teks, Sasaran >= 10.000 (A1), lonjakan Sasaran (A3), Cakupan > Sasaran, nilai negatif, Cakupan kosong dengan persen
0 (T07), kader tanpa jenis kelamin (T13), sel '-' pada alat, sel gabungan kosong pada Antrop, baris total tanpa label.
"""

from __future__ import annotations

import os
import random
from datetime import datetime
from pathlib import Path

import openpyxl

from etl.staging_excel import (ALAT, BULAN, HEADER_KADER, IDENTITAS_ANTROP, IDENTITAS_LAPORAN, KELOMPOK, KONDISI, METRIK,
                               N_KOLOM_ANTROP, N_KOLOM_LAPORAN, J_TENSI, kolom_metrik)
from etl.staging_pdf import URUTAN_UMUR

SEED = 20261204
TUJUAN = Path(os.environ.get("DATA_SAMPEL_DIR", "/opt/airflow/data_sampel")) / "source"
NAMA_XLSX = "Laporan Kunjungan Posyandu.xlsx"
NAMA_PDF = "Buku Data Agregat Kependudukan Kota Banjarmasin Semester 2 Tahun 2025.pdf"

# Wilayah administratif publik. Urutan = urutan tabel 8-12 pada buku; kode kelurahan = kode kecamatan + .1001 dst.
WILAYAH = [
    ("BANJARMASIN SELATAN", "63.71.01", "MANTUIL;KELAYAN SELATAN;PEKAUMAN;KELAYAN BARAT;KELAYAN TENGAH;KELAYAN DALAM;"
     "MURUNG RAYA;KELAYAN TIMUR;TANJUNG PAGAR;PEMURUS DALAM;PEMURUS BARU;BASIRIH SELATAN"),
    ("BANJARMASIN TIMUR", "63.71.02", "KURIPAN;KEBUN BUNGA;KARANG MEKAR;SUNGAI BILU;SUNGAI LULUT;BANUA ANYAR;PENGAMBANGAN;"
     "PEKAPURAN RAYA;PEMURUS LUAR"),
    ("BANJARMASIN BARAT", "63.71.03", "BELITUNG UTARA;BELITUNG SELATAN;PELAMBUAN;TELAGA BIRU;TELAWANG;TELUK TIRAM;"
     "KUIN SELATAN;KUIN CERUCUK;BASIRIH"),
    ("BANJARMASIN UTARA", "63.71.04", "ALALAK TENGAH;ALALAK UTARA;ALALAK SELATAN;SUNGAI JINGAH;SUNGAI MIAI;SURGI MUFTI;"
     "PANGERAN;ANTASAN KECIL TIMUR;KUIN UTARA;SUNGAI ANDAI"),
    ("BANJARMASIN TENGAH", "63.71.05", "KERTAK BARU ILIR;KERTAK BARU ULU;MAWAR;TELUK DALAM;ANTASAN BESAR;PASAR LAMA;"
     "SEBERANG MESJID;GADANG;MELAYU;SUNGAI BARU;PEKAPURAN LAUT;KELAYAN LUAR"),
]
KELURAHAN = [(kec, kk, f"{kk}.{1001 + i}", kel) for kec, kk, isi in WILAYAH for i, kel in enumerate(isi.split(";"))]
POSYANDU_PER_KELURAHAN = 3
SASARAN = {"Ibu Hamil": (3, 9), "Bayi Balita": (30, 80), "Usia Sekolah dan Remaja": (60, 160),
           "Usia Produktif": (150, 400), "Lansia": (25, 80)}
# Lima profil karangan agar clustering menemukan kelompok: (peluang, cakupan, alat baik 0-5, jumlah kader, kader terlatih)
PROFIL = [(0.26, 0.38, 4, 5, 0.45), (0.22, 0.75, 4, 5, 0.08), (0.18, 0.60, 1, 5, 0.60), (0.22, 0.76, 5, 5, 0.92),
          (0.12, 0.50, 3, 8, 0.50)]
FAKTOR_TAHUN = {2023: 0.97, 2024: 1.02, 2025: 1.0, 2026: 0.98}
ROMAWI = ["I", "II", "III", "IV", "V"]


def buat_posyandu(rng: random.Random) -> list[dict]:
    daftar = []
    for i, (kec, _, _, kel) in enumerate(KELURAHAN):
        for n in range(1, POSYANDU_PER_KELURAHAN + 1):
            _, cak, alat, kader, latih = rng.choices(PROFIL, weights=[p[0] for p in PROFIL])[0]
            daftar.append({
                "kec": kec, "kel": kel, "n": n, "pkm": f"PUSKESMAS CONTOH {i // 4 + 1}",
                "cakupan": min(0.95, max(0.1, rng.gauss(cak, 0.05))), "alat": min(5, max(0, alat + rng.choice([-1, 0, 0, 1]))),
                "kader": max(3, kader + rng.choice([-1, 0, 0, 1])), "latih": latih,
                "anomali": rng.random() < 0.13, "baru2025": n == POSYANDU_PER_KELURAHAN and i % 3 == 0,
                "sasaran": {k: rng.randint(*r) for k, r in SASARAN.items()},
            })
    return daftar


# ---------------------------------------------------------------- Excel
def _angka_bulanan(rng: random.Random, p: dict, tahun: int, bulan: int, kelompok: str) -> list:
    """[Sasaran, Cakupan, % Dilayani, Dirujuk, % Dirujuk] satu sel bulan x kelompok."""
    if tahun <= 2024 and kelompok in ("Usia Sekolah dan Remaja", "Usia Produktif"):
        return [None] * 5                               # kategori belum berlaku -> status Tidak berlaku
    sas = max(1, p["sasaran"][kelompok] + rng.randint(-2, 2))
    if p["anomali"] and tahun == 2025 and rng.random() < 0.25:
        sas *= 8                                        # lonjakan Sasaran (A3, kadang juga A2)
    cak = min(sas, max(0, round(sas * p["cakupan"] * FAKTOR_TAHUN[tahun] * rng.uniform(0.9, 1.1))))
    u = rng.random()
    if u < 0.002:
        cak = sas + rng.randint(1, 4)                   # Cakupan > Sasaran
    elif u < 0.004:
        return [sas, None, 0, 0, 0]                     # T07: Cakupan kosong, persen 0
    elif u < 0.0045:
        sas = -sas                                      # nilai negatif
    persen = round(100 * cak / sas, 2) if sas > 0 else 0
    dirujuk = 1 if rng.random() < 0.02 else 0
    return [sas, cak, str(persen) if rng.random() < 0.3 else persen, dirujuk,
            round(100 * dirujuk / cak, 2) if cak else 0]


def sheet_laporan(wb, rng: random.Random, posyandu: list[dict], tahun: int) -> None:
    ws = wb.create_sheet(str(tahun))
    if tahun == 2025:
        ws.append([""] + [None] * (N_KOLOM_LAPORAN - 1))  # sheet 2025 asli diawali satu baris kosong
    h1, h2, h3 = [None] * N_KOLOM_LAPORAN, [None] * N_KOLOM_LAPORAN, [None] * N_KOLOM_LAPORAN
    h1[:5] = IDENTITAS_LAPORAN
    for b, nama in enumerate(BULAN):
        h1[kolom_metrik(b, 0)] = nama
        for k, kel in enumerate(KELOMPOK):
            h2[kolom_metrik(b, k)] = kel
            for m, met in enumerate(METRIK):
                h3[kolom_metrik(b, k, m)] = met
    for h in (h1, h2, h3):
        ws.append(h)
    no = 0
    for i, p in enumerate(posyandu):
        if p["baru2025"] and tahun < 2025:
            continue
        no += 1
        # SCD tipe 2: satu kelurahan berpindah puskesmas mulai 2024
        pkm = "PUSKESMAS CONTOH 14" if p["kel"] == "PEKAUMAN" and tahun >= 2024 else p["pkm"]
        awalan = "POSYANDU " if tahun == 2023 else "PYD "  # variasi ejaan antartahun (T04/T05)
        r = [no, p["kec"], p["kel"], pkm, f"{awalan}CONTOH {p['n']:02d} - {p['kel']}"]
        for b in range(12):
            for kel in KELOMPOK:
                kosong = tahun == 2026 and (b > 8 or (b == 8 and i % 5 >= 2))  # 2026: s.d. Agustus, September sebagian
                r += [None] * 5 if kosong else _angka_bulanan(rng, p, tahun, b, kel)
        if i == 7 and tahun == 2026:
            r[kolom_metrik(2, 3)] = 12_000                # A1: Sasaran >= 10.000
        ws.append(r)


def sheet_antrop(wb, rng: random.Random, posyandu: list[dict]) -> None:
    ws = wb.create_sheet("Antrop")
    ws.append(["DATA SINTETIS (CONTOH), BUKAN DATA ASLI"])
    ws.append(["CUT OFF", ": JUNI 2026"])
    ws.append([None])
    h1, h2, h3 = [None] * N_KOLOM_ANTROP, [None] * N_KOLOM_ANTROP, [None] * N_KOLOM_ANTROP
    h1[:6] = IDENTITAS_ANTROP
    for a, (_, label) in enumerate(ALAT):
        h1[6 + 4 * a] = label
        for m, (_, std, kondisi) in enumerate(KONDISI):
            h2[6 + 4 * a + m], h3[6 + 4 * a + m] = std, kondisi
    h1[J_TENSI], h3[J_TENSI], h3[J_TENSI + 1] = "TENSIMETER DIGITAL", "Ada", "Tdk Ada"
    for h in (h1, h2, h3):
        ws.append(h)
    total = [0] * 20
    sebelum = None
    for i, p in enumerate(posyandu):
        baru = p["kel"] != sebelum                       # identitas wilayah hanya di baris pertama (sel gabungan)
        sebelum = p["kel"]
        r = [i + 1] + ([p["kec"], p["pkm"], p["kel"]] if baru else [None] * 3)
        r += [p["n"], f"Contoh {ROMAWI[p['n'] - 1]} "]     # nama beda ejaan + spasi di ujung
        baik = set(rng.sample(range(5), p["alat"]))
        for a in range(5):
            r += [1, 0, 0, 0] if a in baik else [0, rng.randint(0, 1), rng.randint(0, 1), 0]
        for j in range(20):
            total[j] += r[6 + j]
        if i == 10 and r[7] == 0:
            r[7] = "-"                                   # tanda kosong di sumber -> NULL
        ws.append(r + [None, 0])
    ws.append([None])
    ws.append([None] * 6 + total + [None, None])          # baris total tanpa label (T14)


def sheet_kader(wb, rng: random.Random, posyandu: list[dict]) -> int:
    ws = wb.create_sheet("Kader")
    ws.append(["DATA SINTETIS (CONTOH): tidak ada orang nyata"])
    ws.append(["Tahun 2026"])
    ws.append(list(HEADER_KADER))
    no = 0
    for p in posyandu:
        for _ in range(p["kader"]):
            no += 1
            latih = rng.random() < p["latih"]
            nilai = {
                "No": no, "Kecamatan": p["kec"], "Puskesmas": p["pkm"], "Nama Posyandu": f"CONTOH {p['n']}",
                "Kelurahan": p["kel"], "Alamat Posyandu": "Alamat Contoh", "Nama Kader": f"Kader Contoh {no:04d}",
                "Usia": rng.randint(22, 66), "Jenis Kelamin": "N/A" if no in (50, 300) else
                ("Laki-laki" if rng.random() < 0.03 else "Perempuan"),
                "Pendidikan": rng.choice(["SD/Sederajat", "SMP/Sederajat", "SMA/Sederajat", "SMA/Sederajat", "D3", "S 1"]),
                "Kepemilikan JKN": "Ya" if rng.random() < 0.9 else "Tidak", "Alamat Kader": "Alamat Contoh",
                "Tingkatan Kader": rng.choice(["Purwa", "Madya", "Utama"]),
                "Pelatihan 25 Keterampilan": "Ya" if latih else "Tidak",
                "Penilaian 25 Keterampilan": "Ya" if latih and rng.random() < 0.7 else "Tidak",
            }
            ws.append([nilai[k] for k in HEADER_KADER])
    return no


# ---------------------------------------------------------------- PDF (penulis minimal, tanpa pustaka tambahan)
class Pdf:
    """Menulis PDF sederhana: teks Helvetica dan garis tabel. Cukup untuk pdfplumber.extract_tables()."""

    LEBAR, TINGGI = 595, 842

    def __init__(self):
        self.halaman: list[list[str]] = []

    def baru(self) -> None:
        self.halaman.append([])

    def teks(self, x: float, y: float, isi: str, ukuran: float = 7) -> None:
        aman = isi.replace("\\", "").replace("(", "").replace(")", "")
        self.halaman[-1].append(f"BT /F1 {ukuran} Tf {x:.1f} {self.TINGGI - y:.1f} Td ({aman}) Tj ET")

    def garis(self, x1: float, y1: float, x2: float, y2: float) -> None:
        self.halaman[-1].append(f"0.5 w {x1:.1f} {self.TINGGI - y1:.1f} m {x2:.1f} {self.TINGGI - y2:.1f} l S")

    def tabel(self, y: float, kolom: list[float], baris: list[list[str] | str], tinggi: float = 10.4) -> None:
        """baris bertipe str = satu sel selebar tabel (judul); list = satu nilai per kolom."""
        xs = [40.0]
        for lebar in kolom:
            xs.append(xs[-1] + lebar)
        self.garis(xs[0], y, xs[-1], y)
        for r in baris:
            penuh = isinstance(r, str)
            for x in ([xs[0], xs[-1]] if penuh else xs):
                self.garis(x, y, x, y + tinggi)
            for x, isi in ([(xs[0], r)] if penuh else zip(xs, r)):
                if isi:
                    self.teks(x + 2, y + tinggi - 3, isi)
            y += tinggi
            self.garis(xs[0], y, xs[-1], y)

    def simpan(self, path: Path) -> None:
        n = len(self.halaman)
        obj = ["<< /Type /Catalog /Pages 2 0 R >>",
               "<< /Type /Pages /Count %d /Kids [%s] >>" % (n, " ".join(f"{4 + 2 * i} 0 R" for i in range(n))),
               "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"]
        for i, isi in enumerate(self.halaman):
            arus = "\n".join(isi)
            obj.append(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {self.LEBAR} {self.TINGGI}] "
                       f"/Resources << /Font << /F1 3 0 R >> >> /Contents {5 + 2 * i} 0 R >>")
            obj.append(f"<< /Length {len(arus.encode('latin-1'))} >>\nstream\n{arus}\nendstream")
        keluar, posisi = b"%PDF-1.4\n", []
        for i, o in enumerate(obj, start=1):
            posisi.append(len(keluar))
            keluar += f"{i} 0 obj\n{o}\nendobj\n".encode("latin-1")
        xref = len(keluar)
        keluar += (f"xref\n0 {len(obj) + 1}\n0000000000 65535 f \n" + "".join(f"{p:010d} 00000 n \n" for p in posisi)
                   + f"trailer\n<< /Size {len(obj) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n").encode("latin-1")
        path.write_bytes(keluar)


def rb(v: int) -> str:
    return f"{v:,}".replace(",", ".")


def pct(a: int, b: int) -> str:
    return f"{100 * a / b:.2f}".replace(".", ",")


def baris_blok(nama: str, lp: list[tuple[int, int]], label_total: str) -> list[list[str]]:
    """16 baris kelompok umur + 1 baris total: [nama, umur, L, %L, P, %P, jumlah]."""
    out = []
    for i, (u, (pria, wanita)) in enumerate(zip(URUTAN_UMUR, lp)):
        j = pria + wanita
        out.append([nama if i == 0 else "", u, rb(pria), pct(pria, j), rb(wanita), pct(wanita, j), rb(j)])
    s, w = sum(x for x, _ in lp), sum(x for _, x in lp)
    out.append([label_total, "", rb(s), pct(s, s + w), rb(w), pct(w, s + w), rb(s + w)])
    return out


def jumlahkan(daftar: list[list[tuple[int, int]]]) -> list[tuple[int, int]]:
    return [(sum(d[i][0] for d in daftar), sum(d[i][1] for d in daftar)) for i in range(16)]


def buat_pdf(rng: random.Random, path: Path) -> dict[str, int]:
    """Mengembalikan jumlah penduduk 0-4 tahun per kelurahan (dipakai agar jumlah stunting masuk akal)."""
    penduduk = {}
    for _, _, _, kel in KELURAHAN:
        dasar = rng.randint(250, 900)
        penduduk[kel] = [(max(5, round(dasar * f * rng.uniform(0.45, 0.55))), max(5, round(dasar * f * rng.uniform(0.45, 0.55))))
                         for f in (1, 1.1, 1.1, 1, 1, 1, 1, 1, 0.95, 0.85, 0.75, 0.6, 0.45, 0.3, 0.2, 0.15)]
    per_kec = {kec: jumlahkan([penduduk[k] for k in isi.split(";")]) for kec, _, isi in WILAYAH}
    kota = jumlahkan(list(per_kec.values()))
    pdf, catatan = Pdf(), "DATA SINTETIS (CONTOH), BUKAN DATA DISDUKCAPIL"
    kolom = [170.0, 55.0, 60.0, 50.0, 60.0, 50.0, 65.0]

    def tulis(judul: str, blok: list[list], per_halaman: int, lebar=kolom) -> None:
        for i in range(0, len(blok), per_halaman):
            pdf.baru()
            pdf.teks(40, 20, catatan, 8)
            baris = [judul] if i == 0 else []
            for b in blok[i:i + per_halaman]:
                baris += b
            pdf.tabel(28, lebar, baris)

    for i in range(18):  # tabel 6 ada mulai halaman 19, seperti pada buku asli
        pdf.baru()
        pdf.teks(60, 80, catatan, 14)
        pdf.teks(60, 110, f"Halaman pengisi {i + 1}. Format tabel meniru buku Data Agregat Kependudukan.", 10)

    t6, lk, pr = [], sum(a for a, _ in kota), sum(b for _, b in kota)
    for u, (a, b) in zip(URUTAN_UMUR, kota):
        t6.append([u, rb(a), pct(a, lk), rb(b), pct(b, pr), rb(a + b), pct(a + b, lk + pr)])
    t6.append(["JUMLAH", rb(lk), "100,00", rb(pr), "100,00", rb(lk + pr), "100,00"])
    tulis("6. Jumlah Penduduk Kota menurut Kelompok Umur", [t6], 1, [90.0, 70.0, 60.0, 70.0, 60.0, 70.0, 60.0])
    b7 = [baris_blok(kec, per_kec[kec], f"{kec.title()} Total") for kec, _, _ in WILAYAH]
    b7[-1].append(["Kota Banjarmasin Total", ""] + [rb(lk), pct(lk, lk + pr), rb(pr), pct(pr, lk + pr), rb(lk + pr)])
    tulis("7. Jumlah Penduduk per Kecamatan menurut Kelompok Umur", b7, 3)
    for nomor, (kec, _, isi) in enumerate(WILAYAH, start=8):
        blok = [baris_blok(k, penduduk[k], "Total") for k in isi.split(";")]
        a, b = sum(x for x, _ in per_kec[kec]), sum(x for _, x in per_kec[kec])
        blok[-1].append([f"{kec.title()} Total", "", rb(a), pct(a, a + b), rb(b), pct(b, a + b), rb(a + b)])
        tulis(f"{nomor}. Jumlah Penduduk per Kelurahan di Kecamatan {kec.title()}", blok, 4)
    while len(pdf.halaman) < 42:
        pdf.baru()
        pdf.teks(60, 80, catatan, 14)
    pdf.simpan(path)
    return {k: sum(v[0]) for k, v in penduduk.items()}


# ---------------------------------------------------------------- HTML portal
def buat_html(rng: random.Random, tahun: int, balita: dict[str, int], path: Path) -> None:
    baris, total = [], [0, 0, 0]
    for i, (kec, kk, kode, kel) in enumerate(KELURAHAN, start=1):
        s = round(balita[kel] * rng.uniform(0.01, 0.07))
        v = [s, round(s * rng.uniform(0.2, 0.6)), round(s * rng.uniform(0.9, 1.4))]
        total = [a + b for a, b in zip(total, v)]
        sel = [i, kk, kec.title(), kode, kel.title()] + [rb(x) for x in v]
        baris.append("<tr>" + "".join(f"<td>{x}</td>" for x in sel) + "</tr>")
    kepala = "".join(f"<th>{h}</th>" for h in ("No", "Kode Wilayah Kecamatan", "Kecamatan", "Kode Wilayah Kelurahan",
                                               "Kelurahan", "Stunting", "Wasting", "Underweight"))
    kaki = "".join(f"<th>{x}</th>" for x in ["-"] * 5 + [rb(x) for x in total])
    path.write_text(
        "<!doctype html><html lang='id'><head><meta charset='utf-8'><title>DATA SINTETIS (CONTOH)</title></head><body>"
        f"<div><span>Jumlah Stunting Menurut Kelurahan Kota Banjarmasin Tahun {tahun}</span></div>"
        f"<table><thead><tr>{kepala}</tr></thead><tbody>{''.join(baris)}</tbody><tfoot><tr>{kaki}</tr></tfoot></table>"
        "<p><span>Catatan :</span> 1. Data sintetis untuk menjalankan pipeline 2. Bukan data Dinas Kesehatan</p>"
        "</body></html>", encoding="utf-8")


def main() -> None:
    rng = random.Random(SEED)
    (TUJUAN / "eksternal").mkdir(parents=True, exist_ok=True)
    posyandu = buat_posyandu(rng)
    wb = openpyxl.Workbook()
    wb.remove(wb.active)
    wb.properties.creator, wb.properties.title = "tests/buat_data_sampel.py", "DATA SINTETIS (CONTOH)"
    wb.properties.created = datetime(2026, 12, 4)
    for tahun in (2023, 2024, 2025, 2026):
        sheet_laporan(wb, rng, posyandu, tahun)
    sheet_antrop(wb, rng, posyandu)
    n_kader = sheet_kader(wb, rng, posyandu)
    wb.save(TUJUAN / NAMA_XLSX)
    balita = buat_pdf(rng, TUJUAN / NAMA_PDF)
    for tahun in (2024, 2025):
        buat_html(rng, tahun, balita, TUJUAN / "eksternal" / f"stunting_{tahun}.html")
    lama = sum(not p["baru2025"] for p in posyandu)
    print(f"{lama} posyandu (2023-2024), {len(posyandu)} (2025-2026); {n_kader} baris kader; {len(KELURAHAN)} kelurahan")
    for f in sorted(TUJUAN.rglob("*.*")):
        print(f"  {f.relative_to(TUJUAN.parent)}  {f.stat().st_size / 1024:,.0f} KB")


if __name__ == "__main__":
    main()
