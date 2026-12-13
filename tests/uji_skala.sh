#!/usr/bin/env bash
# =====================================================================
# Uji SKALABILITAS dengan data sintetis ×N (dijalankan dari folder project, Git Bash / Linux):
#     docker compose exec airflow-scheduler python -m tests.buat_data_skala --faktor 10   # sekali
#     bash tests/uji_skala.sh 10 [berkas_bukti]
#
# Stack TERPISAH `posyandu_skala` (volume baru, tanpa port; docker/uji/compose.uji.yml) dengan
# data/source diganti data/uji/skala_x<N>/. DWH utama tidak disentuh. Selama run, pemakaian memori &
# CPU setiap container dicatat tiap ±3 detik (docker stats); dilaporkan puncaknya. Setelah selesai:
# status & durasi tiap task, quality gate, ukuran per layer (tests/ukur_performa.py), lalu stack dihapus.
# Batas tunggu: BATAS_MENIT (bawaan 120).
# =====================================================================
set -uo pipefail
cd "$(dirname "$0")/.."
export MSYS_NO_PATHCONV=1
N=${1:?faktor, mis. 10}
OUT=${2:?berkas bukti, mis. docs/bukti/31_uji_skala_x1.txt}
BATAS=${BATAS_MENIT:-120}
export UJI_SUMBER_DIR=./data/uji/skala_x${N}
[ -f "$UJI_SUMBER_DIR/Laporan Kunjungan Posyandu.xlsx" ] || { echo "data sintetis x$N belum dibuat"; exit 1; }
C="docker compose -p posyandu_skala -f docker-compose.yml -f docker/uji/compose.uji.yml"
TMP=$(mktemp -d)
: > "$OUT"
log() { printf '%s\n' "$*" | tee -a "$OUT"; }

log "# Uji skalabilitas data sintetis x$N — $(date '+%Y-%m-%d %H:%M:%S %z')"
log "berkas sumber sintetis: $(ls -l "$UJI_SUMBER_DIR/Laporan Kunjungan Posyandu.xlsx" | awk '{printf "%.1f MB", $5/1048576}')"
log "batas memori Docker (seluruh VM): $(docker info --format '{{.MemTotal}}' | awk '{printf "%.1f GiB", $1/1073741824}'), CPU: $(docker info --format '{{.NCPU}}')"
$C down -v >/dev/null 2>&1
$C up -d >/dev/null 2>&1

# Pencatat memori di latar belakang
( while :; do docker stats --no-stream --format '{{.Name}};{{.MemUsage}};{{.CPUPerc}}' 2>/dev/null \
    | grep '^posyandu_skala' >> "$TMP/stats.txt"; sleep 2; done ) &
PENCATAT=$!

for _ in $(seq 1 30); do $C exec -T airflow-scheduler airflow dags list 2>/dev/null | grep -q posyandu_pipeline && break; sleep 5; done
$C exec -T airflow-scheduler airflow dags unpause posyandu_pipeline >/dev/null 2>&1
T0=$(date +%s)
s=""
while [ $(( $(date +%s) - T0 )) -lt $(( BATAS * 60 )) ]; do
  s=$($C exec -T postgres psql -U postgres -d airflow -tAc \
      "select run_id||' '||state from dag_run where dag_id='posyandu_pipeline' order by id desc limit 1" 2>/dev/null)
  case "$s" in *success*|*failed*) break;; esac; sleep 15
done
kill $PENCATAT 2>/dev/null
RUN=${s%% *}
log "status akhir: ${s:-tidak ada run} (menunggu $(( ($(date +%s) - T0) / 60 )) menit; batas $BATAS menit)"

log "## Status & durasi task"
$C exec -T airflow-scheduler python -m tests.status_run "$RUN" 2>/dev/null | tee -a "$OUT"
log "## Quality gate"
$C exec -T postgres psql -U postgres -d posyandu_dw -c \
  "select kode_cek, lulus, left(nilai, 100) nilai from dq.quality_result where batch_id='$RUN' order by 1" 2>/dev/null | tee -a "$OUT"
log "## Task gagal (bila ada): pesan error di dq.batch_log"
$C exec -T postgres psql -U postgres -d posyandu_dw -c \
  "select task_name, percobaan_ke, left(pesan, 160) pesan from dq.batch_log where batch_id='$RUN' and status='GAGAL' order by log_id" 2>/dev/null | tee -a "$OUT"
log "## Durasi & ukuran per layer"
# stderr ikut dicatat: kegagalan pengukuran harus terlihat di bukti, bukan hilang diam-diam
$C exec -T airflow-scheduler python -W ignore -m tests.ukur_performa 2>&1 | tee -a "$OUT"

log "## Puncak memori & CPU per container (sampel docker stats tiap ±3 detik, $(wc -l < "$TMP/stats.txt") sampel)"
awk -F';' '
  function mib(x,  v) { v=x; sub(/ .*/,"",v);
    if (v ~ /GiB$/) { sub(/GiB/,"",v); return v*1024 } if (v ~ /MiB$/) { sub(/MiB/,"",v); return v+0 }
    if (v ~ /kB$/) { sub(/kB/,"",v); return v/1024 } return v+0 }
  { n=$1; sub(/^posyandu_skala-/,"",n); m=mib($2); c=$3; sub(/%/,"",c);
    if (m>mx[n]) mx[n]=m; if (c+0>cp[n]) cp[n]=c+0 }
  END { printf "%-28s %14s %12s\n", "container", "memori maks", "CPU maks"; for (k in mx) printf "%-28s %10.0f MiB %11.0f%%\n", k, mx[k], cp[k] }' \
  "$TMP/stats.txt" | tee -a "$OUT"

$C down -v >/dev/null 2>&1 && log "stack posyandu_skala dan volumenya dihapus"
rm -rf "$TMP"
