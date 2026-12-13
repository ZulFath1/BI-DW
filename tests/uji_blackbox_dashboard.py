"""Uji black box dashboard Streamlit lewat browser (Playwright), tanpa mengubah kode, data, atau model.

Dijalankan oleh tests/uji_blackbox.sh di container screenshot (profile `bukti`):
    docker compose --profile bukti run --rm -v <repo>/tests:/uji --entrypoint python screenshot /uji/uji_blackbox_dashboard.py

Penguji hanya berinteraksi seperti pengguna (klik tab, pilih filter, geser slider, unduh CSV) lalu membandingkan
yang tampil dengan nilai harapan (oracle) dari /bukti/blackbox/00_oracle_dwh.txt, yaitu hasil query langsung ke
DWH (tests/blackbox_oracle.sql). Dashboard dibuka dengan ?samarkan=1 sehingga nama posyandu di screenshot dan di
CSV unduhan diganti nomor. CSV unduhan hanya diperiksa di /tmp container dan tidak disimpan ke repository.

Keluaran: /bukti/blackbox/BBnn_*.png dan /bukti/blackbox/01_hasil_uji_ui.txt.
"""

from __future__ import annotations

import csv
import io
import re
import time
import traceback

from playwright.sync_api import Page, sync_playwright

DASH = "http://dashboard:8501/?samarkan=1"
OUT = "/bukti/blackbox"
UKURAN = {"width": 1600, "height": 1100}
TAB = ["Ringkasan & insight", "Tren cakupan", "Posyandu prioritas (ML)", "Stunting kelurahan", "Kualitas data"]
PESAN_KOSONG = "Tidak ada data untuk kombinasi filter ini."

O = dict(l.split("|", 1) for l in open(f"{OUT}/00_oracle_dwh.txt", encoding="utf-8").read().splitlines() if "|" in l)
HASIL: list[dict] = []


def angka(s: str) -> str:
    """'58.7' -> '58,7' (format tampilan dashboard)."""
    return s.replace(".", ",")


# ------------------------------------------------------------------ bantuan interaksi
def tunggu(page: Page, ms: int = 1500) -> None:
    """Tunggu Streamlit selesai menjalankan ulang skrip (indikator 'Running' hilang)."""
    page.wait_for_timeout(600)
    for _ in range(120):
        if not page.locator('[data-testid="stStatusWidget"]').filter(has_text=re.compile("Running", re.I)).count():
            break
        page.wait_for_timeout(500)
    page.wait_for_timeout(ms)


def buka(ctx) -> Page:
    page = ctx.new_page()
    page.goto(DASH, wait_until="networkidle")
    page.wait_for_selector("h1", timeout=60000)
    tunggu(page, 3000)
    return page


def galat(page: Page) -> int:
    return page.locator('[data-testid="stException"]').count()


def pilih_tahun(page: Page, th: str) -> None:
    page.locator('[data-testid="stSidebar"] [data-testid="stSelectbox"]').first.click()
    page.get_by_role("option", name=th, exact=True).click()
    tunggu(page)


def pilih_multi(page: Page, label: str, opsi: str) -> None:
    """Pilih opsi seperti pengguna: klik kotak, ketik nama (daftar opsi panjang hanya merender ±10 baris), klik opsi."""
    m = page.locator('[data-testid="stMultiSelect"]').filter(has_text=label).first
    m.click()
    page.keyboard.type(opsi[:12])
    page.wait_for_timeout(500)
    page.get_by_role("option", name=opsi, exact=True).click()
    page.keyboard.press("Escape")
    tunggu(page)


def opsi_multi(page: Page, label: str) -> list[str]:
    """Daftar opsi yang ditawarkan (tanpa opsi bantu 'Select all' / 'Select N matches')."""
    m = page.locator('[data-testid="stMultiSelect"]').filter(has_text=label).first
    m.click()
    page.wait_for_timeout(800)
    o = [x.inner_text() for x in page.get_by_role("option").all() if not x.inner_text().startswith("Select ")]
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)
    return o


def ke_tab(page: Page, nama: str):
    page.get_by_role("tab", name=nama).click()
    tunggu(page, 1500)
    return page.get_by_role("tabpanel")


def meta(page: Page) -> str:
    return page.locator(".meta").first.inner_text().strip()


def metrik(scope) -> dict[str, str]:
    d = {}
    for m in scope.locator('[data-testid="stMetric"]').all():
        lab = m.locator('[data-testid="stMetricLabel"]').inner_text().strip()
        d[lab] = m.locator('[data-testid="stMetricValue"]').inner_text().strip()
        if m.locator('[data-testid="stMetricDelta"]').count():
            d[lab + " (keterangan)"] = m.locator('[data-testid="stMetricDelta"]').inner_text().strip()
    return d


def judul_insight(page: Page) -> list[str]:
    return [x.inner_text().strip() for x in page.locator(".insight-judul").all() if x.is_visible()]


def plot_data(scope, judul: str):
    """Ambil data deret grafik Plotly yang judulnya memuat `judul`. Dipakai gd._fullData (angka sudah didekode;
    gd.data menyimpan array numerik dalam bentuk terenkode base64 dari plotly.py)."""
    return scope.locator(".js-plotly-plot").evaluate_all(
        """(els, j) => { for (const g of els) { const t = (g.layout && g.layout.title && g.layout.title.text) || '';
              if (t.includes(j)) return g._fullData.map(d => ({name: d.name || '', x: Array.from(d.x || []),
                                                           y: Array.from(d.y || [])})); } return null; }""", judul)


def baris_tabel(scope, idx: int = 0) -> int:
    """Jumlah baris data st.dataframe (aria-rowcount tabel aksesibel dikurangi baris judul)."""
    t = scope.locator('[data-testid="stDataFrame"]').nth(idx).locator('table[role="grid"]')
    return int(t.get_attribute("aria-rowcount")) - 1


def foto(page: Page, nama: str, penuh: bool = False, elemen=None) -> str:
    (elemen or page).screenshot(path=f"{OUT}/{nama}", **({} if elemen else {"full_page": penuh}))
    return nama


# ------------------------------------------------------------------ kerangka kasus uji
def kasus(id_: str, fitur: str, skenario: str, langkah: str, harapan: str):
    def bungkus(fn):
        def jalan(ctx):
            t0 = time.time()
            page = None
            try:
                page = buka(ctx)
                aktual, ok, bukti = fn(page)
            except Exception as e:  # kegagalan teknis dicatat sebagai Gagal, uji berikutnya tetap jalan
                aktual, ok = f"ERROR {type(e).__name__}: {str(e).splitlines()[0][:200]}", False
                bukti = foto(page, f"{id_}_gagal.png") if page else "-"
                traceback.print_exc()
            finally:
                if page:
                    page.close()
            HASIL.append(dict(id=id_, fitur=fitur, skenario=skenario, langkah=langkah, harapan=harapan,
                              aktual=aktual, status="Berhasil" if ok else "Gagal", bukti=bukti,
                              detik=round(time.time() - t0, 1)))
            print(f"{id_} {'Berhasil' if ok else 'GAGAL'} ({time.time() - t0:.0f} s): {aktual[:160]}", flush=True)
        return jalan
    return bungkus


UJI = []


def daftar(*a):
    def d(fn):
        UJI.append(kasus(*a)(fn))
        return fn
    return d


# ------------------------------------------------------------------ 1. halaman & tab
@daftar("BB01", "Halaman utama", "Dashboard terbuka tanpa error",
        "Buka http://127.0.0.1:8501 (tanpa filter)",
        f"Judul tampil; keterangan 'Kota Banjarmasin · Jan–Des 2025 · {O['posyandu_2025']} posyandu'; tidak ada pesan error")
def bb01(page):
    j, m = page.locator("h1").first.inner_text(), meta(page)
    ok = "Kunjungan Posyandu" in j and m == f"Kota Banjarmasin · Jan–Des 2025 · {O['posyandu_2025']} posyandu" and not galat(page)
    return f"Judul '{j}'; keterangan '{m}'; error {galat(page)}", ok, foto(page, "BB01_halaman_awal.png")


@daftar("BB02", "Semua tab", "Lima tab dapat dibuka dan berisi konten",
        "Klik tab Ringkasan, Tren, Posyandu prioritas (ML), Stunting, Kualitas data satu per satu",
        "Setiap tab menampilkan grafik/tabel; tidak ada pesan error")
def bb02(page):
    isi, bukti = [], []
    for i, t in enumerate(TAB, 1):
        tp = ke_tab(page, t)
        n_g = tp.locator('[data-testid="stPlotlyChart"]').count()
        n_t = tp.locator('[data-testid="stDataFrame"]').count()
        isi.append((t, n_g, n_t))
        bukti.append(foto(page, f"BB02_tab{i}.png"))
    ok = all(g + t > 0 for _, g, t in isi) and not galat(page)
    return "; ".join(f"{t}: {g} grafik, {d} tabel" for t, g, d in isi) + f"; error {galat(page)}", ok, ", ".join(bukti)


# ------------------------------------------------------------------ 2. filter tahun
def uji_tahun(id_: str, th: str, periode: str):
    def fn(page):
        pilih_tahun(page, th)
        m = meta(page)
        ok = m == f"Kota Banjarmasin · {periode} · {O['posyandu_' + th]} posyandu" and not galat(page)
        km = metrik(page.get_by_role("tabpanel"))
        cak = next((v for k, v in km.items() if k.startswith("Cakupan")), "-")
        teks = f"Keterangan '{m}'; KPI cakupan bayi balita {cak}"
        if th == "2023":
            ok &= cak == angka(O["kpi_bayi_balita_2023_kota"]) + "%"
        return teks + f"; error {galat(page)}", ok, foto(page, f"{id_}_tahun_{th}.png")
    return fn


for _id, _th, _per in [("BB03", "2023", "Jan–Des 2023"), ("BB04", "2024", "Jan–Des 2024"),
                       ("BB05", "2025", "Jan–Des 2025")]:
    daftar(_id, "Filter tahun", f"Pilih tahun {_th}", f"Sidebar > Tahun = {_th}",
           f"Keterangan '{_per} · {O['posyandu_' + _th]} posyandu'; KPI dan grafik berganti; tidak ada error"
           + (f"; cakupan bayi balita {angka(O['kpi_bayi_balita_2023_kota'])}% (DWH)" if _th == "2023" else ""))(
        uji_tahun(_id, _th, _per))

_b26 = int(O["bulan_data_terakhir_2026"])
_kurang = O["bulan_kurang_2026"]  # contoh '9:39'


@daftar("BB06", "Filter tahun", "Pilih tahun 2026 (data belum lengkap)",
        "Sidebar > Tahun = 2026, lihat tab Ringkasan dan tab Tren",
        f"Keterangan 'Jan–Sep 2026 · {O['posyandu_2026']} posyandu'; label KPI bertanda *; catatan 'belum lengkap'; "
        f"bulan {_kurang.split(':')[0]} diarsir 'belum lengkap ({_kurang.split(':')[1]}%)' di grafik Tren")
def bb06(page):
    pilih_tahun(page, "2026")
    m = meta(page)
    km = metrik(page.get_by_role("tabpanel"))
    bintang = any(k.startswith("Cakupan") and k.endswith("*") for k in km)
    cat = page.get_by_role("tabpanel").get_by_text(re.compile("belum lengkap")).count()
    b1 = foto(page, "BB06_2026_ringkasan.png")
    tp = ke_tab(page, "Tren cakupan")
    arsir = tp.locator("text.annotation-text, .annotation-text").filter(
        has_text=f"belum lengkap ({_kurang.split(':')[1]}%)").count()
    ket = tp.get_by_text(re.compile(r"tahun ini: Sep\.")).count()
    b2 = foto(page, "BB06_2026_tren.png", penuh=True)
    ok = (m == f"Kota Banjarmasin · Jan–Sep 2026 · {O['posyandu_2026']} posyandu" and bintang and cat > 0
          and arsir > 0 and ket > 0 and not galat(page))
    return (f"Keterangan '{m}'; label KPI bertanda * = {bintang}; catatan 'belum lengkap' {cat}; arsiran grafik "
            f"'belum lengkap ({_kurang.split(':')[1]}%)' {arsir}; caption 'tahun ini: Sep' {ket}"), ok, f"{b1}, {b2}"


# ------------------------------------------------------------------ 3. filter kecamatan, puskesmas, cluster
@daftar("BB07", "Filter kecamatan", "Satu kecamatan",
        "Sidebar > Kecamatan = Banjarmasin Utara (tahun 2025)",
        f"Keterangan 'Banjarmasin Utara · … · {O['posyandu_2025_utara']} posyandu'; KPI cakupan bayi balita "
        f"{angka(O['kpi_bayi_balita_2025_banjarmasin_utara'])}% (DWH); grafik per puskesmas")
def bb07(page):
    pilih_multi(page, "Kecamatan", "Banjarmasin Utara")
    m, km = meta(page), metrik(page.get_by_role("tabpanel"))
    cak = next((v for k, v in km.items() if k.startswith("Cakupan")), "-")
    per_pusk = page.get_by_role("tabpanel").locator(".js-plotly-plot").evaluate_all(
        "els => els.map(g => (g.layout.title && g.layout.title.text) || '')")
    ok = (m == f"Banjarmasin Utara · Jan–Des 2025 · {O['posyandu_2025_utara']} posyandu"
          and cak == angka(O["kpi_bayi_balita_2025_banjarmasin_utara"]) + "%"
          and any("per puskesmas" in t for t in per_pusk) and not galat(page))
    return f"Keterangan '{m}'; KPI cakupan {cak}; grafik '{per_pusk[0] if per_pusk else '-'}'", ok, \
        foto(page, "BB07_kecamatan_utara.png")


@daftar("BB08", "Filter puskesmas", "Satu puskesmas",
        "Sidebar > Puskesmas = Teluk Dalam",
        f"Keterangan 'Teluk Dalam · … · {O['posyandu_2025_teluk_dalam']} posyandu'; tidak ada error")
def bb08(page):
    pilih_multi(page, "Puskesmas", "Teluk Dalam")
    m = meta(page)
    ok = m == f"Teluk Dalam · Jan–Des 2025 · {O['posyandu_2025_teluk_dalam']} posyandu" and not galat(page)
    return f"Keterangan '{m}'; error {galat(page)}", ok, foto(page, "BB08_puskesmas_teluk_dalam.png")


@daftar("BB09", "Filter cluster", "Satu cluster",
        "Sidebar > Cluster = K1 Cakupan rendah",
        f"Keterangan '… · {O['posyandu_2025_k1']} posyandu · 1 cluster dipilih'; tidak ada error")
def bb09(page):
    pilih_multi(page, "Cluster", "K1 Cakupan rendah")
    m = meta(page)
    ok = m == f"Kota Banjarmasin · Jan–Des 2025 · {O['posyandu_2025_k1']} posyandu · 1 cluster dipilih" and not galat(page)
    return f"Keterangan '{m}'; error {galat(page)}", ok, foto(page, "BB09_cluster_k1.png")


@daftar("BB10", "Filter kombinasi", "Kecamatan + cluster",
        "Kecamatan = Banjarmasin Utara, lalu Cluster = K1 Cakupan rendah",
        f"Keterangan '… · {O['posyandu_2025_utara_k1']} posyandu · 1 cluster dipilih' (irisan kedua filter)")
def bb10(page):
    pilih_multi(page, "Kecamatan", "Banjarmasin Utara")
    pilih_multi(page, "Cluster", "K1 Cakupan rendah")
    m = meta(page)
    ok = m == f"Banjarmasin Utara · Jan–Des 2025 · {O['posyandu_2025_utara_k1']} posyandu · 1 cluster dipilih" \
        and not galat(page)
    return f"Keterangan '{m}'; error {galat(page)}", ok, foto(page, "BB10_utara_k1.png")


@daftar("BB11", "Filter kombinasi", "Pilihan puskesmas mengikuti kecamatan",
        "Kecamatan = Banjarmasin Utara, lalu buka daftar Puskesmas",
        f"Daftar puskesmas hanya berisi {O['puskesmas_utara']} puskesmas di Banjarmasin Utara")
def bb11(page):
    pilih_multi(page, "Kecamatan", "Banjarmasin Utara")
    o = opsi_multi(page, "Puskesmas")
    ok = len(o) == int(O["puskesmas_utara"])
    return f"Sesudah filter kecamatan: {len(o)} pilihan puskesmas ({', '.join(o)})", ok, "-"


# ------------------------------------------------------------------ 4. kombinasi kosong
@daftar("BB12", "Data kosong", "Kombinasi tanpa data (tahun + cluster)",
        "Tahun = 2025, Cluster = Belum dicluster (baru 2026)",
        f"Pesan '{PESAN_KOSONG}' (DWH: {O['posyandu_2025_belum_dicluster']} posyandu); tidak ada error/traceback")
def bb12(page):
    pilih_multi(page, "Cluster", "Belum dicluster (baru 2026)")
    w = page.locator('[data-testid="stAlert"]').filter(has_text=PESAN_KOSONG).count()
    ok = w == 1 and not galat(page)
    return f"Pesan peringatan tampil {w}×; error {galat(page)}", ok, foto(page, "BB12_kosong_belum_dicluster.png")


@daftar("BB13", "Data kosong", "Kombinasi tanpa data (puskesmas + cluster)",
        "Puskesmas = 9 Nopember, Cluster = K2 Kader banyak, cakupan rendah",
        f"Pesan '{PESAN_KOSONG}' (DWH: {O['posyandu_2025_9nopember_k2']} posyandu); tidak ada error/traceback")
def bb13(page):
    pilih_multi(page, "Puskesmas", "9 Nopember")
    pilih_multi(page, "Cluster", "K2 Kader banyak, cakupan rendah")
    w = page.locator('[data-testid="stAlert"]').filter(has_text=PESAN_KOSONG).count()
    ok = w == 1 and not galat(page)
    return f"Pesan peringatan tampil {w}×; error {galat(page)}", ok, foto(page, "BB13_kosong_9nopember_k2.png")


# ------------------------------------------------------------------ 5. tab ML
_sil, _base = angka(O["model_silhouette"]), angka(O["baseline_silhouette"])


@daftar("BB14", "Tab ML", "Kartu metrik dan kotak info",
        "Klik tab Posyandu prioritas (ML)",
        f"Model 'K-Means, {O['model_k']} cluster'; Silhouette {_sil} dengan 'baseline aturan manual: {_base}'; "
        f"Davies-Bouldin {angka(O['model_dbi'])}; stabilitas {angka(O['model_ari'])}; kotak info batas keandalan tampil")
def bb14(page):
    tp = ke_tab(page, "Posyandu prioritas (ML)")
    km = metrik(tp)
    info = tp.locator('[data-testid="stAlert"]').filter(has_text="bukan klasifikasi pasti").count()
    ok = (km.get("Model") == f"K-Means, {O['model_k']} cluster" and km.get("Silhouette") == _sil
          and km.get("Silhouette (keterangan)") == f"baseline aturan manual: {_base}"
          and km.get("Davies-Bouldin") == angka(O["model_dbi"]) and km.get("Stabilitas antar seed") == angka(O["model_ari"])
          and info == 1)
    teks = "; ".join(f"{k} = {v}" for k, v in km.items() if k != "Posyandu") + f"; kotak info {info}"
    return teks, ok, foto(page, "BB14_tab_ml_kartu.png")


@daftar("BB15", "Tab ML", "Grafik cluster tampil dan sesuai hasil model",
        "Tab ML, gulir ke 'Profil cluster'",
        "Grafik 'Jumlah posyandu' berisi K1–K6 = " + "/".join(O[f"cluster_K{i}"] for i in range(1, 7))
        + " (mart.hasil_cluster); heatmap 'Rata-rata tiap cluster' tampil")
def bb15(page):
    tp = ke_tab(page, "Posyandu prioritas (ML)")
    d = plot_data(tp, "Jumlah posyandu")
    nilai = [int(v) for v in d[0]["x"]] if d else []
    heat = plot_data(tp, "Rata-rata tiap cluster")
    ok = nilai == [int(O[f"cluster_K{i}"]) for i in range(1, 7)] and heat is not None
    el = tp.get_by_text("Profil cluster", exact=True)
    el.scroll_into_view_if_needed()
    page.wait_for_timeout(800)
    return f"Batang: {'/'.join(map(str, nilai))} (total {sum(nilai)}); heatmap tampil = {heat is not None}", ok, \
        foto(page, "BB15_profil_cluster.png")


@daftar("BB16", "Tab ML", "Bagian 'Alasan memilih K = 6' dapat dibuka",
        "Tab ML, klik 'Alasan memilih K = 6'",
        "Panel terbuka: 4 poin alasan (Silhouette, Davies-Bouldin, stabilitas, tindakan cluster) dan 2 grafik per K")
def bb16(page):
    tp = ke_tab(page, "Posyandu prioritas (ML)")
    panel = tp.locator('[data-testid="stExpander"]').filter(has_text=f"Alasan memilih K = {O['model_k']}")
    panel.locator("summary").click()
    tunggu(page, 2000)
    poin = panel.locator("li").count()
    graf = panel.locator(".js-plotly-plot").count()
    teks = panel.inner_text()
    ok = poin == 4 and graf == 2 and f"Silhouette {_sil}" in teks and _base in teks
    panel.scroll_into_view_if_needed()
    return f"{poin} poin, {graf} grafik; memuat 'Silhouette {_sil}' dan baseline {_base} = {f'Silhouette {_sil}' in teks and _base in teks}", \
        ok, foto(page, "BB16_alasan_k.png", elemen=panel)


# ------------------------------------------------------------------ 6. daftar prioritas
@daftar("BB17", "Daftar prioritas", "Tampilan awal daftar",
        "Tab ML, lihat 'Daftar posyandu prioritas' tanpa mengubah apa pun",
        f"Tingkat = Tinggi; kartu Posyandu = {O['prioritas_tinggi']}; tabel 25 baris; nama posyandu tersamar")
def bb17(page):
    tp = ke_tab(page, "Posyandu prioritas (ML)")
    km, n = metrik(tp), baris_tabel(tp, 0)
    sel = tp.locator('[data-testid="stDataFrame"]').first.locator('table[role="grid"] tr').nth(1).inner_text()
    samar = bool(re.search(r"Posyandu \d{3}", sel))
    ok = km.get("Posyandu") == O["prioritas_tinggi"] and n == 25 and samar
    return f"Kartu Posyandu = {km.get('Posyandu')}; baris tabel {n}; nama tersamar = {samar}", ok, \
        foto(page, "BB17_daftar_awal.png")


@daftar("BB18", "Daftar prioritas", "Ganti tingkat prioritas",
        "Tingkat prioritas: tambah 'Sedang'; lalu hapus semua tingkat",
        f"Tinggi+Sedang = {int(O['prioritas_tinggi']) + int(O['prioritas_sedang'])}; tanpa tingkat = 0 dan tabel kosong tanpa error")
def bb18(page):
    tp = ke_tab(page, "Posyandu prioritas (ML)")
    pilih_multi(page, "Tingkat prioritas", "Sedang")
    tp = page.get_by_role("tabpanel")
    dua = metrik(tp).get("Posyandu")
    b1 = foto(page, "BB18_tinggi_sedang.png")
    ms = tp.locator('[data-testid="stMultiSelect"]').filter(has_text="Tingkat prioritas").first
    ms.locator("input").click()
    for _ in range(3):
        page.keyboard.press("Backspace")
        page.wait_for_timeout(200)
    page.keyboard.press("Escape")
    tunggu(page)
    tp = page.get_by_role("tabpanel")
    nol = metrik(tp).get("Posyandu")
    # Tabel kosong menampilkan satu baris placeholder bertuliskan "empty" (ikut terhitung di aria-rowcount)
    sel = tp.locator('[data-testid="stDataFrame"]').first.locator('table[role="grid"] tr').nth(1).inner_text().strip()
    kosong = baris_tabel(tp, 0) <= 1 and sel.lower() in ("empty", "")
    ok = dua == str(int(O["prioritas_tinggi"]) + int(O["prioritas_sedang"])) and nol == "0" and kosong and not galat(page)
    return f"Tinggi+Sedang: kartu {dua}; tanpa tingkat: kartu {nol}, tabel berisi placeholder '{sel}'; error {galat(page)}", ok, \
        f"{b1}, {foto(page, 'BB18_tanpa_tingkat.png')}"


@daftar("BB19", "Daftar prioritas", "Ganti jumlah baris",
        "Geser slider 'Jumlah baris' dari 25 ke 50 (5 langkah, kelipatan 5)",
        "Angka slider 50; tabel 50 baris")
def bb19(page):
    tp = ke_tab(page, "Posyandu prioritas (ML)")
    sl = tp.locator('[data-testid="stSlider"]')
    inp = sl.locator("input").first
    inp.focus()
    for _ in range(5):
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(150)
    tunggu(page, 2000)
    tp = page.get_by_role("tabpanel")
    v = tp.locator('[data-testid="stSliderThumbValue"]').inner_text().strip()
    n = baris_tabel(tp, 0)
    ok = v == "50" and n == 50
    return f"Slider {v}; baris tabel {n}", ok, foto(page, "BB19_slider_50.png")


# ------------------------------------------------------------------ 7. unduh CSV
@daftar("BB20", "Unduh CSV", "Tombol 'Unduh daftar (CSV)'",
        "Tab ML, klik 'Unduh daftar (CSV)' (tingkat Tinggi)",
        f"Berkas posyandu_prioritas.csv terunduh; {O['prioritas_tinggi']} baris = kartu Posyandu; kolom sama dengan tabel; "
        "baris pertama sama dengan baris pertama tabel; nama tersamar")
def bb20(page):
    tp = ke_tab(page, "Posyandu prioritas (ML)")
    with page.expect_download() as dl:
        tp.get_by_role("button", name="Unduh daftar (CSV)").click()
    d = dl.value
    path = "/tmp/" + d.suggested_filename
    d.save_as(path)
    rows = list(csv.reader(io.open(path, encoding="utf-8")))
    head, data = rows[0], rows[1:]
    tbl = tp.locator('[data-testid="stDataFrame"]').first.locator('table[role="grid"]')
    # Tabel hanya merender kolom yang terlihat di layar (8 dari 10; Skor dan Rekomendasi di luar layar kanan).
    kol_tabel = [c.inner_text().strip() for c in tbl.locator("tr").first.locator("th").all()]
    label = {"peringkat_prioritas": "Peringkat", "tingkat_prioritas": "Tingkat", "nama_posyandu": "Posyandu",
             "nama_kelurahan": "Kelurahan", "nama_kecamatan": "Kecamatan", "puskesmas": "Puskesmas",
             "label_cluster": "Cluster", "alasan_prioritas": "Alasan", "skor_kebutuhan": "Skor",
             "rekomendasi": "Rekomendasi cluster"}
    kolom_cocok = [label.get(h) for h in head[:len(kol_tabel)]] == kol_tabel
    # Semua baris tabel yang dirender dibandingkan sel demi sel dengan baris CSV pada posisi yang sama
    tr = tbl.locator("tr").all()[1:]
    beda = 0
    for i, r in enumerate(tr):
        sel = [c.inner_text().strip() for c in r.locator("td").all()]
        if [x for x in sel[:7]] != [x for x in data[i][:7]]:
            beda += 1
    samar = all(re.fullmatch(r"Posyandu \d{3}", r[2]) for r in data)
    ok = (d.suggested_filename == "posyandu_prioritas.csv" and len(data) == int(O["prioritas_tinggi"])
          and len(head) == 10 and kolom_cocok and len(tr) > 0 and beda == 0 and samar)
    return (f"Berkas '{d.suggested_filename}', {len(data)} baris (= kartu Posyandu), {len(head)} kolom; "
            f"{len(kol_tabel)} kolom yang terlihat di tabel ({', '.join(kol_tabel)}) sama urutannya dengan CSV = {kolom_cocok}; "
            f"{len(tr)} baris tabel yang dirender dibandingkan 7 sel pertama: {beda} berbeda; semua nama tersamar = {samar}. "
            f"CSV berisi semua {len(data)} posyandu tingkat terpilih, sedangkan tabel menampilkan 25 teratas"), ok, "-"


# ------------------------------------------------------------------ 8. tren dan insight
_tr = dict(x.split(":") for x in O["tren_jan_agu_kota"].split(","))


@daftar("BB21", "Tab Tren", "Grafik antartahun tampil dan nilainya sesuai DWH",
        "Klik tab Tren cakupan, lihat grafik 'Cakupan bayi balita antartahun'",
        "Grafik tampil; seri 'Semua posyandu' 2023–2026 = " + " / ".join(f"{angka(v)}%" for v in _tr.values())
        + " (DWH, Jan–Agu)")
def bb21(page):
    tp = ke_tab(page, "Tren cakupan")
    d = plot_data(tp, "antartahun")
    semua = next((s for s in (d or []) if s["name"] == "Semua posyandu"), None)
    nilai = {str(int(x)): round(y, 1) for x, y in zip(semua["x"], semua["y"])} if semua else {}
    ok = nilai == {k: float(v) for k, v in _tr.items()}
    g = tp.locator('[data-testid="stPlotlyChart"]').filter(has=page.locator(".js-plotly-plot")).nth(2)
    g.scroll_into_view_if_needed()
    page.wait_for_timeout(800)
    return "Seri 'Semua posyandu': " + ", ".join(f"{k}: {angka(str(v))}%" for k, v in nilai.items()), ok, \
        foto(page, "BB21_tren_antartahun.png")


def pola(s: str) -> str:
    """Judul insight 1 yang diharapkan, diturunkan dari angka tren DWH: turun terus sejak tahun tertinggi?"""
    t = {int(k): float(v) for k, v in (x.split(":") for x in s.split(","))}
    th = sorted(t)
    puncak = max(th, key=lambda k: t[k])
    stl = [t[k] for k in th if k >= puncak]
    if th[-1] > puncak and all(b < a for a, b in zip(stl, stl[1:])):
        return f"1. Cakupan balita tertinggi pada {puncak}, lalu turun sampai {th[-1]}"
    return "1. Cakupan balita berubah antartahun"


@daftar("BB22", "Insight", "Judul insight 1 menyesuaikan filter",
        "Bandingkan judul insight 1 untuk: tanpa filter, Puskesmas = 9 Nopember, Puskesmas = Pekauman",
        f"Kota: '{pola(O['tren_jan_agu_kota'])}'; 9 Nopember: '{pola(O['tren_jan_agu_9_nopember'])}'; "
        f"Pekauman: '{pola(O['tren_jan_agu_pekauman'])}' (pola dari tren DWH)")
def bb22(page):
    hasil = {"Kota": judul_insight(page)[0]}
    for p, kunci in [("9 Nopember", "9_nopember"), ("Pekauman", "pekauman")]:
        page.goto(DASH, wait_until="networkidle")
        page.wait_for_selector("h1")
        tunggu(page, 2000)
        pilih_multi(page, "Puskesmas", p)
        hasil[p] = judul_insight(page)[0]
        if p == "9 Nopember":
            b = foto(page, "BB22_insight_9nopember.png")
    ok = (hasil["Kota"] == pola(O["tren_jan_agu_kota"]) and hasil["9 Nopember"] == pola(O["tren_jan_agu_9_nopember"])
          and hasil["Pekauman"] == pola(O["tren_jan_agu_pekauman"]))
    return "; ".join(f"{k}: '{v}'" for k, v in hasil.items()), ok, b


@daftar("BB23", "Insight", "Isi insight dihitung ulang sesuai filter",
        "Kecamatan = Banjarmasin Selatan; bandingkan kalimat temuan insight 1 dan keterangan wilayah dengan tanpa filter",
        "Kalimat temuan insight 1 berubah (angka cakupan kecamatan); judul tetap karena polanya sama")
def bb23(page):
    isi0 = page.locator(".insight-isi").first.inner_text()
    pilih_multi(page, "Kecamatan", "Banjarmasin Selatan")
    isi1 = page.locator(".insight-isi").first.inner_text()
    ok = isi0 != isi1 and not galat(page)
    return f"Tanpa filter: '{isi0[:95]}…' | Selatan: '{isi1[:95]}…'", ok, foto(page, "BB23_insight_selatan.png")


# ------------------------------------------------------------------ 9. kecocokan KPI dengan DWH
@daftar("BB24", "Kecocokan angka", "KPI dashboard = query DWH",
        "Tahun 2025, kelompok Bayi Balita: baca kartu cakupan dan grafik per kecamatan; bandingkan dengan "
        "tests/blackbox_oracle.sql (dw.fact_kunjungan_bulanan, aturan K38)",
        f"Kartu {angka(O['kpi_bayi_balita_2025_kota'])}%; lima kecamatan sama dengan DWH")
def bb24(page):
    km = metrik(page.get_by_role("tabpanel"))
    cak = next((v for k, v in km.items() if k.startswith("Cakupan")), "-")
    d = plot_data(page.get_by_role("tabpanel"), "per kecamatan")[0]
    dash = {str(k).lower().replace(" ", "_"): round(float(v), 1) for k, v in zip(d["y"], d["x"])}
    dwh = {k.replace("kpi_bayi_balita_2025_", ""): float(v) for k, v in O.items()
           if k.startswith("kpi_bayi_balita_2025_banjarmasin")}
    ok = cak == angka(O["kpi_bayi_balita_2025_kota"]) + "%" and dash == dwh
    return (f"Kartu {cak} vs DWH {angka(O['kpi_bayi_balita_2025_kota'])}%; per kecamatan dashboard "
            + ", ".join(f"{k.split('_')[1].title()} {angka(str(v))}" for k, v in sorted(dash.items()))
            + f"; sama dengan DWH = {dash == dwh}"), ok, foto(page, "BB24_kpi_vs_dwh.png")


# ------------------------------------------------------------------ 10. tampilan (ditemukan saat memeriksa screenshot)
JS_TERPOTONG = """els => els.map(g => {
  const judul = ((g.layout && g.layout.title && g.layout.title.text) || '').replace(/<[^>]+>/g, '');
  const area = g.querySelector('.nsewdrag');
  if (!area) return {judul, terpotong: []};
  const a = area.getBoundingClientRect();
  const pot = [];
  g.querySelectorAll('text.bartext, .textpoint text').forEach(x => {
    const r = x.getBoundingClientRect();
    if (r.width && r.right > a.right + 1) pot.push(x.textContent + ' (lewat ' + Math.round(r.right - a.right) + ' px)');
  });
  return {judul, terpotong: pot};
})"""


@daftar("BB25", "Tampilan grafik", "Label angka di ujung batang terbaca utuh",
        "Buka kelima tab (tahun 2025); periksa setiap label angka grafik batang/garis terhadap batas area grafik",
        "Tidak ada label angka yang melewati batas area grafik (terpotong)")
def bb25(page):
    temuan, bukti = [], []
    for t in TAB:
        tp = ke_tab(page, t)
        for i, g in enumerate(tp.locator(".js-plotly-plot").evaluate_all(JS_TERPOTONG)):
            if g["terpotong"]:
                temuan.append(f"{t} > '{g['judul']}': {', '.join(g['terpotong'])}")
                el = tp.locator('[data-testid="stPlotlyChart"]').nth(i)
                el.scroll_into_view_if_needed()
                page.wait_for_timeout(500)
                bukti.append(foto(page, f"BB25_label_terpotong_{len(bukti) + 1}.png", elemen=el))
    ok = not temuan
    return ("Tidak ada label terpotong" if ok else "Label melewati batas area grafik (tampil terpotong): "
            + "; ".join(temuan)), ok, ", ".join(bukti) or "-"


@daftar("BB26", "Tampilan tabel", "Format angka tabel Kualitas data konsisten dengan bagian lain",
        "Tab Kualitas data, tabel 'Laporan janggal per kecamatan' (tahun 2025)",
        "Angka memakai format Indonesia seperti kartu dan grafik lain: pemisah ribuan titik, desimal koma (mis. 6.246; 5,9%)")
def bb26(page):
    tp = ke_tab(page, "Kualitas data")
    tbl = tp.locator('[data-testid="stDataFrame"]').first.locator('table[role="grid"]')
    sel = [c.inner_text().strip() for r in tbl.locator("tr").all()[1:] for c in r.locator("td").all()]
    titik_desimal = [s for s in sel if re.fullmatch(r"\d+\.\d+%", s)]
    tanpa_ribuan = [s for s in sel if re.fullmatch(r"\d{4,}", s)]
    ok = not titik_desimal and not tanpa_ribuan
    tp.locator('[data-testid="stDataFrame"]').first.scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    return (f"Desimal titik: {', '.join(titik_desimal[:5]) or 'tidak ada'}; angka ribuan tanpa pemisah: "
            f"{', '.join(tanpa_ribuan[:5]) or 'tidak ada'}"), ok, \
        foto(page, "BB26_format_tabel_kualitas.png", elemen=tp.locator('[data-testid="stDataFrame"]').first)


# ------------------------------------------------------------------
def main() -> None:
    with sync_playwright() as p:
        ctx = p.chromium.launch().new_context(viewport=UKURAN, accept_downloads=True)
        for u in UJI:
            u(ctx)
    with open(f"{OUT}/01_hasil_uji_ui.txt", "w", encoding="utf-8") as f:
        f.write("# Hasil uji black box UI dashboard (tests/uji_blackbox_dashboard.py), dashboard ?samarkan=1\n")
        f.write(f"# Waktu (UTC): {time.strftime('%Y-%m-%d %H:%M:%S', time.gmtime())}\n")
        for h in HASIL:
            f.write("\n" + "\n".join(f"{k}: {v}" for k, v in h.items()) + "\n")
        n_ok = sum(h["status"] == "Berhasil" for h in HASIL)
        f.write(f"\nRINGKASAN UI: {len(HASIL)} kasus, {n_ok} berhasil, {len(HASIL) - n_ok} gagal\n")
    print(f"RINGKASAN UI: {len(HASIL)} kasus, {sum(h['status'] == 'Berhasil' for h in HASIL)} berhasil")


if __name__ == "__main__":
    main()
