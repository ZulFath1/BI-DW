#!/usr/bin/env bash
# Uji black box dashboard (tanpa mengubah kode, data, atau model). Jalankan dari root repository saat stack hidup:
#     bash tests/uji_blackbox.sh
# 1. Oracle: nilai harapan dari DWH (tests/blackbox_oracle.sql)  -> docs/bukti/blackbox/00_oracle_dwh.txt
# 2. Uji UI lewat browser (Playwright, ?samarkan=1)             -> docs/bukti/blackbox/01_hasil_uji_ui.txt + BBnn_*.png
# 3. Uji user read-only lewat koneksi dashboard                 -> docs/bukti/blackbox/02_hasil_uji_readonly.txt
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=docs/bukti/blackbox
mkdir -p "$OUT"

echo "== 1. oracle DWH"
docker compose exec -T postgres sh -c 'psql -q -U "$POSTGRES_USER" -d posyandu_dw' < tests/blackbox_oracle.sql > "$OUT/00_oracle_dwh.txt"
wc -l "$OUT/00_oracle_dwh.txt"

echo "== 2. uji UI (Playwright)"
MSYS_NO_PATHCONV=1 docker compose --profile bukti run --rm -v "$(pwd -W 2>/dev/null || pwd)/tests:/uji" \
  --entrypoint python screenshot /uji/uji_blackbox_dashboard.py

echo "== 3. uji user read-only"
docker compose exec -T dashboard python - < tests/uji_blackbox_readonly.py | tee "$OUT/02_hasil_uji_readonly.txt"
