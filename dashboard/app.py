"""Dashboard Posyandu Kota Banjarmasin (Streamlit).

Sumber data: HANYA schema `mart` (dibangun dari DWH oleh task build_mart dan train_ml), dibaca dengan user
read-only DASHBOARD_USER. Tidak membaca berkas mentah, staging, atau dq. Tidak ada data pribadi kader:
kader hanya tampil sebagai jumlah per posyandu.

Cache: hasil query di-cache per batch_id terakhir di mart.dashboard_refresh. Task Airflow `refresh_dashboard`
menulis baris baru setiap run sukses, sehingga data baru langsung terbaca tanpa restart.

Filter global (sidebar): tahun, kecamatan, puskesmas, cluster, kelompok sasaran. Visual kunjungan dihitung
dari mart.kunjungan_posyandu_bulanan (grain posyandu × bulan × kelompok), sehingga semua filter berlaku pada
KPI, tren, insight, dan grafik kualitas. Filter yang tidak berlaku pada sebuah visual disebutkan di
keterangannya (mis. model ML memakai data 2025, sehingga filter tahun tidak mengubah hasil cluster).

Tampilan (10 Des 2026): tema netral di .streamlit/config.toml, satu warna seri tunggal, judul grafik pendek,
keterangan teknis dipindah ke tooltip (?) atau bagian "Catatan" yang bisa dibuka.
"""

from __future__ import annotations

import os

import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL

st.set_page_config(page_title="Posyandu Kota Banjarmasin", layout="wide")

# Palet kategori (skill dataviz, palet referensi tervalidasi, mode terang). Warna mengikuti entitas, tidak diputar.
KATEGORI = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"]
SATU_SERI = "#257de0"
TEKS, TEKS_2, GARIS, GRID = "#1d2125", "#5f6670", "#c9cdd2", "#eceef0"
DIVERGING = [[0.0, "#d6453d"], [0.5, "#f1f2f3"], [1.0, "#257de0"]]  # merah = lebih buruk, biru = lebih baik
KECAMATAN = ["BANJARMASIN BARAT", "BANJARMASIN SELATAN", "BANJARMASIN TENGAH", "BANJARMASIN TIMUR",
             "BANJARMASIN UTARA"]
WARNA_KEC = {k.title(): w for k, w in zip(KECAMATAN, KATEGORI)}  # warna mengikuti kecamatan, bukan urutan tampil
BELUM = "Belum dicluster (baru 2026)"
BIT_ANOMALI = {1: "Sasaran 10.000 atau lebih", 2: "Sasaran di atas batas kelompok", 4: "Lonjakan Sasaran",
               8: "Cakupan melebihi Sasaran", 16: "Nilai negatif", 32: "Sasaran 0 tetapi ada Cakupan",
               64: "Persen tidak sesuai hitungan"}

st.markdown("""
<style>
  .block-container {padding-top: 2.2rem; padding-bottom: 3rem; max-width: 1280px;}
  [data-testid="stHeading"] h1 {font-size: 1.9rem !important; font-weight: 650 !important; letter-spacing: -0.01em;
                                padding-bottom: 0 !important;}
  [data-testid="stHeading"] h3 {font-size: 1.15rem !important; font-weight: 600 !important; padding-top: 1rem !important;}
  .meta {color: #5f6670; font-size: 0.9rem; margin: 0.15rem 0 0.6rem 0;}
  .insight-judul {font-weight: 600; font-size: 1rem; line-height: 1.35; margin-bottom: 0.4rem;}
  .insight-isi {font-size: 0.92rem; line-height: 1.5; margin-bottom: 0.45rem;}
  .insight-tindakan {font-size: 0.92rem; line-height: 1.5; padding-top: 0.45rem; border-top: 1px solid #eceef0;}
  .insight-sumber {color: #5f6670; font-size: 0.8rem; margin-top: 0.45rem;}
  [data-testid="stMetricLabel"] p {font-size: 0.85rem; color: #5f6670;}
  [data-testid="stMetricValue"] {font-size: 1.65rem; font-weight: 600;}
  [data-testid="stSidebar"] h2 {font-size: 1rem; font-weight: 600;}
</style>
""", unsafe_allow_html=True)


def rapikan(fig: go.Figure, judul: str | None = None, y: str | None = None, x: str | None = None,
            tinggi: int | None = None) -> go.Figure:
    """Gaya grafik yang sama di semua tab: latar putih, grid tipis, judul pendek rata kiri."""
    fig.update_layout(
        title=dict(text=judul, x=0, xanchor="left", font=dict(size=15, color=TEKS)) if judul else None,
        plot_bgcolor="white", paper_bgcolor="white", font=dict(color=TEKS, size=12),
        hoverlabel=dict(bgcolor="white", font_color=TEKS), separators=",.",  # desimal koma, ribuan titik
        margin=dict(l=8, r=40, t=48 if judul else 12, b=8),
        legend=dict(title_text="", orientation="h", y=-0.18, x=0, font=dict(color=TEKS_2)))
    fig.update_xaxes(showgrid=False, title=x, linecolor=GARIS, tickfont=dict(color=TEKS_2), title_font=dict(color=TEKS_2))
    fig.update_yaxes(gridcolor=GRID, title=y, zeroline=False, tickfont=dict(color=TEKS_2), title_font=dict(color=TEKS_2))
    fig.update_traces(cliponaxis=False, selector=dict(type="bar"))
    if tinggi:
        fig.update_layout(height=tinggi)
    return fig


def sumbu_bulan(fig: go.Figure, th: int) -> None:
    """Label sumbu waktu memakai nama bulan bahasa Indonesia."""
    fig.update_xaxes(tickmode="array", tickvals=[pd.Timestamp(year=int(th), month=b, day=1) for b in range(1, 13)],
                     ticktext=NAMA_BLN, range=[pd.Timestamp(year=int(th), month=1, day=1) - pd.Timedelta(days=12),
                                               pd.Timestamp(year=int(th), month=12, day=1) + pd.Timedelta(days=12)])


def fmt(v, n=1) -> str:
    """Angka gaya Indonesia: 12.345,6."""
    if v is None or (isinstance(v, float) and np.isnan(v)):
        return "–"
    return f"{v:,.{n}f}".replace(",", "_").replace(".", ",").replace("_", ".")


def label_batang_luar(fig: go.Figure, nilai_maks: float) -> None:
    """Batang horizontal dengan label angka di luar ujung batang (pemisah ribuan titik).
    Sumbu x diperpanjang 20% agar label batang terpanjang tetap di dalam area grafik (temuan BB25)."""
    fig.update_traces(textposition="outside", texttemplate="%{x:,.0f}", width=0.55, marker_line_width=0)
    fig.update_xaxes(range=[0, max(float(nilai_maks or 0), 1.0) * 1.2])


def persen(c, s):
    return 100 * c / s if s else None


def judul_kec(s: pd.Series) -> pd.Series:
    return s.str.title()


@st.cache_resource
def engine():
    url = URL.create("postgresql+psycopg2", username=os.environ["DASHBOARD_USER"],
                     password=os.environ["DASHBOARD_PASSWORD"], host=os.environ.get("DW_HOST", "postgres"),
                     port=int(os.environ.get("DW_PORT", "5432")), database=os.environ["DW_DB"])
    return create_engine(url, pool_pre_ping=True)


def batch_terakhir() -> tuple[str | None, object]:
    with engine().connect() as c:
        r = c.execute(text("SELECT batch_id, dibuat_pada FROM mart.dashboard_refresh ORDER BY refresh_id DESC LIMIT 1")
                      ).first()
    return (r[0], r[1]) if r else (None, None)


@st.cache_data(show_spinner=False)
def q(sql: str, batch: str | None) -> pd.DataFrame:  # batch hanya kunci cache
    with engine().connect() as c:
        return pd.read_sql(text(sql), c)


# ---------------------------------------------------------------- data
try:
    BATCH, WAKTU = batch_terakhir()
    kunj = q("""SELECT posyandu_id, nama_kecamatan, puskesmas, tahun, bulan, kelompok_key, nama_kelompok, status_key,
                       nama_status, cakupan_kpi, sasaran_kpi, flag_anomali FROM mart.kunjungan_posyandu_bulanan""", BATCH)
    profil = q("SELECT * FROM mart.posyandu_profil", BATCH)
    kel = q("SELECT * FROM mart.kpi_kelurahan", BATCH)
    gate = q("SELECT * FROM mart.quality_gate_terakhir ORDER BY kode_cek", BATCH)
    klaster = q("SELECT * FROM mart.hasil_cluster", BATCH)
    kprof = q("SELECT * FROM mart.cluster_profil", BATCH)
    meval = q("SELECT * FROM mart.ml_evaluasi", BATCH)
except Exception as err:
    st.error(f"Gagal membaca data mart ({type(err).__name__}). Jalankan pipeline Airflow dulu.")
    st.stop()

if kunj.empty or profil.empty:
    st.warning("Data mart masih kosong. Jalankan DAG `posyandu_pipeline` di Airflow.")
    st.stop()

# Penanda data sampel (tests/buat_data_sampel.py memberi semua posyandu nama "CONTOH n")
if profil.nama_posyandu.str.contains("CONTOH", na=False).mean() > 0.5:
    st.warning("DATA SINTETIS (CONTOH): angka di dashboard ini dikarang untuk menjalankan pipeline, bukan data posyandu.")
# Mode samar untuk screenshot/publikasi (?samarkan=1): nama posyandu diganti nomor, angka tidak berubah.
if st.query_params.get("samarkan") == "1":
    profil["nama_posyandu"] = [f"Posyandu {i:03d}" for i in range(1, len(profil) + 1)]

peta_cluster = dict(zip(klaster.posyandu_id, klaster.label_cluster))
kunj["cluster"] = kunj.posyandu_id.map(peta_cluster).fillna(BELUM)
profil["cluster"] = profil.posyandu_id.map(peta_cluster).fillna(BELUM)
LABEL_CLUSTER = sorted(klaster.label_cluster.unique())

# ---------------------------------------------------------------- sidebar (filter global)
st.sidebar.header("Filter")
tahun_ada = sorted(kunj.tahun.unique())
tahun = st.sidebar.selectbox("Tahun", tahun_ada, index=tahun_ada.index(2025) if 2025 in tahun_ada else len(tahun_ada) - 1)
kec_input = st.sidebar.multiselect("Kecamatan", KECAMATAN, format_func=str.title, placeholder="Semua kecamatan")
kec_pilih = kec_input or KECAMATAN  # kosong = semua
pusk_ada = sorted(set(kunj[kunj.nama_kecamatan.isin(kec_pilih)].puskesmas)
                  | set(profil[profil.nama_kecamatan.isin(kec_pilih)].puskesmas))
pusk_pilih = st.sidebar.multiselect("Puskesmas", pusk_ada, format_func=str.title, placeholder="Semua puskesmas")
cl_pilih = st.sidebar.multiselect("Cluster", LABEL_CLUSTER + [BELUM], placeholder="Semua cluster")
kelompok_ada = kunj[["kelompok_key", "nama_kelompok"]].drop_duplicates().sort_values("kelompok_key")
kelompok = st.sidebar.selectbox("Kelompok sasaran", list(kelompok_ada.nama_kelompok), index=1)
st.sidebar.divider()
st.sidebar.caption("Cakupan dihitung dari jumlah yang datang dibagi jumlah sasaran, hanya dari laporan yang terisi "
                   "dan wajar (aturan K38).")
if WAKTU:
    st.sidebar.caption(f"Data diperbarui {WAKTU:%d %b %Y}  \nBatch `{BATCH}`")


def saring(df: pd.DataFrame) -> pd.DataFrame:
    """Filter kecamatan, puskesmas, cluster (tahun disaring terpisah karena tidak semua tabel bertahun)."""
    m = df.nama_kecamatan.isin(kec_pilih)
    if pusk_pilih:
        m &= df.puskesmas.isin(pusk_pilih)
    if cl_pilih:
        m &= df.cluster.isin(cl_pilih)
    return df[m]


kunj_f = saring(kunj)
kunj_fy = kunj_f[kunj_f.tahun == tahun]

# Kelengkapan pelaporan per bulan tingkat KOTA untuk tahun terpilih (tidak ikut filter, agar tanda "belum lengkap"
# tidak berubah karena filter puskesmas/cluster): posyandu berstatus Terlapor ÷ posyandu terdaftar di sheet tahun itu.
# Bulan tanpa satu pun laporan = Belum dilaporkan (T15) dan tidak dihitung sebagai periode data.
AMBANG_LENGKAP = 80
NAMA_BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
_kt = kunj[kunj.tahun == tahun]
_terdaftar = _kt.groupby("bulan").posyandu_id.nunique()
_terlapor = _kt[_kt.status_key == 1].groupby("bulan").posyandu_id.nunique().reindex(_terdaftar.index, fill_value=0)
PCT_LAPOR = (100 * _terlapor / _terdaftar).round(1)
BULAN_DATA = [int(b) for b in PCT_LAPOR.index if _terlapor[b] > 0]
BULAN_KURANG = [b for b in BULAN_DATA if PCT_LAPOR[b] < AMBANG_LENGKAP]
BULAN_LENGKAP = [b for b in BULAN_DATA if PCT_LAPOR[b] >= AMBANG_LENGKAP]
PERIODE = (f"{NAMA_BLN[BULAN_DATA[0] - 1]}–{NAMA_BLN[BULAN_DATA[-1] - 1]} {tahun}" if BULAN_DATA else str(tahun))
CATATAN_KURANG = ("; data belum lengkap (< {}% posyandu melapor): {}".format(
    AMBANG_LENGKAP, ", ".join(f"{NAMA_BLN[b - 1]} {fmt(PCT_LAPOR[b], 0)}%" for b in BULAN_KURANG))
    if BULAN_KURANG else "")
prof_f = saring(profil)
# Stunting & penduduk berlevel kelurahan: filter kecamatan & puskesmas (kelurahan wilayah kerjanya) berlaku,
# filter cluster tidak (satu kelurahan berisi posyandu dari beberapa cluster).
prof_wil = profil[profil.nama_kecamatan.isin(kec_pilih) & (profil.puskesmas.isin(pusk_pilih) if pusk_pilih else True)]
kel_f = kel[kel.set_index(["nama_kecamatan", "nama_kelurahan"]).index.isin(
    prof_wil.set_index(["nama_kecamatan", "nama_kelurahan"]).index)]
gab = klaster.merge(profil.drop(columns=["batch_id"]), on=["posyandu_key", "posyandu_id"])
gab_f = saring(gab.rename(columns={"cluster_y": "cluster"}).drop(columns=["cluster_x"]))
unit = "puskesmas" if (len(kec_pilih) == 1 or pusk_pilih) else "nama_kecamatan"
nama_unit = "puskesmas" if unit == "puskesmas" else "kecamatan"
if kunj_fy.empty:
    st.warning("Tidak ada data untuk kombinasi filter ini.")
    st.stop()


def cari_cluster(kata: str) -> str | None:
    return next((c for c in LABEL_CLUSTER if kata.lower() in c.lower()), None)


# ---------------------------------------------------------------- kepala halaman
wilayah = ("Kota Banjarmasin" if not kec_input and not pusk_pilih else
           ", ".join(p.title() for p in pusk_pilih) if pusk_pilih else ", ".join(k.title() for k in kec_input))
st.title("Kunjungan Posyandu Kota Banjarmasin")
st.markdown(f"<div class='meta'>{wilayah} · {PERIODE} · {kunj_fy.posyandu_id.nunique()} posyandu"
            f"{' · ' + str(len(cl_pilih)) + ' cluster dipilih' if cl_pilih else ''}</div>", unsafe_allow_html=True)

tab1, tab2, tab3, tab4, tab5 = st.tabs(["Ringkasan & insight", "Tren cakupan", "Posyandu prioritas (ML)",
                                        "Stunting kelurahan", "Kualitas data"])


def tandai_belum_lengkap(fig: go.Figure) -> None:
    """Arsir bulan dengan pelaporan < AMBANG_LENGKAP% pada grafik bersumbu waktu (sumbu x = tanggal 1 tiap bulan)."""
    for b in BULAN_KURANG:
        tengah = pd.Timestamp(year=int(tahun), month=b, day=1)
        fig.add_vrect(x0=tengah - pd.Timedelta(days=14), x1=tengah + pd.Timedelta(days=14), fillcolor="#8a8f96",
                      opacity=0.13, line_width=0, annotation_text=f"belum lengkap ({fmt(PCT_LAPOR[b], 0)}%)",
                      annotation_position="top left", annotation_font=dict(size=11, color=TEKS_2))


def kpi_cakupan(df: pd.DataFrame, nama_kelompok: str):
    d = df[df.nama_kelompok == nama_kelompok]
    return persen(d.cakupan_kpi.sum(), d.sasaran_kpi.sum())


def kartu(judul: str, data: str, temuan: str, interpretasi: str, impact: str, rekomendasi: str):
    """Satu insight. Pola Data, Temuan, Interpretasi, Impact, Rekomendasi tetap lengkap, ditulis sebagai paragraf."""
    with st.container(border=True):
        st.markdown(f"<div class='insight-judul'>{judul}</div>"
                    f"<div class='insight-isi'>{temuan}</div>"
                    f"<div class='insight-isi'>{interpretasi} {impact}</div>"
                    f"<div class='insight-tindakan'><b>Tindakan.</b> {rekomendasi}</div>"
                    f"<div class='insight-sumber'>Data: {data}</div>", unsafe_allow_html=True)


# ---------------------------------------------------------------- tab 1: ringkasan
with tab1:
    kel_th = kunj_fy[kunj_fy.nama_kelompok == kelompok]
    # Kartu kelengkapan memakai bulan LENGKAP terakhir (>= AMBANG_LENGKAP% posyandu kota melapor), bukan bulan
    # berdata terakhir: bulan yang baru sebagian terisi akan tampak seperti laporan anjlok.
    bln = BULAN_LENGKAP[-1] if BULAN_LENGKAP else (BULAN_DATA[-1] if BULAN_DATA else None)
    akhir = kunj_fy[kunj_fy.bulan == bln] if bln else kunj_fy.iloc[0:0]
    th_st = tahun if tahun in set(kel.tahun) else int(kel.tahun.max())
    kk = kel_f[kel_f.tahun == th_st]
    c1, c2, c3, c4, c5 = st.columns(5)
    c1.metric(f"Cakupan {kelompok.lower()}{' *' if BULAN_KURANG else ''}", f"{fmt(kpi_cakupan(kunj_fy, kelompok))}%",
              border=True, help=f"Jumlah yang datang dibagi jumlah sasaran, {PERIODE}, filter KPI K38{CATATAN_KURANG}")
    c2.metric(f"Melapor {NAMA_BLN[bln - 1] + ' ' + str(tahun) if bln else ''}",
              f"{akhir[akhir.status_key == 1].posyandu_id.nunique()} / {akhir.posyandu_id.nunique()}", border=True,
              help="Posyandu dengan minimal satu kelompok berstatus Terlapor dibagi posyandu terdaftar, pada bulan "
                   f"lengkap terakhir (minimal {AMBANG_LENGKAP}% posyandu kota melapor){CATATAN_KURANG}")
    c3.metric("Kader kurang dari 5", f"{int(((prof_f.jumlah_kader > 0) & (prof_f.jumlah_kader < 5)).sum())} / "
              f"{int((prof_f.jumlah_kader > 0).sum())}", border=True,
              help="Data kader 2026; filter tahun tidak berlaku")
    c4.metric("Alat standar lengkap", f"{int((prof_f.jenis_alat_std_baik == 5).sum())} / {len(prof_f)}", border=True,
              help="Posyandu yang punya kelima jenis alat ukur standar dalam kondisi baik. Data Juni 2026; filter tahun "
                   "tidak berlaku")
    rs = kk.penduduk_0_4.sum()
    c5.metric(f"Rasio stunting {th_st}", f"{fmt(100 * kk.jumlah_stunting.sum() / rs, 2)}%" if rs else "–", border=True,
              help="Balita stunting dibagi penduduk 0–4 tahun di kelurahan wilayah filter. Ini rasio, bukan prevalensi; "
                   "filter cluster tidak berlaku")
    if BULAN_KURANG:
        st.caption(f"\\* Data {PERIODE} belum lengkap{CATATAN_KURANG.split(':', 1)[1]} posyandu yang melapor. "
                   "Angka dapat berubah setelah laporan susulan masuk.")

    per = kel_th.groupby(unit)[["cakupan_kpi", "sasaran_kpi"]].sum().reset_index()
    per = per[per.sasaran_kpi > 0]
    per["persen"] = (100 * per.cakupan_kpi / per.sasaran_kpi).round(1)
    per[unit] = per[unit].str.title()
    per = per.sort_values("persen")
    fig = px.bar(per, x="persen", y=unit, orientation="h", text="persen", color_discrete_sequence=[SATU_SERI],
                 hover_data={"cakupan_kpi": ":,", "sasaran_kpi": ":,", "persen": ":.1f", unit: False},
                 labels={"cakupan_kpi": "Datang", "sasaran_kpi": "Sasaran", unit: ""})
    fig.update_traces(texttemplate="%{text:.1f}%", textposition="outside", marker_line_width=0, width=0.55,
                      textfont=dict(color=TEKS_2))
    st.plotly_chart(rapikan(fig, f"Cakupan {kelompok.lower()} per {nama_unit}", x="% cakupan",
                            tinggi=max(300, 30 * len(per) + 90)), width="stretch")

    # ---------------- insight: Data, Temuan, Interpretasi, Impact, Rekomendasi (dihitung dari data terfilter)
    st.subheader("Insight")
    st.caption("Dihitung ulang sesuai filter. Insight 1 dan 5 memakai periode tetap, jadi tidak berubah oleh filter tahun.")

    insight = []
    # 1. Tren cakupan balita antartahun (K69). Semua tahun dibandingkan pada bulan yang sama: Januari s.d. bulan lengkap
    # terakhir tahun terbaru. Filter tahun tidak berlaku; filter kecamatan, puskesmas, cluster berlaku.
    th_baru = int(kunj.tahun.max())
    _kb = kunj[kunj.tahun == th_baru]
    _lap = 100 * _kb[_kb.status_key == 1].groupby("bulan").posyandu_id.nunique() / _kb.groupby("bulan").posyandu_id.nunique()
    _ok = _lap[_lap >= AMBANG_LENGKAP]
    bln_banding = int(_ok.index.max()) if len(_ok) else 12
    rentang = f"Jan–{NAMA_BLN[bln_banding - 1]}"
    bbj = kunj_f[(kunj_f.nama_kelompok == "Bayi Balita") & (kunj_f.bulan <= bln_banding) & (kunj_f.sasaran_kpi > 0)]
    pos_th = bbj.groupby(["tahun", "posyandu_id"])[["cakupan_kpi", "sasaran_kpi"]].sum().astype(float).reset_index()
    pos_th["persen"] = 100 * pos_th.cakupan_kpi / pos_th.sasaran_kpi

    def per_tahun(df: pd.DataFrame) -> pd.Series:
        t = df.groupby("tahun")[["cakupan_kpi", "sasaran_kpi"]].sum()
        return 100 * t.cakupan_kpi / t.sasaran_kpi

    def deret(s: pd.Series) -> str:
        return ", ".join(f"{fmt(v)}% ({t})" for t, v in s.items())

    tr = per_tahun(pos_th)
    _n = pos_th.groupby("posyandu_id").tahun.nunique()
    pos_sama = pos_th[pos_th.posyandu_id.isin(_n[_n == len(tr)].index)]  # posyandu yang punya data di SEMUA tahun
    tr_sama = per_tahun(pos_sama)
    lt50 = 100 * (pos_th.persen < 50).groupby(pos_th.tahun).mean()
    if len(tr) >= 2:
        puncak, akhir_th = int(tr.idxmax()), int(tr.index[-1])
        setelah = tr[tr.index >= puncak]
        turun = akhir_th > puncak and bool((setelah.diff().dropna() < 0).all())
        pu = bbj[bbj.tahun == akhir_th].groupby(unit)[["cakupan_kpi", "sasaran_kpi"]].sum().astype(float)
        pu = (100 * pu.cakupan_kpi / pu.sasaran_kpi).sort_values()
        if turun:
            judul1 = f"1. Cakupan balita tertinggi pada {puncak}, lalu turun sampai {akhir_th}"
            arti1 = (f"Cakupan turun {len(setelah) - 1} tahun berturut-turut sejak {puncak}. Data laporan tidak dapat "
                     "membedakan kunjungan yang berkurang dari perubahan cara pengisian laporan, sehingga penyebabnya "
                     "perlu diverifikasi Dinkes.")
        else:
            judul1 = "1. Cakupan balita berubah antartahun"
            arti1 = ("Untuk filter ini polanya bukan penurunan terus-menerus sejak tahun tertinggi. Penyebab perubahan "
                     "perlu diverifikasi Dinkes.")
        insight.append((judul1,
                        f"laporan bulanan {int(tr.index[0])}–{akhir_th}, bayi balita, {rentang} setiap tahun agar "
                        "sebanding.",
                        f"Cakupan {rentang}: {deret(tr)}. Posyandu dengan cakupan di bawah 50%: "
                        + (f"terendah {fmt(lt50.min())}% ({int(lt50.idxmin())}), lalu {fmt(lt50.iloc[-1])}% "
                           f"({akhir_th}). " if lt50.iloc[-1] > lt50.min() else f"{deret(lt50)}. ")
                        + f"Pola yang sama terlihat pada "
                        f"{pos_sama.posyandu_id.nunique()} posyandu yang ada di semua tahun.",
                        arti1,
                        "Bila kunjungan memang berkurang, makin banyak balita tidak terpantau setiap bulan; bila cara "
                        "pengisian berubah, tren KPI menyesatkan evaluasi program.",
                        "Dinkes dan puskesmas mencocokkan register penimbangan dengan laporan 2024–2026 pada posyandu "
                        "sampel, dan memastikan apakah format atau definisi pengisian berubah."))
    # 2. Sasaran vs penduduk
    k25 = kel_f[kel_f.tahun == 2025]
    sas, pend = k25.sasaran_bayi_balita_des.sum(), k25.penduduk_0_4.sum()
    if pend:
        insight.append(("2. Sasaran balita posyandu jauh di bawah jumlah penduduk balita",
                        "Sasaran bayi balita Desember 2025 dari laporan posyandu dan penduduk 0–4 tahun Disdukcapil "
                        "Semester II 2025.",
                        f"Sasaran {fmt(sas, 0)} balita, hanya {fmt(100 * sas / pend, 0)}% dari {fmt(pend, 0)} penduduk "
                        "berusia 0–4 tahun.",
                        "Banyak balita terdaftar tidak tercatat sebagai sasaran posyandu, misalnya dilayani di tempat "
                        "lain, pindah, atau tidak terdata.",
                        "Cakupan tampak lebih tinggi dari kenyataan karena penyebutnya kecil, dan balita di luar daftar "
                        "tidak terpantau sama sekali.",
                        "Puskesmas menyelaraskan daftar sasaran dengan data Disdukcapil per kelurahan setiap semester."))
    # 3. Alat
    if len(prof_f):
        kurang = int((5 - prof_f.jenis_alat_std_baik.fillna(0)).clip(lower=0).sum())
        cl_alat = cari_cluster("alat")
        n_alat = int((prof_f.cluster == cl_alat).sum()) if cl_alat else 0
        insight.append(("3. Alat ukur standar belum lengkap",
                        "data alat antropometri Juni 2026, lima jenis alat standar.",
                        f"{int(prof_f.ada_alat_rusak_tdk_standar.fillna(False).sum())} dari {len(prof_f)} posyandu punya "
                        f"alat rusak atau tidak standar, dan hanya {int((prof_f.jenis_alat_std_baik == 5).sum())} yang "
                        f"lengkap lima jenis. Kekurangannya paling sedikit {fmt(kurang, 0)} unit.",
                        "Pengukuran berat, panjang, dan tinggi badan di banyak posyandu memakai alat yang tidak standar "
                        "atau rusak.",
                        "Status gizi dan stunting bisa salah diklasifikasikan, sehingga intervensi salah sasaran.",
                        f"Pengadaan alat didahulukan untuk {n_alat} posyandu di cluster "
                        f"{(cl_alat or 'kekurangan alat').split(' ', 1)[-1].lower()}, lalu posyandu lain yang belum lengkap."))
    # 4. Kualitas data
    ter = kunj_fy[kunj_fy.status_key == 1]
    n_an = int((kunj_fy.flag_anomali > 0).sum())
    pp = ter.groupby("puskesmas").flag_anomali.apply(lambda s: 100 * (s > 0).mean()).sort_values(ascending=False)
    if len(pp):
        insight.append(("4. Angka Sasaran di sebagian laporan tidak wajar",
                        f"penanda anomali T09 dan T10 pada laporan {tahun}; baris ditandai, tidak dihapus.",
                        f"{fmt(n_an, 0)} baris laporan ditandai janggal. Porsi tertinggi di Puskesmas "
                        + ", ".join(f"{p.title()} ({fmt(v)}%)" for p, v in pp.head(3).items()) + ".",
                        "Angka Sasaran dan Cakupan di laporan itu belum bisa langsung dipakai sebagai dasar target.",
                        "KPI cakupan menjadi bias, dan alokasi logistik seperti PMT atau vaksin bisa salah hitung.",
                        "Puskesmas dengan porsi tertinggi memverifikasi Sasaran sebelum laporan direkap. Tab Kualitas "
                        "data dapat dipakai sebagai daftar periksa bulanan."))
    # 5. Posyandu baru 2025 di cluster cakupan rendah (K69). Periode tetap 2025 = periode data model.
    kl5 = gab_f.copy()
    kl5["baru"] = kl5.tahun_pertama_lapor == 2025
    k1 = kl5[kl5.label_cluster.str.match(r"^K\d+ Cakupan rendah")]
    if len(k1) and kl5.baru.any():
        n_baru, n_k1b = int(kl5.baru.sum()), int(k1.baru.sum())
        por_semua, por_k1 = 100 * n_baru / len(kl5), 100 * n_k1b / len(k1)
        c25 = kunj_f[(kunj_f.tahun == 2025) & (kunj_f.nama_kelompok == "Bayi Balita") & (kunj_f.sasaran_kpi > 0)]
        c25 = c25.assign(baru=c25.posyandu_id.isin(kl5[kl5.baru].posyandu_id))
        c25 = c25.groupby("baru")[["cakupan_kpi", "sasaran_kpi"]].sum().astype(float)
        c25 = 100 * c25.cakupan_kpi / c25.sasaran_kpi
        lebih = por_k1 > por_semua
        insight.append(("5. Posyandu baru 2025 banyak masuk cluster cakupan rendah" if lebih
                        else "5. Posyandu baru 2025 dan cluster cakupan rendah",
                        "tahun pertama posyandu melapor dan hasil clustering data 2025.",
                        f"Posyandu baru {fmt(por_semua)}% dari posyandu ber-cluster ({n_baru} dari {len(kl5)}), "
                        f"{'tetapi' if lebih else 'dan'} {fmt(por_k1)}% dari cluster cakupan rendah ({n_k1b} dari "
                        f"{len(k1)}). Cakupan bayi balita 2025 posyandu baru {fmt(c25.get(True))}%, posyandu lama "
                        f"{fmt(c25.get(False))}%.",
                        "Status posyandu baru berkaitan dengan cakupan rendah, tetapi data tidak menunjukkan sebabnya. "
                        "Hal ini perlu diverifikasi Dinkes, termasuk apakah posyandu itu hasil pemekaran.",
                        "Bila daftar prioritas dipakai apa adanya, posyandu baru mendapat tindakan yang sama dengan "
                        "posyandu lama, padahal kebutuhannya bisa berbeda.",
                        f"{n_k1b} posyandu baru mendapat pendampingan pendataan sasaran dan sosialisasi jadwal; "
                        f"{len(k1) - n_k1b} posyandu lama mendapat kunjungan rumah."))
    kol = st.columns(2)
    for i, ins in enumerate(insight):
        with kol[i % 2]:
            kartu(*ins)

# ---------------------------------------------------------------- tab 2: tren
with tab2:
    tren = (kunj_fy[kunj_fy.nama_kelompok == kelompok].groupby(["bulan", "nama_kecamatan"])
            [["cakupan_kpi", "sasaran_kpi"]].sum().reset_index())
    tren = tren[tren.sasaran_kpi > 0]
    tren["persen"] = (100 * tren.cakupan_kpi / tren.sasaran_kpi).round(1)
    tren["periode"] = pd.to_datetime(dict(year=tahun, month=tren.bulan, day=1))
    tren["kecamatan"] = judul_kec(tren.nama_kecamatan)
    fig = px.line(tren, x="periode", y="persen", color="kecamatan", color_discrete_map=WARNA_KEC, markers=True,
                  hover_data={"cakupan_kpi": ":,", "sasaran_kpi": ":,", "periode": "|%b %Y"},
                  labels={"cakupan_kpi": "Datang", "sasaran_kpi": "Sasaran", "persen": "Cakupan (%)"})
    fig.update_traces(line_width=2, marker_size=7)
    fig.update_layout(hovermode="x unified")
    tandai_belum_lengkap(fig)
    sumbu_bulan(fig, tahun)
    st.plotly_chart(rapikan(fig, f"Cakupan {kelompok.lower()} per bulan", y="% cakupan"), width="stretch")

    lk = kunj_fy[kunj_fy.bulan.isin(BULAN_DATA)].groupby(["bulan", "nama_kecamatan"]).agg(
        terdaftar=("posyandu_id", "nunique"),
        terlapor=("posyandu_id", lambda s: s[kunj_fy.loc[s.index, "status_key"] == 1].nunique())).reset_index()
    lk["persen"] = (100 * lk.terlapor / lk.terdaftar).round(1)
    lk["periode"] = pd.to_datetime(dict(year=tahun, month=lk.bulan, day=1))
    lk["kecamatan"] = judul_kec(lk.nama_kecamatan)
    fig = px.line(lk, x="periode", y="persen", color="kecamatan", color_discrete_map=WARNA_KEC, markers=True,
                  hover_data={"terlapor": True, "terdaftar": True, "periode": "|%b %Y"},
                  labels={"persen": "Melapor (%)"})
    fig.update_traces(line_width=2, marker_size=7)
    fig.update_layout(hovermode="x unified")
    fig.update_yaxes(range=[0, 105])
    fig.add_hline(y=AMBANG_LENGKAP, line_dash="dot", line_color="#8a8f96",
                  annotation_text=f"ambang lengkap {AMBANG_LENGKAP}%", annotation_position="bottom right",
                  annotation_font=dict(size=11, color=TEKS_2))
    tandai_belum_lengkap(fig)
    sumbu_bulan(fig, tahun)
    st.plotly_chart(rapikan(fig, "Posyandu yang melapor per bulan", y="% posyandu"), width="stretch")
    bulan_kosong = [NAMA_BLN[b - 1] for b in range(1, 13) if b not in BULAN_DATA]
    st.caption(f"Area abu-abu menandai bulan dengan data belum lengkap (< {AMBANG_LENGKAP}% posyandu kota melapor); "
               f"tahun ini: {', '.join(NAMA_BLN[b - 1] for b in BULAN_KURANG) if BULAN_KURANG else 'tidak ada'}."
               + (f" Belum dilaporkan: {', '.join(bulan_kosong)} {tahun}." if bulan_kosong else ""))
    # Perbandingan antartahun pada bulan yang sama (pendukung insight 1, K69)
    if len(tr) >= 2:
        ab = pd.concat([tr.rename("persen").reset_index().assign(kelompok_pos="Semua posyandu"),
                        tr_sama.rename("persen").reset_index().assign(
                            kelompok_pos=f"{pos_sama.posyandu_id.nunique()} posyandu yang sama di semua tahun")])
        ab["teks"] = ab.persen.map(lambda v: f"{fmt(v)}%")
        fig = px.line(ab, x="tahun", y="persen", color="kelompok_pos", markers=True, text="teks",
                      color_discrete_sequence=KATEGORI[:2], labels={"persen": "Cakupan (%)"})
        fig.update_traces(line_width=2, marker_size=8, textfont=dict(color=TEKS_2, size=11))
        fig.data[0].textposition = "bottom center"  # dua seri berdekatan: label di sisi berlawanan agar tidak bertumpuk
        fig.data[1].textposition = "top center"
        fig.update_xaxes(dtick=1)
        fig.update_yaxes(range=[0, 100])
        st.plotly_chart(rapikan(fig, f"Cakupan bayi balita antartahun, {rentang} setiap tahun", y="% cakupan"),
                        width="stretch")
        st.caption("Filter tahun dan kelompok sasaran tidak berlaku pada grafik ini. Penyebab perubahan antartahun "
                   "perlu diverifikasi Dinkes.")

    with st.expander("Tabel data"):
        tabel = tren.drop(columns=["periode", "kecamatan"]).merge(
            lk.drop(columns=["periode", "kecamatan"]), on=["bulan", "nama_kecamatan"], suffixes=("_cakupan", "_lapor"))
        st.dataframe(tabel, hide_index=True, width="stretch", column_config={
            "bulan": "Bulan", "nama_kecamatan": "Kecamatan", "cakupan_kpi": "Datang", "sasaran_kpi": "Sasaran",
            "persen_cakupan": "Cakupan (%)", "terdaftar": "Posyandu terdaftar", "terlapor": "Posyandu melapor",
            "persen_lapor": "Melapor (%)"})

# ---------------------------------------------------------------- tab 3: ML
with tab3:
    terpilih = meval[meval.is_terpilih].iloc[0]
    # Baseline = pengelompokan aturan manual pada set fitur yang sama (dipakai di kartu dan di bagian "Alasan memilih K")
    base = meval[(meval.algoritma == "aturan") & (meval.set_fitur == terpilih.set_fitur)].iloc[0]
    m1, m2, m3, m4 = st.columns(4)
    m1.metric("Model", f"K-Means, {terpilih.k} cluster", border=True,
              help=f"{len(klaster)} posyandu dengan data 2025, {kprof.fitur.nunique()} fitur: cakupan ibu hamil dan "
                   "bayi balita, persen laporan janggal, alat standar, jumlah kader, persen kader terlatih")
    m2.metric("Silhouette", fmt(terpilih.silhouette, 3), border=True,
              delta=f"baseline aturan manual: {fmt(base.silhouette, 3)}", delta_color="off", delta_arrow="off",
              help=f"Baseline aturan manual: {fmt(base.silhouette, 3)}. Dari −1 sampai 1, makin besar makin terpisah. "
                   "Sekitar 0,2 berarti cluster masih tumpang tindih")
    m3.metric("Davies-Bouldin", fmt(terpilih.davies_bouldin, 3), border=True, help="Makin kecil makin baik")
    m4.metric("Stabilitas antar seed", fmt(terpilih.stabilitas_ari, 2), border=True,
              help="Kemiripan hasil pada 10 titik awal acak (ARI); 1 berarti selalu sama")
    rasio = terpilih.silhouette / base.silhouette if base.silhouette > 0 else None
    kata = {2: "dua", 3: "tiga", 4: "empat", 5: "lima"}.get(round(rasio)) if rasio else None
    banding = f"sekitar {kata} kali" if kata else ("lebih tinggi dari" if rasio and rasio > 1 else "dibandingkan")
    st.info(f"Silhouette {fmt(terpilih.silhouette, 3)} {banding} baseline aturan manual ({fmt(base.silhouette, 3)}), "
            "tetapi masih rendah: batas antar cluster belum tegas. Karena itu label cluster dipakai sebagai alat bantu "
            "menentukan prioritas pembinaan, bukan klasifikasi pasti.")
    st.caption("Filter tahun tidak berlaku di tab ini karena model memakai data 2025. Posyandu yang baru muncul pada "
               "2026 belum ikut dikelompokkan.")

    st.subheader("Daftar posyandu prioritas")
    a, b, c = st.columns([2, 2, 1])
    tingkat_pilih = a.multiselect("Tingkat prioritas", ["Tinggi", "Sedang", "Rendah"], default=["Tinggi"])
    n_top = b.slider("Jumlah baris", 10, 200, 25, step=5)
    pr = gab_f[gab_f.tingkat_prioritas.isin(tingkat_pilih)].sort_values("peringkat_prioritas")
    rek = kprof[["label_cluster", "rekomendasi"]].drop_duplicates()
    pr = pr.merge(rek, on="label_cluster", how="left")
    pr["nama_kecamatan"] = judul_kec(pr.nama_kecamatan)
    pr["nama_kelurahan"] = judul_kec(pr.nama_kelurahan)
    pr["puskesmas"] = judul_kec(pr.puskesmas)
    tampil = pr.head(n_top)[["peringkat_prioritas", "tingkat_prioritas", "nama_posyandu", "nama_kelurahan",
                             "nama_kecamatan", "puskesmas", "label_cluster", "alasan_prioritas", "skor_kebutuhan",
                             "rekomendasi"]]
    c.metric("Posyandu", f"{len(pr)}", help="Jumlah posyandu pada tingkat prioritas yang dipilih")
    st.dataframe(tampil, hide_index=True, width="stretch", column_config={
        "peringkat_prioritas": st.column_config.NumberColumn("Peringkat", help="1 = paling prioritas sekota"),
        "tingkat_prioritas": "Tingkat", "nama_posyandu": "Posyandu", "nama_kelurahan": "Kelurahan",
        "nama_kecamatan": "Kecamatan", "puskesmas": "Puskesmas", "label_cluster": "Cluster",
        "alasan_prioritas": st.column_config.TextColumn("Alasan", width="large",
                                                        help="Dua indikator terburuk posyandu dibanding rata-rata kota"),
        "skor_kebutuhan": st.column_config.NumberColumn("Skor", format="%.2f",
                                                        help="Makin besar makin perlu pembinaan (rata-rata z-score "
                                                             "arah dibalik; di atas 0 berarti di bawah rata-rata kota)"),
        "rekomendasi": st.column_config.TextColumn("Rekomendasi cluster", width="large")})
    st.download_button("Unduh daftar (CSV)", pr.drop(columns=["batch_id"], errors="ignore")[tampil.columns]
                       .to_csv(index=False).encode("utf-8"), "posyandu_prioritas.csv", "text/csv")
    st.caption("Urutan: tingkat cluster lebih dulu, lalu skor posyandu. Keputusan akhir tetap perlu verifikasi lapangan "
               "oleh puskesmas.")

    st.subheader("Profil cluster")
    kiri, kanan = st.columns([2, 3])
    with kiri:
        uk = gab_f.groupby("label_cluster").size().reindex(LABEL_CLUSTER, fill_value=0).reset_index(name="posyandu")
        fig = px.bar(uk, x="posyandu", y="label_cluster", orientation="h", text="posyandu",
                     color_discrete_sequence=[SATU_SERI], labels={"label_cluster": "", "posyandu": "Posyandu"})
        label_batang_luar(fig, uk.posyandu.max())
        fig.update_yaxes(autorange="reversed")
        st.plotly_chart(rapikan(fig, "Jumlah posyandu", tinggi=380), width="stretch")
    with kanan:
        # Profil dihitung ulang dari posyandu yang lolos filter; z terhadap rata-rata seluruh posyandu ber-cluster.
        fitur = {"persen_ibu_hamil_2025": ("Cakupan ibu hamil", 1), "persen_bayi_balita_2025": ("Cakupan balita", 1),
                 "persen_anomali_2025": ("Laporan janggal", -1), "jenis_alat_std_baik": ("Alat standar", 1),
                 "jumlah_kader": ("Jumlah kader", 1), "persen_kader_terlatih": ("Kader terlatih", 1)}
        dasar = gab.copy()
        for f in fitur:
            dasar[f] = pd.to_numeric(dasar[f], errors="coerce").astype(float)
            if f.startswith("persen_"):
                dasar[f] = dasar[f].clip(0, 100)
        dasar.loc[dasar.jumlah_kader == 0, "jumlah_kader"] = np.nan  # 0 = tidak ada data kader (K58)
        mu, sd = dasar[list(fitur)].mean(), dasar[list(fitur)].std(ddof=0).replace(0, 1)
        sub = dasar[dasar.posyandu_id.isin(gab_f.posyandu_id)]
        rata = sub.groupby("label_cluster")[list(fitur)].mean().reindex([c for c in LABEL_CLUSTER
                                                                         if c in set(sub.label_cluster)])
        if len(rata):
            z = (rata - mu) / sd * pd.Series({f: a for f, (_, a) in fitur.items()})
            fig = go.Figure(go.Heatmap(z=z.values, x=[fitur[f][0] for f in z.columns], y=z.index,
                                       text=rata.map(lambda v: fmt(v)).values, texttemplate="%{text}",
                                       textfont=dict(size=12), colorscale=DIVERGING, zmid=0, zmin=-2.5, zmax=2.5,
                                       xgap=2, ygap=2, showscale=False,
                                       hovertemplate="%{y}<br>%{x}: rata-rata %{text}<br>z (arah baik) %{z:.2f}"
                                                     "<extra></extra>"))
            fig.update_yaxes(autorange="reversed", gridcolor="white")
            fig.update_xaxes(side="top")
            st.plotly_chart(rapikan(fig, "Rata-rata tiap cluster", tinggi=380), width="stretch")
            st.caption("Angka di sel adalah rata-rata cluster. Biru lebih baik dari rata-rata kota, merah lebih buruk. "
                       "Untuk laporan janggal, nilai kecil dianggap baik.")

    desk = (kprof[["label_cluster", "tingkat_prioritas", "n_posyandu", "karakter", "rekomendasi"]].drop_duplicates()
            .sort_values("label_cluster"))
    if cl_pilih:
        desk = desk[desk.label_cluster.isin(cl_pilih)]
    st.dataframe(desk, hide_index=True, width="stretch", column_config={
        "label_cluster": "Cluster", "tingkat_prioritas": "Prioritas", "n_posyandu": "Posyandu",
        "karakter": st.column_config.TextColumn("Ciri", width="large"),
        "rekomendasi": st.column_config.TextColumn("Rekomendasi tindakan", width="large")})

    with st.expander(f"Alasan memilih K = {terpilih.k}"):
        # Hanya K-Means pada set fitur model terpilih (K68). Seluruh pengujian pendukung tetap ada di mart.ml_evaluasi.
        km = meval[(meval.algoritma == "kmeans") & (meval.set_fitur == terpilih.set_fitur)].sort_values("k")
        kand = km[km.k.between(3, 6)]  # rentang K yang boleh terpilih (K39)
        poin =[f"Silhouette {fmt(terpilih.silhouette, 3)}. Pada K = 3 sampai 6 nilainya "
                f"{fmt(kand.silhouette.min(), 3)} sampai {fmt(kand.silhouette.max(), 3)}, sedangkan pengelompokan "
                f"aturan manual {fmt(base.silhouette, 3)}.",
                f"Davies-Bouldin {fmt(terpilih.davies_bouldin, 3)}, "
                + ("terkecil" if terpilih.davies_bouldin <= kand.davies_bouldin.min() else "bukan yang terkecil")
                + " di antara K = 3 sampai 6.",
                f"Stabilitas antar seed {fmt(terpilih.stabilitas_ari, 2)}, di atas syarat 0,80. Pada K = 3 sampai 6 "
                f"nilainya {fmt(kand.stabilitas_ari.min(), 2)} sampai {fmt(kand.stabilitas_ari.max(), 2)}."]
        if terpilih.model_id == "kmeans_v2_internal_k6":  # hasil telaah isi cluster (K50, bukti 26 bagian E)
            poin.append("Tindakan tiap cluster jelas. Pada K = 5 kelompok kekurangan alat hilang dan muncul 103 "
                        "posyandu tanpa ciri khusus; pada K = 4 posyandu dengan kader terlatih 90% bercampur dengan 9%.")
        for p in poin:
            st.markdown(f"- {p}")
        g1, g2 = st.columns(2)
        for kol_g, metrik, judul in [(g1, "silhouette", "Silhouette per K (makin besar makin baik)"),
                                     (g2, "davies_bouldin", "Davies-Bouldin per K (makin kecil makin baik)")]:
            fig = px.line(km, x="k", y=metrik, markers=True, color_discrete_sequence=[SATU_SERI])
            fig.update_traces(line_width=2, marker_size=8)
            fig.add_vline(x=int(terpilih.k), line_dash="dot", line_color="#5f6670",
                          annotation_text=f"K = {terpilih.k}", annotation_position="top left",
                          annotation_font=dict(size=11, color=TEKS_2))
            kol_g.plotly_chart(rapikan(fig, judul, x="K", tinggi=320), width="stretch")
        st.caption("K dibatasi 3 sampai 6 agar jumlah kelompok masih bisa ditindaklanjuti dinas; K = 7 dan 8 "
                   "ditampilkan sebagai pembanding.")

# ---------------------------------------------------------------- tab 4: stunting
with tab4:
    th_st = tahun if tahun in set(kel.tahun) else int(kel.tahun.max())
    if th_st != tahun:
        st.info(f"Data stunting tersedia untuk {', '.join(map(str, sorted(kel.tahun.unique())))}; ditampilkan {th_st}.")
    ks = kel_f[kel_f.tahun == th_st].sort_values("rasio_stunting_persen").copy()
    ks["kecamatan"] = judul_kec(ks.nama_kecamatan)
    ks["kelurahan"] = judul_kec(ks.nama_kelurahan)
    fig = px.bar(ks, x="rasio_stunting_persen", y="kelurahan", orientation="h", color="kecamatan",
                 color_discrete_map=WARNA_KEC,
                 hover_data={"jumlah_stunting": True, "penduduk_0_4": ":,", "kelurahan": False},
                 labels={"rasio_stunting_persen": "Rasio (%)", "jumlah_stunting": "Balita stunting",
                         "penduduk_0_4": "Penduduk 0–4 tahun", "kelurahan": ""})
    fig.update_traces(marker_line_color="white", marker_line_width=1)
    fig.update_yaxes(categoryorder="total ascending", gridcolor="white")  # urut rasio sekota, warna tetap = kecamatan
    fig.update_xaxes(showgrid=True, gridcolor=GRID)
    st.plotly_chart(rapikan(fig, f"Rasio stunting per kelurahan, {th_st}", x="% balita stunting dari penduduk 0–4 tahun",
                            tinggi=max(420, 19 * len(ks) + 120)), width="stretch")
    with st.expander("Catatan dan tabel"):
        st.markdown("Rasio = balita stunting yang terukur (Dinkes, Satu Data) dibagi penduduk terdaftar berusia 0–4 "
                    "tahun (Disdukcapil Semester II 2025). Ini rasio, bukan prevalensi. Untuk 2024 penyebutnya "
                    "pendekatan karena buku 2024 tidak tersedia. Filter cluster tidak berlaku karena satu kelurahan "
                    "berisi posyandu dari beberapa cluster.")
        st.dataframe(ks[["kecamatan", "kelurahan", "jumlah_stunting", "penduduk_0_4", "rasio_stunting_persen"]]
                     .sort_values("rasio_stunting_persen", ascending=False), hide_index=True, width="stretch",
                     column_config={"kecamatan": "Kecamatan", "kelurahan": "Kelurahan",
                                    "jumlah_stunting": "Balita stunting", "penduduk_0_4": "Penduduk 0–4 tahun",
                                    "rasio_stunting_persen": st.column_config.NumberColumn("Rasio (%)", format="%.2f")})

# ---------------------------------------------------------------- tab 5: kualitas
with tab5:
    kiri, kanan = st.columns(2)
    with kiri:
        an = pd.DataFrame([{"item": nama, "n_baris": int((kunj_fy.flag_anomali & bit > 0).sum())}
                           for bit, nama in BIT_ANOMALI.items()]).sort_values("n_baris")
        total = int((kunj_fy.flag_anomali > 0).sum())
        fig = px.bar(an, x="n_baris", y="item", orientation="h", text="n_baris", color_discrete_sequence=[SATU_SERI],
                     labels={"item": "", "n_baris": "Baris"})
        label_batang_luar(fig, an.n_baris.max())
        st.plotly_chart(rapikan(fig, f"Laporan janggal {tahun} per jenis", x="baris", tinggi=360), width="stretch")
        st.caption(f"Total {fmt(total, 0)} baris; satu baris bisa memiliki lebih dari satu jenis.")
    with kanan:
        stt = kunj_fy.groupby("nama_status").size().sort_values().reset_index(name="n_baris")
        fig = px.bar(stt, x="n_baris", y="nama_status", orientation="h", text="n_baris",
                     color_discrete_sequence=[SATU_SERI], labels={"nama_status": "", "n_baris": "Baris"})
        label_batang_luar(fig, stt.n_baris.max())
        st.plotly_chart(rapikan(fig, f"Status data {tahun}", x="baris", tinggi=360), width="stretch")
        st.caption("Satu baris = satu posyandu, satu bulan, satu kelompok sasaran.")
    pa = (kunj_fy[kunj_fy.status_key == 1].groupby(unit)
          .agg(baris_terlapor=("flag_anomali", "size"), baris_anomali=("flag_anomali", lambda s: int((s > 0).sum())))
          .reset_index())
    pa["persen_anomali"] = (100 * pa.baris_anomali / pa.baris_terlapor).round(1)
    pa[unit] = pa[unit].str.title()
    st.subheader(f"Laporan janggal per {nama_unit}, {tahun}")
    # Angka ditampilkan sebagai teks gaya Indonesia (6.246; 5,9%) agar sama dengan kartu dan grafik (temuan BB26).
    # Urutan awal tetap menurut porsi janggal terbesar.
    pa = pa.sort_values("persen_anomali", ascending=False)
    pa_tampil = pd.DataFrame({unit: pa[unit],
                              "baris_terlapor": pa.baris_terlapor.map(lambda v: fmt(v, 0)),
                              "baris_anomali": pa.baris_anomali.map(lambda v: fmt(v, 0)),
                              "persen_anomali": pa.persen_anomali.map(lambda v: fmt(v, 1) + "%")})
    st.dataframe(pa_tampil, hide_index=True, width="stretch",
                 column_config={unit: nama_unit.title(), "baris_terlapor": "Baris terlapor",
                                "baris_anomali": "Baris janggal", "persen_anomali": "Porsi janggal"})
    with st.expander("Status data per tahun"):
        st.caption("Semua tahun; filter wilayah dan cluster berlaku.")
        st.dataframe(kunj_f.pivot_table(index="nama_status", columns="tahun", values="posyandu_id", aggfunc="size",
                                        fill_value=0).rename_axis(index="Status", columns="Tahun"), width="stretch")
    st.subheader("Hasil quality gate")
    st.caption("Pemeriksaan pada batch terakhir, sebelum data masuk data warehouse. Tidak dipengaruhi filter.")
    g = gate.copy()
    g["hasil"] = g.lulus.map({True: "Lulus", False: "Gagal"})
    g["kritis"] = g.is_kritis.map({True: "Ya", False: "Tidak"})
    st.dataframe(g[["kode_cek", "hasil", "kritis", "nilai", "harapan"]], hide_index=True, width="stretch",
                 column_config={"kode_cek": "Kode", "hasil": "Hasil", "kritis": "Kritis",
                                "nilai": st.column_config.TextColumn("Nilai", width="large"), "harapan": "Harapan"})
    st.caption("Laporan janggal ditandai, tidak dihapus. Status 'Cakupan tanpa sasaran' berarti Sasaran kosong tetapi "
               "ada pelayanan (K37); baris ini tidak masuk KPI cakupan.")

st.caption("Studi kasus tugas UAS Kecerdasan Bisnis, Universitas Lambung Mangkurat. Bukan dokumen resmi Dinas "
           "Kesehatan Kota Banjarmasin.")
